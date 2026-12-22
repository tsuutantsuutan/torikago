// 巨大ボス2体目「孔雀」（人型の巨人）と3体目「軍艦鳥」（六本脚の異形）。戦いの土台は raid.js の Raid
import { RAID as Q } from './data.js';
import { Raid } from './raid.js';
import { clamp, wrap } from './sim.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ease = t => t * t * (3 - 2 * t), mixp = (a, b, k) => a + (b - a) * k, PI = Math.PI;
class Raid2 extends Raid {
  // 技の表から、今使えるものを重みつきで選ぶ
  sel(O) { const B = this.B, L = O.filter(o => o[2] !== false && o[0] !== B.last); if (!L.length) { B.gap = .4; return; } let s = L.reduce((a, o) => a + o[1], 0) * this.rnd(); for (const [n, w] of L) if ((s -= w) <= 0) return this.act0(n); this.act0(L[0][0]); }
  fin(k = 1) { const B = this.B; this.stop(); B.y = 0; B.gap = Q.gap[B.phase] * (.7 + this.rnd() * .6) * [1.25, 1, .85][this.lv] * k; }
  stop() { super.stop(); const B = this.B; B.wheel = 0; if (B.y) { B.y = 0; for (const f of B.feet) f.y = 0; } }
  toward(T, max, min = 0, lead = .3) { const B = this.B, dx = T.x + T.vx * lead - B.x, dz = T.z + T.vz * lead - B.z, d = Math.hypot(dx, dz) || 1, r = clamp(d, min, max); return { x: B.x + dx / d * r, z: B.z + dz / d * r }; }
  // 跳んで、狙った場所へ落ちる
  leap(A, t0, t, T, o) {
    const B = this.B, W = o.W; if (t0 === 0) { const p = this.toward(T, o.max, 0, .5), h = Math.hypot(p.x, p.z), m = this.R - 30; if (h > m) { p.x *= m / h; p.z *= m / h; } for (const [x, z, r] of this.cover) { const dx = p.x - x, dz = p.z - z, q = Math.hypot(dx, dz) || 1, n = r + 17; if (q < n) { p.x = x + dx / q * n; p.z = z + dz / q * n; } } A.p = p; A.a = { x: B.x, z: B.z }; this.mark({ k: 'c', ...p, r: o.r, T: W }); }
    const k = clamp((t - o.up) / (W - o.up), 0, 1); if (t >= o.up && t0 < o.up) this.emit('dashoff', {}); if (t < W) { if (t > o.up) { B.x = mixp(A.a.x, A.p.x, ease(k)); B.z = mixp(A.a.z, A.p.z, ease(k)); B.y = o.h * 4 * k * (1 - k) * (k > .5 ? 1.12 - .12 * k : 1); for (const f of B.feet) { const h = this.home(f); f.x = h.x; f.z = h.z; f.y = Math.max(0, B.y - 2); f.p = 1; } } }
    if (t0 < W && t >= W) { B.y = 0; for (const f of B.feet) { const h = this.home(f); f.x = h.x; f.z = h.z; f.y = 0; } this.emit('slam', { p: { ...A.p, y: 0 }, r: o.r, big: 1 }); this.strike({ k: 'c', ...A.p, r: o.r }, o.dmg, { push: 90 }); this.waves.push({ ...A.p, r: 12, v: 60, max: 70 + B.phase * 18, dmg: 70, hit: new Set() }); }
    if (t > W + o.end) this.fin(); return { turn: 0 };
  }
}
// ===== 孔雀: 扇の「目」で遠くを、杖と掌で近くを抑える
const KP = [['legR', '右脚', 28, 6.5, 'leg', '右脚'], ['legL', '左脚', 28, 6.5, 'leg', '左脚'], ['head', '仮面', 12, 6.5, 'head', '仮面'], ['turR', '右の扇', 26, 15, 'tur', '右の扇'], ['turL', '左の扇', 26, 15, 'tur', '左の扇'], ['core', '胸の集光器', 16, 8.5, 'core', '集光器']];
export class Kujaku extends Raid2 {
  get parts() { return KP; } get trunk() { return [9, 0, 72]; } get hull() { return [52, 24, 7, 11, 17, 0]; }
  home(f, t = 0) { const p = this.loc(f.s * (6.1 + this.B.down * 1.5), -.4); return { x: p.x + this.B.vx * t, z: p.z + this.B.vz * t }; }
  downed() { const P = this.P; return P.legR.hp <= 0 && P.legL.hp <= 0; }
  eyes() { return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(i => i === 0 || this.P[i < 6 ? 'turR' : 'turL'].hp > 0); }   // 0=真ん中 1〜5=右 6〜10=左
  choose(T, d, ang) {
    if (this.guest) return; const B = this.B, fr = Math.abs(ang), ph = B.phase, E = this.eyes().length; if (B.need) { B.need = false; B.heat = 0; return this.act0('heat'); }
    this.sel([['thrust', 3.4, d < 74 && fr < .9], ['sweep', 3.4, d < 52], ['palm', 2.8, d < 46 && fr < 1], ['leap', 2.6, d > 44], ['eyes', 3, E > 1], ['rays', 2.8, E > 5 && d > 18], ['wheel', 2.2, ph > 0], ['cage', 2.6, ph > 0 || d > 60], ['heat', 1.4, ph === 2 && this.t - (B.heatT || 0) > 45]]);
  }
  run(A, dt, T, d, ang) {
    const B = this.B, t0 = A.t, first = t0 === 0; if (!['thrust', 'sweep', 'palm', 'leap', 'eyes', 'rays', 'wheel', 'cage'].includes(A.n)) return super.run(A, dt, T, d, ang); A.t += dt; const t = A.t, at = q => t0 < q && t >= q;
    switch (A.n) {
      case 'thrust': {   // 杖の突き。段階が進むと続けて突く
        const n = B.phase + 1, W = .85, L = 1.2, k = Math.min(n - 1, Math.floor(t / L)), q = t - k * L; if (first || Math.floor(t0 / L) < k) { A.g = B.yaw + clamp(wrap(Math.atan2(T.x + T.vx * .25 - B.x, T.z + T.vz * .25 - B.z) - B.yaw), -.8, .8); A.m = this.mark({ k: 'l', x: B.x, z: B.z, a: A.g, w: 6.5, r: 74, T: W }); } if (q < W - .25) { const w = wrap(A.g - B.yaw); B.yaw = wrap(B.yaw + clamp(w, -4 * dt, 4 * dt)); }
        A.m.x = B.x; A.m.z = B.z; if (at(k * L + W)) { const s = Math.sin(A.g), c = Math.cos(A.g); this.emit('stab', { a: { x: B.x + s * 12, y: 24, z: B.z + c * 12 }, b: { x: B.x + s * 74, y: 6, z: B.z + c * 74 } }); this.strike(A.m, 175, { push: 70, top: 26 }); } if (t > (n - 1) * L + W + .6) this.fin(); return { turn: 0, sp: q > W - .12 && q < W + .16 ? 60 : 0, md: A.g }; }
      case 'sweep': {   // 薙ぎ払い。2段目は逆向き
        const n = B.phase > 0 ? 2 : 1, W = .95, L = 1.15, k = Math.min(n - 1, Math.floor(t / L)); if (first || Math.floor(t0 / L) < k) { A.g = B.yaw + clamp(ang, -.6, .6); A.k = k; A.m = this.mark({ k: 'f', x: B.x, z: B.z, a: A.g, w: 1.35, r: 54, T: W }); }
        A.m.x = B.x; A.m.z = B.z; B.yaw = wrap(B.yaw + clamp(wrap(A.g - B.yaw), -2 * dt, 2 * dt)); if (at(k * L + W)) { this.emit('swipe', { p: { x: B.x + Math.sin(A.g) * 36, y: 10, z: B.z + Math.cos(A.g) * 36 }, a: A.g }); this.strike(A.m, 185, { push: 100, top: 18 }); } if (t > (n - 1) * L + W + .75) this.fin(); return { turn: 0, sp: 8 }; }
      case 'palm': {   // 掌を叩きつける。光が四方へ走る
        const W = 1.05; if (first) { A.p = this.toward(T, 34, 16); this.mark({ k: 'c', ...A.p, r: 16, T: W }); } if (at(W)) { this.emit('slam', { p: { ...A.p, y: 0 }, r: 16, big: 1 }); this.strike({ k: 'c', ...A.p, r: 16 }, 200, { push: 70 }); const n = [0, 4, 6][B.phase]; for (let i = 0; i < n; i++) { const a = B.yaw + (i + .5) / n * PI * 2; this.mark({ k: 'l', ...A.p, a, w: 4, r: this.ray(A.p.x, A.p.z, a, 70), T: .7, burst: 110 }); } } if (t > W + (B.phase ? 1.2 : .8)) this.fin(); return { turn: t < .4 ? .8 : 0 }; }
      case 'leap': return this.leap(A, t0, t, T, { W: 1.75, up: .55, max: 105, r: 25, h: 46, dmg: 215, end: .8 });
      case 'eyes': {   // 目が1つずつ狙いをつけて撃つ
        const E = this.eyes(), n = [8, 12, 17][B.phase]; A.k ||= 0; while (A.k < n && t > .7 + A.k * .15) { const L = this.live(); if (!L.length) break; const u = L[A.k % L.length], j = A.k % 3 ? 9 : 0; this.mark({ k: 'c', x: u.x + u.vx * .75 + (this.rnd() - .5) * 2 * j, z: u.z + u.vz * .75 + (this.rnd() - .5) * 2 * j, r: 8, T: 1.0, small: 1, eye: E[(A.k * 4) % E.length], burst: 92, src: 'eyes' }); A.k++; } if (t > .9 + n * .15 + .8) this.fin(); return { turn: .5 }; }
      case 'rays': {   // 放射状の光。1回目のすき間が、2回目の通り道になる
        const n = [2, 2, 3][B.phase], W = 1.3, L = 1.15, k = Math.min(n - 1, Math.floor(t / L)); if (first || Math.floor(t0 / L) < k) { if (first) A.g = B.yaw + ang * .5; const N = 9, st = .34; for (let i = 0; i < N; i++) { const a = A.g + (i - (N - 1) / 2 + (k % 2 ? .5 : 0)) * st, x = B.x + Math.sin(a) * 11, z = B.z + Math.cos(a) * 11; this.mark({ k: 'l', x, z, a, w: 4.2, r: this.ray(x, z, a, 150), T: W, burst: 135, eye: this.eyes()[i % this.eyes().length] }); } } if (t > (n - 1) * L + W + .7) this.fin(); return { turn: 0 }; }
      case 'wheel': {   // 杖を立て、低い光の腕を回す。回る向きに歩くか、跳んでよける
        const W = 1.4, D = 5.2, n = B.phase + 2; if (first) { A.d = this.rnd() < .5 ? -1 : 1; A.g = B.yaw + PI / n; A.L = [...Array(n)].map((_, i) => this.mark({ k: 'l', x: B.x, z: B.z, a: A.g + i / n * PI * 2, w: 3.4, r: 130, T: W + D })); } const on = t > W && t < W + D, sp = [0, .50, .62][B.phase] * clamp((t - W) / .8, 0, 1); if (on) A.g += A.d * sp * dt;
        A.L.forEach((m, i) => { m.x = B.x; m.z = B.z; m.a = A.g + i / n * PI * 2; m.r = this.ray(B.x, B.z, m.a, 130); }); B.wheel = on ? { a: A.g, n, L: A.L.map(m => m.r) } : 0; if (on) { A.k = (A.k || 0) - dt; if (A.k <= 0) { A.k = .22; const o = new Set(); for (const m of A.L) this.strike(m, 58, { once: o, st: 16, push: 10, heavy: false, top: 7 }); } } if (t > W + D + .6) this.fin(); return { turn: 0 }; }
      case 'cage': {   // 羽を輪に突き立てて囲い、真ん中が爆ぜる。すき間から抜ける
        const W = 1.0; if (first) { const p = this.toward(T, 130, 0, .4), n = 8, off = this.rnd() * 6; A.p = p; for (let i = 0; i < n; i++) { if (i === 0 || i === 4) continue; const a = off + i / n * PI * 2; this.mark({ k: 'c', x: p.x + Math.sin(a) * 27, z: p.z + Math.cos(a) * 27, r: 7.5, T: W + i * .05, small: 1, burst: 88, plume: 1 }); } this.mark({ k: 'c', ...p, r: 21, T: W + 1.15, burst: 190, plume: 2 }); if (B.phase === 2) A.two = 1; } if (A.two && at(1.6)) { const L = this.live(), u = L[(this.rnd() * L.length) | 0]; if (u) this.mark({ k: 'c', x: u.x + u.vx * .5, z: u.z + u.vz * .5, r: 21, T: 1.3, burst: 170, plume: 2 }); } if (t > W + (B.phase === 2 ? 2.4 : 1.5)) this.fin(); return { turn: .4 }; }
    }
  }
  brain(dt) {   // 予告が終わった瞬間に爆ぜるもの
    for (const t of this.tele) if (t.burst && t.t + dt >= t.T && !t.did) { t.did = 1; if (t.k === 'c') { this.emit('ebeam', { eye: t.eye, plume: t.plume, p: { x: t.x, y: 1, z: t.z }, r: t.r }); this.strike(t, t.burst, { push: 34, st: t.r > 15 ? 100 : 55, heavy: t.r > 15 }); } else { this.emit('eray', { eye: t.eye, a: { x: t.x, y: 4, z: t.z }, b: { x: t.x + Math.sin(t.a) * t.r, y: 3, z: t.z + Math.cos(t.a) * t.r } }); this.strike(t, t.burst, { push: 40, st: 70, top: 14 }); } }
    super.brain(dt);
  }
  place(dt) {
    const B = this.B, P = this.P, D = ease(B.down), Y = B.y || 0, put = (p, l, y, f) => { const q = this.loc(l, f); p.x = q.x; p.z = q.z; p.y = y + Y; p.yaw = B.yaw; }; for (const [k, f] of [['legR', B.feet[0]], ['legL', B.feet[1]]]) { P[k].x = f.x; P[k].z = f.z; P[k].y = f.y; P[k].yaw = B.yaw; }
    put(P.head, 0, mixp(63, 28, D), mixp(2, 23, D)); B.hd = { x: P.head.x, y: P.head.y + 5, z: P.head.z }; put(P.turR, -24, mixp(66, 38, D), mixp(-9, 2, D)); put(P.turL, 24, mixp(66, 38, D), mixp(-9, 2, D)); put(P.core, 0, mixp(47, 2, D), mixp(4, 15, D)); P.core.d.h = mixp(16, 28, D);
  }
}
// ===== 軍艦鳥: 六本の脚。3本折ると腹の袋ごと落ちる
const LX = [[-24.6, 29], [-34.8, -.8], [-23.8, -31.4]], HOME = [...LX, ...LX.map(([x, z]) => [-x, z])], LN = ['右前脚', '右中脚', '右後脚', '左前脚', '左中脚', '左後脚'];
const GP = [...LN.map((n, i) => ['l' + i, n, 30, 6, 'leg', n.slice(0, 2)]), ['head', '冠の探知翼', 13, 7.5, 'head', '冠'], ['turR', '三連砲', 12, 7, 'tur', '三連砲'], ['turL', '羽根弾の発射架', 12, 7, 'tur', '羽根弾'], ['core', '赤い袋', 18, 11, 'core', '袋']];
export class Gunkan extends Raid2 {
  get parts() { return GP; } get mis0() { return 'turL'; } get gun0() { return 'turR'; } get trunk() { return [9, 26, 62]; } get hull() { return [42, 28, 24, 8.5, 8.5, -2]; }
  mkFeet() { return HOME.map(([x, z], i) => ({ i, s: Math.sign(x), hx: x, hz: z, x: 0, y: 0, z: 0, p: 1, a: null, b: null, T: .5, hold: false })); }
  home(f, t = 0) { const k = 1 + this.B.down * .28, p = this.loc(f.hx * k, f.hz * k); return { x: p.x + this.B.vx * t, z: p.z + this.B.vz * t }; }
  downed() { return this.legList().filter(p => p.hp <= 0).length >= 3; }
  choose(T, d, ang) {
    if (this.guest) return; const B = this.B, P = this.P, fr = Math.abs(ang), ph = B.phase; if (B.need) { B.need = false; B.heat = 0; return this.act0('heat'); } const near = this.live().filter(u => dist(u, B) < 46).length;
    this.sel([['stab', 4, d < 78], ['rend', 3.2, d < 66 && fr < .8], ['spin', near > 1 ? 4.5 : 2, near > 0], ['broad', 3, P.turR.hp > 0 && d > 30], ['missile', 2.4, P.turL.hp > 0], ['mines', 2.6, true], ['pounce', 3, d > 50], ['beam', 2.8, ph > 0 && !P.head.broke && d > 34 && fr < .9], ['charge', 2.4, d > 60 && fr < .8], ['heat', 1.4, ph === 2 && this.t - (B.heatT || 0) > 45]]);
  }
  run(A, dt, T, d, ang) {
    const B = this.B, P = this.P, t0 = A.t, first = t0 === 0; if (!['stab', 'rend', 'spin', 'broad', 'mines', 'pounce'].includes(A.n)) return super.run(A, dt, T, d, ang); A.t += dt; const t = A.t, at = q => t0 < q && t >= q;
    switch (A.n) {
      case 'stab': {   // 狙いに近い脚を順に振り上げて突き刺す
        const n = [2, 3, 5][B.phase], W = .85, L = [.95, .8, .62][B.phase], end = (n - 1) * L + W + .55; A.S ||= []; for (let k = A.S.length; k < n && t >= k * L; k++) { const L2 = this.live(), u = L2.length ? L2[(L2.findIndex(q => q.i === B.tgt) + (B.phase ? k : 0) + L2.length) % L2.length] : T, busy = A.S.filter(s => t < s.t + W + .3).map(s => s.f), F = B.feet.filter(f => !busy.includes(f.i)); let b = F[0], bs = 1e9; for (const f of F) { const q = dist(this.home(f), u) + (this.P['l' + f.i].hp <= 0 ? 30 : 0); if (q < bs) { bs = q; b = f; } } const h = this.home(b), dx = u.x + u.vx * .4 - h.x, dz = u.z + u.vz * .4 - h.z, q = Math.min(1, 34 / (Math.hypot(dx, dz) || 1)), p = { x: h.x + dx * q, z: h.z + dz * q }; b.hold = true; b.p = 1; this.mark({ k: 'c', ...p, r: 10.5, T: W }); A.S.push({ f: b.i, t: k * L, p, a: { x: b.x, z: b.z } }); }
        for (const s of A.S) { const f = B.feet[s.f], q = t - s.t; if (q > W + .3) { f.hold = false; continue; } const k = ease(clamp(q / (W * .7), 0, 1)); f.x = mixp(s.a.x, s.p.x, k); f.z = mixp(s.a.z, s.p.z, k); f.y = q < W - .13 ? 30 * ease(clamp(q / (W * .62), 0, 1)) : 30 * Math.max(0, 1 - ((q - W + .13) / .13) ** 2); if (q >= W) f.y = 0; if (q >= W && !s.did) { s.did = 1; this.emit('slam', { p: { ...s.p, y: 0 }, r: 11 }); this.strike({ k: 'c', ...s.p, r: 10.5 }, 160, { push: 46 }); if (B.phase === 2) this.waves.push({ ...s.p, r: 6, v: 50, max: 34, dmg: 45, hit: new Set() }); } } if (t > end) this.fin(); return { turn: .4 }; }
      case 'rend': {   // 目のない2本のくちばしで挟む
        const W = 1.0, n = B.phase > 0 ? 2 : 1, L = .95, k = Math.min(n - 1, Math.floor(t / L)); if (first || Math.floor(t0 / L) < k) A.m = this.mark({ k: 'f', x: B.x, z: B.z, a: B.yaw + clamp(ang, -.35, .35), w: .55, r: 64, T: W }); A.m.x = B.x; A.m.z = B.z; if (at(k * L + W)) { const q = { x: B.x + Math.sin(A.m.a) * 48, y: 4, z: B.z + Math.cos(A.m.a) * 48 }; this.emit('swipe', { p: q, a: A.m.a }); this.emit('boom', { p: q, r: 8 }); this.strike(A.m, 180, { push: 60, top: 20 }); } if (t > (n - 1) * L + W + .7) this.fin(); return { turn: .5, sp: t % L > W - .2 ? 26 : 0 }; }
      case 'spin': {   // 脚を畳んで一気に回る
        const W = 1.15; if (first) { A.d = this.rnd() < .5 ? -1 : 1; A.y = B.yaw; A.m = this.mark({ k: 'c', x: B.x, z: B.z, r: 52, T: W }); } A.m.x = B.x; A.m.z = B.z; if (t > W - .15 && t < W + .75) B.yaw = wrap(A.y + A.d * PI * 2 * ease((t - W + .15) / .9)); if (t > W - .15 && t < W + .75) for (const f of B.feet) { const h = this.home(f); f.x = h.x; f.z = h.z; f.y = 3; f.p = 1; f.hold = true; } if (at(W)) { this.emit('swipe', { p: { x: B.x, y: 5, z: B.z }, a: B.yaw }); this.strike(A.m, 170, { push: 110, top: 10 }); this.waves.push({ x: B.x, z: B.z, r: 46, v: 66, max: 120, dmg: 60, hit: new Set() }); } if (t >= W + .75) for (const f of B.feet) { f.y = 0; f.hold = false; } if (t > W + 1.35) this.fin(); return { turn: 0 }; }
      case 'broad': {   // 三連砲: 平行な3本。間に立てば当たらない
        const n = B.phase + 1, W = 1.15, L = 1.3, k = Math.min(n - 1, Math.floor(t / L)); if (first || Math.floor(t0 / L) < k) { const a = Math.atan2(T.x + T.vx * .3 - P.turR.x, T.z + T.vz * .3 - P.turR.z), w = k % 2 ? [-24, -8, 8, 24] : [-17, 0, 17]; A.M = w.map(o => { const x = P.turR.x + Math.cos(a) * o + Math.sin(a) * 12, z = P.turR.z - Math.sin(a) * o + Math.cos(a) * 12; return this.mark({ k: 'l', x, z, a, w: 4.4, r: this.ray(x, z, a, 150), T: W, src: 'turR' }); }); } B.gun = A.M[0].a;
        if (at(k * L + W)) { const once = new Set(); for (const m of A.M) { const e = { x: m.x + Math.sin(m.a) * m.r, z: m.z + Math.cos(m.a) * m.r }; this.emit('bshot', { a: { x: P.turR.x, y: P.turR.y + 5, z: P.turR.z }, b: { ...e, y: 3 }, quiet: m !== A.M[0] }); this.strike(m, 150, { once, push: 55, top: 20 }); } } if (t > (n - 1) * L + W + .55) this.fin(); return { turn: .6 }; }
      case 'mines': {   // 袋から燃える実をばらまく
        const n = [10, 15, 21][B.phase]; A.k ||= 0; while (A.k < n && t > .7 + A.k * .08) { const a = A.k * 2.399 + (A.o ??= this.rnd() * 6), r = 22 + 74 * Math.sqrt((A.k + .5) / n), x = B.x + Math.sin(a) * r, z = B.z + Math.cos(a) * r, h = Math.max(1, Math.hypot(x, z) / (this.R - 6)), m = { id: this.tid++, x: x / h, z: z / h, t: 0, T: 2.0, from: { x: B.x, y: 22, z: B.z }, pod: 1 }; this.mis.push(m); this.mark({ k: 'c', x: m.x, z: m.z, r: 9.5, T: 2.0, keep: 1, small: 1 }); if (A.k % 3 === 0) this.emit('blaunch', { p: m.from }); A.k++; } B.puff = clamp(t * 1.6, 0, 1) * (t < 1 + n * .08 ? 1 : 0); if (t > 1.3 + n * .08) { B.puff = 0; this.fin(); } return { turn: .5, sp: 5 }; }
      case 'pounce': return this.leap(A, t0, t, T, { W: 1.8, up: .6, max: 120, r: 30, h: 34, dmg: 205, end: .9 });
    }
  }
  stop() { super.stop(); this.B.puff = 0; }
  // 三脚ずつ交互に運ぶ
  legs(dt) {
    const B = this.B, v = Math.hypot(B.vx, B.vz), T = B.run ? .20 : clamp(.62 - v * .012, .36, .6); let mv = false;
    for (const f of B.feet) if (f.p < 1) { f.p = Math.min(1, f.p + dt / f.T); const h = this.home(f, (1 - f.p) * f.T + (B.run ? .1 : .2)), k = ease(f.p); f.x = mixp(f.a.x, h.x, k); f.z = mixp(f.a.z, h.z, k); f.y = Math.sin(f.p * PI) * (B.run ? 8 : 5 + v * .3); mv ||= f.p < 1; if (f.p >= 1) { f.y = 0; if (f.i % 3 !== 1 || B.run) this.emit('bstep', { p: { x: f.x, y: 0, z: f.z }, run: B.run, s: f.s, small: 1 }); if (!B.run && !this.over && v > 3) this.strike({ k: 'c', x: f.x, z: f.z, r: 4 }, 30, { st: 14, push: 20, heavy: false }); } }
    if (!mv && B.down < .5 && !B.y) { let g = -1, e = B.run ? 4 : v > 2 ? 6 : 3.5; for (const f of B.feet) { if (f.hold) continue; const h = this.home(f, .15), q = Math.hypot(h.x - f.x, h.z - f.z) + ((f.i + (f.i > 2)) % 2 === B.lg ? -2 : 0); if (q > e) { e = q; g = (f.i + (f.i > 2)) % 2; } } if (g >= 0) { B.lg = g; for (const f of B.feet) if ((f.i + (f.i > 2)) % 2 === g && !f.hold) { f.p = 0; f.T = T; f.a = { x: f.x, z: f.z }; } } }
    if (B.down > .3) for (const f of B.feet) { const h = this.home(f), k = 1 - Math.exp(-6 * dt); f.x += (h.x - f.x) * k; f.z += (h.z - f.z) * k; f.y = Math.max(0, f.y - 40 * dt); f.p = 1; }
  }
  place(dt) {
    const B = this.B, P = this.P, D = ease(B.down), Y = B.y || 0; for (const f of B.feet) { const p = P['l' + f.i]; p.x = f.x; p.y = f.y; p.z = f.z; p.yaw = B.yaw; } const put = (p, l, y, f) => { const q = this.loc(l, f); p.x = q.x; p.z = q.z; p.y = y + Y; p.yaw = B.yaw; };
    const r = this.loc(0, 41), g = B.down > .55 ? { x: r.x, y: 14, z: r.z, r: 4 } : B.hg || { x: r.x, y: 45 + Y, z: r.z, r: 3 }, k = 1 - Math.exp(-g.r * dt); for (const q of 'xyz') B.hd[q] += (g[q] - B.hd[q]) * k; Object.assign(P.head, { x: B.hd.x, y: Math.max(0, B.hd.y - 5), z: B.hd.z, yaw: B.yaw });
    put(P.turR, -10.5, mixp(37, 23, D), -8); put(P.turL, 10.5, mixp(37, 23, D), -8); put(P.core, 0, mixp(17, 2, D), 0); P.core.d.h = mixp(18, 22, D);
  }
}
export const RAID_OF = { hearth: Raid, dome: Kujaku, wreck: Gunkan };
export const makeRaid = (a, seed, map, lv) => new (RAID_OF[map] || Raid)(a, [], seed, map, lv);
