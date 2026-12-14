"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  boardCameraOffset, boardCoinPiles, boardDepthScale, boardExits, boardScale, boardTiles, chestTiles, duelTiles,
  finishShopTile, isShopTile, lakeFootbridge, roadColor, shopTiles, swapTiles, trapTiles,
} from "@/lib/board";
import { boardStepMs, dieFlightMs, rollDuration } from "@/lib/game-options";
import { makeItemModel } from "@/lib/item-models";
import { createPawnModel, disposePawnModel } from "@/lib/pawn-model";
import { defaultPlayerPawn } from "@/lib/player-pawns";
import type { BoardCoinPile, BoardRoll, PlayerView } from "@/lib/room-view";
import { addBoardAtmosphere } from "./board-atmosphere";
import { addImportedLandmarks } from "./board-landmarks";
import { loadBoardProps } from "./board-props";
import { addSceneryFloor, groundHeight, terrainDepth, terrainWidth } from "./board-terrain";

const tileGround = boardTiles.map(([x, z]) => Math.max(.032, groundHeight(x, z)));

function tileColor(index: number) {
  if (index === 0) return 0xfff0d0;
  if (isShopTile(index)) return 0xe7ac54;
  if (trapTiles.includes(index)) return 0xaa6956;
  if (chestTiles.includes(index)) return 0xdbb16f;
  if (duelTiles.includes(index)) return 0x4c688e;
  if (swapTiles.includes(index)) return 0x927aac;
  if (boardExits(index).length > 1) return 0xce8065;
  return roadColor(index);
}

type BoardProps = {
  players: PlayerView[];
  roll: BoardRoll | null;
  tileCoins?: readonly BoardCoinPile[];
  unopenedChests?: readonly number[];
  snares?: readonly { tile: number; ownerId: string }[];
  activePlayerId?: string;
  forkExits?: readonly number[];
  holdingDice?: boolean;
  onSpike?: () => void;
  onTrophyImage?: (image: string) => void;
};

function material(color: THREE.ColorRepresentation) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.68 });
}

function box(width: number, height: number, depth: number, radius: number, color: number) {
  return new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material(color));
}

function paintTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function woodTexture() {
  return paintTexture(512, 128, (context) => {
    context.fillStyle = "#775038";
    context.fillRect(0, 0, 512, 128);
    for (let line = 0; line < 128; line++) {
      const variation = (line * 73 % 37) / 37;
      context.strokeStyle = variation < .56 ? `rgba(50, 25, 12, ${.04 + variation * .24})` :
        `rgba(228, 176, 117, ${variation * .24})`;
      context.lineWidth = .35 + variation * 1.2;
      const bend = Math.sin(line * .16) * 6;
      context.beginPath();
      context.moveTo(0, line);
      context.bezierCurveTo(166, line + bend, 322, line - bend * .8, 512, line);
      context.stroke();
    }
  });
}

function nightSky() {
  return paintTexture(1536, 864, (context) => {
    const sky = context.createLinearGradient(0, 0, 0, 864);
    sky.addColorStop(0, "#0a1124");
    sky.addColorStop(1, "#19293e");
    context.fillStyle = sky;
    context.fillRect(0, 0, 1536, 864);
    let seed = 6723;
    const next = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let index = 0; index < 260; index++) {
      const x = next() * 1536;
      const y = next() * 864;
      const light = next();
      context.fillStyle = `rgba(221, 232, 251, ${.24 + light * .62})`;
      context.beginPath();
      context.arc(x, y, .6 + 1.3 * light ** 4, 0, 2 * Math.PI);
      context.fill();
    }
  });
}

function addBoardFrame(scene: THREE.Scene, grain: THREE.Texture) {
  const board = box(terrainWidth + .42, .75, terrainDepth + .44, .22, 0xffffff);
  board.position.y = -.71;
  board.material.map = grain;
  const base = box(terrainWidth + .68, .14, terrainDepth + .68, .065, 0x392619);
  base.position.y = -1.05;
  const trim = box(terrainWidth + .49, .041, terrainDepth + .50, .019, 0xb89159);
  trim.position.y = -.95;
  const dirt = box(terrainWidth + .03, .07, terrainDepth + .03, .016, 0x4d3f28);
  dirt.position.y = -.365;
  scene.add(board, base, trim, dirt);
  for (const side of [-1, 1]) {
    const lengthRail = box(terrainWidth + .28, .35, .17, .05, 0x6e462d);
    const endRail = box(.17, .35, terrainDepth - .06, .047, 0x6e462d);
    lengthRail.position.set(0, -.189, side * (terrainDepth / 2 + .066));
    endRail.position.set(side * (terrainWidth / 2 + .066), -.189, 0);
    scene.add(lengthRail, endRail);
    for (const end of [-1, 1]) {
      const corner = box(.36, .084, .38, .028, 0x9f7b54);
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(.033, .033, .026, 10), material(0x55412e));
      corner.position.set(side * (terrainWidth / 2 - .037), -.061, end * (terrainDepth / 2 - .037));
      rivet.position.copy(corner.position).add(new THREE.Vector3(0, .053, 0));
      scene.add(corner, rivet);
    }
  }
}

