"use client";

import { useEffect, useState } from "react";
import type { CoinChange, PlayerView } from "@/lib/room-view";

const coinsPerStack = 6;
const maxDiscs = 3 * coinsPerStack;
const maxFlights = 8;
const leadIn = 150;
const flightTime = 390;
const stagger = 100;

function coinPosition(index: number) {
  return {
    left: Math.floor(index / coinsPerStack) * 27,
    bottom: (index % coinsPerStack) * 6 + 1,
  };
}

export function CoinPayoff({ players, changes }: { players: PlayerView[]; changes: CoinChange[] }) {
  const [elapsed, setElapsed] = useState(0);
  const flights = Math.min(maxFlights, Math.max(0, ...changes.map(({ before, after }) => Math.abs(after - before))));
  const duration = leadIn + Math.max(0, flights - 1) * stagger + flightTime;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setElapsed(duration);
      return;
    }
    const start = performance.now();
    let frame: number;
    const tick = (time: number) => {
      setElapsed(Math.min(duration, time - start));
      if (time - start < duration) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration]);

  return (
    <section className="coin-payoff" aria-label="Coin payoff">
      <h2>Coin payoff</h2>
      <ul className="coin-piles">
        {changes.map(({ playerId, before, after }) => {
          const player = players.find(({ id }) => id === playerId);
          if (!player) return null;
          const change = after - before;
          const gaining = change > 0;
          const flightCount = Math.min(Math.abs(change), maxFlights);
          const firstUpdate = leadIn + (gaining ? flightTime : 0);
          const completed = Math.max(0, Math.min(flightCount, 1 + Math.floor((elapsed - firstUpdate) / stagger)));
          const visible = completed === flightCount ? after : before + Math.sign(change) * completed;
          const stackSlots = Math.min(maxDiscs, Math.max(before, after));
          return (
            <li key={playerId} aria-label={`${player.name}, ${before} to ${after} coins`}>
              <span className="pile-name">
                <i className="pile-avatar" aria-hidden="true" style={{ background: player.color }}>
                  {player.name.slice(0, 1).toUpperCase()}
                </i>{player.name}
              </span>
              <div className="pile-count" aria-hidden="true">
                <div className="coin-stack" style={{ width: Math.max(1, Math.ceil(stackSlots / coinsPerStack)) * 27 + 6 }}>
                  {Array.from({ length: Math.min(visible, maxDiscs) }, (_, index) => (
                    <span className="coin-disc" key={index} style={coinPosition(index)} />
                  ))}
                  {Array.from({ length: flightCount }, (_, index) => (
                    <span key={`moving-${index}`} className={`coin-disc flying-coin ${gaining ? "coin-in" : "coin-out"}`}
                      style={{
                        ...coinPosition(Math.min(maxDiscs - 1, gaining ? before + index : before - 1 - index)),
                        animationDelay: `${leadIn + index * stagger}ms`,
                        animationDuration: `${flightTime}ms`,
                      }} />
                  ))}
                </div>
                <div className="pile-balance">
                  <strong>{visible} {visible === 1 ? "coin" : "coins"}</strong>
                  {change !== 0 && <small className={gaining ? "coin-gain" : "coin-loss"}>
                    {Math.abs(change)} {gaining ? "earned" : "lost"}
                  </small>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
