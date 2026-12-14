import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { boardModelRoot, playerPawns, type PlayerPawn } from "./player-pawns";

const sourceModels = new Map<PlayerPawn, Promise<THREE.Group>>();

function loadSource(pawn: PlayerPawn) {
  let source = sourceModels.get(pawn);
  if (!source) {
    source = new GLTFLoader()
      .loadAsync(boardModelRoot + playerPawns[pawn].file)
      .then(({ scene }) => scene);
    sourceModels.set(pawn, source);
    void source.catch(() => sourceModels.delete(pawn));
  }
  return source;
}

export async function createPawnModel(pawn: PlayerPawn, color: string, size: number) {
  const asset = (await loadSource(pawn)).clone(true);
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
  asset.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry = object.geometry.clone();
    object.material = paint;
    object.receiveShadow = true;
  });

  const box = new THREE.Box3().setFromObject(asset);
  const center = box.getCenter(new THREE.Vector3());
  const bounds = box.getSize(new THREE.Vector3());
  asset.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));

  const model = new THREE.Group();
  model.add(asset);
  model.scale.setScalar(size / Math.max(bounds.x, bounds.y, bounds.z));
  return { model, paint };
}

export function disposePawnModel({ model, paint }: Awaited<ReturnType<typeof createPawnModel>>) {
  model.traverse((object) => {
    if (object instanceof THREE.Mesh) object.geometry.dispose();
  });
  paint.dispose();
}
