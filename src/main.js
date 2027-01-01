/**
 * Pondside — main loop.
 *
 * Owns the renderer, the scene assembly, input, and the two camera modes
 * (orbit and walk) plus the cinematic tour.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { SkyRig } from './core/sky.js';
import { Walker } from './core/walker.js';
import { buildTerrain } from './world/terrain.js';
import { buildWater } from './world/water.js';
import { buildScenery } from './world/scenery.js';
import { scatterPlants, updateSway } from './plants/scatter.js';
import { makeRng } from './plants/geometry.js';
import { Discovery } from './sim/discovery.js';
import { Tour } from './sim/tour.js';
import { I18n } from './ui/i18n.js';
import { Hud } from './ui/hud.js';
import { makeThumbnails } from './ui/thumbs.js';

const canvas = document.getElementById('scene');

/* ------------------------------------------------------------------ */
/* renderer                                                            */
/* ------------------------------------------------------------------ */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// the sun rarely moves: only re-render the shadow map when it does
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, 1, 0.08, 420);
camera.position.set(13.5, 4.6, 13.0);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.target.set(0, 0.55, 0);
controls.minDistance = 2.4;
controls.maxDistance = 34;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI * 0.495;
controls.panSpeed = 0.65;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.85;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

/* ------------------------------------------------------------------ */
/* world                                                               */
/* ------------------------------------------------------------------ */
const skyRig = new SkyRig(scene, renderer);
const { mesh: terrainMesh } = buildTerrain();
scene.add(terrainMesh);

const water = buildWater(skyRig);
scene.add(water.mesh);

const rng = makeRng(90210);
const plants = scatterPlants(scene, 20260101);
buildScenery(scene, rng, plants.material);

/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */
const i18n = new I18n();
document.documentElement.lang = i18n.lang === 'zh' ? 'zh-CN' : 'en';

const discovery = new Discovery();
const walker = new Walker(camera, canvas);

const hud = new Hud({
  i18n,
  discovery,
  handlers: {
    onEnter: () => { started = true; },
    onLangChange: () => {},
    onTour: () => (tour.active ? stopTour() : startTour()),
    onTourSkip: () => stopTour(),
    onWalk: () => setWalkMode(!walker.enabled),
    onTime: (hour) => applyHour(hour),
    onStick: (x, y) => walker.setStick(x, y),
  },
});
hud.setTime(parseFloat(document.getElementById('timeSlider').value));
hud.setThumbnails(makeThumbnails(plants.variantGeometries));

const tour = new Tour({
  onCaption: (index) => {
    if (index) hud.setTourCaption(index);
  },
  onProgress: (p) => hud.setTourProgress(p),
  onEnd: () => {
    hud.setTourActive(false);
    controls.target.copy(tour.targetCurve.getPoint(1));
    controls.enabled = true;
  },
});

let started = false;
let walkMode = false;

function applyHour(hour) {
  skyRig.setHour(hour);
  water.syncWithSky();
  renderer.shadowMap.needsUpdate = true;
}

function setWalkMode(on) {
  walkMode = on;
  if (on) {
    stopTour();
    controls.enabled = false;
    walker.enable();
  } else {
    walker.disable();
    controls.enabled = true;
    // drop the orbit camera back to the height of the walker
    const target = controls.target;
    camera.position.y = Math.max(camera.position.y, target.y + 1.6);
  }
  hud.setWalkMode(on);
}

function startTour() {
  setWalkMode(false);
  hud.setTourActive(true);
  controls.enabled = false;
  tour.start();
}

function stopTour() {
  if (!tour.active) return;
  tour.stop();
  hud.setTourActive(false);
  controls.enabled = true;
  controls.target.copy(tour.targetCurve.getPoint(1));
  camera.position.setLength(Math.max(8, camera.position.length()));
  controls.update();
}

/* ------------------------------------------------------------------ */
/* picking                                                             */
/* ------------------------------------------------------------------ */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function pickAt(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(plants.pickables, false);
  for (const hit of hits) {
    if (hit.instanceId === undefined) continue;
    const id = hit.object.userData.speciesId;
    if (id) return id;
  }
  return null;
}

