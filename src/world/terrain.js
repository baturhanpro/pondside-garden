/**
 * The ground: a meadow bowl with an irregular pond basin.
 * The height function is the single source of truth — the terrain mesh, the
 * water depth map, plant placement and the walk camera all read from it.
 */
import * as THREE from 'three';

export const EXTENT = 96;          // full width of the ground plane (metres)
export const HALF = EXTENT / 2;
export const RES = 232;            // terrain grid resolution

/** Irregular outline of the pond. */
export function pondRadius(theta) {
  return 9.4
    + 1.75 * Math.sin(3 * theta + 0.6)
    + 1.15 * Math.sin(5 * theta + 2.35)
    + 0.72 * Math.sin(7 * theta + 4.1)
    + 0.38 * Math.sin(11 * theta + 1.2);
}

/** Ground height in metres. Negative = below the waterline. */
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const th = Math.atan2(z, x);
  const R = pondRadius(th);
  const d = r / R;
  if (d < 1) {
    const k = 1 - d * d;
    let h = -2.25 * Math.pow(k, 0.62);
    h += 0.07 * Math.sin(x * 1.7 + 0.4) * Math.cos(z * 1.31);
    h += 0.05 * Math.sin(x * 0.83) * Math.sin(z * 0.97);
    return h;
  }
  const t = Math.min(1, (d - 1) / 0.4);
  let h = 0.66 * (t * t * (3 - 2 * t));
  h += 0.30 * Math.sin(x * 0.17 + 1.2) * Math.cos(z * 0.13);
  h += 0.13 * Math.sin(x * 0.41 + 2.1) * Math.sin(z * 0.37 - 0.6);
  h += 0.07 * Math.sin(x * 0.93 - 1.4) * Math.cos(z * 0.81 + 2.2);
  return h;
}

/** Normalised distance from the water's edge (1 = at the shore). */
export function shoreDistance(x, z) {
  const r = Math.hypot(x, z);
  return r / pondRadius(Math.atan2(z, x));
}

/* ------------------------------------------------------------------ */
/* Ground detail texture: mottled meadow tones, generated on a canvas.  */
/* ------------------------------------------------------------------ */
function valueNoise2D(seed) {
  const size = 256;
  const grid = new Float32Array(size * size);
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const at = (x, y) => grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = smooth(x - xi), yf = smooth(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return (a + (b - a) * xf) * (1 - yf) + (c + (d - c) * xf) * yf;
  };
}

export function makeGroundTexture() {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(S, S);
  const n1 = valueNoise2D(20260101), n2 = valueNoise2D(77712), n3 = valueNoise2D(4242);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let f = 0;
      f += n1(u * 26, v * 26) * 0.55;
      f += n2(u * 72, v * 72) * 0.3;
      f += n3(u * 160, v * 160) * 0.15;
      f = 0.74 + (f - 0.5) * 0.38;
      // faint mown-grass banding, breaks up the tiling
      f *= 1 + 0.022 * Math.sin(v * Math.PI * 34 + n1(u * 6, v * 6) * 3);
      const c = Math.max(0, Math.min(255, Math.round(f * 255)));
      const i = (y * S + x) * 4;
      img.data[i] = c; img.data[i + 1] = c; img.data[i + 2] = c; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(44, 44);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Terrain mesh                                                         */
/* ------------------------------------------------------------------ */
const C_MUD = new THREE.Color('#33402f');
const C_SILT = new THREE.Color('#8b7f5c');
const C_GRASS_A = new THREE.Color('#5f7f3c');
const C_GRASS_B = new THREE.Color('#7b9450');

export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(EXTENT, EXTENT, RES, RES);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    const wet = THREE.MathUtils.clamp(1 - h / 0.34, 0, 1);
    const dry = THREE.MathUtils.clamp(h / 0.55, 0, 1);
    tmp.copy(C_GRASS_A).lerp(C_GRASS_B, 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.27));
    c.copy(tmp);
    c.lerp(C_SILT, 1 - dry);
    c.lerp(C_MUD, wet * 0.85);
    // subtle mottling so large flats are not uniform
    const m = 0.92 + 0.16 * Math.sin(x * 0.77 + z * 0.51) * Math.cos(z * 0.63 - x * 0.19);
    colors[i * 3] = c.r * m;
    colors[i * 3 + 1] = c.g * m;
    colors[i * 3 + 2] = c.b * m;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: makeGroundTexture(),
    roughness: 0.96,
    metalness: 0,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';

  return { mesh, material };
}

/** Height map used by the water shader for depth and shoreline shading. */
export function buildHeightMap(size = 256) {
  const data = new Float32Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i / (size - 1)) * EXTENT - HALF;
      const z = (j / (size - 1)) * EXTENT - HALF;
      const h = terrainHeight(x, z);
      const k = (j * size + i) * 4;
      data[k] = h; data[k + 1] = h; data[k + 2] = h; data[k + 3] = 1;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
