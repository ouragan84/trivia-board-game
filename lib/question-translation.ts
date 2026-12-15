import type { RoomView, TriviaTurn } from "./room-view";

export function titleMatcher(titles: readonly string[]) {
  const escaped = [...new Set(titles.filter(Boolean))].sort((a, b) => b.length - a.length).map((title) =>
    title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]"));
  if (escaped.length) return new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${escaped.join("|")})(?![\p{L}\p{N}])`, "gu");
}

export function questionProtectedTitles(turn: TriviaTurn | null | undefined) {
  if (turn && "key" in turn) return turn.key.protectedTitles ?? [];
  return turn && "protectedTitles" in turn ? turn.protectedTitles ?? [] : [];
}

export async function translateQuestionLine(original: string, titles: readonly string[],
  translate: (line: string) => Promise<string>) {
  const matcher = titleMatcher(titles);
  const matches = matcher ? [...original.matchAll(matcher)] : [];
  if (!matches.length) return (await translate(original)).trim() || original;
  if (matches[0][0] === original) return original;

  // Give Chrome the entire sentence, then put the exact original spelling back.
  const parts: string[] = [];
  let end = 0;
  for (const match of matches) {
    parts.push(original.slice(end, match.index));
    end = match.index + match[0].length;
  }
  parts.push(original.slice(end));
  let prefix = "ZXQTITLE";
  while (original.toUpperCase().includes(prefix)) prefix = `X${prefix}`;
  const tokens = matches.map((_, index) => `${prefix}${index}QXZ`);
  const masked = parts.map((part, index) => part + (tokens[index] ?? "")).join("");
  const translated = (await translate(masked)).trim();
  const tokenPattern = new RegExp(`${prefix}(\\d+)QXZ`, "gi");
  const found = [...translated.matchAll(tokenPattern)].map((match) => Number(match[1]));
  if (found.length === tokens.length && tokens.every((_, index) => found.includes(index))) {
    return translated.replace(tokenPattern, (_, index) => matches[Number(index)][0]);
  }

  // If the translator rewrites a marker, translate the surrounding prose on its own.
  const fragments = [];
  for (const part of parts) {
    const text = part.trim();
    if (!/\p{L}/u.test(text)) {
      fragments.push(part);
      continue;
    }
    const translatedPart = (await translate(text)).trim();
    fragments.push(translatedPart ? part.replace(text, () => translatedPart) : part);
  }
  return fragments.map((part, index) => part + (matches[index]?.[0] ?? "")).join("").trim();
}

export function questionText(turn: TriviaTurn | null | undefined): string[] {
  if (!turn || !("prompt" in turn)) return [];
  if (turn.stage === "award" || turn.stage === "reveal") {
    return [...new Set([turn.key.answer, turn.key.explanation,
      ...(turn.key.answerParts?.map(({ answer }) => answer) ?? []),
    ].filter((text): text is string => !!text))];
  }
  return [...new Set([turn.prompt, ...(turn.stage === "picks" ? turn.choices
    : turn.stage === "put-in-order" ? turn.options
    : turn.stage === "estimate" && turn.unit ? [turn.unit] : [])])];
}

export function frenchQuestionText(room: RoomView | null, original: string) {
  if (!room?.settings.translateQuestions || !room.french) return;
  const source = questionText(room.turn);
  if (JSON.stringify(source) === room.french.source) return room.french.lines[source.indexOf(original)];
}
