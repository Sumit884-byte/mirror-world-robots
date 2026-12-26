// Lab physics. Everything here is SI units and real gravity; MuJoCo solves the motion.
// MuJoCo axes: x forward, y left, z up.
export const G = 9.81;
// Skin area density, kg/m²: thickness × material density
export const SKIN = { ply: { name: 'Plywood', k: 4e-3 * 650 }, alu: { name: 'Aluminium', k: 2e-3 * 2700 }, steel: { name: 'Steel', k: 2e-3 * 7850 }, carbon: { name: 'Carbon fibre', k: 1.5e-3 * 1600 } };
// Typical geared DC motors of each size (not a specific product): stall torque N·m, no-load speed rad/s, kg
export const MOTOR = { s: { name: 'Small', stall: 1.5, w0: 20, m: .2 }, m: { name: 'Medium', stall: 5, w0: 16, m: .4 }, l: { name: 'Large', stall: 15, w0: 14, m: 1.1 }, xl: { name: 'Huge', stall: 40, w0: 12, m: 2.6 } };
export const EFF = .75, CELL = 150, CRATE = 5;       // drivetrain efficiency, Wh per kg, maximum discharge (× capacity per hour)
export const GROUND = { dry: { name: 'Dry', mu: .9 }, wet: { name: 'Wet', mu: .5 }, ice: { name: 'Icy', mu: .12 } };
export const BASE = { name: 'Scout', drive: 'w4', len: .5, wid: .34, hgt: .12, skin: 'alu', wheel: .1, lift: .02, motor: 'm', batt: 100, load: 0, loadH: .1, leg: .16, speed: 1, ground: 'dry' };
export const DRIVES = { w4: '4 wheels', w6: '6 wheels', w2: '2-wheel balancer', hex: '6 legs' };

/* ---------- the course ---------- */
const deg = Math.PI / 180, R1 = 15, R2 = 25;
export const COURSE = (() => {
  const b = [], add = (x, y, z, sx, sy, sz, ry = 0, rz = 0, kind = 'block') => b.push({ x, y, z, sx, sy, sz, ry, rz, kind }), W = 2.2;
  for (const x of [3, 3.8]) add(x, 0, .0, .06, W, .06, 45, 0, 'bump');                               // ridges about 8 cm tall
  add(7.5, 0, .05, 1.5, W, .05, 0, 0, 'kerb');                                                       // 10 cm kerb, up and down
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 130; i++) { const h = .015 + r() * .035; add(11 + r() * 4, (r() - .5) * 2 * W * .95, h * .7, .04 + r() * .09, .04 + r() * .09, h, r() * 16 - 8, r() * 90, 'rubble'); }
  const ramp = (x0, z0, a, rise) => { const L = rise / Math.sin(a * deg), run = rise / Math.tan(a * deg), t = .1; add(x0 + run / 2 + Math.sin(a * deg) * t, 0, z0 + rise / 2 - Math.cos(a * deg) * t, L / 2, W, t, -a, 0, 'ramp'); return x0 + run; };
  const a = ramp(17, 0, R1, 1); add(a + 1, 0, .5, 1, W, .5, 0, 0, 'deck'); const c = ramp(a + 2, 1, R2, 1.2); add(c + 1.5, 0, 1.1, 1.5, W, 1.1, 0, 0, 'deck');
  return { boxes: b, half: W, finish: c + 1, stations: [{ x: 3, end: 4.4, name: 'Ridges, 8 cm' }, { x: 6, end: 9.6, name: 'Kerb, 10 cm' }, { x: 11, end: 15.4, name: 'Rubble' }, { x: 17, end: a + .8, name: `Ramp, ${R1}°`, slope: R1 }, { x: a + 2, end: c + .6, name: `Ramp, ${R2}°`, slope: R2 }] };
})();

