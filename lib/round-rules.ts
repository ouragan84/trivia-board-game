export const buzzWindowMs = 30_000;
export const buzzTurnMs = 10_000;
export const buzzReminderMs = 6_000;
export const buzzReviewMs = 10_000;

export const roundRules = {
  "shout-out": { name: "Shout Out", instruction: "Say the answer out loud.", durationMs: 20_000 },
  "picture-this": { name: "Picture This", instruction: "Look at the TV. Shout the answer.", durationMs: 30_000 },
  "name-that-tune": { name: "Name That Tune", instruction: "Listen, then shout your guess.", durationMs: 30_000 },
  "song-year": { name: "Drop the Year", instruction: "Listen and enter the release year on your phone. Closest wins.", durationMs: 30_000 },
  "guess-album": { name: "Guess the Album", instruction: "Name the album from its cover.", durationMs: 30_000 },
  "in-focus": { name: "In Focus", instruction: "Shout the name as the portrait gets clearer.", durationMs: 30_000 },
  "quick-picks": { name: "Quick Picks", instruction: "Pick one answer on your phone.", durationMs: 20_000 },
  "closest-to": { name: "Closest To", instruction: "Enter your best guess on your phone.", durationMs: 20_000 },
  "fill-blank": { name: "Fill in the Blank", instruction: "Type the missing word or phrase on your phone.", durationMs: 30_000 },
  "map-pin": { name: "Map Pin", instruction: "Look at the photo, then drop a pin on your phone.", durationMs: 30_000 },
  "put-in-order": { name: "Put Three in Order", instruction: "Tap all three in the requested order on your phone.", durationMs: 20_000 },
} as const;

export type RoundType = keyof typeof roundRules;
export const roundTypes = Object.keys(roundRules) as RoundType[];

export function isSpokenRound(type: RoundType) {
  return type === "guess-album" || type === "in-focus" || type === "shout-out" || type === "picture-this" || type === "name-that-tune";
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

export function pickCoins(correctCount: number) {
  return correctCount === 1 ? 3 : correctCount > 1 ? 2 : 0;
}

export function matchesBlankAnswer(value: string, answers: readonly string[]) {
  const words = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
  const input = words(value);
  return answers.some((answer) => {
    const expected = words(answer);
    if (expected.length === 0) return false;
    return input.join("") === expected.join("") ||
      (expected.join("").length >= 3 && input.some((_, start) =>
        expected.every((word, offset) => input[start + offset] === word)));
  });
}
