/**
 * The catalogue: fourteen pondside species, each one modelled from scratch.
 *
 * Every species is a small clump of parts (stems, leaves, petals, heads)
 * merged into a single geometry that is then instanced around the pond.
 * Metadata is bilingual — the field guide and every UI string pull from here.
 */
import * as THREE from 'three';
import { leaf, tube, pad, xf, assemble } from './geometry.js';

const TAU = Math.PI * 2;

/** Place a petal that radiates outward at angle `a`, tilted by `pitch`. */
function petalXf(a, pitch, lift = 0, scale = 1) {
  return xf({ pos: [0, lift, 0], rot: [pitch, Math.PI / 2 - a, 0], scale });
}

/* ------------------------------------------------------------------ */
/* shared sub-assemblies                                               */
/* ------------------------------------------------------------------ */

/** A radial corolla: `rows` whorls of `per` petals around a centre disc. */
function corolla(parts, {
  rows = [{ count: 8, len: 0.16, width: 0.1, pitch: 1.15, lift: 0.0, color: '#ffffff' }],
  center = { r: 0.03, h: 0.02, color: '#e8c65a' },
  stamens = 0,
  stamenColor = '#e8c65a',
} = {}) {
  rows.forEach((row, ri) => {
    for (let i = 0; i < row.count; i++) {
      const a = (i / row.count) * TAU + ri * (Math.PI / row.count);
      const g = leaf({
        length: row.len, width: row.width, shape: 'lance',
        cup: row.cup ?? 0.8, droop: row.droop ?? -0.06, seg: 7, cols: 4,
      });
      parts.push({
        geo: g,
        color: typeof row.color === 'function' ? row.color(ri, i) : row.color,
        matrix: petalXf(a, row.pitch, row.lift ?? 0),
        jitter: 0.05,
      });
    }
  });
  if (center) {
    parts.push({
      geo: new THREE.CylinderGeometry(center.r, center.r * 0.75, center.h, 10, 1),
      color: center.color,
      matrix: xf({ pos: [0, (center.lift ?? 0) + center.h * 0.4, 0] }),
    });
  }
  for (let i = 0; i < stamens; i++) {
    const a = (i / stamens) * TAU;
    const r = 0.018;
    parts.push({
      geo: new THREE.CylinderGeometry(0.0035, 0.0035, 0.035, 5, 1),
      color: stamenColor,
      matrix: xf({
        pos: [Math.cos(a) * r, (center?.lift ?? 0) + 0.04, Math.sin(a) * r],
        rot: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3],
      }),
    });
    parts.push({
      geo: new THREE.SphereGeometry(0.006, 6, 5),
      color: stamenColor,
      matrix: xf({ pos: [Math.cos(a) * r, (center?.lift ?? 0) + 0.06, Math.sin(a) * r] }),
    });
  }
}

/** A fan of strap-like leaves rising from one point. */
function swordLeaves(parts, {
  count = 6, length = 0.9, width = 0.07, color = '#5c8a3c',
  spread = 0.55, droop = 0.55, seg = 9,
} = {}, rng = Math.random) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rng() * 0.5;
    const lean = spread * (0.45 + rng() * 0.7);
    const len = length * (0.65 + rng() * 0.55);
    const g = leaf({
      length: len, width, shape: 'strap', cup: 0.55, droop: droop * len,
      rib: 1.0, seg, cols: 4, twist: (rng() - 0.5) * 1.4,
    });
    parts.push({
      geo: g,
      color,
      matrix: xf({ pos: [0, 0.01, 0], rot: [lean, a, 0] }),
      jitter: 0.07,
    });
  }
}

/* ------------------------------------------------------------------ */
/* species                                                             */
/* ------------------------------------------------------------------ */

function buildWaterlily(rng) {
  const parts = [];
  const pads = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < pads; i++) {
    const r = 0.30 + rng() * 0.16;
    parts.push({
      geo: pad({ radius: r, notch: 0.30 + rng() * 0.22, dome: 0.035, rim: 0.045, ripple: 0.035 }),
      color: i === 0 ? '#3c6a33' : '#456f36',
      matrix: xf({ pos: [(rng() - 0.5) * 0.55, 0.015, (rng() - 0.5) * 0.55], rot: [0, rng() * TAU, 0] }),
      jitter: 0.10,
    });
  }
  corolla(parts, {
    rows: [
      { count: 9, len: 0.19, width: 0.115, pitch: 1.32, color: '#fbf7ec' },
      { count: 8, len: 0.14, width: 0.085, pitch: 1.05, lift: 0.02, color: '#f6ead9' },
    ],
    center: { r: 0.032, h: 0.022, color: '#e3c257', lift: 0.02 },
    stamens: 9,
  });
  parts.push({
    geo: new THREE.SphereGeometry(0.012, 6, 5),
    color: '#d9b23f',
    matrix: xf({ pos: [0, 0.05, 0] }),
  });
  return assemble(parts);
}

