import * as THREE from "three";
import { boardDepthScale, boardExits, boardScale, boardTiles } from "@/lib/board";

export const terrainWidth = 27.4 * boardScale;
export const terrainDepth = 15.45 * boardDepthScale;
const waterLevel = -.09;
const riverCurve = new THREE.CatmullRomCurve3([
  [-4.47, -4.23], [-3.23, -3.38], [-3.38, -2.14], [-2.42, -1.08],
  [-.87, -.61], [.22, .36], [.42, 1.19], [.24, 2.17], [1.11, 2.99], [2.42, 3.41],
].map(([x, z]) => new THREE.Vector3(x * boardScale, 0, z * boardDepthScale)));
const riverSamples = riverCurve.getSpacedPoints(118).map(({ x, z }, index, samples) => {
  const position = index / (samples.length - 1);
  const width = .63 + .12 * Math.sin(position * Math.PI * 2) + .40 * smooth(.87, .98, position);
  return { x, z, width: width * (.55 + .45 * smooth(0, .10, position)) };
});
const routes = boardTiles.flatMap(([x, z], tile) => boardExits(tile).map((exit) => {
  const [toX, toZ] = boardTiles[exit];
  const dx = toX - x;
  const dz = toZ - z;
  return { x, z, dx, dz, lengthSquared: dx * dx + dz * dz };
}));

