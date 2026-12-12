import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { STLLoader } from './vendor/STLLoader.js';

const byId = (id) => document.getElementById(id);
const viewport = byId('viewport');
const status = byId('model-status');
const datumRadius = 63.78137;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.025, 35);
camera.position.set(0.2, 0.4, 4.25);

function makeRenderer() {
  try {
    return new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (error) {
    status.textContent = 'WebGL 2 is unavailable in this browser.';
    throw error;
  }
}

const renderer = makeRenderer();
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ReinhardToneMapping;
renderer.toneMappingExposure = 1.25;
viewport.prepend(renderer.domElement);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.minDistance = 1.19;
orbit.maxDistance = 10;
orbit.saveState();
byId('reset-view').addEventListener('click', () => orbit.reset());

new ResizeObserver(() => {
  const { clientWidth, clientHeight } = viewport;
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(clientWidth, clientHeight);
}).observe(viewport);

const light = new THREE.PointLight(0xffefdc, 30, 0, 2);
scene.add(light, new THREE.HemisphereLight(0xc1dcff, 0x6f8b9d, 1.25));

const waterTime = { value: 0 };
const waveStrength = { value: 0 };
const waterMaterial = new THREE.MeshPhongMaterial({
  color: 0x146384,
  specular: 0x82bdd7,
  shininess: 105,
});
waterMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.waterTime = waterTime;
  shader.uniforms.waveStrength = waveStrength;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 waterPosition;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nwaterPosition = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `
      #include <common>
      varying vec3 waterPosition;
      uniform float waterTime;
      uniform float waveStrength;

      vec3 waveSlope(vec3 p, vec3 direction, float frequency, float speed) {
        // Fade waves smaller than a pixel to prevent shimmer at globe scale.
        float warp = sin(dot(p, direction.yzx) * 13.0 - waterTime * 0.28)
                   + 0.65 * sin(dot(p, direction.zxy) * 32.0 + waterTime * 0.46);
        float phase = dot(p, direction) * frequency + waterTime * speed + warp * 1.8;
        float visibility = 1.0 - smoothstep(0.5, 2.7, fwidth(phase));
        return direction * cos(phase) * visibility;
      }
    `)
    .replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 radial = normalize(waterPosition);
      vec3 slope = waveSlope(radial, vec3(0.86, 0.19, 0.47), 95.0, -1.7) * 0.45
                 + waveSlope(radial, vec3(-0.31, 0.89, 0.34), 163.0, 2.1) * 0.28
                 + waveSlope(radial, vec3(0.39, 0.44, -0.81), 241.0, -2.7) * 0.17
                 + waveSlope(radial, vec3(0.65, -0.62, -0.44), 380.0, 3.5) * 0.10;
      slope -= radial * dot(radial, slope);
      vec3 smoothNormal = normal;
      normal = normalize(normal + mat3(viewMatrix) * slope * waveStrength * 0.23);
    `)
    .replace('#include <opaque_fragment>', `
      float facing = clamp(dot(smoothNormal, normalize(vViewPosition)), 0.0, 1.0);
      float fresnel = pow(1.0 - facing, 4.0);
      float sky = 0.35 + 0.65 * smoothstep(-0.55, 0.6, radial.y);
      // A cool reflected sky at grazing angles, with point-light glints on the ripples.
      outgoingLight = mix(outgoingLight, vec3(0.035, 0.21, 0.36) * sky, fresnel * 0.7);
      #include <opaque_fragment>
    `);
};

const water = new THREE.Mesh(new THREE.SphereGeometry(1, 320, 192), waterMaterial);
water.visible = false;
scene.add(water);

const gradientSize = 1024;
const gradientData = new Uint8Array(gradientSize * 4);
const gradientTexture = new THREE.DataTexture(gradientData, gradientSize, 1);
gradientTexture.colorSpace = THREE.SRGBColorSpace;
gradientTexture.magFilter = THREE.LinearFilter;
gradientTexture.minFilter = THREE.LinearFilter;
const elevationRange = { value: new THREE.Vector2() };
const terrainMaterial = new THREE.MeshPhongMaterial({ specular: 0x101010, shininess: 12 });
terrainMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.elevationRamp = { value: gradientTexture };
  shader.uniforms.elevationRange = elevationRange;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float radialHeight;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nradialHeight = length(position);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `
      #include <common>
      varying float radialHeight;
      uniform vec2 elevationRange;
      uniform sampler2D elevationRamp;
    `)
    .replace('#include <color_fragment>', `
      #include <color_fragment>
      float elevation = clamp((radialHeight - elevationRange.x) / elevationRange.y, 0.0, 1.0);
      diffuseColor.rgb *= texture2D(elevationRamp, vec2(elevation, 0.5)).rgb;
    `);
};

const presets = [
  [0, '#142635'], [0.29, '#344f59'], [0.57, '#686d58'],
  [0.65, '#8e9660'], [0.79, '#b9a070'], [0.91, '#ad846d'], [1, '#f1ead8'],
];
const ramp = byId('gradient-ramp');
const handles = byId('gradient-stops');
const colorInput = byId('stop-color');
const locationInput = byId('stop-location');
const removeStop = byId('remove-stop');
const stops = [];
let selected;

function sampleGradient(t, sortedStops) {
  const upper = sortedStops.findIndex((stop) => stop.position > t);
  if (upper === 0) return sortedStops[0].rgb;
  if (upper < 0) return sortedStops.at(-1).rgb;
  const before = sortedStops[upper - 1];
  const after = sortedStops[upper];
  const weight = (t - before.position) / (after.position - before.position);
  return before.rgb.map((channel, index) => Math.round(THREE.MathUtils.lerp(channel, after.rgb[index], weight)));
}

function updateGradient() {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  ramp.style.background = `linear-gradient(90deg in srgb, ${sorted.map(
    (stop) => `${stop.color} ${stop.position * 100}%`
  ).join(', ')})`;
  for (let index = 0; index < gradientSize; index++) {
    const [red, green, blue] = sampleGradient(index / (gradientSize - 1), sorted);
    gradientData.set([red, green, blue, 255], index * 4);
  }
  gradientTexture.needsUpdate = true;
  updateStopControls();
}

function updateStopControls() {
  for (const stop of stops) {
    const percent = (stop.position * 100).toFixed(1);
    stop.button.style.left = `${percent}%`;
    stop.button.style.backgroundColor = stop.color;
    stop.button.setAttribute('aria-label', `Color stop at ${percent}%`);
    stop.button.setAttribute('aria-pressed', String(selected === stop));
  }
  colorInput.value = selected.color;
  locationInput.value = (selected.position * 100).toFixed(1);
  removeStop.disabled = stops.length <= 2;
}

function positionAt(element, clientX) {
  const { left, width } = element.getBoundingClientRect();
  return THREE.MathUtils.clamp((clientX - left) / width, 0, 1);
}

function setStopColor(stop, color) {
  stop.color = color;
  stop.rgb = color.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16));
}

function createStop(position, color) {
  const button = document.createElement('button');
  const stop = { position, button };
  setStopColor(stop, color);
  button.type = 'button';
  button.className = 'gradient-stop';
  button.addEventListener('focus', () => {
    selected = stop;
    updateStopControls();
  });
  let grabOffset = 0;
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    button.focus();
    grabOffset = event.clientX - button.getBoundingClientRect().left - button.offsetWidth / 2;
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (!button.hasPointerCapture(event.pointerId)) return;
    stop.position = positionAt(handles, event.clientX - grabOffset);
    updateGradient();
  });
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Delete' && stops.length > 2) {
      event.preventDefault();
      deleteSelectedStop();
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.shiftKey ? 0.05 : 0.01;
    const offset = event.key === 'ArrowLeft' ? -step : step;
    stop.position = THREE.MathUtils.clamp(stop.position + offset, 0, 1);
    updateGradient();
  });
  stops.push(stop);
  handles.append(button);
  return stop;
}

function addStop(position) {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const rgb = sampleGradient(position, sorted);
  const hex = '#' + rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('');
  selected = createStop(position, hex);
  updateGradient();
  selected.button.focus();
}

function deleteSelectedStop() {
  const index = stops.indexOf(selected);
  selected.button.remove();
  stops.splice(index, 1);
  selected = stops[Math.min(index, stops.length - 1)];
  updateGradient();
  selected.button.focus();
}

function resetGradient() {
  handles.replaceChildren();
  stops.length = 0;
  for (const [position, color] of presets) createStop(position, color);
  selected = stops[3];
  updateGradient();
}

ramp.addEventListener('click', (event) => addStop(event.detail ? positionAt(ramp, event.clientX) : 0.5));
byId('add-stop').addEventListener('click', () => addStop(0.5));
removeStop.addEventListener('click', deleteSelectedStop);
byId('reset-gradient').addEventListener('click', resetGradient);
colorInput.addEventListener('input', () => {
  setStopColor(selected, colorInput.value);
  updateGradient();
});
locationInput.addEventListener('change', () => {
  if (Number.isFinite(locationInput.valueAsNumber)) {
    selected.position = THREE.MathUtils.clamp(locationInput.valueAsNumber / 100, 0, 1);
  }
  updateGradient();
});
resetGradient();

function bindSlider(id, format, apply) {
  const slider = byId(id);
  const readout = byId(`${id}-value`);
  function update() {
    readout.value = format(slider.valueAsNumber);
    apply(slider.valueAsNumber);
  }
  slider.addEventListener('input', update);
  update();
  return update;
}

function syncLight() {
  const azimuth = THREE.MathUtils.degToRad(byId('light-azimuth').valueAsNumber);
  const elevation = THREE.MathUtils.degToRad(byId('light-elevation').valueAsNumber);
  const distance = byId('light-distance').valueAsNumber;
  light.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, azimuth);
}

const signed = (value) => `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
const updateWaterLevel = bindSlider('water-level', signed, (value) => water.scale.setScalar(1 + value / datumRadius));
bindSlider('water-motion', (value) => `${value}%`, (value) => { waveStrength.value = value / 100; });
bindSlider('light-azimuth', (value) => `${value}°`, syncLight);
bindSlider('light-elevation', (value) => `${value}°`, syncLight);
bindSlider('light-intensity', (value) => `${value} cd`, (value) => { light.intensity = value; });
bindSlider('light-distance', (value) => `${value.toFixed(2)} R`, syncLight);
byId('water-visible').addEventListener('change', (event) => { water.visible = modelLoaded && event.target.checked; });

