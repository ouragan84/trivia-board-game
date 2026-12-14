"use client";

import Link from "next/link";
import { useState } from "react";
import { roadName } from "@/lib/board";
import { themes, trophyGoal, trophyPrice } from "@/lib/game-options";
import { formatCoinChange, roundRules, shoutCoins } from "@/lib/round-rules";
import { useRoom, useSeat, roomAction } from "@/lib/room-client";
import { canSkipTurn, type PlayerView, type Seat } from "@/lib/room-view";
import { PawnMiniature } from "./pawn-miniature";
import { defaultPlayerPawn, playerPawns } from "@/lib/player-pawns";
import { Brand } from "./brand";
import { QuestionTimer } from "./question-timer";

export function PhoneRoom({ code }: { code: string }) {
  const seat = useSeat(code);
  const connection = useRoom(code, seat?.token ?? "");
  return <PhoneController code={code} seat={seat} connection={connection} />;
}

export function PhoneController({
  code,
  seat,
  connection: { room, rolling, secondsLeft, timeFraction, error, setRoom, recognizedSeats },
  embedded = false,
}: {
  code: string;
  seat: Seat | null | undefined;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
}) {
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const player = room?.players.find(({ id }) => id === seat?.playerId);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const isTurn = !!player && active?.id === player.id;
  const turn = room?.turn;
  const round = room?.roundType ? roundRules[room.roundType] : null;
  const isMusicVideo = room?.roundType === "name-that-tune" && (turn?.stage === "shout" ? !!turn.clueVideo
    : turn?.stage === "countdown" && turn.videoClue);
  const timer = secondsLeft !== null && timeFraction !== null
    ? <QuestionTimer seconds={secondsLeft} fraction={timeFraction} /> : null;
  const moderating = !!player && room?.moderatorId === player.id;
  const skipTarget = moderating && !rolling && !active?.connected && canSkipTurn(turn ?? null) ? active : undefined;
  const reclaimed = !!player && !!recognizedSeats && !recognizedSeats.includes(player.id);

  async function perform(action: string, fields: Record<string, unknown> = {}) {
    if (!seat || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const next = await roomAction({ code, action, token: seat.token, ...fields });
      setRoom((previous) => previous?.code === next.room.code && previous.revision > next.room.revision ? previous : next.room);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  function rollControl() {
    return (
      <><h1>{rolling ? "Moving…" : isTurn ? "Your roll" : `${active?.name ?? "Next player"}’s roll`}</h1>
        {isTurn && !rolling && <button className="roll-button" onClick={() => perform("roll")} disabled={busy}>
          <span aria-hidden="true">⚄</span> Roll the dice
        </button>}
      </>
    );
  }

  function triviaControl() {
    if (!turn || !player || !room) return null;
    if (rolling || turn.stage === "roll") return rollControl();
    if (turn.stage === "fork") {
      if (!isTurn) return <h1>{active?.name} is choosing a road</h1>;
      return (
        <><h1>Choose a road</h1>
          <div className="theme-buttons">{turn.exits.map((exit) => (
            <button className="secondary-button" key={exit} disabled={busy}
              onClick={() => perform("choose-road", { exit })}>{roadName(exit)}</button>
          ))}</div>
        </>
      );
    }
    if (turn.stage === "shop") {
      if (!isTurn) return <h1>{active?.name} is at the shop</h1>;
      return (
        <><h1>Trophy shop</h1>
          <div className="ruling-buttons">
            <button className="primary-button" disabled={busy || player.coins < trophyPrice}
              onClick={() => perform("shop", { buy: true })}>Buy trophy · {trophyPrice} coins</button>
            <button className="secondary-button" disabled={busy}
              onClick={() => perform("shop", { buy: false })}>Skip shop</button>
          </div>
        </>
      );
    }
    if (turn.stage === "theme") {
      if (!turn.choices.length) return <>
        <h1>Out of questions</h1>
        {room.finalRotation && isTurn && (
          <button className="primary-button" onClick={() => perform("next")} disabled={busy}>Pass the dice</button>
        )}
      </>;
      if (!isTurn) return <h1>{active?.name} is picking a theme</h1>;
      return (
        <><h1>Pick a theme</h1>
          <p className="muted round-phone-label">{round?.name}</p>
          <div className="theme-buttons">
            {themes.filter(({ id }) => turn.choices.includes(id)).map((theme) => (
              <button className="secondary-button" key={theme.id} disabled={busy}
                onClick={() => perform("choose-theme", { theme: theme.id })}>
                <i aria-hidden="true" style={{ background: theme.color }} />{theme.name}
              </button>
            ))}
          </div>
        </>
      );
    }
    if (turn.stage === "countdown") {
      return <><h1>{isMusicVideo ? "Music Video" : round?.name}</h1>
        <p className="muted">{isMusicVideo ? "Watch the TV. Shout your guess." : round?.instruction}</p>
        <strong className="phone-countdown">{secondsLeft || 1}</strong></>;
    }
    if (turn.stage === "shout") {
      return (
        <><h1>{isMusicVideo ? "Watch, then shout" : round?.instruction}</h1>
          {timer}
          <p className="muted">Look up at the TV</p>
          {!turn.clueImage && !turn.clueAudio && !turn.clueVideo && <p className="phone-question">{turn.prompt}</p>}
          {moderating && <div className="ruling-buttons">
            <button className="primary-button" onClick={() => perform("reveal")} disabled={busy}>Reveal answer</button>
            {room.roundType === "shout-out" && <button className="secondary-button" disabled={busy}
              onClick={() => perform("reveal", { skip: true })}>Skip question</button>}
          </div>}
        </>
      );
    }
    if (turn.stage === "award") {
      return moderating
        ? <AwardCoins answer={turn.key.answer} variants={turn.key.acceptedAnswers} players={room.players}
          busy={busy} onSubmit={(ids) => perform("award", { ids })} />
        : <h1>{turn.key.answer}</h1>;
    }
    if (turn.stage === "picks" || turn.stage === "estimate") {
      if (turn.submitted.includes(player.id)) return <><h1>Locked in ✓</h1><p className="muted">Look up at the TV</p></>;
      return (
        <><h1>{round?.name}</h1>{timer}
          <p className="phone-question">{turn.prompt}</p>
          {turn.stage === "picks"
            ? <div className="pick-grid">{turn.choices.map((choice, index) => (
                <button className="pick-button" key={index} disabled={busy}
                  onClick={() => perform("answer", { value: index })}>
                  <span aria-hidden="true">{"ABCD"[index]}</span>{choice}
                </button>
              ))}</div>
            : <EstimateInput unit={turn.unit} busy={busy} onSubmit={(value) => perform("answer", { value })} />}
        </>
      );
    }
    if (turn.stage === "reveal") {
      const change = turn.coinChanges.find(({ playerId }) => playerId === player.id);
      const delta = change ? change.after - change.before : 0;
      return (
        <><h1>{delta ? formatCoinChange(delta) : turn.key.answer}</h1>
          {isTurn ? <button className="primary-button" onClick={() => perform("next")} disabled={busy}>Pass the dice</button>
            : <p className="muted">Look up at the TV</p>}
        </>
      );
    }
    return <h1>Final standings on TV</h1>;
  }

  const card = (
    <section className="controller-card" aria-label={embedded ? player?.name : undefined}>
      {!room || !player || reclaimed ? (
        <>
            <h1>{error || seat === null || reclaimed ? "Find your room" : "Connecting…"}</h1>
          {error && <p className="error" role="alert">{error}</p>}
          {(error || seat === null || room) &&
            <Link className="secondary-button" href={room ? `/?code=${code}` : "/"}>Join a room</Link>}
        </>
      ) : (
        <>
          <div className="controller-name">
            <i style={{ background: player.color }} aria-hidden="true" />
            <span>{player.name}</span>
            {turn && <span className="coin-balance">{player.coins} coins</span>}
            {turn && <span className="trophy-balance" aria-label={`${player.trophies} of ${room.settings.trophyGoal ?? trophyGoal} trophies`}>
              <span aria-hidden="true">🏆</span> {player.trophies}/{room.settings.trophyGoal ?? trophyGoal}
            </span>}
              {moderating && <small>{player.id === room.assignedModeratorId ? "Moderator" : "Acting moderator"}</small>}
          </div>
          {turn ? triviaControl() : room.previewStarted ? rollControl() : (
            <>
              <h1>You’re in.</h1>
              <figure style={{ margin: "0 0 14px" }}>
                <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size={144} />
                <figcaption>{playerPawns[player.pawn ?? defaultPlayerPawn].name}</figcaption>
              </figure>
              {!embedded && <ul className="seat-list" aria-label="Players">
                {room.players.map((item) => <li key={item.id}><i aria-hidden="true" style={{ background: item.color }} />{item.name}</li>)}
              </ul>}
              <p className="muted" role="status">Look up at the TV · waiting for the host</p>
            </>
          )}
          {skipTarget && <button className="secondary-button skip-offline" disabled={busy}
            onClick={() => perform("skip-offline")}>Skip {skipTarget.name}’s turn</button>}
          {(error || actionError) && <p className="error" role="alert">{actionError || error}</p>}
          {!embedded && <Link className="secondary-button tv-link" href={`/tv/${code}`} target="_blank" rel="noopener noreferrer">
            Open TV screen <span aria-hidden="true">↗</span>
          </Link>}
        </>
      )}
    </section>
  );
  if (embedded) return card;
  return (
    <main className="page controller-page">
      <header className="topbar"><Brand /><span className="room-tag">{code}</span></header>
      {card}
    </main>
  );
}

function EstimateInput({ unit, busy, onSubmit }: { unit: string; busy: boolean; onSubmit: (value: number) => void }) {
  const [entry, setEntry] = useState("");
  return (
    <form className="estimate-input" onSubmit={(event) => {
      event.preventDefault();
      if (entry) onSubmit(Number(entry));
    }}>
      <label>{unit === "year" ? "Your year" : `Your guess (${unit})`}
        <input value={entry} inputMode="numeric" pattern="[0-9]+" maxLength={12} autoComplete="off"
          onChange={(event) => setEntry(event.target.value.replace(/\D/g, ""))} required />
      </label>
      <button className="primary-button" disabled={busy || !entry}>Lock in</button>
    </form>
  );
}

function AwardCoins({ answer, variants, players, busy, onSubmit }: {
  answer: string;
  variants?: string[];
  players: PlayerView[];
  busy: boolean;
  onSubmit: (ids: string[]) => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  return (
    <><h1>{answer}</h1>
      {!!variants?.length && <p className="muted">{variants.join(" · ")}</p>}
      <p className="round-phone-label">Who got it?</p>
      <div className="award-options" role="group" aria-label="Who got it?">
        {players.map(({ id, name, color }) => (
          <button className="secondary-button" aria-pressed={ids.includes(id)} disabled={busy}
            key={id} onClick={() => setIds((selected) => selected.includes(id)
              ? selected.filter((item) => item !== id) : [...selected, id])}>
            <i style={{ background: color }} aria-hidden="true" />{name}
            {ids.includes(id) && <strong>+{shoutCoins(ids.length)}</strong>}
          </button>
        ))}
      </div>
      <button className="primary-button" disabled={busy} onClick={() => onSubmit(ids)}>
        {ids.length ? "Award coins" : "No winner"}
      </button>
    </>
  );
}
