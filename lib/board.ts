const loop = [
  [-10.6, 4.8], [-9.2, 5.9], [-7.55, 6.25], [-5.85, 6.4], [-4.15, 6.4], [-2.45, 6.4],
  [-.75, 6.4], [.95, 6.4], [2.65, 6.4], [4.35, 6.4], [6.05, 6.4], [7.75, 6.2], [9.34, 5.8],
  [10.75, 4.92], [11.5, 3.55], [11.95, 2.0], [12, .3], [12, -1.4], [11.8, -3.05], [11.05, -4.55],
  [9.65, -5.55], [8, -6.05], [6.3, -6.28], [4.6, -6.4], [2.9, -6.4], [1.2, -6.4], [-.5, -6.4],
  [-2.2, -6.4], [-3.9, -6.4], [-5.6, -6.36], [-7.3, -6.15], [-8.95, -5.75], [-10.45, -4.85], [-11.45, -3.5],
  [-11.9, -1.9], [-12, -.2], [-11.85, 1.5], [-11.55, 3.2],
] as const;

const orchard = [
  [-3.0, 4.85], [-1.9, 3.7], [-.3, 3.15], [1.35, 2.6], [3.0, 2.4], [4.68, 2.7],
  [6.28, 3.23], [7.9, 3.86], [9.55, 3.95],
] as const;
const lakeside = [
  [3.68, -4.95], [2.3, -3.9], [.75, -3.24], [-.95, -3.0], [-2.55, -3.45], [-4.2, -3.8],
  [-5.85, -3.65], [-7.5, -3.75], [-9.0, -4.14],
] as const;
const ridge = [[2.28, 1.1], [3.45, -.12], [5.0, -.45], [6.56, .02], [7.78, 1.18], [8.35, 2.68]] as const;

const orchardEntrance = loop.length;
const lakeEntrance = orchardEntrance + orchard.length;
const ridgeEntrance = lakeEntrance + lakeside.length;
export const boardTiles = [...loop, ...orchard, ...lakeside, ...ridge];
export const shopTiles = [orchardEntrance + 2, lakeEntrance + 4];
export const isShopTile = (tile: number) => shopTiles.includes(tile);

export function boardExits(tile: number): readonly number[] {
  if (tile === 4) return [5, orchardEntrance];
  if (tile === 23) return [24, lakeEntrance];
  if (tile === orchardEntrance + 3) return [tile + 1, ridgeEntrance];
  if (tile === lakeEntrance - 1) return [14];
  if (tile === ridgeEntrance - 1) return [32];
  if (tile === boardTiles.length - 1) return [orchardEntrance + 8];
  return [tile < loop.length ? (tile + 1) % loop.length : tile + 1];
}

export function roadName(tile: number) {
  if (tile === ridgeEntrance) return "Ridge";
  if (tile === orchardEntrance || tile === orchardEntrance + 4) return "Orchard";
  if (tile === lakeEntrance) return "Lakeside";
  return "Outer road";
}

export function roadColor(tile: number) {
  if (tile >= ridgeEntrance) return 0xc1a0f5;
  if (tile >= lakeEntrance) return 0x78d9f1;
  if (tile >= orchardEntrance) return 0xffbd74;
  return 0x9adbb1;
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
