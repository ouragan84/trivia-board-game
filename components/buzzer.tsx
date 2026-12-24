import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Buzzer, PlayerView } from "@/lib/room-view";
import { useCopy } from "./language-controls";

type QueueProps = { buzz: Buzzer; players: PlayerView[]; seconds: number };

function BuzzOrder({ buzz, players, seconds, self }: QueueProps & { self?: string }) {
  const t = useCopy();
  const current = players.find(p => p.id === buzz.queue[0]);
  const order = [...buzz.done, ...buzz.queue];
  return <div className="buzz-queue" style={{
    "--answered": buzz.done.length, "--waiting": buzz.queue.length,
  } as CSSProperties}>
    <div className="buzz-label">{t("Buzz order")}</div>
    <div className="buzz-window">
      <ol aria-label={t("Buzz order")}>
        {order.map((id, index) => {
          const player = players.find(p => p.id === id);
          const active = id === current?.id;
          return player && <li key={id} aria-current={active ? "step" : undefined}
            aria-hidden={index < buzz.done.length} style={{ "--pawn": player.color } as CSSProperties}>
            <span className="buzz-rank">{index + 1}</span>
            <span className="buzz-name">
              <strong>{player.name}{id === self && t(" (you)")}</strong>
              {active && <small>{t("Answer now")}</small>}
            </span>
            {active && seconds > 0 && <b className="buzz-seconds">{seconds}s</b>}
          </li>;
        })}
      </ol>
    </div>
  </div>;
}

export function BuzzLine(props: QueueProps) {
  const t = useCopy();
  const current = props.players.find(p => p.id === props.buzz.queue[0]);
  return <aside className="buzz-line">
    <div role="status" className="buzz-announcement">{current && t("{0}, answer now", current.name)}</div>
    {current ? <BuzzOrder {...props} /> : <strong className="buzz-ready">{t("Buzz in on your phone")}</strong>}
  </aside>;
}

export function BuzzPhone({ buzz, player, players, timer, busy, moderating, seconds, move, children }: {
  buzz: Buzzer;
  player: PlayerView;
  players: PlayerView[];
  timer: ReactNode;
  busy: boolean;
  moderating: boolean;
  seconds: number;
  move: (choice: "join" | "next" | "reveal") => void;
  children: ReactNode;
}) {
  const t = useCopy();
  const lastTap = useRef(-Infinity);
  const place = buzz.queue.indexOf(player.id);
  const current = players.find(p => p.id === buzz.queue[0]);
  const next = players.find(p => p.id === buzz.queue[1]);
  const done = buzz.done.includes(player.id);
  useEffect(() => {
    if (place === 0) navigator.vibrate?.([70, 40, 70]);
  }, [place]);

  if (moderating && current) return <div className="buzz-phone buzz-host">
    {children}
    <BuzzOrder buzz={buzz} players={players} seconds={seconds} self={player.id} />
    <button key={current.id} className="primary-button" disabled={busy}
      onClick={event => {
        // Ignore a second tap while the next speaker is sliding into place.
        if (event.timeStamp - lastTap.current < 380) return;
        lastTap.current = event.timeStamp;
        move(next ? "next" : "reveal");
      }}>
      {next ? t("Next player ({0})", next.name) : t("Move on to answer")}
    </button>
    {!done && place < 0 && <button className="buzz-join" disabled={busy}
      onClick={() => move("join")}>{t("Buzz in")}</button>}
  </div>;

  return <div className="buzz-phone">
    <div className="buzz-caption" role="status">
      {current ? place === 0 ? t("Your turn") : t("{0} is up", current.name) : t("Buzzer")}
      {current && <small>{t("{0}s paused", Math.ceil(buzz.remainingMs / 1000))}</small>}
    </div>
    {seconds > 0 && timer}
    {done ? <p>{t("You’ve answered.")}</p>
      : place === 0 ? <h1>{t("Say your answer")}</h1>
      : place > 0 ? <>
        <h1>{t("You’re #{0}", buzz.done.length + place + 1)}</h1>
        <p>{t("Wait for your turn to speak.")}</p>
      </> : <>
        <button className="buzz-button" disabled={busy} onClick={() => move("join")}>{t("BUZZ")}</button>
        <strong>{t(current ? "Tap to join the queue" : "Tap before you answer")}</strong>
      </>}
    {current && !seconds && <p>{t("Waiting for the moderator")}</p>}
    {!done && children}
  </div>;
}
