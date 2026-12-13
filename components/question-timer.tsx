export function QuestionTimer({ seconds, fraction }: { seconds: number; fraction: number }) {
  return (
    <div className="question-timer" role="timer" aria-label={`${seconds} seconds left`}
      data-low={seconds <= 5}>
      <div className="timer-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${fraction})` }} />
      </div>
      <strong aria-hidden="true">{seconds}s</strong>
    </div>
  );
}
