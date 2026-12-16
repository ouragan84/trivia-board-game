import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ItemKind } from "./board-items";

export type ItemModelKind = ItemKind | "trophy";

function paint(color: number, metalness = 0, roughness = .57) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function part(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function block(width: number, height: number, depth: number, radius: number) {
  return new RoundedBoxGeometry(width, height, depth, 3, radius);
}

function tube(points: number[][], radius: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
    14, radius, 8, false);
}

function trophy(group: THREE.Group) {
  const gold = paint(0xf4b534, .55, .27);
  const profile = [
    [0, 0], [.17, 0], [.19, .018], [.19, .063], [.16, .077], [.115, .086], [.075, .126],
    [.068, .175], [.10, .198], [.13, .216], [.168, .252], [.199, .301], [.226, .376],
    [.235, .424], [.232, .441], [.214, .441], [.207, .405], [.184, .338], [.138, .28], [.087, .249], [0, .24],
  ];
  part(group, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 48), gold);
  for (const direction of [-1, 1]) {
    const curve = [[.207, .398, 0], [.29, .394, 0], [.313, .333, 0], [.265, .269, 0], [.158, .245, 0]];
    part(group, tube(curve.map(([x, y, z]) => [direction * x, y, z]), .024), gold);
  }
}

function boots(group: THREE.Group) {
  const leather = paint(0x854223);
  const cuff = paint(0x4c322b);
  const sole = paint(0x332b27);
  const lace = paint(0xf4c381);
  for (const [x, z, angle] of [[-.127, -.05, -.13], [.128, .035, .21]]) {
    const boot = new THREE.Group();
    boot.position.set(x, 0, z);
    boot.rotation.y = angle;
    group.add(boot);
    part(boot, block(.205, .061, .355, .028), sole, 0, .03, .027);
    part(boot, block(.20, .125, .215, .052), leather, 0, .112, .089);
    part(boot, block(.197, .245, .178, .042), leather, 0, .169, -.045);
    part(boot, block(.203, .040, .181, .015), cuff, 0, .280, -.045);
    for (let index = 0; index < 3; index++) {
      const tie = part(boot, new THREE.CapsuleGeometry(.008, .095, 4, 8), lace, 0, .16 + index * .034, .048);
      tie.rotation.z = Math.PI * (.44 + (index % 2) * .12);
    }
  }
}

function die(group: THREE.Group) {
  part(group, block(.38, .38, .38, .045), paint(0xf5e5c1), 0, .22);
  const pip = new THREE.CircleGeometry(.024, 14);
  const ink = paint(0x392c25);
  for (const [x, y] of [[-.10, .12], [0, .22], [.10, .32]]) part(group, pip, ink, x, y, .192);
  for (const x of [-.10, .10]) {
    for (const z of [-.10, .10]) part(group, pip, ink, x, .412, z).rotation.x = -Math.PI / 2;
  }
  for (const z of [-.10, .10]) part(group, pip, ink, .192, .22 + z, z).rotation.y = Math.PI / 2;
}

function shield(group: THREE.Group, mirror = false) {
  const shape = new THREE.Shape();
  shape.moveTo(-.21, .40);
  shape.quadraticCurveTo(0, .49, .21, .40);
  shape.quadraticCurveTo(.23, .12, 0, 0);
  shape.quadraticCurveTo(-.23, .12, -.21, .40);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .033, bevelThickness: .014, bevelSize: .016, bevelSegments: 3 });
  const bronze = mirror ? paint(0xbbd6f4, .6, .23) : paint(0xc88a3a, .38);
  part(group, geometry, bronze, 0, .014, -.024);
  const face = part(group, geometry, mirror ? paint(0x455f92, .56, .26) : paint(0x75412c), 0, .056, -.002);
  face.scale.set(.82, .82, .8);
  const emblem = part(group, new THREE.CylinderGeometry(.066, .066, .023, 24), bronze, 0, .245, .048);
  emblem.rotation.x = Math.PI / 2;
}

