"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Brand } from "./brand";
import { BoardPreview } from "./board-preview";
import {
  defaultSettings,
  difficulties,
  normalizeCode,
  playerColors,
  themes,
  type Difficulty,
  type PlayerColor,
  type Theme,
} from "@/lib/game-options";
import { rememberSeat, roomAction } from "@/lib/room-client";
import type { RoomView } from "@/lib/room-view";

export function Lobby({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"host" | "join" | "tv">(initialCode ? "join" : "host");
  const [code, setCode] = useState(normalizeCode(initialCode));
  const [name, setName] = useState("");
  const [color, setColor] = useState<PlayerColor | "">("");
  const [roomColors, setRoomColors] = useState<{ code: string; used: string[] }>();
  const [colorRefresh, setColorRefresh] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(defaultSettings.difficulty);
  const [selected, setSelected] = useState<Theme[]>(defaultSettings.themes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const unavailableColors = mode === "join" && roomColors?.code === code ? roomColors.used : [];
  const selectedColor = unavailableColors.includes(color) ? "" : color;

  useEffect(() => {
    if (mode !== "join" || code.length !== 5) return;
    const controller = new AbortController();
    fetch(`/api/rooms?code=${encodeURIComponent(code)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const { room } = await response.json() as { room: RoomView };
        if (!controller.signal.aborted) {
          setRoomColors({ code, used: room.players.map((player) => player.color) });
        }
      })
      .catch(() => { /* The join action reports room and connectivity errors. */ });
    return () => controller.abort();
  }, [mode, code, colorRefresh]);

  function toggleTheme(theme: Theme) {
    setSelected((previous) => previous.includes(theme)
      ? previous.filter((item) => item !== theme)
      : [...previous, theme]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "tv") {
      router.push(`/tv/${code}`);
      return;
    }
    if (mode === "host" && selected.length === 0) {
      setError("Choose at least one theme.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await roomAction(mode === "join"
        ? { action: "join", name, code, color: selectedColor || undefined }
        : { action: "create", name, color: selectedColor || undefined, settings: { difficulty, themes: selected } });
      if (result.seat) rememberSeat(result.room.code, result.seat);
      router.push(`/play/${result.room.code}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
      if (mode === "join") setColorRefresh((revision) => revision + 1);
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
            {mode !== "tv" && <label className="field">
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
            {mode !== "tv" && (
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
            {mode === "host" && (
              <>
                <fieldset>
                  <legend>Difficulty</legend>
                  <div className="difficulty-group">
                    {difficulties.map((option) => (
                      <label key={option} className="choice">
                        <input type="radio" name="difficulty" value={option} checked={option === difficulty}
                          onChange={() => setDifficulty(option)} />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="theme-field">
                  <legend>Themes</legend>
                  <div className="theme-grid">
                    {themes.map((theme) => (
                      <label key={theme.id} className="theme">
                        <input type="checkbox" checked={selected.includes(theme.id)}
                          onChange={() => toggleTheme(theme.id)} />
                        <span><i aria-hidden="true" style={{ backgroundColor: theme.color }} />{theme.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary-button" disabled={busy}>
              {busy ? "Connecting…" : mode === "host" ? "Create room" : mode === "join" ? "Join room" : "Open TV screen"} <span aria-hidden="true">↗</span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
