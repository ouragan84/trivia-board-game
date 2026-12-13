"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { boardExits, boardTiles, roadColor, shopTile } from "@/lib/board";
import { boardStepMs, dieFlightMs, rollDuration } from "@/lib/game-options";
import type { BoardRoll, PlayerView } from "@/lib/room-view";

function tileColor(index: number) {
  if (index === 0) return 0xb593ff;
  if (index === shopTile) return 0xffdd55;
  if (boardExits(index).length > 1) return 0xf396ce;
  return roadColor(index);
}

type BoardProps = { players: PlayerView[]; roll: BoardRoll | null; activePlayerId?: string };

function material(color: THREE.ColorRepresentation) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68 });
}

function box(width: number, height: number, depth: number, radius: number, color: number) {
  return new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material(color));
}

function makeTree(x: number, z: number, scale: number) {
  const tree = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.46, 10), material(0x92544b));
  stem.position.y = 0.2;
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.39, 1), material(0x479c76));
  top.scale.set(1, 1.36, 1);
  top.position.y = 0.68;
  tree.add(stem, top);
  tree.scale.setScalar(scale);
  tree.position.set(x, 0.02, z);
  return tree;
}

function addLandmarks(scene: THREE.Scene) {
  const trailPaint = material(0xc0ae84);
  boardTiles.forEach(([x, z], index) => {
    for (const exit of boardExits(index)) {
      const [endX, endZ] = boardTiles[exit];
      const trail = new THREE.LineCurve3(new THREE.Vector3(x, 0.095, z), new THREE.Vector3(endX, 0.095, endZ));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(trail, 1, 0.16, 8, false), trailPaint));
    }
  });

  const shore = new THREE.Mesh(new THREE.CylinderGeometry(0.99, 1.06, 0.11, 34), material(0x8dc2a8));
  shore.scale.x = 1.24;
  shore.position.set(0.17, 0.093, -1.01);
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 0.042, 34), material(0x428faa));
  pond.scale.x = 1.25;
  pond.position.set(0.17, 0.165, -1.01);
  scene.add(shore, pond);
  for (const [x, z, length] of [[-0.23, -1.27, 0.32], [0.36, -0.88, 0.51], [0.79, -1.36, 0.31]]) {
    const glint = box(length, 0.012, 0.033, 0.006, 0xb6e7d6);
    glint.position.set(x, 0.193, z);
    scene.add(glint);
  }

  for (const [x, z, size] of [[-1.05, 0.83, 0.21], [-0.74, 0.95, 0.13], [3.28, -1.12, 0.23], [-1.36, -1.73, 0.16]]) {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(size), material(0xa1aca8));
    stone.scale.y = 0.6;
    stone.position.set(x, 0.07, z);
    scene.add(stone);
  }

  const meadow = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.55, 0.16, 32), material(0x6c9e84));
  meadow.scale.z = 0.65;
  meadow.position.set(-1.45, 0.1, 2.3);
  scene.add(meadow, makeTree(-2.08, 2.26, 1.08), makeTree(-1.37, 2.5, 0.77), makeTree(-0.92, 1.95, 0.89));
}

function makeShop() {
  const shop = new THREE.Group();
  const building = box(1.42, 0.88, 1.15, 0.11, 0xffb16f);
  building.position.y = 0.44;
  const door = box(0.38, 0.56, 0.09, 0.045, 0x87516b);
  door.position.set(0.24, 0.28, 0.585);
  const window = box(0.48, 0.28, 0.09, 0.05, 0x344a6e);
  window.position.set(-0.31, 0.52, 0.585);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.64, 4), material(0xff776b));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.13;
  shop.add(building, roof, window, door);
  const [x, z] = boardTiles[shopTile];
  shop.position.set(x, 0.06, z - 0.94);
  const trophy = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xffca4f, metalness: 0.45, roughness: 0.3 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.11, 0.31, 18), gold);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.1, 18), gold);
  cup.position.y = 0.27;
  trophy.add(cup, foot);
  for (const x of [-0.21, 0.21]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.025, 7, 18), gold);
    handle.position.set(x, 0.28, 0);
    trophy.add(handle);
  }
  trophy.position.set(0, 1.34, 0.42);
  shop.add(trophy);
  return shop;
}

const pipLayouts = [
  [[0, 0]], [[-1, 1], [1, -1]],
  [[-1, 1], [0, 0], [1, -1]],
  [[-1, 1], [-1, -1], [1, 1], [1, -1]],
  [[-1, 1], [-1, -1], [0, 0], [1, 1], [1, -1]],
  [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]],
];
const faceRotations = [
  [0, 0, 0], [0, Math.PI / 2, 0], [-Math.PI / 2, 0, 0],
  [Math.PI / 2, 0, 0], [0, -Math.PI / 2, 0], [0, Math.PI, 0],
];

