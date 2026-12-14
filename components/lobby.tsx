"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Brand } from "./brand";
import { BoardPreview } from "./board-preview";
import { PawnMiniature } from "./pawn-miniature";
import {
  defaultSettings,
  nextPlayerColor,
  normalizeCode,
  playerColors,
  type PlayerColor,
} from "@/lib/game-options";
import { rememberSeat, rememberTvHost, roomAction, useRoom, useSeat } from "@/lib/room-client";
import { defaultPlayerPawn, playerPawns, type PlayerPawn } from "@/lib/player-pawns";

const pawnOptions = Object.keys(playerPawns) as PlayerPawn[];

export function Lobby({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"host" | "join" | "tv">(initialCode ? "join" : "host");
  const [code, setCode] = useState(normalizeCode(initialCode));
  const [name, setName] = useState("");
  const [color, setColor] = useState<PlayerColor | "">("");
  const [pawn, setPawn] = useState<PlayerPawn>(defaultPlayerPawn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const seat = useSeat(code);
  const { room: lookedUp, recognizedSeats } = useRoom(mode === "join" && code.length === 5 ? code : "", seat?.token ?? "");
  const joinRoom = mode === "join" && lookedUp?.code === code ? lookedUp : null;
  const inProgress = !!joinRoom?.turn;
  const knownPlayer = joinRoom?.players.find(({ id }) => id === seat?.playerId && recognizedSeats?.includes(id));
  const disconnected = inProgress && joinRoom.turn?.stage !== "finished"
    ? joinRoom.players.filter(({ connected }) => !connected) : [];
  const unavailableColors = joinRoom?.players.map(({ color }) => color) ?? [];
  const selectedColor = unavailableColors.includes(color) ? "" : color;
  const previewColor = selectedColor || nextPlayerColor(unavailableColors);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "tv") {
      router.push(`/tv/${code}`);
      return;
    }
    if (inProgress) return;
    await enterRoom(mode === "join"
      ? { action: "join", name, code, color: selectedColor || undefined, pawn }
      : { action: "create", settings: defaultSettings });
  }

  async function enterRoom(action: Record<string, unknown>) {
    setError("");
    setBusy(true);
    try {
      const result = await roomAction(action);
      if (result.hostToken) {
        rememberTvHost(result.room.code, result.hostToken);
        router.push(`/tv/${result.room.code}`);
      } else if (result.seat) {
        rememberSeat(result.room.code, result.seat);
        router.push(`/play/${result.room.code}`);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <header className="topbar"><Brand /><Link className="secondary-button" href="/playtest">Playtest</Link></header>
      <div className="lobby-layout">
        <section className="lobby-intro" aria-labelledby="lobby-title">
          <div className="intro-line"><span aria-hidden="true" /> Family trivia</div>
          <h1 id="lobby-title">Game <em>Night.</em></h1>
          <p>One TV. Everyone gets a turn.</p>
          <BoardPreview />
        </section>
        <section className="setup-card" aria-label="Room setup">
          <div className="switcher" role="group" aria-label="Room action">
            <button type="button" aria-pressed={mode === "host"} onClick={() => { setMode("host"); setError(""); }}>
              Host game
            </button>
            <button type="button" aria-pressed={mode === "join"} onClick={() => { setMode("join"); setError(""); }}>
              Join game
            </button>
            <button type="button" aria-pressed={mode === "tv"} onClick={() => { setMode("tv"); setError(""); }}>
              TV screen
            </button>
          </div>
          <form onSubmit={submit}>
            {mode === "join" && !inProgress && <label className="field">
              <span>Your name</span>
              <input value={name} onChange={(event) => setName(event.target.value)}
                required maxLength={24} autoComplete="nickname" placeholder="Player name" />
            </label>}
            {mode !== "host" && (
              <label className="field">
                <span>Room code</span>
                <input className="code-input" value={code}
                  onChange={(event) => setCode(normalizeCode(event.target.value))}
                  minLength={5} maxLength={5} required autoComplete="off" placeholder="ABCDE" />
              </label>
            )}
            {mode === "join" && !inProgress && (
              <fieldset>
                <legend>Token color</legend>
                <div className="token-colors">
                  {([{ name: "Auto", value: "" }, ...playerColors] as const).map((option) => {
                    const taken = unavailableColors.includes(option.value);
                    const label = taken ? `${option.name}, taken` : option.name;
                    return (
                      <label className="token-choice" key={option.name} title={label}>
                        <input type="radio" name="token-color" aria-label={label} disabled={taken}
                          checked={option.value === selectedColor} onChange={() => setColor(option.value)} />
                        <span aria-hidden="true" style={{ backgroundColor: option.value || undefined }}>
                          {option.value ? null : "Auto"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {mode === "join" && !inProgress && (
              <fieldset>
                <legend>Pawn shape</legend>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(82px, 1fr))", gap: 8 }}>
                  {pawnOptions.map((option) => (
                    <label key={option} style={{ display: "grid", justifyItems: "center", textAlign: "center", cursor: "pointer",
                      padding: 6, borderRadius: 10, border: `1px solid ${option === pawn ? previewColor : "var(--edge)"}` }}>
                      <PawnMiniature pawn={option} color={previewColor} size={52} />
                      <span>{playerPawns[option].name}</span>
                      <input type="radio" name="pawn-shape" checked={option === pawn} onChange={() => setPawn(option)} />
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {mode === "host" && <p className="muted">Open this on the computer you’re casting from. Players join on their phones.</p>}
            {inProgress && (
              <div className="rejoin-options">
                {!!disconnected.length && <strong>Were you already playing?</strong>}
                {knownPlayer && <Link className="secondary-button" href={`/play/${code}`}>Return as {knownPlayer.name}</Link>}
                {disconnected.filter(({ id }) => id !== knownPlayer?.id).map(({ id, name }) => (
                  <button type="button" className="secondary-button" key={id} disabled={busy}
                    onClick={() => enterRoom({ action: "rejoin", code, playerId: id })}>Rejoin as {name}</button>
                ))}
                <p className="muted">New players can join the next game.</p>
              </div>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            {!inProgress && <button className="primary-button" disabled={busy}>
              {busy ? "Connecting…" : mode === "host" ? "Create room" : mode === "join" ? "Join room" : "Open TV screen"} <span aria-hidden="true">↗</span>
            </button>}
          </form>
        </section>
      </div>
    </main>
  );
}
