import { randomBytes, randomInt } from "node:crypto";
import { boardCoinPiles, boardExits, boardPath, chestReward, chestTiles, duelTiles, isShopTile, shopTiles, swapTiles, trapCost, trapTiles } from "./board";
import {
  dieFlightMs, maxCoins, nextPlayerColor, rollDuration, roundCountdownMs, themes, trophyGoal,
  type PlayerColor, type RoomSettings,
} from "./game-options";
import {
  answerPartHeading, getAnswer, getClue, markQuestionUsed, pictureCollection, questionPool, questionThemes, type Question,
} from "./question-bank";
import { canSkipTurn, type GuessResult, type PlayerStat, type PlayerView, type RoomView, type Seat, type TriviaTurn } from "./room-view";
import { defaultPlayerPawn, type PlayerPawn } from "./player-pawns";
import { isSpokenRound, pickCoins, roundRules, roundTypes, shoutCoins, splitCoins, type PartCredit } from "./round-rules";
import { auctionItems, boardItems, duelPrizes, itemLimit, openingBid, priceForTrophy, shopItemKinds, type ItemKind, type ShopItemKind } from "./board-items";
import { acceptBid, auctionBidMs, auctionIntroMs, closeBidding, dropAuctionItem, finishPurchase } from "./auction";
import { fetchDeezerPreview, isDeezerTune } from "./deezer-tunes";

type Room = {
  view: RoomView;
  hostToken: string;
  tokens: Map<string, string>;
  connections: Map<string, { lastSeen: number; skipped: boolean }>;
  question: Question | null;
  tunePreview?: Blob;
  choosingTune?: boolean;
  used: Set<string>;
  guesses: Map<string, number | string>;
  shopStock: Map<number, ShopItemKind[]>;
  pendingAuction?: boolean;
  hadBoardAction?: boolean;
  auctionResume?: Extract<TriviaTurn, { stage: "theme" }>;
  landing: { player: PlayerView; tile: number; endsAt: number } | null;
};

const registry = globalThis as typeof globalThis & { triviaRooms?: Map<string, Room> };
const rooms = (registry.triviaRooms ??= new Map<string, Room>());
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const disconnectMs = 30_000;