function makeDie() {
  const die = new THREE.Group();
  die.add(box(1.45, 1.45, 1.45, 0.21, 0xffedc7));
  const pipGeometry = new THREE.CircleGeometry(0.106, 24);
  const pipMaterial = material(0x3d316a);
  faceRotations.forEach(([x, y, z], index) => {
    const face = new THREE.Group();
    face.rotation.set(x, y, z);
    for (const [u, v] of pipLayouts[index]) {
      const pip = new THREE.Mesh(pipGeometry, pipMaterial);
      pip.position.set(u * 0.32, v * 0.32, 0.728);
      face.add(pip);
    }
    die.add(face);
  });
  return die;
}

function restOrientation(value: number) {
  const vertical = new THREE.Vector3(0, 1, 0);
  const [x, y, z] = faceRotations[value - 1];
  const normal = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(x, y, z));
  return new THREE.Quaternion().setFromAxisAngle(vertical, 0.29)
    .multiply(new THREE.Quaternion().setFromUnitVectors(normal, vertical));
}

function bounceHeight(elapsed: number) {
  if (elapsed < 420) {
    const t = elapsed / 420;
    return 1.05 * (1 - t) + 4.8 * t * (1 - t);
  }
  if (elapsed < 715) {
    const t = (elapsed - 420) / 295;
    return 2.75 * t * (1 - t);
  }
  if (elapsed < 930) {
    const t = (elapsed - 715) / 215;
    return 0.85 * t * (1 - t);
  }
  return 0;
}

function makeToken(color: string) {
  const token = new THREE.Group();
  const paint = material(color);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.29, 0.16, 20), paint);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.34, 20), paint);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), paint);
  base.position.y = 0.08;
  body.position.y = 0.29;
  head.position.y = 0.53;
  token.add(base, body, head);
  return token;
}