function buildLotus(rng) {
  const parts = [];
  // stem rising out of the mud
  parts.push({
    geo: tube({ points: [[0, -1.3, 0], [0.02, -0.6, 0.01], [0.01, 0.0, 0], [0, 0.42, 0]], r0: 0.028, r1: 0.014, radial: 7, seg: 10 }),
    color: '#6d8b46',
  });
  parts.push({
    geo: pad({ radius: 0.46, notch: 0.26, dome: 0.05, rim: 0.05, ripple: 0.03 }),
    color: '#4b7a3a',
    matrix: xf({ pos: [0, 0.30, 0] }),
    jitter: 0.08,
  });
  // the flower sits above the pad on its own stalk
  const fx = 0.02;
  parts.push({
    geo: tube({ points: [[0, 0.30, 0], [0, 0.52, 0], [fx, 0.66, 0]], r0: 0.014, r1: 0.011, radial: 6, seg: 6 }),
    color: '#6d8b46',
  });
  corolla(parts, {
    rows: [
      { count: 10, len: 0.24, width: 0.11, pitch: 1.42, color: '#f0b6c4' },
      { count: 9, len: 0.19, width: 0.09, pitch: 1.20, lift: 0.03, color: '#f7cdd6' },
      { count: 7, len: 0.13, width: 0.07, pitch: 0.80, lift: 0.05, color: '#fadde2' },
    ],
    center: { r: 0.045, h: 0.03, color: '#d9c169', lift: 0.05 },
    stamens: 12,
    stamenColor: '#e6d07a',
  });
  parts.push({
    geo: new THREE.ConeGeometry(0.032, 0.045, 8),
    color: '#c9b25f',
    matrix: xf({ pos: [fx, 0.12, 0] }),
  });
  return assemble(parts);
}

function buildIris(rng, { fall, standard, beard, fallPatch }) {
  const parts = [];
  swordLeaves(parts, {
    count: 6 + Math.floor(rng() * 3), length: 1.05, width: 0.075,
    color: '#5b8839', spread: 0.5, droop: 0.7, seg: 10,
  }, rng);
  const stemH = 0.72 + rng() * 0.22;
  parts.push({
    geo: tube({ points: [[0, 0, 0], [0.01, stemH * 0.5, 0.01], [0, stemH, 0]], r0: 0.016, r1: 0.011, radial: 6, seg: 7 }),
    color: '#648d3d',
  });
  const top = stemH;
  // three drooping falls
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + rng() * 0.2;
    const g = leaf({ length: 0.30, width: 0.17, shape: 'lance', cup: 0.35, droop: 0.85, seg: 8, cols: 5 });
    parts.push({
      geo: g,
      color: fall,
      matrix: xf({ pos: [0, top, 0], rot: [2.02, Math.PI / 2 - a, 0] }),
      jitter: 0.06,
    });
    // signal patch on the fall
    const p = leaf({ length: 0.11, width: 0.09, shape: 'round', cup: 0.2, droop: 0.2, seg: 4, cols: 4 });
    parts.push({
      geo: p,
      color: fallPatch,
      matrix: xf({ pos: [Math.cos(a) * 0.085, top - 0.03, Math.sin(a) * 0.085], rot: [2.35, Math.PI / 2 - a, 0] }),
    });
    // beard
    for (let k = 0; k < 7; k++) {
      const t = k / 6;
      parts.push({
        geo: new THREE.CylinderGeometry(0.0025, 0.0015, 0.05, 4, 1),
        color: beard,
        matrix: xf({
          pos: [Math.cos(a) * (0.075 + t * 0.045), top - 0.055 - t * 0.035, Math.sin(a) * (0.075 + t * 0.045)],
          rot: [1.75, Math.PI / 2 - a, 0],
        }),
      });
    }
  }
  // three upright standards
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 3 + rng() * 0.2;
    const g = leaf({ length: 0.24, width: 0.15, shape: 'lance', cup: 0.55, droop: -0.1, seg: 7, cols: 5 });
    parts.push({
      geo: g,
      color: standard,
      matrix: xf({ pos: [0, top + 0.01, 0], rot: [0.45, Math.PI / 2 - a, 0] }),
      jitter: 0.06,
    });
  }
  return assemble(parts);
}

