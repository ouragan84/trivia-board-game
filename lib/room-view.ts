import type { RoomSettings, Theme } from "./game-options";
import type { AnswerKey, QuestionAudio, QuestionImage, QuestionVideo } from "./question-bank";
import type { RoundType } from "./round-rules";
import type { PlayerPawn } from "./player-pawns";

export type PlayerView = {
  id: string;
  name: string;
  color: string;
  pawn?: PlayerPawn;
  position: number;
  coins: number;
  trophies: number;
  connected: boolean;
};

export type BoardRoll = {
  playerId: string;
  from: number;
  value: number;
  faces: [number, number];
  path: number[];
  showDice: boolean;
  sequence: number;
  endsAt: number;
};

export type CoinChange = { playerId: string; before: number; after: number };
export type GuessResult = { playerId: string; answer: string; detail?: string };
export type RoundAward = { playerId: string; coins: number; placement: 1 | 2 };

export type RoomView = {
  revision: number;
  code: string;
  settings: RoomSettings;
  players: PlayerView[];
  activePlayerId: string;
  moderatorId: string | null;
  assignedModeratorId: string | null;
  selectedTheme: Theme | null;
  previewStarted: boolean;
  roundType: RoundType | null;
  turn: TriviaTurn | null;
  roll: BoardRoll | null;
  finalRotation: boolean;
};

type PublicClue = {
  prompt: string;
  clueImage?: Pick<QuestionImage, "url" | "alt">;
  clueAudio?: Pick<QuestionAudio, "url" | "startSeconds" | "clipSeconds">;
  clueVideo?: QuestionVideo;
};

export type TriviaTurn =
  | { stage: "roll" }
  | { stage: "fork"; exits: readonly number[]; steps: number }
  | { stage: "shop"; steps: number }
  | { stage: "theme"; choices: Theme[] }
  | { stage: "countdown"; endsAt: number; videoClue?: boolean }
  | (PublicClue & { stage: "shout"; endsAt: number })
  | (PublicClue & { stage: "picks"; choices: string[]; submitted: string[]; endsAt: number })
  | (PublicClue & { stage: "estimate"; unit: string; submitted: string[]; endsAt: number })
  | { stage: "award"; prompt: string; key: AnswerKey }
  | { stage: "reveal"; prompt: string; key: AnswerKey; coinChanges: CoinChange[]; awards: RoundAward[]; guesses?: GuessResult[] }
  | { stage: "finished" };

export type Seat = { playerId: string; token: string };

export function canSkipTurn(turn: TriviaTurn | null) {
  return turn?.stage === "roll" || turn?.stage === "fork" || turn?.stage === "shop"
    || turn?.stage === "theme" || turn?.stage === "reveal";
}

export function rankedPlayers(players: readonly PlayerView[]) {
  const ordered = [...players].sort((a, b) => b.trophies - a.trophies || b.coins - a.coins);
  let rank = 0;
  return ordered.map((player, index) => {
    const previous = ordered[index - 1];
    if (!previous || previous.trophies !== player.trophies || previous.coins !== player.coins) rank = index + 1;
    return { player, rank };
  });
}
