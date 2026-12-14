"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { boardModelRoot, playerPawns } from "@/lib/player-pawns";

const models: { name: string; file: string; keepMaterial?: boolean }[] = [
  ...Object.values(playerPawns),
  { name: "Gold coin", file: "kaykit/coin_1_gold.gltf", keepMaterial: true },
  { name: "Six-sided die", file: "kaykit/D6_A.gltf", keepMaterial: true },
];

const size = 256;
const initialColor = "#f0aa5e";

export default function PawnPreviewPage() {
  const canvases = useRef<Array<HTMLCanvasElement | null>>([]);
  const repaint = useRef<(color: string) => void>(undefined);
  const selectedColor = useRef(initialColor);
  const [color, setColor] = useState(initialColor);
  const [message, setMessage] = useState("Loading models…");

  useEffect(() => {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setMessage("This browser couldn't start the 3D preview.");
      return;
    }

    renderer.setSize(size, size);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 20);
    camera.position.set(3, 2.4, 4);
    camera.lookAt(0, 0, 0);
    const light = new THREE.DirectionalLight(0xfff0e0, 2.7);
    light.position.set(-3, 5, 4);
    scene.add(light, new THREE.HemisphereLight(0xffffff, 0x66758b, 2));

    const paint = new THREE.MeshStandardMaterial({ roughness: 0.42 });
    const loaded = new Map<number, THREE.Object3D>();
    const resources = new Set<{ dispose: () => void }>();
    const loader = new GLTFLoader();
    let active = true;

    repaint.current = (nextColor) => {
      paint.color.set(nextColor);
      for (const [index, model] of loaded) {
        const ctx = canvases.current[index]?.getContext("2d");
        if (!ctx) continue;
        scene.add(model);
        renderer.render(scene, camera);
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(renderer.domElement, 0, 0);
        scene.remove(model);
      }
    };

    void Promise.allSettled(models.map(async ({ file, keepMaterial }, index) => {
      const { scene: asset } = await loader.loadAsync(boardModelRoot + file);
      asset.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        resources.add(object.geometry);
        const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          resources.add(material);
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) resources.add(value);
          }
        }
        if (!keepMaterial) object.material = paint;
      });

      if (!active) {
        resources.forEach((resource) => resource.dispose());
        resources.clear();
        return;
      }
      const bounds = new THREE.Box3().setFromObject(asset);
      const center = bounds.getCenter(new THREE.Vector3());
      const dimensions = bounds.getSize(new THREE.Vector3());
      const model = new THREE.Group();
      asset.position.sub(center);
      model.add(asset);
      model.scale.setScalar(2 / Math.max(dimensions.x, dimensions.y, dimensions.z));
      loaded.set(index, model);
    })).then((results) => {
      if (!active) return;
      repaint.current?.(selectedColor.current);
      const missing = results.flatMap((result, index) => result.status === "rejected" ? [models[index].name] : []);
      setMessage(missing.length ? `Couldn't load ${missing.join(", ")}.` : "");
    });

    return () => {
      active = false;
      repaint.current = undefined;
      paint.dispose();
      resources.forEach((resource) => resource.dispose());
      resources.clear();
      renderer.dispose();
    };
  }, []);

  return (
    <main className="page">
      <h1>Pawn and board model preview</h1>
      <label style={{ display: "inline-flex", gap: 12, alignItems: "center" }}>
        Pawn color
        <input type="color" value={color} onChange={(event) => {
          const nextColor = event.currentTarget.value;
          selectedColor.current = nextColor;
          setColor(nextColor);
          repaint.current?.(nextColor);
        }} />
      </label>
      <p role="status">{message}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 14 }}>
        {models.map(({ name }, index) => (
          <figure key={name} style={{ margin: 0, padding: 12, border: "1px solid var(--edge)", borderRadius: 16, background: "var(--panel)", textAlign: "center" }}>
            <canvas aria-hidden="true" ref={(canvas) => { canvases.current[index] = canvas; }} width={size} height={size} style={{ display: "block", width: "100%", maxWidth: size, margin: "auto" }} />
            <figcaption>{name}</figcaption>
          </figure>
        ))}
      </div>
      <p><a href={boardModelRoot + "README.md"} style={{ textDecoration: "underline" }}>Local model inventory and pack sources</a></p>
    </main>
  );
}