function smooth(low: number, high: number, value: number) {
  const t = THREE.MathUtils.clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

export function routeDistance(x: number, z: number) {
  let nearest = Infinity;
  for (const route of routes) {
    const rx = x - route.x;
    const rz = z - route.z;
    const along = THREE.MathUtils.clamp((rx * route.dx + rz * route.dz) / route.lengthSquared, 0, 1);
    nearest = Math.min(nearest, (rx - along * route.dx) ** 2 + (rz - along * route.dz) ** 2);
  }
  return Math.sqrt(nearest);
}

function bankDistance(mapX: number, mapZ: number) {
  if (mapX < -7.05 || mapX > 4.5 || mapZ < -8.5 || mapZ > 7.65) return 3;
  let normalizedSquared = Infinity;
  for (const { x, z, width } of riverSamples) {
    normalizedSquared = Math.min(normalizedSquared, ((mapX - x) ** 2 + (mapZ - z) ** 2) / (width * width));
  }
  return Math.sqrt(normalizedSquared) + Math.sin(mapX * 4.4 + mapZ * 2) * .065
    + Math.sin(mapZ * 4.3 - mapX * 2) * .045;
}

const hills = [
  [-7.7, 2.33, 1.91, 1.5, .86],
  [-5.46, -.74, 1.6, 2.2, .78],
  [-5.11, -3.66, 1.35, 1.35, .98],
  [-3.85, -3.92, 1.84, .79, .51],
  [-.7, -2.4, 1.42, 1.07, .62],
  [-2.02, .35, 1.6, .94, .47],
  [6.34, -2.42, 1.5, 1.03, 1.23],
  [7.52, -3.25, 1.63, 1.1, .67],
  [9.14, -.57, 1.28, 1.44, .71],
  [4.89, 3.82, 2.19, 1.04, .47],
  [-.83, -4.71, 1.36, .84, .48],
  [-5.05, -1.9, 2, 1.25, .64],
  [9.35, 2.08, 1.4, 1.13, .68],
  [10.55, -6.05, 1.1, .9, .52],
  [-.65, 3.76, 1.46, .86, .44],
] as const;

export function groundHeight(mapX: number, mapZ: number, road = routeDistance(mapX, mapZ)) {
  const x = mapX / boardScale;
  const z = mapZ / boardDepthScale;
  const edge = Math.min(terrainWidth * .5 - Math.abs(mapX), terrainDepth * .5 - Math.abs(mapZ));
  const bumps = .073 * Math.sin(x * 1.18 + z * .91) + .045 * Math.sin(z * 2.67 - x * 1.51)
    + .023 * Math.sin(x * 5.74) * Math.sin(z * 4.1);
  let relief = .17 + bumps;
  for (const [centerX, centerZ, width, depth, height] of hills) {
    const distance = ((x - centerX) / width) ** 2 + ((z - centerZ) / depth) ** 2;
    relief += height * Math.exp(-1.68 * distance);
  }
  const peakX = (x + 10.94) / 2.35;
  const peakZ = (z + 5.71) / 1.59;
  const bearing = Math.atan2(peakZ, peakX);
  const mountainRadius = Math.hypot(peakX, peakZ) * (1 + .17 * Math.sin(4 * bearing) + .1 * Math.cos(7 * bearing));
  relief += 2.86 * Math.max(0, 1 - mountainRadius) ** 1.13;
  const shoulder = Math.hypot((x + 12.01) / 1.3, (z + 5.42) / 1.0);
  relief += 1.15 * Math.max(0, 1 - shoulder);
  const ridge = Math.exp(-((x - 6.55) ** 2 + (z + 2.69) ** 2) / 4.4);
  relief += ridge * (Math.sin(x * 17.1 + z * 6.8) + Math.sin(z * 11.4 - x * 7.3)) * .046;
  const dryHeight = THREE.MathUtils.lerp(-.09, relief * (.46 + .54 * smooth(.33, 1.4, road)), smooth(0, .88, edge));
  const bank = bankDistance(mapX, mapZ);
  const riverbed = waterLevel - .23 + .225 * smooth(.42, 1.04, bank);
  return THREE.MathUtils.lerp(riverbed, dryHeight, smooth(.94, 1.6, bank));
}

function terrainTexture(name: string, textures: THREE.Texture[], color = true) {
  const texture = new THREE.TextureLoader().load(`/board/${name}.webp`);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  textures.push(texture);
  return texture;
}

function addGround(group: THREE.Group, textures: THREE.Texture[]) {
  const geometry = new THREE.PlaneGeometry(terrainWidth, terrainDepth, 166, 96);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const blend = new Float32Array(positions.count * 4);
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const z = positions.getZ(index);
    const road = routeDistance(x, z);
    const height = groundHeight(x, z, road);
    const bank = bankDistance(x, z);
    positions.setY(index, height);
    uv.setXY(index, x * .56 + .14, z * .56 - .06);
    const mottling = Math.sin(.85 * x + .72 * z) * .52 + Math.sin(1.86 * z - .27 * x) * .26
      + Math.sin(3.1 * x + 2.32 * z) * .15;
    blend[index * 4] = smooth(.08, .64, mottling) * .21;
    blend[index * 4 + 1] = 1 - smooth(.57, .94 + .045 * Math.sin(6 * x - 3 * z), road);
    blend[index * 4 + 2] = smooth(.49, 1.06, height) * (.68 + .3 * mottling);
    blend[index * 4 + 3] = smooth(.78, 1.07, bank) * (1 - smooth(1.08, 1.26, bank));
  }
  geometry.setAttribute("terrainBlend", new THREE.BufferAttribute(blend, 4));
  geometry.computeVertexNormals();

  const grass = terrainTexture("grass", textures);
  const dry = terrainTexture("grass-dry", textures);
  const trail = terrainTexture("trail", textures);
  const rock = terrainTexture("rock", textures);
  const paint = new THREE.MeshStandardMaterial({
    map: grass, normalMap: terrainTexture("grass-normal", textures, false),
    normalScale: new THREE.Vector2(.55, .55), roughness: .94,
  });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.dryGround = { value: dry };
    shader.uniforms.dirtTrail = { value: trail };
    shader.uniforms.highRock = { value: rock };
    shader.vertexShader = `attribute vec4 terrainBlend;
      varying vec4 vTerrainBlend;
      varying float vGroundHeight;
      ${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvTerrainBlend = terrainBlend;\nvGroundHeight = position.y;")}`;
    shader.fragmentShader = `uniform sampler2D dryGround;
      uniform sampler2D dirtTrail;
      uniform sampler2D highRock;
      varying vec4 vTerrainBlend;
      varying float vGroundHeight;
      ${shader.fragmentShader.replace("#include <map_fragment>", `
        vec3 terrain = texture2D(map, vMapUv).rgb * vec3(.73, 1.19, .75);
        terrain *= mix(vec3(.88, .96, .90), vec3(1.07, 1.08, 1.), vTerrainBlend.x * 3.);
        vec3 dry = texture2D(dryGround, vMapUv * .88 + .5).rgb * vec3(.85, 1.15, .79);
        vec3 trail = texture2D(dirtTrail, vMapUv * .77 + .13).rgb * vec3(1.37, 1.27, 1.08);
        vec3 rock = texture2D(highRock, vMapUv * .68).rgb;
        terrain = mix(terrain, dry, vTerrainBlend.x);
        terrain = mix(terrain, rock, vTerrainBlend.z);
        terrain = mix(terrain, trail, vTerrainBlend.y * .86);
        terrain = mix(terrain, trail * vec3(1.42, 1.30, 1.15), vTerrainBlend.w * .73);
        float snowLine = 1.64 + .2 * sin(vMapUv.x * 17. + vMapUv.y * 5.)
          + .12 * sin(vMapUv.y * 32. - vMapUv.x * 12.);
        float snow = smoothstep(snowLine, snowLine + .16, vGroundHeight);
        terrain = mix(terrain, vec3(.85, .91, .96) + rock * .12, snow);
        diffuseColor.rgb *= terrain;
      `)}`;
  };
  const terrain = new THREE.Mesh(geometry, paint);
  terrain.receiveShadow = true;
  group.add(terrain);
  return rock;
}