function porcupine(group: THREE.Group) {
  const belly = paint(0xb87951);
  const cream = paint(0xeac798);
  const dark = paint(0x241917, .12, .28);
  const spines = [paint(0x503126), paint(0x714530), paint(0xa67147)];
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const rounded = (material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    part(group, sphere, material, x, y, z).scale.set(sx, sy, sz);
  rounded(belly, 0, .16, -.035, .19, .14, .227);
  rounded(spines[0], 0, .207, -.075, .182, .158, .198);
  rounded(cream, 0, .166, .118, .142, .114, .136);
  rounded(cream, 0, .141, .207, .082, .062, .080);
  rounded(dark, 0, .157, .274, .032, .025, .023);
  for (const side of [-1, 1]) {
    rounded(belly, side * .123, .242, .109, .038, .043, .023);
    rounded(cream, side * .126, .244, .128, .022, .028, .010);
    rounded(dark, side * .088, .190, .207, .018, .020, .018);
    rounded(cream, side * .085, .198, .222, .006, .006, .005);
    rounded(belly, side * .098, .041, .12, .050, .033, .061);
    rounded(belly, side * .107, .038, -.128, .050, .032, .055);
  }
  const spike = new THREE.ConeGeometry(.046, .103, 7);
  const up = new THREE.Vector3(0, 1, 0);
  for (let row = 0; row < 4; row++) {
    for (let column = -2; column <= 2; column++) {
      const angle = column * .48 + (row % 2) * .15;
      const z = .026 - row * .065;
      const outward = new THREE.Vector3(Math.sin(angle), Math.cos(angle), -.55).normalize();
      const tip = part(group, spike, spines[(row + column + 3) % spines.length],
        outward.x * .169, .184 + outward.y * (.153 - row * .012), z);
      tip.quaternion.setFromUnitVectors(up, outward);
    }
  }
}

function voucher(group: THREE.Group) {
  const cream = paint(0xf6cc78);
  part(group, block(.56, .30, .057, .038), cream, 0, .23);
  part(group, block(.48, .229, .014, .019), paint(0x734b65), 0, .23, .033);
  const seal = new THREE.Group();
  trophy(seal);
  seal.scale.setScalar(.42);
  seal.position.set(0, .134, .081);
  group.add(seal);
}

function switcheroo(group: THREE.Group) {
  const brass = paint(0xe9b24d, .25);
  for (const [x, color] of [[-.13, 0x8d5b9f], [.13, 0x4e898e]]) {
    part(group, new THREE.CylinderGeometry(.061, .105, .13, 9), paint(color), x, .065);
    part(group, new THREE.SphereGeometry(.064, 10, 7), paint(color), x, .17);
  }
  part(group, tube([[-.24, .24, 0], [-.12, .39, 0], [.12, .39, 0], [.24, .24, 0]], .020), brass);
  const tipDirection = new THREE.Vector3(.12, -.15, 0).normalize();
  const arrowhead = part(group, new THREE.ConeGeometry(.047, .11, 6), brass,
    .24 + tipDirection.x * .035, .24 + tipDirection.y * .035);
  arrowhead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipDirection);
}

function snare(group: THREE.Group) {
  part(group, block(.44, .093, .34, .020), paint(0x7f5337), 0, .055);
  const steel = paint(0x687681, .42, .36);
  const arch = [[-.17, .10, -.12], [-.15, .29, -.09], [0, .36, -.04], [.15, .29, -.09], [.17, .10, -.12]];
  part(group, tube(arch, .025), steel);
  part(group, block(.17, .027, .19, .007), paint(0xd5a43c), 0, .113, .045);
  part(group, block(.28, .022, .025, .006), steel, 0, .115, -.106);
}

const buildModel: Record<ItemModelKind, (group: THREE.Group) => void> = {
  trophy, "lucky-boots": boots, "spare-die": die, "coin-shield": shield, porcupocket: porcupine,
  "trophy-voucher": voucher, "mirror-shield": (group) => shield(group, true), switcheroo, "snare-kit": snare,
  "swap-ticket": (group) => {
    switcheroo(group);
    part(group, block(.49, .045, .29, .024), paint(0x8e4135), 0, .019);
    part(group, block(.44, .014, .245, .018), paint(0xf1b061), 0, .045);
  },
  "big-purse": (group) => {
    const leather = paint(0x8d4935);
    const clasp = paint(0xf4c66e, .45);
    const bag = part(group, new THREE.SphereGeometry(.285, 14, 10), leather, 0, .23);
    bag.scale.set(1.06, .84, .66);
    part(group, block(.48, .1, .16, .035), clasp, 0, .428);
    part(group, new THREE.SphereGeometry(.065, 9, 6), clasp, -.04, .51);
    part(group, new THREE.SphereGeometry(.065, 9, 6), clasp, .055, .51);
  },
};

export function makeItemModel(kind: ItemModelKind) {
  const model = new THREE.Group();
  buildModel[kind](model);
  return model;
}