function buildCattail(rng) {
  const parts = [];
  const stalks = 1 + Math.floor(rng() * 2);
  for (let s = 0; s < stalks; s++) {
    const h = 1.25 + rng() * 0.55;
    const lean = (rng() - 0.5) * 0.22;
    const ox = (rng() - 0.5) * 0.22, oz = (rng() - 0.5) * 0.22;
    parts.push({
      geo: tube({
        points: [[ox, 0, oz], [ox + lean * 0.3, h * 0.5, oz], [ox + lean, h, oz + lean * 0.4]],
        r0: 0.014, r1: 0.008, radial: 6, seg: 9,
      }),
      color: '#6f8a45',
    });
    // the brown spike
    const head = new THREE.CylinderGeometry(0.042, 0.038, 0.24, 10, 3);
    const p = head.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.08 * Math.sin(y * 60 + x * 20);
      p.setXYZ(i, x * k, y, z * k);
    }
    head.computeVertexNormals();
    parts.push({
      geo: head,
      color: '#6d4a2b',
      matrix: xf({ pos: [ox + lean, h + 0.13, oz + lean * 0.4] }),
      jitter: 0.08,
    });
    parts.push({
      geo: new THREE.CylinderGeometry(0.005, 0.003, 0.22, 5, 1),
      color: '#7b5a36',
      matrix: xf({ pos: [ox + lean, h + 0.32, oz + lean * 0.4] }),
    });
  }
  swordLeaves(parts, {
    count: 4 + Math.floor(rng() * 3), length: 0.95, width: 0.035,
    color: '#5c8a3c', spread: 0.62, droop: 0.85, seg: 9,
  }, rng);
  return assemble(parts);
}

function buildReed(rng) {
  const parts = [];
  const stems = 2 + Math.floor(rng() * 3);
  for (let s = 0; s < stems; s++) {
    const h = 1.7 + rng() * 0.75;
    const lean = (rng() - 0.5) * 0.35;
    const ox = (rng() - 0.5) * 0.3, oz = (rng() - 0.5) * 0.3;
    parts.push({
      geo: tube({
        points: [[ox, 0, oz], [ox + lean * 0.25, h * 0.55, oz + lean * 0.1], [ox + lean, h, oz + lean * 0.35]],
        r0: 0.018, r1: 0.009, radial: 6, seg: 10,
      }),
      color: '#8a9a52',
    });
    // feathery plume: a narrow cone of fine branches
    const branches = 34 + Math.floor(rng() * 14);
    for (let b = 0; b < branches; b++) {
      const t = b / branches;
      const a = t * 9.2 + s * 1.3;
      const len = 0.11 + (1 - t) * 0.14 + rng() * 0.05;
      const g = leaf({ length: len, width: 0.012, shape: 'lance', cup: 0.4, droop: 0.5, seg: 4, cols: 2 });
      parts.push({
        geo: g,
        color: b % 3 === 0 ? '#d8c79b' : '#c2ad7e',
        matrix: xf({
          pos: [ox + lean, h - 0.03 + t * 0.16, oz + lean * 0.35],
          rot: [0.12 + rng() * 0.42, a, 0],
        }),
        jitter: 0.12,
      });
    }
    swordLeaves(parts, {
      count: 5, length: 0.9, width: 0.05, color: '#7f9a4a',
      spread: 0.6, droop: 1.0, seg: 8,
    }, rng);
  }
  return assemble(parts);
}

function buildBulrush(rng) {
  const parts = [];
  const stems = 3 + Math.floor(rng() * 3);
  for (let s = 0; s < stems; s++) {
    const h = 0.85 + rng() * 0.5;
    const lean = (rng() - 0.5) * 0.3;
    const ox = (rng() - 0.5) * 0.24, oz = (rng() - 0.5) * 0.24;
    parts.push({
      geo: tube({
        points: [[ox, 0, oz], [ox + lean * 0.4, h * 0.6, oz], [ox + lean, h, oz]],
        r0: 0.011, r1: 0.006, radial: 5, seg: 8,
      }),
      color: '#7d9550',
    });
    parts.push({
      geo: new THREE.SphereGeometry(0.035, 8, 6),
      color: '#8a6a3e',
      matrix: xf({ pos: [ox + lean, h + 0.04, oz], scale: [1, 1.5, 1] }),
      jitter: 0.09,
    });
  }
  swordLeaves(parts, {
    count: 5 + Math.floor(rng() * 3), length: 0.65, width: 0.022,
    color: '#688f3f', spread: 0.75, droop: 1.1, seg: 8,
  }, rng);
  return assemble(parts);
}