function tileRotation(index: number) {
  return (index % 3 - 1) * .036;
}

function makePine(x: number, z: number, scale: number) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.032, .071, .73, 7), material(0x5d4935));
  trunk.position.y = .36;
  const crown = new THREE.Group();
  crown.position.y = .28;
  const tint = colorVariation(x, z) % 2;
  const greens = (tint ? [0x285537, 0x356942, 0x507c46] : [0x31513a, 0x3b634a, 0x5c8050]).map(material);
  for (let tier = 0; tier < 3; tier++) {
    const layer = new THREE.Mesh(new THREE.CylinderGeometry(.025, .35 - tier * .078, .56 - tier * .032, 8), greens[tier]);
    layer.position.set(tier * .012, .22 + tier * .245, 0);
    layer.rotation.y = x * .7 + tier * .32;
    crown.add(layer);
  }
  tree.add(trunk, crown);
  tree.scale.setScalar(scale);
  const worldX = x * boardScale;
  const worldZ = z * boardDepthScale;
  tree.position.set(worldX, groundHeight(worldX, worldZ) - .01, worldZ);
  return { tree, crown };
}

function makeTree(x: number, z: number, scale: number, fruitColor?: number) {
  const tree = new THREE.Group();
  const wood = material(0x5c452f);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.026, .068, .66, 7), wood);
  stem.position.set(.022, .29, 0);
  stem.rotation.z = -.071;
  for (const side of [-1, 1]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(.014, .033, .36, 6), wood);
    branch.rotation.z = side * .64;
    branch.position.set(side * -.10, .44, side * -.021);
    tree.add(branch);
  }
  const crown = new THREE.Group();
  crown.position.y = .41;
  const leaf = new THREE.IcosahedronGeometry(1, 1);
  const greens = [0x4b7433, 0x315a37, 0x668849].map(material);
  const berries = colorVariation(x, z);
  for (const [leafX, leafY, leafZ, spread] of [
    [0, .40, .03, .26], [-.22, .22, .02, .245], [.21, .21, .01, .23],
    [.06, .24, -.22, .24], [-.04, .22, .17, .238], [.11, .45, -.11, .193],
    [-.13, .11, -.17, .20], [.26, .32, .086, .167],
  ]) {
    const cluster = new THREE.Mesh(leaf, greens[(crown.children.length + berries) % greens.length]);
    cluster.rotation.set(leafY * 5 + x, spread * 22 + z, leafX * 3.3);
    cluster.scale.set(spread * .88, spread * 1.11, spread);
    cluster.position.set(leafX, leafY, leafZ);
    crown.add(cluster);
  }
  if (fruitColor) {
    const paint = material(fruitColor);
    for (const [fruitX, fruitY, fruitZ] of [[-.24, .31, .247], [.24, .24, .201], [.03, .21, .379], [-.081, .46, -.249]]) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(.041, 8, 6), paint);
      fruit.position.set(fruitX, fruitY, fruitZ);
      crown.add(fruit);
    }
  }
  tree.add(stem, crown);
  tree.scale.setScalar(scale);
  const worldX = x * boardScale;
  const worldZ = z * boardDepthScale;
  tree.position.set(worldX, groundHeight(worldX, worldZ) - .01, worldZ);
  return { tree, crown };
}

function colorVariation(x: number, z: number) {
  return Math.floor(Math.abs(x * 17.5 + z * 94));
}