export function BoardScene(props: BoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const snapshot = useRef(props);
  const [ready, setReady] = useState(false);

  useEffect(() => { snapshot.current = props; }, [props]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 100);
    const cameraOffset = new THREE.Vector3(6.8, 12, 15);
    const focus = new THREE.Vector3(0, 0.25, 0);
    camera.position.copy(cameraOffset);
    camera.lookAt(0, 0.25, 0);
    scene.add(new THREE.HemisphereLight(0xffefd8, 0x607cb8, 2.25));
    const sun = new THREE.DirectionalLight(0xffebc7, 2.6);
    sun.position.set(-7, 12, 6);
    scene.add(sun);

    const board = box(17.3, 0.75, 10.75, 0.34, 0x264c61);
    board.position.y = -0.43;
    const trim = box(17.35, 0.11, 10.79, 0.05, 0x66878d);
    trim.position.y = -0.49;
    const top = box(17.21, 0.21, 10.66, 0.10, 0x416c75);
    top.position.y = -0.06;
    scene.add(board, trim, top);
    addLandmarks(scene);
    boardTiles.forEach(([x, z], index) => {
      const tile = box(1.25, 0.26, 1.03, 0.12, tileColor(index));
      tile.position.set(x, 0.16, z);
      tile.rotation.y = (index % 3 - 1) * 0.075;
      scene.add(tile);
    });
    scene.add(makeShop(), makeTree(-3.35, -1.17, 1.2), makeTree(-3.0, 1.1, 0.9),
      makeTree(-3.75, 0.9, 0.72), makeTree(2.52, -1.12, 0.75), makeTree(3.35, -0.69, 1.03),
      makeTree(-6.05, 0.16, 1.18), makeTree(-5.7, 0.65, 0.8), makeTree(5.2, -2.3, 1.1),
      makeTree(6.05, -1.2, 0.82), makeTree(0.15, 2.9, 1.1));
    const dice = [0, 1].map((index) => {
      const die = makeDie();
      die.scale.setScalar(0.77);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.59, 40),
        new THREE.MeshBasicMaterial({ color: 0x101630, transparent: true, opacity: 0.25, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      scene.add(die, shadow);
      return { die, shadow, shown: index ? 3 : 5, orientation: restOrientation(index ? 3 : 5) };
    });

    const tokens = new Map<string, THREE.Group>();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    element.appendChild(renderer.domElement);
    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      const aspect = width / height;
      const vertical = Math.max(5.2, 8.7 / aspect);
      camera.left = -vertical * aspect;
      camera.right = vertical * aspect;
      camera.top = vertical;
      camera.bottom = -vertical;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resize.observe(element);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tiltAxis = new THREE.Vector3(0.35, 0.31, 1).normalize();
    const localUp = new THREE.Vector3();
    const reverseRotation = new THREE.Quaternion();
    const target = new THREE.Vector3();
    renderer.setAnimationLoop(() => {
      const { players, roll, activePlayerId } = snapshot.current;
      const now = Date.now();
      const path = roll?.path;
      const hops = Math.max(0, (path?.length ?? 1) - 1);
      const flightMs = roll?.showDice === false ? 0 : dieFlightMs;
      const elapsed = roll ? now - (roll.endsAt - rollDuration(hops, flightMs)) : dieFlightMs;
      const traveled = reduceMotion ? hops : THREE.MathUtils.clamp((elapsed - flightMs) / boardStepMs, 0, hops);

      players.forEach((player, index) => {
        let token = tokens.get(player.id);
        if (!token) {
          token = makeToken(player.color);
          scene.add(token);
          tokens.set(player.id, token);
        }
        const moving = roll?.playerId === player.id && path;
        const floor = Math.floor(traveled);
        const step = moving ? traveled - floor : 0;
        const tile = moving ? path[floor] : player.position;
        const [x, z] = boardTiles[tile];
        const [nextX, nextZ] = boardTiles[moving ? (path[floor + 1] ?? tile) : tile];
        const offset = players.length > 1 ? (index % 4 - 1.5) * 0.20 : 0;
        token.position.set(THREE.MathUtils.lerp(x, nextX, step) + offset,
          0.29 + Math.sin(step * Math.PI) * 0.36, THREE.MathUtils.lerp(z, nextZ, step));
      });
      const following = roll && now < roll.endsAt ? roll.playerId : activePlayerId;
      const tracked = following ? tokens.get(following) : undefined;
      target.set((tracked?.position.x ?? 0) * 0.76, 0.25, (tracked?.position.z ?? 0) * 0.76);
      focus.lerp(target, reduceMotion ? 1 : 0.12);
      camera.position.copy(focus).add(cameraOffset);
      camera.lookAt(focus);
      const [originX, originZ] = roll ? boardTiles[roll.from] : [0, 0];
      dice.forEach((item, index) => {
        const { die, shadow } = item;
        const face = roll?.faces[index];
        if (face && item.shown !== face) {
          item.shown = face;
          item.orientation = restOrientation(face);
        }
        const flight = reduceMotion || !roll ? 1 : THREE.MathUtils.clamp(elapsed / dieFlightMs, 0, 1);
        die.visible = shadow.visible = !roll || (roll.showDice !== false && elapsed < dieFlightMs + 470);
        const travel = 1 - (1 - flight) ** (index ? 2.0 : 2.4);
        const lift = flight < 1 ? bounceHeight(Math.max(0, elapsed)) * (index ? 0.77 : 1) : 0;
        die.quaternion.copy(item.orientation);
        if (flight < 1) die.rotateOnWorldAxis(tiltAxis, -((1 - flight) ** 1.65) * Math.PI * (index ? 4 : 6));
        localUp.set(0, 1, 0).applyQuaternion(reverseRotation.copy(die.quaternion).invert());
        const support = 0.77 * (0.21 + 0.515 * (Math.abs(localUp.x) + Math.abs(localUp.y) + Math.abs(localUp.z)));
        const offset = index ? 0.72 : -0.72;
        die.position.set(originX + THREE.MathUtils.lerp(2.2 + offset, offset, travel), 0.16 + support + lift,
          originZ + THREE.MathUtils.lerp(index ? -0.9 : -0.45, index ? -1.05 : -0.77, travel));
        shadow.position.set(die.position.x + 0.10, 0.18, die.position.z + 0.10);
        shadow.scale.setScalar(1 + lift * 0.23);
        shadow.material.opacity = 0.34 / (1 + lift * 2);
      });
      renderer.render(scene, camera);
    });
    setReady(true);

    return () => {
      resize.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (object.material instanceof THREE.Material) object.material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="board-scene" role="img" aria-label="3D trivia board and dice">
      {!ready && (
        <div className="board-fallback" aria-hidden="true">
          <div className="fallback-map">
            {boardTiles.map(([x, z], index) => (
              <i key={index} style={{ left: `${50 + x * 5.4}%`, top: `${50 + z * 8.5}%`,
                backgroundColor: `#${tileColor(index).toString(16).padStart(6, "0")}` }} />
            ))}
          </div>
          <span className="fallback-die">{props.roll?.faces[0] ?? "⚄"}</span>
          <span className="fallback-die fallback-die-second">{props.roll?.faces[1] ?? "⚂"}</span>
        </div>
      )}
      <div className="board-canvas" ref={root} aria-hidden="true" />
    </div>
  );
}