function buildWatermint(rng) {
  const parts = [];
  const stems = 2 + Math.floor(rng() * 3);
  for (let s = 0; s < stems; s++) {
    const h = 0.34 + rng() * 0.24;
    const ox = (rng() - 0.5) * 0.22, oz = (rng() - 0.5) * 0.22;
    parts.push({
      geo: tube({ points: [[ox, 0, oz], [ox, h * 0.6, oz], [ox, h, oz]], r0: 0.009, r1: 0.006, radial: 5, seg: 6 }),
      color: '#5c8040',
    });
    // opposite pairs of leaves
    const pairs = 3 + Math.floor(rng() * 2);
    for (let pI = 0; pI < pairs; pI++) {
      const t = 0.25 + (pI / pairs) * 0.72;
      for (let k = 0; k < 2; k++) {
        const a = k * Math.PI + s * 1.1 + pI * 0.5;
        const g = leaf({ length: 0.10, width: 0.055, shape: 'oval', cup: 0.3, droop: 0.15, seg: 5, cols: 3 });
        parts.push({
          geo: g,
          color: '#4d7a39',
          matrix: xf({ pos: [ox, h * t, oz], rot: [0.95, a, 0] }),
          jitter: 0.08,
        });
      }
    }
    // terminal flower spike
    for (let f = 0; f < 7; f++) {
      const t = f / 6;
      const a = f * 2.1;
      const g = leaf({ length: 0.032, width: 0.018, shape: 'lance', cup: 0.4, droop: 0.1, seg: 3, cols: 2 });
      parts.push({
        geo: g,
        color: f % 2 ? '#a87fc6' : '#b894d2',
        matrix: xf({ pos: [ox, h + t * 0.09, oz], rot: [1.35 + t * 0.5, a, 0] }),
      });
    }
  }
  return assemble(parts);
}

function buildArrowhead(rng) {
  const parts = [];
  const leaves = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < leaves; i++) {
    const h = 0.32 + rng() * 0.42;
    const lean = 0.35 + rng() * 0.4;
    const a = (i / leaves) * TAU + rng() * 0.6;
    parts.push({
      geo: tube({
        points: [[0, 0, 0], [Math.cos(a) * lean * h * 0.35, h * 0.6, Math.sin(a) * lean * h * 0.35], [Math.cos(a) * lean * h, h, Math.sin(a) * lean * h]],
        r0: 0.010, r1: 0.007, radial: 5, seg: 8,
      }),
      color: '#6f8f4a',
    });
    const tx = Math.cos(a) * lean * h, tz = Math.sin(a) * lean * h;
    // sagittate blade: a lance blade plus two backward lobes
    const main = leaf({ length: 0.26, width: 0.15, shape: 'lance', cup: 0.35, droop: 0.22, seg: 7, cols: 5 });
    parts.push({
      geo: main, color: '#4a7a3a',
      matrix: xf({ pos: [tx, h, tz], rot: [1.15, a, 0] }),
      jitter: 0.08,
    });
    for (const side of [-1, 1]) {
      const lobe = leaf({ length: 0.15, width: 0.085, shape: 'lance', cup: 0.3, droop: 0.2, seg: 5, cols: 4 });
      parts.push({
        geo: lobe, color: '#548540',
        matrix: xf({
          pos: [tx - Math.cos(a) * 0.07, h - 0.01, tz - Math.sin(a) * 0.07],
          rot: [1.35, a + side * 2.1, 0],
        }),
        jitter: 0.08,
      });
    }
  }
  return assemble(parts);
}

function buildWaterplantain(rng) {
  const parts = [];
  const leaves = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * TAU + rng() * 0.5;
    const len = 0.20 + rng() * 0.12;
    const g = leaf({ length: len, width: len * 0.45, shape: 'oval', cup: 0.5, droop: 0.1, seg: 6, cols: 4 });
    parts.push({
      geo: g, color: '#67964a',
      matrix: xf({ pos: [Math.cos(a) * 0.05, 0.02, Math.sin(a) * 0.05], rot: [1.02, a, 0] }),
      jitter: 0.09,
    });
  }
  // flowering stalk
  const h = 0.55 + rng() * 0.25;
  parts.push({
    geo: tube({ points: [[0, 0, 0], [0.01, h * 0.6, 0], [0, h, 0]], r0: 0.007, r1: 0.004, radial: 5, seg: 6 }),
    color: '#7fa055',
  });
  const whorls = 3;
  for (let w = 0; w < whorls; w++) {
    const t = w / whorls;
    const y = h * (0.55 + t * 0.45);
    for (let f = 0; f < 3; f++) {
      const a = (w * 3 + f) * 1.3;
      const petals = 3;
      for (let pI = 0; pI < petals; pI++) {
        const pa = a + (pI / petals) * TAU;
        const g = leaf({ length: 0.022, width: 0.014, shape: 'round', cup: 0.4, droop: 0.05, seg: 3, cols: 3 });
        parts.push({
          geo: g, color: '#f4f2e6',
          matrix: xf({ pos: [Math.cos(a) * 0.02, y, Math.sin(a) * 0.02], rot: [1.25, Math.PI / 2 - pa, 0] }),
        });
      }
      parts.push({
        geo: new THREE.SphereGeometry(0.008, 6, 5),
        color: '#e7d98a',
        matrix: xf({ pos: [Math.cos(a) * 0.02, y, Math.sin(a) * 0.02] }),
      });
    }
  }
  return assemble(parts);
}

