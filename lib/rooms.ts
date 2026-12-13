import { randomBytes, randomInt } from "node:crypto";
import { boardExits, boardPath, isShopTile } from "./board";
import {
  dieFlightMs, maxCoins, playerColors, rollDuration, roundCountdownMs, trophyGoal, trophyPrice,
  type PlayerColor, type RoomSettings,
} from "./game-options";
import { getAnswer, getClue, markQuestionUsed, questionPool, questionThemes, type Question } from "./question-bank";
import { canSkipTurn, type GuessResult, type PlayerView, type RoomView, type Seat } from "./room-view";
import { isSpokenRound, roundRules, roundTypes, shoutCoins } from "./round-rules";

type Room = {
  view: RoomView;
  hostToken: string;
  tokens: Map<string, string>;
  connections: Map<string, { lastSeen: number; skipped: boolean }>;
  question: Question | null;
  used: Set<string>;
  guesses: Map<string, number>;
};

const registry = globalThis as typeof globalThis & { triviaRooms?: Map<string, Room> };
const rooms = (registry.triviaRooms ??= new Map<string, Room>());
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const disconnectMs = 30_000;

function makeCode() {
  return Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

function sample<T>(values: readonly T[], size: number) {
  const remaining = [...values];
  return Array.from({ length: Math.min(size, remaining.length) }, () =>
    remaining.splice(randomInt(remaining.length), 1)[0]);
}

export function getRoom(code: string, tokens: string[] = []) {
  const room = rooms.get(code);
  if (!room) return;
  const now = Date.now();
  for (const token of tokens) {
    const playerId = room.tokens.get(token);
    const connection = playerId ? room.connections.get(playerId) : undefined;
    if (connection) {
      connection.lastSeen = now;
      connection.skipped = false;
    }
  }
  updateConnections(room, now);
  const turn = room.view.turn;
  if (turn?.stage === "countdown" && now >= turn.endsAt) {
    showQuestion(room);
    room.view.revision++;
  }
  if ((turn?.stage === "picks" || turn?.stage === "estimate") && now >= turn.endsAt) {
    scorePhoneRound(room);
    room.view.revision++;
  }
  if (turn?.stage === "shout" && now >= turn.endsAt) {
    settle(room, new Map());
    room.view.revision++;
  }
  return room;
}

function updateConnections(room: Room, now: number) {
  const { view } = room;
  let changed = false;
  for (const player of view.players) {
    const connection = room.connections.get(player.id);
    const connected = !!connection && now - connection.lastSeen < disconnectMs;
    if (player.connected !== connected) {
      player.connected = connected;
      changed = true;
    }
  }
  const host = view.players.find(({ id }) => id === view.assignedModeratorId);
  const continuing = view.players.find(({ id, connected }) => id === view.moderatorId && connected);
  const moderator = host?.connected || !view.turn ? host
    : continuing ?? sample(view.players.filter(({ connected }) => connected), 1)[0];
  if ((moderator?.id ?? null) !== view.moderatorId) {
    view.moderatorId = moderator?.id ?? null;
    changed = true;
  }
  if (changed) view.revision++;
}

function issueSeat(room: Room, playerId: string): Seat {
  const token = randomBytes(24).toString("base64url");
  room.tokens.set(token, playerId);
  room.connections.set(playerId, { lastSeen: Date.now(), skipped: false });
  return { playerId, token };
}

export function addSeat(room: Room, name: string, color?: PlayerColor): Seat {
  const id = randomBytes(8).toString("hex");
  const takenColors = new Set(room.view.players.map((player) => player.color));
  const spareColor = playerColors.find(({ value }) => !takenColors.has(value))?.value;
  const extraColor = `hsl(${(room.view.players.length * 137.508) % 360}, 75%, 66%)`;
  room.view.players.push({ id, name, color: color ?? spareColor ?? extraColor,
    position: 0, coins: 0, trophies: 0, connected: true });
  if (!room.view.assignedModeratorId) {
    room.view.activePlayerId = id;
    room.view.assignedModeratorId = id;
    room.view.moderatorId = id;
  }
  room.view.revision++;
  return issueSeat(room, id);
}

export function reclaimSeat(room: Room, playerId: string) {
  const player = room.view.players.find(({ id }) => id === playerId);
  if (!room.view.turn || room.view.turn.stage === "finished" || !player || player.connected) return null;
  for (const [token, id] of room.tokens) {
    if (id === playerId) room.tokens.delete(token);
  }
  const seat = issueSeat(room, playerId);
  updateConnections(room, Date.now());
  return seat;
}

export function createRoom(settings: RoomSettings) {
  let code = makeCode();
  while (rooms.has(code)) code = makeCode();
  const room: Room = {
    view: {
      revision: 0, code, settings, players: [], activePlayerId: "", moderatorId: null, previewStarted: false,
      assignedModeratorId: null, selectedTheme: null,
      roundType: null, turn: null, roll: null, finalRotation: false,
    },
    hostToken: randomBytes(24).toString("base64url"),
    tokens: new Map(),
    connections: new Map(),
    question: null,
    used: new Set(),
    guesses: new Map(),
  };
  rooms.set(code, room);
  return { room: room.view, hostToken: room.hostToken };
}

export function isTvHost(room: Room, token: string) {
  return !!token && token === room.hostToken;
}

export function assignModerator(room: Room, id: string) {
  const { view } = room;
  if (view.turn || view.previewStarted || !view.players.some((player) => player.id === id && player.connected)) return false;
  view.assignedModeratorId = id;
  view.moderatorId = id;
  return true;
}

export function findSeat(room: Room, token: string) {
  const playerId = room.tokens.get(token);
  return room.view.players.find((player) => player.id === playerId);
}

function passDie(room: Room) {
  const { view } = room;
  const index = view.players.findIndex(({ id }) => id === view.activePlayerId);
  view.roundType = null;
  view.selectedTheme = null;
  for (let offset = 1; offset <= view.players.length; offset++) {
    const nextIndex = (index + offset) % view.players.length;
    if (view.finalRotation && nextIndex === 0) {
      view.turn = { stage: "finished" };
      return;
    }
    const player = view.players[nextIndex];
    if (!player.connected && room.connections.get(player.id)?.skipped) continue;
    view.activePlayerId = player.id;
    if (view.turn) view.turn = { stage: "roll" };
    return;
  }
  if (view.turn) view.turn = { stage: "roll" };
}

function canActOnBoard(room: Room, player: PlayerView) {
  return room.view.activePlayerId === player.id && (room.view.roll?.endsAt ?? 0) <= Date.now();
}

function rollFaces(): [number, number] {
  return [randomInt(1, 7), randomInt(1, 7)];
}

function move(room: Room, player: PlayerView, faces: [number, number], steps: number,
  showDice: boolean, preview: boolean, exit?: number) {
  const from = player.position;
  const segment = boardPath(from, steps, exit, !preview);
  if (showDice || segment.path.length > 1) {
    room.view.roll = {
      playerId: player.id, from, value: faces[0] + faces[1], faces, showDice, path: segment.path,
      sequence: (room.view.roll?.sequence ?? 0) + 1,
      endsAt: Date.now() + rollDuration(segment.path.length - 1, showDice ? dieFlightMs : 0),
    };
  }
  player.position = segment.tile;
  if (preview) return;
  if (segment.path.length > 1 && isShopTile(segment.tile)) {
    room.view.turn = { stage: "shop", steps: segment.steps };
  } else if (segment.steps > 0) {
    room.view.turn = { stage: "fork", exits: boardExits(segment.tile), steps: segment.steps };
  } else {
    pickThemes(room);
  }
}

export function rollBoardPreview(room: Room, player: PlayerView) {
  const faces = rollFaces();
  move(room, player, faces, faces[0] + faces[1], true, true);
  passDie(room);
}

export function startTrivia(room: Room) {
  if (room.view.previewStarted || room.view.turn || !room.view.moderatorId || !room.view.players.some((player) => player.connected)) return false;
  room.view.turn = { stage: "roll" };
  return true;
}

export function rollForTrivia(room: Room, player: PlayerView) {
  if (room.view.turn?.stage !== "roll" || !canActOnBoard(room, player)) return false;
  const faces = rollFaces();
  move(room, player, faces, faces[0] + faces[1], true, false);
  return true;
}

export function chooseRoad(room: Room, player: PlayerView, exit: number) {
  const { turn, roll } = room.view;
  if (turn?.stage !== "fork" || !roll || !canActOnBoard(room, player) || !turn.exits.includes(exit)) return false;
  move(room, player, roll.faces, turn.steps, false, false, exit);
  return true;
}

export function visitShop(room: Room, player: PlayerView, buy: boolean) {
  const { turn, roll } = room.view;
  if (turn?.stage !== "shop" || !roll || !canActOnBoard(room, player)) return false;
  if (buy) {
    if (player.coins < trophyPrice) return false;
    player.coins -= trophyPrice;
    player.trophies++;
    if (player.trophies >= (room.view.settings.trophyGoal ?? trophyGoal)) room.view.finalRotation = true;
  }
  move(room, player, roll.faces, turn.steps, false, false);
  return true;
}

function pickThemes(room: Room) {
  const { settings } = room.view;
  const available = new Set(roundTypes.flatMap((type) => questionThemes(type, settings, room.used)));
  room.view.roundType = null;
  room.view.turn = { stage: "theme", choices: sample(settings.themes.filter((theme) => available.has(theme)), 2) };
}

export function chooseQuestion(room: Room, player: PlayerView, theme: string) {
  const { turn, settings } = room.view;
  if (turn?.stage !== "theme" || !turn.choices.some((choice) => choice === theme)
      || !canActOnBoard(room, player)) return false;
  const pools = roundTypes.map((type) => ({
    type, cards: questionPool(type, settings, room.used).filter((item) => item.theme === theme),
  })).filter(({ cards }) => cards.length > 0);
  const [pool] = sample(pools, 1);
  if (!pool) return false;
  const [card] = sample(pool.cards, 1);
  room.view.roundType = pool.type;
  room.view.selectedTheme = turn.choices.find((choice) => choice === theme) ?? null;
  room.question = card;
  markQuestionUsed(room.used, card);
  room.guesses.clear();
  room.view.turn = { stage: "countdown", endsAt: Date.now() + roundCountdownMs, videoClue: !!card.clueVideo };
  return true;
}

function showQuestion(room: Room) {
  const { roundType } = room.view;
  const { question } = room;
  if (!roundType || !question) return;
  const clue = getClue(question);
  const endsAt = Date.now() + roundRules[roundType].durationMs;
  if (isSpokenRound(roundType)) {
    room.view.turn = { stage: "shout", ...clue, endsAt };
  } else if (roundType === "closest-to") {
    room.view.turn = { stage: "estimate", ...clue, unit: question.unit ?? "", submitted: [], endsAt };
  } else if (question.choices) {
    room.view.turn = {
      stage: "picks", ...clue, choices: sample(question.choices, question.choices.length),
      submitted: [], endsAt,
    };
  }
}

export function revealShout(room: Room, player: PlayerView, skip = false) {
  const { turn, roundType, moderatorId } = room.view;
  if (moderatorId !== player.id || turn?.stage !== "shout" || !room.question || Date.now() >= turn.endsAt) return false;
  if (skip) {
    if (roundType !== "shout-out") return false;
    settle(room, new Map());
  } else {
    room.view.turn = { stage: "award", prompt: room.question.prompt, key: getAnswer(room.question) };
  }
  return true;
}

export function awardShout(room: Room, player: PlayerView, ids: string[]) {
  if (room.view.moderatorId !== player.id || room.view.turn?.stage !== "award") return false;
  const selected = new Set(ids);
  if (selected.size !== ids.length || ids.some((id) => !room.view.players.some((seat) => seat.id === id))) return false;
  settle(room, new Map(ids.map((id) => [id, shoutCoins(ids.length)])));
  return true;
}

export function submitGuess(room: Room, player: PlayerView, value: number) {
  const { turn } = room.view;
  if ((turn?.stage !== "picks" && turn?.stage !== "estimate") || Date.now() >= turn.endsAt
      || room.guesses.has(player.id) || !Number.isSafeInteger(value) || value < 0
      || value >= (turn.stage === "picks" ? turn.choices.length : 1e12)) return false;
  room.guesses.set(player.id, value);
  turn.submitted = [...room.guesses.keys()];
  if (room.view.players.every(({ id, connected }) => !connected || room.guesses.has(id))) scorePhoneRound(room);
  return true;
}

function scorePhoneRound(room: Room) {
  const { turn } = room.view;
  const { question } = room;
  if (!question) return;
  if (turn?.stage === "picks") {
    const answers = [...room.guesses].map(([playerId, index]) => ({ playerId, answer: turn.choices[index] }));
    const correct = answers.filter(({ answer }) => answer === question.answer);
    const coins = correct.length === 1 ? 3 : 2;
    settle(room, new Map(correct.map(({ playerId }) => [playerId, coins])), answers);
  } else if (turn?.stage === "estimate" && question.target !== undefined) {
    const target = question.target;
    const ordered = [...room.guesses].map(([playerId, value]) => ({ playerId, value, distance: Math.abs(target - value) }))
      .sort((a, b) => a.distance - b.distance);
    const first = ordered.filter(({ distance }) => distance === ordered[0]?.distance);
    const awards = new Map(first.map(({ playerId }) => [playerId, shoutCoins(first.length)]));
    const second = new Set<string>();
    if (first.length === 1 && ordered.length > 1) {
      const secondDistance = ordered[1].distance;
      for (const { playerId, distance } of ordered) {
        if (distance === secondDistance) {
          awards.set(playerId, 1);
          second.add(playerId);
        }
      }
    }
    const format = new Intl.NumberFormat("en");
    settle(room, awards, ordered.map(({ playerId, value, distance }) => ({
      playerId, answer: format.format(value), detail: distance === 0 ? "exact" : `${format.format(distance)} off`,
    })), second);
  }
}

function settle(room: Room, awards: ReadonlyMap<string, number>, guesses?: GuessResult[], second?: ReadonlySet<string>) {
  if (!room.question) return;
  const coinChanges = room.view.players.map((player) => {
    const before = player.coins;
    const after = Math.max(0, Math.min(maxCoins, before + (awards.get(player.id) ?? 0)));
    player.coins = after;
    return { playerId: player.id, before, after };
  });
  room.view.turn = {
    stage: "reveal", prompt: room.question.prompt, key: getAnswer(room.question), coinChanges, guesses,
    awards: Array.from(awards, ([playerId, coins]) => ({ playerId, coins, placement: second?.has(playerId) ? 2 : 1 })),
  };
}

export function advanceTurn(room: Room, player: PlayerView) {
  const { turn, finalRotation } = room.view;
  const exhaustedFinalTurn = finalRotation && turn?.stage === "theme" && !turn.choices.length;
  if ((turn?.stage !== "reveal" && !exhaustedFinalTurn) || !canActOnBoard(room, player)) return false;
  room.question = null;
  room.guesses.clear();
  passDie(room);
  return true;
}

export function skipOfflineTurn(room: Room, moderator: PlayerView) {
  const { view } = room;
  const active = view.players.find(({ id }) => id === view.activePlayerId);
  if (view.moderatorId !== moderator.id || !active || active.connected || !canSkipTurn(view.turn)
      || (view.roll?.endsAt ?? 0) > Date.now()) return false;
  const connection = room.connections.get(active.id);
  if (!connection) return false;
  connection.skipped = true;
  room.question = null;
  room.guesses.clear();
  passDie(room);
  return true;
}
