export const roundRules = {
  "turn-and-steal": {
    name: "Turn & Steal",
    enabled: true,
    correctCoins: 5,
    stealCoins: 3,
    maxSteals: 3,
    buzzerMs: 8000,
  },
  "open-buzzer": {
    name: "Open Buzzer",
    enabled: true,
    correctCoins: 5,
    wrongCoins: 1,
    buzzerMs: 8000,
  },
};

export type RoundType = keyof typeof roundRules;

export function isRoundType(value: unknown): value is RoundType {
  return typeof value === "string" && Object.hasOwn(roundRules, value);
}

export const enabledRoundTypes = (Object.keys(roundRules) as RoundType[])
  .filter((type) => roundRules[type].enabled);
