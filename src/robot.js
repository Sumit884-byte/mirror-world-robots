// The robot: a jointed skeleton, a library of parts for each slot, and the walk cycle.
import * as THREE from 'three';
import { armour } from './materials.js';

export const PARTS = {
  head: [
    { id: 'visor', name: 'Visor helm', mass: 1 }, { id: 'crest', name: 'Crested', mass: 1.2 },
    { id: 'dome', name: 'Glass dome', mass: .7 }, { id: 'hound', name: 'Hound', mass: 1.1 }, { id: 'lantern', name: 'Lantern eye', mass: .9 }],
  body: [
    { id: 'guardian', name: 'Guardian', mass: 12, power: 10 }, { id: 'barrel', name: 'Barrel', mass: 10, power: 9 },
    { id: 'cockpit', name: 'Open cockpit', mass: 8, power: 9 }, { id: 'fortress', name: 'Fortress', mass: 18, power: 14 }],
  armL: [
    { id: 'fist', name: 'Fist', mass: 3, dmg: 80, say: 'Punch' }, { id: 'drill', name: 'Drill', mass: 4, dmg: 125, say: 'Drill' },
    { id: 'cannon', name: 'Beam cannon', mass: 4.5, dmg: 75, say: 'Fire', ranged: 1 }, { id: 'claw', name: 'Claw', mass: 3.5, dmg: 95, say: 'Slash' }],
  legs: [
    { id: 'pillar', name: 'Pillars', mass: 9, speed: 1, jump: 1 }, { id: 'sprinter', name: 'Sprinters', mass: 5, speed: 1.55, jump: 1.35 },
    { id: 'stomper', name: 'Stompers', mass: 14, speed: .75, jump: .8 }, { id: 'treads', name: 'Tank treads', mass: 13, speed: 1.15, jump: .35 }],
  back: [
    { id: 'none', name: 'Nothing', mass: 0 }, { id: 'thrusters', name: 'Thrusters', mass: 3, fly: 1 },
    { id: 'wings', name: 'Wings', mass: 2.4, fly: 1.3 }, { id: 'rails', name: 'Twin rails', mass: 5, dmg: 170 }],
};
PARTS.armR = PARTS.armL;

export const PAINTS = [
  { name: 'Toy box', c: ['#f4f1e8', '#e2322b', '#1f5fd0', '#ffc81e'] }, { name: 'Rescue', c: ['#f0561d', '#fff6e5', '#2b3440', '#ffd83d'] },
  { name: 'Ocean', c: ['#1b7fa8', '#eef6f3', '#0d3b57', '#ff6f59'] }, { name: 'Moss', c: ['#6f8f3a', '#e9e2c6', '#38452a', '#f08a24'] },
  { name: 'Candy', c: ['#ff8fb1', '#fff3f5', '#6b4bb8', '#3fd0c9'] }, { name: 'Night shift', c: ['#343a46', '#8e98a6', '#d3222a', '#f5f5f0'] }];

export const DEFAULT = { name: 'Tetsu One', head: 'crest', body: 'guardian', armL: 'cannon', armR: 'fist', legs: 'pillar', back: 'thrusters',
  height: 26, bulk: 1, arms: 1, legsLen: 1, paint: [...PAINTS[0].c], extras: [] };

export const part = (slot, id) => PARTS[slot].find(p => p.id === id) || PARTS[slot][0];

export function stats(d) {
  const k = (d.height / 25) ** 3 * d.bulk ** 2;
  const m = ['head', 'body', 'armL', 'armR', 'legs', 'back'].reduce((s, q) => s + part(q, d[q]).mass, 0) + d.extras.length * .25;
  const L = part('legs', d.legs), P = part('body', d.body).power, pw = P / (m / 3.4), S = Math.sqrt(d.height / 25);
  const mass = Math.round(m * 6 * k);                                   // tonnes
  const speed = 17 * L.speed * S * Math.sqrt(d.legsLen) * Math.min(1.5, Math.max(.55, pw));
  const jump = 26 * L.jump * S * Math.min(1.4, Math.max(.5, pw));       // launch speed, m/s
  const hit = q => part(q, d[q]).dmg * (d.height / 25) ** 1.6 * d.bulk * (part(q, d[q]).ranged ? 1 : Math.sqrt(d.arms));
  return { mass, speed, jump, fly: part('back', d.back).fly || 0, power: pw, hitL: hit('armL'), hitR: hit('armR'), hitB: (part('back', d.back).dmg || 0) * (d.height / 25) ** 1.6 };
}

