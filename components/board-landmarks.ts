import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { boardDepthScale, boardScale } from "@/lib/board";
import { groundHeight } from "./board-terrain";

type Placement = { x: number; z: number; size: number; angle?: number; water?: boolean };

const landmarks: Record<string, Placement[]> = {
  "tower-complete-small": [{ x: 6.55, z: -2.55, size: 2.02, angle: .52 }],
  "castle-wall": [{ x: 7.62, z: -2.99, size: 1.27, angle: -.28 }, { x: 5.6, z: -2.24, size: 1.18, angle: -.37 }],
  "structure-platform-dock-small": [{ x: 1.85, z: -.77, size: 1.04, angle: 1.54, water: true }],
  "ship-small": [{ x: .34, z: -1.36, size: 1.05, angle: -.88, water: true }],
  "palm-detailed-bend": [{ x: 2.21, z: -.46, size: 1.14, angle: -.64 }, { x: -3.02, z: -.65, size: .83, angle: 1.34 }],
  "rocks-a": [{ x: -7.9, z: 2.12, size: .85, angle: .22 }, { x: 8.45, z: -.48, size: 1.04, angle: -1.04 },
    { x: 2.03, z: -2.15, size: .62 }],
  "rocks-b": [{ x: -9.13, z: -1.12, size: .94, angle: .68 }, { x: 9.52, z: .54, size: .87, angle: -.38 },
    { x: -1.28, z: 4.37, size: .76, angle: .46 }, { x: -5.4, z: -4.97, size: .67 }],
};

export function addImportedLandmarks(scene: THREE.Scene, requestShadowUpdate: () => void) {
  const root = new THREE.Group();
  scene.add(root);
  const loader = new GLTFLoader();
  const floating: THREE.Group[] = [];
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  let disposed = false;

  for (const [name, placements] of Object.entries(landmarks)) {
    loader.load(`/board/models/pirate/${name}.glb`, ({ scene: model }) => {
      model.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.castShadow = name !== "ship-small";
        child.receiveShadow = true;
        geometries.add(child.geometry);
        for (const paint of Array.isArray(child.material) ? child.material : [child.material]) {
          materials.add(paint);
          if (paint.map instanceof THREE.Texture) textures.add(paint.map);
        }
      });
      if (disposed) {
        disposeAssets();
        return;
      }
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
      for (const { x, z, size: targetSize, angle = 0, water } of placements) {
        const marker = new THREE.Group();
        const worldX = x * boardScale;
        const worldZ = z * boardDepthScale;
        marker.add(model.clone(true));
        marker.scale.setScalar(targetSize / Math.max(size.x, size.y, size.z));
        marker.rotation.y = angle;
        marker.position.set(worldX, water ? -.11 : groundHeight(worldX, worldZ) - .045, worldZ);
        root.add(marker);
        if (name === "ship-small") floating.push(marker);
      }
      requestShadowUpdate();
    }, undefined, () => { /* The board remains playable if a scenery model fails to load. */ });
  }

  function disposeAssets() {
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
    geometries.clear();
    materials.clear();
    textures.clear();
  }

  return {
    animate(time: number) {
      for (const boat of floating) {
        boat.position.y = -.11 + Math.sin(time * 1.34) * .028;
        boat.rotation.z = Math.sin(time * 1.17) * .045;
      }
    },
    dispose() {
      disposed = true;
      root.removeFromParent();
      disposeAssets();
    },
  };
}
