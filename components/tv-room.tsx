"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { BoardScene } from "./board-scene";
import { Brand } from "./brand";
import { useRoom } from "@/lib/room-client";

export function TvRoom({ code }: { code: string }) {
  const connection = useRoom(code);
  return <TvDisplay code={code} connection={connection} />;
}

export function TvDisplay({
  code,
  connection: { room, error, rolling },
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
    <div className={embedded ? "tv-page" : "page tv-page"}>
      {!embedded && <header className="topbar"><Brand /><span className="room-tag">{code}</span></header>}
      <div className="tv-layout">
        <section className="tv-stage">
          <div className="tv-heading">
            <span>{turn ? "Trivia" : room.previewStarted ? "Board preview" : "Lobby"}</span>
            <h1 aria-live="polite">
              {!turn && !room.previewStarted ? "Join the room" : rolling ? "Rolling…" : `${active?.name ?? "Next player"}’s turn`}
            </h1>
          </div>
          <BoardScene players={room.players} roll={room.roll} />
          {room.roll && !rolling && <output className="tv-result">Rolled {room.roll.value}</output>}
          {turn && "prompt" in turn && (
            <article className={`question-overlay ${image ? "has-image" : ""}`}>
              <div>
                <p className="question-state" role="status">
                  {turn.stage === "buzz" ? "Buzz now" : turn.stage === "answer" ? `${speaker}, say your answer`
                    : turn.stage === "check" ? "Checking the answer…" : winner ? `${winner.name} +${turn.coins} coins` : "Answer"}
                </p>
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
        <aside className="tv-sidebar">
          {!embedded && <section className="join-instructions">
            {qr && <img className="room-qr" src={qr} width={160} height={160} alt="Scan to join on your phone" />}
            <span>Room code</span>
            <strong>{code}</strong>
          </section>}
          <ul className="seat-list" aria-label="Players">
            {room.players.map((player) => (
              <li key={player.id} className={active?.id === player.id && (room.previewStarted || turn) ? "active-seat" : ""}>
                <i style={{ background: player.color }} aria-hidden="true" />{player.name}
                {turn && <span className="seat-coins" aria-label={`${player.coins} coins`}>{player.coins}</span>}
              </li>
            ))}
          </ul>
        </aside>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
