type Point = readonly [number, number];
const start: Point = [-7.3, 5.75];
const orchardGate: Point = [5.25, 5.25];
const lakeGate: Point = [4.05, -3.7];
const orchardJunction: Point = [5.45, -5.7];
const lakeJunction: Point = [-9.15, -4.5];

const mainRoad = [
  { steps: 12, points: [start, [-4.9, 6.15], [-2.3, 5.55], [.15, 5.1], [2.77, 5.93], orchardGate] },
  { steps: 13, points: [orchardGate, [4.1, 4.27], [3.63, 2.7], [4.49, .62], [4.8, -1.1], [3.88, -2.62], lakeGate] },
  { steps: 3, points: [lakeGate, [4.55, -4.75], orchardJunction] },
  { steps: 13, points: [orchardJunction, [2.4, -5.83], [-.85, -5.25], [-3.7, -6.0], [-6.0, -6.18], lakeJunction] },
  { steps: 13, points: [lakeJunction, [-10.7, -3.1], [-11.65, -1.2], [-11.65, 1.2],
    [-10.95, 3.0], [-9.65, 4.75], start] },
] satisfies { steps: number; points: Point[] }[];

export const boardScale = 1.40;
export const boardDepthScale = 1.86;

function worldPoint([x, z]: Point): Point {
  return [x * boardScale, z * boardDepthScale];
}

function sampleCurve(points: readonly Point[]): Point[] {
  const interpolate = (before: number, from: number, to: number, after: number, t: number) =>
    from + .5 * t * (to - before + t * (2 * before - 5 * from + 4 * to - after
      + t * (3 * from - before - 3 * to + after)));
  const samples = points.slice(0, -1).flatMap((from, index) => {
    const before = points[index - 1] ?? from;
    const to = points[index + 1];
    const after = points[index + 2] ?? to;
    return Array.from({ length: 16 }, (_, step): Point => [
      interpolate(before[0], from[0], to[0], after[0], step / 16),
      interpolate(before[1], from[1], to[1], after[1], step / 16),
    ]);
  });
  return [...samples, points[points.length - 1]];
}

// Use distance in world units, including the longer north–south scale.
function spaceRoute(points: readonly Point[], steps: number): Point[] {
  points = sampleCurve(points);
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    const [x, z] = points[index];
    const [fromX, fromZ] = points[index - 1];
    distances.push(distances[index - 1] + Math.hypot(x - fromX, z - fromZ));
  }
  const length = distances[distances.length - 1];
  let end = 1;
  return Array.from({ length: steps + 1 }, (_, step): Point => {
    const distance = length * step / steps;
    while (distance > distances[end] && end < points.length - 1) end++;
    const amount = (distance - distances[end - 1]) / (distances[end] - distances[end - 1]);
    const [x, z] = points[end - 1];
    const [nextX, nextZ] = points[end];
    return [x + (nextX - x) * amount, z + (nextZ - z) * amount];
  });
}

const loop = mainRoad.flatMap(({ steps, points }) => spaceRoute(points.map(worldPoint), steps).slice(0, -1));
const orchardFork = mainRoad[0].steps;
const lakeFork = orchardFork + mainRoad[1].steps;
const orchardMerge = lakeFork + mainRoad[2].steps;
const lakeMerge = orchardMerge + mainRoad[3].steps;
const orchardRoad = spaceRoute(([orchardGate, [7.6, 5.39], [10.85, 4.6], [12.18, 2.52], [11.52, .76],
  [10.48, -.9], [10.81, -2.63], [11.19, -4.05], [9.53, -5.66], [7.72, -6.15], orchardJunction] as const).map(worldPoint),
  22).slice(1, -1);
const lakesideRoad = spaceRoute(([lakeGate, [1.99, -3.82], [1.04, -2.61], [1.19, -1.04], [1.1, .28],
  [.25, 1.32], [-1.48, 2.02], [-3.1, 2.48], [-4.9, 2.17], [-6.41, 1.02], [-6.6, -.66],
  [-7.7, -2.48], [-8.22, -3.62], lakeJunction] as const).map(worldPoint),
  22).slice(1, -1);
const orchardEntrance = loop.length;
const lakeEntrance = orchardEntrance + orchardRoad.length;
export const boardTiles = [...loop, ...orchardRoad, ...lakesideRoad];
export const boardCameraOffset = [4.7, 16.4, 14.5] as const;
const lastMainTile = loop.length - 1;
export const finishShopTile = lastMainTile - 4;
export const lakesideShopTile = lakeEntrance + 10;
export const shops = [
  { tile: 10, offset: [-.55, -1.55], awning: 0x347761 },
  { tile: 20, offset: [-1.62, -.28], awning: 0x46689a },
  { tile: 34, offset: [.36, -1.65], awning: 0x9d4b62 },
  { tile: orchardEntrance + 8, offset: [-1.58, -.40], awning: 0x347761 },
  { tile: orchardEntrance + 15, offset: [1.48, .10], awning: 0xac5140 },
  { tile: lakesideShopTile, offset: [-.48, -1.52], awning: 0x487d87 },
  { tile: finishShopTile, offset: [1.55, -.60], awning: 0x7b6745 },
] as const;
export const shopTiles: number[] = shops.map(shop => shop.tile);
export const isShopTile = (tile: number) => shopTiles.includes(tile);
export const trapTiles: readonly number[] = [15, 35, orchardEntrance + 7, orchardEntrance + 12,
  lakeEntrance + 4, lakeEntrance + 15];