let modelLoaded = false;

async function loadTerrain() {
  const geometry = await new STLLoader().loadAsync('./Earth_dry_elevation.stl');
  const positions = geometry.getAttribute('position').array;
  let minRadius = Infinity;
  let maxRadius = 0;
  for (let index = 0; index < positions.length; index += 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    minRadius = Math.min(minRadius, radius);
    maxRadius = Math.max(maxRadius, radius);
  }
  geometry.scale(1 / datumRadius, 1 / datumRadius, 1 / datumRadius);
  elevationRange.value.set(minRadius / datumRadius, (maxRadius - minRadius) / datumRadius);
  byId('elevation-low').textContent = signed(minRadius - datumRadius);
  byId('elevation-high').textContent = signed(maxRadius - datumRadius);
  const level = byId('water-level');
  level.min = ((minRadius - datumRadius) - 0.1).toFixed(2);
  level.max = ((maxRadius - datumRadius) + 0.1).toFixed(2);
  updateWaterLevel();
  scene.add(new THREE.Mesh(geometry, terrainMaterial));
  modelLoaded = true;
  water.visible = byId('water-visible').checked;
  status.textContent = `${(positions.length / 9).toLocaleString('en-US')} triangles · 20× relief`;
}

loadTerrain().catch((error) => {
  status.textContent = 'Could not load Earth_dry_elevation.stl.';
  console.error(error);
});

renderer.setAnimationLoop((time) => {
  waterTime.value = time / 1000;
  orbit.update();
  renderer.render(scene, camera);
});
