// 拠点戦の計算（描画なし）: 拠点の取り合い・戦力ゲージ・再出撃
import { MECHS, RULE as Q } from './data.js';
import { Sim, clamp, wrap, rows } from './sim.js';
import { AI } from './ai.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export class Zone extends Sim {
  constructor(a, b, seed = 1, map = 'ruins') {
    super(a, b, seed, map); this.zone = true; this.limit = Q.limit; this.size = Math.max(1, [a].flat().length / 4); this.pmax = Q.power * this.size; this.power = [this.pmax, this.pmax]; this.base = this.map.base.map(([x, z]) => ({ x, z }));
    // 拠点。foe() が「向かう先」としても返すので、機体と同じ形の値を持たせる。c: -1=味方 … +1=敵
    this.pts = this.map.pts.map(([name, x, z], i) => ({ point: true, i: -1 - i, n: i, name, k: 'point', team: -1, x, y: 0, z, vx: 0, vz: 0, hp: 1, st: 0, stun: 0, act: null, cd: {}, d: { name: '拠点' + name, h: 16, r: 3, hp: 1, poise: 1, beats: [], loses: [], color: '#e9e4d8' }, own: -1, c: 0, in: [0, 0], hot: false }));
    for (const u of this.u) { const n = this.u.filter(q => q.team === u.team && q.i < u.i).length; Object.assign(u, this.mk(u.i, u.k, u.team, ...this.spot(u.team, -1, n)), { nav: [2, 1, 0, 1][n % 4] }); if (u.team) u.nav = 2 - u.nav; this.head(u, 9); Object.assign(u, { kills: 0, deaths: 0, caps: 0, total: 0, free: false, calm: 9, hp0: u.hp, wait: 0, next: u.k, from: -1, safe: 0, run: 0 }); }
  }
  mk(...a) { const u = super.mk(...a); u.d = { ...u.d, hp: Math.round(u.d.hp * Q.hp) }; u.hp = u.d.hp; return u; }   // 取り合いを楽しめるよう、決闘より硬い
  // 出てくる場所。from=-1 は基地、0〜2 は拠点
  spot(team, from, n) { const s = team ? 1 : -1, b = this.base[team], N = this.u.length / 2, [rx, rz] = N > 4 ? rows(n, N) : [(n - 1.5) * 24, 0], ox = rx * -s; if (from < 0) return [b.x + ox, b.z + rz * s, team ? Math.PI : 0]; const p = this.pts[from]; return [p.x + ox * .5, p.z + s * (19 + rz * .5), team ? Math.PI : 0]; }
  canFrom(team, from) { const p = this.pts[from]; return from < 0 || p.own === team && !p.in[1 - team]; }
  foes(u) { return this.u.filter(f => f.team !== u.team && f.hp > 0 && dist(f, u) < Q.keep); }
  foe(u) {
    if (!u.free) { const c = this.u[u.tgt]; if (c && c.team !== u.team && c.hp > 0 && dist(c, u) < Q.keep) return c; let b = null, bd = Q.lock; for (const f of this.u) if (f.team !== u.team && f.hp > 0) { const d = dist(f, u); if (d < bd) { bd = d; b = f; } } if (b) { u.tgt = b.i; return b; } u.tgt = -1; }
    return u.way || this.pts[u.nav ?? 1];
  }
  // 敵を狙っていないときの正面。拠点へ向き、輪の中に入ったら近い敵の方へゆっくり向き直る（真上を通っても向きが裏返らない）
  head(u, dt) {
    const p = this.pts[u.nav ?? 1], d = dist(p, u); let T = p; if (d < Q.r) { let bd = 1e9; for (const f of this.u) if (f.team !== u.team && f.hp > 0 && dist(f, u) < bd) { bd = dist(f, u); T = f; } }
    const a = Math.atan2(T.x - u.x, T.z - u.z); if (u.hd === undefined || dt > 1) u.hd = a; else { const k = (d < Q.r ? .7 : 3.2) * dt; u.hd = wrap(u.hd + clamp(wrap(a - u.hd), -k, k)); }
    const w = u.way ||= { ...p, d: p.d }; w.i = p.i; w.n = p.n; w.d = p.d; w.x = u.x + Math.sin(u.hd) * 60; w.z = u.z + Math.cos(u.hd) * 60;
  }
  next(u, dir = 1) { u.free = false; super.next(u, dir); }
  boost(u, mz, dt) { const go = mz > .5 && u.calm > 1.4 && u.y < 3 && !u.guard && !u.siege && u.dash <= 0 && this.foe(u).point && dist(this.pts[u.nav], u) > Q.r * .7; u.run = clamp(u.run + (go ? dt * 1.6 : -dt * 4), 0, 1); return 1 + (Q.cruise - 1) * u.run; }
  lost(a, b) {
    const cost = b.d.cost; if (!this.over) this.power[b.team] = Math.max(0, this.power[b.team] - cost); a.kills++; b.deaths++; b.total += b.dealt; b.dealt = 0; b.wait = Q.respawn; b.next = b.k; b.from = -1; this.by = a.i; this.emit('ko', { u: b.i, by: a.i, last: false, cost });
  }
  spawn(u) {
    const f = this.canFrom(u.team, u.from) ? u.from : -1, n = this.u.filter(q => q.team === u.team && q.i < u.i).length, keep = { kills: u.kills, deaths: u.deaths, caps: u.caps, total: u.total, nav: u.nav }; Object.assign(u, this.mk(u.i, u.next, u.team, ...this.spot(u.team, f, n)), keep, { free: false, calm: 9, wait: 0, next: u.next, from: -1, safe: Q.safe, run: 0 }); u.hp0 = u.hp; this.head(u, 9); this.emit('spawn', { u: u.i });
  }
  step(dt, inp) {
    for (const u of this.u) {
      const I = inp[u.i]; if (u.hp <= 0) { if (!this.over && (u.wait -= dt) <= 0 && !u.hold && !this.guest) this.spawn(u); continue; }
      if (I && u.free && (I.a || I.b || I.e) && this.foes(u).length) u.free = false;
      if (I && I.nav && !u.pn) { if (I.nav > 1) { u.nav = I.nav - 2; u.free = true; } else if (this.foe(u).point) u.nav = (u.nav + 1) % this.pts.length; else u.free = true; this.emit('nav', { u: u.i }); } u.pn = !!I?.nav;
      this.head(u, dt); if (u.act) u.safe = 0; u.safe -= dt; u.calm = u.hp < u.hp0 ? 0 : u.calm + dt; u.hp0 = u.hp;
    }
    super.step(dt, inp);
  }
  push() {
    super.push(); for (const u of this.u) { if (u.hp <= 0) continue; const e = this.base[1 - u.team], d = dist(u, e); if (d < Q.baseR) { const k = Q.baseR / (d || 1); u.x = e.x + (u.x - e.x) * k; u.z = e.z + (u.z - e.z) * k; } }
  }
  judge(dt) {
    if (this.over) return; const held = [0, 0];
    for (const u of this.u) if (u.hp > 0 && u.hp < u.d.hp && dist(u, this.base[u.team]) < Q.baseR) u.hp = u.hp0 = Math.min(u.d.hp, u.hp + u.d.hp * Q.heal * dt);
    for (const p of this.pts) {
      p.in = [0, 0]; for (const u of this.u) if (u.hp > 0 && u.y < 14 && dist(u, p) < Q.r) p.in[u.team]++;
      const [a, b] = p.in, t = a ? 0 : 1, s = t ? 1 : -1; p.hot = a > 0 && b > 0; const c0 = p.c;
      if (!p.hot && a + b) p.c = clamp(p.c + s * dt / Q.cap * (1 + .5 * (a + b - 1)), -1, 1); else if (!p.hot && Math.abs(p.c) < 1) { const g = p.own < 0 ? 0 : p.own ? 1 : -1; p.c += clamp(g - p.c, -dt / 18, dt / 18); }
      if (p.own === 0 && p.c >= 0 || p.own === 1 && p.c <= 0) { this.emit('cap', { p: p.n, team: -1, was: p.own }); p.own = -1; }
      if (Math.abs(p.c) >= 1 && Math.abs(c0) < 1) { const w = p.c > 0 ? 1 : 0; if (p.own !== w) { p.own = w; for (const u of this.u) if (u.team === w && u.hp > 0 && dist(u, p) < Q.r) u.caps++; this.emit('cap', { p: p.n, team: w }); } }
      if (p.own >= 0) held[p.own]++;
    }
    for (const t of [0, 1]) this.power[t] = Math.max(0, this.power[t] - held[1 - t] * Q.drain * this.size * dt);
    const [x, y] = this.power; if (x <= 0 || y <= 0 || this.t >= this.limit) { const w = Math.abs(x - y) < .5 ? -1 : x > y ? 0 : 1, by = this.u[this.by]; this.over = { win: w, by: by && by.team === w && by.hp > 0 ? by.i : this.u.find(u => u.team === w && u.hp > 0)?.i, t: this.t, time: x > 0 && y > 0 }; }
  }
}
// 拠点戦の CPU: 撃ち合いは AI のまま、足だけ拠点へ引っぱる
export class ZoneAI extends AI {
  constructor(i, lv) { super(i, lv); this.ob = 0; }
  goal(S, u) {
    const mates = S.u.filter(q => q !== u && q.team === u.team && q.hp > 0), s = u.team ? 1 : -1; let best = 1, bs = 1e9;
    for (const p of S.pts) { const mine = p.own === u.team, full = mine && p.c * s >= 1, near = mates.filter(q => (S.goals?.[q.i] ?? q.nav) === p.n).length, foe = p.in[1 - u.team]; const v = dist(u, p) * .55 + near * 48 + (full ? foe ? -20 : 75 : 0) + (p.own === 1 - u.team ? -12 : 0) + S.rnd() * 26 + (p.n === u.nav ? -18 : 0); if (v < bs) { bs = v; best = p.n; } } return best;
  }
  think(S, dt) {
    const u = S.u[this.i], I = this.I; I.nav = 0; if (u.hp <= 0) { if (!this.dead) { this.dead = true; this.plan(S, u); } this.gT = 0; return I; } this.dead = false;
    if ((this.gT = (this.gT || 0) - dt) <= 0) { this.gT = 3 + S.rnd() * 2; u.nav = this.goal(S, u); u.free = false; }
    const f = S.foe(u), G = S.pts[u.nav], gd = dist(u, G);
    if (f.point) {   // 敵が近くにいない: 拠点へ走り、着いたら輪の中を歩く
      this.wait -= dt; if (this.wait > 0) return I; this.wait = .12; for (const k of 'abeq') I[k] = false; I.dn = u.fly; I.sw = 0; I.dash = false; const dir = [(G.x - u.x) / (gd || 1), (G.z - u.z) / (gd || 1)]; this.sideT -= .12; if (this.sideT <= 0) { this.sideT = 1.5 + S.rnd() * 2; this.side = S.rnd() < .5 ? -1 : 1; }
      if (gd < 14) this.aim(S, u, f, [-dir[1] * this.side * .6 - dir[0] * .3, dir[0] * this.side * .6 - dir[1] * .3]); else { this.aim(S, u, f, dir); if (u.d.fly && gd > 80 && u.en > 40) { I.q = true; I.dn = false; } } return I;
    }
    const fresh = this.wait - dt <= 0; super.think(S, dt); if (!fresh || I.dash) return I;
    const fd = dist(u, f), away = gd > Q.r * .75, need = G.own !== u.team || G.c * (u.team ? 1 : -1) < 1, pull = away ? (need ? .95 : .4) * (fd < 24 ? .45 : 1) * [.7, .9, 1][this.lv] : 0; if (u.d.fly && !away && need && fd > 26) { I.q = false; I.dn = u.fly; }
    const t = Math.atan2(f.x - u.x, f.z - u.z), s = Math.sin(t), c = Math.cos(t); let x = -c * I.mx + s * I.mz, z = s * I.mx + c * I.mz; if (away) { x = x * (1 - pull * .7) + (G.x - u.x) / gd * pull; z = z * (1 - pull * .7) + (G.z - u.z) / gd * pull; } else if (need) { const e = Math.hypot(x, z) * 9, nx = u.x + x * 9 - G.x, nz = u.z + z * 9 - G.z; if (e && Math.hypot(nx, nz) > Q.r * .85) { x = -nx / 40; z = -nz / 40; } } this.aim(S, u, f, [x, z]); return I;
  }
  // 行きたい向き（戦場の座標）を、建物をよけた上で操作の向きに直す
  aim(S, u, f, d) {
    let [x, z] = d; const m = Math.hypot(x, z); if (m < .05) { this.I.mx = this.I.mz = 0; return; } const nx = x / m, nz = z / m; if (u.y < 8) for (const [cx, cz, r] of S.cover) { const ex = cx - u.x, ez = cz - u.z, a = ex * nx + ez * nz, b = ex * nz - ez * nx, w = r + u.d.r + 3; if (a > 0 && a < 34 && Math.abs(b) < w && Math.hypot(ex, ez) < 40) { const q = b > 0 ? -1 : 1, k = (1 - a / 40) * 1.6 * m; x += nz * q * k; z += -nx * q * k; } }
    const h = Math.max(1, Math.hypot(x, z)); x /= h; z /= h; const t = Math.atan2(f.x - u.x, f.z - u.z), s = Math.sin(t), c = Math.cos(t); this.I.mx = -c * x + s * z; this.I.mz = s * x + c * z;
  }
  // 次に乗る機体と出る場所
  plan(S, u) {
    const R = S.rnd, foes = S.u.filter(q => q.team !== u.team); if (!this.keep && R() < .4) { const f = foes[R() * foes.length | 0], L = Object.keys(MECHS).filter(k => MECHS[k].beats.includes(f.k)); u.next = L[R() * L.length | 0] || u.k; }
    const own = S.pts.filter(p => S.canFrom(u.team, p.n)); u.from = own.length && R() < .75 ? own[R() * own.length | 0].n : -1;
  }
}
