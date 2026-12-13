"use client";

import { useState } from "react";
import { BoardScene } from "./board-scene";
import { boardPath } from "@/lib/board";
import { rollDuration } from "@/lib/game-options";
import type { BoardRoll, PlayerView } from "@/lib/room-view";

const initialPlayer: PlayerView = {
  id: "preview", name: "Preview", color: "#ff885d", position: 0, coins: 0, trophies: 0, isHost: false, connected: true,
};

export function BoardPreview() {
  const [player, setPlayer] = useState(initialPlayer);
  const [roll, setRoll] = useState<BoardRoll | null>(null);
  const [rolling, setRolling] = useState(false);

  function previewRoll() {
    const faces: [number, number] = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    const value = faces[0] + faces[1];
    const { path, tile } = boardPath(player.position, value);
    const duration = rollDuration(value);
    setRoll({
      playerId: player.id,
      from: player.position,
      sequence: (roll?.sequence ?? 0) + 1,
      value,
      faces,
      path,
      showDice: true,
      endsAt: Date.now() + duration,
    });
    setPlayer({ ...player, position: tile });
    setRolling(true);
    window.setTimeout(() => setRolling(false), duration);
  }

  return (
    <div className="preview-wrap">
      <BoardScene players={[player]} roll={roll} activePlayerId={roll ? player.id : undefined} />
      <div className="preview-controls">
        <button className="secondary-button" type="button" onClick={previewRoll} disabled={rolling}>
          {rolling ? "Rolling…" : "Try the dice"}
        </button>
        {!rolling && roll && <output className="rolled-number">{roll.faces.join(" + ")} = {roll.value}</output>}
      </div>
    </div>
  );
}
