// 巨大ボス「火喰」との戦いの計算（描画なし）。ボスの部位は、機体と同じ形の値を持つ「敵」として S.u の後ろに並ぶ
import { MECHS, RAIDS, RAID as Q } from './data.js';
import { Sim, clamp, wrap } from './sim.js';
import { AI } from './ai.js';
import { ZoneAI } from './zone.js';
const GROW = .33;   // 4人目から1人ごとに、ボスの耐久を何割ふやすか
export const K = 1.7;   // 模型の1目盛りが、戦場では何目盛りか
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ease = t => t * t * (3 - 2 * t), mixp = (a, b, k) => a + (b - a) * k;
export const PART = [['legR', '右脚', 26, 7, 'leg', '右脚'], ['legL', '左脚', 26, 7, 'leg', '左脚'], ['head', 'とさか', 14, 7.5, 'head', 'とさか'], ['turR', '誘導弾の砲座', 13, 7, 'tur', '誘導弾'], ['turL', '連装砲', 13, 7, 'tur', '連装砲'], ['core', '胸の炉', 15, 8.5, 'core', '炉']];
export class Raid extends Sim {
  get parts() { return PART; } get mis0() { return 'turR'; } get gun0() { return 'turL'; }   // 誘導弾を撃つ部位と、砲を撃つ部位
  get trunk() { return [12, 24, 60]; } get hull() { return [42, 16, 19, 10.5, 11.5, 2]; }   // 胴の太さと高さ / 弾が当たる胴の形（高さ・倒れたとき・前後・左右・上下・前へのずれ）
  mkFeet() { return [-1, 1].map(s => ({ s, x: 0, y: 0, z: 0, p: 1, a: null, b: null, T: .7, hold: false })); }
  legList() { return this.u.filter(u => u.grp === 'leg'); }
  downed() { return this.legList().every(p => p.hp <= 0); }
  constructor(a, _, seed = 1, map = 'hearth', lv = 1) {
    super(a, [], seed, map); this.map = RAIDS[map]; this.q = { ...Q, ...this.map.q }; const N = this.u.length, big = 1 + (N - 3) * GROW; if (N > 3) for (const k of ['boss', 'leg', 'tur', 'head', 'need']) this.q[k] = Math.round(this.q[k] * big); this.R = this.map.R; this.cover = this.map.cover.map(c => [...c]); this.cov0 = [...this.cover]; this.raid = true; this.lv = lv; this.limit = Q.limit; this.lives = this.lives0 = Q.lives + Math.max(0, N - 3) * 2; this.tele = []; this.waves = []; this.mis = []; this.tid = 1; this.n = this.u.length;
    this.u.forEach((u, i) => { Object.assign(u, { x: [0, -26, 26, -52, 52, 0][i], z: -112 - [0, 4, 4, 8, 8, 22][i], yaw: 0, wait: 0, next: u.k, kills: 0, deaths: 0, brk: 0, total: 0, safe: 0 }); });
    const H = Q.bhp[lv]; this.B = { x: 0, z: 14, yaw: Math.PI, vx: 0, vz: 0, hp: this.q.boss * H, max: this.q.boss * H, phase: 0, act: null, gap: 1.2, down: 0, downT: 0, open: 0, tgt: 0, tgT: 0, last: '', tail: 0, flame: 0, fa: 0, run: 0, lean: 0, hot: 0, hd: { x: 0, y: 70, z: 0 }, hg: null, feet: this.mkFeet(), heat: 0, dead: 0 };
    for (const [k, name, h, r, g, sh] of this.parts) { const hp = (g === 'leg' ? this.q.leg : g === 'tur' ? this.q.tur : g === 'head' ? this.q.head : 1e9) * H; this.u.push({ part: k, grp: g, i: this.u.length, k: { leg: 'bleg', head: 'bhead', tur: 'btur', core: 'core' }[g], team: 1, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, hp, st: 0, stun: 0, act: null, cd: {}, prev: {}, dealt: 0, tgt: -1, en: 100, broke: false, d: { name, sh, h, r, hp, poise: 1e9, t: { armor: 1 }, m: {}, p: {}, beats: [], loses: [], color: '#ff7a2a' } }); }
    this.P = Object.fromEntries(this.u.slice(this.n).map(u => [u.part, u])); this.me = { i: this.P.head.i, team: 1, x: 0, z: 0, d: { t: {}, color: '#ff7a2a' }, dealt: 0 }; for (const f of this.B.feet) Object.assign(f, this.home(f)); this.place(9);
  }
  mk(...a) { const u = super.mk(...a); u.d = { ...u.d, hp: Math.round(u.d.hp * Q.hp) }; u.hp = u.d.hp; return u; }
  loc(lx, lz) { const B = this.B, s = Math.sin(B.yaw), c = Math.cos(B.yaw); return { x: B.x + c * lx + s * lz, z: B.z - s * lx + c * lz }; }
  home(f, t = 0) { const p = this.loc(f.s * (11.9 + this.B.down * 3), -1.2 + this.B.down * 4); return { x: p.x + this.B.vx * t, z: p.z + this.B.vz * t }; }
  live() { return this.u.filter(u => !u.part && u.hp > 0); }
  open(p) { return p.hp > 0 && (p.part !== 'core' || this.B.open > .5); }
  foes(u) { return u.team ? this.live() : this.u.filter(p => p.part && this.open(p)); }
  foe(u) { if (u.team) return this.u[this.B.tgt]; const c = this.u[u.tgt]; if (c && c.part && this.open(c)) return c; let b = null, bd = 1e9; for (const p of this.foes(u)) { const d = dist(p, u) + p.y * 1.5 - (p.part === 'core' ? 90 : 0); if (d < bd) { bd = d; b = p; } } if (b) u.tgt = b.i; return b || this.P.head; }
  unit(u, dt, I) { if (!u.part) super.unit(u, dt, I); }
  // 高い部位にも刃が届くか: 部位の下端〜上端のどこかが近ければよい
  melee(u, W, o = {}) { const L = []; for (const p of this.u) if (p.part && p.hp > 0) { L.push([p, p.y]); p.y = clamp(u.y, p.y - (u.y > 6 ? 9 : 0), p.y + p.d.h); } const r = super.melee(u, W, o); for (const [p, y] of L) p.y = y; return r; }
  // ---- 傷
  hurt(a, b, dmg, st, o = {}) {
    if (!b.part) return super.hurt(a, b, dmg * (o.raw ? 1 : Q.dmg[this.lv]), st, o); const B = this.B; if (a.part || !this.open(b) || this.over) return 'miss';
    const k = { leg: b.broke ? .95 : .6, head: b.broke ? 1 : .75, tur: .6, core: 1.9 }[b.grp] * (o.heavy ? 1.12 : 1), v = dmg * k; b.hp -= dmg * (o.heavy ? 1.15 : 1); B.hp -= v; if (this.guest) { b.hp = Math.max(1, b.hp); B.hp = Math.max(1, B.hp); } a.dealt += v; b.st = Math.min(1, b.st + .1); if (b.part === 'core') B.heat += v;
    this.emit('hit', { u: b.i, by: a.i, dmg: v, p: o.p ? { ...o.p } : null, heavy: !!o.heavy, shot: !!o.shot, core: b.part === 'core' });
    if (B.hp <= 0) { B.hp = 0; B.dead = 1; B.act = null; this.tele.length = this.mis.length = this.waves.length = 0; B.flame = 0; this.over = { win: 0, by: a.i, t: this.t }; this.emit('bdead', { by: a.i }); return 'hit'; }
    if (b.hp <= 0) this.snap(a, b); return 'hit';
  }
  snap(a, b) {   // 部位が壊れた
    const B = this.B, first = !b.broke; b.broke = true; a.brk = (a.brk || 0) + 1; this.emit('part', { u: b.i, by: a.i, k: b.part, first }); for (const u of this.u) if (u.tgt === b.i) u.tgt = -1;
    if (b.grp === 'head') { b.hp = b.d.hp = 1e8; b.d.name = '頭'; if (B.act && ['beam', 'flame'].includes(B.act.n)) this.stop(); this.stagger(2.6); return; } b.hp = 0;
    if (b.grp === 'tur') { B.hp = Math.max(1, B.hp - 900); this.tele = this.tele.filter(t => t.src !== b.part); if (B.act?.n === (b.part === this.mis0 ? 'missile' : 'cannon')) this.stop(); return; }
    if (this.downed()) this.fall(Q.down); else this.stagger(this.q.knee || 3.2);
  }
  stop() { const B = this.B; B.act = null; B.flame = 0; B.run = 0; B.hg = null; B.lean = 0; this.tele = this.tele.filter(t => t.keep); for (const f of B.feet) f.hold = false; }
  stagger(T) { if (this.B.downT > 0) return; this.stop(); this.act0('knee', { T }); this.emit('knee', {}); }
  fall(T) { const B = this.B; if (B.downT > 0) return; this.stop(); B.downT = T; B.heat = 0; this.emit('fall', {}); for (const u of this.live()) u.hp = Math.min(u.d.hp, u.hp + u.d.hp * Q.heal); }
  rise() { const B = this.B; B.open = 0; for (const p of this.legList()) { if (p.hp <= 0) p.hp = p.d.hp *= .8; } for (const u of this.u) if (u.tgt === this.P.core.i) u.tgt = -1; this.emit('rise', {}); this.waves.push({ x: B.x, z: B.z, r: 10, v: 70, max: 62, dmg: 45, hit: new Set() }); B.gap = 1.2; }
  lost(a, b) { if (b.part) return; b.deaths++; b.total += b.dealt; b.dealt = 0; b.next = b.k; this.emit('ko', { u: b.i, by: a.i, last: false }); if (this.lives > 0) { this.lives--; b.wait = Q.respawn; } else { b.wait = 0; b.out = true; } }
  spawn(u) {
    const B = this.B; let best = null, bs = -1; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = { x: Math.sin(a) * (this.R - 18), z: Math.cos(a) * (this.R - 18) }, s = Math.min(dist(p, B), 170) - Math.min(...this.live().map(q => dist(q, p)), 200) * .25; if (s > bs) { bs = s; best = p; } }
    const { kills, deaths, brk, total } = u; Object.assign(u, this.mk(u.i, u.next, 0, best.x, best.z, Math.atan2(B.x - best.x, B.z - best.z)), { kills, deaths, brk, total, wait: 0, next: u.next, safe: Q.safe }); this.emit('spawn', { u: u.i });
  }
  // ---- 1コマ
  step(dt, inp) {
    for (const u of this.u) { if (u.part) { u.st = Math.max(0, u.st - dt * .5); continue; } if (u.hp <= 0) { if (!this.over && u.wait > 0 && (u.wait -= dt) <= 0 && !this.guest) this.spawn(u); continue; } if (u.act) u.safe = 0; u.safe -= dt; }
    super.step(dt, inp);
  }
  push() {
    const L = this.u.splice(this.n); super.push(); this.u.push(...L); const B = this.B, C = L.filter(p => p.hp > 0 || p.grp === 'leg').map(p => [p.x, p.z, p.d.r * (p.grp === 'leg' ? .7 : .9), p.y, p.y + p.d.h]); { const [r, y0, y1] = this.trunk; C.push([B.x, B.z, r, mixp(y0, 0, B.down) + (B.y || 0), y1 + (B.y || 0)]); }
    for (const u of this.live()) for (const [x, z, r, y0, y1] of C) { if (u.y > y1 || u.y + 14 < y0) continue; const dx = u.x - x, dz = u.z - z, h = Math.hypot(dx, dz) || .01, m = r + u.d.r; if (h < m) { u.x = x + dx / h * m; u.z = z + dz / h * m; } }
  }
  fly(dt) {
    super.fly(dt); const B = this.B, H = this.hull, cy = mixp(H[0], H[1], B.down) + (B.y || 0), s = Math.sin(B.yaw), c = Math.cos(B.yaw);   // 胴に当たった弾は、狙っていた部位の傷になる（胴を突き抜けない）
    for (const q of this.shots) { if (this.u[q.own]?.team !== 0) continue; const dx = q.x - B.x, dz = q.z - B.z, f = dx * s + dz * c + H[5], l = dx * c - dz * s; if ((f / H[2]) ** 2 + (l / H[3]) ** 2 + ((q.y - cy) / H[4]) ** 2 > 1) continue; const a = this.u[q.own]; let t = this.u[q.to]; if (!t?.part || !this.open(t)) t = this.foe(a); const p = { x: q.x, y: q.y, z: q.z }; q.dead = 1; if (q.kind === 'hook') this.hooked(a, t, q); else this.hurt(a, t, q.dmg * .85, 0, { shot: true, heavy: q.heavy, kind: q.kind, p }); }
    this.shots = this.shots.filter(q => !q.dead);
  }
  judge(dt) {
    if (this.over) { if (this.B.dead) this.B.down = Math.min(1, this.B.down + dt * .55); this.legs(dt); this.place(dt); return; } this.brain(dt);
    if (!this.live().length && !this.u.some(u => !u.part && u.wait > 0)) this.over = { win: 1, t: this.t }; else if (this.t >= this.limit) this.over = { win: 1, t: this.t, time: true };
  }
  // ---- 予告と当たり
  mark(o) { const t = { id: this.tid++, t: 0, a: 0, ...o }; this.tele.push(t); return t; }
  inside(t, u, pad = 0) {
    const dx = u.x - t.x, dz = u.z - t.z, d = Math.hypot(dx, dz); if (t.k === 'c') return d < t.r + pad; if (t.k === 'h') return true;
    if (t.k === 'f') return d < t.r + pad && (d < 6 || Math.abs(wrap(Math.atan2(dx, dz) - t.a)) < t.w + pad / Math.max(8, d)); const s = Math.sin(t.a), c = Math.cos(t.a), f = dx * s + dz * c; return f > -pad && f < t.r + pad && Math.abs(dx * c - dz * s) < t.w + pad;
  }
  strike(t, dmg, o = {}) { let n = 0; for (const u of this.live()) if (u.y < (o.top ?? 9) && this.inside(t, u, u.d.r * .6) && !(o.block && this.shade(t, u)) && !(o.once && o.once.has(u.i))) { o.once?.add(u.i); this.bite(u, dmg, o.st ?? 100, { x: o.cx ?? t.x, z: o.cz ?? t.z }, o); n++; } return n; }
  bite(u, dmg, st, c, o = {}) { Object.assign(this.me, { x: c.x, z: c.z }); return this.hurt(this.me, u, dmg, st, { heavy: o.heavy ?? true, push: o.push ?? 60, sure: o.sure, raw: o.raw, p: { x: u.x, y: u.y + 8, z: u.z } }); }
  // 防壁のかげか
  shade(a, u) { const dx = u.x - a.x, dz = u.z - a.z, L = Math.hypot(dx, dz) || 1; for (const [x, z, r] of this.cover) { const t = ((x - a.x) * dx + (z - a.z) * dz) / (L * L); if (t < .08 || t > 1) continue; if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r * .95) return true; } return false; }
  ray(x, z, a, len, pad = 0) { let k = len; const s = Math.sin(a), c = Math.cos(a); for (const [p, q, r] of this.cover) { const ex = p - x, ez = q - z, f = ex * s + ez * c, l = Math.abs(ex * c - ez * s), R = r + pad; if (f > 0 && l < R) k = Math.min(k, f - Math.sqrt(R * R - l * l)); } return Math.max(4, k); }
  // ---- ボスの頭脳
  act0(n, o = {}) { this.B.act = { n, t: 0, ...o }; this.B.last = n; this.emit('bact', { n }); }
  brain(dt) {
    const B = this.B, P = this.P; for (const t of this.tele) t.t += dt; this.tele = this.tele.filter(t => t.t < t.T);
    for (const w of this.waves) { w.r += w.v * dt; for (const u of this.live()) if (u.y < 4 && !w.hit.has(u.i) && Math.abs(dist(u, w) - w.r) < 3 + w.v * dt) { w.hit.add(u.i); this.bite(u, w.dmg, 40, w, { heavy: false, push: 30 }); } } this.waves = this.waves.filter(w => w.r < w.max);
    for (const m of this.mis) { m.t += dt; if (m.t >= m.T) { m.dead = 1; this.emit('boom', { p: { x: m.x, y: 1, z: m.z }, r: 9.5 }); this.strike({ k: 'c', x: m.x, z: m.z, r: 9.5 }, 84, { st: 60, push: 28 }); } } this.mis = this.mis.filter(m => !m.dead);
    const ph = B.hp < B.max * .25 ? 2 : B.hp < B.max * .6 ? 1 : 0; if (ph > B.phase) { B.phase = ph; B.need = true; this.emit('phase', { n: ph }); }
    B.tgT -= dt; const L = this.live(); if (L.length && (B.tgT <= 0 || !(this.u[B.tgt]?.hp > 0))) { B.tgT = 4.5 + this.rnd() * 3; let bs = -1e9; for (const u of L) { const s = -dist(u, B) * .5 + this.rnd() * 60 - (u.i === B.tgt ? 18 : 0); if (s > bs) { bs = s; B.tgt = u.i; } } }
    const T = this.u[B.tgt], d = dist(T, B), ang = wrap(Math.atan2(T.x - B.x, T.z - B.z) - B.yaw); let turn = .55 + B.phase * .12, sp = 0, md = B.yaw;
    if (B.downT > 0) { B.downT -= dt; B.down = Math.min(1, B.down + dt * 1.15); B.open = B.downT > .9 ? Math.min(1, B.open + (B.down > .8 ? dt * 2.2 : 0)) : Math.max(0, B.open - dt * 1.6); turn = 0; if (B.open > .5 && !B.told) { B.told = true; for (const u of this.live()) u.tgt = P.core.i; this.emit('core', {}); } if (B.downT <= 0) { B.told = false; this.rise(); } }
    else { B.down = Math.max(0, B.down - dt * .8); if (!B.act) B.open = Math.max(0, B.open - dt * 2);
      if (B.act) { const r = this.run(B.act, dt, T, d, ang) || {}; turn *= r.turn ?? .25; sp = r.sp || 0; md = r.md ?? B.yaw; }
      else { const LL = this.legList(), slow = 1 - .45 * Math.min(1, LL.filter(p => p.hp <= 0).length * 2 / LL.length); sp = d > 30 ? (11 + B.phase * 3) * slow * clamp(1.3 - Math.abs(ang), .15, 1) : 0; B.gap -= dt; if (B.down < .1 && L.length && (B.gap <= 0)) this.choose(T, d, ang); } }
    B.yaw = wrap(B.yaw + clamp(ang, -turn * dt, turn * dt)); const k = 1 - Math.exp(-(B.run ? 5 : 2.2) * dt); B.vx += (Math.sin(md) * sp - B.vx) * k; B.vz += (Math.cos(md) * sp - B.vz) * k; B.x += B.vx * dt; B.z += B.vz * dt; const h = Math.hypot(B.x, B.z), m = this.R - 24; if (h > m) { B.x *= m / h; B.z *= m / h; }
    if (!B.run) for (const [x, z, r] of this.cover) { const dx = B.x - x, dz = B.z - z, q = Math.hypot(dx, dz) || 1, n = r + 15; if (q < n) { B.x = x + dx / q * n; B.z = z + dz / q * n; } }
    this.legs(dt); this.place(dt);
  }
  choose(T, d, ang) {
    if (this.guest) return;   // 次の手は部屋主が決める
    const B = this.B, P = this.P, R = this.rnd, ph = B.phase, fr = Math.abs(ang), O = []; if (B.need) { B.need = false; B.heat = 0; return this.act0('heat'); }
    const add = (n, w, ok = true) => { if (ok && n !== B.last) O.push([n, w]); }, back = this.live().some(u => dist(u, B) < 44 && Math.abs(wrap(Math.atan2(u.x - B.x, u.z - B.z) - B.yaw)) > 2.2), legs = (P.legR.hp > 0) + (P.legL.hp > 0);
    add('stomp', 3, d < 36); add('kick', 3, d < 46 && fr < .7 && legs === 2); add('peck', 3.2, d < 48 && d > 14 && fr < .8); add('tail', 5, back); add('flame', 2.8, d < 74 && fr < 1.1); add('missile', 2.6, P.turR.hp > 0); add('cannon', 2.8, P.turL.hp > 0 && d > 32); add('beam', 3, ph > 0 && !P.head.broke && d > 28 && fr < .9); add('charge', 3.4, d > 52 && fr < .8 && legs > 0); add('heat', 1.4, ph === 2 && this.t - (B.heatT || 0) > 45);
    if (!O.length) { B.gap = .4; return; } let s = O.reduce((a, o) => a + o[1], 0) * R(); for (const [n, w] of O) if ((s -= w) <= 0) return this.act0(n); this.act0(O[0][0]);
  }
  run(A, dt, T, d, ang) {
    const B = this.B, P = this.P, t0 = A.t; A.t += dt; const t = A.t, at = q => t0 < q && t >= q, first = t0 === 0, end = () => { this.stop(); B.gap = Q.gap[B.phase] * (.7 + this.rnd() * .6) * [1.25, 1, .85][this.lv]; }, to = (x, y, z, r = 5) => { B.hg = { x, y, z, r }; };
    switch (A.n) {
      case 'knee': { B.down = Math.min(.42, B.down + dt * 1.6); B.lean = 0; if (t > A.T) end(); return { turn: 0 }; }
      case 'stomp': {
        if (first) { const l = this.loc(0, 0), side = (T.x - l.x) * Math.cos(B.yaw) - (T.z - l.z) * Math.sin(B.yaw) > 0 ? 1 : -1; let f = B.feet[side > 0 ? 1 : 0]; if (this.P[f.s < 0 ? 'legR' : 'legL'].hp <= 0) f = B.feet[f.s < 0 ? 1 : 0]; A.f = f; const h = this.home(f), dx = T.x + T.vx * .3 - h.x, dz = T.z + T.vz * .3 - h.z, q = Math.min(1, 24 / (Math.hypot(dx, dz) || 1)); A.p = { x: h.x + dx * q, z: h.z + dz * q }; A.a = { x: f.x, z: f.z }; f.hold = true; f.p = 1; this.mark({ k: 'c', ...A.p, r: 19, T: 1.15 }); }
        const f = A.f, W = 1.15; B.lean = -f.s * Math.min(1, t * 2) * (t < W + .3 ? 1 : 0); if (t < W) { const k = ease(Math.min(1, t / .8)); f.x = mixp(A.a.x, A.p.x, k); f.z = mixp(A.a.z, A.p.z, k); f.y = t < 1.0 ? 21 * ease(Math.min(1, t / .7)) : 21 * (1 - ((t - 1) / .15) ** 2); } else f.y = 0;
        if (at(W)) { f.y = 0; this.emit('slam', { p: { ...A.p, y: 0 }, r: 19, big: 1 }); this.strike({ k: 'c', ...A.p, r: 19 }, 195, { push: 70 }); if (B.phase > 0) this.waves.push({ ...A.p, r: 8, v: 58, max: 78, dmg: 80, hit: new Set() }); } if (t > 1.95) end(); return { turn: 0 }; }
      case 'kick': {
        const W = .95; if (first) { A.f = B.feet[ang > 0 ? 1 : 0]; A.f.hold = true; A.a = { x: A.f.x, z: A.f.z }; A.m = this.mark({ k: 'f', x: B.x, z: B.z, a: B.yaw + clamp(ang, -.5, .5), w: .52, r: 46, T: W }); } const f = A.f, s = Math.sin(A.m.a), c = Math.cos(A.m.a); B.lean = -f.s * (t < 1.3 ? 1 : 0);
        if (t < W - .16) { const k = ease(t / (W - .16)); f.x = mixp(A.a.x, B.x - s * 16 + c * f.s * 9, k); f.z = mixp(A.a.z, B.z - c * 16 - s * f.s * 9, k); f.y = 17 * k; } else { const k = clamp((t - W + .16) / .3, 0, 1); f.x = B.x + s * mixp(-16, 38, k) + c * f.s * 9 * (1 - k); f.z = B.z + c * mixp(-16, 38, k) - s * f.s * 9 * (1 - k); f.y = 17 - 12 * Math.sin(k * Math.PI) + (k === 1 ? 0 : 0); if (t > W + .14) { const q = ease(clamp((t - W - .3) / .45, 0, 1)), h = this.home(f); f.x = mixp(f.x, h.x, q); f.z = mixp(f.z, h.z, q); f.y *= 1 - q; } }
        if (at(W)) { this.emit('swipe', { p: { x: B.x + s * 34, y: 6, z: B.z + c * 34 }, a: A.m.a }); this.strike({ ...A.m, x: B.x, z: B.z }, 205, { push: 105, top: 14 }); } if (t > 1.75) { f.y = 0; end(); } return { turn: 0 }; }
      case 'peck': {
        const n = B.phase === 2 ? 3 : 1, W = .9, L = 1.5, k = Math.min(n - 1, Math.floor(t / L)), q = t - k * L; if (first || Math.floor(t0 / L) < k && k < n) { const a = B.yaw + clamp(ang, -.7, .7), r = clamp(d, 20, 44); A.p = { x: B.x + Math.sin(a) * r, z: B.z + Math.cos(a) * r }; this.mark({ k: 'c', ...A.p, r: 11.5, T: W }); A.k = k; }
        const h = this.loc(0, 10); if (q < W - .2) to(mixp(h.x, A.p.x, .15), 74, mixp(h.z, A.p.z, .15), 6); else { to(A.p.x, 3, A.p.z, 16); B.lean = 0; B.dip = 1; } if (q < W && t >= W - .2 + k * L || q >= W) B.dip = 1; if (t0 < k * L + W && t >= k * L + W) { this.emit('slam', { p: { ...A.p, y: 0 }, r: 11 }); this.strike({ k: 'c', ...A.p, r: 11.5 }, 185, { push: 50 }); } if (t > (n - 1) * L + 2.0) { B.dip = 0; end(); } return { turn: q < .5 ? .5 : 0 }; }
      case 'tail': { const W = .85; if (first) A.m = this.mark({ k: 'f', x: B.x, z: B.z, a: B.yaw + Math.PI, w: .95, r: 48, T: W }); A.s ||= this.rnd() < .5 ? -1 : 1; B.tail = t < W - .15 ? -A.s * ease(t / (W - .15)) : t < W + .25 ? A.s * mixp(-1, 1, (t - W + .15) / .4) : A.s * Math.max(0, 1 - (t - W - .25) * 2.5); if (at(W)) { this.emit('swipe', { p: { ...this.loc(0, -36), y: 6 }, a: B.yaw + Math.PI }); this.strike({ ...A.m, x: B.x, z: B.z }, 130, { push: 95, top: 26 }); } if (t > 1.6) { B.tail = 0; end(); } return { turn: 0 }; }
      case 'flame': {
        const W = 1.15, D = 2.5, len = P.head.broke ? 52 : 80; if (first) { A.d = this.rnd() < .5 ? -1 : 1; A.y = B.yaw + clamp(ang, -.5, .5); this.mark({ k: 'f', x: B.x, z: B.z, a: A.y, w: .95, r: len, T: W + .25, soft: 1 }); } const q = clamp((t - W) / D, 0, 1), a = A.y + A.d * mixp(-.82, .82, q); B.fa = a; B.flame = t > W && t < W + D ? 1 : 0; B.fl = len; to(B.x + Math.sin(a) * 27, 33, B.z + Math.cos(a) * 27, 7);
        if (B.flame) { A.k = (A.k || 0) - dt; if (A.k <= 0) { A.k = .16; const o = { x: B.x, z: B.z }; for (const u of this.live()) { const e = dist(u, B); if (e < len && e > 12 && u.y < 26 && Math.abs(wrap(Math.atan2(u.x - B.x, u.z - B.z) - a)) < .15 + 3 / e && !this.shade(o, u)) this.bite(u, 34, 9, B, { heavy: false, push: 6 }); } } } if (t > W + D + .5) end(); return { turn: 0 }; }
      case 'missile': {
        const n = [9, 14, 20][B.phase]; A.k ||= 0; while (A.k < n && t > .6 + A.k * .1) { const L = this.live(); if (!L.length) break; const u = L[A.k % L.length], w = A.k % 3 ? 17 : 0, x = u.x + u.vx * .7 + (this.rnd() - .5) * 2 * w, z = u.z + u.vz * .7 + (this.rnd() - .5) * 2 * w, h = Math.max(1, Math.hypot(x, z) / (this.R - 6)), m = { id: this.tid++, x: x / h, z: z / h, t: 0, T: 1.75, from: { x: P[this.mis0].x, y: P[this.mis0].y + 8, z: P[this.mis0].z } }; this.mis.push(m); this.mark({ k: 'c', x: m.x, z: m.z, r: 9.5, T: 1.75, keep: 1, small: 1 }); this.emit('blaunch', { p: m.from }); A.k++; } if (t > .9 + n * .1) end(); return { turn: .8, sp: 4 }; }
      case 'cannon': {
        const n = B.phase + 1, W = 1.1, L = 1.3, k = Math.min(n - 1, Math.floor(t / L)), q = t - k * L; if (first || Math.floor(t0 / L) < k) A.m = this.mark({ k: 'l', x: P[this.gun0].x, z: P[this.gun0].z, a: Math.atan2(T.x - P[this.gun0].x, T.z - P[this.gun0].z), w: 4.6, r: 150, T: W, src: this.gun0 }); const m = A.m;
        if (q < W - .32) { m.x = P[this.gun0].x; m.z = P[this.gun0].z; m.a = Math.atan2(T.x + T.vx * .25 - m.x, T.z + T.vz * .25 - m.z); m.r = Math.min(150, this.ray(m.x, m.z, m.a, 150, 1)); } B.gun = m.a; if (t0 < k * L + W && t >= k * L + W) { const e = { x: m.x + Math.sin(m.a) * m.r, z: m.z + Math.cos(m.a) * m.r }; this.emit('bshot', { a: { x: m.x, y: P[this.gun0].y + 6, z: m.z }, b: { ...e, y: 3 } }); const once = new Set(); this.strike(m, 165, { once, push: 60, top: 22 }); this.strike({ k: 'c', ...e, r: 11 }, 100, { once, push: 40 }); } if (t > (n - 1) * L + W + .55) end(); return { turn: 1 }; }
      case 'beam': {
        const W = 1.55, D = .9, n = B.phase === 2 ? 2 : 1, L = W + D + .25, k = Math.min(n - 1, Math.floor(t / L)), q = t - k * L; if (first || Math.floor(t0 / L) < k) { const a = Math.atan2(T.x - B.x, T.z - B.z), g = B.yaw + clamp(wrap(a - B.yaw), -1, 1); A.m = this.mark({ k: 'l', x: B.x + Math.sin(g) * 18, z: B.z + Math.cos(g) * 18, a: g, w: 7, r: 135, T: W + .2 }); A.o = new Set(); }
        const m = A.m; B.beam = 0; to(B.x + Math.sin(m.a) * 20, 62, B.z + Math.cos(m.a) * 20, 6); if (q > W && q < W + D) { const f = (q - W) / D * m.r; B.beam = { x: m.x + Math.sin(m.a) * f, z: m.z + Math.cos(m.a) * f }; A.e = (A.e || 0) - dt; if (A.e <= 0) { A.e = .07; this.emit('boom', { p: { ...B.beam, y: 1 }, r: 9, beam: 1 }); } this.strike({ k: 'c', ...B.beam, r: 9 }, 235, { once: A.o, push: 65, cx: m.x, cz: m.z, top: 16 }); } B.chg = q < W ? q / W : 0; if (t > n * L + .35) { B.beam = B.chg = 0; end(); } return { turn: 0 }; }
      case 'charge': {
        const W = 1.35; if (first) A.m = this.mark({ k: 'l', x: B.x, z: B.z, a: B.yaw, w: 14, r: 130, T: W }); if (t < W) { const m = A.m; if (t < W - .35) A.a = B.yaw; Object.assign(m, { x: B.x, z: B.z, a: A.a }); to(B.x + Math.sin(B.yaw) * 24, 44, B.z + Math.cos(B.yaw) * 24); return { turn: t < W - .35 ? 1.9 : 0, sp: -3 }; }
        if (at(W)) { A.o = new Set(); A.x = B.x; A.z = B.z; this.emit('dashoff', {}); } B.run = 1; to(B.x + Math.sin(B.yaw) * 25, 40, B.z + Math.cos(B.yaw) * 25, 12); const g = Math.hypot(B.x - A.x, B.z - A.z), s = Math.sin(A.a), c = Math.cos(A.a); this.strike({ k: 'c', x: B.x + s * 6, z: B.z + c * 6, r: 14 }, 225, { once: A.o, push: 120, top: 40, cx: B.x - s * 20, cz: B.z - c * 20 });
        for (let i = 0; i < this.cover.length; i++) { const [x, z, r] = this.cover[i], e = (x - B.x) * s + (z - B.z) * c; if (e > 0 && Math.hypot(x - B.x, z - B.z) < r + 15) { const C = this.cover.splice(i, 1)[0]; this.emit('crush', { c: C, p: { x, y: 8, z } }); this.stop(); B.vx *= .1; B.vz *= .1; B.hp = Math.max(1, B.hp - 700); this.fall(6.5); return { turn: 0 }; } }   // 防壁に激突すると自分も崩れて炉が開く
        if (g > 130 || t > W + 2.2 || Math.hypot(B.x, B.z) > this.R - 26 && B.x * s + B.z * c > 0) { this.emit('skid', {}); end(); B.gap += .8; } return { turn: 0, sp: 84, md: A.a }; }
      case 'heat': {   // 全体への熱波。炉がむき出しになるので、撃ち込めば止められる
        const W = 5.6; B.heatT = this.t; if (first) { B.heat = 0; A.need = this.q.need * Q.bhp[this.lv]; this.mark({ k: 'h', x: B.x, z: B.z, r: this.R, T: W }); this.emit('roar', {}); } B.chg = clamp(t / W, 0, 1); B.open = t < W ? Math.min(.8, B.open + dt * 1.2) : Math.max(0, B.open - dt * 1.5); B.lean = 0; to(...(p => [p.x, 76, p.z])(this.loc(0, 7)), 3); this.B.bar = t < W ? clamp(B.heat / A.need, 0, 1) : 0;
        if (t < W && B.heat >= A.need) { B.chg = B.bar = 0; this.emit('cancel', {}); this.fall(7.5); return { turn: 0 }; }
        if (at(W)) { B.bar = 0; this.emit('blast', { p: { x: B.x, y: 30, z: B.z } }); for (const u of this.live()) if (!this.shade(B, u)) this.bite(u, u.d.hp * [.5, .68, .85][this.lv], 100, B, { push: 90, sure: true, raw: true }); } if (t > W + 1.5) { B.chg = 0; end(); } return { turn: 0 }; }
    }
  }
  // ---- 足運び: 足の置き場所が先に決まり、体がついていく
  legs(dt) {
    const B = this.B, v = Math.hypot(B.vx, B.vz), T = B.run ? .27 : clamp(1.02 - v * .02, .6, .95); let busy = B.feet.some(f => f.p < 1 || f.hold);
    for (const f of B.feet) if (f.p < 1) { f.p = Math.min(1, f.p + dt / f.T); const h = this.home(f, (1 - f.p) * f.T + (B.run ? .12 : .3)), k = ease(f.p); f.x = mixp(f.a.x, h.x, k); f.z = mixp(f.a.z, h.z, k); f.y = Math.sin(f.p * Math.PI) ** .9 * (B.run ? 7 : 5 + v * .28); if (f.p >= 1) { f.y = 0; f.air = false; this.emit('bstep', { p: { x: f.x, y: 0, z: f.z }, run: B.run, s: f.s }); if (!B.run && !this.over && v > 3) this.strike({ k: 'c', x: f.x, z: f.z, r: 5 }, 46, { st: 20, push: 26, heavy: false }); } }
    if (!busy && B.down < .5) { let w = null, e = B.run ? 3 : v > 2 ? 5 : 3.5; for (const f of B.feet) { const h = this.home(f, .2), q = Math.hypot(h.x - f.x, h.z - f.z) + (f === B.lf ? -1.5 : 0); if (q > e) { e = q; w = f; } } if (w) { w.p = 0; w.T = T; w.a = { x: w.x, z: w.z }; B.lf = w; } }
    if (B.down > .5) for (const f of B.feet) { f.y = Math.max(0, f.y - 40 * dt); f.p = 1; }
  }
  place(dt) {
    const B = this.B, P = this.P, D = ease(B.down), put = (p, x, y, z) => { p.x = x; p.y = y; p.z = z; p.yaw = B.yaw; }; for (const [k, f] of [['legR', B.feet[0]], ['legL', B.feet[1]]]) put(P[k], f.x, 0, f.z);
    const r = this.loc(0, mixp(15.6, 30, D)), g = B.down > .55 ? { x: r.x, y: 5, z: r.z, r: 4 } : B.hg || { x: r.x, y: 70, z: r.z, r: 3 }, k = 1 - Math.exp(-g.r * dt); for (const q of 'xyz') B.hd[q] += (g[q] - B.hd[q]) * k; put(P.head, B.hd.x, Math.max(0, B.hd.y - 5), B.hd.z);
    for (const [n, s] of [['turR', -1], ['turL', 1]]) { const q = this.loc(s * 6, mixp(-5.8, -4, D)); put(P[n], q.x, mixp(52, 24, D), q.z); } const c = this.loc(0, mixp(10, 11, D)); put(P.core, c.x, mixp(35, 2, D), c.z); P.core.d.h = mixp(15, 24, D);
  }
}
// 味方の CPU: 撃ち合いは AI のまま、予告をよけ・熱波では防壁に隠れ・壊す部位を分担する
const FAR = { kasasagi: ['turL', 'turR', 'legL', 'head'], mimizuku: ['turR', 'turL', 'legR', 'head'], suzume: ['legR', 'legL', 'head'], mozu: ['legL', 'legR'], yodaka: ['legR', 'legL', 'turR'], haya: ['turR', 'legR', 'legL', 'head'] };
export class RaidAI extends ZoneAI {
  constructor(i, lv) { super(i, lv); this.pt = 0; this.dg = 0; }
  goalPart(S, u) { const P = S.P; if (S.open(P.core)) return P.core; const k = MECHS[u.k].custom ? MECHS[u.k].p?.torso || 'suzume' : u.k; let b = null, bs = 1e9; (FAR[k] || FAR.suzume).flatMap(n => P[n] ? [P[n]] : n[0] === 'l' ? S.legList() : []).forEach((p, i) => { if (!S.open(p)) return; if (p.grp === 'leg' && !P.legR) i = 1; const s = i * 22 + dist(p, u) * .35 + S.rnd() * 20 - (p.grp === 'leg' ? (1 - p.hp / p.d.hp) * 40 : 0); if (s < bs) { bs = s; b = p; } }); return b || S.foe(u); }
  think(S, dt) {
    const u = S.u[this.i], I = this.I, B = S.B; if (u.hp <= 0) { this.gT = 0; return I; } if ((this.pt -= dt) <= 0 || !S.open(S.u[u.tgt] || {}) || S.open(S.P.core) && u.tgt !== S.P.core.i) { this.pt = 4 + S.rnd() * 3; u.tgt = this.goalPart(S, u).i; } this.tw = 9;
    AI.prototype.think.call(this, S, dt); const f = S.foe(u), d = dist(f, u); if (f.y > 9 && u.y < 6) { if (['mozu', 'yodaka'].includes(u.k)) I.a = false; }
    // 危ない場所から出る
    let D = null, late = 9; for (const t of S.tele) { const left = t.T - t.t; if (t.k === 'h' ? !S.shade(B, u) : left < [1.0, 1.25, 1.5][this.lv] && S.inside(t, u, u.d.r + 3)) if (left < late) { late = left; D = t; } }
    if (B.flame && !D) { const a = wrap(Math.atan2(u.x - B.x, u.z - B.z) - B.fa); if (Math.abs(a) < .45 && dist(u, B) < B.fl + 6 && u.y < 26) { D = { k: 'w', s: Math.sign(a) || 1 }; late = .8; } }
    if (!D) { for (const w of S.waves) { const q = (dist(u, w) - w.r) / w.v; if (q > 0 && q < .12 && w.r < w.max && u.en > 22 && u.y < 4) { I.dash = true; I.mz = 1; I.mx = 0; } } if (dist(u, B) < 22 && B.run) { I.dash = u.en > 25; } this.slip = null; return I; }
    if (this.slip !== D) { this.slip = D; this.cl = S.rnd() < [.5, .6, .68][this.lv]; } if (!this.cl && D.k !== 'h') return I;   // ときどき気づかない
    let x, z; if (D.k === 'h') { if (S.open(S.P.core) && B.bar > .55) return I; let bc = null, bd = 1e9; for (const c of S.cover) { const a = Math.atan2(c[0] - B.x, c[1] - B.z), p = { x: c[0] + Math.sin(a) * (c[2] + u.d.r + 2), z: c[1] + Math.cos(a) * (c[2] + u.d.r + 2) }, q = dist(p, u); if (Math.hypot(p.x, p.z) < S.R - 4 && q < bd) { bd = q; bc = p; } } if (!bc || late > bd / (u.d.spd * .9) + 1.1) return I; x = bc.x - u.x; z = bc.z - u.z; if (bd < 3) x = z = 0; else if (bd > 25 && u.en > 45) I.dash = true; }
    else if (D.k === 'w') { const a = Math.atan2(u.x - B.x, u.z - B.z), s = D.s; x = Math.cos(a) * s; z = -Math.sin(a) * s; }
    else if (D.k === 'l') { const c = Math.cos(D.a), s = Math.sin(D.a), l = (u.x - D.x) * c - (u.z - D.z) * s, q = l >= 0 ? 1 : -1; x = c * q; z = -s * q; }
    else if (D.k === 'f') { const a = wrap(Math.atan2(u.x - D.x, u.z - D.z) - D.a), w = D.a + (a >= 0 ? 1 : -1) * Math.PI / 2, o = D.r - dist(u, D) < 14; x = Math.sin(o ? w + (a >= 0 ? -1 : 1) * 1.57 : w); z = Math.cos(o ? w + (a >= 0 ? -1 : 1) * 1.57 : w); }
    else { x = u.x - D.x; z = u.z - D.z; if (Math.hypot(x, z) < 1) x = 1; }
    I.a = I.b = I.e = I.q = false; const m = Math.hypot(x, z) || 1; this.aim(S, u, f, m < .1 ? [0, 0] : [x / m, z / m]); if (late < .5 && D.k !== 'h' && u.en > 20) I.dash = true; return I;
  }
}