/* ---------- shapes ---------- */
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// bevelled, tapered armour block; t = top width ÷ bottom width, c = corner cut
function plate(w, h, d, t = 1, c = .12) {
  return memo(`p${w},${h},${d},${t},${c}`, () => {
    const b = Math.min(w, h, d) * .07, q = Math.min(w, h) * c, bw = w / 2 - b, tw = w * t / 2 - b, H = h / 2 - b, s = new THREE.Shape();
    s.moveTo(-bw + q, -H); s.lineTo(bw - q, -H); s.lineTo(bw, -H + q); s.lineTo(tw, H - q); s.lineTo(tw - q, H); s.lineTo(-tw + q, H); s.lineTo(-tw, H - q); s.lineTo(-bw, -H + q); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 1 }); g.translate(0, 0, -(d - 2 * b) / 2); return g;
  });
}
const cyl = (a, b, h, n = 20) => memo(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const ball = (r, half) => memo(`s${r},${half}`, () => new THREE.SphereGeometry(r, 24, 16, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI));
const ring = (r, t) => memo(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 10, 28));

export const EXTRAS = {
  block: { name: 'Block', g: () => plate(1, 1, 1), up: .5 }, fin: { name: 'Fin', g: () => plate(.28, 1.6, 1.1, .35), up: .75 },
  spike: { name: 'Spike', g: () => cyl(.02, .4, 1.4, 12), up: .7 }, pipe: { name: 'Pipe', g: () => cyl(.32, .32, 1.3), up: .6 },
  dome: { name: 'Dome', g: () => ball(.6, true), up: 0 }, ring: { name: 'Ring', g: () => ring(.6, .16).clone().rotateX(Math.PI / 2), up: .1 } };

export class Robot {
  constructor() {
    this.root = new THREE.Group();
    const m = (o) => armour(new THREE.MeshStandardMaterial({ roughness: .42, metalness: .2, ...o }));
    this.mat = { a: m(), b: m(), c: m(), y: m(), k: m({ color: '#2a2f38', roughness: .6, metalness: .5 }), s: m({ color: '#a9b2bb', roughness: .35, metalness: .7 }),
      g: new THREE.MeshStandardMaterial({ color: '#bff7ff', emissive: '#59e3ff', emissiveIntensity: 1.6, roughness: .2 }),
      w: new THREE.MeshStandardMaterial({ color: '#9fdcf0', transparent: true, opacity: .42, roughness: .05, metalness: .1 }) };
    this.wrap = {}; this.fall = {}; this.phase = 0; this.swing = 0; this.punch = { L: 0, R: 0 }; this.spin = 0; this.air = 0; this.lean = 0; this.t = 0;
    this.onStep = this.onLand = () => {};
  }
  paint(p) { ['a', 'b', 'c', 'y'].forEach((k, i) => this.mat[k].color.set(p[i])); }