function onPlantPicked(id) {
  if (!id) return;
  const isNew = discovery.add(id);
  hud.showCard(id);
  if (isNew) {
    hud.toast(i18n.lang === 'zh' ? '发现新植物' : 'New plant discovered');
  }
}

let downX = 0, downY = 0, downT = 0;
canvas.addEventListener('pointerdown', (e) => {
  downX = e.clientX; downY = e.clientY; downT = performance.now();
});
canvas.addEventListener('pointerup', (e) => {
  if (walkMode) return;
  const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
  if (moved > 7 || performance.now() - downT > 700) return;
  const id = pickAt(e);
  if (id) onPlantPicked(id);
});
walker.onTap = (e) => {
  const id = pickAt(e);
  if (id) onPlantPicked(id);
};

// hover feedback — throttled
let hoverPending = false;
let lastHover = 0;
canvas.addEventListener('pointermove', (e) => {
  if (walkMode || tour.active || hoverPending) return;
  hoverPending = true;
  requestAnimationFrame(() => {
    hoverPending = false;
    const now = performance.now();
    if (now - lastHover < 90) return;
    lastHover = now;
    canvas.style.cursor = pickAt(e) ? 'pointer' : '';
  });
});

/* ------------------------------------------------------------------ */
/* keyboard                                                            */
/* ------------------------------------------------------------------ */
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = (e.key || '').toLowerCase();
  if (k === 'v') { setWalkMode(!walkMode); e.preventDefault(); }
  else if (k === 't') { tour.active ? stopTour() : startTour(); }
  else if (k === 'l') { i18n.toggle(); }
});

/* ------------------------------------------------------------------ */
/* resize + context loss                                               */
/* ------------------------------------------------------------------ */
function resize() {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
resize();

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  hud.toast(i18n.t('error.webgl'));
});
canvas.addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.needsUpdate = true;
});

/* ------------------------------------------------------------------ */
/* loop                                                                */
/* ------------------------------------------------------------------ */
let last = performance.now();
let frames = 0;
let fpsClock = last;
let frozenTime = null;   // QA hook: stop all animation to measure flicker

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = frozenTime === null ? now / 1000 : frozenTime;

  if (tour.active) {
    tour.update(dt, camera);
  } else if (walkMode) {
    walker.update(dt);
  } else {
    controls.update();
  }

  updateSway(t);
  water.uniforms.uTime.value = t;
  renderer.render(scene, camera);

  frames++;
  if (now - fpsClock > 1000) {
    window.__garden.fps = Math.round((frames * 1000) / (now - fpsClock));
    frames = 0;
    fpsClock = now;
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/* go                                                                  */
/* ------------------------------------------------------------------ */
applyHour(parseFloat(document.getElementById('timeSlider').value));
requestAnimationFrame(frame);

window.__garden = {
  renderer, scene, camera, controls, skyRig, water, plants, hud, i18n,
  discovery, walker, tour,
  fps: 0,
  started: () => started,
  pickAt,
  setLang: (l) => i18n.setLang(l),
  setHour: applyHour,
  setWalkMode,
  startTour,
  stopTour,
  /** QA hook: freeze every animation so static frames can be compared. */
  freeze: (v) => { frozenTime = v === null ? null : v; },
  /** QA hook: average the framebuffer down to a luma grid. */
  grab: (cols = 64, rows = 40) => {
    const gl = renderer.getContext();
    renderer.render(scene, camera);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const out = [];
    for (let ry = 0; ry < rows; ry++) {
      const y0 = Math.floor((ry / rows) * h);
      const y1 = Math.max(y0 + 1, Math.floor(((ry + 1) / rows) * h));
      for (let rx = 0; rx < cols; rx++) {
        const x0 = Math.floor((rx / cols) * w);
        const x1 = Math.max(x0 + 1, Math.floor(((rx + 1) / cols) * w));
        let sum = 0, n = 0;
        for (let y = y0; y < y1; y += 2) {
          for (let x = x0; x < x1; x += 2) {
            const i = (y * w + x) * 4;
            sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
            n++;
          }
        }
        out.push(sum / Math.max(1, n));
      }
    }
    return out;
  },
  ready: true,
};
