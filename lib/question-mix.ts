import type { RoundType } from "./round-rules";

export type QuestionHistory = { last?: RoundType; nonMedia: number };

const mediaWeights: Partial<Record<RoundType, number>> = {
  "picture-this": 5, "name-that-tune": 4, "song-year": 3, "guess-album": 2, "map-pin": 2, "in-focus": 2,
};

export function isMediaFormat(type: RoundType) {
  return mediaWeights[type] !== undefined;
}

export function afterQuestion(history: QuestionHistory, type: RoundType): QuestionHistory {
  return { last: type, nonMedia: isMediaFormat(type) ? 0 : history.nonMedia + 1 };
}

// One pool per playable format. A duel or exhausted theme may leave just one.
export function weightedPools<T extends { type: RoundType }>(pools: T[], history: QuestionHistory): T[] {
  const candidates = pools.length > 1 ? pools.filter(pool => pool.type !== history.last) : pools;
  const media = candidates.filter(pool => isMediaFormat(pool.type));
  const draw = history.nonMedia >= 3 && media.length ? media : candidates;
  return draw.flatMap(pool => Array<T>(mediaWeights[pool.type] ?? 1).fill(pool));
}
