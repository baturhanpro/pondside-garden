/**
 * Natural light: a gradient sky dome with a real sun disc, a directional sun
 * that casts the shadows, hemisphere bounce, and an image-based light
 * regenerated from the sky whenever the sun moves.
 */
import * as THREE from 'three';

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */`
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;

  void main() {
    vec3 dir = normalize(vDir);
    float up = clamp(dir.y, -1.0, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(clamp(up, 0.0, 1.0), 0.48));
    col = mix(uGround, col, smoothstep(-0.10, 0.05, up));

    float d = max(dot(dir, uSunDir), 0.0);
    col += uSunColor * pow(d, 3200.0) * 8.0;   // the disc itself
    col += uSunColor * pow(d, 14.0) * 0.34;    // tight glow
    col += uSunColor * pow(d, 2.4) * 0.12;     // wide haze

    // faint banding of high cloud so the dome is not a plain ramp
    float band = sin(dir.x * 3.1 + dir.z * 2.3) * 0.5 + 0.5;
    col += vec3(0.035, 0.030, 0.024) * band * smoothstep(0.0, 0.5, up);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ELEVATION_KEYS = [
  [6, 1.5], [8, 12], [10, 30], [12, 56], [14, 42], [16, 24],
  [17, 11.5], [18, 5.5], [19, 1.0], [20, -3],
];

function lerpKeys(keys, h) {
  if (h <= keys[0][0]) return keys[0][1];
  if (h >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [h0, v0] = keys[i], [h1, v1] = keys[i + 1];
    if (h >= h0 && h <= h1) {
      const t = (h - h0) / (h1 - h0);
      return v0 + (v1 - v0) * (t * t * (3 - 2 * t));
    }
  }
  return 0;
}

export class SkyRig {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.hour = 17.1;
    // sun sits low and behind the pond, so the default view looks into the light
    this.azimuth = 3.78;

    this.uniforms = {
      uTop: { value: new THREE.Color('#2f5f96') },
      uHorizon: { value: new THREE.Color('#f0c48d') },
      uGround: { value: new THREE.Color('#4a4132') },
      uSunColor: { value: new THREE.Color('#ffd9a0') },
      uSunDir: { value: new THREE.Vector3(0, 0.3, -1) },
    };

    const skyGeo = new THREE.SphereGeometry(240, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: true,
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.sky.renderOrder = -1000;
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    this.sun = new THREE.DirectionalLight('#ffdcae', 3.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -24; cam.right = 24; cam.top = 24; cam.bottom = -24;
    cam.near = 0.5; cam.far = 120;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 2.2;
    this.sun.target.position.set(0, 0, 0);
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight('#9fc4ec', '#4e452f', 0.7);
    scene.add(this.hemi);

    this.ambient = new THREE.AmbientLight('#c9d6e8', 0.16);
    scene.add(this.ambient);

    this.fog = new THREE.FogExp2('#e3bb8c', 0.011);
    scene.fog = this.fog;

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
    this.envCanvas = document.createElement('canvas');
    this.envCanvas.width = 128;
    this.envCanvas.height = 64;
    this.envTex = null;
    this.envRT = null;

    this.setHour(this.hour);
  }

  /** Recompute the sun position, colours, fog and image-based light. */
  setHour(hour) {
    this.hour = hour;
    const elevDeg = lerpKeys(ELEVATION_KEYS, hour);
    const elev = THREE.MathUtils.degToRad(elevDeg);
    const az = this.azimuth;
    const dir = new THREE.Vector3(
      Math.cos(elev) * Math.sin(az),
      Math.sin(elev),
      Math.cos(elev) * Math.cos(az),
    ).normalize();
    this.sunDir = dir;
    this.uniforms.uSunDir.value.copy(dir);

    // warm at the horizon, neutral white at noon
    const low = THREE.MathUtils.clamp(1 - elevDeg / 30, 0, 1);
    const sunCol = new THREE.Color('#fff2dc').lerp(new THREE.Color('#ff9d4d'), low * 0.85);
    this.uniforms.uSunColor.value.copy(sunCol);
    this.uniforms.uTop.value.set('#3a72b4').lerp(new THREE.Color('#1b4a86'), low * 0.5);
    this.uniforms.uHorizon.value.set('#f6d3a4').lerp(new THREE.Color('#f0a262'), low * 0.6);
    this.uniforms.uGround.value.set('#6a5a3c');

    this.sun.color.copy(sunCol);
    this.sun.intensity = THREE.MathUtils.clamp(1.6 + 2.1 * Math.sin(elev), 0.9, 3.8);
    this.sun.position.copy(dir).multiplyScalar(46);
    this.sun.position.y = Math.max(3.5, this.sun.position.y);
    this.sun.shadow.needsUpdate = true;

    this.hemi.color.copy(this.uniforms.uTop.value).lerp(new THREE.Color('#ffffff'), 0.4);
    this.hemi.groundColor.set('#6a5c3a');
    this.hemi.intensity = 0.6 + 0.45 * (1 - low);

    this.ambient.intensity = 0.24;

    this.fog.color.copy(this.uniforms.uHorizon.value).lerp(new THREE.Color('#cdb79a'), 0.4);
    this.fog.density = 0.0075 + 0.004 * low;

    this.updateEnvironment();
  }

  /** Draw a small equirectangular sky and turn it into an IBL environment. */
  updateEnvironment() {
    const ctx = this.envCanvas.getContext('2d');
    const W = this.envCanvas.width, H = this.envCanvas.height;
    const top = this.uniforms.uTop.value, hor = this.uniforms.uHorizon.value;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `#${top.getHexString()}`);
    g.addColorStop(0.46, `#${hor.getHexString()}`);
    g.addColorStop(0.54, `#${this.uniforms.uGround.value.getHexString()}`);
    g.addColorStop(1, `#${this.uniforms.uGround.value.getHexString()}`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // sun blob at the right equirect position
    const u = (Math.atan2(this.sunDir.x, -this.sunDir.z) / (Math.PI * 2) + 0.5) % 1;
    const v = 0.5 - Math.asin(THREE.MathUtils.clamp(this.sunDir.y, -1, 1)) / Math.PI;
    const sx = u * W, sy = v * H;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 26);
    const sun = this.uniforms.uSunColor.value;
    sg.addColorStop(0, `rgba(255,255,255,1)`);
    sg.addColorStop(0.16, `rgba(${Math.round(sun.r * 255)},${Math.round(sun.g * 255)},${Math.round(sun.b * 255)},0.95)`);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);

    if (!this.envTex) {
      this.envTex = new THREE.CanvasTexture(this.envCanvas);
      this.envTex.mapping = THREE.EquirectangularReflectionMapping;
      this.envTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      this.envTex.needsUpdate = true;
    }
    const rt = this.pmrem.fromEquirectangular(this.envTex);
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.75;
  }

  dispose() {
    this.pmrem.dispose();
    if (this.envRT) this.envRT.dispose();
  }
}