function makeCode() {
  return Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

function sample<T>(values: readonly T[], size: number) {
  const remaining = [...values];
  return Array.from({ length: Math.min(size, remaining.length) }, () =>
    remaining.splice(randomInt(remaining.length), 1)[0]);
}

function stockShops() {
  return new Map(shopTiles.map((tile) => [tile, sample(shopItemKinds, 2)]));
}

function spendItem(player: PlayerView, kind: ItemKind) {
  const index = player.items.findIndex((item) => item.kind === kind);
  if (index < 0) return false;
  if (--player.items[index].uses === 0) player.items.splice(index, 1);
  return true;
}

function transferCoins(from: PlayerView, to: PlayerView, amount: number) {
  const coins = Math.min(from.coins, maxCoins - to.coins, amount);
  from.coins -= coins;
  to.coins += coins;
  if (coins > 0) recordStat(to, "coinsCollected", coins);
  return coins;
}

function recordStat(player: PlayerView, stat: PlayerStat, amount = 1) {
  const stats = player.stats ??= {};
  stats[stat] = (stats[stat] ?? 0) + amount;
}

export function getRoom(code: string, tokens: string[] = []) {
  const room = rooms.get(code);
  if (!room) return;
  const now = Date.now();
  for (const token of tokens) {
    const playerId = room.tokens.get(token);
    const connection = playerId ? room.connections.get(playerId) : undefined;
    if (connection) {
      connection.lastSeen = now;
      connection.skipped = false;
    }
  }
  updateConnections(room, now);
  const duel = room.view.duel;
  if (duel?.claimEndsAt !== undefined && (now >= duel.claimEndsAt ||
      !room.view.players.find(({ id }) => id === duel.winnerId)?.connected)) {
    duel.claimEndsAt = undefined;
    duel.declined = true;
    room.view.revision++;
  }
  if (room.landing && now >= room.landing.endsAt) {
    resolveLanding(room);
  }
  updateAuction(room, now);
  const turn = room.view.turn;
  if (turn?.stage === "countdown" && now >= turn.endsAt) {
    showQuestion(room);
    room.view.revision++;
  }
  if ((turn?.stage === "picks" || turn?.stage === "estimate") &&
      (now >= turn.endsAt || allGuessesLocked(room))) {
    scorePhoneRound(room);
    room.view.revision++;
  }
  if (turn?.stage === "shout" && now >= turn.endsAt) {
    showAward(room);
    room.view.revision++;
  }
  if (turn?.stage === "fill-blank" && now >= turn.endsAt) {
    showAward(room, [...room.guesses].map(([playerId, answer]) => ({ playerId, answer: String(answer) })));
    room.view.revision++;
  }
  return room;
}

function updateAuction(room: Room, now: number) {
  const { view } = room;
  const turn = view.turn;
  if (room.pendingAuction && turn?.stage === "theme" && (view.roll?.endsAt ?? 0) <= now) {
    room.pendingAuction = false;
    if (view.boardPickup || view.boardEvents.length) return;
    room.auctionResume = turn;
    const [item] = sample(auctionItems, 1);
    view.turn = { stage: "auction-intro", id: view.revision, item, nextPrice: openingBid(item), leaderId: null,
      bids: [], endsAt: now + auctionIntroMs };
  } else if (turn?.stage === "auction-intro" && turn.endsAt <= now) {
    view.turn = { ...turn, stage: "auction", skipped: [], endsAt: now + auctionBidMs };
  } else if (turn?.stage === "auction" && turn.endsAt <= now) {
    view.turn = closeBidding(turn, view.players, now);
    const winner = view.players.find(({ id }) => id === turn.leaderId);
    if (winner) recordStat(winner, "auctionsWon");
  } else if (turn?.stage === "auction-claim") {
    const winner = view.players.find(({ id }) => id === turn.leaderId);
    if (!winner || (winner.connected && turn.endsAt > now)) return;
    view.turn = dropAuctionItem(turn, now);
  } else if (turn?.stage === "auction-result" && turn.endsAt <= now && room.auctionResume) {
    view.turn = room.auctionResume;
    room.auctionResume = undefined;
  } else return;
  view.revision++;
}

export function bidAtAuction(room: Room, player: PlayerView, lotId: number, price: number) {
  const { turn } = room.view;
  return turn?.stage === "auction" && turn.id === lotId && acceptBid(turn, player, price, Date.now());
}

export function skipAuctionPrice(room: Room, player: PlayerView, lotId: number, price: number) {
  const { turn } = room.view;
  if (turn?.stage !== "auction" || turn.id !== lotId || turn.nextPrice !== price || Date.now() >= turn.endsAt ||
      turn.leaderId === player.id || turn.skipped.includes(player.id)) return false;
  turn.skipped.push(player.id);
  return true;
}

export function claimAuctionItem(room: Room, player: PlayerView, lotId: number, discard: number | null) {
  const { turn } = room.view;
  const now = Date.now();
  if (turn?.stage !== "auction-claim" || turn.id !== lotId || turn.leaderId !== player.id || now >= turn.endsAt) return false;
  if (discard !== null && (!Number.isInteger(discard) || discard < 0 || discard >= player.items.length)) return false;
  room.view.turn = discard === null ? dropAuctionItem(turn, now) : finishPurchase(turn, player, now, discard);
  return true;
}

function resolveLanding(room: Room) {
  const { view, landing } = room;
  if (!landing) return;
  room.landing = null;
  const { tile, player } = landing;
  const pile = view.tileCoins.find((item) => item.tile === tile);
  if (pile) {
    const coins = Math.min(maxCoins - player.coins, pile.coins);
    player.coins += coins;
    if (coins > 0) recordStat(player, "coinsCollected", coins);
    view.tileCoins = view.tileCoins.filter((item) => item.tile !== tile);
    view.boardPickup = { playerId: player.id, tile, coins };
  }
  if (view.unopenedChests.includes(tile)) {
    const coins = Math.min(maxCoins - player.coins, chestReward);
    player.coins += coins;
    if (coins > 0) recordStat(player, "coinsCollected", coins);
    view.unopenedChests = view.unopenedChests.filter((item) => item !== tile);
    view.boardEvents.push({ kind: "chest", playerId: player.id, coins });
  }
  const snare = view.snares?.find((item) => item.tile === tile && item.ownerId !== player.id);
  const snareOwner = snare ? view.players.find(({ id }) => id === snare.ownerId) : undefined;
  if (snare) view.snares = view.snares?.filter((item) => item !== snare);
  if (trapTiles.includes(tile)) resolveTrap(room, player);
  if (snareOwner) resolveTrap(room, player, snareOwner);
  const occupants = view.players.filter((other) => other.id !== player.id && other.position === tile);
  const spiked = player.coins ? occupants.find((other) => other.coins < maxCoins &&
    other.items.some(({ kind }) => kind === "porcupocket")) : undefined;
  if (spiked && spendItem(spiked, "porcupocket")) {
    if (spendItem(player, "mirror-shield")) {
      const coins = transferCoins(spiked, player, 3);
      view.boardEvents.push({ kind: "mirror-shield", playerId: player.id, coins });
    } else {
      const coins = transferCoins(player, spiked, 3);
      view.boardEvents.push({ kind: "porcupocket", playerId: spiked.id, coins });
    }
  }
  let stolen = 0;
  for (const other of occupants) {
    if (other === spiked) continue;
    if (player.coins && spendItem(other, "mirror-shield")) {
      const hasSpikes = player.items.some(({ kind }) => kind === "porcupocket");
      const coins = transferCoins(player, other, hasSpikes ? 3 : 1);
      view.boardEvents.push({ kind: "mirror-shield", playerId: other.id, coins });
    } else {
      stolen += transferCoins(other, player, 1);
    }
  }
  if (stolen) view.boardEvents.push({ kind: "steal", playerId: player.id, coins: stolen });
  if (pile || view.boardEvents.length) view.revision++;
}

function resolveTrap(room: Room, player: PlayerView, owner?: PlayerView) {
  const coins = Math.min(player.coins, owner ? maxCoins - owner.coins : trapCost, trapCost);
  if (coins && spendItem(player, "coin-shield")) {
    room.view.boardEvents.push({ kind: "shield", playerId: player.id, coins });
  } else if (coins && spendItem(player, "mirror-shield")) {
    room.view.boardEvents.push({ kind: "mirror-shield", playerId: player.id, coins: 0 });
  } else if (owner) {
    room.view.boardEvents.push({ kind: "snare", playerId: owner.id, coins: transferCoins(player, owner, coins) });
  } else {
    player.coins -= coins;
    room.view.boardEvents.push({ kind: "trap", playerId: player.id, coins });
  }
}

function updateConnections(room: Room, now: number) {
  const { view } = room;
  let changed = false;
  for (const player of view.players) {
    const connection = room.connections.get(player.id);
    const connected = !!connection && now - connection.lastSeen < disconnectMs;
    if (player.connected !== connected) {
      player.connected = connected;
      changed = true;
    }
  }
  const host = view.players.find(({ id }) => id === view.assignedModeratorId);
  const continuing = view.players.find(({ id, connected }) => id === view.moderatorId && connected);
  const moderator = host?.connected || !view.turn ? host
    : continuing ?? sample(view.players.filter(({ connected }) => connected), 1)[0];
  if ((moderator?.id ?? null) !== view.moderatorId) {
    view.moderatorId = moderator?.id ?? null;
    changed = true;
  }
  if (changed) view.revision++;
}

function issueSeat(room: Room, playerId: string): Seat {
  const token = randomBytes(24).toString("base64url");
  room.tokens.set(token, playerId);
  room.connections.set(playerId, { lastSeen: Date.now(), skipped: false });
  return { playerId, token };
}

export function addSeat(room: Room, name: string, color?: PlayerColor, pawn: PlayerPawn = defaultPlayerPawn): Seat {
  const id = randomBytes(8).toString("hex");
  room.view.players.push({ id, name, color: color ?? nextPlayerColor(room.view.players.map((player) => player.color)), pawn,
    position: 0, coins: 0, trophies: 0, items: [], connected: true });
  if (!room.view.assignedModeratorId) {
    room.view.activePlayerId = id;
    room.view.assignedModeratorId = id;
    room.view.moderatorId = id;
  }
  room.view.revision++;
  return issueSeat(room, id);
}

export function reclaimSeat(room: Room, playerId: string) {
  const player = room.view.players.find(({ id }) => id === playerId);
  if (!room.view.turn || room.view.turn.stage === "finished" || !player || player.connected) return null;
  for (const [token, id] of room.tokens) {
    if (id === playerId) room.tokens.delete(token);
  }
  const seat = issueSeat(room, playerId);
  updateConnections(room, Date.now());
  return seat;
}

export function createRoom(settings: RoomSettings) {
  let code = makeCode();
  while (rooms.has(code)) code = makeCode();
  const room: Room = {
    view: {
      revision: 0, code, settings, players: [], activePlayerId: "", moderatorId: null, previewStarted: false,
      assignedModeratorId: null, selectedTheme: null,
      roundType: null, turn: null, roll: null, finalRotation: false,
      tileCoins: [...boardCoinPiles], boardPickup: null,
      unopenedChests: [...chestTiles], boardEvents: [],
    },
    hostToken: randomBytes(24).toString("base64url"),
    tokens: new Map(),
    connections: new Map(),
    question: null,
    used: new Set(),
    guesses: new Map(),
    shopStock: stockShops(),
    landing: null,
  };
  rooms.set(code, room);
  return { room: room.view, hostToken: room.hostToken };
}

export function isTvHost(room: Room, token: string) {
  return !!token && token === room.hostToken;
}

export function assignModerator(room: Room, id: string) {
  const { view } = room;
  if (view.turn || view.previewStarted || !view.players.some((player) => player.id === id && player.connected)) return false;
  view.assignedModeratorId = id;
  view.moderatorId = id;
  return true;
}

export function findSeat(room: Room, token: string) {
  const playerId = room.tokens.get(token);
  return room.view.players.find((player) => player.id === playerId);
}

function passDie(room: Room) {
  const { view } = room;
  const index = view.players.findIndex(({ id }) => id === view.activePlayerId);
  view.roundType = null;
  view.duel = undefined;
  room.pendingAuction = false;
  room.hadBoardAction = false;
  view.selectedTheme = null;
  view.boardPickup = null;
  view.boardEvents = [];
  for (let offset = 1; offset <= view.players.length; offset++) {
    const nextIndex = (index + offset) % view.players.length;
    if (view.finalRotation && nextIndex === 0) {
      view.turn = { stage: "finished" };
      return;
    }
    const player = view.players[nextIndex];
    if (!player.connected && room.connections.get(player.id)?.skipped) continue;
    if (view.turn && index + offset >= view.players.length) room.shopStock = stockShops();
    view.activePlayerId = player.id;
    if (view.turn) view.turn = { stage: "roll" };
    return;
  }
  if (view.turn) view.turn = { stage: "roll" };
}

function canActOnBoard(room: Room, player: PlayerView) {
  return room.view.activePlayerId === player.id && (room.view.roll?.endsAt ?? 0) <= Date.now();
}

function rollFaces(): [number, number] {
  return [randomInt(1, 7), randomInt(1, 7)];
}

function move(room: Room, player: PlayerView, faces: [number, number], steps: number,
  showDice: boolean, preview: boolean, exit?: number, total = faces[0] + faces[1]) {
  const from = player.position;
  const segment = boardPath(from, steps, exit, !preview);
  if (showDice || segment.path.length > 1) {
    room.view.roll = {
      playerId: player.id, from, value: total, faces, showDice, path: segment.path,
      sequence: (room.view.roll?.sequence ?? 0) + 1,
      endsAt: Date.now() + rollDuration(segment.path.length - 1, showDice ? dieFlightMs : 0),
    };
  }
  player.position = segment.tile;
  if (preview) return;
  if (segment.steps === 0 && segment.path.length > 1 && room.view.roll) {
    room.landing = { player, tile: segment.tile, endsAt: room.view.roll.endsAt };
  }
  if (segment.path.length > 1 && isShopTile(segment.tile)) {
    openShop(room, segment.tile, segment.steps);
  } else if (segment.steps > 0) {
    room.view.turn = { stage: "fork", exits: boardExits(segment.tile), steps: segment.steps };
  } else if (segment.path.length > 1 && swapTiles.includes(segment.tile) && room.view.players.length > 1) {
    room.view.turn = { stage: "swap" };
  } else {
    const duelTile = duelTiles.includes(segment.tile);
    const normalLanding = segment.path.length > 1 && !duelTile && !trapTiles.includes(segment.tile) &&
      !chestTiles.includes(segment.tile) && !swapTiles.includes(segment.tile) && boardExits(segment.tile).length === 1 &&
      segment.tile !== 0;
    prepareTrivia(room, segment.path.length > 1 && duelTile, normalLanding);
  }
}

export function rollBoardPreview(room: Room, player: PlayerView) {
  const faces = rollFaces();
  move(room, player, faces, faces[0] + faces[1], true, true);
  passDie(room);
}

export function startTrivia(room: Room) {
  if (room.view.previewStarted || room.view.turn || !room.view.moderatorId || !room.view.players.some((player) => player.connected)) return false;
  room.view.turn = { stage: "roll" };
  return true;
}

export function rollForTrivia(room: Room, player: PlayerView) {
  if (room.view.turn?.stage !== "roll" || !canActOnBoard(room, player)) return false;
  const faces = rollFaces();
  if (player.items.some(({ kind }) => kind === "spare-die" || kind === "lucky-boots")) {
    showItemRoll(room, player, faces, false);
  } else {
    move(room, player, faces, faces[0] + faces[1], true, false);
  }
  return true;
}

function showItemRoll(room: Room, player: PlayerView, faces: [number, number], rerolled: boolean) {
  room.view.roll = {
    playerId: player.id, from: player.position, value: faces[0] + faces[1], faces, showDice: true,
    path: [player.position], sequence: (room.view.roll?.sequence ?? 0) + 1, endsAt: Date.now() + rollDuration(0),
  };
  room.view.turn = { stage: "adjust-roll", rerolled };
}

export function adjustRoll(room: Room, player: PlayerView, option: "move" | "boots" | "reroll-first" | "reroll-second") {
  const { turn, roll } = room.view;
  if (turn?.stage !== "adjust-roll" || !roll || !canActOnBoard(room, player)) return false;
  if (option === "reroll-first" || option === "reroll-second") {
    if (turn.rerolled || !spendItem(player, "spare-die")) return false;
    room.hadBoardAction = true;
    const faces: [number, number] = [...roll.faces];
    faces[option === "reroll-first" ? 0 : 1] = randomInt(1, 7);
    showItemRoll(room, player, faces, true);
    return true;
  }
  if (option === "boots" && !spendItem(player, "lucky-boots")) return false;
  if (option === "boots") room.hadBoardAction = true;
  const steps = roll.value - (option === "boots" ? 1 : 0);
  move(room, player, roll.faces, steps, false, false, undefined, steps);
  return true;
}

export function chooseRoad(room: Room, player: PlayerView, exit: number) {
  const { turn, roll } = room.view;
  if (turn?.stage !== "fork" || !roll || !canActOnBoard(room, player) || !turn.exits.includes(exit)) return false;
  move(room, player, roll.faces, turn.steps, false, false, exit, roll.value);
  return true;
}

function openShop(room: Room, tile: number, steps: number, beforeRoll?: true) {
  room.hadBoardAction = true;
  room.view.turn = { stage: "shop", steps, offers: room.shopStock.get(tile) ?? [], beforeRoll };
}

export function useBoardItem(room: Room, player: PlayerView, item: "snare-kit" | "switcheroo", targetId?: string) {
  const view = room.view;
  if (view.turn?.stage !== "roll" || !canActOnBoard(room, player)) return false;
  if (item === "snare-kit") {
    if (view.snares?.some(({ tile }) => tile === player.position) || !spendItem(player, item)) return false;
    room.hadBoardAction = true;
    (view.snares ??= []).push({ tile: player.position, ownerId: player.id });
    return true;
  }
  const target = view.players.find(({ id }) => id === targetId && id !== player.id);
  if (!target || !spendItem(player, item)) return false;
  room.hadBoardAction = true;
  [player.position, target.position] = [target.position, player.position];
  view.boardEvents.push({ kind: "swap", playerId: target.id });
  if (isShopTile(player.position)) openShop(room, player.position, 0, true);
  return true;
}

export function swapPlaces(room: Room, player: PlayerView, targetId: string | null) {
  if (room.view.turn?.stage !== "swap" || !canActOnBoard(room, player)) return false;
  if (targetId === null) {
    prepareTrivia(room);
    return true;
  }
  const target = room.view.players.find(({ id }) => id === targetId && id !== player.id);
  if (!target) return false;
  [player.position, target.position] = [target.position, player.position];
  room.view.boardEvents.push({ kind: "swap", playerId: target.id });
  if (isShopTile(player.position)) openShop(room, player.position, 0);
  else prepareTrivia(room);
  return true;
}

export function visitShop(room: Room, player: PlayerView, selection: "trophy" | "skip" | ShopItemKind, discard?: number) {
  const { turn, roll } = room.view;
  if (turn?.stage !== "shop" || (!roll && !turn.beforeRoll) || !canActOnBoard(room, player)) return false;
  if (selection === "trophy") {
    const price = priceForTrophy(player, Math.max(...room.view.players.map(({ trophies }) => trophies)));
    if (player.coins < price) return false;
    player.coins -= price;
    spendItem(player, "trophy-voucher");
    player.trophies++;
    if (player.trophies >= (room.view.settings.trophyGoal ?? trophyGoal)) room.view.finalRotation = true;
  } else if (selection !== "skip") {
    if (!turn.offers.includes(selection)) return false;
    const item = boardItems[selection];
    if (player.coins < item.price) return false;
    if (player.items.length >= itemLimit) {
      if (discard === undefined || !Number.isInteger(discard) || discard < 0 || discard >= player.items.length) return false;
      player.items.splice(discard, 1);
    }
    player.coins -= item.price;
    player.items.push({ kind: selection, uses: item.uses });
    recordStat(player, "itemsPurchased");
    room.view.shopPurchases = (room.view.shopPurchases ?? 0) + 1;
  }
  if (turn.beforeRoll) {
    room.view.turn = { stage: "roll" };
  } else if (roll) {
    move(room, player, roll.faces, turn.steps, false, false, undefined, roll.value);
  }
  return true;
}

function prepareTrivia(room: Room, onDuelTile = false, normalLanding = false) {
  pickThemes(room, onDuelTile);
  if (normalLanding && !room.hadBoardAction && room.view.turn?.stage === "theme" && room.view.turn.choices.length) {
    room.pendingAuction = randomInt(10) === 0;
    updateAuction(room, Date.now());
  }
}

function pickThemes(room: Room, onDuelTile: boolean) {
  const { settings } = room.view;
  if (onDuelTile && room.view.players.length > 1) {
    const choices = sample(questionThemes("closest-to", settings, room.used), 2);
    if (choices.length) {
      room.view.duel = { prize: sample(duelPrizes, 1)[0] };
      room.view.roundType = null;
      room.view.turn = { stage: "theme", choices };
      return;
    }
  }
  const available = new Set(roundTypes.flatMap((type) => questionThemes(type, settings, room.used)));
  room.view.roundType = null;
  room.view.turn = { stage: "theme", choices: sample(settings.themes.filter((theme) => available.has(theme)), 2) };
}

export async function chooseQuestion(room: Room, player: PlayerView, theme: string) {
  const { turn, settings } = room.view;
  const selected = turn?.stage === "theme" ? turn.choices.find((choice) => choice === theme) : undefined;
  if (!selected || room.choosingTune || !canActOnBoard(room, player)) return false;
  const drawSettings = { ...settings, themes: [selected] };
  const formats = room.view.duel ? ["closest-to" as const] : roundTypes;
  const pools = formats.map((type) => ({
    type, cards: questionPool(type, drawSettings, room.used),
  })).filter(({ cards }) => cards.length > 0);
  const tune = pools.find(({ type }) => type === "name-that-tune");
  let [pool] = sample(tune ? [...pools, tune] : pools, 1);
  if (!pool) return false;
  const deezerCards = pool.type === "name-that-tune" ? pool.cards.filter(isDeezerTune) : [];
  let card: Question | undefined;
  let tunePreview: Blob | undefined;
  const previewErrors: string[] = [];
  if (deezerCards.length) {
    room.choosingTune = true;
    try {
      for (const candidate of sample(deezerCards, 3)) {
        const preview = await fetchDeezerPreview(candidate);
        if (room.view.turn !== turn || !canActOnBoard(room, player)) return false;
        if ("error" in preview) {
          previewErrors.push(preview.error);
        } else if (candidate.clueAudio) {
          card = { ...candidate, clueAudio: { ...candidate.clueAudio, sourceUrl: preview.sourceUrl, credit: "Deezer" } };
          tunePreview = preview.audio;
          break;
        }
      }
    } finally {
      delete room.choosingTune;
    }
    if (!card) {
      [card] = sample(pool.cards.filter((candidate) => !isDeezerTune(candidate)), 1);
      if (!card) [pool] = sample(pools.filter(({ type }) => type !== "name-that-tune"), 1);
    }
  }
  if (!pool) {
    const otherThemes = themes.flatMap(({ id }) => id === "music" ? [] : [id]);
    const compatible = { ...settings, themes: otherThemes };
    const available = [...new Set(roundTypes.flatMap((type) => questionThemes(type, compatible, room.used)))];
    const enabled = available.filter((choice) => settings.themes.includes(choice));
    room.view.selectedTheme = null;
    room.view.turn = { stage: "theme", choices: sample(enabled.length ? enabled : available, 2) };
    return { previewErrors };
  }
  if (!card && pool.type === "picture-this" && randomInt(2) === 0) {
    const collections = new Map<string, Question[]>();
    for (const card of pool.cards) {
      const name = pictureCollection(card);
      const collection = collections.get(name);
      if (collection) collection.push(card);
      else collections.set(name, [card]);
    }
    const [collection] = sample([...collections.values()], 1);
    card = sample(collection, 1)[0];
  }
  card ??= sample(pool.cards, 1)[0];
  room.view.roundType = pool.type;
  room.view.selectedTheme = selected;
  room.question = card;
  room.tunePreview = tunePreview;
  delete room.view.french;
  markQuestionUsed(room.used, card);
  room.guesses.clear();
  room.view.turn = {
    stage: "countdown", endsAt: Date.now() + roundCountdownMs,
    partHeading: answerPartHeading(card.answerParts),
  };
  return { previewErrors };
}

function showQuestion(room: Room) {
  const { roundType } = room.view;
  const { question } = room;
  if (!roundType || !question) return;
  const clue = getClue(question, roundType === "quick-picks", room.view.code);
  const endsAt = Date.now() + roundRules[roundType].durationMs;
  if (isSpokenRound(roundType)) {
    room.view.turn = { stage: "shout", ...clue, endsAt };
  } else if (roundType === "closest-to") {
    room.view.turn = { stage: "estimate", ...clue, unit: question.unit ?? "", submitted: [], endsAt };
  } else if (roundType === "fill-blank") {
    room.view.turn = { stage: "fill-blank", ...clue, submitted: [], endsAt };
  } else if (question.choices) {
    room.view.turn = {
      stage: "picks", ...clue, choices: sample(question.choices, question.choices.length),
      submitted: [], endsAt,
    };
  }
}

export function revealShout(room: Room, player: PlayerView, skip = false) {
  const { turn, roundType, moderatorId } = room.view;
  if (moderatorId !== player.id || turn?.stage !== "shout" || !room.question || Date.now() >= turn.endsAt) return false;
  if (skip) {
    if (roundType !== "shout-out") return false;
    settle(room, new Map());
  } else showAward(room);
  return true;
}

function showAward(room: Room, guesses?: GuessResult[]) {
  if (room.question) {
    room.view.turn = { stage: "award", prompt: room.question.prompt, key: getAnswer(room.question, room.view.code), guesses };
  }
}

export function awardShout(room: Room, player: PlayerView, ids: string[]) {
  const { turn, moderatorId } = room.view;
  if (moderatorId !== player.id || turn?.stage !== "award" || turn.key.answerParts) return false;
  const selected = new Set(ids);
  const eligible = turn.guesses?.map(({ playerId }) => playerId) ?? room.view.players.map(({ id }) => id);
  if (selected.size !== ids.length || ids.some((id) => !eligible.includes(id))) return false;
  const coins = (turn.guesses ? pickCoins : shoutCoins)(ids.length);
  settle(room, new Map(ids.map((id) => [id, coins])), turn.guesses);
  return true;
}

export function awardParts(room: Room, player: PlayerView, credits: PartCredit[]) {
  const { turn, moderatorId, players } = room.view;
  if (moderatorId !== player.id || turn?.stage !== "award" || !turn.key.answerParts) return false;
  if (new Set(credits.map(({ playerId }) => playerId)).size !== credits.length ||
      credits.some(({ playerId }) => !players.some((seat) => seat.id === playerId))) return false;
  const total = credits.reduce((sum, credit) => sum + credit.parts, 0);
  settle(room, new Map(credits.map(({ playerId, parts }) => [playerId, splitCoins(parts, total)])));
  return true;
}

export function submitGuess(room: Room, player: PlayerView, value: number | string) {
  const { turn } = room.view;
  if ((turn?.stage !== "picks" && turn?.stage !== "estimate" && turn?.stage !== "fill-blank") ||
      Date.now() >= turn.endsAt || room.guesses.has(player.id)) return false;
  if (turn.stage === "fill-blank") {
    if (typeof value !== "string" || value.length > 60 || !/[\p{L}\p{N}]/u.test(value)) return false;
    room.guesses.set(player.id, value.trim().replace(/\s+/g, " "));
  } else {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 ||
        value >= (turn.stage === "picks" ? turn.choices.length : 1e12)) return false;
    room.guesses.set(player.id, value);
  }
  turn.submitted = [...room.guesses.keys()];
  if (turn.stage !== "fill-blank" && allGuessesLocked(room)) scorePhoneRound(room);
  return true;
}

