/**
 * Scattering: where every plant stands, and how it is drawn.
 *
 * Each species gets a few built variants that are drawn as InstancedMesh, so
 * a few hundred individually modelled plants still cost only a handful of
 * draw calls. Every instance gets its own position, yaw, lean, scale and a
 * slight colour drift so nothing looks stamped.
 */
import * as THREE from 'three';
import { terrainHeight, shoreDistance } from '../world/terrain.js';
import { SPECIES } from './species.js';
import { makeRng } from './geometry.js';

const TAU = Math.PI * 2;

/** Species that sit on the water surface rather than on the mud. */
const ANCHOR = {
  waterlily: 'surface',
  lotus: 'surface',
  waterplantain: 'surface',
  arrowhead: 'ground+0.22',
};

/* ------------------------------------------------------------------ */
/* sway                                                                */
/* ------------------------------------------------------------------ */
const swayUniform = { value: 0 };

const SWAY_CHUNK = `
  #include <begin_vertex>
  #ifdef USE_INSTANCING
    float phase = instanceMatrix[3].x * 0.83 + instanceMatrix[3].z * 1.21;
    float s = sin(uTime * 1.25 + phase) * 0.62 + sin(uTime * 2.45 + phase * 1.7) * 0.22;
    float amt = max(transformed.y, 0.0) * 0.030 * s;
    transformed.x += amt;
    transformed.z += amt * 0.72;
  #endif
`;

function patchSway(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = swayUniform;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', SWAY_CHUNK);
  };
  material.customProgramCacheKey = () => 'sway';
}

export function createPlantMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  patchSway(mat);
  return mat;
}

/** A matching depth material so cast shadows follow the sway exactly. */
export function createSwayDepthMaterial() {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  patchSway(mat);
  return mat;
}

export function updateSway(time) {
  swayUniform.value = time;
}

/* ------------------------------------------------------------------ */
/* placement                                                           */
/* ------------------------------------------------------------------ */

/** Find one valid spot for a species, or null. */
function findSpot(sp, rng) {
  const p = sp.place;
  for (let attempt = 0; attempt < 90; attempt++) {
    let x, z;
    if (p.type === 'meadow') {
      x = (rng() - 0.5) * 54;
      z = (rng() - 0.5) * 54;
    } else {
      const th = rng() * TAU;
      const R = 9.4 + 1.75 * Math.sin(3 * th + 0.6) + 1.15 * Math.sin(5 * th + 2.35)
        + 0.72 * Math.sin(7 * th + 4.1) + 0.38 * Math.sin(11 * th + 1.2);
      const f = p.type === 'water'
        ? 0.05 + 0.92 * Math.sqrt(rng())
        : 0.62 + 0.46 * rng();
      const r = R * f;
      x = Math.cos(th) * r;
      z = Math.sin(th) * r;
    }
    const h = terrainHeight(x, z);
    if (p.type === 'water') {
      const depth = -h;
      if (depth < p.depth[0] || depth > p.depth[1]) continue;
      if (shoreDistance(x, z) > 0.97) continue;
    } else {
      if (h < p.height[0] || h > p.height[1]) continue;
      if (p.radius) {
        const d = shoreDistance(x, z);
        if (d < p.radius[0] || d > p.radius[1]) continue;
      }
    }
    return { x, z, h };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* scatter                                                             */
/* ------------------------------------------------------------------ */
export function scatterPlants(scene, seed = 20260101) {
  const rng = makeRng(seed);
  const material = createPlantMaterial();
  const depthMaterial = createSwayDepthMaterial();
  const pickables = [];
  const variantGeometries = new Map();
  const byId = new Map();

  for (const sp of SPECIES) {
    const total = sp.count;
    const variants = Math.max(1, sp.variants);
    const geos = [];
    for (let v = 0; v < variants; v++) geos.push(sp.build(rng));

    // how many of each variant
    const per = new Array(variants).fill(Math.floor(total / variants));
    for (let i = 0; i < total % variants; i++) per[i]++;

    const anchor = ANCHOR[sp.id] || 'ground';
    const meshes = [];

    for (let v = 0; v < variants; v++) {
      const count = per[v];
      if (!count) continue;
      const mesh = new THREE.InstancedMesh(geos[v], material, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = depthMaterial;
      mesh.userData.speciesId = sp.id;
      mesh.name = `${sp.id}-${v}`;

      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      const colour = new THREE.Color();
      const base = new THREE.Color('#ffffff');

      for (let i = 0; i < count; i++) {
        const spot = findSpot(sp, rng);
        if (!spot) { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); continue; }
        const y = anchor === 'surface'
          ? 0.012
          : (anchor.startsWith('ground+') ? spot.h + parseFloat(anchor.slice(6)) : spot.h + 0.01);
        pos.set(spot.x, y, spot.z);

        const s = sp.scale[0] + rng() * (sp.scale[1] - sp.scale[0]);
        scl.set(s, s * (0.94 + rng() * 0.12), s);

        const yaw = rng() * TAU;
        const lean = anchor === 'surface' ? 0 : (rng() - 0.5) * 0.16;
        e.set(lean * Math.cos(yaw), yaw, lean * Math.sin(yaw), 'YXZ');
        q.setFromEuler(e);
        m.compose(pos, q, scl);
        mesh.setMatrixAt(i, m);

        const hue = 0.5 + (rng() - 0.5) * 0.035;
        const sat = 0.85 + (rng() - 0.5) * 0.2;
        const lum = 0.94 + (rng() - 0.5) * 0.13;
        colour.setHSL(hue, sat, lum);
        colour.multiply(base);
        mesh.setColorAt(i, colour);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
      pickables.push(mesh);
      meshes.push(mesh);
    }

    byId.set(sp.id, { species: sp, meshes, variantGeometries: geos });
    variantGeometries.set(sp.id, geos[0]);
  }

  return { pickables, byId, variantGeometries, material, depthMaterial };
}