function addLandmarks(scene: THREE.Scene) {
  const bridgeFrom = boardTiles[lakeFootbridge[0]];
  const bridgeTo = boardTiles[lakeFootbridge[1]];
  const deckHeight = (tileGround[lakeFootbridge[0]] + tileGround[lakeFootbridge[1]]) / 2;
  const deckLength = Math.hypot(bridgeTo[0] - bridgeFrom[0], bridgeTo[1] - bridgeFrom[1]) - .8;
  const bridge = new THREE.Group();
  bridge.position.set((bridgeFrom[0] + bridgeTo[0]) / 2, deckHeight + .15, (bridgeFrom[1] + bridgeTo[1]) / 2);
  bridge.rotation.y = -Math.atan2(bridgeTo[1] - bridgeFrom[1], bridgeTo[0] - bridgeFrom[0]);
  for (let index = 0; index < 8; index++) {
    const board = box(deckLength / 8 - .012, .072, .83, .013, index % 2 ? 0x795133 : 0x996b43);
    board.position.set((index - 3.5) * deckLength / 8, .03 + .066 * Math.sin((index + .5) / 8 * Math.PI), 0);
    bridge.add(board);
  }
  for (const side of [-1, 1]) {
    const rail = box(deckLength, .035, .035, .01, 0x855c3b);
    rail.position.set(0, .31, side * .38);
    bridge.add(rail);
    for (const end of [-1, 1]) {
      const post = box(.067, .52, .075, .012, 0x69452e);
      post.position.set(end * (deckLength / 2 - .07), .064, side * .38);
      bridge.add(post);
    }
  }
  scene.add(bridge);
  const trees = [
    makeTree(-2.08, 2.08, 1.05, 0xb8422d), makeTree(-1.42, 1.53, .81, 0xcf893b),
    makeTree(-.61, 1.68, .88, 0xb54432), makeTree(-3.81, 3.46, .94, 0xc05731),
    makePine(-3.80, 1.01, .81), makePine(-5.03, .63, .88), makePine(-6.06, 1.04, 1.13),
    makePine(-6.85, .47, .77), makePine(-7.51, 1.16, .96), makePine(-9.18, 1.2, 1.1),
    makePine(-9.01, .12, .89), makePine(-9.37, 2.56, .77), makePine(-10.20, -.53, .71),
    makePine(-3.68, -1.2, 1.01), makePine(-3.35, -2.04, .77), makePine(-4.26, -1.41, .69),
    makePine(2.76, -.71, .71), makePine(3.57, -1.78, 1.04), makePine(4.18, -2.43, .7),
    makePine(7.7, -4.44, .86), makePine(8.25, -3.61, .79), makePine(8.94, -2.63, 1.04),
    makePine(10.01, -1.9, .71), makePine(5.45, 2.76, .87), makePine(6.69, 2.61, .72),
    makePine(7.24, 3.45, .68), makePine(3.25, 4.31, .72),
  ];
  const stems: THREE.Group[] = [];
  for (const [x, z, height] of [
    [-1.1, .51, .33], [-1.23, .43, .29], [-.97, .53, .40], [-.84, .59, .24],
    [1.33, -.09, .23], [1.42, -.16, .33], [1.55, -.19, .28],
    [-.69, -2.58, .24], [-.72, -2.4, .29], [.52, -2.63, .31], [.62, -2.46, .37],
  ]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.010, .016, height, 6), material(0x667b41));
    const seed = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .063, 3, 6), material(0x795128));
    const reed = new THREE.Group();
    stem.position.y = height / 2;
    seed.position.y = height;
    reed.add(stem, seed);
    const worldX = x * boardScale;
    const worldZ = z * boardDepthScale;
    reed.position.set(worldX, groundHeight(worldX, worldZ), worldZ);
    scene.add(reed);
    stems.push(reed);
  }
  scene.add(...trees.map(({ tree }) => tree));
  return { trees, stems };
}

function makeShop(tile: number) {
  const shop = new THREE.Group();
  const building = box(1.42, 0.88, 1.15, 0.06, 0xf3d5a4);
  building.position.y = 0.44;
  const door = box(0.38, 0.56, 0.09, 0.045, 0x6e4535);
  door.position.set(0.24, 0.28, 0.585);
  const window = box(0.48, 0.28, 0.09, 0.05, 0x344a6e);
  window.position.set(-0.31, 0.52, 0.585);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.64, 4), material(0xa84d3d));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.13;
  shop.add(building, roof, window, door);
  const trim = box(1.42, .09, .12, .018, 0x9d734d);
  trim.position.set(0, .06, .59);
  shop.add(trim);
  const awningColor = tile === shopTiles[0] ? 0xac5140 : 0x487d87;
  for (let stripe = 0; stripe < 7; stripe++) {
    const awning = box(.186, .052, .4, .014, stripe % 2 ? 0xf7e6be : awningColor);
    awning.rotation.x = .21;
    awning.position.set((stripe - 3) * .186, .72, .73);
    shop.add(awning);
  }
  const [x, z] = boardTiles[tile];
  if (tile === finishShopTile) {
    const shopX = x + 1.78;
    const shopZ = z - .44;
    shop.position.set(shopX, groundHeight(shopX, shopZ) - .05, shopZ);
    shop.rotation.y = -.30;
  } else {
    const shopX = x - .39;
    const shopZ = z + 1.63;
    shop.position.set(shopX, groundHeight(shopX, shopZ) - .06, shopZ);
  }
  const trophy = makeItemModel("trophy");
  trophy.position.set(0, 1.34, 0.42);
  shop.add(trophy);
  return shop;
}

