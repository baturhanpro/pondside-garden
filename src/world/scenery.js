/**
 * Scenery that frames the pond: a weeping willow, mossy stones and a
 * half-submerged log. These are not in the field guide — they are the room
 * the plants live in.
 */
import * as THREE from 'three';
import { leaf, tube, xf, assemble } from '../plants/geometry.js';
import { terrainHeight, shoreDistance } from './terrain.js';

const TAU = Math.PI * 2;

function buildWillow(rng) {
  const parts = [];
  const trunkH = 1.5 + rng() * 0.5;
  const lean = (rng() - 0.5) * 0.25;
  parts.push({
    geo: tube({
      points: [[0, 0, 0], [lean * 0.4, trunkH * 0.45, 0], [lean, trunkH, 0]],
      r0: 0.32, r1: 0.17, radial: 9, seg: 10,
    }),
    color: '#5b4a37',
    jitter: 0.08,
  });
  // surface roots
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rng();
    parts.push({
      geo: tube({
        points: [[0, 0.14, 0], [Math.cos(a) * 0.22, 0.03, Math.sin(a) * 0.22], [Math.cos(a) * 0.42, -0.02, Math.sin(a) * 0.42]],
        r0: 0.08, r1: 0.02, radial: 6, seg: 5,
      }),
      color: '#54452f',
      jitter: 0.08,
    });
  }

  const branches = 10 + Math.floor(rng() * 3);
  for (let b = 0; b < branches; b++) {
    const a = (b / branches) * TAU + rng() * 0.35;
    const reach = 1.35 + rng() * 0.7;
    const drop = 0.85 + rng() * 0.7;
    const startY = trunkH * (0.78 + rng() * 0.24);
    const bx = Math.cos(a), bz = Math.sin(a);
    // the limb reaches out and up, then its tip hangs
    const pts = [
      [lean, startY, 0],
      [lean + bx * reach * 0.4, startY + 0.46, bz * reach * 0.4],
      [lean + bx * reach * 0.78, startY + 0.58, bz * reach * 0.78],
      [lean + bx * reach, startY + 0.34, bz * reach],
      [lean + bx * reach * 1.05, startY - drop * 0.6, bz * reach * 1.05],
      [lean + bx * reach * 1.02, startY - drop, bz * reach * 1.02],
    ];
    parts.push({
      geo: tube({ points: pts, r0: 0.085, r1: 0.016, radial: 6, seg: 16 }),
      color: '#63523c',
      jitter: 0.07,
    });

    const limb = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])));

    // weeping shoots hang from the outer half of the limb
    const shoots = 9 + Math.floor(rng() * 5);
    for (let s = 0; s < shoots; s++) {
      const t = 0.24 + (s / shoots) * 0.72 + rng() * 0.06;
      const p = limb.getPointAt(Math.min(t, 0.999));
      const len = 0.7 + rng() * 1.25;
      const out = 0.1 + rng() * 0.22;
      const shootPts = [
        [p.x, p.y, p.z],
        [p.x + bx * out * 0.4, p.y - len * 0.35, p.z + bz * out * 0.4],
        [p.x + bx * out * 0.7, p.y - len * 0.72, p.z + bz * out * 0.7],
        [p.x + bx * out * 0.8, p.y - len, p.z + bz * out * 0.8],
      ];
      parts.push({
        geo: tube({ points: shootPts, r0: 0.014, r1: 0.005, radial: 4, seg: 8 }),
        color: '#6b5a41',
        jitter: 0.07,
      });
      const shoot = new THREE.CatmullRomCurve3(shootPts.map((q) => new THREE.Vector3(q[0], q[1], q[2])));
      const leaves = 14 + Math.floor(rng() * 8);
      for (let i = 0; i < leaves; i++) {
        const lt = 0.08 + (i / leaves) * 0.9;
        const lp = shoot.getPointAt(Math.min(lt, 0.999));
        const g = leaf({
          length: 0.17 + rng() * 0.10, width: 0.030, shape: 'lance',
          cup: 0.35, droop: 0.8, seg: 5, cols: 3,
        });
        parts.push({
          geo: g,
          color: rng() > 0.5 ? '#6f9440' : '#83a351',
          matrix: xf({
            pos: [lp.x + (rng() - 0.5) * 0.09, lp.y, lp.z + (rng() - 0.5) * 0.09],
            rot: [Math.PI * (0.92 + rng() * 0.16), rng() * TAU, (rng() - 0.5) * 0.6],
          }),
          jitter: 0.1,
        });
      }
    }
  }
  return assemble(parts);
}

