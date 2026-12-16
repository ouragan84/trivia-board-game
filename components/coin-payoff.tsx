"use client";

import { useCopy } from "./language-controls";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { loadCoinSprite } from "./board-props";
import type { PlayerView, RoundAward } from "@/lib/room-view";
import { boardItems } from "@/lib/board-items";
import { ItemMiniature } from "./item-miniature";
import { PawnMiniature } from "./pawn-miniature";
import { defaultPlayerPawn } from "@/lib/player-pawns";

const coinsPerStack = 10;
const stackPitch = 22;
const flightTime = 560;
const stagger = 122;
const maxFlights = 8;

function coinPosition(index: number) {
  return {
    left: Math.floor(index / coinsPerStack) * stackPitch,
    bottom: (index % coinsPerStack) * 3 + 1,
  };
}

export function TrophyMark({ image }: { image?: string }) {
  return image
    ? <img className="trophy-mark" src={image} alt="" />
    : <span className="trophy-mark trophy-fallback" aria-hidden="true">🏆</span>;
}

export function TrophyCount({ count, image, goal }: { count: number; image?: string; goal?: number }) {
  const t = useCopy();
  const visible = Math.min(count, 5);
  return <span className="score-trophies" role="img" aria-label={goal === undefined
    ? t(count === 1 ? "{0} trophy" : "{0} trophies", count)
    : t("{0} of {1} trophies", count, goal)}>
    <span className="score-trophy-models" data-count={visible} aria-hidden="true">
      {Array.from({ length: visible }, (_, index) => (
        image ? <TrophyMark image={image} key={index} /> : <ItemMiniature kind="trophy" key={index} />
      ))}
    </span>
    <b key={count} className="trophy-pop" aria-hidden="true">{goal === undefined ? count : `${count}/${goal}`}</b>
  </span>;
}

export function PlayerPiles({ players, activeId, awards, source, trophy, isAuction = false }: {
  players: PlayerView[];
  activeId?: string;
  awards?: RoundAward[];
  source: RefObject<HTMLElement | null>;
  trophy?: string;
  isAuction?: boolean;
}) {
  const [coinImage, setCoinImage] = useState<string>();
  useEffect(() => {
    let active = true;
    void loadCoinSprite().then((image) => { if (active) setCoinImage(image); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const t = useCopy();
  return (
    <ul className="tv-piles" aria-label={t("Player scores")} data-coin-model={!!coinImage}
      style={coinImage ? { "--board-coin-image": `url(${coinImage})` } as CSSProperties : undefined}>
      {players.map((player) => {
        const award = awards?.find(({ playerId }) => playerId === player.id);
        return (
          <li key={player.id} className={`tv-pile ${player.connected ? "" : "seat-offline"}`}
            data-active={player.id === activeId}
            data-winner={award?.placement === 1}
            style={{ "--player-color": player.color } as CSSProperties}>
            <div className="pile-activity">
              <div className="pile-name">
                <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size="var(--score-pawn, 28px)" />
                <strong>{player.name}</strong>
              </div>
              <CoinStack coins={player.coins} source={source} isAuction={isAuction} />
            </div>
            <div className="pile-collection">
              {player.items.length > 0 && <ul className="item-bag tv-item-bag" aria-label={t("{0}’s items", player.name)}>
                {player.items.map(({ kind, uses }, index) => (
                  <li key={`${kind}-${index}`} aria-label={kind === "big-purse" ? t(boardItems[kind].name)
                    : t("{0}, {1} left", t(boardItems[kind].name), uses)} title={boardItems[kind].name}>
                    <ItemMiniature kind={kind} /><b>{kind === "big-purse" ? "∞" : uses}</b>
                  </li>
                ))}
              </ul>}
              <div className="pile-trophies">
                <span className="pile-stat-label" aria-hidden="true">{t("Trophies")}</span>
                <TrophyCount count={player.trophies} image={trophy} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function CoinStack({ coins, source, isAuction }: { coins: number; source: RefObject<HTMLElement | null>; isAuction: boolean }) {
  const t = useCopy();
  const slot = useRef<HTMLDivElement>(null);
  const previous = useRef(coins);
  const [motion, setMotion] = useState<{ from: number; to: number; dx: number; dy: number; id: number }>();
  const [elapsed, setElapsed] = useState(0);
  const delta = motion ? motion.to - motion.from : 0;
  const arrivals = Math.min(Math.abs(delta), maxFlights);
  const start = delta > 0 ? flightTime : 0;
  const completed = Math.max(0, Math.min(arrivals, 1 + Math.floor((elapsed - start) / stagger)));
  const visible = motion && completed < arrivals ? motion.from + Math.sign(delta) * completed : coins;

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = coins;
    const destination = slot.current?.getBoundingClientRect();
    if (!destination || from === coins || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const origin = source.current?.getBoundingClientRect();
    const id = performance.now();
    const duration = flightTime + (Math.min(Math.abs(coins - from), maxFlights) - 1) * stagger;
    setElapsed(0);
    setMotion({
      from, to: coins, id,
      dx: origin ? origin.left + origin.width * 0.52 - destination.left : 65,
      dy: origin ? origin.top + origin.height * 0.46 - destination.bottom : -90,
    });
    let frame: number;
    const tick = (time: number) => {
      const passed = time - id;
      if (passed >= duration) {
        setMotion(undefined);
        return;
      }
      setElapsed(passed);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [coins, source]);

  return (
    <div className="pile-count">
      <div className="coin-stack" ref={slot} aria-hidden="true">
        {Array.from({ length: visible }, (_, index) => (
          <span className="coin-disc" key={index} style={coinPosition(index)} />
        ))}
        {motion && Array.from({ length: arrivals }, (_, index) => {
          const pos = coinPosition(delta > 0 ? motion.from + index : motion.from - 1 - index);
          return (
            <span className={`coin-disc flying-coin ${delta > 0 ? "coin-in" : isAuction ? "coin-bid" : "coin-out"}`}
              key={`${motion.id}-${index}`} style={{
                ...pos,
                "--flight-x": `${motion.dx - pos.left - 12}px`,
                "--flight-y": `${motion.dy + pos.bottom + 5}px`,
                animationDelay: `${index * stagger}ms`,
                animationDuration: `${flightTime}ms`,
              } as CSSProperties} />
          );
        })}
      </div>
      <div>
        <span className="pile-stat-label" aria-hidden="true">{t("Coins")}</span>
        <strong className="pile-balance" aria-label={t(coins === 1 ? "{0} coin" : "{0} coins", coins)}>{visible}</strong>
      </div>
    </div>
  );
}