function renderTrophy(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const trophy = makeItemModel("trophy");
  const camera = new THREE.OrthographicCamera(-0.39, 0.39, 0.39, -0.39, 0.1, 10);
  camera.position.set(0.95, 0.85, 2.4);
  camera.lookAt(0, 0.22, 0);
  const light = new THREE.DirectionalLight(0xfff6d7, 3.5);
  light.position.set(-2, 3, 4);
  scene.add(trophy, light, new THREE.HemisphereLight(0xfff6d7, 0xe08324, 2.15));
  renderer.setSize(80, 80, false);
  renderer.render(scene, camera);
  const image = renderer.domElement.toDataURL("image/png");
  const paints = new Set<THREE.Material>();
  trophy.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      if (object.material instanceof THREE.Material) paints.add(object.material);
    }
  });
  paints.forEach((paint) => paint.dispose());
  return image;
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
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .4, clearcoat: .46, clearcoatRoughness: .36 });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(.268, .284, .045, 24), material(0x554637));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.21, .281, .14, 24), paint);
  const body = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(.20, 0), new THREE.Vector2(.182, .045), new THREE.Vector2(.132, .16),
    new THREE.Vector2(.117, .23), new THREE.Vector2(.14, .255), new THREE.Vector2(.126, .28),
  ], 28), paint);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.162, 24, 16), paint);
  foot.position.y = .023;
  base.position.y = .109;
  body.position.y = .151;
  head.position.y = .495;
  token.add(foot, base, body, head);
  return token;
}

function makeCoinPile(tile: number, coins: number) {
  const [x, z] = boardTiles[tile];
  const pile = new THREE.Group();
  const offset = new THREE.Vector3(.40, 0, -.25).applyAxisAngle(new THREE.Vector3(0, 1, 0), tileRotation(tile));
  pile.position.set(x + offset.x, tileGround[tile] + .29, z + offset.z);
  const edge = new THREE.MeshStandardMaterial({ color: 0xc97810, roughness: 0.38, metalness: 0.38 });
  const face = new THREE.MeshStandardMaterial({ color: 0xffd354, roughness: 0.42, metalness: 0.24 });
  for (let index = 0; index < coins; index++) {
    const coin = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .078, 28), edge);
    const center = new THREE.Mesh(new THREE.CylinderGeometry(.135, .135, .086, 28), face);
    coin.add(rim, center);
    coin.position.y = index * 0.1;
    pile.add(coin);
  }
  return pile;
}

function makeChest(tile: number) {
  const [x, z] = boardTiles[tile];
  const chest = new THREE.Group();
  const base = box(.51, .27, .34, .033, 0x875232);
  base.position.y = .135;
  chest.add(base);
  for (const edge of [-.18, .18]) {
    const strap = box(.058, .28, .35, .015, 0xc0964b);
    strap.position.set(edge, .14, .003);
    chest.add(strap);
  }
  const liner = box(.43, .013, .29, .004, 0x4e3221);
  liner.position.y = .279;
  chest.add(liner);
  const lid = new THREE.Group();
  lid.position.set(0, .27, -.17);
  const wood = box(.536, .13, .35, .038, 0xa3653d);
  wood.position.set(0, .065, .17);
  const latch = box(.077, .10, .032, .01, 0xe5b75c);
  latch.position.set(0, .015, .35);
  lid.add(wood, latch);
  chest.add(lid);
  const offset = new THREE.Vector3(.32, 0, -.24).applyAxisAngle(new THREE.Vector3(0, 1, 0), tileRotation(tile));
  chest.position.set(x + offset.x, tileGround[tile] + .25, z + offset.z);
  chest.rotation.y = tileRotation(tile);
  return { tile, chest, lid };
}

function addTrap(tile: THREE.Object3D) {
  const plate = box(1.13, .117, .91, .040, 0x5e3927);
  const inlay = box(1.05, .028, .83, .020, 0x89613d);
  plate.position.y = .173;
  inlay.position.y = .232;
  plate.castShadow = inlay.receiveShadow = true;
  const iron = new THREE.MeshStandardMaterial({ color: 0xe4e6db, roughness: .34, metalness: .47, flatShading: true });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xc48f48, roughness: .55, metalness: .31 });
  const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(.065, .34, 8), iron, 16);
  const sockets = new THREE.InstancedMesh(new THREE.TorusGeometry(.071, .014, 5, 12), bronze, 16);
  const pose = new THREE.Object3D();
  for (let index = 0; index < 16; index++) {
    const x = ((index % 4) - 1.5) * .252;
    const z = (Math.floor(index / 4) - 1.5) * .202;
    pose.position.set(x, .254, z);
    pose.rotation.set(-Math.PI / 2, 0, 0);
    pose.updateMatrix();
    sockets.setMatrixAt(index, pose.matrix);
    const height = 1 + ((index * 7) % 5 - 2) * .043;
    pose.position.y += .17 * height;
    pose.rotation.set(0, index * .71, 0);
    pose.scale.y = height;
    pose.updateMatrix();
    spikes.setMatrixAt(index, pose.matrix);
    pose.scale.y = 1;
  }
  const pulse = new THREE.Mesh(new THREE.RingGeometry(.47, .57, 32),
    new THREE.MeshBasicMaterial({ color: 0xf3b86b, transparent: true, opacity: 0, depthWrite: false }));
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = .25;
  pulse.visible = false;
  tile.add(plate, inlay, sockets, spikes, pulse);
  return { spikes, pulse, armed: true, triggeredAt: -Infinity };
}

