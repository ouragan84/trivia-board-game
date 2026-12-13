const loop = [
  [-5.7, 4.3], [-4.0, 4.5], [-2.3, 4.5], [-0.6, 4.5], [1.1, 4.5],
  [2.8, 4.5], [4.5, 4.4], [6.1, 3.9], [7.2, 2.7], [7.55, 1.15],
  [7.55, -0.55], [7.35, -2.2], [6.45, -3.6], [4.95, -4.35], [3.3, -4.5],
  [1.6, -4.5], [-0.1, -4.5], [-1.8, -4.5], [-3.5, -4.5], [-5.2, -4.35],
  [-6.65, -3.55], [-7.45, -2.05], [-7.55, -0.35], [-7.45, 1.35], [-6.95, 2.95],
] as const;

const shopRoad = [[2.5, 2.9], [3.6, 1.75], [5.1, 0.8], [6.45, 0.67]] as const;
const lakeRoad = [[-0.9, -3.05], [-2.4, -2.65], [-4.05, -2.55], [-5.55, -2.85]] as const;

export const boardTiles = [...loop, ...shopRoad, ...lakeRoad];
const shopEntrance = loop.length;
const lakeEntrance = shopEntrance + shopRoad.length;
export const shopTile = shopEntrance + 1;

export function boardExits(tile: number): readonly number[] {
  if (tile === 5) return [6, shopEntrance];
  if (tile === 16) return [17, lakeEntrance];
  if (tile === lakeEntrance - 1) return [9];
  if (tile === boardTiles.length - 1) return [20];
  return [tile < loop.length ? (tile + 1) % loop.length : tile + 1];
}

export function roadName(tile: number) {
  if (tile === shopEntrance) return "Shop road";
  if (tile === lakeEntrance) return "Lakeside";
  return "Outer road";
}

export function roadColor(tile: number) {
  if (tile >= lakeEntrance) return 0x78d9f1;
  if (tile >= shopEntrance) return 0xffbd74;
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
    if (stopAtFeatures && tile === shopTile) break;
  }
  return { path, tile, steps };
}
