import type { RoomSettings, Theme } from "./game-options";
import type { AnswerKey, QuestionAudio, QuestionImage, QuestionVideo } from "./question-bank";
import type { RoundType } from "./round-rules";
import type { HeldItem, ItemKind, ShopItemKind } from "./board-items";
import type { PlayerPawn } from "./player-pawns";
import type { AuctionTurn } from "./auction";
import type { Coordinate } from "./coordinates";

export type PlayerView = {
  id: string;
  name: string;
  color: string;
  pawn?: PlayerPawn;
  position: number;
  coins: number;
  trophies: number;
  items: HeldItem[];
  connected: boolean;
  stats?: Partial<Record<PlayerStat, number>>;
  categoryPicks?: Partial<Record<Theme, number>>;
};

export type PlayerStat = "questionsRight" | "coinsCollected" | "itemsPurchased" | "duelsWon" | "auctionsWon";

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
export type BoardCoinPile = { tile: number; coins: number };
export type BoardPickup = { playerId: string; tile: number; coins: number };
export type BoardEvent = { kind: "trap" | "chest" | "shield" | "mirror-shield" | "porcupocket" | "snare"; playerId: string; coins: number }
  | { kind: "steal"; playerId: string; coins: number; targetId?: string }
  | { kind: "swap"; playerId: string; ticket?: true };
export type GuessResult = { playerId: string; answer: string; detail?: string; coordinate?: Coordinate };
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
  tileCoins: BoardCoinPile[];
  boardPickup: BoardPickup | null;
  unopenedChests: number[];
  boardEvents: BoardEvent[];
  snares?: { tile: number; ownerId: string }[];
  duel?: { prize: ItemKind; winnerId?: string | null; tiebreak?: boolean; claimEndsAt?: number; declined?: boolean };
  finalRotation: boolean;
  shopPurchases?: number;
  french?: { source: string; lines: string[] };
  translationUnavailable?: boolean;
};

type PublicClue = {
  prompt: string;
  protectedTitles?: string[];
  partHeading?: string;
  clueImage?: Pick<QuestionImage, "url" | "alt" | "panorama" | "pixelated">;
  clueAudio?: Pick<QuestionAudio, "url" | "startSeconds" | "clipSeconds">;
  clueVideo?: QuestionVideo;
};

type PhoneClue = PublicClue & { submitted: string[]; skipped: string[]; endsAt: number };

export type Buzzer = {
  id: number;
  queue: string[];
  done: string[];
  remainingMs: number;
  phase: "answer" | "reminder" | "review";
  labels: string[];
  winners: (string | null)[];
};

export type PrivateAnswer = Pick<AnswerKey, "answer" | "answerParts" | "acceptedAnswers">;

export type TriviaTurn =
  | AuctionTurn
  | { stage: "roll" }
  | { stage: "adjust-roll"; rerolled: boolean }
  | { stage: "lucky-boots"; previousTile: number; endsAt: number }
  | { stage: "fork"; exits: readonly number[]; steps: number }
  | { stage: "shop"; steps: number; offers: ShopItemKind[]; sold: ("trophy" | ShopItemKind)[]; beforeRoll?: true }
  | { stage: "swap" }
  | { stage: "steal" }
  | { stage: "theme"; choices: Theme[] }
  | { stage: "countdown"; endsAt: number; partHeading?: string }
  | (PublicClue & { stage: "shout"; endsAt: number; buzzer?: Buzzer })
  | (PhoneClue & { stage: "picks"; choices: string[] })
  | (PhoneClue & { stage: "estimate"; unit: string })
  | (PhoneClue & { stage: "fill-blank" })
  | (PhoneClue & { stage: "map-pin" })
  | (PhoneClue & { stage: "put-in-order"; options: string[] })
  | { stage: "award"; buzzWinners?: string[]; prompt: string; key: AnswerKey; guesses?: GuessResult[] }
  | { stage: "reveal"; prompt: string; key: AnswerKey; coinChanges: CoinChange[]; awards: RoundAward[]; guesses?: GuessResult[]; resumed?: true }
  | { stage: "finished" };

export type Seat = { playerId: string; token: string };

export function isPhoneQuestion(turn: TriviaTurn | null | undefined) {
  return turn?.stage === "picks" || turn?.stage === "estimate" || turn?.stage === "fill-blank" ||
    turn?.stage === "map-pin" || turn?.stage === "put-in-order";
}

export function canSkipTurn(turn: TriviaTurn | null) {
  return turn?.stage === "roll" || turn?.stage === "adjust-roll" || turn?.stage === "fork" || turn?.stage === "shop"
    || turn?.stage === "swap" || turn?.stage === "steal" || turn?.stage === "theme" || turn?.stage === "reveal";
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
