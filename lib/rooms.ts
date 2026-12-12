import { randomBytes, randomInt } from "node:crypto";
import {
  boardLength,
  playerColors,
  rollDuration,
  type RoomSettings,
} from "./game-options";
import { getAnswer, getClue, questionPool, questionThemes, type Question } from "./question-bank";
import type { PlayerView, RoomView, Seat } from "./room-view";

type Room = {
  view: RoomView;
  tokens: Map<string, string>;
  question: Question | null;
  used: Set<string>;
  attempts: Set<string>;
};

const registry = globalThis as typeof globalThis & { triviaRooms?: Map<string, Room> };
const rooms = (registry.triviaRooms ??= new Map());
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

export function addSeat(room: Room, name: string, isHost = false): Seat {
  const id = randomBytes(8).toString("hex");
  const token = randomBytes(24).toString("base64url");
  const player: PlayerView = {
    id,
    name,
    color: playerColors[room.view.players.length % playerColors.length],
    position: 0,
    coins: 0,
    isHost,
  };
  room.tokens.set(token, id);
  room.view.players.push(player);
  room.view.revision++;
  return { playerId: id, token };
}

export function createRoom(name: string, settings: RoomSettings) {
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
      turn: null,
      roll: null,
    },
    tokens: new Map(),
    question: null,
    used: new Set(),
    attempts: new Set(),
  };
  const seat = addSeat(room, name, true);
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
  const value = randomInt(1, 7);
  const from = player.position;
  player.position = (from + value) % boardLength;
  view.roll = {
    playerId: player.id,
    from,
    value,
    sequence: (view.roll?.sequence ?? 0) + 1,
    endsAt: Date.now() + rollDuration,
  };
}

export function startTrivia(room: Room) {
  if (room.view.previewStarted || room.view.turn) return false;
  room.view.turn = { stage: "roll" };
  return true;
}

export function rollForTrivia(room: Room, player: PlayerView) {
  if (room.view.turn?.stage !== "roll") return false;
  makeRoll(room, player);
  room.view.turn = { stage: "theme", choices: questionThemes(room.view.settings, room.used) };
  return true;
}

export function chooseQuestion(room: Room, player: PlayerView, theme: string) {
  if (room.view.turn?.stage !== "theme" || room.view.activePlayerId !== player.id
      || (room.view.roll?.endsAt ?? 0) > Date.now()) return false;
  const options = questionPool(room.view.settings, room.used).filter((item) => item.theme === theme);
  if (!options.length) return false;
  const card = options[randomInt(options.length)];
  room.question = card;
  room.used.add(card.id);
  room.attempts.clear();
  room.view.turn = { stage: "answer", ...getClue(card), judgeId: player.id, stealing: false };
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
  room.view.turn = { stage: "reveal", prompt: room.question.prompt, key: getAnswer(room.question), winnerId, coins };
}

function openSteal(room: Room) {
  if (!room.question) return;
  const eligible = room.view.players.filter(({ id }) => id !== room.view.activePlayerId && !room.attempts.has(id));
  if (!eligible.length || room.attempts.size >= 3) {
    reveal(room, null, 0);
    return;
  }
  room.view.turn = {
    stage: "buzz",
    ...getClue(room.question),
    eligible: eligible.map(({ id }) => id),
    endsAt: Date.now() + 8000,
  };
}

export function ruleOnAnswer(room: Room, player: PlayerView, correct: boolean) {
  const turn = room.view.turn;
  if (turn?.stage !== "check" || turn.judgeId !== player.id) return false;
  if (correct) {
    const coins = turn.stealing ? 3 : 5;
    player.coins += coins;
    reveal(room, player.id, coins);
  } else {
    openSteal(room);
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
  if (room.view.turn?.stage !== "reveal" || !player.isHost) return false;
  room.question = null;
  passDie(room);
  room.view.turn = { stage: "roll" };
  return true;
}
