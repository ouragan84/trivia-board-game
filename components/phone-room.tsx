"use client";

import Link from "next/link";
import { useState } from "react";
import { useRoom, useSeat, roomAction } from "@/lib/room-client";
import { themes } from "@/lib/game-options";
import type { AnswerKey } from "@/lib/question-bank";
import type { Seat } from "@/lib/room-view";
import { enabledRoundTypes, roundRules } from "@/lib/round-rules";
import { Brand } from "./brand";

export function PhoneRoom({ code }: { code: string }) {
  const seat = useSeat(code);
  const connection = useRoom(code);
  return <PhoneController code={code} seat={seat} connection={connection} />;
}

export function PhoneController({
  code,
  seat,
  connection: { room, rolling, error, setRoom },
  embedded = false,
}: {
  code: string;
  seat: Seat | null | undefined;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
}) {
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [answerKey, setAnswerKey] = useState<AnswerKey>();
  const player = room?.players.find(({ id }) => id === seat?.playerId);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const isTurn = !!player && active?.id === player.id;

  const turn = room?.turn;
  const openBuzzer = room?.roundType === "open-buzzer";
  const missCost = openBuzzer && player ? Math.min(player.coins, roundRules["open-buzzer"].wrongCoins) : 0;

  async function perform(action: string, fields: Record<string, unknown> = {}) {
    if (!seat || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const next = await roomAction({ code, action, token: seat.token, ...fields });
      setRoom(next.room);
      setAnswerKey(next.key);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  function triviaControl() {
    if (!turn || !player) return null;
    if (rolling) return <h1>Rolling…</h1>;
    if (turn.stage === "roll") {
      return isTurn ? (
        <><h1>Your roll</h1>
          <button className="roll-button" onClick={() => perform("roll")} disabled={busy}>
            <span aria-hidden="true">⚄</span> Roll the dice
          </button>
        </>
      ) : <h1>{active?.name}’s roll</h1>;
    }
    if (turn.stage === "theme") {
      if (!turn.choices.length) return <h1>Out of questions</h1>;
      if (!isTurn) return <h1>{active?.name} is picking</h1>;
      return (
        <><h1>Pick a theme</h1>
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
    if (turn.stage === "ready") {
      return (
        <><h1>{turn.clueAudio ? "Listen to the clip" : "Look at the TV"}</h1>
          {player.isHost && (
            <button className="primary-button" onClick={() => perform("open-buzzers")} disabled={busy}>
              Open buzzers
            </button>
          )}
        </>
      );
    }
    if (turn.stage === "buzz") {
      return turn.eligible.includes(player.id) ? (
        <><h1>{turn.reopened ? "Buzz again" : "Buzz now"}</h1>
          <button className="roll-button" onClick={() => perform("buzz")} disabled={busy}>Buzz!</button>
        </>
      ) : <h1>{openBuzzer ? "You’ve had your try" : "Open to the room"}</h1>;
    }
    if (turn.stage === "answer" || turn.stage === "check") {
      if (turn.judgeId !== player.id) return <h1>Listen for the answer</h1>;
      if (turn.stage === "check" && answerKey) {
        return (
          <><h1>{answerKey.answer}</h1>
            {!!answerKey.acceptedAnswers?.length && <p className="muted">{answerKey.acceptedAnswers.join(" · ")}</p>}
            <div className="ruling-buttons">
              <button className="secondary-button" onClick={() => perform("rule", { correct: false })} disabled={busy}>
                {missCost ? `Missed it −${missCost}` : "Missed it"}
              </button>
              <button className="primary-button" onClick={() => perform("rule", { correct: true })} disabled={busy}>Got it</button>
            </div>
          </>
        );
      }
      return (
        <><h1>{turn.stage === "answer" ? "Say your answer" : "Check your answer"}</h1>
          <button className="primary-button" onClick={() => perform("check-answer")} disabled={busy}>
            Show me the answer
          </button>
        </>
      );
    }
    if (turn.stage === "reveal") {
      return (
        <><h1>{turn.winnerId === player.id ? `+${turn.coins} coins` : "Answer revealed"}</h1>
          {isTurn && <button className="primary-button" onClick={() => perform("next")} disabled={busy}>Pass the dice</button>}
        </>
      );
    }
  }

  const card = (
      <section className="controller-card" aria-label={embedded ? player?.name : undefined}>
        {!room || !player ? (
          <>
            <h1>{error || seat === null ? "Find your room" : "Connecting…"}</h1>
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
              {player.isHost && <small>Moderator</small>}
            </div>
            {turn ? triviaControl() : !room.previewStarted ? (
              <>
                <h1>You’re in.</h1>
                {!embedded && <ul className="seat-list" aria-label="Players">
                  {room.players.map((item) => <li key={item.id}><i aria-hidden="true" style={{ background: item.color }} />{item.name}</li>)}
                </ul>}
                {player.isHost ? (
                  <div className="lobby-buttons">
                    {enabledRoundTypes.map((roundType) => (
                      <button className={roundType === "turn-and-steal" ? "primary-button" : "secondary-button"}
                        key={roundType} disabled={busy} onClick={() => perform("start-trivia", { roundType })}>
                        {roundRules[roundType].name}
                      </button>
                    ))}
                    <button className="secondary-button" disabled={busy} onClick={() => perform("start-preview")}>Board preview</button>
                  </div>
                ) : <p className="muted" role="status">Waiting for the moderator.</p>}
              </>
            ) : (
              <>
                <h1 aria-live="polite">{rolling ? "Rolling…" : isTurn ? "Your roll" : `${active?.name ?? "Next player"}’s roll`}</h1>
                {isTurn && !rolling && (
                  <button className="roll-button" onClick={() => perform("roll")} disabled={busy}>
                    <span aria-hidden="true">⚄</span> Roll the dice
                  </button>
                )}
              </>
            )}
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
