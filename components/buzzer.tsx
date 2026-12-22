import { useEffect, type ReactNode } from "react";
import type { Buzzer, PlayerView, PrivateAnswer } from "@/lib/room-view";
import { useCopy } from "./language-controls";

function RemainingPart({ buzz }: { buzz: Buzzer }) {
  const t = useCopy();
  const remaining = buzz.winners.indexOf(null);
  if (!buzz.winners.some(Boolean) || remaining < 0) return null;
  return <strong className="buzz-target">{t("{0} still open", t(buzz.labels[remaining]))}</strong>;
}

export function BuzzLine({ buzz, players, seconds }: { buzz: Buzzer; players: PlayerView[]; seconds: number }) {
  const t = useCopy();
  const [current, ...waiting] = buzz.queue.map(id => players.find(p => p.id === id));
  if (!current) return null;
  const review = buzz.phase === "review";
  const reminder = buzz.phase === "reminder";
  return <div className="buzz-line" data-phase={buzz.phase}>
    <strong className="buzz-seconds" role="timer">{seconds}s</strong>
    <div className="buzz-now" role="status">
      <strong style={{ color: current.color }}>
        {t(review ? "{0} is checking" : reminder ? "{0}, check or pass" : "{0}, answer now", current.name)}
      </strong>
      <div>{t(review ? "Mark your result on your phone." : reminder ? "Tap Check my answer or Pass now." :
        "Then check on your phone or pass.")}</div>
    </div>
    <div className="buzz-queue">
      {waiting.length ? <>
        <b>{t("Up next")}</b>
        <div>{waiting.map((player, index) => player && <span key={player.id} style={{ color: player.color }}>
          {index + 2} · {player.name}
        </span>)}</div>
      </> : <b>{t(players.length > buzz.done.length + 1 ? "Buzz to join the queue" : "Last turn")}</b>}
    </div>
  </div>;
}

export function BuzzPhone({ buzz, player, players, timer, busy, answer, move, children }: {
  buzz: Buzzer;
  player: PlayerView;
  players: PlayerView[];
  timer: ReactNode;
  busy: boolean;
  answer?: PrivateAnswer;
  move: (choice: string) => void;
  children: ReactNode;
}) {
  const t = useCopy();
  const place = buzz.queue.indexOf(player.id);
  const current = players.find(p => p.id === buzz.queue[0]);
  const review = buzz.phase === "review";
  const reminder = buzz.phase === "reminder";
  const done = buzz.done.includes(player.id);
  useEffect(() => {
    if (place === 0 && !review) navigator.vibrate?.(reminder ? [150, 70, 150] : [70, 40, 70]);
  }, [place, reminder, review]);

  const pass = <button className="secondary-button" disabled={busy} onClick={() => move("pass")}>
    {t(review ? "I missed it" : "Pass")}</button>;
  if (place === 0 && review && answer) {
    const parts = answer.answerParts ?? [{ ...answer, label: "Answer" }];
    return <div className="buzz-phone buzz-check">
      <strong>{t("Only you can see this")}</strong>
      {timer}
      {parts.map((part, i) => buzz.winners[i] ? null :
        <div className="award-part-key" key={part.label}>
          <span>{t(part.label)}</span><strong>{part.answer}</strong>
          {!!part.acceptedAnswers?.length && <small>{t("Also accept {0}", part.acceptedAnswers.join(", "))}</small>}
        </div>)}
      {parts.length === 2 && !buzz.winners.some(Boolean) && <button className="primary-button"
        disabled={busy} onClick={() => move("both")}>{t("I got both")}</button>}
      {parts.map((part, i) => buzz.winners[i] ? null :
        <button className="primary-button" key={part.label} disabled={busy} onClick={() => move(i ? "second" : "first")}>
          {parts.length === 1 ? t("I got it right") : t("Got it · {0}", t(part.label))}
        </button>)}
      {pass}
    </div>;
  }
  return <div className="buzz-phone">
    <div className="buzz-caption" role="status">
      {current ? place === 0 ? t("Your turn") : t("{0} is up", current.name) : t("Buzzer")}
      {current && <small>{t("{0}s paused", Math.ceil(buzz.remainingMs / 1000))}</small>}
    </div>
    {timer}
    <RemainingPart buzz={buzz} />
    {done ? <><h1>{t("Turn over")}</h1><p>{t("Keep the answer quiet.")}</p></>
      : place === 0 ? <>
        <h1>{t(reminder || review ? "Check or pass" : "Say your answer")}</h1>
        <p>{t(reminder || review ? "Check your answer now or pass to the next player." : "You’ll have extra time to check it.")}</p>
        <button className="primary-button" disabled={busy} onClick={() => move("check")}>{t("Check my answer")}</button>
        {pass}
      </> : place > 0 ? <>
        <h1>{t("You’re #{0}", place + 1)}</h1>
        <p>{t("Wait for your turn to speak.")}</p>
      </> : <>
        <button className="buzz-button" disabled={busy} onClick={() => move("join")}>{t("BUZZ")}</button>
        <strong>{t(current ? "Tap to join the queue" : "Tap before you answer")}</strong>
      </>}
    {!done && children}
  </div>;
}
