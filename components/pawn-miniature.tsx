"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createPawnModel, disposePawnModel } from "@/lib/pawn-model";
import { playerPawns, type PlayerPawn } from "@/lib/player-pawns";

const canvasSize = 128;

function createRig() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(canvasSize, canvasSize, false);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.23, 1.23, 1.23, -1.23, 0.1, 20);
  camera.position.set(3, 2.65, 4);
  camera.lookAt(0, 0.64, 0);
  const light = new THREE.DirectionalLight(0xfff0e0, 2.7);
  light.position.set(-3, 5, 4);
  scene.add(light, new THREE.HemisphereLight(0xffffff, 0x66758b, 2));
  return { renderer, scene, camera };
}

let rig: ReturnType<typeof createRig> | undefined;

export function PawnMiniature({ pawn, color, size = 64 }: { pawn: PlayerPawn; color: string; size?: number | string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    let active = true;
    void createPawnModel(pawn, color, 1.6).then((instance) => {
      try {
        if (!active) return;
        rig ??= createRig();
        const { renderer, scene, camera } = rig;
        scene.add(instance.model);
        try {
          renderer.render(scene, camera);
          context.clearRect(0, 0, canvasSize, canvasSize);
          context.drawImage(renderer.domElement, 0, 0);
          setRendered(true);
        } finally {
          scene.remove(instance.model);
        }
      } finally {
        disposePawnModel(instance);
      }
    }).catch(() => { if (active) setRendered(false); });
    return () => { active = false; };
  }, [pawn, color]);

  return <span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: size, height: size }}>
    {!rendered && <span style={{ color, fontWeight: 800 }}>{playerPawns[pawn].name[0]}</span>}
    <canvas ref={canvas} width={canvasSize} height={canvasSize} hidden={!rendered} style={{ width: size, height: size }} />
  </span>;
}