function addRiver(group: THREE.Group) {
  const geometry = new THREE.PlaneGeometry(11.55, 16.15, 144, 174);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(-1.275, waterLevel, -.425);
  const positions = geometry.getAttribute("position");
  const shore = new Float32Array(positions.count);
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const z = positions.getZ(index);
    shore[index] = bankDistance(x, z);
  }
  geometry.setAttribute("bank", new THREE.BufferAttribute(shore, 1));
  const paint = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float bank;
      varying float vBank;
      varying vec3 worldPosition;
      void main() {
        vBank = bank;
        worldPosition = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPosition, 1.);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying float vBank;
      varying vec3 worldPosition;

      vec2 wave(vec2 p, vec2 direction, float frequency, float speed, float steepness) {
        return direction * cos(dot(p, direction) * frequency + time * speed) * steepness;
      }

      void main() {
        if (vBank >= 1.04) discard;
        vec2 p = worldPosition.xz;
        float depth = 1. - smoothstep(.46, 1.04, vBank);
        float sway = sin(p.x * 1.4 + p.y * 1.1 + time * .42);
        vec2 wavePoint = p + vec2(.36 * sway, .24 * sin(p.x * 1.8 - p.y * 1.13 - time * .38));
        vec2 slope = wave(wavePoint, vec2(.34, .94), 4.65, 1.12, .043)
          + wave(wavePoint, vec2(-.74, .67), 7.45, -1.28, .043)
          + wave(wavePoint, vec2(.89, .46), 13.7, 1.56, .021)
          + wave(wavePoint, vec2(-.53, .85), 24.1, 2.35, .015);
        slope *= mix(.35, 1., depth);
        vec3 normal = normalize(vec3(slope.x, 1., slope.y));
        vec3 viewer = normalize(cameraPosition - worldPosition);
        vec3 skyRay = reflect(-viewer, normal);
        float fresnel = .028 + .972 * pow(1. - max(dot(viewer, normal), 0.), 5.);
        vec3 sky = mix(vec3(.22, .36, .45), vec3(.036, .09, .15), max(skyRay.y, 0.));
        vec3 moon = normalize(vec3(-.35, .73, -.59));
        float reflectedMoon = pow(max(dot(skyRay, moon), 0.), 82.);
        float skyGlow = pow(max(dot(skyRay, moon), 0.), 12.);
        vec3 deep = vec3(.020, .097, .118);
        vec3 shallow = vec3(.115, .210, .153);
        vec3 water = mix(shallow, deep, depth);
        float caustics = pow(.5 + .5 * sin(14. * wavePoint.x + 11. * wavePoint.y + time * .75)
          * sin(10. * wavePoint.x - 19. * wavePoint.y - time * .88), 3.);
        water += (1. - depth) * caustics * vec3(.025, .036, .023);
        vec3 colour = mix(water, sky, fresnel) + vec3(.68, .82, .89) * (reflectedMoon * .085 + skyGlow * .045);
        float lip = smoothstep(.985, 1.01, vBank) * (1. - smoothstep(1.015, 1.04, vBank));
        colour += vec3(.062, .10, .092) * lip * (.5 + sway * .17);
        gl_FragColor = vec4(colour, (.43 + .55 * depth) * (1. - smoothstep(1.013, 1.04, vBank)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  group.add(new THREE.Mesh(geometry, paint));
  return paint;
}

function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function addGrasses(group: THREE.Group) {
  const next = random(84952);
  const vertices: number[] = [];
  for (let blade = 0; blade < 6; blade++) {
    const angle = blade * 2.4;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    const height = .46 + .26 * next();
    vertices.push(x * .08 + z * .055, 0, z * .08 - x * .055,
      x * .08 - z * .055, 0, z * .08 + x * .055, x * .32, height, z * .32);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const grass = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, roughness: .9,
  }), 7900);
  const patch = new THREE.Object3D();
  const color = new THREE.Color();
  let count = 0;
  for (let attempt = 0; attempt < 7900; attempt++) {
    const x = (next() - .5) * (terrainWidth - .5);
    const z = (next() - .5) * (terrainDepth - .5);
    const road = routeDistance(x, z);
    const bank = bankDistance(x, z);
    const height = groundHeight(x, z, road);
    const strand = next();
    const greenCorner = x < -9 && z > 5;
    if (road < .70 || bank < 1.015 || height > .81 || strand > (greenCorner ? .94 : .78) + .14 * Math.sin(x + z)) continue;
    const scale = (.11 + .34 * next()) * (bank < 1.30 ? 1.5 : 1);
    const golden = x > 4.4 && z > 3.6 && Math.sin(x * .8) * Math.cos(z * 1.1) > .35;
    patch.position.set(x, height - .022, z);
    patch.rotation.y = next() * Math.PI * 2;
    patch.scale.set(scale, scale * (golden ? 1.4 : 1), scale);
    patch.updateMatrix();
    grass.setMatrixAt(count, patch.matrix);
    color.setHSL(golden ? .115 + next() * .026 : .225 + next() * .108, .42 + next() * .18, .25 + next() * .15);
    grass.setColorAt(count++, color);
  }
  grass.count = count;
  grass.receiveShadow = true;
  group.add(grass);
}

