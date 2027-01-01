/**
 * The pond surface: a single plane whose shader reads the terrain height map
 * for depth, so shallows, silt and the shoreline fade out exactly where the
 * ground rises — no z-fighting, no hard polygon edge at the waterline.
 */
import * as THREE from 'three';
import { EXTENT, HALF, buildHeightMap } from './terrain.js';

const VERT = /* glsl */`
  uniform float uTime;
  varying vec3 vWorld;
  varying vec2 vRipple;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float d = sin(wp.x * 2.3 + uTime * 1.1) * cos(wp.z * 1.9 - uTime * 0.8);
    wp.y += d * 0.006;
    vWorld = wp.xyz;
    vRipple = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform sampler2D uHeightMap;
  uniform float uExtent;
  uniform float uHalf;
  uniform float uFogDensity;
  uniform vec3 uFogColor;

  varying vec3 vWorld;
  varying vec2 vRipple;

  float waveHeight(vec2 p, float t) {
    float h = 0.0;
    h += sin(p.x * 2.9 + t * 1.05) * 0.30;
    h += sin(p.y * 2.3 - t * 0.85) * 0.26;
    h += sin((p.x + p.y) * 1.55 + t * 1.45) * 0.20;
    h += sin((p.x - p.y * 0.6) * 4.3 - t * 1.9) * 0.17;
    h += sin(p.x * 8.1 + t * 2.6) * 0.11;
    h += sin(p.y * 7.3 - t * 2.1) * 0.10;
    h += sin((p.x * 0.7 + p.y * 1.3) * 13.0 + t * 3.4) * 0.055;
    return h;
  }

  float terrainAt(vec2 p) {
    vec2 uv = (p + uHalf) / uExtent;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 1.0;
    return texture2D(uHeightMap, uv).r;
  }

  void main() {
    float ground = terrainAt(vRipple);
    float depth = -ground;
    if (depth <= 0.012) discard;              // water only exists below the shoreline

    // normal from the analytic ripple field
    float e = 0.07;
    float h  = waveHeight(vRipple, uTime);
    float hx = waveHeight(vRipple + vec2(e, 0.0), uTime);
    float hz = waveHeight(vRipple + vec2(0.0, e), uTime);
    vec3 N = normalize(vec3(-(hx - h) / e * 0.048, 1.0, -(hz - h) / e * 0.048));

    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(dot(V, N), 0.0, 1.0), 4.0);

    vec3 R = reflect(-V, N);
    vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));

    float silt = smoothstep(0.02, 0.50, depth);
    vec3 base = mix(uShallow, uDeep, silt);
    base *= 0.90 + 0.26 * silt;

    vec3 col = mix(base, sky, clamp(0.22 + fres * 0.68, 0.0, 0.92));

    // sun glitter
    vec3 H = normalize(V + uSunDir);
    float spec = pow(max(dot(N, H), 0.0), 430.0);
    col += uSunColor * spec * 3.0;
    float sparkle = smoothstep(0.62, 1.0, waveHeight(vRipple * 5.2, uTime * 1.35) * 0.5 + 0.5);
    col += uSunColor * sparkle * 0.09;

    // shoreline: pale silt rim and a soft foam line
    float rim = smoothstep(0.16, 0.0, depth);
    col = mix(col, uFoam, rim * 0.42);

    float alpha = mix(0.80, 1.0, smoothstep(0.0, 0.42, depth));

    // exponential fog, matched to the scene fog
    float dist = length(cameraPosition - vWorld);
    float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

    gl_FragColor = vec4(col, alpha);
  }
`;

export function buildWater(skyRig) {
  const heightMap = buildHeightMap(320);

  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color('#123c3e') },
    uShallow: { value: new THREE.Color('#6d7d55') },
    uFoam: { value: new THREE.Color('#ded7b8') },
    uSunDir: { value: skyRig.sunDir.clone() },
    uSunColor: { value: skyRig.uniforms.uSunColor.value.clone() },
    uSkyTop: { value: skyRig.uniforms.uTop.value.clone() },
    uSkyHorizon: { value: skyRig.uniforms.uHorizon.value.clone() },
    uHeightMap: { value: heightMap },
    uExtent: { value: EXTENT },
    uHalf: { value: HALF },
    uFogDensity: { value: skyRig.fog.density },
    uFogColor: { value: skyRig.fog.color.clone() },
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const geo = new THREE.PlaneGeometry(EXTENT, EXTENT, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0;
  mesh.renderOrder = 2;
  mesh.name = 'water';

  return {
    mesh,
    uniforms,
    /** Keep the shader in step with the sky when the sun moves. */
    syncWithSky() {
      uniforms.uSunDir.value.copy(skyRig.sunDir);
      uniforms.uSunColor.value.copy(skyRig.uniforms.uSunColor.value);
      uniforms.uSkyTop.value.copy(skyRig.uniforms.uTop.value);
      uniforms.uSkyHorizon.value.copy(skyRig.uniforms.uHorizon.value);
      uniforms.uFogDensity.value = skyRig.fog.density;
      uniforms.uFogColor.value.copy(skyRig.fog.color);
    },
  };
}
