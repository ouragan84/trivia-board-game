"use client";

import { useState } from "react";
import { Brand } from "./brand";
import { PhoneController } from "./phone-room";
import { TvDisplay } from "./tv-room";
import { defaultSettings } from "@/lib/game-options";
import { roomAction, useRoom } from "@/lib/room-client";
import type { Seat } from "@/lib/room-view";

type PlaytestRoom = { code: string; hostToken: string; seats: Seat[] };

export function Playtest() {
  const [test, setTest] = useState<PlaytestRoom>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mediaOnly, setMediaOnly] = useState(false);

  async function setUp(count: 3 | 4) {
    setBusy(true);
    setError("");
    try {
      const settings = mediaOnly ? { ...defaultSettings, questionSet: "media" } : defaultSettings;
      const created = await roomAction({ action: "create", settings });
      const { code } = created.room;
      if (!created.hostToken) throw new Error("Could not create the TV host.");
      const seats: Seat[] = [];
      for (let number = 1; number <= count; number++) {
        const joined = await roomAction({ action: "join", code, name: `Player ${number}` });
        if (!joined.seat) throw new Error(`Could not join Player ${number}.`);
        seats.push(joined.seat);
      }
      setTest({ code, hostToken: created.hostToken, seats });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not create the playtest.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page playtest-page">
      <header className="topbar playtest-header">
        <Brand />
        <h1>Split-screen playtest</h1>
        <div className="playtest-actions" aria-label="Open a new test room">
          <label className="playtest-media">
            <input type="checkbox" checked={mediaOnly} disabled={busy} onChange={(event) => setMediaOnly(event.target.checked)} />
            Media clues only
          </label>
          <button className="secondary-button" disabled={busy} onClick={() => setUp(3)}>3 players</button>
          <button className="secondary-button" disabled={busy} onClick={() => setUp(4)}>4 players</button>
        </div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {busy && <p className="muted" role="status">Opening room…</p>}
      {!test && !busy && <p className="muted playtest-help">Choose a player count to open the TV and all controllers in one tab.</p>}
      {test && <PlaytestScreens key={test.code} {...test} />}
    </main>
  );
}

function PlaytestScreens({ code, seats, hostToken }: PlaytestRoom) {
  const connection = useRoom(code, seats.map(({ token }) => token).join(","));
  return (
    <div className="playtest-layout">
      <section className="playtest-tv" aria-label="TV">
        <TvDisplay code={code} embedded connection={connection} hostToken={hostToken} />
      </section>
      <div className="playtest-phones" role="group" aria-label="Phone controllers">
        {seats.map((seat) => (
          <PhoneController key={seat.playerId} code={code} seat={seat} embedded connection={connection} />
        ))}
      </div>
    </div>
  );
}