/* ---------- weights and predictions from the design alone ---------- */
// legs use the same motors with a further 3:1 gear reduction: three times the torque, a third of the speed
export function sheet(d) {
  const S = 2 * (d.len * d.wid + d.len * d.hgt + d.wid * d.hgt), legs = d.drive === 'hex', M0 = MOTOR[d.motor], M = legs ? { ...M0, stall: M0.stall * 3, w0: M0.w0 / 3 } : M0, n = legs ? 18 : +d.drive[1];
  const ww = d.wheel * .55, wm = 600 * Math.PI * d.wheel ** 2 * ww, lm = [.25, .5, .75].map(q => q * d.leg * 1.2);   // wheel: 600 kg/m³ tyre and hub
  const m = { skin: S * SKIN[d.skin].k, motors: n * M.m, battery: d.batt / CELL, wheels: legs ? 6 * (lm[0] + lm[1] + lm[2]) : n * wm, load: d.load, electronics: .4 };
  const mass = Object.values(m).reduce((a, b) => a + b, 0), mu = GROUND[d.ground].mu, pmax = d.batt * CRATE;
  const torqueFor = a => mass * G * (Math.sin(a * deg) + .015 * Math.cos(a * deg)) * d.wheel / n;
  let slope = 0; if (!legs) while (slope < 60 && torqueFor(slope + 1) <= M.stall && Math.tan((slope + 1) * deg) <= mu) slope++;
  return { m, mass, n, ww, wm, lm, M, mu, pmax, torqueFor, slope, grip: Math.floor(Math.atan(mu) / deg), top: legs ? 0 : M.w0 * d.wheel * .95 };
}

/* ---------- model ---------- */
const f = v => (+v).toFixed(5);
const eul = b => b.q ? `quat="${b.q.map(f).join(' ')}"` : `euler="0 ${f(b.ry)} ${f(b.rz)}"`;
// env = null for the test track, or { hf: {n, half, lo, hi}, boxes, pos: [x, y, z, yaw] } for a piece of the mirror world
export function design(d, env) {
  const s = sheet(d), { M, ww, wm } = s, hex = d.drive === 'hex', two = d.drive === 'w2', n = s.n, vis = [], act = [];
  const geom = (g, extra = '') => { (g.c === 'motor' && !hex ? vis[0] : vis.at(-1)).g.push(g); const a = `pos="${g.p.map(f).join(' ')}" ${g.e ? `euler="${g.e.join(' ')}"` : ''} mass="${f(g.m)}" ${extra}`; return `<geom type="${g.t}" size="${g.s.map(f).join(' ')}" ${a}/>`; };
  const stand = hex ? d.leg * 1.05 : 0, z0 = hex ? stand + d.hgt / 2 : d.wheel, cz = hex ? 0 : d.lift + d.hgt / 2;       // chassis centre relative to the axle line
  vis.push({ g: [] }); let x = `<body name="robot" pos="${env ? `${f(env.pos[0])} ${f(env.pos[1])} ${f(env.pos[2] + z0 + .06)}` : `0 0 ${f(z0 + .01)}`}" euler="0 0 ${env ? f(env.pos[3] / deg) : 0}"><freejoint/>`;
  x += geom({ t: 'box', s: [d.len / 2, d.wid / 2, d.hgt / 2], p: [0, 0, cz], m: s.m.skin + s.m.electronics, c: 'body' }, 'name="belly" friction="0.4"');
  const bv = d.batt / 350 / 1000 * 1.4, bl = Math.min(d.len * .7, Math.cbrt(bv) * 1.6), bh = Math.max(.012, bv / (bl * d.wid * .6)); x += geom({ t: 'box', s: [bl / 2, d.wid * .3, bh / 2], p: [0, 0, cz - d.hgt / 2 + bh / 2 + .004], m: s.m.battery, c: 'battery' }, 'contype="0" conaffinity="0"');
  if (d.load > 0) { const q = Math.min(d.wid * .42, Math.cbrt(d.load / 1500) / 2 + .03), top = cz + d.hgt / 2; x += geom({ t: 'box', s: [q, q, q], p: [0, 0, top + d.loadH + q], m: d.load, c: 'load' }, 'friction="0.5"'); if (d.loadH > .02) vis[0].g.push({ t: 'box', s: [.015, .015, d.loadH / 2], p: [0, 0, top + d.loadH / 2], c: 'post' }); }
  const legs = [];
  if (!hex) {
    const row = two ? [0] : Array.from({ length: n / 2 }, (_, i) => i / (n / 2 - 1) - .5), base = Math.max(d.len * .82, d.wheel * 2.1 * (n / 2 - 1)), y = d.wid / 2 + ww / 2 + .012; let kids = '';
    for (const q of row) for (const sd of [1, -1]) { x += geom({ t: 'cylinder', s: [.024 + M.m * .008, .035], p: [q * base, sd * (d.wid / 2 - .035), 0], e: [90, 0, 0], m: M.m, c: 'motor' }, 'contype="0" conaffinity="0"');
      vis.push({ g: [] }); const i = act.length; kids += `<body name="w${i}" pos="${f(q * base)} ${f(sd * y)} 0"><joint name="j${i}" type="hinge" axis="0 1 0" armature="${f(M.stall * 2e-4)}" damping="0.002"/>${geom({ t: 'cylinder', s: [d.wheel, ww / 2], p: [0, 0, 0], e: [90, 0, 0], m: wm, c: 'wheel' }, `name="g${i}" priority="1" condim="6" friction="${s.mu} 0.005 ${f(.015 * d.wheel)}"`)}</body>`; act.push({ side: sd }); }
    x += kids;
  } else {
    const [L1, L2, L3] = [d.leg * .35, d.leg * .9, d.leg * 1.25];
    for (const q of [.42, 0, -.42]) for (const sd of [1, -1]) { const i = legs.length, yaw = sd * 90 - sd * q * 60, b = act.length; const rod = (l, r, m, c, ex = '') => geom({ t: 'capsule', s: [r, l / 2], p: [l / 2, 0, 0], e: [0, 90, 0], m, c }, ex), J = (nm, ax) => `<joint name="${nm}" type="hinge" axis="${ax}" armature="${f(M.stall * 6e-4)}" damping="${f(M.stall * .004)}"/>`, r = .012 + d.leg * .05;
      vis.push({ g: [] }); x += `<body pos="${f(q * d.len)} ${f(sd * d.wid / 2)} 0" euler="0 0 ${yaw}">${J('j' + b, '0 0 1')}${rod(L1, r * 1.2, s.lm[0] + M.m, 'motor')}`;
      vis.push({ g: [] }); x += `<body pos="${f(L1)} 0 0">${J('j' + (b + 1), '0 -1 0')}${rod(L2, r, s.lm[1] + M.m, 'limb')}`;
      vis.push({ g: [] }); x += `<body pos="${f(L2)} 0 0">${J('j' + (b + 2), '0 -1 0')}${rod(L3, r * .85, s.lm[2] + M.m, 'shin', `name="g${i}" priority="1" friction="${s.mu} 0.005 0.0001"`)}</body></body></body>`;
      act.push({}, {}, {}); legs.push({ q: q * d.len, sd, yaw: yaw * deg, tri: (i % 2) ^ (i >> 1) % 2 }); }
    legs.L = [L1, L2, L3];
  }
  x += '</body>';
  const world = (env ? env.boxes : COURSE.boxes).map(b => `<geom type="${b.cyl ? 'cylinder' : 'box'}" size="${(b.cyl ? [b.sx, b.sz] : [b.sx, b.sy, b.sz]).map(f).join(' ')}" pos="${[b.x, b.y, b.z].map(f).join(' ')}" ${eul(b)} friction="${s.mu}"/>`).join('');
  const xml = `<mujoco><compiler angle="degree" eulerseq="XYZ" autolimits="true"/><option timestep="0.002" gravity="0 0 -${G}" integrator="implicitfast" cone="elliptic"/><default><geom solref="0.006 1" /></default>
  ${env ? `<asset><hfield name="land" nrow="${env.hf.n}" ncol="${env.hf.n}" size="${f(env.hf.half)} ${f(env.hf.half)} ${f(Math.max(.01, env.hf.hi - env.hf.lo))} 2"/></asset>` : ''}<worldbody>${env ? `<geom name="floor" type="hfield" hfield="land" pos="0 0 ${f(env.hf.lo)}" friction="${s.mu}"/>` : `<geom name="floor" type="plane" size="60 60 1" friction="${s.mu}"/>`}${world}${x}</worldbody><actuator>${act.map((_, i) => `<motor joint="j${i}" ctrlrange="-${M.stall} ${M.stall}"/>`).join('')}</actuator></mujoco>`;
  return { xml, vis, act, legs, s, d, stand };
}