function buildHosta(rng) {
  const parts = [];
  const leaves = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * TAU + rng() * 0.4;
    const petiole = 0.18 + rng() * 0.16;
    const lean = 0.55 + rng() * 0.45;
    const size = 0.26 + rng() * 0.12;
    parts.push({
      geo: tube({
        points: [[0, 0, 0], [Math.cos(a) * lean * petiole * 0.4, petiole * 0.6, Math.sin(a) * lean * petiole * 0.4], [Math.cos(a) * lean * petiole, petiole, Math.sin(a) * lean * petiole]],
        r0: 0.011, r1: 0.008, radial: 5, seg: 7,
      }),
      color: '#6d8f4a',
    });
    const g = leaf({ length: size, width: size * 0.95, shape: 'heart', cup: 0.45, droop: 0.30, seg: 8, cols: 6 });
    parts.push({
      geo: g, color: i % 2 ? '#3f6b3f' : '#487a45',
      matrix: xf({
        pos: [Math.cos(a) * lean * petiole, petiole, Math.sin(a) * lean * petiole],
        rot: [1.15 + rng() * 0.25, a, 0],
      }),
      jitter: 0.08,
    });
  }
  // lavender flower spike
  const h = 0.42 + rng() * 0.15;
  parts.push({
    geo: tube({ points: [[0, 0, 0], [0, h * 0.6, 0], [0, h, 0]], r0: 0.008, r1: 0.005, radial: 5, seg: 6 }),
    color: '#7d9b5a',
  });
  for (let f = 0; f < 9; f++) {
    const t = f / 8;
    const a = f * 1.7;
    const y = h * (0.6 + t * 0.45);
    const g = leaf({ length: 0.028, width: 0.016, shape: 'lance', cup: 0.5, droop: 0.1, seg: 3, cols: 2 });
    parts.push({
      geo: g, color: f % 3 === 0 ? '#c3aee0' : '#a990d0',
      matrix: xf({ pos: [Math.cos(a) * 0.015, y, Math.sin(a) * 0.015], rot: [1.4, Math.PI / 2 - a, 0] }),
    });
  }
  return assemble(parts);
}

function buildFern(rng) {
  const parts = [];
  const fronds = 5 + Math.floor(rng() * 3);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * TAU + rng() * 0.5;
    const len = 0.52 + rng() * 0.25;
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      pts.push([Math.cos(a) * len * t * 0.85, len * Math.sin(t * 1.35) * 0.85, Math.sin(a) * len * t * 0.85]);
    }
    parts.push({
      geo: tube({ points: pts, r0: 0.010, r1: 0.003, radial: 5, seg: 10 }),
      color: '#6b8340',
    });
    // pinnae along the rachis
    const pairs = 11;
    for (let pI = 1; pI <= pairs; pI++) {
      const t = pI / (pairs + 1);
      const r = len * t * 0.85;
      const y = len * Math.sin(t * 1.35) * 0.85;
      const size = 0.10 * (1 - t * 0.55);
      for (const side of [-1, 1]) {
        const g = leaf({ length: size, width: size * 0.34, shape: 'lance', cup: 0.35, droop: 0.15, seg: 4, cols: 3 });
        parts.push({
          geo: g, color: pI % 2 ? '#4f7a35' : '#5a8740',
          matrix: xf({
            pos: [Math.cos(a) * r, y, Math.sin(a) * r],
            rot: [1.25, a + side * Math.PI / 2 + 0.35, 0],
          }),
          jitter: 0.09,
        });
      }
    }
  }
  return assemble(parts);
}

