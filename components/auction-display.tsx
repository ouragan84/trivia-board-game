"use client";

import type { CSSProperties, RefObject } from "react";
import type { AuctionTurn } from "@/lib/auction";
import { boardItems } from "@/lib/board-items";
import type { PlayerView } from "@/lib/room-view";
import { ItemMiniature } from "./item-miniature";
import { QuestionTimer } from "./question-timer";

export function AuctionDisplay({ auction, players, seconds, fraction, coinTarget }: {
  auction: AuctionTurn;
  players: PlayerView[];
  seconds: number | null;
  fraction: number | null;
  coinTarget: RefObject<HTMLDivElement | null>;
}) {
  const leader = players.find(({ id }) => id === auction.leaderId);
  const winningBid = auction.bids.find(({ playerId }) => playerId === leader?.id)?.coins;
  return <article className="question-overlay auction-overlay" aria-label="Auction">
    <div className="auction-lot">
      <p className="question-state">{auction.stage === "auction" ? "Quick auction" : "Auction closed"}</p>
      <ItemMiniature kind={auction.item} turns />
      <h2>{boardItems[auction.item].name}</h2>
      {auction.stage === "auction" && <p>{boardItems[auction.item].detail}</p>}
    </div>
    <div className="auction-bidding">
      <div className="auction-pot" ref={coinTarget}>
        <span aria-hidden="true">●</span>
        <div>
          <strong key={auction.stage === "auction" ? auction.nextPrice : auction.stage}>{auction.stage === "auction" ? `Bid ${auction.nextPrice}`
            : auction.stage === "auction-claim" ? `${leader?.name}, make room`
            : auction.sold ? "Sold!" : leader ? "Item dropped" : "No bids"}</strong>
          <small>{leader && winningBid !== undefined ? `${leader.name} · ${winningBid} ${winningBid === 1 ? "coin" : "coins"}`
            : auction.stage === "auction" ? "Everyone can bid" : ""}</small>
        </div>
      </div>
      {auction.stage !== "auction-result" && seconds !== null && fraction !== null &&
        <QuestionTimer seconds={seconds} fraction={fraction} />}
      <ul className="auction-bids" aria-label="Bids by player">
        {players.map(({ id, name, color }) => {
          const bid = auction.bids.find(({ playerId }) => playerId === id);
          const leader = id === auction.leaderId;
          return <li key={id} data-leading={leader} style={{ "--bidder-color": color } as CSSProperties}>
            <i aria-hidden="true" /><span>{name}</span>
            {bid ? <strong>{bid.coins}{auction.stage !== "auction" && !leader && " returned"}</strong>
              : <small>{auction.stage === "auction" && auction.skipped.includes(id) ? "Skipped" : "—"}</small>}
          </li>;
        })}
      </ul>
      {auction.stage === "auction-claim" && <p>Replace an item or drop the auction item on your phone.</p>}
    </div>
  </article>;
}
