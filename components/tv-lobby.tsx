"use client";

import { useState } from "react";
import { difficulties, themes, trophyGoal, type Difficulty, type Theme } from "@/lib/game-options";
import { roomAction } from "@/lib/room-client";
import type { RoomView } from "@/lib/room-view";
import { defaultPlayerPawn, playerPawns } from "@/lib/player-pawns";
import { PawnMiniature } from "./pawn-miniature";

export function TvLobby({ room, hostToken, qr, embedded, onRoom }: {
  room: RoomView;
  hostToken?: string;
  qr: string;
  embedded: boolean;
  onRoom: (room: RoomView) => void;
}) {
  const [difficulty, setDifficulty] = useState(room.settings.difficulty);
  const [selected, setSelected] = useState(room.settings.themes);
  const [goal, setGoal] = useState(String(room.settings.trophyGoal ?? trophyGoal));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const connected = room.players.filter((player) => player.connected);
  const validGoal = Number.isSafeInteger(Number(goal)) && Number(goal) > 0;

  async function manage(action: string, data: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    try {
      const response = await roomAction({ action, code: room.code, token: hostToken, ...data });
      onRoom(response.room);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: Theme) {
    setSelected((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
  }

  return (
    <section className={`tv-join-lobby ${embedded ? "embedded-lobby" : ""}`} aria-label="TV lobby">
      <div className="tv-join-card">
        <h1>Join the game</h1>
        {qr && <img className="room-qr" src={qr} width={480} height={480} alt="Scan to join on your phone" />}
        <strong aria-label={`Room code ${room.code}`}>{room.code}</strong>
        <p>{connected.length} {connected.length === 1 ? "player" : "players"} connected</p>
      </div>
      <div className="tv-lobby-controls">
        {hostToken ? (
          <form onSubmit={(event) => {
            event.preventDefault();
            void manage("start-trivia", { settings: { ...room.settings, difficulty, trophyGoal: Number(goal), themes: selected } });
          }}>
            <div className="tv-lobby-fields">
              <label className="field">Moderator
                <select value={room.assignedModeratorId ?? ""} disabled={busy || !connected.length}
                  onChange={(event) => void manage("assign-moderator", { playerId: event.target.value })}>
                  <option value="" disabled>Waiting for players</option>
                  {room.players.map(({ id, name, connected: online }) => <option key={id} value={id} disabled={!online}>{name}</option>)}
                </select>
              </label>
              <label className="field">Difficulty
                <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
                  {difficulties.map((level) => <option key={level}>{level}</option>)}
                </select>
              </label>
              <label className="field">Trophies to win
                <input type="number" inputMode="numeric" value={goal} min="1" required onChange={(event) => setGoal(event.target.value)} />
              </label>
            </div>
            <fieldset>
              <legend>Themes</legend>
              <div className="theme-grid">
                {themes.map((theme) => <label key={theme.id} className="theme">
                  <input type="checkbox" checked={selected.includes(theme.id)} onChange={() => toggle(theme.id)} />
                  <span><i aria-hidden="true" style={{ backgroundColor: theme.color }} />{theme.name}</span>
                </label>)}
              </div>
            </fieldset>
            <div className="tv-lobby-actions">
              <button className="primary-button" disabled={busy || !connected.length || !selected.length || !validGoal}>Start game</button>
              {embedded && <button type="button" className="secondary-button" disabled={busy || !connected.length}
                onClick={() => void manage("start-preview")}>Board preview</button>}
            </div>
          </form>
        ) : <p>Waiting for the host to start</p>}
        <ul className="tv-lobby-seats" aria-label="Joined players">
          {room.players.map(({ id, name, color, pawn = defaultPlayerPawn, connected: online }) => <li key={id} className={online ? "" : "seat-offline"}>
            <PawnMiniature pawn={pawn} color={color} />
            <i aria-hidden="true" style={{ backgroundColor: color }} />
            <span><strong>{name}</strong><br /><small>{playerPawns[pawn].name} · {online ? "Connected" : "Offline"}</small></span>
          </li>)}
        </ul>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
