/**
 * The cinematic tour: a slow, authored camera path around the pond with
 * captions in the visitor's language.
 */
import * as THREE from 'three';

const EASE = (t) => t * t * (3 - 2 * t);

export const TOUR_STOPS = [
  { pos: [15.5, 3.4, 13.5], target: [3.0, 0.7, 4.5], dur: 8.5 },
  { pos: [6.2, 0.95, 8.9], target: [0.8, 0.45, 5.6], dur: 7.5 },
  { pos: [-1.8, 1.25, 4.6], target: [-4.2, 0.15, 0.8], dur: 7.5 },
  { pos: [-10.4, 2.35, 8.9], target: [-11.2, 0.9, 6.4], dur: 7.5 },
  { pos: [6.6, 1.05, -9.8], target: [8.6, 0.55, -7.2], dur: 7.5 },
  { pos: [0.5, 7.6, 17.5], target: [0.0, 0.35, 0.0], dur: 10 },
];

export class Tour {
  constructor({ onCaption, onProgress, onEnd } = {}) {
    this.onCaption = onCaption || (() => {});
    this.onProgress = onProgress || (() => {});
    this.onEnd = onEnd || (() => {});
    this.active = false;
    this.time = 0;
    this.stopIndex = -1;

    this.posCurve = new THREE.CatmullRomCurve3(
      TOUR_STOPS.map((s) => new THREE.Vector3(...s.pos)), false, 'catmullrom', 0.4,
    );
    this.targetCurve = new THREE.CatmullRomCurve3(
      TOUR_STOPS.map((s) => new THREE.Vector3(...s.target)), false, 'catmullrom', 0.4,
    );
    this.total = TOUR_STOPS.reduce((a, s) => a + s.dur, 0);
  }

  start() {
    this.active = true;
    this.time = 0;
    this.stopIndex = -1;
    this.onProgress(0);
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.onCaption(null);
    this.onProgress(0);
    this.onEnd();
  }

  /** Advances the tour; returns the camera position/target to apply. */
  update(dt, camera) {
    if (!this.active) return false;
    this.time += dt;

    let acc = 0;
    let seg = 0;
    let local = 0;
    for (let i = 0; i < TOUR_STOPS.length; i++) {
      if (this.time < acc + TOUR_STOPS[i].dur || i === TOUR_STOPS.length - 1) {
        seg = i;
        local = THREE.MathUtils.clamp((this.time - acc) / TOUR_STOPS[i].dur, 0, 1);
        break;
      }
      acc += TOUR_STOPS[i].dur;
    }

    const n = TOUR_STOPS.length;
    const u0 = seg / (n - 1);
    const u1 = (seg + 1) / (n - 1);
    const u = u0 + (u1 - u0) * EASE(local);

    const pos = this.posCurve.getPoint(u);
    const target = this.targetCurve.getPoint(u);

    // a slow drift so the shot never feels locked to a rail
    const drift = Math.sin(this.time * 0.31) * 0.06;
    pos.x += drift;
    pos.y += Math.sin(this.time * 0.23 + 1.1) * 0.04;

    camera.position.copy(pos);
    camera.lookAt(target);

    this.onProgress(THREE.MathUtils.clamp(this.time / this.total, 0, 1));

    if (seg !== this.stopIndex) {
      this.stopIndex = seg;
      this.onCaption(seg + 1);
    }

    if (this.time >= this.total) {
      this.active = false;
      this.onCaption(null);
      this.onProgress(0);
      this.onEnd();
    }
    return true;
  }
}
