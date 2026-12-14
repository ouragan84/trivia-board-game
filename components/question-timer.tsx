import { useCopy } from "./language-controls";

export function QuestionTimer({ seconds, fraction }: { seconds: number; fraction: number }) {
  const t = useCopy();
  return (
    <div className="question-timer" role="timer" aria-label={t("{0} seconds left", seconds)}
      data-low={seconds <= 5}>
      <div className="timer-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${fraction})` }} />
      </div>
      <strong aria-hidden="true">{seconds}s</strong>
    </div>
  );
}
