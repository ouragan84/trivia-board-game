export const boardModelRoot = "/board/models/";

export const playerPawns = {
  classic: { name: "Classic", file: "kaykit/pawn_A_blue.gltf" },
  meeple: { name: "Meeple", file: "kaykit/meeple_blue.gltf" },
  sailboat: { name: "Sailboat", file: "pirate/ship-small.glb" },
  racer: { name: "Racer", file: "space/craft_racer.glb" },
} as const;

export type PlayerPawn = keyof typeof playerPawns;

export const defaultPlayerPawn: PlayerPawn = "classic";

export function isPlayerPawn(value: unknown): value is PlayerPawn {
  return typeof value === "string" && Object.hasOwn(playerPawns, value);
}