function addSwap(tile: THREE.Object3D) {
  const brass = new THREE.MeshStandardMaterial({ color: 0xe9cc7b, metalness: .53, roughness: .3 });
  const outline = new THREE.Shape();
  outline.moveTo(-.36, -.035);
  outline.lineTo(.19, -.035);
  outline.lineTo(.19, -.089);
  outline.lineTo(.37, 0);
  outline.lineTo(.19, .089);
  outline.lineTo(.19, .035);
  outline.lineTo(-.36, .035);
  outline.closePath();
  const arrow = new THREE.ExtrudeGeometry(outline, { depth: .014, bevelEnabled: true, bevelSegments: 1, bevelThickness: .007, bevelSize: .006 });
  for (const side of [-1, 1]) {
    const marker = new THREE.Mesh(arrow, brass);
    marker.rotation.set(-Math.PI / 2, 0, side === 1 ? 0 : Math.PI);
    marker.position.set(0, .143, .245 * side);
    tile.add(marker);
  }
  const pin = new THREE.CylinderGeometry(.041, .041, .035, 8);
  for (const x of [-.46, .46]) {
    const rivet = new THREE.Mesh(pin, brass);
    rivet.position.set(x, .144, 0);
    tile.add(rivet);
  }
}

function addDuel(tile: THREE.Object3D) {
  const brass = new THREE.MeshStandardMaterial({ color: 0xffcc61, metalness: .5, roughness: .29 });
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(.29, .32, .041, 32), brass);
  stage.position.y = .143;
  tile.add(stage);
  const inlay = new THREE.Mesh(new THREE.CylinderGeometry(.23, .24, .022, 28), material(0x303b56));
  inlay.position.y = .164;
  tile.add(inlay);
  const bulb = new THREE.SphereGeometry(.038, 10, 7);
  const bulbPaint = new THREE.MeshStandardMaterial({ color: 0xffd596, emissive: 0xbe621d, emissiveIntensity: .4 });
  for (const x of [-.46, .46]) for (const z of [-.34, .34]) {
    const casing = box(.12, .07, .11, .018, 0x2d292a);
    casing.position.set(x, .151, z);
    const light = new THREE.Mesh(bulb, bulbPaint);
    light.position.set(x, .195, z);
    tile.add(casing, light);
  }
}

