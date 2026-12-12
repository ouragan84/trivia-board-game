import { randomBytes, randomInt } from "node:crypto";
import {
  boardLength,
  playerColors,
  rollDuration,
  type PlayerColor,
  type RoomSettings,
} from "./game-options";
import { getAnswer, getClue, questionPool, questionThemes, type Question } from "./question-bank";
import type { PlayerView, RoomView, Seat } from "./room-view";
import { roundRules, type RoundType } from "./round-rules";

type Room = {
  view: RoomView;
  tokens: Map<string, string>;
  question: Question | null;
  used: Set<string>;
  attempts: Set<string>;
  pendingPenalties: Map<string, number>;
};

const registry = globalThis as typeof globalThis & { triviaRooms?: Map<string, Room> };
const rooms = (registry.triviaRooms ??= new Map<string, Room>());
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode() {
  return Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

export function getRoom(code: string) {
  const room = rooms.get(code);
  if (room?.view.turn?.stage === "buzz" && Date.now() >= room.view.turn.endsAt) {
    reveal(room, null, 0);
    room.view.revision++;
  }
  return room;
}

export function addSeat(room: Room, name: string, isHost = false, color?: PlayerColor): Seat {
  const id = randomBytes(8).toString("hex");
  const token = randomBytes(24).toString("base64url");
  const takenColors = new Set(room.view.players.map((player) => player.color));
  const spareColor = playerColors.find(({ value }) => !takenColors.has(value))?.value;
  const extraColor = `hsl(${(room.view.players.length * 137.508) % 360}, 75%, 66%)`;
  const player: PlayerView = {
    id,
    name,
    color: color ?? spareColor ?? extraColor,
    position: 0,
    coins: 0,
    isHost,
  };
  room.tokens.set(token, id);
  room.view.players.push(player);
  room.view.revision++;
  return { playerId: id, token };
}

export function createRoom(name: string, settings: RoomSettings, color?: PlayerColor) {
  let code = makeCode();
  while (rooms.has(code)) code = makeCode();
  const room: Room = {
    view: {
      revision: 0,
      code,
      settings,
      players: [],
      activePlayerId: "",
      previewStarted: false,
      roundType: null,
      turn: null,
      roll: null,
    },
    tokens: new Map(),
    question: null,
    used: new Set(),
    attempts: new Set(),
    pendingPenalties: new Map(),
  };
  const seat = addSeat(room, name, true, color);
  room.view.activePlayerId = seat.playerId;
  rooms.set(code, room);
  return { room: room.view, seat };
}

export function findSeat(room: Room, token: string) {
  const playerId = room.tokens.get(token);
  return room.view.players.find((player) => player.id === playerId);
}

export function rollBoardPreview(room: Room, player: PlayerView) {
  makeRoll(room, player);
  passDie(room);
}

function passDie(room: Room) {
  const { view } = room;
  const index = view.players.findIndex(({ id }) => id === view.activePlayerId);
  view.activePlayerId = view.players[(index + 1) % view.players.length].id;
}

function makeRoll(room: Room, player: PlayerView) {
  const { view } = room;
  const faces: [number, number] = [randomInt(1, 7), randomInt(1, 7)];
  const value = faces[0] + faces[1];
  const from = player.position;
  player.position = (from + value) % boardLength;
  view.roll = {
    playerId: player.id,
    from,
    value,
    faces,
    sequence: (view.roll?.sequence ?? 0) + 1,
    endsAt: Date.now() + rollDuration(value),
  };
}

export function startTrivia(room: Room, roundType: RoundType) {
  if (room.view.previewStarted || room.view.turn || !roundRules[roundType].enabled) return false;
  room.view.roundType = roundType;
  room.view.turn = { stage: "roll" };
  return true;
}

export function rollForTrivia(room: Room, player: PlayerView) {
  if (room.view.turn?.stage !== "roll") return false;
  makeRoll(room, player);
  const available = questionThemes(room.view.settings, room.used);
  const choices = Array.from({ length: Math.min(2, available.length) }, () =>
    available.splice(randomInt(available.length), 1)[0]);
  room.view.turn = { stage: "theme", choices };
  return true;
}

export function chooseQuestion(room: Room, player: PlayerView, theme: string) {
  if (room.view.turn?.stage !== "theme" || !room.view.turn.choices.some((choice) => choice === theme)
      || room.view.activePlayerId !== player.id
      || (room.view.roll?.endsAt ?? 0) > Date.now()) return false;
  const options = questionPool(room.view.settings, room.used).filter((item) => item.theme === theme);
  if (!options.length) return false;
  const card = options[randomInt(options.length)];
  room.question = card;
  room.used.add(card.id);
  room.attempts.clear();
  room.pendingPenalties.clear();
  room.view.turn = room.view.roundType === "open-buzzer"
    ? { stage: "ready", ...getClue(card) }
    : { stage: "answer", ...getClue(card), judgeId: player.id, stealing: false };
  return true;
}

export function checkAnswer(room: Room, player: PlayerView) {
  const turn = room.view.turn;
  if (!turn || (turn.stage !== "answer" && turn.stage !== "check") || turn.judgeId !== player.id
      || !room.question) return null;
  room.view.turn = { ...turn, stage: "check" };
  const { answer, acceptedAnswers } = room.question;
  return { answer, acceptedAnswers };
}

function reveal(room: Room, winnerId: string | null, coins: number) {
  if (!room.question) return;
  const coinChanges = room.view.players.map((player) => {
    const before = player.coins;
    const penalty = room.pendingPenalties.get(player.id) ?? 0;
    const after = before - penalty + (player.id === winnerId ? coins : 0);
    player.coins = after;
    return { playerId: player.id, before, after };
  });
  room.view.turn = {
    stage: "reveal", prompt: room.question.prompt, key: getAnswer(room.question), winnerId, coins, coinChanges,
  };
}

function openBuzzers(room: Room) {
  const { roundType, activePlayerId, players } = room.view;
  if (!room.question || !roundType) return;
  const openBuzzer = roundType === "open-buzzer";
  const eligible = players.filter(({ id }) => (openBuzzer || id !== activePlayerId) && !room.attempts.has(id));
  if (!eligible.length || (!openBuzzer && room.attempts.size >= roundRules["turn-and-steal"].maxSteals)) {
    reveal(room, null, 0);
    return;
  }
  room.view.turn = {
    stage: "buzz",
    ...getClue(room.question),
    eligible: eligible.map(({ id }) => id),
    reopened: room.attempts.size > 0,
    endsAt: Date.now() + roundRules[roundType].buzzerMs,
  };
}

export function startBuzzerWindow(room: Room, player: PlayerView) {
  if (!player.isHost || room.view.turn?.stage !== "ready") return false;
  openBuzzers(room);
  return true;
}

export function ruleOnAnswer(room: Room, player: PlayerView, correct: boolean) {
  const { turn, roundType } = room.view;
  if (turn?.stage !== "check" || turn.judgeId !== player.id || !roundType) return false;
  if (correct) {
    const coins = roundType === "turn-and-steal" && turn.stealing
      ? roundRules[roundType].stealCoins
      : roundRules[roundType].correctCoins;
    reveal(room, player.id, coins);
  } else {
    if (roundType === "open-buzzer") {
      room.pendingPenalties.set(player.id, Math.min(player.coins, roundRules[roundType].wrongCoins));
    }
    openBuzzers(room);
  }
  return true;
}

export function buzz(room: Room, player: PlayerView) {
  const turn = room.view.turn;
  if (turn?.stage !== "buzz" || Date.now() >= turn.endsAt || !turn.eligible.includes(player.id)) return false;
  room.attempts.add(player.id);
  room.view.turn = {
    stage: "answer", prompt: turn.prompt, clueImage: turn.clueImage, clueAudio: turn.clueAudio,
    judgeId: player.id, stealing: true,
  };
  return true;
}

export function advanceTurn(room: Room, player: PlayerView) {
  if (room.view.turn?.stage !== "reveal" || room.view.activePlayerId !== player.id) return false;
  room.question = null;
  passDie(room);
  room.view.turn = { stage: "roll" };
  return true;
}