function allGuessesLocked(room: Room) {
  return !room.view.duel && room.guesses.size > 0 &&
    room.view.players.every(({ id, connected }) => !connected || room.guesses.has(id));
}

function scorePhoneRound(room: Room) {
  const { turn } = room.view;
  const { question } = room;
  if (!question) return;
  if (turn?.stage === "picks") {
    const answers = [...room.guesses].map(([playerId, index]) => ({ playerId, answer: turn.choices[Number(index)] }));
    const correct = answers.filter(({ answer }) => answer === question.answer);
    const coins = pickCoins(correct.length);
    settle(room, new Map(correct.map(({ playerId }) => [playerId, coins])), answers);
  } else if (turn?.stage === "estimate" && question.target !== undefined) {
    const target = question.target;
    const ordered = [...room.guesses].map(([playerId, value]) => ({
      playerId, value: Number(value), distance: Math.abs(target - Number(value)),
    }))
      .sort((a, b) => a.distance - b.distance);
    const first = ordered.filter(({ distance }) => distance === ordered[0]?.distance);
    const format = new Intl.NumberFormat("en");
    const guesses = ordered.map(({ playerId, value, distance }) => ({
      playerId, answer: format.format(value), detail: distance === 0 ? "exact" : `${format.format(distance)} off`,
    }));
    if (room.view.duel) {
      const winnerId = sample(first, 1)[0]?.playerId ?? null;
      room.view.duel.winnerId = winnerId;
      room.view.duel.tiebreak = first.length > 1;
      const winner = room.view.players.find(({ id }) => id === winnerId);
      if (winner) recordStat(winner, "duelsWon");
      if (winner && winner.items.length < itemLimit) {
        grantDuelPrize(winner, room.view.duel.prize);
      } else if (winner?.connected) {
        room.view.duel.claimEndsAt = Date.now() + 20_000;
      } else if (winner) {
        room.view.duel.declined = true;
      }
      const credited = new Set(ordered.filter(({ distance }) => distance === 0).map(({ playerId }) => playerId));
      if (winnerId) credited.add(winnerId);
      settle(room, new Map(), guesses, undefined, credited);
      return;
    }
    const awards = new Map(first.map(({ playerId }) => [playerId, shoutCoins(first.length)]));
    const second = new Set<string>();
    if (first.length === 1 && ordered.length > 1) {
      const secondDistance = ordered[1].distance;
      for (const { playerId, distance } of ordered) {
        if (distance === secondDistance) {
          awards.set(playerId, 1);
          second.add(playerId);
        }
      }
    }
    settle(room, awards, guesses, second);
  }
}

