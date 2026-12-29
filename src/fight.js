// Fight mode: a rival robot, built from the same parts as yours, hunts you through the real city. It walks, flies, breaks what blocks its
// way, strikes up close and charges its beam from afar. Every rival you beat is followed by a stronger one. Downloaded on the first fight.
import * as THREE from 'three';
import { Robot, PARTS, PAINTS, DEFAULT, stats } from './robot.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new THREE.Vector3(x, y, z), any = a => a[Math.random() * a.length | 0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const CHARGE = .6;                                     // seconds a rival's beam glows before it fires, the time to get out of the way

export class Fight {
  // w: { scene, bot, robot, city(), stats(), name(), paint(), toast, sound, shake(n), fx, show(state), end(result), store }
  constructor(w) { this.w = w; this.on = false; this.round = 1; this.bots = new Robot(); this.r = {}; this.bots.onStep = () => { const { r } = this; this.w.sound(.12, 300, .3); this.w.fx.dust(r.x, r.y, r.z, 1, this.bots.S * 1.4); }; }
  design() {
    const H = this.w.robot.d.height, paints = PAINTS.filter(p => p.c[1] !== this.w.paint()[1]), pick = k => any(PARTS[k]).id;
    return { ...structuredClone(DEFAULT), name: any(['Kaiju', 'Onyx', 'Viper', 'Magma', 'Titan', 'Raptor', 'Orochi', 'Havoc']) + ' ' + any(['Prime', 'Zero', 'Nine', 'Rex', 'Omega']), head: pick('head'), body: pick('body'), armL: 'cannon', armR: any(['fist', 'drill', 'claw']), legs: any(['pillar', 'sprinter', 'stomper']), back: any(['thrusters', 'wings']), paint: [...any(paints).c], height: Math.round(clamp(H * (.92 + Math.random() * .16) + this.round * .4, 10, 60)) };
  }
  start(next, view) {
    const { scene, bot, toast } = this.w; if (next || !this.d) this.d = this.design(); this.bots.fall = {}; this.bots.build(this.d); this.st = stats(this.d); scene.add(this.bots.root); this.bots.root.rotation.order = 'YXZ'; this.w.robot.root.rotation.order = 'YXZ';
    const p = this.spot(); this.r = { x: p.x, z: p.z, y: this.w.city().floor(p.x, p.z), vx: 0, vz: 0, vy: 0, yaw: Math.atan2(bot.x - p.x, bot.z - p.z), ground: true, fuel: 1, crouch: 0, down: 0 };
    Object.assign(this, { on: true, done: 0, hp: 100, foe: 100, cd: 2, plan: 0, side: 1, want: 60, stuck: 0, charge: 0, blows: [], t: 0, next: 0, glow: 0, flash: 0, look: 0, side0: .3 }); bot.down = 0; bot.fuel = 1; bot.yaw = Math.atan2(p.x - bot.x, p.z - bot.z); if (view) { const yaw = this.view(Math.atan2(p.z - bot.z, p.x - bot.x)) - .3; view.pitch = .22; view.dist = this.w.robot.d.height * 3; view.yaw = yaw + (this.side0 = this.swing(yaw, view.dist, .22)); view.hand = 0; } toast(`Round ${this.round}: ${this.d.name}`, 2200); this.show();
  }
  stop() { if (!this.on) return; this.on = false; this.w.scene.remove(this.bots.root); this.w.bot.down = 0; this.w.robot.root.rotation.x = 0; this.light(this.w.robot, 0); this.light(this.bots, 0); }
  // where the camera sits for a rival in direction a: behind you and a little to the side, so your own robot does not hide it
  view(a) { return Math.atan2(-Math.cos(a), -Math.sin(a)) + .3; }
  // how far the camera must swing round so that no building stands between it and you, nor between it and the rival
  swing(yaw, dist, pitch) {
    const { bot, robot } = this.w, C = this.w.city(), o = V(bot.x, bot.y + robot.d.height * .74, bot.z), t = V(this.r.x, this.r.y + this.d.height * (this.r.down ? .2 : .6), this.r.z), c = Math.cos(pitch); let best = [-1e9, .3];
    for (const a of [.3, -.3, .6, -.6, .95, -.95, 1.35, -1.35]) { const D = V(Math.sin(yaw + a) * c, Math.sin(pitch), Math.cos(yaw + a) * c), free = Math.min(dist, C.ray(o, D, dist).t), cam = o.clone().addScaledVector(D, free), L = cam.distanceTo(t), seen = Math.min(1, (C.ray(cam, t.clone().sub(cam).normalize(), L).t + 6) / L), v = free / dist * 2 + seen * 1.4 - Math.abs(a) * .55 + (Math.abs(a - this.side0) < .01 ? .35 : 0); if (v > best[0]) best = [v, a]; }
    return best[1];
  }
  // somewhere open, a short walk away and preferably in plain sight, with room for the camera behind you
  spot() {
    const { bot, robot } = this.w, C = this.w.city(), W = C.data.w - 40, D = C.data.d - 40; let best = [-1e9, null];
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, R = 60 + Math.random() * 70, x = bot.x + Math.cos(a) * R, z = bot.z + Math.sin(a) * R; if (Math.abs(x) > W || Math.abs(z) > D || C.wet(x, z) || C.touch(x, z, this.bots.radius + 2).length) continue; const o = V(bot.x, bot.y + robot.d.height * .7, bot.z), t = V(x, C.floor(x, z) + this.d.height * .7, z), L = o.distanceTo(t), s = (C.ray(o, t.clone().sub(o).normalize(), L).t >= L - 3 ? 60 : 0) + Math.min(75, C.ray(o, V(Math.sin(this.view(a)), .25, Math.cos(this.view(a))).normalize(), 75).t) - Math.abs(R - 90) * .3; if (s > best[0]) best = [s, { x, z }]; }
    return best[1] || { x: clamp(bot.x + (bot.x > 0 ? -70 : 70), -W, W), z: clamp(bot.z, -D, D) };
  }
  light(rob, k, col = '#ff3b20') { for (const m of ['a', 'b', 'c', 'y', 'k', 's']) { rob.mat[m].emissive.set(col); rob.mat[m].emissiveIntensity = k; } }
  // is this point, with some room, inside a robot? A robot counts as an upright column
  inside(p, room, b, rob) { return Math.hypot(p.x - b.x, p.z - b.z) < rob.radius + room && p.y > b.y - 3 && p.y < b.y + rob.d.height + 3; }
  // how far along a ray a robot is met, or null
  meet(o, D, b, rob) { const fx = b.x - o.x, fz = b.z - o.z, h = Math.hypot(D.x, D.z) || 1e-6, t = (fx * D.x + fz * D.z) / (h * h); if (t < 0) return null; const q = o.clone().addScaledVector(D, t); return this.inside(q, 0, b, rob) ? t : null; }
  /* ---------- your attacks ---------- */
  // a beam fired roughly at the rival is steered onto it
  aim(o, D) { if (!this.on || this.done) return D; const { r } = this, T = V(r.x, r.y + this.d.height * .58, r.z).sub(o).normalize(), a = Math.abs(wrap(Math.atan2(T.x, T.z) - Math.atan2(D.x, D.z))); return a < .5 ? T : D; }
  // returns the distance at which your beam strikes the rival, before anything else at distance t
  beam(o, D, t, hit) { if (!this.on || this.done) return null; const q = this.meet(o, D, this.r, this.bots); if (q === null || q > t) return null; this.hurt(1.4 * clamp(hit / 75, .6, 2), D, 5); return q; }
  punch(p, room, hit) { if (!this.on || this.done || !this.inside(p, room, this.r, this.bots)) return; const { r } = this, { bot } = this.w; this.hurt(3 * clamp(hit / 85, .6, 1.9), V(r.x - bot.x, 0, r.z - bot.z).normalize(), 17); this.w.sound(.8, 1800, .4, [130, 45]); }
  hurt(n, D, push) { const { r, w } = this; this.foe = Math.max(0, this.foe - n / (1 + (this.round - 1) * .16)); this.glow = 1; r.vx += D.x * push; r.vz += D.z * push; w.shake(.25); w.fx.dust(r.x, r.y + this.d.height * .55, r.z, 3, 4); if (this.foe <= 0) this.finish(true); }
  /* ---------- its attacks ---------- */
  struck(n, D, push) { const { bot, robot, shake, fx, sound } = this.w; if (this.done) return; this.hp = Math.max(0, this.hp - n * (1 + (this.round - 1) * .1)); this.flash = 1; bot.vx += D.x * push; bot.vz += D.z * push; shake(.6); sound(.8, 1300, .5, [110, 40]); fx.dust(bot.x, bot.y + robot.d.height * .55, bot.z, 4, 5); if (this.hp <= 0) this.finish(false); }
  finish(won) { const { bot, sound, toast, shake, store } = this.w; this.done = 1e-6; this.won = won; this.charge = 0; this.blows = []; (won ? this.r : bot).down = 1e-6; toast('Knockout!', 2200); sound(1, 900, 1.4, [90, 26]); shake(1); if (won) store.set('mw-rival', Math.max(store.get('mw-rival') || 0, this.round)); }
  step(dt, view, steer) {
    if (!this.on) return; const { bot, robot, fx, sound } = this.w, { r } = this, C = this.w.city(), H = this.d.height, st = this.st; this.t += dt; const dx = bot.x - r.x, dz = bot.z - r.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, up = bot.y - r.y;
    // the camera keeps the rival in front unless you are looking around yourself
    if (steer) { const yaw = Math.atan2(dx, dz); if ((this.look -= dt) <= 0) { this.look = .3; this.side0 = this.swing(yaw, view.dist, clamp(view.pitch, .1, .7)); } view.yaw += wrap(yaw + this.side0 - view.yaw) * Math.min(1, dt * 3.2); }
    this.turn = Math.atan2(dx * -Math.cos(view.yaw) + dz * Math.sin(view.yaw), dx * Math.sin(view.yaw) + dz * Math.cos(view.yaw)); this.far = d;
    let mx = 0, mz = 0, jet = 0; const near = this.bots.radius + robot.radius, reach = near + this.bots.S * 3.2;
    if (!this.done && !robot.assembling && this.t > 1.2) {
      if ((this.plan -= dt) <= 0) { this.plan = 1.2 + Math.random() * 1.8; this.side = Math.random() < .5 ? -1 : 1; this.want = Math.random() < .62 ? near * .95 : 45 + Math.random() * 35; }
      const go = clamp((d - this.want) / 12, -1, 1), sd = this.side * (d > this.want + 40 ? .15 : .6); mx = ux * go - uz * sd; mz = uz * go + ux * sd; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } if (this.charge) { mx *= .25; mz *= .25; }
      this.cd -= dt; const eye = V(r.x, r.y + H * .7, r.z), body = V(bot.x, bot.y + robot.d.height * .55, bot.z);
      if (this.cd <= 0 && !this.charge) {
        const pause = Math.max(.75, 1.75 - this.round * .1) * (.8 + Math.random() * .5);
        if (d < reach && Math.abs(up) < H * .7) { this.bots.punch.R = 1; sound(.18, 700, .25); this.blows.push(.22); this.cd = pause; }
        else if (d < 300) { const T = body.clone().sub(eye), L = T.length(); if (C.ray(eye, T.normalize(), L).t >= L - robot.radius - 3) { this.charge = CHARGE; this.at = body; this.cd = pause + CHARGE; sound(.25, 2600, CHARGE, [200, 900, 'sawtooth']); } else this.cd = .3; }
      }
      if (r.ground && (up > 14 || Math.random() < dt * .16)) { r.vy = st.jump; r.ground = false; r.air = 0; }
      jet = !r.ground && r.fuel > 0 && (r.air || 0) > .3 && (up > 5 || r.over > 0) ? 1 : 0;
    }
    if (this.charge) { this.charge -= dt; if (this.charge <= 0) { this.charge = 0; this.fire(); } }
    for (let i = this.blows.length - 1; i >= 0; i--) if ((this.blows[i] -= dt) <= 0) { this.blows.splice(i, 1); const p = this.bots.world(this.bots.arm.R.tip), F = V(Math.sin(r.yaw), 0, Math.cos(r.yaw)); p.addScaledVector(F, this.bots.S); if (this.inside(p, this.bots.S * 1.6, bot, robot)) this.struck(6.5, V(ux, 0, uz), 20); }
    // moving: the same rules as your own robot
    const k = Math.min(1, (r.ground ? 2.6 : 1.3) * dt); r.vx += (mx * st.speed * .92 - r.vx) * k; r.vz += (mz * st.speed * .92 - r.vz) * k; r.air = (r.air || 0) + dt; r.over = Math.max(0, (r.over || 0) - dt); if (jet) r.fuel -= dt / 20; else if (r.ground) r.fuel = Math.min(1, r.fuel + dt * .3);
    r.vy += (jet ? r.vy < 20 ? 20 : 0 : -24) * dt; r.x += r.vx * dt; r.z += r.vz * dt; r.y += r.vy * dt; const W = C.data.w - 16, D = C.data.d - 16; r.x = clamp(r.x, -W, W); r.z = clamp(r.z, -D, D); if (!r.down) r.yaw += wrap(Math.atan2(dx, dz) - r.yaw) * Math.min(1, dt * 5);
    let wall = null; for (const c of C.touch(r.x, r.z, this.bots.radius * .8, r.y)) { if (c.b.dead) continue; if (c.b.h - c.b.gy < H * .5) { C.shatter(c.b); continue; } wall = c.b; r.x += c.nx * c.depth; r.z += c.nz * c.depth; const v = r.vx * c.nx + r.vz * c.nz; if (v < 0) { if (v < -13) C.hit(c.b, -v * 5, V(r.x - c.nx * 4, r.y + H * .4, r.z - c.nz * 4), V(-c.nx, 0, -c.nz)); r.vx -= c.nx * v; r.vz -= c.nz * v; } }
    // a building in the way is jumped when low enough, and smashed when not
    if (wall && Math.hypot(mx, mz) > .3 && !this.done) { if ((this.stuck += dt) > .9) { this.stuck = 0; if (wall.h - r.y < 55 && r.fuel > .4 && r.ground) { r.vy = st.jump; r.ground = false; r.air = 0; r.over = 2.6; } else if (r.ground) { this.bots.punch.R = 1; const F = V(wall.x - r.x, 0, wall.z - r.z).normalize(); C.hit(wall, 170, V(r.x + F.x * 9, r.y + H * .5, r.z + F.z * 9), F); sound(.6, 1500, .5, [90, 35]); } } } else this.stuck = Math.max(0, this.stuck - dt);
    if (d < near * .85 && Math.abs(up) < H * .8) { const p = (near * .85 - d) / 2; r.x -= ux * p; r.z -= uz * p; if (!C.touch(bot.x + ux * p, bot.z + uz * p, robot.radius * .8, bot.y).length) { bot.x += ux * p; bot.z += uz * p; } }
    const floor = C.roofAt(r.x, r.z, r.y); if (r.y <= floor) { if (!r.ground) { const hit = -r.vy; r.crouch = clamp(hit / 30, .2, 1); sound(clamp(hit / 40, .1, .7), 500, .7, [60, 24]); fx.dust(r.x, floor, r.z, 9, this.bots.S * 2.4); C.shove(r.x, r.z, this.bots.S * 6, hit * .4); } r.y = floor; r.vy = 0; r.ground = true; } else if (r.y > floor + 2.4) r.ground = false; else if (r.ground) { r.y = floor; r.vy = 0; }
    r.crouch = Math.max(0, r.crouch - dt * 3);
    // the beaten robot goes over backwards
    for (const b of [r, bot]) if (b.down) { const was = b.down; b.down = Math.min(1, b.down + dt * (.4 + b.down * 2.4)); if (b.down >= 1 && was < 1) { this.w.shake(1); sound(1, 500, 1, [55, 22]); fx.dust(b.x - Math.sin(b.yaw) * 12, b.y, b.z - Math.cos(b.yaw) * 12, 24, 11); C.shove(b.x, b.z, 40, 16); } }
    this.bots.root.position.set(r.x, r.y + r.down * this.bots.S * 2.2, r.z); this.bots.root.rotation.set(-r.down * 1.5, r.yaw, 0); robot.root.rotation.x = -(bot.down || 0) * 1.5; this.bots.pose(dt, r.down ? 0 : Math.hypot(r.vx, r.vz), { max: st.speed, air: !r.ground, crouch: r.crouch, jet, lean: r.ground ? 0 : .12 });
    this.glow = Math.max(0, this.glow - dt * 5); this.flash = Math.max(0, this.flash - dt * 4); if (this.charge) this.light(this.bots, .15 + (1 - this.charge / CHARGE) * .55, '#ffb020'); else this.light(this.bots, this.glow * .6); this.light(robot, this.flash * .6);
    if (this.done) { const old = this.done; this.done += dt; if (old < 2.4 && this.done >= 2.4) this.w.end({ won: this.won, round: this.round, name: this.d.name, best: this.w.store.get('mw-rival') || 0 }); if (this.won && old < 2.4 && this.done >= 2.4) { this.round++; this.fresh = true; } }
    if (!(this.next > this.t)) { this.next = this.t + .08; this.show(); }
  }
  // it fires at where you were when it began to glow; later rivals lead their shots better
  fire() {
    const { bot, robot, fx, sound } = this.w, C = this.w.city(), o = this.bots.world(this.bots.arm.L.tip), now = V(bot.x, bot.y + robot.d.height * .55, bot.z), D = this.at.lerp(now, Math.min(.75, (this.round - 1) * .12)).sub(o).normalize(), h = C.ray(o, D, 420), q = this.meet(o, D, bot, robot), hit = q !== null && q < h.t + robot.radius, to = o.clone().addScaledVector(D, hit ? q : h.t);
    this.bots.punch.L = 1; fx.beam(o, to, this.bots.S * .42, '#ff9d3a'); sound(.45, 3000, .4, [800, 110, 'sawtooth']); fx.dust(to.x, to.y, to.z, 5, 6); if (hit) this.struck(5, D, 7); else if (h.b) C.hit(h.b, 60, to, D);
  }
  show() { const { name, show } = this.w; show({ you: name(), hp: this.hp, foe: this.d.name, left: this.foe, round: this.round, far: Math.round(this.far || 0), turn: this.turn || 0 }); }
}
