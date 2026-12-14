import { boardItems, itemLimit, type AuctionItem } from "./board-items";
import type { PlayerView } from "./room-view";

export const auctionIntroMs = 20_000;
export const auctionBidMs = 10_000;
export const auctionClaimMs = 20_000;
export const auctionResultMs = 2_600;

type AuctionLot = {
  id: number;
  item: AuctionItem;
  bids: { playerId: string; coins: number }[];
  leaderId: string | null;
  endsAt: number;
};

export type AuctionTurn = AuctionLot & (
  | { stage: "auction-intro"; nextPrice: number }
  | { stage: "auction"; nextPrice: number; skipped: string[] }
  | { stage: "auction-claim" }
  | { stage: "auction-result"; sold: boolean }
);

export function acceptBid(auction: Extract<AuctionTurn, { stage: "auction" }>, player: PlayerView, price: number, now: number) {
  if (now >= auction.endsAt || price !== auction.nextPrice || player.id === auction.leaderId ||
      auction.skipped.includes(player.id) || !player.connected) return false;
  const previous = auction.bids.find(({ playerId }) => playerId === player.id);
  const additional = price - (previous?.coins ?? 0);
  if (player.coins < additional) return false;
  player.coins -= additional;
  if (previous) previous.coins = price;
  else auction.bids.push({ playerId: player.id, coins: price });
  auction.leaderId = player.id;
  auction.nextPrice++;
  auction.endsAt = now + auctionBidMs;
  auction.skipped = [];
  return true;
}

export function closeBidding(auction: AuctionTurn, players: PlayerView[], now: number): AuctionTurn {
  for (const { playerId, coins } of auction.bids) {
    if (playerId === auction.leaderId) continue;
    const player = players.find(({ id }) => id === playerId);
    if (player) player.coins += coins;
  }
  const winner = players.find(({ id }) => id === auction.leaderId);
  if (!winner) return auctionResult(auction, false, now);
  if (winner.items.length < itemLimit) return finishPurchase(auction, winner, now);
  if (winner.connected) return { ...lot(auction), stage: "auction-claim", endsAt: now + auctionClaimMs };
  return dropAuctionItem(auction, now);
}

export function finishPurchase(auction: AuctionTurn, player: PlayerView, now: number, discard?: number) {
  if (discard !== undefined) player.items.splice(discard, 1);
  player.items.push({ kind: auction.item, uses: boardItems[auction.item].uses });
  return auctionResult(auction, true, now);
}

export function dropAuctionItem(auction: AuctionTurn, now: number) {
  return auctionResult(auction, false, now);
}

function lot({ id, item, bids, leaderId, endsAt }: AuctionLot): AuctionLot {
  return { id, item, bids, leaderId, endsAt };
}

function auctionResult(auction: AuctionTurn, sold: boolean, now: number): AuctionTurn {
  return { ...lot(auction), stage: "auction-result", sold, endsAt: now + auctionResultMs };
}