/* ---------- running it ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Rig {
  constructor(mj, d, env = null, from = null) {
    this.mj = mj; this.env = env; this.k = design(d, env); this.d = d; this.model = mj.MjModel.from_xml_string(this.k.xml); if (env) this.model.hfield_data.set(env.hf.data); this.data = new mj.MjData(this.model); mj.mj_forward(this.model, this.data);
    this.t = 0; this.wh = 0; this.dist = 0; this.power = 0; this.peak = 0; this.limited = 0; this.load = 0; this.phase = 0; this.vf = 0; this.maxTilt = 0; this.int = 0; this.pos = [0, 0, 0]; this.nb = this.model.nbody; this.slip = 0; this.stallT = this.stuckT = this.tipT = this.fallT = 0; this.best = 0; this.end = null; this.w = new Float64Array(this.k.act.length); this.maxLoad = 0;
    if (d.drive === 'hex') { this.gait(0, 0, null, null, 0); for (let i = 0; i < this.w.length; i++) this.data.qpos[7 + i] = this.w[i]; mj.mj_forward(this.model, this.data); }
    if (env) this.pos = [env.pos[0], env.pos[1], env.pos[2]];
    if (from) { const { rig: o, dx, dy } = from; this.data.qpos.set(o.data.qpos); this.data.qpos[0] += dx; this.data.qpos[1] += dy; this.data.qvel.set(o.data.qvel); this.data.time = o.data.time; for (const k of ['t', 'wh', 'dist', 'power', 'peak', 'limited', 'load', 'phase', 'vf', 'maxTilt', 'int', 'slip', 'maxLoad', 'up', 'yaw']) this[k] = o[k]; this.pos = [o.pos[0] + dx, o.pos[1] + dy, o.pos[2]]; mj.mj_forward(this.model, this.data); }
  }
  free() { this.data.delete(); this.model.delete(); }
  // one 2 ms step. go = -1..1 forward, turn = -1..1 left
  step(go, turn, hold) {
    const { data: D, k, d } = this, { M, pmax } = k.s, dt = .002, q = D.qpos, v = D.qvel, c = D.ctrl, n = k.act.length, [qw, qx, qy, qz] = [q[3], q[4], q[5], q[6]];
    const yaw = Math.atan2(2 * (qw * qz + qx * qy), 1 - 2 * (qy * qy + qz * qz)), pitch = Math.asin(clamp(2 * (qw * qy - qz * qx), -1, 1)), up = 1 - 2 * (qx * qx + qy * qy), vf = v[0] * Math.cos(yaw) + v[1] * Math.sin(yaw); this.yaw = yaw; this.up = up; this.v = vf;
    if (hold) turn = clamp(-1.6 * q[1] - 2.2 * yaw, -1, 1);                       // autopilot keeps to the lane
    const vt = go * d.speed; let P = 0, load = 0, tq = this.tq ||= new Float64Array(n), du = this.du ||= new Float64Array(n);
    if (d.drive === 'hex') this.gait(vt, turn, q, v, dt);
    for (let i = 0; i < n; i++) {
      const w = v[6 + i]; let u;                                                  // u = duty cycle, the fraction of battery voltage the controller applies
      if (d.drive === 'hex') { const e = this.w[i] - q[7 + i]; u = clamp(e * 9 - w * .12, -1, 1); }
      else if (d.drive === 'w2') u = this.balance(vt, turn, pitch, v[4], vf, k.act[i].side, w, i, dt);
      else { const base = Math.max(.2, d.wid), wt = (vt - k.act[i].side * turn * Math.max(.5, Math.abs(d.speed)) * base * 1.6) / d.wheel; u = clamp(wt / M.w0 + (wt - w) * .35, -1, 1); }
      const t = M.stall * clamp(u - w / M.w0, -1, 1); tq[i] = t; du[i] = u; const p = u * t * M.w0 / EFF; if (p > 0) P += p; load = Math.max(load, Math.abs(t) / M.stall);  // no energy is recovered when braking
    }
    const cut = P > pmax ? pmax / P : 1; for (let i = 0; i < n; i++) c[i] = tq[i] * cut; P = Math.min(P, pmax) + 4;           // +4 W for the computer
    this.mj.mj_step(this.model, D); const p = D.qpos; this.t += dt; this.wh += P * dt / 3600; this.dist += Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]); this.pos = [p[0], p[1], p[2]];
    this.power += (P - this.power) * .01; this.peak = Math.max(this.peak, this.power); this.load += (load - this.load) * .02; this.maxLoad = Math.max(this.maxLoad, this.load); this.limited += ((cut < 1 ? 1 : 0) - this.limited) * .01; this.best = Math.max(this.best, p[0]); this.vf += (vf - this.vf) * .01; if (this.t > .3) this.maxTilt = Math.max(this.maxTilt, Math.acos(clamp(up, -1, 1)) / deg);
    let ws = 0; if (d.drive[0] === 'w') { for (let i = 0; i < n; i++) ws += Math.abs(v[6 + i]) * d.wheel / n; this.slip += ((ws - Math.abs(vf)) - this.slip) * .005; }
    this.judge(go, dt, ws);
  }
  balance(vt, turn, pitch, rate, vf, side, w, i, dt) {
    const s = this.k.s, M = s.M; if (i === 0) { const B = this.B ||= this.com(), body = s.mass - 2 * s.wm, mgh = body * G * B.h, I = B.I; this.int = clamp(this.int + clamp(vt - vf, -.5, .5) * dt * .12, -.35, .35); const ref = clamp((vt - vf) * .12 + this.int, -.4, .4), wn = Math.sqrt(mgh / I); this.T = (mgh * 3.2 * (pitch - ref) + 2.4 * I * wn * rate) / 2; }
    return clamp(this.T / M.stall + w / M.w0 - side * clamp(turn, -.6, .6) * .08, -1, 1);
  }
  com() { let m = 0, z = 0; for (const g of this.k.vis[0].g) if (g.m) { m += g.m; z += g.m * g.p[2]; } z /= m; let I = 0; for (const g of this.k.vis[0].g) if (g.m) I += g.m * (g.p[2] ** 2 + (g.t === 'box' ? (g.s[0] ** 2 + g.s[2] ** 2) / 3 : 0)); return { h: Math.max(.02, z), I: I + .001 }; }
  // alternating tripod: three feet always on the ground
  gait(vt, turn, q, v, dt) {
    const { legs, stand } = this.k, [L1, L2, L3] = legs.L, moving = Math.abs(vt) > .02 || Math.abs(turn) > .15, stride = this.d.leg * .8, fr = clamp(Math.abs(vt) / (2 * stride), .7, 2.4), S = moving ? clamp(vt / (2 * fr), -stride, stride) : 0; if (moving) this.phase = (this.phase + fr * dt) % 1; const reach = L1 + L2 * .85 + L3 * .12;
    legs.forEach((l, i) => { const p = (this.phase + (l.tri ? .5 : 0)) % 1; let a, z = -stand + .004; if (p < .5) a = 1 - 4 * p; else { const r = (p - .5) * 2; a = -Math.cos(r * Math.PI); if (moving) z += Math.sin(r * Math.PI) * Math.min(.12, this.d.leg * .6); }
      const ty = turn * .28 * a, fx = l.q + reach * Math.cos(l.yaw), fy = l.sd * this.d.wid / 2 + reach * Math.sin(l.yaw), hx = fx * Math.cos(ty) - fy * Math.sin(ty) + a * S / 2 * 1 - l.q, hy = fx * Math.sin(ty) + fy * Math.cos(ty) - l.sd * this.d.wid / 2, zz = z;
      const yaw = Math.atan2(hy, hx) - l.yaw, r = Math.hypot(hx, hy) - L1, D = clamp(Math.hypot(r, zz), .02, L2 + L3 - .002), al = Math.acos(clamp((L2 * L2 + D * D - L3 * L3) / (2 * L2 * D), -1, 1)), be = Math.acos(clamp((L2 * L2 + L3 * L3 - D * D) / (2 * L2 * L3), -1, 1)); const b = i * 3; this.w[b] = Math.atan2(Math.sin(yaw), Math.cos(yaw)); this.w[b + 1] = Math.atan2(zz, r) + al; this.w[b + 2] = be - Math.PI; });
  }
  contacts() { let belly = false; const C = this.data.contact, n = C.size(), b = this.belly ??= this.id('belly'); for (let i = 0; i < n; i++) { const c = C.get(i); if (c.geom1 === b || c.geom2 === b) belly = true; c.delete?.(); } C.delete?.(); return belly; }
  id(n) { return this.mj.mj_name2id(this.model, this.mj.mjtObj.mjOBJ_GEOM.value ?? this.mj.mjtObj.mjOBJ_GEOM, n); }
  judge(go, dt, ws) {
    if (this.end) return; const p = this.pos, a = this.up < .35; this.tipT = a ? this.tipT + dt : 0; if (this.tipT > .8) return this.finish('tipped'); if (this.env) return; if (p[0] > COURSE.finish) return this.finish('done'); if (Math.abs(p[1]) > COURSE.half + .4 && p[0] > 1 && p[0] < COURSE.finish) return this.finish('left');
    if (this.t < 1.5) { this.mark = this.best; return; } if (Math.abs(go) > .3 && this.best - (this.mark ?? 0) < .12) this.stuckT += dt; else { this.stuckT = 0; this.mark = this.best; } if (this.stuckT > 4) { const belly = this.contacts(); this.finish(this.limited > .5 ? 'power' : this.d.drive === 'hex' ? (this.load > .9 ? 'stall' : 'caught') : this.slip > .12 ? (belly ? 'belly' : 'slip') : this.load > .85 ? 'stall' : belly ? 'belly' : 'caught'); }
  }
  finish(why) { this.end = { why, x: this.pos[0], t: this.t, load: this.load, slip: this.slip, st: this.env ? null : COURSE.stations.find(s => this.pos[0] > s.x - .6 && this.pos[0] < s.end + .3) || null }; }
}
