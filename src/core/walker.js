/**
 * Walking mode: a first-person ramble along the bank.
 *
 * The camera stands on the terrain, cannot walk into deep water, and looks
 * around by dragging. Works with a keyboard on a desktop and with an on-screen
 * stick on a phone.
 */
import * as THREE from 'three';
import { terrainHeight } from '../world/terrain.js';

const EYE = 1.45;
const MAX_WALK_DEPTH = -0.42;   // refuse to wade deeper than this
const SPEED = 2.5;
const RUN_SPEED = 5.0;

export class Walker {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.enabled = false;
    this.yaw = 0;
    this.pitch = -0.05;
    this.position = new THREE.Vector3(0, 0, 12);
    this.keys = Object.create(null);
    this.stick = { x: 0, y: 0 };
    this.lookPointer = null;
    this.lookMoved = 0;
    this.onTap = null;
    this.bind();
  }

  bind() {
    this._down = (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.42) return; // stick area
      this.lookPointer = e.pointerId;
      this.lookMoved = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      try { this.dom.setPointerCapture?.(e.pointerId); } catch (err) { /* pointer already gone */ }
    };
    this._move = (e) => {
      if (!this.enabled || this.lookPointer !== e.pointerId) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.lookMoved += Math.abs(dx) + Math.abs(dy);
      this.yaw -= dx * 0.0042;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0036, -1.05, 0.85);
    };
    this._up = (e) => {
      if (this.lookPointer !== e.pointerId) return;
      this.lookPointer = null;
      if (this.lookMoved < 8 && this.onTap) this.onTap(e);
    };
    this.dom.addEventListener('pointerdown', this._down);
    this.dom.addEventListener('pointermove', this._move);
    this.dom.addEventListener('pointerup', this._up);
    this.dom.addEventListener('pointercancel', this._up);

    this._keydown = (e) => {
      const k = (e.key || '').toLowerCase();
      this.keys[k] = true;
    };
    this._keyup = (e) => {
      this.keys[(e.key || '').toLowerCase()] = false;
    };
    window.addEventListener('keydown', this._keydown);
    window.addEventListener('keyup', this._keyup);
    window.addEventListener('blur', () => { for (const k in this.keys) this.keys[k] = false; });
  }

  setStick(x, y) {
    this.stick.x = x;
    this.stick.y = y;
  }

  enable() {
    this.enabled = true;
    // start from wherever the orbit camera was, snapped onto the ground
    const p = this.camera.position;
    this.position.set(p.x, 0, p.z);

    // if that spot is over deep water, walk out to the nearest bank
    const out = new THREE.Vector2(this.position.x, this.position.z);
    if (out.lengthSq() < 0.04) out.set(0, 1);
    out.normalize();
    for (let d = 0; d < 34; d += 0.3) {
      const x = this.position.x + out.x * d;
      const z = this.position.z + out.y * d;
      if (terrainHeight(x, z) > -0.26) {
        this.position.x = x;
        this.position.z = z;
        break;
      }
    }

    const h = terrainHeight(this.position.x, this.position.z);
    this.position.y = Math.max(h, -0.25) + EYE;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)), -1.0, 0.7);
    this.apply();
  }

  disable() {
    this.enabled = false;
    this.lookPointer = null;
  }

  /** Movement input in local space: x = strafe, y = forward. */
  inputVector() {
    let x = 0, y = 0;
    if (this.keys['w'] || this.keys['arrowup']) y += 1;
    if (this.keys['s'] || this.keys['arrowdown']) y -= 1;
    if (this.keys['a'] || this.keys['arrowleft']) x -= 1;
    if (this.keys['d'] || this.keys['arrowright']) x += 1;
    x += this.stick.x;
    y += -this.stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  update(dt) {
    if (!this.enabled) return;
    const { x, y } = this.inputVector();
    const running = this.keys['shift'];
    const speed = running ? RUN_SPEED : SPEED;

    if (x || y) {
      // camera basis at this yaw: right = (cos, -sin), forward = (-sin, -cos)
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const dx = (x * cos - y * sin) * speed * dt;
      const dz = (-x * sin - y * cos) * speed * dt;
      this.tryMove(dx, dz);
    }

    const h = terrainHeight(this.position.x, this.position.z);
    const ground = Math.max(h, -0.25) + EYE;
    this.position.y += (ground - this.position.y) * Math.min(1, dt * 9);
    this.apply();
  }

  /** Move, refusing any step that would take us into deep water. */
  tryMove(dx, dz) {
    const p = this.position;
    const tryPos = (nx, nz) => {
      if (terrainHeight(nx, nz) < MAX_WALK_DEPTH) return false;
      p.x = nx; p.z = nz;
      return true;
    };
    if (tryPos(p.x + dx, p.z + dz)) return;
    if (tryPos(p.x + dx, p.z)) return;
    if (tryPos(p.x, p.z + dz)) return;
  }

  apply() {
    this.camera.position.copy(this.position);
    const e = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(e);
  }
}
