"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Brand } from "./brand";
import { BoardPreview } from "./board-preview";
import {
  defaultSettings,
  difficulties,
  normalizeCode,
  themes,
  type Difficulty,
  type Theme,
} from "@/lib/game-options";
import { rememberSeat, roomAction } from "@/lib/room-client";

export function Lobby({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"host" | "join" | "tv">(initialCode ? "join" : "host");
  const [code, setCode] = useState(normalizeCode(initialCode));
  const [name, setName] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>(defaultSettings.difficulty);
  const [selected, setSelected] = useState<Theme[]>(defaultSettings.themes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
        ? { action: "join", name, code }
        : { action: "create", name, settings: { difficulty, themes: selected } });
      if (result.seat) rememberSeat(result.room.code, result.seat);
      router.push(`/play/${result.room.code}`);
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
            {mode !== "tv" && <label className="field">
              <span>Your name</span>
              <input value={name} onChange={(event) => setName(event.target.value)}
                required maxLength={24} autoComplete="nickname" placeholder="Player name" />
            </label>}
            {mode !== "host" ? (
              <label className="field">
                <span>Room code</span>
                <input className="code-input" value={code}
                  onChange={(event) => setCode(normalizeCode(event.target.value))}
                  minLength={5} maxLength={5} required autoComplete="off" placeholder="ABCDE" />
              </label>
            ) : (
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
