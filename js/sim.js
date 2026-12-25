// 戦闘の計算だけ（描画なし）。Node でもブラウザでも同じものが動く
import { MECHS, MAPS, ZONES, RAIDS } from './data.js';
import { ACTNAME, MOVES, isShield } from './build.js';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const NOIN = { mx: 0, mz: 0 };
export function rng(seed) { let s = seed >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Object.defineProperty(f, 's', { get: () => s, set: v => { s = v >>> 0; } }); return f; }
// 4機以上は3機ずつの横列に並べる → [横, 後ろへの下がり]
export const rows = (n, N) => { const r = n / 3 | 0, m = Math.min(3, N - r * 3); return [(n % 3 - (m - 1) / 2) * 26, r * 20]; };
export class Sim {
  // a, b = 機体名か、機体名の配列（チーム戦）
  constructor(a, b, seed = 1, map = 'cage') {
    const T = [[a].flat(), [b].flat()]; this.map = MAPS[map] || ZONES[map] || RAIDS[map]; this.R = this.map.R; this.cover = this.map.cover;
    this.rnd = rng(seed); this.t = 0; this.shots = []; this.ev = []; this.sid = 1; this.over = null; this.limit = 120 + 45 * (Math.max(T[0].length, T[1].length) - 1); this.u = [];
    T.forEach((L, team) => L.forEach((k, n) => { let x = (n - (L.length - 1) / 2) * 24 * (team ? -1 : 1), z = team ? 45 : -45, i = this.u.length; if (L.length > 3) { const [a, b] = rows(n, L.length); x = a * (team ? -1 : 1); z += b * (team ? 1 : -1); for (const [p, q, r] of this.cover) { const h = Math.hypot(x - p, z - q) || 1, m = r + 7; if (h < m) { x = p + (x - p) / h * m; z = q + (z - q) / h * m; } } } this.u.push(this.mk(i, k, team, x, z, team ? Math.PI : 0)); }));
  }
  mk(i, k, team, x, z, yaw) { return { i, k, team, d: MECHS[k], x, y: 0, z, yaw, vx: 0, vz: 0, hp: MECHS[k].hp, en: 100, enWait: 0, act: null, cd: {}, stun: 0, stun0: 1, hs: 0, db: 0, vy: 0, bb: 0, fd: 0, crash: false, noStun: 0, st: 0, dash: 0, inv: 0, dashCd: 0, guard: false, fly: false, siege: false, ow: 1, tick: 0, pull: 0, bst: 0, wg: 0, gt: 0, prev: {}, dealt: 0, tgt: -1 }; }
  boost() { return 1; }   // 拠点戦だけの巡航
  foes(u) { return this.u.filter(f => f.team !== u.team && f.hp > 0); }
  foe(u) { const c = this.u[u.tgt]; if (c && c.hp > 0) return c; const L = this.foes(u); if (!L.length) return c || this.u.find(f => f.team !== u.team); L.sort((p, q) => Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z)); u.tgt = L[0].i; return L[0]; }
  next(u, dir = 1) { const L = this.foes(u); if (!L.length) return; const i = L.findIndex(f => f.i === u.tgt); u.tgt = L[(i + dir + L.length) % L.length].i; }
  emit(t, o) { this.ev.push({ t, ...o }); }
  use(u, v) { u.en = Math.max(0, u.en - v); u.enWait = .55; }
  start(u, name, o = {}) { u.act = { name, t: 0, n: 0, ...o }; u.guard = false; this.emit('act', { u: u.i, name, ...o }); }
  // 発射位置: 前後・左右・高さ（機体から見た位置）
  at(u, rx, y, fz) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw); return { x: u.x - c * rx + s * fz, y: y + u.y, z: u.z + s * rx + c * fz }; }
  shoot(u, p, kind, W, o = {}) {
    const f = o.to || this.foe(u), T = f.y + f.d.h * .55; let dx = f.x - p.x, dy = T - p.y, dz = f.z - p.z, L = Math.hypot(dx, dy, dz) || 1; const tm = L / W.speed * (o.lead ?? .5);
    dx += f.vx * tm; dz += f.vz * tm; L = Math.hypot(dx, dy, dz); const sp = o.spread || 0; let vx = dx / L + (this.rnd() - .5) * sp * 2, vy = dy / L + (this.rnd() - .5) * sp, vz = dz / L + (this.rnd() - .5) * sp * 2;
    if (o.dir) { [vx, vy, vz] = o.dir; }
    // 向いていない方向へは撃てない
    if (!o.free) { const a = Math.atan2(vx, vz), da = wrap(a - u.yaw); if (Math.abs(da) > .5) { const q = u.yaw + Math.sign(da) * .5, h = Math.hypot(vx, vz); vx = Math.sin(q) * h; vz = Math.cos(q) * h; } }
    const s = { id: this.sid++, own: u.i, kind, x: p.x, y: p.y, z: p.z, vx: vx * W.speed, vy: vy * W.speed, vz: vz * W.speed, sp: W.speed, dmg: W.dmg, st: W.st, r: o.r || .6, life: o.life || 2.2, heavy: !!o.heavy, home: o.home || 0, to: f.i, age: 0 };
    this.shots.push(s); this.emit('shot', { u: u.i, kind, id: s.id, p }); return s;
  }
  front(def, x, z, arc) { return Math.abs(wrap(Math.atan2(x - def.x, z - def.z) - def.yaw)) < arc; }
  hurt(a, b, dmg, st, o = {}) {
    // a=攻撃側 b=受ける側
    const G = b.d.guard, src = o.p || a, inFront = b.guard && !o.pierce && this.front(b, src.x, src.z, G.arc); if (b.act?.open) { dmg *= 1.3; st *= 1.3; } if (b.act?.on && b.act.name === 'gyro' && o.shot && !o.heavy && b.hp > 0) { this.emit('cut', { u: b.i, p: src }); return 'block'; } if (b.act?.on && b.act.name === 'ram' && o.shot && this.front(b, src.x, src.z, 1.0)) { if (!o.heavy) { this.emit('cut', { u: b.i, p: src }); return 'block'; } dmg *= .45; st *= .3; }
    if (a.bst > 0) dmg *= a.d.burst.pow; if (b.hp <= 0 || b.safe > 0 || b.inv > 0 && !o.sure) return 'miss'; if (b.siege && !o.beam) { dmg *= b.d.siege.cut; st *= b.d.siege.st; }  if (o.kind === 'feather' && b.d.t.armor) dmg *= .5; if (b.y > 6 && o.shot && !o.beam) { st *= 2.5; dmg *= o.kind === 'missile' ? 1.7 : a.d.t.parry ? 1.35 : 1.1; }
    if (b.d.t.parry && o.air && !b.guard && b.stun <= 0 && this.front(b, a.x, a.z, 1.3)) { dmg *= .52; st *= .3; o.push = 10; this.emit('spark', { p: src, kind: 'clash' }); }
    if (b.d.t.armor && !o.shot && !o.heavy) dmg *= .66;   // 厚い装甲は軽い連撃をはじく
    if (b.d.t.parry && b.act && !o.shot && !o.heavy && !a.d.t.parry && this.front(b, a.x, a.z, 1.2)) { dmg *= .4; st *= .4; this.emit('spark', { p: src, kind: 'clash' }); }   // 打ち合いでは四本腕が受け流す
    if (inFront) { const g = b.d.m.q;
      if (g === 'ring' && o.shot) { this.use(b, dmg * G.per * (o.heavy ? 1.15 : 1)); this.emit('block', { u: b.i, p: src }); if (b.en <= 0) this.brk(b); return 'block'; }
      if (g === 'spin' && o.air) { this.emit('cut', { u: b.i, p: src }); a.stun = Math.max(a.stun, .6); a.act = null; a.y = 0; a.vx *= -.4; a.vz *= -.4; this.emit('stun', { u: a.i }); dmg *= .25; st = 0; }
      else if (g === 'spin') { if (o.shot && !o.heavy) { this.use(b, G.shot); this.emit('cut', { u: b.i, p: src }); return 'block'; } if (!o.shot && !o.heavy) dmg *= .5; else this.brk(b); }
      if (isShield(g)) { if (g === 'wing') b.wg = Math.min(b.d.flap.max, b.wg + dmg * b.d.flap.gain); dmg *= G.cut; st *= .3; this.use(b, dmg * G.per); this.emit('block', { u: b.i, p: src }); if (b.en <= 0) this.brk(b); }
    }
    b.hp -= dmg; if (this.guest) b.hp = Math.max(1, b.hp); /* 撃墜は部屋主だけが決める */ a.dealt += dmg; b.st += st; this.emit('hit', { u: b.i, by: a.i, dmg, p: o.p ? { ...o.p } : null, heavy: !!o.heavy, shot: !!o.shot });
    if (b.d.fly && b.y > 3) {   // 飛行中はよろけない代わりに、短い間に食らいすぎると墜落する
      b.fd += dmg; b.st = 0; if (b.fd >= b.d.fly.crash && !b.crash && b.hp > 0) { b.crash = true; b.fly = false; b.act = null; b.stun = b.stun0 = 2; b.cd.q = 4; this.emit('crash', { u: b.i, by: a.i }); }
    } else if (b.st >= b.d.poise && b.noStun <= 0) { b.st = 0; b.stun = b.stun0 = o.heavy ? .8 : .42; b.noStun = b.stun + .9; b.act = null; b.guard = b.fly = b.siege = false; this.emit('stun', { u: b.i }); }
    if (o.push && b.d.loco) o.push *= { tank: .3, hover: 1.6 }[b.d.loco] || 1; if (o.push) { const h = Math.hypot(b.x - a.x, b.z - a.z) || 1; b.vx += (b.x - a.x) / h * o.push; b.vz += (b.z - a.z) / h * o.push; }
    if (b.hp <= 0) { b.hp = b.bst = 0; b.act = null; b.guard = b.fly = b.siege = false; this.lost(a, b); }
    return 'hit';
  }
  lost(a, b) { const last = !this.over && !this.u.some(q => q.team === b.team && q.hp > 0); if (last) this.over = { win: a.team, by: a.i, t: this.t }; this.emit('ko', { u: b.i, by: a.i, last }); }
  brk(b) { b.guard = false; b.stun = Math.max(b.stun, .7); b.noStun = 1.5; b.cd.q = 2.5; this.emit('break', { u: b.i }); }
  melee(u, W, o = {}) {   // 範囲に入っている敵すべてに当たる
    let ok = false; for (const f of this.foes(u)) { const d = Math.hypot(f.x - u.x, f.z - u.z); if (d > W.range + f.d.r || Math.abs(f.y - u.y) > (o.tall || 9) || !this.front(u, f.x, f.z, o.arc || .95)) continue; const q = Math.min(1, f.d.r / (d || 1)); ok = this.hurt(u, f, o.dmg ?? W.dmg, o.st ?? W.st, { ...o, p: { x: f.x - (f.x - u.x) * q, y: f.y + (o.py || 9), z: f.z - (f.z - u.z) * q } }) === 'hit' || ok; if (ok && o.hs && f.hp > 0) f.hs = Math.max(f.hs, o.hs); } if (ok && o.hs) u.hs = Math.max(u.hs, o.hs); return ok;   // hs=当たった瞬間に両者が止まる時間
  }
  hooked(a, f, s) {   // 鉤縄が当たった
    const p = { x: s.x, y: s.y, z: s.z }; if (f.d.t.parry && f.stun <= 0 && (f.guard || f.act) && this.front(f, a.x, a.z, 1.45)) { this.emit('cut', { u: f.i, p }); return; }
    if (this.hurt(a, f, s.dmg, 0, { p, sure: true }) !== 'hit') return; const d = Math.hypot(f.x - a.x, f.z - a.z) || 1, X = (f.x - a.x) / d, Z = (f.z - a.z) / d, v = Math.min(150, d * 3.2);
    if (f.d.t.armor || f.d.loco === 'tank') { a.vx += X * v * 1.3; a.vz += Z * v * 1.3; a.pull = .3; } else { f.act = null; f.guard = f.fly = f.siege = false; f.stun = Math.max(f.stun, 1.15); for (const k of ['a', 'b']) f.cd[k] = Math.max(f.cd[k] || 0, 1.7); f.noStun = Math.max(f.noStun, .6); f.vx = -X * v; f.vz = -Z * v; f.pull = .34; if (a.act) a.act.rec = true; }
    this.use(f, 25); this.emit('hooked', { u: a.i, to: f.i });
  }
  step(dt, inp) {
    this.t += dt; this.odd = !this.odd; const N = this.u.length; for (let i = 0; i < N; i++) { const u = this.u[this.odd ? i : N - 1 - i]; this.unit(u, dt, (this.over ? null : inp[u.i]) || NOIN); }   // 先に動く側が毎コマ入れ替わる（片方の陣営が得をしない）
     this.push(); this.fly(dt);
    this.judge(dt);
  }
  judge() {
    if (!this.over && this.t >= this.limit) { const q = [0, 1].map(t => this.u.filter(u => u.team === t).reduce((a, u, _, L) => a + u.hp / u.d.hp / L.length, 0)), r = q[0] - q[1]; this.over = { win: r > 0 ? 0 : r < 0 ? 1 : -1, t: this.t, time: true }; }
  }
  unit(u, dt, I) {
    const D = u.d, f = this.foe(u); if (u.hp <= 0) { u.vx *= .9; u.vz *= .9; u.y = Math.max(0, u.y - 30 * dt); return; }
    if (u.hs > 0) { u.hs -= dt; if (u.act && I.a && !u.prev.a) u.act.buf = true; if (I.dash && !u.prev.dash) u.db = .25; u.prev = { ...I }; return; }
    for (const k in u.cd) u.cd[k] = Math.max(0, u.cd[k] - dt); u.run = Math.max(0, (u.run || 0) - dt); if (!D.fly && u.act?.name !== 'pogo' && u.y > 0) u.y = Math.max(0, u.y - 62 * dt); u.db -= dt; if (I.dash && !u.prev.dash) u.db = .25;
    if (u.bst > 0) { u.bst = Math.max(0, u.bst - dt); if (!u.bst) { this.emit('calm', { u: u.i }); if (D.m.q === 'wing') u.fly = false; } } u.inv -= dt; u.dashCd -= dt; u.noStun -= dt; u.st = Math.max(0, u.st - dt * 16); u.enWait -= dt; if (u.enWait <= 0) u.en = Math.min(100, u.en + (u.bst > 0 ? 48 : 30) * dt);
    const edge = k => I[k] && !u.prev[k], P = u.prev; let mul = 1, rush = 0, tl = Math.atan2(f.x - u.x, f.z - u.z), turn = D.turn;
    u.bb -= dt; if (I.b && !u.prev.b) u.bb = .35;   // 少し早めに押した急降下も受けつける
    u.fd = Math.max(0, u.fd - dt * 14); if (u.crash) u.stun = Math.max(u.stun, .5);
    if (u.stun > 0) { u.stun -= dt; mul = 0; turn = 0; u.guard = u.fly = u.siege = false; }
    else {
      if (I.sw && D.m.r === 'swap' && !u.act && I.sw !== P.sw) { u.ow = I.sw === true ? u.ow % 3 + 1 : I.sw; this.emit('swap', { u: u.i, ow: u.ow }); u.cd.a = Math.max(u.cd.a || 0, .8); }
      if (I.sw && D.m.r === 'morph' && I.sw !== P.sw && !u.cd.r && (!u.act || u.act.rec) && u.dash <= 0) { const w = I.sw === true ? u.ow % 3 + 1 : I.sw; if (w !== u.ow) { u.ow = w; u.cd.r = D.morph.cd; this.emit('swap', { u: u.i, ow: w }); this.start(u, 'morph'); } }   // 変形しながら周りを斬る
      if (edge('tg')) this.next(u, I.tg);
      const canCancel = !u.act || u.act.rec;
      if (u.db > 0 && u.en >= 20 && u.dashCd <= 0 && canCancel) { u.act = null; u.db = 0; u.guard = false; this.use(u, 20); u.dash = .26; u.inv = .17; u.dashCd = .42; const m = Math.hypot(I.mx, I.mz); u.dx = m ? I.mx / m : 0; u.dz = m ? I.mz / m : -1; this.emit('dash', { u: u.i }); }
      if (!u.act && u.dash <= 0) {
        const WG = D.m.q === 'wing', gd = u.guard;   // 翼の盾: 全開放の間だけ飛べる
        if (D.m.q === 'fly' || WG && (u.bst > 0 || u.y > 3)) { u.guard = false; if (!u.fly && (!WG || u.bst > 0) && I.q && !u.cd.q && u.en > 15) { u.fly = true; this.emit('fly', { u: u.i }); } if (u.y > 3) mul = D.fly.move; if (u.fly) { if (!I.dn) this.use(u, (I.q && u.y < D.fly.max - 1 ? D.fly.climb : D.fly.glide) * dt); if (u.en <= 0) { u.fly = false; u.cd.q = 1.5; } } this.pick(u, I, edge); }
        else if (D.m.q === 'siege') { u.siege = !!I.q && u.en > (u.siege ? 0 : 10); if (u.siege) { this.use(u, D.siege.drain * dt); mul = 0; } this.pick(u, I, edge); }
        else { u.guard = !!D.guard && !!I.q && !u.cd.q && u.en > (u.guard ? 0 : 12);
        if (u.guard) { this.use(u, D.guard.drain * dt); mul = D.guard.move; if (u.en <= 0) { u.guard = false; u.cd.q = 1.5; } if (D.m.q === 'spin') { u.tick -= dt; const dd = Math.hypot(f.x - u.x, f.z - u.z); if (u.tick <= 0) { u.tick = .13; this.melee(u, { range: 10.5, dmg: D.guard.tick, st: 8 }, { arc: .9 }); } } }
        else if (WG && gd && u.gt > .12) { u.cd.q = D.flap.cd; this.start(u, 'flap', { k: u.wg }); }   // 閉じた翼を開く勢いで押し返す
        else this.pick(u, I, edge); if (u.guard) u.gt += dt; else u.gt = u.wg = 0; }
      }
      if (u.act) { const r = this.act(u, dt, I, f); mul = r.mul; rush = r.rush || 0; if (r.turn !== undefined) turn = r.turn; }
    }
    const da = wrap(tl - u.yaw); u.yaw = wrap(u.yaw + clamp(da, -turn * dt, turn * dt));
    const s = Math.sin(tl), c = Math.cos(tl); let mx = clamp(I.mx, -1, 1), mz = clamp(I.mz, -1, 1), m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    if (!u.act && !(u.stun > 0)) mul *= this.boost(u, mz, dt); if (u.bst > 0) mul *= D.burst.spd; const LO = D.loco, v0 = Math.hypot(u.vx, u.vz); if (LO === 'tank') { mx *= .62; if (u.act && !rush && !u.act.on && !(u.stun > 0)) mul = Math.max(mul, .72); }   // 履帯: 撃ちながら動ける
    let tx = (-c * mx + s * mz) * D.spd * mul, tz = (s * mx + c * mz) * D.spd * mul, ac = LO === 'car' ? (m > .1 ? 3 : 2.1) : LO === 'hover' ? (v0 > D.spd * 1.2 ? 3.6 : 2.3) : LO === 'tank' ? 5 : 9;
    if (u.dash > 0) { u.dash -= dt; const v = D.spd * (LO === 'tank' ? 2.5 : LO === 'car' ? 2.3 : LO === 'hover' ? 2.5 : 2.9); tx = (-c * u.dx + s * u.dz) * v; tz = (s * u.dx + c * u.dz) * v; ac = 26; }
    if (rush) { const y = u.yaw; tx = Math.sin(y) * rush; tz = Math.cos(y) * rush; ac = 24; }
    if (D.fly && u.act?.name !== 'dive' && u.act?.name !== 'pogo') {   // 上下: 飛行中は Q で昇り、C で降り、何も押さなければ滑空。止まったら落ちる
      const F = D.fly, tv = u.fly ? (I.dn ? -F.down : I.q ? Math.min(F.up, (F.max - u.y) * 5) : u.y < F.h * .5 ? 12 : -.8) : u.y > 0 ? (u.stun > 0 ? -44 : -26) : 0; u.vy += (tv - u.vy) * (1 - Math.exp(-(u.fly ? 6 : 4) * dt)); u.y += u.vy * dt; if (u.y > 3 && u.dash <= 0 && !(u.stun > 0)) ac = 4;
      if (u.y <= .05 && u.vy <= 0) { if (u.crash) { u.crash = false; u.fd = 0; u.stun = u.stun0 = 1.35; u.noStun = 1.8; u.vx *= .3; u.vz *= .3; u.hp = Math.max(1, u.hp - F.hurt); this.emit('down', { u: u.i }); } else if (u.vy < -22 && u.y < 0) this.emit('touch', { u: u.i }); u.y = u.vy = 0; if (I.dn || !I.q) u.fly = false; } }
    if (LO === 'car' && v0 > D.spd * .74 && u.y < 3 && !u.run && !u.act?.on) for (const q of this.foes(u)) {   // 車: 速度に乗って触れると轢く
      const e = Math.hypot(q.x - u.x, q.z - u.z); if (q.part || q.y > 6 || e > D.r + q.d.r + 1.4 || (q.x - u.x) * u.vx + (q.z - u.z) * u.vz < e * v0 * .45) continue; u.run = .75; const p = { x: (u.x + q.x) / 2, y: 5, z: (u.z + q.z) / 2 }; if (this.hurt(u, q, 38 * v0 / D.spd, 34, { push: 30, p }) === 'hit') this.emit('bump', { u: u.i, p }); break; }
    if (LO === 'hop') { if (v0 > 7 && u.y <= 0 && !u.fly && !(u.stun > 0) && u.dash <= 0) { u.hop = (u.hop || 0) + dt / .60; if (u.hop >= 1) { u.hop -= 1; if (!u.act) { this.emit('hop', { u: u.i }); this.melee(u, { range: 3.5, dmg: 34, st: 20 }, { arc: 9, push: 12, py: 2 }); } } } else u.hop = 0; }
    if (u.pull > 0) { u.pull -= dt; ac = .6; } const k = 1 - Math.exp(-ac * dt * (u.stun > 0 ? .4 : 1)); u.vx += (tx - u.vx) * k; u.vz += (tz - u.vz) * k; u.x += u.vx * dt; u.z += u.vz * dt; u.prev = { ...I };
  }
  // 押した操作に割り当てた技を出す。技が何かは部品で決まる（build.js）
  pick(u, I) {
    const D = u.d, C = u.cd, M = D.m, air = D.fly && (u.fly || u.y > 6);
    if (air) {   // 空中は決まった技だけ
      if (I.e && !C.e && M.e) { this.go(u, 'e', M.e); return; }
      if ((I.b || u.bb > 0) && !C.st) { u.bb = 0; C.st = D.stoop.cd; this.start(u, 'dive', { W: D.stoop }); } else if (!D.feather) { for (const k of 'ar') if (M[k] && !C[k] && (k === 'r' ? I.sw : I[k]) && MOVES[M[k]].rng?.[1] > 30 && this.go(u, k, M[k])) return; } else if ((I.a || I.sw) && !C.r) { C.r = D.feather.cdAir; this.start(u, 'feather', { air: true }); } return;
    }
    for (const k of D.fly ? 'ebra' : 'ebar') if (M[k] && !C[k] && (k === 'r' ? I.sw : I[k]) && this.go(u, k, M[k])) return;
  }
  go(u, key, mv) {
    const D = u.d, C = u.cd, n = ACTNAME[mv] || mv;
    if (mv === 'swap' || mv === 'morph') return false; if (mv === 'cross') { const w = [, 'cleave', 'snip', 'bolt'][u.ow]; C[key] = D[w].cd; this.start(u, w); return true; } if (mv === 'ow') { const w = [, 'rail', 'pile', 'gat'][u.ow]; if (w === 'gat') { if (u.en <= 8) return false; } else { if (C[w]) return false; C[w] = D[w].cd; } this.start(u, w); return true; }
    if (n === 'vulcan') { if (u.en <= 6) return false; this.start(u, 'vulcan'); return true; } if (n === 'combo') { this.start(u, 'combo', { step: 0, key }); return true; }
    if (mv === 'snipe') { C[key] = D.snipe.cd * (u.siege ? .62 : 1); this.start(u, 'snipe', { siege: u.siege }); return true; } C[key] = D[n].cd * (n === 'rifle' && u.bst > 0 ? D.burst.load : 1); this.start(u, n, mv === 'dive' ? { W: D.dive } : { key }); return true;
  }
  act(u, dt, I, f) {
    const A = u.act, D = u.d, ya = D.ay, yb = D.by, yt = D.ty, t0 = A.t; A.t += dt; const t = A.t, d = Math.hypot(f.x - u.x, f.z - u.z), hitAt = q => t0 < q && t >= q, end = q => { if (t >= q) u.act = null; }; let r = { mul: .5 };
    switch (A.name) {
      case 'laser': { r.mul = .75; const W = D.laser; while (A.n < W.n && t >= .22 + A.n * .055) { const i = A.n++, q = i < 4 ? -1 : 1, j = i % 4; this.shoot(u, this.at(u, q * (5.5 + j % 2 * 2), 7 + yb + j * 3.6, 2), 'beam', W, { free: true, lead: .55, spread: .012, r: .45 }); } A.rec = t > .75; end(.95); break; }
      case 'sword': { const W = D.sword; r.mul = .15; if (t > W.wind - .24 && t < W.wind && d > 14) r.rush = 98; r.turn = t < W.wind ? 5 : 0; if (hitAt(W.wind)) { this.emit('slash', { u: u.i, big: 1 }); this.melee(u, W, { heavy: true, push: 45, arc: 1.05, py: 9, hs: .13 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'wave': { const W = D.wave; r.mul = .1; r.turn = t < W.wind - .12 ? 4 : 0; if (hitAt(W.wind)) { this.emit('slash', { u: u.i, big: 1 }); this.shoot(u, this.at(u, 0, 8, 6), 'wave', W, { heavy: true, r: 5, lead: .2, life: 1.6 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'rail': { const W = D.rail; r.mul = .3; r.turn = t < W.wind - .08 ? 2.8 : 0; if (hitAt(W.wind)) { this.shoot(u, this.at(u, 6, 9 + ya, 13), 'rail', W, { heavy: true, lead: .7, r: 1 }); u.vx -= Math.sin(u.yaw) * 22; u.vz -= Math.cos(u.yaw) * 22; } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'pile': { const W = D.pile; r.mul = 0; if (t > W.wind && !A.done) { r.rush = W.rush; r.turn = 1.6; if (d < W.range + f.d.r - 3 || t > W.wind + .7) { A.done = t; this.emit('pile', { u: u.i }); this.melee(u, W, { heavy: true, push: 70, arc: 1, py: 9, hs: .17 }); } } if (A.done) { r.turn = 0; A.rec = t > A.done + W.rec; end(A.done + W.end); } break; }
      case 'gat': { const W = D.gat; r.mul = .5; r.turn = 2.2; this.use(u, W.drain * dt); if (t > .3) { A.n -= dt; while (A.n <= 0) { A.n += W.rate; A.c = (A.c || 0) + 1; const q = A.c * 2.1; this.shoot(u, this.at(u, 6.1 + Math.cos(q) * .9, 8.6 + ya + Math.sin(q) * .9, 9), 'bullet', W, { spread: .028, lead: .85, r: .4 }); } } A.rec = true; if (!I.a || u.en <= 0) { u.act = null; u.cd.a = u.en <= 0 ? 1.2 : .15; } break; }
      case 'bash': { const W = D.bash; r.mul = .3; r.turn = 6; if (t > .07 && t < W.wind && d > 9) r.rush = 62; if (hitAt(W.wind)) { this.emit('slash', { u: u.i }); this.melee(u, W, { heavy: true, push: 62, arc: 1.2, py: 8, hs: .11 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'missile': { const W = D.missile, M = W.n > 12, L = this.foes(u), gap = M ? .036 : .07; r.mul = M ? .15 : .6; while (A.n < W.n && t >= .3 + A.n * gap) { const q = A.n++ % 2 ? 1 : -1, a = u.yaw + q * (.3 + this.rnd() * (M ? 1.9 : .9)); this.shoot(u, this.at(u, q * (M ? 1 + A.n % 3 * 1.5 : 1.9), yt + (M ? 6 + A.n % 4 * 1.6 : 13), M ? 1 : -1), 'missile', W, { free: true, to: L[A.n % L.length], dir: [Math.sin(a) * .7, .72, Math.cos(a) * .7], home: 2.6, life: 4, r: .7 }); } A.rec = t > .3 + W.n * gap; end(.42 + W.n * gap); break; }
      case 'snipe': { const W = D.snipe, w = W.wind * (A.siege ? .75 : 1); if (A.siege) u.siege = true; r.mul = A.siege ? 0 : .35; r.turn = t < w - .07 ? 3.4 : 0; if (hitAt(w)) { this.shoot(u, this.at(u, 2.5, 12.4 + yb, 9), 'shell', W, { heavy: true, lead: .75, r: .9 }); if (!A.siege) { u.vx -= Math.sin(u.yaw) * 16; u.vz -= Math.cos(u.yaw) * 16; } } A.rec = t > w + W.rec; end(w + W.end); break; }
      case 'lance': { const W = D.lance; r.mul = .25; r.turn = t < W.wind ? 7 : 1; if (t > .1 && t < W.wind + .03 && d > 13) r.rush = Math.min(84, 30 + d * 1.6); if (hitAt(W.wind)) { this.emit('slash', { u: u.i, thrust: 1 }); this.melee(u, W, { push: 24, arc: .7, py: 9, hs: .08 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      // ---- ハヤブサの技
      case 'rifle': { const W = D.rifle, B = u.bst > 0; r.mul = .8; r.turn = 7.5; if (hitAt(W.wind)) { const o = { lead: .85, r: B ? 1.1 : .7, spread: .004 }; this.shoot(u, this.at(u, 3.0, 13.4 + ya, 9.5), B ? 'lbeam2' : 'lbeam', W, o); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'flap': { const W = D.flap, k = A.k / W.max; r.mul = .2; r.turn = 8; if (hitAt(W.wind)) { this.emit('flap', { u: u.i, k }); this.melee(u, { ...W, dmg: W.dmg + A.k }, { push: W.push * (1 + k * .6), arc: 1.6, tall: 16, heavy: k > .6, hs: .05 }); for (const s of this.shots) if (this.u[s.own]?.team !== u.team && !s.heavy && Math.hypot(s.x - u.x, s.z - u.z) < W.range + 8 && this.front(u, s.x, s.z, 1.6)) { s.dead = 1; this.emit('cut', { u: u.i, p: { x: s.x, y: s.y, z: s.z } }); } } A.rec = t > W.wind + .12; end(W.wind + W.end); break; }
      case 'burst': { const W = D.burst; r.mul = .25; r.turn = 6; if (hitAt(W.wind)) { u.bst = W.last; u.en = 100; u.st = 0; u.inv = Math.max(u.inv, .12); for (const k of 'abr') u.cd[k] = 0; this.emit('burst', { u: u.i }); this.melee(u, W, { push: 48, arc: 9, py: 8, hs: .05 }); } A.rec = t > W.wind + .12; end(W.wind + W.end); break; }
      // ---- 変形する頭・肩・背中の技
      case 'bore': { const W = D.bore, z = W.wind + W.n * W.gap; r.mul = .15; r.turn = t < W.wind ? 6 : 2.4; if (t > .12 && t < z - .1 && d > 10) r.rush = t < W.wind ? Math.min(92, 36 + d * 2) : 30; while (A.n < W.n && t >= W.wind + A.n * W.gap) { const q = ++A.n === W.n; this.emit('peck', { u: u.i, n: A.n, last: q }); this.melee(u, q ? { ...W, dmg: W.last, st: 70 } : W, { arc: .6, py: 11, heavy: q, push: q ? 60 : 2, hs: q ? .12 : .016 }); } A.rec = t > z + .22; end(z + W.end); break; }
      case 'snatch': { const W = D.snatch; if (!A.hit) { r.mul = .2; r.turn = t < W.wind - .08 ? 6 : 0; if (t > .14 && t < W.wind && d > 11) r.rush = Math.min(94, 34 + d * 1.9); if (hitAt(W.wind)) { const L = this.foes(u).map(q => [q, q.hp]), ok = this.melee(u, W, { heavy: true, pierce: true, arc: .7, py: 10, hs: .1 }), g = ok && L.find(([q, h]) => q.hp < h && q.hp > 0 && !q.part); this.emit('snatch', { u: u.i, ok: !!g }); if (g) { A.hit = t; A.f = g[0].i; } } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
        const g = this.u[A.f], q = t - A.hit; r.mul = 0; r.turn = q < W.hold ? 1.4 : 0; if (!g || g.hp <= 0) { A.rec = true; end(t); break; } if (q < W.hold) { const p = this.at(u, 0, 0, 7.6 + g.d.r * .6), k = Math.min(1, dt * 16); g.act = null; g.guard = g.fly = g.siege = false; g.stun = Math.max(g.stun, .3); g.stun0 = Math.max(g.stun0, .8); g.dash = 0; g.x += (p.x - g.x) * k; g.z += (p.z - g.z) * k; g.y += (Math.max(1.5, 13.4 + (D.sy || 0) - g.d.h * .6) * Math.min(1, q * 5) - g.y) * k; g.vx = g.vz = g.vy = 0; }
        else if (!A.th) { A.th = t; this.emit('toss', { u: u.i, f: g.i }); this.hurt(u, g, W.toss, 0, { heavy: true, pierce: true, sure: true, p: { x: g.x, y: g.y + 8, z: g.z } }); const X = Math.sin(u.yaw), Z = Math.cos(u.yaw), v = g.d.loco === 'tank' ? 60 : 118; if (g.hp > 0) { g.vx = X * v; g.vz = Z * v; g.pull = .3; g.stun = g.stun0 = 1.0; g.noStun = 1.9; } } A.rec = A.th && t > A.th + .3; end(A.hit + W.hold + .45); break; }
      case 'brood': { const W = D.brood, L = this.foes(u); r.mul = .45; while (A.n < W.n && t >= W.wind + A.n * W.gap) { const q = A.n++, a = u.yaw + Math.PI + (q - 1.5) * .75; this.shoot(u, this.at(u, (q % 2 ? 1 : -1) * 1.4, 9 + D.by, -5), 'egg', W, { free: true, dir: [Math.sin(a) * .42, .30, Math.cos(a) * .42], home: 2.4, life: 7.5, r: 1.0, to: L[q % L.length] }); } A.rec = t > W.wind + W.n * W.gap; end(W.wind + W.n * W.gap + W.end); break; }
      case 'torpedo': { const W = D.torpedo; r.mul = .05; if (t < W.wind) { r.turn = 5; A.px = u.x; A.pz = u.z; break; } if (!A.hit) { A.on = true; r.turn = .95; r.rush = W.speed; const go = Math.hypot(u.x - A.px, u.z - A.pz), wall = t > W.wind + .25 && go < W.speed * dt * .3; A.px = u.x; A.pz = u.z; const near = this.foes(u).some(q => Math.hypot(q.x - u.x, q.z - u.z) < W.range + q.d.r); if (near || wall || t > W.wind + W.last) { A.hit = t; A.on = false; if (near || wall) { this.emit('blast', { u: u.i }); this.melee(u, { ...W, range: 11 }, { heavy: true, push: 95, arc: 9, py: 7, hs: .14 }); u.hp = Math.max(1, u.hp - W.self); u.vx *= -.35; u.vz *= -.35; } if (wall && !near) { A.wall = 1; u.stun = u.stun0 = 1.1; u.noStun = 1.6; u.act = null; this.emit('dizzy', { u: u.i }); break; } } } else { A.rec = t > A.hit + W.end - .15; end(A.hit + W.end); } break; }
      // ---- 変形脚の技
      case 'ram': { const W = D.ram; r.mul = .2; if (t < W.wind) { r.turn = 4; break; } if (!A.hit) { A.on = t < W.last; r.turn = .8; r.rush = W.speed; if (this.foes(u).some(f => Math.hypot(f.x - u.x, f.z - u.z) < W.range + f.d.r) && this.melee(u, W, { heavy: true, push: 95, arc: 1.0, py: 5, hs: .12 })) { A.hit = t; this.emit('bump', { u: u.i, big: 1, p: this.at(u, 0, 5, 8) }); } else if (t >= W.last) A.hit = t; } else { A.on = false; r.turn = 0; r.rush = Math.max(0, W.speed * .6 * (1 - (t - A.hit) / .25)); A.rec = t > A.hit + W.end - .15; end(A.hit + W.end); } break; }
      case 'nitro': { const W = D.nitro; r.mul = .3; A.on = t > W.wind && t < W.last; if (A.on) { r.turn = d < 16 ? .5 : 2.6; r.rush = W.speed * (d < 16 && A.n ? 1.05 : 1); if (!u.run && this.melee(u, W, { push: 52, arc: 9, py: 4, hs: .05 })) { u.run = .34; A.n++; this.emit('bump', { u: u.i, p: this.at(u, 0, 4, 6) }); } } A.rec = t > W.last + W.end - .12; end(W.last + W.end); break; }
      case 'pogo': { const W = D.pogo; if (t < W.wind) { r.mul = .15; r.turn = 7; break; } const q = t - W.wind, i = Math.floor(q / W.T); if (!A.done && i > A.n) { A.n = i; u.y = 0; this.emit('pound', { u: u.i, n: i }); this.melee(u, W, { heavy: true, push: 44, arc: 9, py: 4, hs: .06 }); if (i >= W.n || !I[A.key === 'r' ? 'sw' : A.key]) A.done = t; } if (!A.done) { const k = q / W.T - i; u.y = W.h * 4 * k * (1 - k); r.turn = 6; r.rush = Math.min(78, d / Math.max(.12, (1 - k) * W.T)); } else { r.mul = 0; r.turn = 0; u.y = 0; A.rec = t > A.done + W.end - .14; end(A.done + W.end); } break; }
      case 'gust': { const W = D.gust; r.mul = .6; if (hitAt(W.wind)) { this.emit('gust', { u: u.i }); this.melee(u, W, { push: W.push, arc: 9, py: 5, hs: .03 }); for (const s of this.shots) if (this.u[s.own]?.team !== u.team && !s.heavy && Math.hypot(s.x - u.x, s.z - u.z) < W.range + 6) { s.dead = 1; this.emit('cut', { u: u.i, p: { x: s.x, y: s.y, z: s.z } }); } } A.rec = t > W.wind + .16; end(W.wind + W.end); break; }
      // ---- 変形部品の技
      case 'morph': { const W = D.morph; r.mul = .7; r.turn = 6; if (hitAt(W.wind)) { this.emit('morph', { u: u.i }); this.melee(u, W, { push: 26, arc: 9, py: 9, hs: .06 }); } A.rec = t > W.wind + .10; end(W.end); break; }
      case 'cleave': { const W = D.cleave; r.mul = .2; r.turn = t < W.wind ? 6 : 0; if (t > .14 && t < W.wind && d > 13) r.rush = Math.min(82, 28 + d * 1.7); if (hitAt(W.wind)) { this.emit('slash', { u: u.i, big: 1 }); this.melee(u, W, { heavy: true, push: 30, arc: 1.35, py: 9, hs: .11 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'snip': { const W = D.snip; r.mul = .15; r.turn = t < W.wind - .1 ? 6 : 0; if (t > .16 && t < W.wind && d > 10) r.rush = Math.min(92, 34 + d * 1.8); if (hitAt(W.wind)) { const L = this.foes(u).map(f => [f, f.hp]), ok = this.melee(u, W, { heavy: true, pierce: true, push: 6, arc: .8, py: 9, hs: .16 }); this.emit('snip', { u: u.i, ok }); if (ok) for (const [f, h] of L) if (f.hp < h && f.hp > 0 && !f.part) { f.act = null; f.guard = f.siege = false; f.stun = f.stun0 = Math.max(f.stun, W.hold); f.noStun = Math.max(f.noStun, W.hold + .9); } } A.rec = t > W.wind + (W.rec); end(W.wind + W.end); break; }
      case 'bolt': { const W = D.bolt; r.mul = .35; r.turn = t < W.wind - .06 ? 3.4 : 0; if (hitAt(W.wind)) { this.shoot(u, this.at(u, Math.min(3.4, d * .2), 9.6 + ya, clamp(d - 6, 1, 15)), 'rail', W, { heavy: true, lead: .72, r: .9 }); u.vx -= Math.sin(u.yaw) * 18; u.vz -= Math.cos(u.yaw) * 18; } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'whip': { const W = D.whip; r.mul = .35; r.turn = t < W.wind - .08 ? 5 : .6; if (hitAt(W.wind)) { this.emit('whip', { u: u.i }); this.melee(u, W, { push: 20, arc: 1.25, py: 8, hs: .07, tall: 20 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'lash': { const W = D.lash, X = Math.sin(u.yaw), Z = Math.cos(u.yaw); r.mul = .1; r.turn = t < W.wind ? 5 : 1.4; while (A.n < W.n && t >= W.wind + A.n * .09) { const n = A.n++; if (!n) this.emit('lash', { u: u.i }); const L = this.foes(u).map(f => [f, f.hp]); if (this.melee(u, W, { arc: .34, py: 9, tall: 24, heavy: n === W.n - 1, hs: .02 })) for (const [f, h] of L) if (f.hp < h && !f.part) { const k = Math.hypot(f.x - u.x, f.z - u.z) > 13 ? W.pull * (f.d.t.armor ? .5 : 1) : 0; f.vx = -X * k; f.vz = -Z * k; f.pull = Math.max(f.pull, .1); } } A.rec = t > W.wind + W.n * .09 + .2; end(W.wind + W.n * .09 + W.end); break; }
      case 'maw': { const W = D.maw, z = W.open + W.suck; r.mul = .2; A.open = !A.bit || t < A.bit + .1; if (!A.bit) { r.turn = 2.6; if (t > W.open) { r.rush = 15; for (const f of this.foes(u)) { const e = Math.hypot(f.x - u.x, f.z - u.z); if (f.part || e > W.reach || e < 7 || f.y > 12 || f.dash > 0 || !this.front(u, f.x, f.z, .95)) continue; const k = 330 * dt * (f.d.t.armor || f.siege ? .55 : 1) * (1.15 - e / W.reach * .5); f.vx -= (f.x - u.x) / e * k; f.vz -= (f.z - u.z) / e * k; } } if (t >= z || t > W.open + .22 && d < W.range + f.d.r - 3) { A.bit = t; const h = u.dealt, ok = this.melee(u, W, { heavy: true, push: 34, arc: 1.0, py: 9, hs: .19 }); this.emit('bite', { u: u.i, ok }); if (ok) u.hp = Math.min(D.hp, u.hp + (u.dealt - h) * W.heal); } } else { r.turn = 0; A.rec = t > A.bit + W.end - .2; end(A.bit + W.end); } break; }
      case 'throat': { const W = D.throat, z = W.wind + W.n * W.gap; r.mul = .1; r.turn = t < W.wind ? 3 : .75; A.open = t < z + .15; while (A.n < W.n && t >= W.wind + A.n * W.gap) { const q = A.n++ * 1.9; this.shoot(u, this.at(u, Math.cos(q) * .8, 12.3 + yt + Math.sin(q) * .8, 4), 'gold', W, { lead: .35, spread: .014, r: .75 }); } if (t > W.wind && t < z) { u.vx -= Math.sin(u.yaw) * 26 * dt; u.vz -= Math.cos(u.yaw) * 26 * dt; } A.rec = t > z + W.end - .2; end(z + W.end); break; }
      case 'gyro': { const W = D.gyro; r.mul = t < W.wind ? .3 : W.mul; A.on = t > W.wind; while (A.on && t >= W.wind + A.n * W.gap && t < W.last) { A.n++; this.emit('gyro', { u: u.i, n: A.n }); this.melee(u, W, { push: 8, arc: 9, py: 7 + A.n % 3 * 2, hs: 0 }); } if (t >= W.last) { u.act = null; u.stun = u.stun0 = W.dizzy; u.noStun = W.dizzy + .8; this.emit('dizzy', { u: u.i }); } break; }
      case 'coil': { const W = D.coil, k = A.key === 'r' ? 'sw' : A.key; if (!A.rel) { r.mul = .55; r.turn = 7; if (t > .22 && !I[k] || t > W.full + .9) { A.rel = t; A.pow = Math.min(1, (t - .1) / W.full); } } else { r.mul = .1; r.turn = 2; const s = t - A.rel; if (s < .11 && d > 12) r.rush = 46 + 44 * A.pow; if (!A.hit && s >= .11) { A.hit = 1; this.emit('slash', { u: u.i, big: 1, round: 1, pow: A.pow }); this.melee(u, W, { dmg: W.dmg * (.32 + .68 * A.pow), st: W.st * (.3 + .7 * A.pow), heavy: A.pow > .55, push: 24 + 50 * A.pow, arc: 9, py: 9, hs: .05 + .11 * A.pow }); } A.rec = s > .11 + .34; end(A.rel + .11 + W.end); } break; }
      case 'punch': { const W = D.punch; r.mul = .3; r.turn = 6; if (t > .06 && t < W.wind && d > 9) r.rush = 52; if (hitAt(W.wind)) { this.emit('slash', { u: u.i }); this.melee(u, W, { push: 34, arc: 1.1, py: 8, hs: .08 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'stomp': { const W = D.stomp; r.mul = .2; r.turn = 2; if (hitAt(W.wind)) { this.emit('stomp', { u: u.i }); this.melee(u, W, { heavy: true, push: 62, arc: 9, py: 4, hs: .1 }); } A.rec = t > W.wind + W.rec; end(W.wind + W.end); break; }
      case 'seeker': { const W = D.seeker, L = this.foes(u); r.mul = .8; while (A.n < W.n && t >= .15 + A.n * .06) { const q = A.n++ % 2 ? 1 : -1, a = u.yaw + q * .8; this.shoot(u, this.at(u, q * 2.6, 10 + D.sy, 1), 'missile', W, { free: true, dir: [Math.sin(a) * .8, .5, Math.cos(a) * .8], home: 3.4, life: 3.4, r: .7, to: L[A.n % L.length] }); } A.rec = t > .4; end(.5); break; }
      case 'feather': { const W = A.air ? { ...D.feather, dmg: D.feather.air } : D.feather, q0 = A.air ? .08 : .18; r.mul = A.air ? D.fly.move : .85; if (hitAt(q0)) for (let i = 0; i < W.n; i++) { const s = this.shoot(u, this.at(u, (i - 2) * 1.6, 13 + yb, 1), 'feather', W, { lead: .75, r: .7 }), q = (i - 2) * .055, X = s.vx; s.vx = X * Math.cos(q) + s.vz * Math.sin(q); s.vz = s.vz * Math.cos(q) - X * Math.sin(q); } A.rec = t > q0 + .1; end(q0 + .18); break; }
      case 'hook': { const W = D.hook; r.mul = .4; r.turn = t < W.wind ? 7 : 1; if (hitAt(W.wind)) this.shoot(u, this.at(u, 4.6, 9 + ya, 4), 'hook', W, { lead: .8, r: 1.5, life: .4 }); A.rec = t > W.wind + .4; end(W.wind + .52); break; }
      case 'dive': { const W = A.W; r.mul = 0; u.inv = Math.max(u.inv, A.hit ? 0 : t < W.wind ? .03 : 0); if (t < W.wind) { u.y += (Math.max(W.h, u.y) - u.y) * Math.min(1, dt * 9); r.turn = 9; r.rush = d > 26 ? 30 : 0; } else if (!A.hit) { if (!A.d0) { A.d0 = Math.max(6, d); A.y0 = u.y; A.dur = Math.min(1, Math.hypot(d, u.y) / 125 + .06); } r.turn = 2.2; const gone = Math.max(0, d - f.d.r - 4) / A.d0, p = Math.min(1, (t - W.wind) / A.dur); r.rush = gone > .02 ? 122 : 8; u.y = Math.max(f.y * .6, Math.min(u.y, A.y0 * (1 - p * p * (1.6 - .6 * p)))); if (p >= 1 || gone <= .02 && u.y < f.y + 7) { A.hit = t; u.fly = false; u.vy = 0; u.y = f.y > 6 && d < 16 ? f.y * .6 : 0; this.emit('land', { u: u.i, big: W === D.dive }); this.melee(u, W, { heavy: true, push: 55, arc: 9, air: true, hs: .14 }); } } else { r.turn = 0; r.rush = 0; u.y *= .8; const q = W === D.dive ? .3 : .16; if (t > A.hit + q && I.q && W !== D.dive && u.en > 12 && (D.m.q === 'fly' || u.bst > 0)) { u.act = null; u.fly = true; u.vy = D.fly.up; u.noStun = Math.max(u.noStun, .3); this.emit('fly', { u: u.i }); break; } A.rec = t > A.hit + q; end(A.hit + q + .16); } break; }
      case 'combo': { const W = D.combo, n = A.step, L3 = W.dmg.length - 1, wd = W.wind[n], len = wd + W.act + (n === L3 ? W.end : W.rec); r.mul = .25; r.turn = 9; if (t < wd + .04 && d > 9) r.rush = Math.min(82, 26 + d * 2.4); if (hitAt(wd)) { this.emit('slash', { u: u.i, step: n }); this.melee(u, W, { dmg: W.dmg[n], st: W.st, push: n === L3 ? 38 : 4, py: 7 + n * 2, hs: n === L3 ? .12 : .05 }); } const ck = A.key || 'a'; if (I[ck] && !u.prev[ck] && t > .05) A.buf = true; A.rec = t > wd + W.act + (n === L3 ? .16 : 0); if (t >= len) { if ((A.buf || I[ck]) && n < L3) this.start(u, 'combo', { step: n + 1, key: ck }); else { u.act = null; u.cd[ck] = n === L3 ? .35 : .12; } } break; }
      case 'knife': { const W = D.knife; r.mul = .8; if (hitAt(.2)) for (let i = 0; i < W.n; i++) this.shoot(u, this.at(u, (i - 1) * 2.4, 10 + ya + (i % 2) * 1.4, 4), 'knife', W, { lead: .7 + .15 * i, spread: .01, r: .7 }); A.rec = t > .28; end(.38); break; }
      case 'vulcan': { const W = D.vulcan; r.mul = .8; this.use(u, W.drain * dt); A.n -= dt; while (A.n <= 0) { A.n += W.rate; A.c = (A.c || 0) + 1; this.shoot(u, D.m.r === 'headgun' ? this.at(u, A.c % 2 ? .82 : -.82, D.hy + .9, 1.6) : this.at(u, A.c % 2 ? 1.45 : -1.45, 12.6 + yt, 2.8), 'bullet', W, { spread: .03, lead: .8, r: .35 }); } A.rec = true; if (!I.sw || I.a || I.q || u.en <= 0) u.act = null; break; }
      case 'rush': { const W = D.rush; r.mul = 0; if (!A.on) { r.turn = 5; if (t > .22) r.rush = W.speed; if (t > .22 && d < 14) { A.on = t; } else if (t > 1.05) { A.on = t; A.n = 99; } } else { r.turn = 9; if (d > 10 && A.n < W.n) r.rush = 40; while (A.n < W.n && t >= A.on + A.n * .075) { const n = A.n++; this.emit('slash', { u: u.i, step: n % 4 }); this.melee(u, { range: 16 }, { dmg: W.dmg * (n === W.n - 1 ? 3 : 1), st: W.st, push: n === W.n - 1 ? 60 : 0, arc: 1.3, py: 6 + n % 4 * 2, hs: n === W.n - 1 ? .13 : .018 }); } const e = A.on + (A.n === 99 ? .45 : W.n * .075 + .35); A.rec = t > e - .1; end(e); } break; }
    }
    return r;
  }
  push() {
    const U = this.u; for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) { const a = U[i], b = U[j]; if (a.hp <= 0 || b.hp <= 0 || Math.abs(a.y - b.y) > 8) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, m = a.d.r + b.d.r; if (d < m) { const q = (m - d) / 2 / d; a.x -= dx * q; a.z -= dz * q; b.x += dx * q; b.z += dz * q; } }
    for (const u of U) { for (const [x, z, r, H] of this.cover) { if (u.y > H) continue; const ex = u.x - x, ez = u.z - z, h = Math.hypot(ex, ez) || .01, n = r + u.d.r; if (h < n) { u.x = x + ex / h * n; u.z = z + ez / h * n; } } const h = Math.hypot(u.x, u.z), n = this.R - u.d.r; if (h > n) { u.x *= n / h; u.z *= n / h; } }
  }
  fly(dt) {
    for (const s of this.shots) {
      s.age += dt; const a = this.u[s.own]; let f = this.u[s.to] || this.foe(a); if (f.hp <= 0 && s.home) { f = this.foes(a)[0] || f; s.to = f.i; }
      if (s.kind === 'egg') {   // 卵: 落ちて転がり、孵ると低く飛んで追いかける
        if (s.age < 1.0) { const k = Math.exp(-2.2 * dt); s.vx *= k; s.vz *= k; s.vy -= 40 * dt; if (s.y + s.vy * dt < 1.1) { s.y = 1.1; s.vy = Math.abs(s.vy) > 6 ? -s.vy * .35 : 0; } } else { const dx = f.x - s.x, dy = f.y + f.d.h * .5 - s.y, dz = f.z - s.z, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, s.home * dt); s.sp = Math.min(54, s.sp + 5 * dt); s.vx += (dx / L * s.sp - s.vx) * k; s.vy += (dy / L * s.sp - s.vy) * k; s.vz += (dz / L * s.sp - s.vz) * k; if (s.y < 2) s.vy = Math.max(s.vy, 2); } }
      else if (s.home && s.age > .35) { const T = [f.x - s.x, f.y + f.d.h * .5 - s.y, f.z - s.z], L = Math.hypot(...T) || 1, V = [s.vx, s.vy, s.vz], k = Math.min(1, s.home * dt * (s.age > 1.6 ? .4 : 1)); s.vx = V[0] + (T[0] / L * s.sp - V[0]) * k; s.vy = V[1] + (T[1] / L * s.sp - V[1]) * k; s.vz = V[2] + (T[2] / L * s.sp - V[2]) * k; s.sp = Math.min(130, s.sp + 40 * dt); }
      const ox = s.x, oz = s.z, oy = s.y; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.age > s.life || Math.hypot(s.x, s.z) > this.R + 30 || s.y < 0) { s.dead = 1; if (s.kind === 'hook') continue; if (s.y < 0) this.emit('dust', { p: { x: s.x, y: 0, z: s.z } }); continue; }
      const seg = (cx, cz) => { const ax = s.x - ox, az = s.z - oz, q = clamp(((cx - ox) * ax + (cz - oz) * az) / (ax * ax + az * az || 1), 0, 1); return [Math.hypot(ox + ax * q - cx, oz + az * q - cz), q]; };
      for (const [x, z, r, H] of this.cover) if (seg(x, z)[0] < r && s.y < H + 2) { s.dead = 1; this.emit('spark', { p: { x: ox, y: oy, z: oz }, kind: s.kind }); break; }
      if (s.dead || this.over) continue;
      for (const f of this.u) {
        if (f.team === a.team || f.hp <= 0 || s.y > f.y + f.d.h + 2 || s.y < f.y - 1.5) continue; const G = f.guard && !isShield(f.d.m.q) ? (f.d.m.q === 'ring' ? 3.6 : 2.6) : 0, [dd, q] = seg(f.x, f.z); if (dd >= f.d.r + s.r + G) continue;
        const p = { x: ox + (s.x - ox) * q, y: oy + (s.y - oy) * q, z: oz + (s.z - oz) * q }, inG = f.guard && this.front(f, ox, oz, f.d.guard.arc); if (!inG && dd > f.d.r + s.r) continue;
        if (s.kind === 'hook') { this.hooked(a, f, s); s.dead = 1; break; }
        if (this.hurt(a, f, s.dmg, s.st, { shot: true, beam: ['beam', 'gold', 'lbeam', 'lbeam2'].includes(s.kind), kind: s.kind, heavy: s.heavy, p, push: s.heavy ? 26 : 0 }) !== 'miss') { s.dead = 1; break; }
      }
    }
    this.shots = this.shots.filter(s => !s.dead);
  }
}
