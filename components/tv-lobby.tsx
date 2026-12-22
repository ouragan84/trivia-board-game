"use client";

import { useRef, useState } from "react";
import { themes, trophyGoal, type RoomSettings, type Theme } from "@/lib/game-options";
import { roomAction } from "@/lib/room-client";
import type { RoomView } from "@/lib/room-view";
import { defaultPlayerPawn, playerPawns } from "@/lib/player-pawns";
import { PawnMiniature } from "./pawn-miniature";
import { useCopy } from "./language-controls";

export function TvLobby({ room, hostToken, qr, embedded, onRoom, prepareTranslation }: {
  room: RoomView;
  hostToken?: string;
  qr: string;
  embedded: boolean;
  onRoom: (room: RoomView) => void;
  prepareTranslation: () => void;
}) {
  const t = useCopy();
  const [buzzer, setBuzzer] = useState(!!room.settings.buzzer);
  const [translate, setTranslate] = useState(!!room.settings.translateQuestions);
  const [frenchTrivia, setFrenchTrivia] = useState(!!room.settings.frenchTrivia);
  const [selected, setSelected] = useState(room.settings.themes);
  const [goal, setGoal] = useState(String(room.settings.trophyGoal ?? trophyGoal));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const connected = room.players.filter((player) => player.connected);
  const validGoal = Number.isSafeInteger(Number(goal)) && Number(goal) > 0;
  const settings = { ...room.settings, buzzer, trophyGoal: Number(goal), themes: selected, translateQuestions: translate, frenchTrivia };
  const canStart = !busy && !saving && connected.length > 0 && selected.length > 0 && validGoal;

  function saveSettings(change: Partial<RoomSettings>) {
    const next = { ...settings, ...change };
    if (!next.themes.length || !Number.isSafeInteger(next.trophyGoal) || (next.trophyGoal ?? 0) < 1) return;
    setSaving(true);
    setSaveError("");
    const save = saveQueue.current.then(async () => {
      if (saveQueue.current !== save) return;
      try {
        const response = await roomAction({ action: "save-settings", code: room.code, token: hostToken, settings: next });
        onRoom(response.room);
      } catch (failure) {
        if (saveQueue.current === save) setSaveError(failure instanceof Error ? failure.message : "Try again.");
      } finally {
        if (saveQueue.current === save) setSaving(false);
      }
    });
    saveQueue.current = save;
  }

  async function manage(action: string, data: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    try {
      const response = await roomAction({ action, code: room.code, token: hostToken, ...data });
      onRoom(response.room);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("Try again."));
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: Theme) {
    const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
    setSelected(next);
    saveSettings({ themes: next });
  }

  return (
    <section className={`tv-join-lobby ${embedded ? "embedded-lobby" : ""}`} aria-label={t("TV lobby")}>
      <div className="tv-join-card">
        <h1>{t("Join the game")}</h1>
        {qr && <img className="room-qr" src={qr} width={480} height={480} alt={t("Scan to join on your phone")} />}
        <strong aria-label={t("Room code {0}", room.code)}>{room.code}</strong>
        <p>{t(connected.length === 1 ? "{0} player connected" : "{0} players connected", connected.length)}</p>
      </div>
      <div className="tv-lobby-controls">
        {hostToken ? (
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!canStart) return;
            if (translate) prepareTranslation();
            void manage("start-trivia", { settings });
          }}>
            <div className="tv-lobby-fields">
              <label className="field">{t("Moderator")}
                <select value={room.assignedModeratorId ?? ""} disabled={busy || !connected.length}
                  onChange={(event) => void manage("assign-moderator", { playerId: event.target.value })}>
                  <option value="" disabled>{t("Waiting for players")}</option>
                  {room.players.map(({ id, name, connected: online }) => <option key={id} value={id} disabled={!online}>{name}</option>)}
                </select>
              </label>
              <label className="field">{t("Trophies to win")}
                <input type="number" inputMode="numeric" value={goal} min="1" required onChange={(event) => {
                  const value = event.target.value;
                  setGoal(value);
                  saveSettings({ trophyGoal: Number(value) });
                }} />
              </label>
            </div>
            <fieldset>
              <legend>{t("Themes")}</legend>
              <div className="theme-grid">
                {themes.map((theme) => <label key={theme.id} className="theme">
                  <input type="checkbox" checked={selected.includes(theme.id)} onChange={() => toggle(theme.id)} />
                  <span><i aria-hidden="true" style={{ backgroundColor: theme.color }} />{t(theme.name)}</span>
                </label>)}
              </div>
            </fieldset>
            <fieldset className="tv-lobby-checks">
              <legend>{t("Settings")}</legend>
              <label className="game-setting-check">
                <input type="checkbox" checked={buzzer} onChange={(event) => {
                  const checked = event.target.checked;
                  setBuzzer(checked);
                  saveSettings({ buzzer: checked });
                }} />
                {t("Buzzer mode")}
              </label>
              <label className="game-setting-check">
                <input type="checkbox" checked={frenchTrivia} onChange={(event) => {
                  const checked = event.target.checked;
                  setFrenchTrivia(checked);
                  saveSettings({ frenchTrivia: checked });
                }} />
                {t("Include French Trivia")}
              </label>
              <label className="game-setting-check">
                <input type="checkbox" checked={translate} onChange={(event) => {
                  const checked = event.target.checked;
                  setTranslate(checked);
                  saveSettings({ translateQuestions: checked });
                  if (checked) prepareTranslation();
                }} />
                {t("Translate questions and answers")}
              </label>
            </fieldset>
            <div className="tv-lobby-actions">
              <button className="primary-button" disabled={!canStart}>{t("Start game")}</button>
              {embedded && <button type="button" className="secondary-button" disabled={busy || saving || !connected.length}
                onClick={() => void manage("start-preview")}>{t("Board preview")}</button>}
            </div>
            {saving && <p className="language-note" role="status">{t("Saving settings…")}</p>}
            {saveError && <p className="error" role="alert">{t(saveError)}</p>}
          </form>
        ) : <p>{t("Waiting for the host to start")}</p>}
        <ul className="tv-lobby-seats" aria-label={t("Joined players")}>
          {room.players.map(({ id, name, color, pawn = defaultPlayerPawn, connected: online }) => <li key={id} className={online ? "" : "seat-offline"}>
            <PawnMiniature pawn={pawn} color={color} />
            <i aria-hidden="true" style={{ backgroundColor: color }} />
            <span><strong>{name}</strong><br /><small>{t(playerPawns[pawn].name)} · {online ? t("Connected") : t("Offline")}</small></span>
          </li>)}
        </ul>
        {error && <p className="error" role="alert">{t(error)}</p>}
      </div>
    </section>
  );
}
