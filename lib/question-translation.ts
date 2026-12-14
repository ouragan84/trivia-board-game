import type { RoomView, TriviaTurn } from "./room-view";

export function questionText(turn: TriviaTurn | null | undefined): string[] {
  if (!turn || !("prompt" in turn)) return [];
  if (turn.stage === "award" || turn.stage === "reveal") {
    return [...new Set([turn.key.answer, turn.key.explanation,
      ...(turn.key.answerParts?.map(({ answer }) => answer) ?? []),
    ].filter((text): text is string => !!text))];
  }
  return [...new Set([turn.prompt, ...(turn.stage === "picks" ? turn.choices
    : turn.stage === "estimate" && turn.unit ? [turn.unit] : [])])];
}

export function frenchQuestionText(room: RoomView | null, original: string) {
  if (!room?.settings.translateQuestions || !room.french) return;
  const source = questionText(room.turn);
  if (JSON.stringify(source) === room.french.source) return room.french.lines[source.indexOf(original)];
}
