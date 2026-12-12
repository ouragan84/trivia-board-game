export const themes = [
  { id: "film", name: "Film & TV", color: "#ffb36a" },
  { id: "games", name: "Video games", color: "#a693ff" },
  { id: "geography", name: "Geography", color: "#74e2b2" },
  { id: "history", name: "History", color: "#ffc768" },
  { id: "science", name: "Science & nature", color: "#75d6f2" },
  { id: "arts", name: "Arts & culture", color: "#ffa4bf" },
] as const;

export const difficulties = ["Mixed", "Easy", "Medium", "Hard"] as const;
export type Theme = (typeof themes)[number]["id"];
export type Difficulty = (typeof difficulties)[number];

export type RoomSettings = {
  difficulty: Difficulty;
  themes: Theme[];
};

export const defaultSettings: RoomSettings = {
  difficulty: "Mixed",
  themes: themes.map(({ id }) => id),
};

export const playerColors = ["#ff885d", "#9c8cff", "#f8d05a", "#70e5bb", "#ff9ed1", "#79d8ff"];
export const boardLength = 16;
export const rollDuration = 2500;

export function normalizeCode(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
}
