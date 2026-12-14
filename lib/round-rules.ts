export const roundRules = {
  "shout-out": { name: "Shout Out", instruction: "Say the answer out loud.", durationMs: 20_000 },
  "picture-this": { name: "Picture This", instruction: "Look at the TV. Shout the answer.", durationMs: 30_000 },
  "name-that-tune": { name: "Name That Tune", instruction: "Listen, then shout your guess.", durationMs: 30_000 },
  "quick-picks": { name: "Quick Picks", instruction: "Pick one answer on your phone.", durationMs: 20_000 },
  "closest-to": { name: "Closest To", instruction: "Enter your best guess on your phone.", durationMs: 20_000 },
} as const;

export type RoundType = keyof typeof roundRules;
export const roundTypes = Object.keys(roundRules) as RoundType[];

export function isSpokenRound(type: RoundType) {
  return type === "shout-out" || type === "picture-this" || type === "name-that-tune";
}

export function formatCoinChange(delta: number) {
  return `${delta > 0 ? "+" : "−"}${Math.abs(delta)} ${Math.abs(delta) === 1 ? "coin" : "coins"}`;
}

export function shoutCoins(count: number) {
  return count === 1 ? 3 : count === 2 ? 2 : count > 2 ? 1 : 0;
}

export type PartCredit = { playerId: string; parts: 1 | 2 };

export function splitCoins(parts: 1 | 2, total: number) {
  return total > 2 ? parts : parts + 1;
}