function buildRock(rng) {
  const g = new THREE.IcosahedronGeometry(0.5, 1);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.72 + 0.5 * Math.abs(Math.sin(v.x * 5.1 + v.y * 3.3 + v.z * 4.7 + rng() * 0.4));
    v.multiplyScalar(k);
    v.y *= 0.72;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function buildGrassTuft(rng) {
  const parts = [];
  const blades = 5 + Math.floor(rng() * 4);
  for (let i = 0; i < blades; i++) {
    const a = rng() * TAU;
    const len = 0.16 + rng() * 0.28;
    const g = leaf({
      length: len, width: 0.014, shape: 'strap', cup: 0.5, droop: len * 1.1,
      rib: 1.0, seg: 4, cols: 2, twist: (rng() - 0.5) * 1.3,
    });
    parts.push({
      geo: g,
      color: rng() > 0.5 ? '#6d9440' : '#87a756',
      matrix: xf({
        pos: [(rng() - 0.5) * 0.07, 0, (rng() - 0.5) * 0.07],
        rot: [0.3 + rng() * 0.55, a, 0],
      }),
      jitter: 0.11,
    });
  }
  return assemble(parts);
}

export function buildScenery(scene, rng, plantMaterial) {
  const group = new THREE.Group();
  group.name = 'scenery';

  // willows on the bank, away from the open water
  const willowGeo = buildWillow(rng);
  const willowMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
  });
  const willowSpots = [
    { x: -12.4, z: 9.2, s: 1.18 },
    { x: 14.6, z: -6.4, s: 0.98 },
    { x: -15.8, z: -10.2, s: 0.88 },
  ];
  for (const w of willowSpots) {
    const m = new THREE.Mesh(willowGeo, willowMat);
    m.position.set(w.x, terrainHeight(w.x, w.z) - 0.05, w.z);
    m.scale.setScalar(w.s);
    m.rotation.y = rng() * TAU;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // stones
  const rockGeo = buildRock(rng);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8b8779', roughness: 0.95, metalness: 0, flatShading: true });
  for (let i = 0; i < 22; i++) {
    const a = rng() * TAU;
    const d = 0.85 + rng() * 1.5;
    const R = 9.4 + 1.75 * Math.sin(3 * a + 0.6) + 1.15 * Math.sin(5 * a + 2.35) + 0.72 * Math.sin(7 * a + 4.1);
    const x = Math.cos(a) * R * d;
    const z = Math.sin(a) * R * d;
    const m = new THREE.Mesh(rockGeo, rockMat);
    const s = 0.22 + rng() * 0.5;
    m.scale.set(s, s * (0.6 + rng() * 0.3), s * (0.8 + rng() * 0.4));
    m.position.set(x, terrainHeight(x, z) + s * 0.18, z);
    m.rotation.set(rng() * 0.4, rng() * TAU, rng() * 0.4);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // a fallen log lying in the shallows
  const log = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.21, 3.2, 9, 1),
    new THREE.MeshStandardMaterial({ color: '#6b5b46', roughness: 0.95, metalness: 0 }),
  );
  log.position.set(-4.6, 0.06, -8.2);
  log.rotation.set(0.06, 0.9, 0.1);
  log.castShadow = true;
  log.receiveShadow = true;
  group.add(log);

  // meadow grass, so the ground is not a flat green sheet
  if (plantMaterial) {
    const tuftGeo = buildGrassTuft(rng);
    const COUNT = 1600;
    const tufts = new THREE.InstancedMesh(tuftGeo, plantMaterial, COUNT);
    tufts.castShadow = false;
    tufts.receiveShadow = true;
    tufts.name = 'meadow-grass';
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      let x = 0, z = 0, h = -9;
      for (let attempt = 0; attempt < 12; attempt++) {
        x = (rng() - 0.5) * 62;
        z = (rng() - 0.5) * 62;
        h = terrainHeight(x, z);
        if (h > 0.34) break;
      }
      if (h <= 0.34) { m.makeScale(0, 0, 0); tufts.setMatrixAt(i, m); continue; }
      const s = 0.7 + rng() * 0.9;
      pos.set(x, h - 0.01, z);
      scl.set(s, s * (0.85 + rng() * 0.4), s);
      e.set((rng() - 0.5) * 0.2, rng() * TAU, (rng() - 0.5) * 0.2, 'YXZ');
      q.setFromEuler(e);
      m.compose(pos, q, scl);
      tufts.setMatrixAt(i, m);
      col.setHSL(0.24 + (rng() - 0.5) * 0.05, 0.42 + rng() * 0.2, 0.6 + (rng() - 0.5) * 0.18);
      tufts.setColorAt(i, col);
    }
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    tufts.computeBoundingSphere();
    group.add(tufts);
  }

  scene.add(group);
  return group;
}
