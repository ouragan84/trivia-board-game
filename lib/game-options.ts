export const themes = [
  { id: "film", name: "Film & TV", color: "#ffb36a" },
  { id: "games", name: "Video games", color: "#a693ff" },
  { id: "geography", name: "Geography", color: "#74e2b2" },
  { id: "history", name: "History", color: "#ffc768" },
  { id: "science", name: "Science & nature", color: "#75d6f2" },
  { id: "arts", name: "Arts & culture", color: "#ffa4bf" },
  { id: "music", name: "Music", color: "#ff8fba" },
  { id: "general", name: "Everyday Knowledge", color: "#e3d877" },
] as const;

export type Theme = (typeof themes)[number]["id"];

export type RoomSettings = {
  themes: Theme[];
  buzzer?: boolean;
  trophyGoal?: number;
  questionSet?: "media";
  translateQuestions?: boolean;
  frenchTrivia?: boolean;
};

export const defaultSettings: RoomSettings = {
  themes: themes.map(({ id }) => id),
};

export const playerColors = [
  { name: "Coral", value: "#ff885d" },
  { name: "Lavender", value: "#9c8cff" },
  { name: "Gold", value: "#f8d05a" },
  { name: "Mint", value: "#70e5bb" },
  { name: "Pink", value: "#ff9ed1" },
  { name: "Sky blue", value: "#79d8ff" },
] as const;

export type PlayerColor = (typeof playerColors)[number]["value"];

export function nextPlayerColor(takenColors: readonly string[]) {
  return playerColors.find(({ value }) => !takenColors.includes(value))?.value
    ?? `hsl(${(takenColors.length * 137.508) % 360}, 75%, 66%)`;
}
export const dieFlightMs = 1080;
export const luckyBootsDecisionMs = 5000;
export const boardStepMs = 225;
export const maxCoins = 20;
export const trophyPrice = 10;
export const trophyGoal = 3;
export const roundCountdownMs = 3000;

export function rollDuration(steps: number, flightMs = dieFlightMs) {
  return flightMs + steps * boardStepMs + 100;
}

export function normalizeCode(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
}
