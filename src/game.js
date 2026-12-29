// Game mode: a race against the clock through the real city. Each beacon adds time and moves on, energy cells refill the rocket and
// score more when taken quickly one after another, and felled buildings count too. Downloaded only when somebody starts a game.
import * as THREE from 'three';

const START = 90, CELLS = 12, WARM = 6, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clock = s => { s = Math.max(0, Math.ceil(s)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };

export class Game {
  // w: { scene, bot, robot, city(), stats(), toast, sound, show(rows), end(result), store }
  constructor(w) {
    this.w = w; this.on = false; this.over = false; this.group = new THREE.Group(); this.cells = [];
    const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false });
    this.beacon = new THREE.Group(); this.beacon.add(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 400, 32, 1, true).translate(0, 180, 0), glow('#ffc81e', .3)), new THREE.Mesh(new THREE.TorusGeometry(12, 1.2, 8, 40).rotateX(Math.PI / 2).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ color: '#dc2f28' })));
    const core = new THREE.OctahedronGeometry(2.6).scale(1, 1.4, 1), coreM = new THREE.MeshStandardMaterial({ color: '#7fe9ff', emissive: '#27b7e0', emissiveIntensity: 1.3, roughness: .25, flatShading: true }), ring = new THREE.TorusGeometry(4.6, .32, 8, 40), ringM = new THREE.MeshBasicMaterial({ color: '#ffffff' }), halo = new THREE.SphereGeometry(4.2, 20, 14), haloM = glow('#7fe9ff', .22);
    this.make = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(core, coreM), new THREE.Mesh(ring, ringM), new THREE.Mesh(halo, haloM)); return g; };
    this.group.add(this.beacon);
  }
  start() {
    Object.assign(this, { on: true, over: false, left: START, score: 0, beacons: 0, got: 0, felled: 0, combo: 0, warm: 0, beep: 11, t: 0 }); this.w.bot.fuel = 1; this.move(); this.w.toast('Go!'); this.show();
  }
  stop() { this.on = false; this.w.scene.remove(this.group); }
  // lays everything out again around the robot, on a new start or in the next area
  move() { this.w.scene.add(this.group); this.setBeacon(); for (const c of this.cells) this.group.remove(c); this.cells = []; for (let i = 0; i < CELLS; i++) this.addCell(i < 4); }
  setBeacon() {
    const { bot } = this.w, C = this.w.city(), W = C.data.w - 45, D = C.data.d - 45; let p = null;
    for (const far of [1, .75, .5, .3]) for (let i = 0; i < 40 && !p; i++) { const a = Math.random() * 6.283, R = (170 + Math.random() * 80) * far, x = bot.x + Math.cos(a) * R, z = bot.z + Math.sin(a) * R; if (Math.abs(x) < W && Math.abs(z) < D && !C.wet(x, z) && !C.touch(x, z, 14).length) p = { x, z }; }
    p ||= { x: clamp(bot.x + (bot.x > 0 ? -120 : 120), -W, W), z: clamp(bot.z, -D, D) }; this.beacon.position.set(p.x, C.floor(p.x, p.z), p.z);
    // cells left far behind come back along the way to the new beacon
    for (const c of [...this.cells]) if (Math.hypot(c.position.x - bot.x, c.position.z - bot.z) > 150) { this.group.remove(c); this.cells.splice(this.cells.indexOf(c), 1); this.addCell(true); }
  }
  // cells sit in the streets, on roofs the robot can reach and, for robots that fly, up in the air
  addCell(way) {
    const { bot } = this.w, C = this.w.city(), W = C.data.w - 30, D = C.data.d - 30, st = this.w.stats(), reach = st.fly ? 150 : st.jump ** 2 / 48; let p = null;
    for (let i = 0; i < 60 && !p; i++) {
      const a = Math.random() * 6.283, R = way && i < 30 ? 14 : 45 + Math.random() * 190, k = way && i < 30 ? .2 + Math.random() * .7 : 0, x = bot.x + (this.beacon.position.x - bot.x) * k + Math.cos(a) * R, z = bot.z + (this.beacon.position.z - bot.z) * k + Math.sin(a) * R; if (Math.abs(x) > W || Math.abs(z) > D || this.cells.some(c => Math.hypot(c.position.x - x, c.position.z - z) < 28)) continue;
      const g = C.floor(x, z), b = C.at(x, z); if (b) { if (b.h - g < reach) p = [x, b.h + 8, z]; } else if (st.fly && Math.random() < .3) p = [x, g + 30 + Math.random() * 60, z]; else if (!C.wet(x, z) && !C.touch(x, z, 5).length) p = [x, g + 8, z];
    }
    if (!p) return; const c = this.make(); c.position.set(...p); c.userData.y = p[1]; c.rotation.y = Math.random() * 6; this.group.add(c); this.cells.push(c);
  }
  fell(b) { if (!this.on || this.over) return; this.felled++; this.score += 20; if (b === this.w.city().tallest) { this.score += 500; this.w.toast('Tallest tower down: +500'); } this.dirty = true; }
  step(dt, view) {
    if (!this.on) return; const { bot, robot, toast, sound } = this.w; this.t += dt;
    for (const c of this.cells) { c.rotation.y += dt * 1.4; c.position.y = c.userData.y + Math.sin(this.t * 2 + c.position.x) * .8; }
    if (this.over) return; const H = robot.d.height, B = this.beacon.position, dx = B.x - bot.x, dz = B.z - bot.z, far = Math.hypot(dx, dz);
    this.left -= dt; this.warm = Math.max(0, this.warm - dt); if (!this.warm) this.combo = 0;
    for (const c of [...this.cells]) if (Math.hypot(c.position.x - bot.x, c.position.z - bot.z) < robot.radius + 6 && c.position.y > bot.y - 6 && c.position.y < bot.y + H + 8) {
      this.combo = Math.min(5, this.combo + 1); this.warm = WARM; this.got++; const n = 50 * this.combo; this.score += n; bot.fuel = Math.min(1, bot.fuel + .35); this.group.remove(c); this.cells.splice(this.cells.indexOf(c), 1); this.addCell(); toast(this.combo > 1 ? `+${n}, ${this.combo} in a row` : `+${n}`, 900); sound(.25, 4000, .25, [520 + this.combo * 90, 1040 + this.combo * 90, 'triangle']); this.dirty = true;
    }
    if (far < 18 + robot.radius) { this.beacons++; const s = Math.max(5, 16 - this.beacons); this.left += s; this.score += 200; toast(`Beacon: +200 and ${s} seconds`); sound(.35, 3000, .4, [330, 880, 'triangle']); this.setBeacon(); this.dirty = true; }
    if (this.left <= 10 && Math.ceil(this.left) < this.beep) { this.beep = Math.ceil(this.left); sound(.2, 2500, .12, [700, 660, 'square']); } else if (this.left > 10) this.beep = 11;
    // which way the beacon is, seen from the camera: 0 is straight ahead, positive is to the right
    this.turn = Math.atan2(-dx * -Math.cos(view.yaw) + dz * -Math.sin(view.yaw), -dx * Math.sin(view.yaw) - dz * Math.cos(view.yaw)); this.far = far;
    if (this.left <= 0) return this.finish(); if (this.dirty || !(this.next > this.t)) { this.next = this.t + .1; this.dirty = false; this.show(); }
  }
  show() { this.w.show({ time: clock(this.left), low: this.left <= 10, score: this.score, far: Math.round(this.far || 0), turn: this.turn || 0, beacons: this.beacons, got: this.got, felled: this.felled }); }
  finish() { this.over = true; this.left = 0; this.show(); const old = this.w.store.get('mw-best') || 0, best = Math.max(old, this.score); this.w.store.set('mw-best', best); this.w.sound(.5, 1200, .8, [440, 160, 'triangle']); this.w.end({ score: this.score, best, record: this.score > old, beacons: this.beacons, got: this.got, felled: this.felled }); }
}