function buildStrawberry(rng) {
  const parts = [];
  const clumps = 3 + Math.floor(rng() * 3);
  for (let c = 0; c < clumps; c++) {
    const ox = (rng() - 0.5) * 0.3, oz = (rng() - 0.5) * 0.3;
    const h = 0.10 + rng() * 0.1;
    parts.push({
      geo: tube({ points: [[ox, 0, oz], [ox, h, oz]], r0: 0.005, r1: 0.004, radial: 4, seg: 3 }),
      color: '#6f8f4a',
    });
    // three leaflets
    for (let l = 0; l < 3; l++) {
      const a = l * 2.1 + rng();
      const g = leaf({ length: 0.085, width: 0.075, shape: 'round', cup: 0.3, droop: 0.15, seg: 5, cols: 4 });
      parts.push({
        geo: g, color: '#4c7c39',
        matrix: xf({ pos: [ox, h, oz], rot: [1.05, a, 0] }),
        jitter: 0.09,
      });
    }
    if (rng() > 0.45) {
      // white five-petal flower
      const fy = h + 0.03;
      for (let pI = 0; pI < 5; pI++) {
        const a = (pI / 5) * TAU;
        const g = leaf({ length: 0.03, width: 0.026, shape: 'round', cup: 0.25, droop: 0.05, seg: 3, cols: 3 });
        parts.push({
          geo: g, color: '#f7f5ec',
          matrix: xf({ pos: [ox, fy, oz], rot: [1.35, Math.PI / 2 - a, 0] }),
        });
      }
      parts.push({
        geo: new THREE.SphereGeometry(0.006, 6, 5),
        color: '#e8d24f',
        matrix: xf({ pos: [ox, fy + 0.004, oz] }),
      });
    }
    if (rng() > 0.6) {
      const by = h + 0.02;
      parts.push({
        geo: new THREE.SphereGeometry(0.016, 8, 7),
        color: '#c0392b',
        matrix: xf({ pos: [ox, by, oz], scale: [1, 1.25, 1] }),
        jitter: 0.06,
      });
    }
  }
  return assemble(parts);
}

function buildLoosestrife(rng) {
  const parts = [];
  const stems = 2 + Math.floor(rng() * 2);
  for (let s = 0; s < stems; s++) {
    const h = 0.72 + rng() * 0.38;
    const ox = (rng() - 0.5) * 0.16, oz = (rng() - 0.5) * 0.16;
    parts.push({
      geo: tube({ points: [[ox, 0, oz], [ox, h * 0.55, oz], [ox, h, oz]], r0: 0.010, r1: 0.006, radial: 5, seg: 8 }),
      color: '#6b8a4a',
    });
    // narrow opposite leaves
    for (let l = 0; l < 6; l++) {
      const t = 0.18 + (l / 6) * 0.62;
      const a = l * 1.9 + s;
      const g = leaf({ length: 0.085, width: 0.022, shape: 'lance', cup: 0.25, droop: 0.1, seg: 4, cols: 3 });
      parts.push({
        geo: g, color: '#5d8a45',
        matrix: xf({ pos: [ox, h * t, oz], rot: [1.0, a, 0] }),
        jitter: 0.08,
      });
    }
    // terminal spike of six-petalled flowers
    const blooms = 10 + Math.floor(rng() * 6);
    for (let b = 0; b < blooms; b++) {
      const t = b / (blooms - 1);
      const y = h * (0.72 + t * 0.34);
      const a = b * 1.35;
      const px = ox + Math.cos(a) * 0.022, pz = oz + Math.sin(a) * 0.022;
      for (let pI = 0; pI < 6; pI++) {
        const pa = (pI / 6) * TAU;
        const g = leaf({ length: 0.020, width: 0.014, shape: 'lance', cup: 0.35, droop: 0.05, seg: 3, cols: 2 });
        parts.push({
          geo: g, color: b % 3 === 0 ? '#b4529a' : '#9c3b86',
          matrix: xf({ pos: [px, y, pz], rot: [1.3, Math.PI / 2 - pa, 0] }),
        });
      }
    }
  }
  return assemble(parts);
}

/* ------------------------------------------------------------------ */
/* catalogue                                                           */
/* ------------------------------------------------------------------ */

