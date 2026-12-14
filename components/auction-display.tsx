"use client";

import type { CSSProperties, RefObject } from "react";
import type { AuctionTurn } from "@/lib/auction";
import { boardItems } from "@/lib/board-items";
import type { PlayerView } from "@/lib/room-view";
import { ItemMiniature } from "./item-miniature";
import { QuestionTimer } from "./question-timer";
import { useCopy } from "./language-controls";

export function AuctionDisplay({ auction, players, seconds, fraction, coinTarget }: {
  auction: AuctionTurn;
  players: PlayerView[];
  seconds: number | null;
  fraction: number | null;
  coinTarget: RefObject<HTMLDivElement | null>;
}) {
  const t = useCopy();
  const leader = players.find(({ id }) => id === auction.leaderId);
  const intro = auction.stage === "auction-intro";
  const winningBid = auction.bids.find(({ playerId }) => playerId === leader?.id)?.coins;
  return <article className="question-overlay auction-overlay" aria-label={t("Auction")}>
    <div className="auction-lot">
      <p className="question-state">{intro ? t("Surprise auction!") : auction.stage === "auction" ? t("Quick auction") : t("Auction closed")}</p>
      <ItemMiniature kind={auction.item} turns />
      <h2>{t(boardItems[auction.item].name)}</h2>
      {(intro || auction.stage === "auction") && <p>{t(boardItems[auction.item].detail)}</p>}
    </div>
    <div className="auction-bidding">
      <div className="auction-pot" ref={coinTarget}>
        <span aria-hidden="true">●</span>
        <div>
          <strong key={auction.stage === "auction" ? auction.nextPrice : auction.stage}>{intro ? t("Opening bid · {0}", auction.nextPrice)
            : auction.stage === "auction" ? t("Bid {0}", auction.nextPrice)
            : auction.stage === "auction-claim" ? t("{0}, make room", leader?.name)
            : auction.sold ? t("Sold!") : leader ? t("Item dropped") : t("No bids")}</strong>
          <small>{leader && winningBid !== undefined ? `${leader.name} · ${winningBid} ${winningBid === 1 ? t("coin") : t("coins")}`
            : auction.stage === "auction" ? t("Everyone can bid") : ""}</small>
        </div>
      </div>
      {auction.stage !== "auction-result" && seconds !== null && fraction !== null &&
        <QuestionTimer seconds={seconds} fraction={fraction} />}
      {!intro && <ul className="auction-bids" aria-label={t("Bids by player")}>
        {players.map(({ id, name, color }) => {
          const bid = auction.bids.find(({ playerId }) => playerId === id);
          const leader = id === auction.leaderId;
          return <li key={id} data-leading={leader} style={{ "--bidder-color": color } as CSSProperties}>
            <i aria-hidden="true" /><span>{name}</span>
            {bid ? <strong>{bid.coins}{auction.stage !== "auction" && !leader && t(" returned")}</strong>
              : <small>{auction.stage === "auction" && auction.skipped.includes(id) ? t("Skipped") : "—"}</small>}
          </li>;
        })}
      </ul>}
      {auction.stage === "auction-claim" && <p>{t("Replace an item or drop the auction item on your phone.")}</p>}
    </div>
  </article>;
}
