import { trophyPrice } from "./game-options";

const shopItems = {
  "lucky-boots": { name: "Lucky Boots", price: 3, uses: 3, detail: "Stop one space early." },
  "spare-die": { name: "Spare Die", price: 5, uses: 3, detail: "Reroll one die." },
  "coin-shield": { name: "Coin Shield", price: 1, uses: 1, detail: "Block one coin trap." },
  porcupocket: { name: "Porcupocket", price: 2, uses: 1, detail: "Take up to 3 coins when someone lands on you." },
  "snare-kit": { name: "Snare Kit", price: 2, uses: 1, detail: "Leave a trap that can earn you 2 coins." },
} as const;

export const boardItems = {
  ...shopItems,
  "mirror-shield": { name: "Mirror Shield", uses: 3, detail: "Reflect coin steals and block traps." },
  switcheroo: { name: "Switcheroo", uses: 1, detail: "Trade places before rolling." },
  "trophy-voucher": { name: "Half-price Trophy Voucher", uses: 1, detail: "Your next trophy costs 5 coins." },
} as const;

export type ItemKind = keyof typeof boardItems;
export type ShopItemKind = keyof typeof shopItems;
export type AuctionItem = Exclude<ItemKind, "trophy-voucher">;
export type HeldItem = { kind: ItemKind; uses: number };
export const shopItemKinds = Object.keys(shopItems) as ShopItemKind[];
export const duelPrizes = Object.keys(boardItems) as ItemKind[];
export const auctionItems: readonly AuctionItem[] = [...shopItemKinds, "mirror-shield", "switcheroo"];
export const itemLimit = 3;

const auctionValues = { "mirror-shield": 6, switcheroo: 4 } as const;

export function openingBid(item: AuctionItem) {
  const value = item === "mirror-shield" || item === "switcheroo" ? auctionValues[item] : shopItems[item].price;
  return Math.ceil(value / 2);
}

export function duelPrizeName(prize: ItemKind) {
  return boardItems[prize].name;
}

export function priceForTrophy(player: { trophies: number; items: readonly HeldItem[] }, highestScore: number) {
  if (player.items.some(({ kind }) => kind === "trophy-voucher")) return 5;
  return highestScore >= 4 && player.trophies < 3 ? 8 : trophyPrice;
}