export const SPECIES = [
  {
    id: 'waterlily', family: { en: 'Nymphaeaceae', zh: '睡莲科' },
    name: { en: 'White Water-lily', zh: '白睡莲' },
    latin: 'Nymphaea alba',
    note: {
      en: 'Round floating pads, each one veined like a tiny map. The flower opens for a few days, then the whole raft of leaves turns the pond to jade.',
      zh: '圆圆的浮叶像一张张小地图，叶脉清晰可见。花只开几天，成片的浮叶随后把池塘染成翡翠色。',
    },
    habitat: { en: 'Still, shallow water', zh: '静水浅处' },
    swatch: '#3c6a33',
    place: { type: 'water', depth: [0.28, 0.95] },
    count: 40, variants: 3, scale: [0.85, 1.25],
    build: buildWaterlily,
  },
  {
    id: 'lotus', family: { en: 'Nelumbonaceae', zh: '莲科' },
    name: { en: 'Sacred Lotus', zh: '莲' },
    latin: 'Nelumbo nucifera',
    note: {
      en: 'Its stalks stand clear of the water and the leaves shed rain like a wet floor. Warm evenings bring the scent of the first buds.',
      zh: '叶柄挺出水面，叶面滚落雨珠如同湿地板。温暖的傍晚会送来第一朵花苞的香气。',
    },
    habitat: { en: 'Warm, sheltered water', zh: '温暖避风的水面' },
    swatch: '#f0b6c4',
    place: { type: 'water', depth: [0.6, 1.6] },
    count: 11, variants: 2, scale: [0.9, 1.2],
    build: buildLotus,
  },
  {
    id: 'iris-yellow', family: { en: 'Iridaceae', zh: '鸢尾科' },
    name: { en: 'Yellow Iris', zh: '黄菖蒲' },
    latin: 'Iris pseudacorus',
    note: {
      en: 'A bearded iris: the falls carry a fuzzy stripe that guides bees to the nectar. Sword leaves stand in a tight fan.',
      zh: '有髯鸢尾：垂瓣上的绒毛像导航线，把蜜蜂引向花蜜。剑形叶片紧密成扇。',
    },
    habitat: { en: 'Wet margins, standing water', zh: '湿岸边与浅水' },
    swatch: '#e3c341',
    place: { type: 'shore', height: [-0.08, 0.34] },
    count: 26, variants: 3, scale: [0.85, 1.15],
    build: (rng) => buildIris(rng, {
      fall: '#e0bd39', standard: '#eaca4a', beard: '#f0d15c', fallPatch: '#8a6f1f',
    }),
  },
  {
    id: 'iris-blue', family: { en: 'Iridaceae', zh: '鸢尾科' },
    name: { en: 'Blue Flag Iris', zh: '蓝花鸢尾' },
    latin: 'Iris versicolor',
    note: {
      en: 'Cool blue-violet, the newest flower in the bed. It likes its feet wet but never deeply submerged.',
      zh: '蓝紫色，是这片花圃里最新开的花。它喜欢脚下湿润，但不要深水。',
    },
    habitat: { en: 'Freshwater margins', zh: '淡水边缘' },
    swatch: '#6a7fc4',
    place: { type: 'shore', height: [-0.05, 0.4] },
    count: 20, variants: 2, scale: [0.85, 1.15],
    build: (rng) => buildIris(rng, {
      fall: '#5f6fb8', standard: '#7286cd', beard: '#e8d9a0', fallPatch: '#dfe3f2',
    }),
  },
  {
    id: 'cattail', family: { en: 'Typhaceae', zh: '香蒲科' },
    name: { en: 'Cattail', zh: '香蒲' },
    latin: 'Typha latifolia',
    note: {
      en: 'The brown spike is a compressed head of flowers; in late summer it bursts into a cloud of white seed.',
      zh: '褐色的棒状花序其实是压实的花序，到了夏末会炸开成一团白色种子。',
    },
    habitat: { en: 'Shallow water and mud', zh: '浅水与泥滩' },
    swatch: '#6d4a2b',
    place: { type: 'shore', height: [-0.32, 0.16] },
    count: 38, variants: 3, scale: [0.85, 1.15],
    build: buildCattail,
  },
  {
    id: 'reed', family: { en: 'Poaceae', zh: '禾本科' },
    name: { en: 'Common Reed', zh: '芦苇' },
    latin: 'Phragmites australis',
    note: {
      en: 'A tall, hollow grass that takes over any wet ground. Its feathered panicle turns from green to silver in the wind.',
      zh: '高大中空的禾草，会占据任何湿地的位置。羽状花序在风中由绿转银。',
    },
    habitat: { en: 'Reedbeds and wet meadows', zh: '芦苇荡与湿草地' },
    swatch: '#c2ad7e',
    place: { type: 'shore', height: [0.05, 0.75] },
    count: 70, variants: 3, scale: [0.8, 1.2],
    build: buildReed,
  },
  {
    id: 'bulrush', family: { en: 'Cyperaceae', zh: '莎草科' },
    name: { en: 'Bulrush', zh: '水烛' },
    latin: 'Scirpus lacustris',
    note: {
      en: 'Round, rush-like stems carrying brown tufts. Ancient Egyptians wove their river paper from its pith.',
      zh: '圆圆的莎草茎顶着褐色绒球。古埃及人曾用它的髓芯造纸。',
    },
    habitat: { en: 'Pond margins, up to 1 m deep', zh: '池塘边缘，水深可达 1 米' },
    swatch: '#8a6a3e',
    place: { type: 'water', depth: [0.12, 0.5] },
    count: 46, variants: 3, scale: [0.8, 1.15],
    build: buildBulrush,
  },
  {
    id: 'watermint', family: { en: 'Lamiaceae', zh: '唇形科' },
    name: { en: 'Water Mint', zh: '水薄荷' },
    latin: 'Mentha aquatica',
    note: {
      en: 'Crush a leaf between your fingers and the whole bank smells of cool spearmint.',
      zh: '把叶子在指间揉碎，整条河岸都会散发出凉薄荷的气息。',
    },
    habitat: { en: 'Wet ground at the water’s edge', zh: '水边的湿土' },
    swatch: '#a87fc6',
    place: { type: 'shore', height: [-0.02, 0.45] },
    count: 55, variants: 3, scale: [0.85, 1.2],
    build: buildWatermint,
  },
  {
    id: 'arrowhead', family: { en: 'Alismataceae', zh: '泽泻科' },
    name: { en: 'Arrowhead', zh: '慈姑' },
    latin: 'Sagittaria sagittifolia',
    note: {
      en: 'Its leaves are unmistakably arrow-shaped, held on long petioles above the water.',
      zh: '叶片清晰地呈箭头形，长长的叶柄把它举出水面。',
    },
    habitat: { en: 'Shallow, still water', zh: '平静的浅水' },
    swatch: '#4a7a3a',
    place: { type: 'water', depth: [0.08, 0.42] },
    count: 30, variants: 3, scale: [0.85, 1.15],
    build: buildArrowhead,
  },
  {
    id: 'waterplantain', family: { en: 'Alismataceae', zh: '泽泻科' },
    name: { en: 'Water Plantain', zh: '水车前' },
    latin: 'Alisma plantago-aquatica',
    note: {
      en: 'A rosette of spoon-shaped leaves and a pale, delicate flowering stem.',
      zh: '匙形的叶片排成莲座，抽出纤细苍白的花葶。',
    },
    habitat: { en: 'Very shallow water', zh: '极浅的水域' },
    swatch: '#67964a',
    place: { type: 'water', depth: [0.05, 0.3] },
    count: 34, variants: 3, scale: [0.8, 1.15],
    build: buildWaterplantain,
  },
  {
    id: 'hosta', family: { en: 'Asparagaceae', zh: '天门冬科' },
    name: { en: 'Hosta', zh: '玉簪' },
    latin: 'Hosta plantaginea',
    note: {
      en: 'Broad ribbed leaves that hold the morning dew. The white funnel flowers smell of lemons.',
      zh: '宽大的叶片有清晰的叶脉，能留住清晨的露水。白色漏斗状花有柠檬香。',
    },
    habitat: { en: 'Damp shade', zh: '湿润的荫处' },
    swatch: '#3f6b3f',
    place: { type: 'meadow', height: [0.35, 1.6], radius: [8, 16] },
    count: 20, variants: 3, scale: [0.85, 1.2],
    build: buildHosta,
  },
  {
    id: 'fern', family: { en: 'Athyriaceae', zh: '蹄盖蕨科' },
    name: { en: 'Lady Fern', zh: '蹄盖蕨' },
    latin: 'Athyrium filix-femina',
    note: {
      en: 'Soft fronds that uncurl like a fiddlehead in spring and shelter everything beneath them.',
      zh: '柔软的蕨叶在春天像卷起的琴头一样展开，为下面的一切遮风挡雨。',
    },
    habitat: { en: 'Woodland edge, damp shade', zh: '林缘湿润荫处' },
    swatch: '#4f7a35',
    place: { type: 'meadow', height: [0.3, 1.4], radius: [7, 15] },
    count: 9, variants: 2, scale: [0.9, 1.2],
    build: buildFern,
  },
  {
    id: 'strawberry', family: { en: 'Rosaceae', zh: '蔷薇科' },
    name: { en: 'Wild Strawberry', zh: '野草莓' },
    latin: 'Fragaria vesca',
    note: {
      en: 'Pale five-petalled flowers, then red fruit held just above the grass where you can reach it.',
      zh: '五瓣淡白的花，之后结出红果，果子就举在草地之上，伸手可及。',
    },
    habitat: { en: 'Dry meadow and banks', zh: '干燥草地与岸边' },
    swatch: '#c0392b',
    place: { type: 'meadow', height: [0.45, 2.4], radius: [6, 22] },
    count: 42, variants: 3, scale: [0.85, 1.2],
    build: buildStrawberry,
  },
  {
    id: 'loosestrife', family: { en: 'Lythraceae', zh: '千屈菜科' },
    name: { en: 'Purple Loosestrife', zh: '千屈菜' },
    latin: 'Lythrum salicaria',
    note: {
      en: 'A spike of magenta stars that glows in the last of the light above the waterline.',
      zh: '一串洋红色的星花，在暮色里仍于水线之上发亮。',
    },
    habitat: { en: 'Wet meadows', zh: '湿草地' },
    swatch: '#9c3b86',
    place: { type: 'shore', height: [0.12, 0.8] },
    count: 34, variants: 3, scale: [0.85, 1.2],
    build: buildLoosestrife,
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