export const chestTiles: readonly number[] = [18, 26, orchardEntrance + 3, orchardEntrance + 10, orchardEntrance + 18,
  lakeEntrance + 2, lakeEntrance + 12, lakeEntrance + 18];
export const swapTiles: readonly number[] = [43, lakeEntrance + 17];
export const stealTiles: readonly number[] = [6, 33, orchardEntrance + 5, lakeEntrance + 5];
export const duelTiles: readonly number[] = [9, 29, orchardEntrance + 13, lakeEntrance + 7, lakeEntrance + 20];
export const trapCost = 2;
export const chestReward = 3;
export const riverFootbridge = [lakeEntrance + 6, lakeEntrance + 7, lakeEntrance + 8] as const;

export const boardCoinPiles = [
  { tile: 3, coins: 1 }, { tile: 8, coins: 2 }, { tile: 13, coins: 2 }, { tile: 16, coins: 1 },
  { tile: 19, coins: 2 }, { tile: 21, coins: 2 }, { tile: 23, coins: 2 }, { tile: 27, coins: 2 },
  { tile: 31, coins: 2 }, { tile: 38, coins: 1 },
  { tile: 42, coins: 1 }, { tile: 46, coins: 2 }, { tile: 51, coins: 1 },
  { tile: orchardEntrance, coins: 2 }, { tile: orchardEntrance + 6, coins: 2 }, { tile: orchardEntrance + 9, coins: 2 },
  { tile: orchardEntrance + 14, coins: 2 }, { tile: orchardEntrance + 19, coins: 2 },
  { tile: lakeEntrance, coins: 2 }, { tile: lakeEntrance + 3, coins: 2 }, { tile: lakeEntrance + 6, coins: 2 },
  { tile: lakeEntrance + 11, coins: 2 }, { tile: lakeEntrance + 14, coins: 2 }, { tile: lakeEntrance + 19, coins: 2 },
] as const;

export function boardExits(tile: number): readonly number[] {
  if (tile === orchardFork) return [tile + 1, orchardEntrance];
  if (tile === lakeFork) return [tile + 1, lakeEntrance];
  if (tile === lakeEntrance - 1) return [orchardMerge];
  if (tile === boardTiles.length - 1) return [lakeMerge];
  return [tile === lastMainTile ? 0 : tile + 1];
}

export function roadName(tile: number) {
  if (tile === orchardEntrance) return "Orchard";
  if (tile === lakeEntrance) return "Lakeside";
  if (tile === orchardFork + 1) return "Town Gate";
  return "Shortcut";
}

export function roadPerks(tile: number) {
  if (tile === orchardEntrance) return "2 shops · Chest · Duel · Trap";
  if (tile === lakeEntrance) return "Shop · Chest · Duel · Trap";
  if (tile === orchardFork + 1) return "Shop · Coins · Fork ahead";
  return "Shorter · Chests and coins";
}

export function movesRemaining(steps: number) {
  return `${steps} ${steps === 1 ? "move" : "moves"} left`;
}

export function roadColor(tile: number) {
  if (tile >= lakeEntrance) return 0x91afad;
  if (tile >= orchardEntrance) return 0xc8aa79;
  return 0xcfc3a6;
}

export function roadArrowAngle(from: number, to: number) {
  const [x, z] = boardTiles[from];
  const [nextX, nextZ] = boardTiles[to];
  const [cameraX, cameraY, cameraZ] = boardCameraOffset;
  const dx = nextX - x;
  const dz = nextZ - z;
  const right = cameraZ * dx - cameraX * dz;
  const down = (cameraX * dx + cameraZ * dz) * cameraY / Math.hypot(...boardCameraOffset);
  return Math.round(Math.atan2(down, right) * 180 / Math.PI);
}

export function boardPath(from: number, steps: number, firstExit?: number, stopAtFeatures = false) {
  const path = [from];
  let tile = from;
  while (steps > 0) {
    const exits = boardExits(tile);
    if (exits.length > 1 && stopAtFeatures && firstExit === undefined) break;
    tile = firstExit ?? exits[0];
    firstExit = undefined;
    path.push(tile);
    steps--;
    if (stopAtFeatures && isShopTile(tile)) break;
  }
  return { path, tile, steps };
}
