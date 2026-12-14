import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { boardModelRoot } from "@/lib/player-pawns";

let coinSprite: Promise<string> | undefined;

export function loadCoinSprite() {
  if (!coinSprite) {
    coinSprite = new GLTFLoader().loadAsync(`${boardModelRoot}kaykit/coin_1_gold.gltf`).then(({ scene: model }) => {
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-0.57, 0.57, 0.27, -0.27, 0.1, 10);
      camera.position.set(0, 1.1, 3.5);
      camera.lookAt(0, 0, 0);
      const light = new THREE.DirectionalLight(0xffebc2, 3);
      light.position.set(-2, 4, 2);
      model.position.y = -0.10;
      scene.add(model, light, new THREE.HemisphereLight(0xffffff, 0xa87029, 2));

      let renderer: THREE.WebGLRenderer | undefined;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setSize(115, 54, false);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL();
      } finally {
        renderer?.dispose();
        renderer?.forceContextLoss();
        model.traverse((part) => {
          if (!(part instanceof THREE.Mesh)) return;
          part.geometry.dispose();
          if (part.material instanceof THREE.MeshStandardMaterial) {
            part.material.map?.dispose();
            part.material.dispose();
          }
        });
      }
    });
    void coinSprite.catch(() => { coinSprite = undefined; });
  }
  return coinSprite;
}

export function loadBoardProps(dice: THREE.Group[], coinPiles: THREE.Group[], refreshShadows: () => void) {
  const loader = new GLTFLoader();
  const textures = new Set<THREE.Texture>();
  let disposed = false;

  function replace(file: string, targets: THREE.Group[], size: number, rotationX = 0) {
    if (!targets.length) return;
    loader.load(`${boardModelRoot}kaykit/${file}.gltf`, ({ scene }) => {
      const oldGeometries = new Set<THREE.BufferGeometry>();
      const oldMaterials = new Set<THREE.Material>();

      function collect(mesh: THREE.Mesh) {
        oldGeometries.add(mesh.geometry);
        const materials: THREE.Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => oldMaterials.add(material));
      }

      scene.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        if (disposed) collect(part);
        const materials: THREE.Material[] = Array.isArray(part.material) ? part.material : [part.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial && material.map) textures.add(material.map);
        }
      });

      if (disposed) {
        textures.forEach((texture) => texture.dispose());
        textures.clear();
      } else {
        const bounds = new THREE.Box3().setFromObject(scene);
        const dimensions = bounds.getSize(new THREE.Vector3());
        scene.position.sub(bounds.getCenter(new THREE.Vector3()));
        const model = new THREE.Group();
        model.add(scene);
        model.scale.setScalar(size / Math.max(dimensions.x, dimensions.y, dimensions.z));
        model.rotation.x = rotationX;
        for (const target of targets) {
          target.traverse((part) => { if (part instanceof THREE.Mesh) collect(part); });
          target.clear().add(model.clone(true));
        }
        refreshShadows();
      }
      oldGeometries.forEach((geometry) => geometry.dispose());
      oldMaterials.forEach((material) => material.dispose());
    }, undefined, () => { /* Keep the procedural pieces if downloading a model fails. */ });
  }

  // This rotation aligns all six imported faces with the existing roll animation.
  replace("D6_A", dice, 1.45, -Math.PI / 2);
  replace("coin_1_gold", coinPiles.flatMap((pile) => pile.children.filter((part) => part instanceof THREE.Group)), 0.34);

  return () => {
    disposed = true;
    textures.forEach((texture) => texture.dispose());
    textures.clear();
  };
}
