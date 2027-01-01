/**
 * Procedural geometry toolkit.
 *
 * Everything in the garden is modelled here from scratch: leaves are real
 * surfaces with a midrib and a curl, stems are tapered tubes swept along
 * curves, petals are cupped blades. Nothing is a billboard.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv', 'color'];

/** Strip any attribute that would break a merge, guarantee uv + normal. */
export function normalizeGeometry(g) {
  for (const k of Object.keys(g.attributes)) {
    if (!KEEP.includes(k)) g.deleteAttribute(k);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  return g;
}

/** Bake a flat colour into vertex colours, with optional per-vertex jitter. */
export function paint(g, color, opts = {}) {
  const c = new THREE.Color(color);
  const pos = g.attributes.position;
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  const jitter = opts.jitter || 0;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    const f = 1 + (h - Math.floor(h) - 0.5) * jitter;
    arr[i * 3] = c.r * f;
    arr[i * 3 + 1] = c.g * f;
    arr[i * 3 + 2] = c.b * f;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/**
 * A leaf sheet. Grows along +Y, width along X, curvature in Z.
 * shape: oval | round | lance | strap | heart
 */
export function leaf(opts = {}) {
  const {
    length = 0.4, width = 0.16, shape = 'oval', cup = 0.35, droop = 0.25,
    rib = 0.5, seg = 9, cols = 5, twist = 0, tip = 1,
  } = opts;
  const g = new THREE.BufferGeometry();
  const pos = [], uvs = [], idx = [];
  const widthAt = (u) => {
    const s = Math.sin(Math.PI * Math.min(Math.max(u, 0), 0.999));
    let w;
    if (shape === 'round') w = Math.pow(s, 0.45);
    else if (shape === 'lance') w = Math.pow(s, 1.35);
    else if (shape === 'strap') w = 0.95 - 0.7 * u;
    else if (shape === 'heart') w = Math.pow(s, 0.55);
    else w = Math.pow(s, 0.85);
    return width * 0.5 * w * (1 + (tip - 1) * u);
  };
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const w = widthAt(u);
    const arch = Math.sin(Math.PI * u) * cup * length * 0.30;
    const dz = -droop * length * u * u * 0.55;
    for (let j = 0; j <= cols; j++) {
      const v = (j / cols) * 2 - 1;
      const x = v * w;
      let z = arch + dz - cup * v * v * w * 0.9 + rib * (1 - Math.abs(v)) * width * 0.12;
      const y = u * length;
      const ang = twist * u;
      const cx = x * Math.cos(ang) - z * Math.sin(ang);
      const cz = x * Math.sin(ang) + z * Math.cos(ang);
      pos.push(cx, y, cz);
      uvs.push((v + 1) / 2, u);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A tapered tube swept along a Catmull-Rom curve. */
export function tube(opts = {}) {
  const { points, r0 = 0.02, r1 = 0.008, radial = 6, seg = 10, bend = 0 } = opts;
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5,
  );
  const frames = curve.computeFrenetFrames(seg, false);
  const g = new THREE.BufferGeometry();
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const P = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    const r = r0 + (r1 - r0) * t;
    const bx = bend * Math.sin(Math.PI * t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cs = Math.cos(a), sn = Math.sin(a);
      pos.push(
        P.x + r * (N.x * cs + B.x * sn) + bx,
        P.y + r * (N.y * cs + B.y * sn),
        P.z + r * (N.z * cs + B.z * sn),
      );
      uvs.push(j / radial, t);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + 1, c = a + radial + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A notched floating pad (lily / lotus leaf) with a raised rim. */
export function pad(opts = {}) {
  const { radius = 0.4, notch = 0.34, seg = 26, dome = 0.05, rim = 0.045, ripple = 0.03 } = opts;
  const g = new THREE.BufferGeometry();
  const pos = [], uvs = [], idx = [];
  const start = notch / 2, end = Math.PI * 2 - notch / 2;
  const edge = [];
  for (let j = 0; j <= seg; j++) {
    const a = start + (end - start) * (j / seg);
    const rr = radius * (1 + ripple * Math.sin(a * 7 + 1.3) + ripple * 0.6 * Math.sin(a * 3.2));
    edge.push({ a, r: rr, y: rim * 0.9 + 0.008 * Math.sin(a * 5.2) });
  }
  const levels = 3;
  const put = (r, y, a, v) => {
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    uvs.push(v, r / radius);
  };
  put(0.0001, dome, 0, 0.5);
  for (let L = 1; L <= levels; L++) {
    const t = L / levels;
    for (let j = 0; j <= seg; j++) {
      const e = edge[j];
      const r = e.r * t;
      const y = dome * (1 - t * t) + e.y * Math.pow(t, 4);
      put(r, y, e.a, j / seg);
    }
  }
  const ringStart = (L) => 1 + (L - 1) * (seg + 1);
  for (let j = 0; j < seg; j++) {
    idx.push(0, ringStart(1) + j + 1, ringStart(1) + j);
  }
  for (let L = 1; L < levels; L++) {
    for (let j = 0; j < seg; j++) {
      const a = ringStart(L) + j, b = a + 1, c = ringStart(L + 1) + j, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Convenience: build a transform matrix for a part. */
export function xf({ pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ'));
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, new THREE.Vector3(s[0], s[1], s[2]));
  return m;
}

/**
 * Merge parts into one geometry.
 * parts: [{ geo, color, matrix, jitter }]
 */
export function assemble(parts) {
  const list = [];
  for (const p of parts) {
    if (!p || !p.geo) continue;
    let g = p.geo.clone();
    if (p.matrix) g.applyMatrix4(p.matrix);
    normalizeGeometry(g);
    paint(g, p.color || '#ffffff', { jitter: p.jitter || 0 });
    if (g.index) { const flat = g.toNonIndexed(); g.dispose(); g = flat; }
    list.push(g);
  }
  if (!list.length) return new THREE.BufferGeometry();
  const merged = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** Small deterministic PRNG so the garden is the same every visit. */
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