function addRocks(group: THREE.Group, textures: THREE.Texture[], rock: THREE.Texture) {
  const next = random(3192);
  const paint = new THREE.MeshStandardMaterial({
    map: rock, normalMap: terrainTexture("rock-normal", textures, false), normalScale: new THREE.Vector2(.71, .71),
    roughness: .89,
  });
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const positions = geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const uneven = 1 + .2 * Math.sin(x * 11 + y * 23 + z * 14) + .11 * Math.sin(x * 21 - z * 9);
    positions.setXYZ(index, x * uneven, y * uneven, z * uneven);
  }
  geometry.computeVertexNormals();
  const stones = new THREE.InstancedMesh(geometry, paint, 440);
  const stone = new THREE.Object3D();
  const tint = new THREE.Color();
  let count = 0;
  function addStone(x: number, z: number, width: number, height: number, depth: number) {
    stone.position.set(x, groundHeight(x, z) + height * .13, z);
    stone.rotation.set((next() - .5) * .45, next() * Math.PI * 2, (next() - .5) * .57);
    stone.scale.set(width, height, depth);
    stone.updateMatrix();
    stones.setMatrixAt(count, stone.matrix);
    tint.setHSL(.09 + next() * .14, .10, .64 + next() * .24);
    stones.setColorAt(count++, tint);
  }
  for (let attempt = 0; attempt < 420; attempt++) {
    const x = (next() - .5) * (terrainWidth - .7);
    const z = (next() - .5) * (terrainDepth - .7);
    const bank = bankDistance(x, z);
    if (routeDistance(x, z) < .77 || bank < .87 || (bank > 1.25 && next() > .34)) continue;
    const scale = .026 + .185 * next() ** 2;
    addStone(x, z, scale * 1.5, scale * .75, scale);
  }
  for (let attempt = 0; attempt < 65; attempt++) {
    const x = (-12.22 + next() * 4.82) * boardScale;
    const z = (3.86 + next() * 2.83) * boardDepthScale;
    const scale = .08 + .22 * next() ** 2;
    if (routeDistance(x, z) > 1.1) addStone(x, z, scale * 1.25, scale * .75, scale);
  }
  for (const [x, z, width, height, depth] of [
    [5.7, -2.39, .5, .53, .41], [6.2, -2.3, .83, .88, .48], [6.86, -2.57, .67, .63, .44],
    [11.02, -5.23, .68, .43, .47], [11.62, -5.59, .43, .36, .36],
    [-7.18, 1.94, .51, .49, .45], [-7.56, 2.48, .33, .34, .28],
    [-5.05, 1.08, .23, .31, .32], [9.12, -.93, .65, .49, .54],
    [1.58, -.87, .36, .42, .32], [-2.1, -.96, .33, .3, .28],
  ]) {
    const worldX = x * boardScale;
    const worldZ = z * boardDepthScale;
    if (routeDistance(worldX, worldZ) >= 1.05 + Math.max(width, depth)) addStone(worldX, worldZ, width, height, depth);
  }
  stones.count = count;
  stones.castShadow = true;
  stones.receiveShadow = true;
  group.add(stones);
}

