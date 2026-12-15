"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { makeItemModel, type ItemModelKind } from "@/lib/item-models";

const size = 144;
const fallback: Record<ItemModelKind, string> = {
  trophy: "🏆", "trophy-voucher": "🎟", "lucky-boots": "🥾", "spare-die": "⚄", "coin-shield": "🛡", porcupocket: "🦔",
  "mirror-shield": "🛡", switcheroo: "↔", "snare-kit": "⚙", "swap-ticket": "🎟", "big-purse": "👛",
};
const previews = new Map<HTMLCanvasElement, { kind: ItemModelKind; turns: boolean }>();
const models = new Map<ItemModelKind, THREE.Group>();
let rig: ReturnType<typeof createRig> | undefined;
let frame = 0;
let lastPaint = -Infinity;

function createRig() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(size, size, false);
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-.43, .43, .43, -.43, .1, 10);
  camera.position.set(0, 1.0, 2.6);
  camera.lookAt(0, .23, 0);
  const key = new THREE.DirectionalLight(0xffead2, 3.1);
  key.position.set(-2, 4, 3);
  const rim = new THREE.DirectionalLight(0xd1efff, 1.9);
  rim.position.set(2, 2, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0xfdf7e3, 0x778688, 1.65));
  return { renderer, scene, camera };
}

function renderPreviews(time: number) {
  frame = 0;
  if (!rig || !previews.size) return;
  const { renderer, scene, camera } = rig;
  if (time - lastPaint >= 1000 / 24) {
    lastPaint = time;
    for (const [kind, model] of models) {
      for (const turning of [true, false]) {
        const targets = Array.from(previews).filter(([, preview]) => preview.kind === kind && preview.turns === turning);
        if (!targets.length) continue;
        model.rotation.y = turning ? time * .0009 : .36;
        scene.add(model);
        renderer.render(scene, camera);
        for (const [canvas] of targets) {
          const context = canvas.getContext("2d");
          context?.clearRect(0, 0, size, size);
          context?.drawImage(renderer.domElement, 0, 0);
        }
        scene.remove(model);
      }
    }
  }
  if (Array.from(previews.values()).some(({ turns }) => turns)) frame = requestAnimationFrame(renderPreviews);
}

export function ItemMiniature({ kind, turns = false }: { kind: ItemModelKind; turns?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    try {
      rig ??= createRig();
    } catch {
      return;
    }
    if (!models.has(kind)) models.set(kind, makeItemModel(kind));
    previews.set(canvas, { kind, turns: turns && !window.matchMedia("(prefers-reduced-motion: reduce)").matches });
    lastPaint = -Infinity;
    if (!frame) frame = requestAnimationFrame(renderPreviews);
    setReady(true);
    return () => {
      previews.delete(canvas);
      if (!previews.size && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
  }, [kind, turns]);
  return <span className="item-miniature" aria-hidden="true">
    {!ready && <span>{fallback[kind]}</span>}
    <canvas ref={ref} width={size} height={size} hidden={!ready} />
  </span>;
}
