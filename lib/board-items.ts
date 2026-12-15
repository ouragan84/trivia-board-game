import { maxCoins, trophyPrice } from "./game-options";

const shopItems = {
  "lucky-boots": { name: "Lucky Boots", price: 3, uses: 3, detail: "Step back one space before the tile takes effect." },
  "spare-die": { name: "Spare Die", price: 5, uses: 3, detail: "Reroll one die." },
  "coin-shield": { name: "Coin Shield", price: 2, uses: 3, detail: "Blocks a coin trap each time it triggers." },
  porcupocket: { name: "Porcupocket", price: 2, uses: 1, detail: "Take up to 3 coins when someone lands on you." },
  "snare-kit": { name: "Snare Kit", price: 2, uses: 1, detail: "Leave a trap that can earn you 2 coins." },
  "swap-ticket": { name: "Swap Ticket", price: 3, uses: 1, detail: "Trade places before passing the dice. A shop at your destination opens." },
} as const;

export const boardItems = {
  ...shopItems,
  "mirror-shield": { name: "Mirror Shield", uses: 3, detail: "Reflect coin steals and block traps." },
  switcheroo: { name: "Switcheroo", uses: 1, detail: "Trade places before rolling." },
  "trophy-voucher": { name: "Half-price Trophy Voucher", uses: 1, detail: "Your next trophy costs 5 coins." },
  "big-purse": { name: "Big Purse", uses: 1, detail: "Hold up to 30 coins while equipped. Discarding it drops your cap to 20." },
} as const;

export type ItemKind = keyof typeof boardItems;
export type ShopItemKind = keyof typeof shopItems;
export type AuctionItem = ShopItemKind;
export type HeldItem = { kind: ItemKind; uses: number };
export const shopItemKinds = Object.keys(shopItems) as ShopItemKind[];
export const duelPrizes: readonly ItemKind[] = ["mirror-shield", "switcheroo", "trophy-voucher", "big-purse"];
export const auctionItems: readonly AuctionItem[] = shopItemKinds;
export const itemLimit = 3;

export function openingBid(item: AuctionItem) {
  return Math.ceil(shopItems[item].price / 2);
}

export function duelPrizeName(prize: ItemKind) {
  return boardItems[prize].name;
}

export function hasCatchUpDiscount(trophies: number, highestScore: number, goal: number) {
  return highestScore >= goal - 1 && trophies <= goal - 3;
}

export function priceForItem(item: ShopItemKind, discounted: boolean) {
  return shopItems[item].price - Number(discounted);
}

export function priceForTrophy(player: { items: readonly HeldItem[] }, discounted: boolean) {
  if (player.items.some(({ kind }) => kind === "trophy-voucher")) return 5;
  return discounted ? trophyPrice * .8 : trophyPrice;
}

export function coinCapacity(player: { items: readonly HeldItem[] }) {
  return player.items.some(({ kind }) => kind === "big-purse") ? 30 : maxCoins;
}

export function addHeldItem(player: { coins: number; items: HeldItem[] }, kind: ItemKind, discard?: number) {
  if (discard !== undefined) player.items.splice(discard, 1);
  player.items.push({ kind, uses: boardItems[kind].uses });
  player.coins = Math.min(player.coins, coinCapacity(player));
}