function addWildflowers(group: THREE.Group) {
  const patches = [
    [-10.9, 4.84, 0xffd470], [-9.75, 5.98, 0xe4aaf1], [-8.52, 6.3, 0xffe8ae],
    [-8.76, 3.18, 0xf0b0cb], [-5.8, 4.44, 0xf7d879], [-3.6, 3.53, 0xc3a9f8],
    [-1.11, 3.46, 0xffdf8d], [-2.35, -1.96, 0xc3a9f8], [2.91, -.8, 0xffd989],
    [6.19, 3.85, 0xffe9b7], [9.8, 2.7, 0xe8a0cf], [8.6, -4.21, 0xc3a9f8],
  ];
  const next = random(6156);
  const blooms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: .84 }), patches.length * 12);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .024, 1, 5),
    new THREE.MeshStandardMaterial({ color: 0x476633, roughness: .91 }), blooms.count);
  const flower = new THREE.Object3D();
  const color = new THREE.Color();
  let count = 0;
  for (const [centerX, centerZ, tint] of patches) {
    for (let offset = 0; offset < 12; offset++) {
      const x = centerX * boardScale + (next() - .5) * 1.55;
      const z = centerZ * boardDepthScale + (next() - .5) * 1.08;
      const road = routeDistance(x, z);
      if (road < .92 || bankDistance(x, z) < 1.17) continue;
      const ground = groundHeight(x, z, road);
      const height = .15 + .20 * next();
      flower.position.set(x, ground + height * .46, z);
      flower.scale.set(1, height, 1);
      flower.updateMatrix();
      stems.setMatrixAt(count, flower.matrix);
      flower.position.y = ground + height;
      const size = .06 + .04 * next();
      flower.scale.set(size, size * .52, size);
      flower.rotation.y = next() * Math.PI;
      flower.updateMatrix();
      blooms.setMatrixAt(count, flower.matrix);
      blooms.setColorAt(count++, color.setHex(tint).multiplyScalar(.8 + next() * .2));
    }
  }
  blooms.count = stems.count = count;
  group.add(stems, blooms);
}

export function addSceneryFloor(scene: THREE.Scene) {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const rock = addGround(group, textures);
  addGrasses(group);
  addRocks(group, textures, rock);
  addWildflowers(group);
  const water = addRiver(group);
  scene.add(group);
  return { water, dispose: () => textures.forEach((texture) => texture.dispose()) };
}
