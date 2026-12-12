"use client";

import { useEffect, useState } from "react";
import type { CoinChange, PlayerView } from "@/lib/room-view";

export function CoinPayoff({ players, changes }: { players: PlayerView[]; changes: CoinChange[] }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }
    const start = performance.now();
    let frame: number;
    const tick = (time: number) => {
      const fraction = Math.max(0, Math.min(1, (time - start - 130) / 580));
      setProgress(1 - (1 - fraction) ** 3);
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="coin-payoff" aria-label="Coin payoff">
      <h2>Coin payoff</h2>
      <ul className="coin-piles">
        {changes.map(({ playerId, before, after }) => {
          const player = players.find(({ id }) => id === playerId);
          if (!player) return null;
          const visible = Math.round(before + (after - before) * progress);
          const change = after - before;
          return (
            <li key={playerId} aria-label={`${player.name}, ${before} to ${after} coins`}>
              <span className="pile-name">
                <i className="pile-avatar" aria-hidden="true" style={{ background: player.color }}>
                  {player.name.slice(0, 1).toUpperCase()}
                </i>{player.name}
              </span>
              <div className="pile-count" aria-hidden="true">
                <div className="pile-platform coin-stack">
                  {Array.from({ length: Math.min(visible, 7) }, (_, index) => (
                    <span className="coin-disc" key={index} style={{ bottom: index * 4 }} />
                  ))}
                  {Array.from({ length: Math.min(Math.abs(change), 7) }, (_, index) => (
                    <span key={`moving-${index}`} className={`coin-disc flying-coin ${change > 0 ? "coin-in" : "coin-out"}`}
                      style={{ animationDelay: `${index * 65}ms`, bottom: Math.min(after, 7) * 4 }} />
                  ))}
                </div>
                <span>{visible}</span>
                {change !== 0 && <small className={change > 0 ? "coin-gain" : "coin-loss"}>
                  {change > 0 ? `+${change}` : `−${-change}`}
                </small>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
