"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { BoardScene } from "./board-scene";
import { Brand } from "./brand";
import { CoinPayoff } from "./coin-payoff";
import { roadColor, roadName } from "@/lib/board";
import { useRoom } from "@/lib/room-client";
import { canSkipTurn, rankedPlayers } from "@/lib/room-view";
import { roundRules } from "@/lib/round-rules";
import { themes, trophyGoal, trophyPrice } from "@/lib/game-options";

export function TvRoom({ code }: { code: string }) {
  return <TvDisplay code={code} connection={useRoom(code)} />;
}

export function TvDisplay({
  code,
  connection: { room, error, rolling, secondsLeft },
  embedded = false,
}: {
  code: string;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
}) {
  const [qr, setQr] = useState("");
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const turn = room?.turn;
  const round = room?.roundType ? roundRules[room.roundType] : null;
  const exposed = turn?.stage === "award" || turn?.stage === "reveal";
  const image = exposed ? turn.key.image : turn && "clueImage" in turn ? turn.clueImage : undefined;
  const audio = exposed ? turn.key.audio : turn && "clueAudio" in turn ? turn.clueAudio : undefined;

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

  const heading = !turn && !room.previewStarted ? "Join the room"
    : turn?.stage === "finished" ? "Final standings"
    : rolling ? `${(room.players.find(({ id }) => id === room.roll?.playerId) ?? active)?.name} is moving`
    : active && !active.connected && canSkipTurn(turn ?? null) ? `Waiting for ${active.name}`
    : turn?.stage === "shop" ? "Trophy shop"
    : turn?.stage === "fork" ? `${active?.name}, choose a road`
    : turn?.stage === "theme" && !turn.choices.length ? "Out of questions"
    : `${active?.name ?? "Next player"}’s turn`;

  return (
    <div className={embedded ? "tv-page" : "page tv-page tv-full"}>
      {!embedded && <header className="topbar"><Brand /><span className="room-tag">{code}</span></header>}
      <div className="tv-layout">
        <div className={turn?.stage === "reveal" ? "tv-content has-payoff" : "tv-content"}>
          <section className="tv-stage">
            <div className="tv-heading">
              <span>{[
                room.finalRotation && turn?.stage !== "finished" ? "Final rotation" : null,
                round && !rolling ? round.name : null,
              ].filter(Boolean).join(" · ") || (room.previewStarted ? "Board preview" : `First to ${trophyGoal} trophies`)}</span>
              <h1 aria-live="polite">{heading}</h1>
            </div>
            <BoardScene players={room.players} roll={room.roll} activePlayerId={turn || room.previewStarted ? active?.id : undefined} />
            {room.roll && !rolling && (!turn || turn.stage === "theme" || turn.stage === "fork")
              && <output className="tv-result">
              {room.roll.faces.join(" + ")} = {room.roll.value}
            </output>}
            {turn?.stage === "theme" && !rolling && turn.choices.length > 0 && (
              <div className="tv-theme-options" aria-label="Theme choices">
                {turn.choices.map((id) => {
                  const theme = themes.find((item) => item.id === id);
                  return theme && <span key={id} style={{ borderColor: theme.color }}>{theme.name}</span>;
                })}
              </div>
            )}
            {turn?.stage === "fork" && !rolling && (
              <div className="tv-theme-options" aria-label="Road choices">
                {turn.exits.map((exit) => <span key={exit} style={{ borderColor: `#${roadColor(exit).toString(16)}` }}>
                  {roadName(exit)}
                </span>)}
              </div>
            )}
            {turn?.stage === "shop" && !rolling && (
              <article className="question-overlay shop-overlay">
                <span className="shop-trophy" aria-hidden="true">🏆</span>
                <div><p className="question-state">{active?.name} · {active?.coins} coins</p><h2>Trophy · {trophyPrice} coins</h2></div>
              </article>
            )}
            {turn?.stage === "countdown" && round && (
              <article className="question-overlay round-countdown" aria-label={round.name}>
                <h2>{round.name}</h2>
                <p>{round.instruction}</p>
                <strong role="timer" key={secondsLeft}>{secondsLeft || 1}</strong>
              </article>
            )}
            {turn?.stage === "finished" && (
              <article className="question-overlay final-standings">
                <ol aria-label="Final standings">
                  {rankedPlayers(room.players).map(({ player, rank }) => (
                    <li key={player.id}>
                      <strong>{rank}</strong>
                      <i style={{ background: player.color }} aria-hidden="true" />
                      <span className="tv-seat-name">{player.name}</span>
                      <span aria-label={`${player.trophies} trophies`}><span aria-hidden="true">🏆</span> {player.trophies}</span>
                      <span>{player.coins} coins</span>
                    </li>
                  ))}
                </ol>
              </article>
            )}
            {turn && "prompt" in turn && (
              <article className={`question-overlay ${image ? "has-image" : ""}`}>
                <div>
                  <div className="question-status">
                    <p className="question-state" role="status">
                      {turn.stage === "award" ? "Moderator is awarding coins" : turn.stage === "reveal" ? "Answer" : round?.instruction}
                    </p>
                    {(turn.stage === "picks" || turn.stage === "estimate") && secondsLeft !== null && (
                      <span className="buzz-timer" role="timer" aria-label={`${secondsLeft} seconds left`}>{secondsLeft}s</span>
                    )}
                  </div>
                  <h2>{exposed ? turn.key.answer : turn.prompt}</h2>
                  {exposed && turn.key.explanation && <p>{turn.key.explanation}</p>}
                  {exposed && turn.key.sourceUrl && <p className="clue-source">
                    <a href={turn.key.sourceUrl} target="_blank" rel="noreferrer">Question source</a>
                  </p>}
                  {turn.stage === "picks" && <ol className="pick-tv-grid" aria-label="Answer choices">
                    {turn.choices.map((choice, index) => <li key={index}><b>{"ABCD"[index]}</b>{choice}</li>)}
                  </ol>}
                  {(turn.stage === "picks" || turn.stage === "estimate") && <p className="lock-count">
                    {turn.submitted.length} / {room.players.length} locked in
                  </p>}
                  {turn.stage === "reveal" && !!turn.guesses?.length && (
                    <ul className="guess-list" aria-label="Player answers">
                      {turn.guesses.map(({ playerId, answer, detail }) => (
                        <li key={playerId}><b>{room.players.find(({ id }) => id === playerId)?.name}</b> {answer}{detail && ` · ${detail}`}</li>
                      ))}
                    </ul>
                  )}
                  {audio && (
                    <figure className="question-audio">
                      <audio key={audio.url} controls autoPlay={!exposed} preload="auto"
                        src={audio.url} aria-label="Play the audio clue" />
                      {exposed && turn.key.audio?.credit && <figcaption>
                        <a href={turn.key.audio.sourceUrl} target="_blank" rel="noreferrer">{turn.key.audio.credit}</a>
                      </figcaption>}
                    </figure>
                  )}
                </div>
                {image && (
                  <figure>
                    <img src={image.url} alt={image.alt} />
                    {exposed && turn.key.image?.credit && <figcaption>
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
          {!embedded && !turn && <section className="join-instructions">
            {qr && <img className="room-qr" src={qr} width={160} height={160} alt="Scan to join on your phone" />}
            <span>Room code</span>
            <strong>{code}</strong>
          </section>}
          {turn?.stage !== "reveal" && turn?.stage !== "finished" && <ul className="seat-list" aria-label="Players">
            {room.players.map((player) => (
              <li key={player.id} className={[
                active?.id === player.id && (room.previewStarted || turn) ? "active-seat" : "",
                player.connected ? "" : "seat-offline",
              ].join(" ")}>
                <i className="seat-avatar" style={{ background: player.color }} aria-hidden="true">{player.name.slice(0, 1).toUpperCase()}</i>
                <span className="tv-seat-name">{player.name}</span>
                {turn && <span className="seat-coins" aria-label={`${player.coins} coins`}>{player.coins}</span>}
                {turn && <span className="seat-trophies" aria-label={`${player.trophies} trophies`}><span aria-hidden="true">🏆</span> {player.trophies}</span>}
              </li>
            ))}
          </ul>}
        </aside>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
