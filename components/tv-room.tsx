"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { BoardScene } from "./board-scene";
import { Brand } from "./brand";
import { CoinPayoff } from "./coin-payoff";
import { useRoom } from "@/lib/room-client";
import { roundRules } from "@/lib/round-rules";
import { themes } from "@/lib/game-options";

export function TvRoom({ code }: { code: string }) {
  const connection = useRoom(code);
  return <TvDisplay code={code} connection={connection} />;
}

export function TvDisplay({
  code,
  connection: { room, error, rolling, buzzerSeconds },
  embedded = false,
}: {
  code: string;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
}) {
  const [qr, setQr] = useState("");
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const turn = room?.turn;
  const speaker = turn?.stage === "answer" || turn?.stage === "check"
    ? room?.players.find(({ id }) => id === turn.judgeId)?.name : "";
  const winner = turn?.stage === "reveal" && room?.players.find(({ id }) => id === turn.winnerId);
  const image = turn?.stage === "reveal" ? turn.key.image : turn && "clueImage" in turn ? turn.clueImage : undefined;
  const audio = turn?.stage === "reveal" ? turn.key.audio : turn && "clueAudio" in turn ? turn.clueAudio : undefined;

  useEffect(() => {
    if (embedded) return;
    let mounted = true;
    const join = new URL("/", window.location.origin);
    join.searchParams.set("code", code);
    QRCode.toDataURL(join.href, { margin: 2, width: 200 }).then((data) => {
      if (mounted) setQr(data);
    }).catch(() => { /* The room code also works without a QR image. */ });
    return () => { mounted = false; };
  }, [code, embedded]);

  if (!room) {
    return (
      <div className={embedded ? "" : "page controller-page"}>
        {!embedded && <header className="topbar"><Brand /></header>}
        <section className="controller-card">
          <h1>{error ? "Room unavailable" : "Opening room…"}</h1>
          {error && <p className="error" role="alert">{error}</p>}
          {error && <Link className="secondary-button" href="/">Back to Game Night</Link>}
        </section>
      </div>
    );
  }

  return (
    <div className={embedded ? "tv-page" : "page tv-page tv-full"}>
      {!embedded && <header className="topbar"><Brand /><span className="room-tag">{code}</span></header>}
      <div className="tv-layout">
        <div className={turn?.stage === "reveal" ? "tv-content has-payoff" : "tv-content"}>
          <section className="tv-stage">
            <div className="tv-heading">
              <span>{room.roundType ? roundRules[room.roundType].name : room.previewStarted ? "Board preview" : "Lobby"}</span>
              <h1 aria-live="polite">
                {!turn && !room.previewStarted ? "Join the room" : rolling ? "Rolling…"
                  : room.roundType === "open-buzzer" && turn && "prompt" in turn ? "Everyone plays"
                  : `${active?.name ?? "Next player"}’s turn`}
              </h1>
            </div>
            <BoardScene players={room.players} roll={room.roll} />
            {room.roll && !rolling && <output className="tv-result">{room.roll.faces.join(" + ")} = {room.roll.value}</output>}
            {turn?.stage === "theme" && !rolling && turn.choices.length > 0 && (
              <div className="tv-theme-options" aria-label="Theme choices">
                {turn.choices.map((id) => {
                  const theme = themes.find((item) => item.id === id);
                  return theme && <span key={id} style={{ borderColor: theme.color }}>{theme.name}</span>;
                })}
              </div>
            )}
            {turn && "prompt" in turn && (
              <article className={`question-overlay ${image ? "has-image" : ""}`}>
                <div>
                  <div className="question-status">
                    <p className="question-state" role="status">
                      {turn.stage === "buzz" ? (turn.reopened ? "Buzz again" : "Buzz now")
                        : turn.stage === "ready" ? (audio ? "Listen first" : "Get ready")
                        : turn.stage === "answer" ? `${speaker}, say your answer`
                        : turn.stage === "check" ? "Checking the answer…" : winner ? `${winner.name} +${turn.coins} coins` : "Answer"}
                    </p>
                    {buzzerSeconds !== null && (
                      <span className="buzz-timer" role="timer" aria-label={`${buzzerSeconds} seconds left`}>{buzzerSeconds}s</span>
                    )}
                  </div>
                  <h2>{turn.stage === "reveal" ? turn.key.answer : turn.prompt}</h2>
                  {turn.stage === "reveal" && turn.key.explanation && <p>{turn.key.explanation}</p>}
                  {audio && (
                    <figure className="question-audio">
                      <audio key={audio.url} controls preload="none" src={audio.url} aria-label="Play the music clue" />
                      {turn.stage === "reveal" && turn.key.audio?.credit && <figcaption>
                        <a href={turn.key.audio.sourceUrl} target="_blank" rel="noreferrer">{turn.key.audio.credit}</a>
                      </figcaption>}
                    </figure>
                  )}
                </div>
                {image && (
                  <figure>
                    <img src={image.url} alt={image.alt} />
                    {turn.stage === "reveal" && turn.key.image?.credit && <figcaption>
                      <a href={turn.key.image.sourceUrl} target="_blank" rel="noreferrer">{turn.key.image.credit}</a>
                    </figcaption>}
                  </figure>
                )}
              </article>
            )}
          </section>
          {turn?.stage === "reveal" && <CoinPayoff players={room.players} changes={turn.coinChanges} />}
        </div>
        <aside className="tv-sidebar">
          {!embedded && <section className="join-instructions">
            {qr && <img className="room-qr" src={qr} width={160} height={160} alt="Scan to join on your phone" />}
            <span>Room code</span>
            <strong>{code}</strong>
          </section>}
          {turn?.stage !== "reveal" && <ul className="seat-list" aria-label="Players">
            {room.players.map((player) => (
              <li key={player.id} className={active?.id === player.id && (room.previewStarted || turn) ? "active-seat" : ""}>
                <i className="seat-avatar" style={{ background: player.color }} aria-hidden="true">{player.name.slice(0, 1).toUpperCase()}</i>{player.name}
                {turn && <span className="seat-coins" aria-label={`${player.coins} coins`}>{player.coins}</span>}
              </li>
            ))}
          </ul>}
        </aside>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