function grantDuelPrize(player: PlayerView, prize: ItemKind) {
  player.items.push({ kind: prize, uses: boardItems[prize].uses });
}

export function claimDuelPrize(room: Room, player: PlayerView, discard: number | null) {
  const { duel, turn } = room.view;
  if (turn?.stage !== "reveal" || !duel?.claimEndsAt || duel.winnerId !== player.id ||
      Date.now() >= duel.claimEndsAt) return false;
  if (discard === null) {
    duel.declined = true;
  } else {
    if (!Number.isInteger(discard) || discard < 0 || discard >= player.items.length) return false;
    player.items.splice(discard, 1);
    grantDuelPrize(player, duel.prize);
  }
  duel.claimEndsAt = undefined;
  return true;
}

function settle(room: Room, awards: ReadonlyMap<string, number>, guesses?: GuessResult[], second?: ReadonlySet<string>,
  credited: Pick<ReadonlySet<string>, "has"> = awards) {
  if (!room.question) return;
  const coinChanges = room.view.players.map((player) => {
    const before = player.coins;
    const after = Math.max(0, Math.min(maxCoins, before + (awards.get(player.id) ?? 0)));
    player.coins = after;
    if (credited.has(player.id)) recordStat(player, "questionsRight");
    if (after > before) recordStat(player, "coinsCollected", after - before);
    return { playerId: player.id, before, after };
  });
  room.view.turn = {
    stage: "reveal", prompt: room.question.prompt, key: getAnswer(room.question, room.view.code), coinChanges, guesses,
    awards: Array.from(awards, ([playerId, coins]) => ({ playerId, coins, placement: second?.has(playerId) ? 2 : 1 })),
  };
}

export function advanceTurn(room: Room, player: PlayerView) {
  const { turn, finalRotation } = room.view;
  if (room.view.duel?.claimEndsAt !== undefined) return false;
  const exhaustedFinalTurn = finalRotation && turn?.stage === "theme" && !turn.choices.length;
  if ((turn?.stage !== "reveal" && !exhaustedFinalTurn) || !canActOnBoard(room, player)) return false;
  room.question = null;
  delete room.tunePreview;
  room.guesses.clear();
  passDie(room);
  return true;
}

export function skipOfflineTurn(room: Room, moderator: PlayerView) {
  const { view } = room;
  if (view.duel?.claimEndsAt !== undefined) return false;
  const active = view.players.find(({ id }) => id === view.activePlayerId);
  if (view.moderatorId !== moderator.id || !active || active.connected || !canSkipTurn(view.turn)
      || (view.roll?.endsAt ?? 0) > Date.now()) return false;
  const connection = room.connections.get(active.id);
  if (!connection) return false;
  connection.skipped = true;
  room.question = null;
  delete room.tunePreview;
  room.guesses.clear();
  passDie(room);
  return true;
}
