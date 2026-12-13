"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import { BoardScene } from "./board-scene";
import { Brand } from "./brand";
import { PlayerPiles, TrophyMark } from "./coin-payoff";
import { GameAudio } from "./game-audio";
import { TvLobby } from "./tv-lobby";
import { CluePlayer } from "./clue-player";
import { VideoClue } from "./video-clue";
import { QuestionTimer } from "./question-timer";
import { roadColor, roadName } from "@/lib/board";
import { useRoom, useTvHost } from "@/lib/room-client";
import { canSkipTurn, rankedPlayers } from "@/lib/room-view";
import { roundRules } from "@/lib/round-rules";
import { themes, trophyGoal, trophyPrice } from "@/lib/game-options";

export function TvRoom({ code }: { code: string }) {
  const hostToken = useTvHost(code);
  return <TvDisplay code={code} connection={useRoom(code)} hostToken={hostToken} />;
}

export function TvDisplay({
  code,
  connection: { room, error, rolling, secondsLeft, timeFraction, setRoom },
  embedded = false,
  hostToken,
}: {
  code: string;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
  hostToken?: string;
}) {
  const [qr, setQr] = useState("");
  const [trophy, setTrophy] = useState<string>();
  const stageRef = useRef<HTMLElement>(null);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const turn = room?.turn;
  const round = room?.roundType ? roundRules[room.roundType] : null;
  const exposed = turn?.stage === "award" || turn?.stage === "reveal";
  const image = exposed ? turn.key.image : turn && "clueImage" in turn ? turn.clueImage : undefined;
  const audio = exposed ? turn.key.audio : turn && "clueAudio" in turn ? turn.clueAudio : undefined;
  const video = exposed ? turn.key.video : turn && "clueVideo" in turn ? turn.clueVideo : undefined;
  const isMusicVideo = room?.roundType === "name-that-tune" && (video || (turn?.stage === "countdown" && turn.videoClue));
  const format = isMusicVideo ? "Music Video" : round?.name;
  const instruction = isMusicVideo ? "Watch the clip. Shout your guess." : round?.instruction;
  const awards = turn?.stage === "reveal" ? turn.awards : undefined;

  useEffect(() => {
    if (embedded) return;
    let mounted = true;
    const join = new URL("/", window.location.origin);
    join.searchParams.set("code", code);
    QRCode.toDataURL(join.href, { margin: 4, width: 720 }).then((data) => {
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

  if (!turn && !room.previewStarted) {
    return (
      <div className={embedded ? "tv-page" : "page tv-page tv-full"}>
        {!embedded && <header className="topbar"><Brand /></header>}
        <TvLobby room={room} qr={qr} hostToken={hostToken} embedded={embedded}
          onRoom={(next) => setRoom((previous) => previous && previous.revision > next.revision ? previous : next)} />
      </div>
    );
  }

  const theme = themes.find(({ id }) => id === room.selectedTheme);
  const phoneCue = !rolling && (turn?.stage === "picks" || turn?.stage === "estimate") ? "Everyone · use your phone"
    : turn?.stage === "award" ? "Moderator · use your phone"
    : !rolling && (turn?.stage === "roll" || turn?.stage === "theme" || turn?.stage === "fork" || turn?.stage === "shop"
      || turn?.stage === "reveal") ? `${active?.name ?? "Roller"} · use your phone` : null;
  const heading = turn?.stage === "finished" ? "Final standings"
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
        <div className="tv-content">
          <section className="tv-stage" ref={stageRef}>
            <GameAudio room={room} secondsLeft={secondsLeft} hasAudioClue={!!(audio || video)} />
            <div className="tv-heading">
              <span>{[
                room.finalRotation && turn?.stage !== "finished" ? "Final rotation" : null,
                theme?.name,
                !rolling ? format : null,
              ].filter(Boolean).join(" · ") || (room.previewStarted ? "Board preview" : `First to ${room.settings.trophyGoal ?? trophyGoal} trophies`)}</span>
              <h1 aria-live="polite">{heading}</h1>
              {turn?.stage === "shop" && active && <p className="tv-turn-owner">{active.name}’s turn</p>}
              {phoneCue && <p className="tv-phone-cue">{phoneCue}</p>}
            </div>
            <BoardScene players={room.players} roll={room.roll} onTrophyImage={setTrophy}
              activePlayerId={turn || room.previewStarted ? active?.id : undefined} />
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
                <span className="shop-trophy" aria-hidden="true"><TrophyMark image={trophy} /></span>
                <div><p className="question-state">{active?.name} · {active?.coins} coins</p><h2>Trophy · {trophyPrice} coins</h2></div>
              </article>
            )}
            {turn?.stage === "countdown" && round && (
              <article className="question-overlay round-countdown" aria-label={format}>
                <h2>{format}</h2>
                <p>{instruction}</p>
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
                      <span className="rank-trophies" aria-label={`${player.trophies} trophies`}>
                        <TrophyMark image={trophy} /> {player.trophies}
                      </span>
                      <span>{player.coins} coins</span>
                    </li>
                  ))}
                </ol>
              </article>
            )}
            {turn && "prompt" in turn && (
              <article className={`question-overlay ${image || (video && !exposed) ? "has-image" : ""}`}
                key={turn.stage === "reveal" ? "result" : "clue"}>
                <div>
                  <div className="question-status">
                    <p className="question-state" role="status">
                      {turn.stage === "award" ? "Moderator is awarding coins" : turn.stage === "reveal" ? "Answer" : instruction}
                    </p>
                  </div>
                  {"endsAt" in turn && secondsLeft !== null && timeFraction !== null
                    && <QuestionTimer seconds={secondsLeft} fraction={timeFraction} />}
                  <h2>{exposed ? turn.key.answer : turn.prompt}</h2>
                  {awards && <div className="round-winners" aria-label="Round results">
                    {awards.length === 0 && <span className="no-winner">No winner this round</span>}
                    {awards.map(({ playerId, placement, coins }) => {
                      const player = room.players.find(({ id }) => id === playerId);
                      if (!player) return null;
                      const change = turn.stage === "reveal" ? turn.coinChanges.find((item) => item.playerId === playerId) : undefined;
                      return (
                        <span className="winner-chip" key={playerId} data-place={placement}
                          style={{ "--player-color": player.color } as CSSProperties}>
                          <i aria-hidden="true" />
                          <strong>{placement === 2 ? "Second" : room.roundType === "closest-to" ? "Closest" : "Winner"}</strong>
                          {player.name}
                          {change && change.before === change.after ? " · At cap" : ` · +${change ? change.after - change.before : coins}`}
                        </span>
                      );
                    })}
                  </div>}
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
                        <li key={playerId}>
                          <b style={{ color: room.players.find(({ id }) => id === playerId)?.color }}>
                            {room.players.find(({ id }) => id === playerId)?.name}
                          </b> {answer}{detail && ` · ${detail}`}
                        </li>
                      ))}
                    </ul>
                  )}
                  {audio && (
                    <figure className="question-audio">
                      <CluePlayer key={audio.url} url={audio.url} active={!exposed}
                        startSeconds={audio.startSeconds} clipSeconds={audio.clipSeconds} />
                      {exposed && turn.key.audio?.credit && <figcaption>
                        <a href={turn.key.audio.sourceUrl} target="_blank" rel="noreferrer">{turn.key.audio.credit}</a>
                        {turn.key.audio.licenseUrl && <> · <a href={turn.key.audio.licenseUrl} target="_blank" rel="noreferrer">License</a></>}
                      </figcaption>}
                    </figure>
                  )}
                </div>
                {image && (
                  <figure>
                    <img src={image.url} alt={image.alt} />
                    {exposed && turn.key.image?.credit && <figcaption>
                      <a href={turn.key.image.sourceUrl} target="_blank" rel="noreferrer">{turn.key.image.credit}</a>
                      {turn.key.image.licenseUrl && <> · <a href={turn.key.image.licenseUrl} target="_blank" rel="noreferrer">License</a></>}
                    </figcaption>}
                  </figure>
                )}
                {video && <VideoClue key={`${video.videoId}-${exposed}`} {...video} active={!exposed} />}
              </article>
            )}
          </section>
        </div>
        <aside className="tv-sidebar">
          <PlayerPiles players={room.players} source={stageRef} trophy={trophy} awards={awards}
            activeId={turn?.stage !== "finished" && (room.previewStarted || turn) ? active?.id : undefined} />
        </aside>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