  build(d, drop = []) {
    this.d = d; this.paint(d.paint); this.root.clear(); this.fall = Object.fromEntries(Object.entries(this.fall).filter(([k]) => !drop.includes(k)));
    const G = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const add = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const o = new THREE.Mesh(geo, this.mat[mat]); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (s !== 1) Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const B = d.bulk, tread = d.legs === 'treads';
    // proportions, in units where a stock robot is about 10 tall
    const l1 = this.l1 = 2.1 * d.legsLen, l2 = this.l2 = 2.1 * d.legsLen, ank = this.ank = .62;
    this.hipY = tread ? 2.3 : (l1 + l2) * .965 + ank;
    const hip = this.hips = G(this.root, 0, this.hipY);
    const W = this.wrap = {}, w = (k, p) => W[k] = G(p);
    this.torso = G(hip, 0, .55);
    const bodyW = w('body', this.torso), H = { guardian: 3.1, barrel: 3, cockpit: 2.8, fortress: 3.3 }[d.body], sh = { guardian: 2.05, barrel: 1.85, cockpit: 1.75, fortress: 2.3 }[d.body] * B;

    /* body */ {
      const g = G(bodyW); g.scale.set(B, 1, B);
      add(g, plate(1.7, .8, 1.3, 1.15), 'k', 0, .1);
      if (d.body === 'guardian') {
        add(g, plate(2.1, 1.2, 1.5, 1.35), 'a', 0, .95); add(g, plate(2.7, 1.55, 1.9, 1.16), 'c', 0, 2.2);
        for (const s of [-1, 1]) { add(g, plate(1.15, .95, .5, 1.1), 'b', s * .72, 2.35, .95, -.16); add(g, plate(.62, .22, .3), 'y', s * .72, 2.1, 1.22); add(g, plate(.5, .8, 1.7, .6), 'a', s * 1.05, 3.02); }
        add(g, cyl(.36, .42, .3), 'k', 0, 1.62, .95, Math.PI / 2); add(g, cyl(.26, .26, .36), 'g', 0, 1.62, .97, Math.PI / 2);
      } else if (d.body === 'barrel') {
        add(g, cyl(1.42, 1.2, 2.3, 28), 'a', 0, 1.65); add(g, ball(1.42, true), 'b', 0, 2.78, 0, 0, 0, 0, [1, .42, 1]);
        for (const y of [.75, 1.7, 2.6]) add(g, ring(1.4, .09), 'k', 0, y, 0, Math.PI / 2);
        add(g, cyl(.62, .62, .3), 'y', 0, 1.9, 1.32, Math.PI / 2); add(g, cyl(.46, .46, .36), 'g', 0, 1.9, 1.34, Math.PI / 2);
        for (const s of [-1, 1]) add(g, plate(.3, 1.2, .5), 'c', s * .95, 1.7, 1.05, 0, s * .7);
      } else if (d.body === 'cockpit') {
        add(g, plate(2.2, 1.3, 1.7, 1.15), 'b', 0, 1); add(g, plate(2.4, .5, 2, .9), 'a', 0, 1.85); add(g, ball(1.02), 'w', 0, 2.35, .25, 0, 0, 0, [1, .92, 1.1]);
        add(g, plate(.7, .9, .35), 'c', 0, 2.2, -.35); add(g, plate(.8, .3, .4), 'k', 0, 1.95, .75); add(g, ring(1.04, .1), 'y', 0, 2.1, .25, Math.PI / 2);
        for (const s of [-1, 1]) { add(g, plate(.5, 1.5, 1.6, .7), 'a', s * 1.18, 2.2); add(g, plate(.4, .3, .3), 'g', s * .75, 1.05, .82); } add(g, plate(1.9, .35, .9), 'a', 0, 3.02, -.5);
      } else {
        add(g, plate(2.6, 1.1, 1.9, 1.1), 'c', 0, .95); add(g, plate(3.2, 1.7, 2.2, .95), 'a', 0, 2.25); add(g, plate(2.2, .5, 1.5, .8), 'b', 0, 3.3);
        for (const s of [-1, 1]) { add(g, plate(.95, 1.2, .4), 'b', s * .92, 2.35, 1.12); for (const y of [-.32, 0, .32]) add(g, plate(.7, .16, .2), 'k', s * .92, 2.35 + y, 1.32); add(g, cyl(.2, .2, 1.1), 's', s * 1.05, 3.55, -.7); }
        add(g, plate(.6, .6, .4), 'y', 0, 1.15, 1); }
    }
    /* head */ {
      this.neck = G(this.torso, 0, H + .22); const g = G(w('head', this.neck)); add(g, cyl(.34, .42, .4), 'k', 0, -.02);
      if (d.head === 'visor') { add(g, plate(1.15, 1.05, 1.15, .86, .2), 'a', 0, .62); add(g, plate(.98, .3, .4), 'g', 0, .68, .46); add(g, plate(.7, .32, .4), 'b', 0, .26, .46); for (const s of [-1, 1]) add(g, cyl(.22, .22, .2), 'c', s * .6, .62, 0, 0, 0, Math.PI / 2); }
      if (d.head === 'crest') { add(g, plate(1.05, 1, 1.1, .85, .2), 'a', 0, .6); add(g, plate(.8, .5, .3), 'k', 0, .55, .46); for (const s of [-1, 1]) { add(g, plate(.28, .13, .12), 'g', s * .2, .64, .62, 0, 0, s * .15); add(g, plate(.2, .7, .5, .7), 'b', s * .58, .55); } add(g, plate(.24, 1.15, 1.2, .5), 'b', 0, 1.2, -.12, -.28); add(g, plate(.5, .22, .22), 'y', 0, .98, .52); }
      if (d.head === 'dome') { add(g, cyl(.75, .62, .3, 28), 'b', 0, .24); add(g, ball(.72, true), 'w', 0, .38, 0, 0, 0, 0, [1, 1.15, 1]); add(g, plate(.5, .3, .4), 'k', 0, .5); for (const s of [-1, 1]) add(g, ball(.12), 'g', s * .22, .68, .22); add(g, cyl(.03, .03, .7), 's', .3, 1.4, -.1, 0, 0, -.2); add(g, ball(.1), 'y', .37, 1.76, -.1); }
      if (d.head === 'hound') { add(g, plate(1.15, .9, 1.1, .8, .2), 'a', 0, .62); add(g, plate(.62, .45, .9, .8), 'b', 0, .4, .75); add(g, plate(.3, .2, .2), 'k', 0, .56, 1.2); for (const s of [-1, 1]) { add(g, plate(.36, .85, .3, .25), 'c', s * .42, 1.3, -.1, -.15, 0, -s * .16); add(g, plate(.28, .14, .14), 'g', s * .3, .76, .56, 0, 0, s * .28); } }
      if (d.head === 'lantern') { add(g, cyl(.6, .72, .95, 24), 'c', 0, .62); add(g, cyl(.46, .46, .3), 'k', 0, .62, .55, Math.PI / 2); add(g, cyl(.33, .33, .36), 'g', 0, .62, .57, Math.PI / 2); add(g, cyl(.2, .66, .3, 24), 'a', 0, 1.22); add(g, ring(.18, .05), 'y', 0, 1.5); }
    }
    /* arms */
    this.arm = {};
    for (const [k, s, slot] of [['L', 1, 'armL'], ['R', -1, 'armR']]) {   // facing +z, the robot's left is +x
      const sg = G(this.torso, s * (sh + .28), 2.45), g = G(w(slot, sg)), u = 1.75 * d.arms, f = 1.6 * d.arms, id = d[slot];
      g.scale.set(B, 1, B); add(g, ball(.55), 'k'); add(g, plate(1.25, 1.15, 1.45, .72, .2), 'b', s * .3, .22, 0, 0, 0, -s * .1); add(g, plate(.9, .2, 1.1), 'y', s * .36, -.36);
      add(g, plate(.66, u, .72, 1.1), 'a', s * .18, -u * .55);
      const e = G(g, s * .18, -u - .12); add(e, cyl(.38, .38, .8), 'k', 0, 0, 0, 0, 0, Math.PI / 2);
      const h = G(e, 0, -f);
      if (id === 'cannon') { add(e, plate(1.05, f * .9, 1.1, .85), 'c', 0, -f * .5); add(h, cyl(.42, .5, 1.1, 20), 's', 0, -.35); add(h, ring(.44, .1), 'y', 0, -.85, 0, Math.PI / 2); add(h, cyl(.3, .3, .14), 'g', 0, -.9); add(e, plate(.35, f * .6, .4), 'b', s * .6, -f * .5); }
      else { add(e, plate(.98, f * .85, 1.02, .8), id === 'claw' ? 'c' : 'b', 0, -f * .52); add(e, plate(.6, f * .5, .3), 'y', 0, -f * .5, .5);
        if (id === 'fist') { add(h, plate(.8, .75, .85, .95, .16), 'k', 0, -.25); for (let i = 0; i < 4; i++) add(h, plate(.19, .36, .3), 's', -.3 + i * .2, -.45, .38); add(h, plate(.26, .5, .3), 's', -s * .45, -.22, .22, 0, 0, s * .3); }
        if (id === 'drill') { this['drill' + k] = G(h, 0, -.1); add(this['drill' + k], cyl(.58, .02, 1.9, 7), 's', 0, -.9); add(this['drill' + k], cyl(.66, .66, .28), 'k'); for (let i = 0; i < 3; i++) add(this['drill' + k], ring(.44 - i * .14, .06), 'y', 0, -.45 - i * .45, 0, Math.PI / 2 + .25); }
        if (id === 'claw') { add(h, cyl(.45, .5, .35), 'k'); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, c = G(h); c.rotation.y = a; add(c, plate(.24, .8, .3), 's', 0, -.4, .42, -.45); add(c, cyl(.13, .01, .85, 6), 's', 0, -1.05, .42, .5); } } }
      const tip = G(h, 0, id === 'drill' ? -1.7 : id === 'cannon' ? -.95 : -.45);
      this.arm[k] = { sg, g, e, h, tip, s, id };
    }
    /* legs */
    this.leg = {}; const legsW = w('legs', hip), id = d.legs;
    if (tread) {
      const g = G(legsW, 0, -this.hipY); g.scale.set(B, 1, B); add(g, plate(1.7, 1, 1.9, .8), 'c', 0, 1.65); add(g, cyl(.7, .9, .4), 'k', 0, 2.2);
      this.wheels = []; for (const s of [-1, 1]) { const q = G(g, s * 1.35, .85); q.rotation.y = Math.PI / 2; add(q, plate(4.4, 1.7, 1.05, .78, .32), 'k'); add(q, plate(3, .5, 1.25, .8), 'b', 0, .72); for (const z of [-1.35, -.45, .45, 1.35]) this.wheels.push(add(q, cyl(.42, .42, 1.16, 10), 's', z, -.3, 0, Math.PI / 2)); add(q, plate(.5, .3, 1.3), 'y', -1.6, .5); }
    } else {
      add(legsW, plate(1.75 * B, .75, 1.4 * B, .8), 'c', 0, .05); add(legsW, plate(.6, .7, .4), 'y', 0, -.1, .7 * B);
      for (const [k, s] of [['L', 1], ['R', -1]]) {
        const wdt = { pillar: 1, sprinter: .78, stomper: 1.3 }[id] * B, t = G(legsW, s * (.72 * B + (id === 'stomper' ? .15 : 0)), 0), n = G(t, 0, -l1), a = G(n, 0, -l2);
        add(t, ball(.42 * B), 'k'); add(n, cyl(.36 * B, .36 * B, .95 * wdt), 'k', 0, 0, 0, 0, 0, Math.PI / 2);
        if (id === 'pillar') { add(t, plate(.88 * B, l1 * .8, .95 * B, 1.1), 'a', 0, -l1 * .5); add(n, plate(1.12 * B, l2 * .95, 1.2 * B, .78), 'c', 0, -l2 * .55); add(n, plate(.8 * B, .75, .4), 'b', 0, .06, .5 * B); add(n, plate(.4, l2 * .5, .25), 'y', 0, -l2 * .55, .62 * B); add(a, plate(1.15 * B, .62, 1.9 * B, .8), 'b', 0, -.3, .22); }
        if (id === 'sprinter') { add(t, plate(.95 * B, l1 * .85, 1.15 * B, 1.2, .2), 'b', 0, -l1 * .42); add(n, plate(.46 * B, l2, .55 * B, 1.3), 's', 0, -l2 * .5); add(n, plate(.62 * B, l2 * .55, .4, .7), 'a', 0, -l2 * .4, .3 * B); add(n, plate(.16, l2 * .8, .7, .5), 'y', 0, -l2 * .35, -.5 * B); for (const z of [-.28, .28]) add(a, plate(.34 * B, .5, 1.5 * B, .6), 'c', z * B, -.34, .35, 0, z * .5); add(a, plate(.3 * B, .4, .8), 'k', 0, -.38, -.4); }
        if (id === 'stomper') { add(t, plate(1.1 * B, l1 * .8, 1.2 * B), 'a', 0, -l1 * .45); add(n, plate(1.65 * B, l2 * .95, 1.75 * B, .62, .16), 'b', 0, -l2 * .58); for (const q of [-.4, .4]) add(n, cyl(.16, .16, l2 * .7), 's', q * B, -l2 * .5, -.8 * B); add(a, cyl(1.02 * B, 1.2 * B, .62, 8), 'k', 0, -.3, .1); add(a, cyl(.8 * B, 1 * B, .3, 8), 'y', 0, .02, .1); }
        this.leg[k] = { t, n, a, s };
      }
    }
    /* back */ {
      const g = G(w('back', this.torso), 0, 2.1, -.95 * B); this.jets = [];
      if (d.back !== 'none') add(g, plate(1.6, 1.5, .7, .85), 'k', 0, 0, -.1);
      const jet = (p, x, y, z, r) => { const j = add(p, memo('jet', () => new THREE.ConeGeometry(1, 1, 14).rotateX(Math.PI).translate(0, -.5, 0)), 'g', x, y, z); j.castShadow = false; j.userData.r = r; j.scale.setScalar(.001); this.jets.push(j); };
      if (d.back === 'thrusters') for (const s of [-1, 1]) { add(g, plate(.95, 2, 1, .7, .2), 'a', s * .85, .1, -.55, .12); add(g, cyl(.36, .55, .7), 's', s * .85, -1.15, -.65); add(g, plate(.2, 1.2, .8, .4), 'b', s * 1.35, .5, -.6, 0, 0, -s * .3); jet(g, s * .85, -1.45, -.65, .45); }
      if (d.back === 'wings') { for (const s of [-1, 1]) for (const [i, r] of [[0, -.95], [1, -1.4], [2, -1.85]]) { const q = G(g, s * .5, .35, -.3); q.rotation.set(0, s * .28, s * r); add(q, plate(.85 - i * .1, 4.3 - i * .7, .2, .3), i % 2 ? 'b' : 'a', 0, 2.3 - i * .3); add(q, plate(.25, 1.6, .28, .5), 'y', 0, 1.3); } jet(g, 0, -.8, -.4, .4); add(g, cyl(.3, .45, .5), 's', 0, -.75, -.4); }
      this.rail = []; if (d.back === 'rails') for (const s of [-1, 1]) { const q = G(g, s * .85, 1.75, -.1); add(q, plate(.7, .8, 1.5), 'b'); add(q, cyl(.22, .26, 3.6, 14), 's', 0, .1, 1.9, Math.PI / 2); add(q, cyl(.32, .32, .5, 14), 'y', 0, .1, 3.5, Math.PI / 2); add(g, plate(.4, 1.6, .5), 'k', s * .85, .8, -.2); this.rail.push(G(q, 0, .1, 3.9)); }
    }
    this.joints = { torso: bodyW, head: W.head, legs: legsW, back: W.back, armL: this.arm.L.g, foreL: this.arm.L.e, armR: this.arm.R.g, foreR: this.arm.R.e };
    for (const k of ['L', 'R']) if (this.leg[k]) { this.joints['thigh' + k] = this.leg[k].t; this.joints['shin' + k] = this.leg[k].n; }
    for (const [k, g] of Object.entries(this.joints)) g.userData.joint = k;
    /* free-form extras */
    this.extraMeshes = [];
    d.extras.forEach((x, i) => { for (const mir of x.mirror ? [0, 1] : [0]) {
      const jn = mir ? x.j.replace(/[LR]$/, c => c === 'L' ? 'R' : 'L') : x.j, j = this.joints[jn]; if (!j) continue;
      const E = EXTRAS[x.shape], o = new THREE.Mesh(memo('x' + x.shape, E.g), this.mat[x.mat]), n = new THREE.Vector3(...x.n), p = new THREE.Vector3(...x.p); if (mir) { n.x *= -1; p.x *= -1; }
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (mir ? -1 : 1) * x.spin));
      o.scale.set(x.size, x.size * x.long, x.size); o.position.copy(p).addScaledVector(n, E.up * x.size * x.long); o.castShadow = o.receiveShadow = true; o.userData.extra = i; j.add(o); this.extraMeshes.push(o);
    } });
    // scale so the crown of the head sits at the chosen height
    this.unit = this.hipY + .55 + H + 1.5; this.S = d.height / this.unit; this.root.scale.setScalar(this.S); this.radius = (sh + .9 * B) * this.S * .8; this.legSpan = (l1 + l2) * this.S;
    drop.forEach((k, i) => { this.fall[k] = { t: -i * .22, done: false }; }); this.pose(0, 0);
  }
  dropAll() { ['legs', 'body', 'armL', 'armR', 'back', 'head'].forEach((k, i) => this.fall[k] = { t: -i * .3, done: false }); }
  get assembling() { return Object.keys(this.fall).length > 0; }

  // v = ground speed in m/s
  pose(dt, v, o = {}) {
    this.t += dt; const d = this.d, tread = d.legs === 'treads', max = o.max || 20, f = Math.min(1, v / max);
    this.swing += (f - this.swing) * Math.min(1, dt * 8); this.air += ((o.air ? 1 : 0) - this.air) * Math.min(1, dt * 9);
    const S = (this.l1 + this.l2) * (.28 + .5 * this.swing), old = this.phase;
    if (!tread && v > .3 && !o.air) { this.phase = (this.phase + v / this.S * dt / (2 * S)) % 1; for (const e of [0, .5]) if ((old < e || old > this.phase && e === 0) && (e === 0 ? old > this.phase : this.phase >= e && old < e)) this.onStep(e ? 'R' : 'L'); }
    const m = Math.min(1, this.swing * 3), crouch = (o.crouch || 0) * .28 * (this.l1 + this.l2);
    let dip = -crouch + Math.sin(this.t * 1.6) * .03;
    if (!tread) {
      dip -= m * (.1 + .14 * this.swing) * (1 + Math.cos(this.phase * Math.PI * 4)) * (this.l1 + this.l2) * .2; const hipH = this.hipY + dip - this.ank;
      for (const [k, off] of [['L', 0], ['R', .5]]) {
        const L = this.leg[k], p = (this.phase + off) % 1; let z, y = 0;
        if (p < .5) z = S * (.5 - p * 2); else { const q = (p - .5) * 2; z = S * (-.5 + q); y = Math.sin(q * Math.PI) * (this.l1 + this.l2) * (.1 + .14 * this.swing); }
        z *= m; y *= m; z += this.air * (k === 'L' ? .5 : -.9); y += this.air * (k === 'L' ? .9 : .35);
        const dy = hipH - y, D = Math.min(this.l1 + this.l2 - .01, Math.hypot(z, dy)), a0 = Math.atan2(z, dy), al = Math.acos(Math.min(1, D / (2 * this.l1))); // both segments are equal
        L.t.rotation.x = -(a0 + al); L.n.rotation.x = 2 * al; L.a.rotation.x = -(L.t.rotation.x + L.n.rotation.x) + this.air * .35;
      }
    } else this.wheels.forEach(q => q.rotation.y -= v / this.S * dt * 2);
    this.hips.position.y = this.hipY + dip; const sw = Math.sin(this.phase * Math.PI * 2) * m;
    this.lean += ((o.lean || 0) - this.lean) * Math.min(1, dt * 5);
    this.torso.rotation.set(.04 + this.swing * .13 + this.lean, tread ? 0 : -sw * .14, 0); this.neck.rotation.set(-.04 - this.swing * .1, sw * .1 + (o.look || 0), 0);
    for (const k of ['L', 'R']) {
      const A = this.arm[k], s = A.s, c = this.punch[k] = Math.max(0, this.punch[k] - dt / .55), q = 1 - c, gun = A.id === 'cannon';
      let x = (tread ? 0 : sw * s * .55) - .08, e = -.35 - this.swing * .5, z = s * (.1 + this.air * .25);
      if (c > 0) { const ext = gun ? Math.min(1, q * 8) * (q > .75 ? (1 - q) * 4 : 1) : q < .28 ? -q / .28 * .5 : q < .5 ? -.5 + (q - .28) / .22 * 1.5 : 1 - (q - .5) * 2, r = Math.max(0, ext);
        x = -.1 - r * 1.42 + Math.min(0, ext) * -.9; e = gun ? -.1 * (1 - r) : -.35 - (1 - r) * 1.25; z = s * .08; this.torso.rotation.y += -s * ext * (gun ? .08 : .45); }
      A.sg.rotation.set(x, 0, z); A.e.rotation.x = e; if (this['drill' + k] && d['arm' + k] === 'drill') this['drill' + k].rotation.y += dt * (c > 0 ? 40 : 1.5);
    }
    for (const j of this.jets) { const p = (o.jet || 0) * (.85 + Math.random() * .3); j.scale.set(Math.max(.001, p * j.userData.r), Math.max(.001, p * 2.6), Math.max(.001, p * j.userData.r)); }
    for (const [k, w] of Object.entries(this.wrap)) { const F = this.fall[k]; if (!F) { w.position.set(0, 0, 0); w.visible = true; continue; }
      F.t += dt; const q = Math.min(1, F.t / .62); w.visible = q > 0; w.position.y = (1 - q * q) * 30; if (q >= 1) { delete this.fall[k]; w.position.y = 0; this.onLand(k); } }
  }
  world(g) { return g.getWorldPosition(new THREE.Vector3()); }
}
