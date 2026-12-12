import type { RoomSettings, Theme } from "./game-options";
import type { AnswerKey, QuestionAudio, QuestionImage } from "./question-bank";

export type PlayerView = {
  id: string;
  name: string;
  color: string;
  position: number;
  coins: number;
  isHost: boolean;
};

export type BoardRoll = {
  playerId: string;
  from: number;
  value: number;
  sequence: number;
  endsAt: number;
};

export type RoomView = {
  revision: number;
  code: string;
  settings: RoomSettings;
  players: PlayerView[];
  activePlayerId: string;
  previewStarted: boolean;
  turn: TriviaTurn | null;
  roll: BoardRoll | null;
};

export type TriviaTurn =
  | { stage: "roll" }
  | { stage: "theme"; choices: Theme[] }
  | (PublicClue & { stage: "answer" | "check"; judgeId: string; stealing: boolean })
  | (PublicClue & { stage: "buzz"; eligible: string[]; endsAt: number })
  | { stage: "reveal"; prompt: string; key: AnswerKey; winnerId: string | null; coins: number };

type PublicClue = {
  prompt: string;
  clueImage?: Pick<QuestionImage, "url" | "alt">;
  clueAudio?: Pick<QuestionAudio, "url">;
};

export type Seat = { playerId: string; token: string };
