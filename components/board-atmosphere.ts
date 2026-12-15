import * as THREE from "three";
import { boardDepthScale, boardScale } from "@/lib/board";
import { groundHeight } from "./board-terrain";

export function addBoardAtmosphere(scene: THREE.Scene) {
  const mill = new THREE.Group();
  const millX = -5.05 * boardScale;
  const millZ = -1.9 * boardDepthScale;
  mill.position.set(millX, groundHeight(millX, millZ) - .04, millZ);
  mill.rotation.y = .32;
  scene.add(mill);

  const stone = new THREE.MeshStandardMaterial({ color: 0xba9b77, roughness: .94 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x745043, roughness: .86 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x503b2e, roughness: .79 });
  const sail = new THREE.MeshStandardMaterial({ color: 0xe5d5ae, roughness: .86, side: THREE.DoubleSide });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(.42, .61, 1.26, 10), stone);
  tower.position.y = .63;
  tower.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.55, .49, 10), roof);
  cap.position.y = 1.48;
  cap.castShadow = true;
  const door = new THREE.Mesh(new THREE.BoxGeometry(.24, .44, .065), timber);
  door.position.set(0, .23, .56);
  const window = new THREE.Mesh(new THREE.BoxGeometry(.15, .18, .045),
    new THREE.MeshStandardMaterial({ color: 0xf7bb6b, emissive: 0xd88736, emissiveIntensity: .66 }));
  window.position.set(.24, .65, .445);
  mill.add(tower, cap, door, window);

  const rotor = new THREE.Group();
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(.047, .047, .32, 12), timber);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, 1.10, .56);
  mill.add(axle);
  rotor.position.set(0, 1.10, .72);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(.10, 12, 8), timber);
  rotor.add(hub);
  for (let index = 0; index < 4; index++) {
    const arm = new THREE.Group();
    arm.rotation.z = index * Math.PI / 2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.040, .90, .048), timber);
    beam.position.y = .45;
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(.21, .57), sail);
    canvas.position.set(.12, .605, .008);
    arm.add(beam, canvas);
    rotor.add(arm);
  }
  rotor.rotation.z = .28;
  mill.add(rotor);

  const glows = new THREE.BufferGeometry();
  const homes: number[] = [];
  for (const [x, z] of [[-5.15, 3.65], [-7.32, 2.88], [-3.6, .20], [2.8, -1.0], [7.8, .65]]) {
    for (let index = 0; index < 6; index++) {
      const a = index * 2.4 + x;
      const worldX = x * boardScale + Math.sin(a) * (.24 + index * .12);
      const worldZ = z * boardDepthScale + Math.cos(a) * (.28 + index * .09);
      homes.push(worldX, Math.max(-.06, groundHeight(worldX, worldZ)) + .25 + .08 * index, worldZ);
    }
  }
  const positions = new THREE.Float32BufferAttribute(homes, 3);
  glows.setAttribute("position", positions);
  glows.setAttribute("phase", new THREE.Float32BufferAttribute(
    Array.from({ length: positions.count }, (_, index) => (index * 2.399) % (Math.PI * 2)), 1));
  const fireflyPaint = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, pixelRatio: { value: Math.min(devicePixelRatio, 1.6) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time;
      uniform float pixelRatio;
      attribute float phase;
      varying float flash;
      void main() {
        vec3 p = position + vec3(sin(time * .62 + phase) * .37,
          sin(time * .8 + phase * 1.32) * .16, cos(time * .47 + phase) * .28);
        flash = .16 + .61 * pow(.5 + .5 * sin(time * 1.4 + phase * 2.11), 3.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (5. + flash * 4.) * pixelRatio;
      }
    `,
    fragmentShader: `
      varying float flash;
      void main() {
        float radius = length(gl_PointCoord - .5) * 2.;
        float glow = 1. - smoothstep(0., 1., radius);
        gl_FragColor = vec4(1., .84, .34, glow * glow * flash);
      }
    `,
  });
  const fireflies = new THREE.Points(glows, fireflyPaint);
  scene.add(fireflies);

  return {
    animate(seconds: number) {
      rotor.rotation.z = .28 - seconds * .88;
      fireflyPaint.uniforms.time.value = seconds;
    },
    dispose() {
      fireflies.removeFromParent();
      glows.dispose();
      fireflyPaint.dispose();
    },
  };
}
