const perimeter = [
  [-10.6, 4.8], [-9.2, 5.9], [-7.55, 6.25], [-5.85, 6.4], [-4.15, 6.4], [-2.45, 6.4],
  [-.75, 6.4], [.95, 6.4], [2.65, 6.4], [4.35, 6.4], [6.05, 6.4], [7.75, 6.2], [9.34, 5.8],
  [10.75, 4.92], [11.5, 3.55], [11.95, 2.0], [12, .3], [12, -1.4], [11.8, -3.05], [11.05, -4.55],
  [9.65, -5.55], [8, -6.05], [6.3, -6.28], [4.6, -6.4], [2.9, -6.4], [1.2, -6.4], [-.5, -6.4],
  [-2.2, -6.4], [-3.9, -6.4], [-5.6, -6.36], [-7.3, -6.15], [-8.95, -5.75], [-10.45, -4.85], [-11.45, -3.5],
  [-11.9, -1.9], [-12, -.2], [-11.85, 1.5], [-11.55, 3.2],
] as const;

const orchard = [
  [-3.0, 4.85], [-1.9, 3.7], [-.3, 3.15], [1.35, 2.6], [2.28, 1.1], [3.64, .17],
  [5.0, -.45], [6.56, .02], [7.78, 1.18], [8.55, 2.45], [10.25, 2.75],
] as const;
const lakeside = [
  [3.30, -4.95], [2.3, -3.9], [.62, -3.22], [-.80, -3.02], [-2.55, -3.68], [-4.35, -4.02],
  [-5.85, -3.61], [-6.52, -2.18], [-7.92, -1.33], [-9.40, -1.69], [-10.60, -2.54],
] as const;

type Point = readonly [number, number];

export const boardScale = 1.40;
export const boardDepthScale = 1.86;

function worldPoint([x, z]: Point): Point {
  return [x * boardScale, z * boardDepthScale];
}

// Use distance in world units, including the longer north–south scale.
function spaceRoute(points: readonly Point[], steps: number): Point[] {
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

const loop = spaceRoute([...perimeter, perimeter[0]].map(worldPoint), 50).slice(0, -1);
const orchardFork = 6;
const orchardMerge = 19;
const lakeFork = 31;
const lakeMerge = 43;
const orchardRoad = spaceRoute([loop[orchardFork], ...orchard.map(worldPoint), loop[orchardMerge]], 15).slice(1, -1);
const inlet = lakeside.map(worldPoint);
const lakesideRoad = [
  ...spaceRoute([loop[lakeFork], ...inlet.slice(0, 3)], 4).slice(1),
  ...spaceRoute([...inlet.slice(3), loop[lakeMerge]], 10).slice(0, -1),
];
const orchardEntrance = loop.length;
const lakeEntrance = orchardEntrance + orchardRoad.length;
export const boardTiles = [...loop, ...orchardRoad, ...lakesideRoad];
export const boardCameraOffset = [6.8, 12, 15] as const;
export const finishShopTile = loop.length - 1;
export const shopTiles = [orchardEntrance + 9, finishShopTile];
export const isShopTile = (tile: number) => shopTiles.includes(tile);
export const trapTiles: readonly number[] = [9, 38, orchardEntrance + 7, lakeEntrance + 10];
export const chestTiles: readonly number[] = [orchardEntrance + 10, lakeEntrance + 8];
export const swapTiles: readonly number[] = [42, lakeEntrance + 7];
export const duelTiles: readonly number[] = [15, 32, orchardEntrance + 12, lakeEntrance + 5];
export const trapCost = 2;
export const chestReward = 3;
export const lakeFootbridge = [lakeEntrance + 3, lakeEntrance + 4] as const;

export const boardCoinPiles = [
  { tile: 3, coins: 1 }, { tile: 11, coins: 1 }, { tile: 13, coins: 1 },
  { tile: 22, coins: 2 }, { tile: 27, coins: 2 }, { tile: 36, coins: 1 },
  { tile: 39, coins: 1 }, { tile: 45, coins: 2 }, { tile: 48, coins: 1 },
  { tile: orchardEntrance, coins: 1 }, { tile: orchardEntrance + 4, coins: 2 },
  { tile: orchardEntrance + 8, coins: 2 }, { tile: orchardEntrance + 13, coins: 1 },
  { tile: lakeEntrance + 2, coins: 1 }, { tile: lakeEntrance + 3, coins: 2 }, { tile: lakeEntrance + 12, coins: 2 },
] as const;

export function boardExits(tile: number): readonly number[] {
  if (tile === orchardFork) return [tile + 1, orchardEntrance];
  if (tile === lakeFork) return [tile + 1, lakeEntrance];
  if (tile === lakeEntrance - 1) return [orchardMerge];
  if (tile === boardTiles.length - 1) return [lakeMerge];
  return [tile === finishShopTile ? 0 : tile + 1];
}

export function roadName(tile: number) {
  if (tile === orchardEntrance) return "Orchard";
  if (tile === lakeEntrance) return "Lakeside";
  return "Shortcut";
}

export function roadPerks(tile: number) {
  if (tile === orchardEntrance) return "Shop · Chest · Duel · Trap";
  if (tile === lakeEntrance) return "Chest · Swap · Duel · Trap";
  return tile === orchardFork + 1 ? "Shorter · Duel · Trap" : "Shorter · Duel · Trap · Swap";
}

export function movesRemaining(steps: number) {
  return `${steps} ${steps === 1 ? "move" : "moves"} left`;
}

export function roadColor(tile: number) {
  if (tile >= lakeEntrance) return 0x8cb7bd;
  if (tile >= orchardEntrance) return 0xdbb281;
  return 0xe1d3ad;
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