function pawnSlot(index: number, count: number) {
  if (count <= 1) return { x: 0, z: 0, scale: 1 };
  const angle = (index / count - 0.125) * Math.PI * 2;
  const radius = count === 2 ? 0.31 : 0.36;
  const scale = Math.min(0.77, radius * Math.sin(Math.PI / count) / 0.32);
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, scale };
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
    const cameraOffset = new THREE.Vector3(...boardCameraOffset).multiplyScalar(boardScale);
    const focus = new THREE.Vector3(0, 0.25, 0);
    camera.position.copy(cameraOffset);
    camera.lookAt(0, 0.25, 0);
    scene.add(new THREE.HemisphereLight(0xdfebff, 0x777968, 1.46));
    const sun = new THREE.DirectionalLight(0xffefcf, 2.1);
    sun.position.set(-9, 16, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { near: 1, far: 65, left: -23, right: 23, top: 18, bottom: -18 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .027;
    sun.shadow.bias = -.0004;
    scene.add(sun);

    const grain = woodTexture();
    const stars = nightSky();
    stars.repeat.set(.87, .87);
    stars.offset.set(.065, .065);
    scene.background = stars;
    const checkers = paintTexture(256, 256, (context) => {
      context.fillStyle = "#f3dfb4";
      context.fillRect(0, 0, 256, 256);
      context.fillStyle = "#302f2b";
      for (let row = 0; row < 8; row++) {
        for (let column = row % 2; column < 8; column += 2) {
          context.fillRect(column * 32, row * 32, 32, 32);
        }
      }
    });
    addBoardFrame(scene, grain);
    const { water, dispose: disposeScenery } = addSceneryFloor(scene);
    const { trees, stems } = addLandmarks(scene);
    const scenery = addImportedLandmarks(scene, () => { renderer.shadowMap.needsUpdate = true; });
    const atmosphere = addBoardAtmosphere(scene);
    const traps = new Map<number, ReturnType<typeof addTrap>>();
    boardTiles.forEach(([x, z], index) => {
      const tile = box(1.25, .26, 1.03, index === 0 ? .014 : .085, tileColor(index));
      tile.position.set(x, tileGround[index] + .12, z);
      tile.castShadow = true;
      tile.receiveShadow = true;
      tile.rotation.y = tileRotation(index);
      if (index === 0) {
        const surface = new THREE.Mesh(new THREE.PlaneGeometry(1.222, 1.002),
          new THREE.MeshStandardMaterial({ map: checkers, roughness: .77 }));
        surface.rotation.x = -Math.PI / 2;
        surface.position.y = .131;
        surface.receiveShadow = true;
        tile.add(surface);
      }
      if (trapTiles.includes(index)) traps.set(index, addTrap(tile));
      if (swapTiles.includes(index)) addSwap(tile);
      if (duelTiles.includes(index)) addDuel(tile);
      scene.add(tile);
    });
    const forkMarkers = boardTiles.flatMap(([x, z], from) => {
      const exits = boardExits(from);
      if (exits.length < 2) return [];
      return exits.map((exit) => {
        const [nextX, nextZ] = boardTiles[exit];
        const dx = nextX - x;
        const dz = nextZ - z;
        const marker = box(Math.max(.45, Math.hypot(dx, dz) - .5), .043, .24, .02, roadColor(exit));
        marker.position.set(x + dx / 2, (tileGround[from] + tileGround[exit]) / 2 + .22, z + dz / 2);
        marker.rotation.y = -Math.atan2(dz, dx);
        marker.material.emissive.setHex(roadColor(exit));
        marker.material.emissiveIntensity = .19;
        marker.visible = false;
        scene.add(marker);
        return { from, exit, marker };
      });
    });
    const coinPiles = boardCoinPiles.map(({ tile, coins }) => ({ tile, model: makeCoinPile(tile, coins) }));
    scene.add(...coinPiles.map(({ model }) => model));
    const chests = chestTiles.map(makeChest);
    scene.add(...chests.map(({ chest }) => chest));
    const shops = shopTiles.map(makeShop);
    scene.add(...shops);
    for (const model of [...trees.map(({ tree }) => tree), ...shops]) {
      model.traverse((part) => {
        if (part instanceof THREE.Mesh) {
          part.castShadow = true;
          part.receiveShadow = true;
        }
      });
    }
    const crowns = trees.map(({ tree, crown }) => ({
      group: crown,
      phase: tree.position.x * .37 + tree.position.z * .22,
    }));
    const dice = [0, 1].map((index) => {
      const die = makeDie();
      die.scale.setScalar(0.77);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.59, 40),
        new THREE.MeshBasicMaterial({ color: 0x101630, transparent: true, opacity: 0.25, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      scene.add(die, shadow);
      return { die, shadow, shown: index ? 3 : 5, orientation: restOrientation(index ? 3 : 5) };
    });
    const disposeBoardProps = loadBoardProps(dice.map(({ die }) => die), coinPiles.map(({ model }) => model),
      () => { renderer.shadowMap.needsUpdate = true; });

    const tokens = new Map<string, THREE.Group>();
    let boardDisposed = false;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    if (snapshot.current.onTrophyImage) snapshot.current.onTrophyImage(renderTrophy(renderer));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    element.appendChild(renderer.domElement);
    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      const aspect = width / height;
      const vertical = Math.max(5.8, 10.7 / aspect);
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
    const pawnTarget = new THREE.Vector3();
    let lastCoinPiles: readonly BoardCoinPile[] | undefined;
    let lastSnares: BoardProps["snares"];
    const snareMarkers = new Map<number, THREE.Group>();
    renderer.setAnimationLoop((time) => {
      const { players, roll, activePlayerId, forkExits, holdingDice, tileCoins = boardCoinPiles,
        unopenedChests = chestTiles, snares } = snapshot.current;
      const now = Date.now();
      for (const { tile, lid } of chests) {
        const angle = unopenedChests.includes(tile) ? 0 : -1.4;
        lid.rotation.x = reduceMotion ? angle : THREE.MathUtils.lerp(lid.rotation.x, angle, .15);
      }
      if (!reduceMotion) {
        const seconds = time / 1000;
        scenery.animate(seconds);
        atmosphere.animate(seconds);
        water.uniforms.time.value = seconds;
        for (const { group, phase } of crowns) {
          group.rotation.z = Math.sin(seconds * 1.32 + phase) * .036 + Math.sin(seconds * 2.07 + phase) * .013;
          group.rotation.x = Math.cos(seconds * 1.1 + phase) * .027;
        }
        stems.forEach((stem, index) => {
          stem.rotation.z = Math.sin(seconds * 1.65 + index * .5) * .14;
          stem.rotation.x = Math.cos(seconds * 1.2 + index * .7) * .09;
        });
      }
      if (lastCoinPiles !== tileCoins) {
        const available = new Set(tileCoins.map(({ tile }) => tile));
        for (const { tile, model } of coinPiles) model.visible = available.has(tile);
        lastCoinPiles = tileCoins;
      }
      if (lastSnares !== snares) {
        for (const marker of snareMarkers.values()) marker.visible = false;
        for (const { tile } of snares ?? []) {
          let marker = snareMarkers.get(tile);
          if (!marker) {
            const [x, z] = boardTiles[tile];
            marker = makeItemModel("snare-kit");
            marker.scale.setScalar(.66);
            marker.position.set(x - .4, tileGround[tile] + .29, z - .19);
            snareMarkers.set(tile, marker);
            scene.add(marker);
          }
          marker.visible = true;
        }
        lastSnares = snares;
      }
      const path = roll?.path;
      const hops = Math.max(0, (path?.length ?? 1) - 1);
      const flightMs = roll?.showDice === false ? 0 : dieFlightMs;
      const elapsed = roll ? now - (roll.endsAt - rollDuration(hops, flightMs)) : dieFlightMs;
      const isChoosingRoad = !!forkExits?.length && (!roll || now >= roll.endsAt);
      const activePosition = isChoosingRoad ? players.find(({ id }) => id === activePlayerId)?.position : undefined;
      for (const { marker, from, exit } of forkMarkers) {
        marker.visible = activePosition === from && !!forkExits?.includes(exit) ||
          roll?.showDice === false && roll.from === from && roll.path[1] === exit && elapsed < 620;
      }
      const traveled = reduceMotion ? hops : THREE.MathUtils.clamp((elapsed - flightMs) / boardStepMs, 0, hops);

      const floor = Math.floor(traveled);
      const fromTile = roll && now < roll.endsAt ? path?.[floor] : undefined;
      const nextTile = fromTile === undefined ? undefined : path?.[floor + 1] ?? fromTile;
      const occupants = new Map<number, string[]>();
      for (const player of players) {
        const onPath = roll?.playerId === player.id && fromTile !== undefined;
        const places = onPath && nextTile !== fromTile && nextTile !== undefined ? [fromTile, nextTile]
          : [onPath ? fromTile : player.position];
        for (const place of places) {
          if (!occupants.has(place)) occupants.set(place, []);
          occupants.get(place)?.push(player.id);
        }
      }
      const slot = (tile: number, id: string) => {
        const group = occupants.get(tile) ?? [];
        return pawnSlot(group.indexOf(id), group.length);
      };
      for (const [tile, trap] of traps) {
        const armed = !occupants.has(tile);
        if (!armed && trap.armed) {
          trap.triggeredAt = time;
          snapshot.current.onSpike?.();
        }
        trap.armed = armed;
        const height = armed ? 0 : -.38;
        trap.spikes.position.y = reduceMotion ? height : THREE.MathUtils.lerp(trap.spikes.position.y, height, armed ? .13 : .42);
        const progress = (time - trap.triggeredAt) / 480;
        trap.pulse.visible = !reduceMotion && progress >= 0 && progress < 1;
        if (trap.pulse.visible) {
          trap.pulse.scale.setScalar(.85 + progress * .75);
          trap.pulse.material.opacity = (1 - progress) * .62;
        }
      }
      players.forEach((player) => {
        let token = tokens.get(player.id);
        if (!token) {
          const anchor = new THREE.Group();
          const fallback = makeToken(player.color);
          anchor.add(fallback);
          scene.add(anchor);
          tokens.set(player.id, anchor);
          token = anchor;
          void createPawnModel(player.pawn ?? defaultPlayerPawn, player.color, 0.66).then((instance) => {
            if (boardDisposed) {
              disposePawnModel(instance);
              return;
            }
            anchor.remove(fallback);
            anchor.add(instance.model);
            const materials = new Set<THREE.Material>();
            fallback.traverse((part) => {
              if (!(part instanceof THREE.Mesh)) return;
              part.geometry.dispose();
              if (part.material instanceof THREE.Material) materials.add(part.material);
            });
            materials.forEach((material) => material.dispose());
          }).catch(() => { /* Keep the procedural pawn if its model cannot load. */ });
        }
        const moving = roll?.playerId === player.id && fromTile !== undefined;
        const step = moving ? traveled - floor : 0;
        const tile = moving ? fromTile : player.position;
        const destination = moving ? nextTile ?? tile : tile;
        const [x, z] = boardTiles[tile];
        const [nextX, nextZ] = boardTiles[destination];
        const near = slot(tile, player.id);
        const far = slot(destination, player.id);
        pawnTarget.set(THREE.MathUtils.lerp(x + near.x, nextX + far.x, step),
          THREE.MathUtils.lerp(tileGround[tile] + (traps.has(tile) ? .104 : 0),
            tileGround[destination] + (traps.has(destination) ? .104 : 0), step) + .252 + Math.sin(step * Math.PI) * .38,
          THREE.MathUtils.lerp(z + near.z, nextZ + far.z, step));
        if (moving || reduceMotion || token.position.y === 0) token.position.copy(pawnTarget);
        else token.position.lerp(pawnTarget, 0.21);
        token.scale.setScalar(THREE.MathUtils.lerp(near.scale, far.scale, step));
      });
      const following = roll ? now < roll.endsAt ? roll.playerId : activePlayerId : undefined;
      const tracked = following ? tokens.get(following) : undefined;
      target.set((tracked?.position.x ?? 0) * .73, (tracked?.position.y ?? .25) * .57, (tracked?.position.z ?? 0) * .73);
      if (isChoosingRoad && forkExits) {
        const next = forkExits.map((tile) => boardTiles[tile]);
        target.x = (target.x + next.reduce((total, [x]) => total + x, 0) / next.length * .76) / 2;
        target.z = (target.z + next.reduce((total, [, z]) => total + z, 0) / next.length * .76) / 2;
      }
      focus.lerp(target, reduceMotion ? 1 : 0.12);
      const overview = Math.min(camera.right / (terrainWidth * .46 + terrainDepth * .207 + 1),
        camera.top / (terrainWidth * .122 + terrainDepth * .27 + 1.4));
      const zoom = THREE.MathUtils.lerp(camera.zoom, isChoosingRoad ? .79 : tracked ? 1.06 : overview, reduceMotion ? 1 : 0.06);
      if (Math.abs(zoom - camera.zoom) > 0.0002) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(focus).add(cameraOffset);
      camera.lookAt(focus);
      if (!reduceMotion) {
        const drift = time * .00012;
        stars.offset.set(.065 + .0025 * focus.x + .006 * Math.sin(drift), .065 - .0024 * focus.z + .004 * Math.cos(drift));
      }
      const [originX, originZ] = roll ? boardTiles[roll.from] : [-7.5 * boardScale, .25 * boardDepthScale];
      dice.forEach((item, index) => {
        const { die, shadow } = item;
        const face = roll?.faces[index];
        if (face && item.shown !== face) {
          item.shown = face;
          item.orientation = restOrientation(face);
        }
        const flight = reduceMotion || !roll ? 1 : THREE.MathUtils.clamp(elapsed / dieFlightMs, 0, 1);
        die.visible = shadow.visible = !roll || (roll.showDice !== false && (holdingDice || elapsed < dieFlightMs + 470));
        const travel = 1 - (1 - flight) ** (index ? 2.0 : 2.4);
        const lift = flight < 1 ? bounceHeight(Math.max(0, elapsed)) * (index ? 0.77 : 1) : 0;
        die.quaternion.copy(item.orientation);
        if (flight < 1) die.rotateOnWorldAxis(tiltAxis, -((1 - flight) ** 1.65) * Math.PI * (index ? 4 : 6));
        localUp.set(0, 1, 0).applyQuaternion(reverseRotation.copy(die.quaternion).invert());
        const support = 0.77 * (0.21 + 0.515 * (Math.abs(localUp.x) + Math.abs(localUp.y) + Math.abs(localUp.z)));
        const offset = index ? 0.72 : -0.72;
        const dieX = originX + THREE.MathUtils.lerp(2.2 + offset, offset, travel);
        const dieZ = originZ + THREE.MathUtils.lerp(index ? -.9 : -.45, index ? -1.05 : -.77, travel);
        const tabletop = Math.max(.055, groundHeight(dieX, dieZ)) + .075;
        die.position.set(dieX, tabletop + support + lift, dieZ);
        shadow.position.set(dieX + .10, tabletop + .01, dieZ + .10);
        shadow.scale.setScalar(1 + lift * 0.23);
        shadow.material.opacity = 0.34 / (1 + lift * 2);
      });
      renderer.render(scene, camera);
    });
    setReady(true);

    return () => {
      boardDisposed = true;
      resize.disconnect();
      renderer.setAnimationLoop(null);
      disposeBoardProps();
      scenery.dispose();
      atmosphere.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (object.material instanceof THREE.Material) object.material.dispose();
          if (object instanceof THREE.InstancedMesh) object.dispose();
        }
      });
      grain.dispose();
      stars.dispose();
      checkers.dispose();
      disposeScenery();
      sun.shadow.dispose();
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
              <i key={index} style={{ left: `${50 + x / terrainWidth * 92}%`, top: `${50 + z / terrainDepth * 92}%`,
                backgroundColor: `#${tileColor(index).toString(16).padStart(6, "0")}`,
                backgroundImage: index === 0 ? "repeating-conic-gradient(#302f2b 0% 25%, #f3dfb4 0% 50%)" : undefined,
                backgroundSize: index === 0 ? "25% 25%" : undefined }} />
            ))}
            {(props.tileCoins ?? boardCoinPiles).map(({ tile, coins }) => {
              const [x, z] = boardTiles[tile];
              return <b className="fallback-coin" key={tile} style={{ left: `${50 + x / terrainWidth * 92}%`, top: `${50 + z / terrainDepth * 92}%` }}>{coins}</b>;
            })}
          </div>
          <span className="fallback-die">{props.roll?.faces[0] ?? "⚄"}</span>
          <span className="fallback-die fallback-die-second">{props.roll?.faces[1] ?? "⚂"}</span>
        </div>
      )}
      <div className="board-canvas" ref={root} aria-hidden="true" />
    </div>
  );
}
