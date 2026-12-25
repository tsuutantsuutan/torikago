// ネット対戦の同期（描画も通信もしない。Node で試せる）
//  ・部屋主(Host)だけが本物の計算をする。参加者(Guest)は自分の操作だけを送る
//  ・参加者も手もとで同じ計算を先回りで進め、部屋主から本物が届くたびに、そこまで戻してから自分の操作をなぞり直す（自分の機体は遅れなしで動く）
import { MECHS } from './data.js';
export const DT = 1 / 60, NEAR = 3, FAR = 8;   // 何コマごとに送るか（直結 / 中継）
const NO = { mx: 0, mz: 0 }, rd = v => Number.isInteger(v) ? v : Math.abs(v) < 10 ? Math.round(v * 1000) / 1000 : Math.round(v * 100) / 100;
// ---- 操作を短い数の並びに
const BIT = ['a', 'b', 'q', 'e', 'dash', 'dn'];
export const packI = I => [Math.round((I.mx || 0) * 100), Math.round((I.mz || 0) * 100), BIT.reduce((s, k, i) => s | (I[k] ? 1 << i : 0), 0), I.sw === true ? 9 : +I.sw || 0, +I.tg || 0, +I.nav || 0];
export const openI = A => { const n = i => Number.isFinite(A?.[i]) ? A[i] : 0, c = v => Math.max(-1, Math.min(1, v / 100)), o = { mx: c(n(0)), mz: c(n(1)), sw: n(3) === 9 ? true : [1, 2, 3].includes(n(3)) ? n(3) : false, tg: n(4) ? 1 : 0, nav: n(5) ? 1 : 0 }; BIT.forEach((k, i) => { o[k] = !!(n(2) >> i & 1); }); return o; };
const both = (a, b) => { const o = { ...b }; for (const k of [...BIT, 'sw', 'tg', 'nav']) o[k] = b[k] || a[k]; return o; };
// ---- 戦場の状態を、送れる形へ
const DOWN = new Set(['stun', 'inv', 'noStun', 'dashCd', 'db', 'bb', 'dash', 'enWait', 'wait', 'safe', 'hs', 'pull', 'bst']), SKIP = new Set(['i', 'team', 'd', 'way', 'next', 'from', 'hold', 'part', 'grp', 'calm', 'act', 'cd']), PSKIP = new Set([...SKIP, 'x', 'y', 'z', 'yaw', 'vx', 'vz', 'k', 'prev']);
function deep(v, ref) {   // 入れ子をそのまま写す。脚や予告への参照は番号にする
  if (typeof v === 'number') return Number.isFinite(v) ? rd(v) : 0; if (v === null || typeof v !== 'object') return v; if (ref) { const r = ref(v); if (r) return r; }
  if (v instanceof Set) return { $s: [...v] }; if (Array.isArray(v)) return v.map(q => deep(q, ref) ?? null); const o = {}; for (const k in v) if (v[k] !== undefined && typeof v[k] !== 'function') o[k] = deep(v[k], ref); return o;
}
const open = (v, ref) => { if (v === null || typeof v !== 'object') return v; if (v.$s) return new Set(v.$s); if (v.$r) return ref(v.$r); if (Array.isArray(v)) return v.map(q => open(q, ref)); const o = {}; for (const k in v) o[k] = open(v[k], ref); return o; };
const r3 = v => Math.round(v * 1000) / 1000, timed = (o, T, ref) => { const { t, ...r } = o; return { T: r3(T - t), ...deep(r, ref) }; }, untime = (o, T, ref) => { const { T: q, ...r } = o; return { ...open(r, ref), t: T - q < .006 ? 0 : T - q }; };   // 0 ちょうどは「技が始まる最初の1コマ」の印
export function pack(S) {
  const T = S.t, o = { o: S.odd ? 1 : 0, r: S.rnd.s, sid: S.sid, ov: S.over ? deep(S.over) : null, u: [] };
  for (const u of S.u) {
    const q = {}, sk = u.part ? PSKIP : SKIP; for (const k in u) { if (sk.has(k)) continue; const v = u[k]; if (v === undefined) continue; q[k] = DOWN.has(k) ? v > 0 ? r3(v + T) : 0 : deep(v); }
    if (u.part) { q.D = [u.d.hp, u.d.name, rd(u.d.h)]; o.u.push(q); continue; } q.C = {}; for (const k in u.cd) if (u.cd[k] > 0) q.C[k] = r3(u.cd[k] + T); if (u.calm !== undefined) q.cm = u.calm > 2 ? -9 : r3(T - u.calm);
    if (u.act) { const { W, ...a } = u.act; q.A = timed(a, T); if (W) q.A.W = W === u.d.stoop ? 's' : 'd'; } o.u.push(q);
  }
  if (S.zone) { o.w = S.power.map(rd); o.p = S.pts.map(p => ({ o: p.own, c: rd(p.c), n: [...p.in], h: p.hot ? 1 : 0 })); if (S.by !== undefined) o.by = S.by; }
  if (S.raid) { const B = S.B, ref = v => { const f = B.feet.indexOf(v); if (f >= 0) return { $r: 'f' + f }; const t = S.tele.indexOf(v); return t >= 0 ? { $r: 't' + S.tele[t].id } : null; }, { act, feet, ...b } = B;
    o.B = deep(b, ref); o.F = feet.map(f => deep(f)); if (act) o.BA = timed(act, T, ref); o.te = Object.fromEntries(S.tele.map(t => [t.id, timed(t, T)])); o.mi = Object.fromEntries(S.mis.map(m => [m.id, timed(m, T)])); o.wa = S.waves.map(w => deep(w)); o.lv = S.lives; o.tid = S.tid; o.cv = S.cov0.map((c, i) => S.cover.includes(c) ? i : -1).filter(i => i >= 0); const X = S.extra?.(); if (X) o.X = deep(X, ref); }
  return o;
}
// ---- 前に送ったものとの差だけにする。patch は { '~': 消えた名前 or 0, 名前: 値 }
const same = Symbol(); export function diff(a, b) {
  if (typeof b === 'number' && typeof a === 'number') return a === b || !Number.isInteger(b) && Math.abs(a - b) < .004 ? same : b; if (b === null || typeof b !== 'object') return a === b ? same : b;
  if (a === null || typeof a !== 'object' || Array.isArray(a) !== Array.isArray(b) || Array.isArray(b) && a.length !== b.length) return b;
  const o = { '~': 0 }; let n = 0; for (const k in b) { const d = k in a ? diff(a[k], b[k]) : b[k]; if (d !== same) { o[k] = d; n++; } } const gone = Object.keys(a).filter(k => !(k in b)); if (gone.length) { o['~'] = gone; n++; } return n ? o : same;
}
export function patch(a, d) { if (d === null || typeof d !== 'object' || !('~' in d)) return d; const o = Array.isArray(a) ? [...a] : { ...a }; for (const k in d) if (k !== '~') o[k] = patch(o[k], d[k]); if (d['~']) for (const k of d['~']) delete o[k]; return o; }
// ---- 届いた状態を戦場へ戻す
const fill = (dst, src, keep) => { for (const k in dst) if (!(k in src) && !keep?.includes(k)) delete dst[k]; return Object.assign(dst, src); };
export function restore(S, o, T, me) {
  S.t = T; S.odd = !!o.o; S.rnd.s = o.r; S.sid = o.sid;
  o.u.forEach((q, i) => {
    const u = S.u[i], { D, C, cm, A, k, ...r } = q; if (k && k !== u.k && MECHS[k]) { const m = S.mk(i, k, u.team, 0, 0, 0); u.k = k; u.d = m.d; } const was = u.hp;
    for (const n in r) u[n] = DOWN.has(n) ? r[n] ? Math.max(0, r[n] - T) : 0 : open(r[n]); for (const n of ['pn', 'dx', 'dz', 'out']) if (!(n in r)) delete u[n];
    if (u.part) { u.d.hp = D[0]; u.d.name = D[1]; u.d.h = D[2]; return; } u.cd = {}; for (const n in C) u.cd[n] = Math.max(0, C[n] - T); if (cm !== undefined) u.calm = cm === -9 ? 9 : T - cm;
    if (A) { const { W, ...a } = A; u.act = untime(a, T); if (W) u.act.W = W === 's' ? u.d.stoop : u.d.dive; } else u.act = null; if (i === me && was > 0 && u.hp <= 0) { u.next = u.k; u.from = -1; }
  });
  if (o.w) { S.power = [...o.w]; o.p.forEach((q, i) => Object.assign(S.pts[i], { own: q.o, c: q.c, in: [...q.n], hot: !!q.h })); S.by = o.by; for (const u of S.u) if (u.hd !== undefined) S.head(u, 0); }
  if (o.B) { const B = S.B, old = new Map(S.tele.map(t => [t.id, t])), om = new Map(S.mis.map(m => [m.id, m])); S.tele = Object.entries(o.te).map(([id, t]) => { const n = untime(t, T); return old.has(+id) ? fill(old.get(+id), n) : n; }); S.mis = Object.entries(o.mi).map(([id, m]) => { const n = untime(m, T); return om.has(+id) ? fill(om.get(+id), n) : n; }); { const ow = S.waves; S.waves = o.wa.map(w => { const n = open(w), q = ow.find(v => v.x === n.x && v.z === n.z && v.max === n.max); return q ? fill(q, n) : n; }); }
    const ref = r => r[0] === 'f' ? B.feet[+r.slice(1)] : S.tele.find(t => t.id === +r.slice(1)) || null; o.F.forEach((f, i) => fill(B.feet[i] ||= {}, open(f))); fill(B, open(o.B, ref), ['feet', 'act']); B.act = o.BA ? untime(o.BA, T, ref) : null; S.lives = o.lv; S.tid = o.tid; S.cover = o.cv.map(i => S.cov0[i]); if (o.X) S.extra(open(o.X, ref)); S.place(0); }
}
const evOut = e => { const { W, ...r } = e; return deep(r); };
// 弾は「生まれたとき」と「消えたとき」だけ送る。誘導弾だけは時々位置を送り直す
class Stream {
  constructor(every) { this.every = every; this.base = null; this.n = 0; this.ev = []; this.sh = new Map(); this.key = true; }
  make(S, f, ack) {
    const cur = pack(S), m = { t: 's', z: this.every, n: ++this.n, f, T: Math.round(S.t * 1e4) / 1e4, a: ack }; if (this.key || !this.base) { m.k = 1; m.s = cur; this.base = cur; this.sh.clear(); this.key = false; } else { const d = diff(this.base, cur); if (d !== same) { m.s = d; this.base = patch(this.base, d); } }
    const live = new Set(), add = [], mv = []; for (const s of S.shots) { live.add(s.id); if (!this.sh.has(s.id)) { this.sh.set(s.id, s.to); add.push(deep(s)); } else if (s.home && ((this.n + s.id) % 3 === 0 || this.sh.get(s.id) !== s.to)) { this.sh.set(s.id, s.to); mv.push([s.id, rd(s.x), rd(s.y), rd(s.z), rd(s.vx), rd(s.vy), rd(s.vz), rd(s.sp), s.to]); } } const gone = [...this.sh.keys()].filter(id => !live.has(id)); for (const id of gone) this.sh.delete(id);
    if (add.length) m.h = add; if (mv.length) m.m = mv; if (gone.length) m.x = gone; if (this.ev.length) { m.e = this.ev; this.ev = []; } return m;
  }
}
export class Host {
  constructor(S) { this.S = S; this.f = 0; this.q = new Map(); this.near = new Stream(NEAR); this.far = new Stream(FAR); }
  seat(i, far) { this.q.set(i, { l: [], ack: 0, last: NO, got: 0, far: !!far }); } drop(i) { this.q.delete(i); }
  recv(i, m) { const q = this.q.get(i); if (!q || !Array.isArray(m.i)) return; m.i.slice(0, 40).forEach((a, k) => { const n = m.n + k; if (n > q.got) { q.got = n; q.l.push([n, openI(a)]); } }); }
  input(i) {   // 届いた操作を1コマに1つ使う。たまりすぎたら、押したことは残したまま追いつく
    const q = this.q.get(i); if (!q) return null; if (!q.l.length) { q.dry = (q.dry || 0) + 1; return q.dry > 40 ? { mx: 0, mz: 0 } : q.last; } q.dry = 0; let [n, I] = q.l.shift(); if (q.l.length > (q.far ? 20 : 7)) { const [m, J] = q.l.shift(); n = m; I = both(I, J); } q.ack = n; q.last = I; return I;
  }
  // 1コマ進めたあとに呼ぶ。送るものがあれば [near, far] で返す
  after(near, far) {
    this.f++; const L = this.S.ev.map(evOut), out = [null, null]; if (near) this.near.ev.push(...L); if (far) this.far.ev.push(...L); const ack = () => Object.fromEntries([...this.q].map(([i, q]) => [i, q.ack]));
    if (near && this.f % NEAR === 0) out[0] = this.near.make(this.S, this.f, ack()); if (far && this.f % FAR === 0) out[1] = this.far.make(this.S, this.f, ack()); return out;
  }
  rekey(far) { (far ? this.far : this.near).key = true; }
}
// 自分の動きの音や光は手もとの計算ですぐ出し、残りは部屋主の知らせで出す
const MINE = new Set(['act', 'slash', 'pile', 'dash', 'swap', 'fly', 'land', 'touch', 'stomp', 'shot', 'nav', 'morph', 'snip', 'whip', 'lash', 'bite', 'gyro', 'dizzy', 'bump', 'hop', 'pound', 'gust', 'peck', 'snatch', 'toss', 'blast', 'burst', 'calm', 'flap']), FREE = new Set(['spark', 'dust']);
export class Guest {
  constructor(S, me) { S.guest = true; this.S = S; this.me = me; this.seq = 0; this.pend = []; this.out = []; this.base = null; this.n = 0; this.shots = new Map(); this.evq = []; this.fresh = false; this.over = null; this.off = new Map(); this.hits = []; this.lead = 0; this.err = 0; this.need = false; }
  recv(m) {
    if (!m.k && m.z !== this.z) { this.need = !this.base; return false; } this.z = m.z; if (m.k) { this.base = m.s; this.shots.clear(); this.need = false; } else { if (!this.base || m.n !== this.n + 1) { this.need = true; if (m.e) this.evq.push(...m.e); return false; } if (m.s) this.base = patch(this.base, m.s); } this.n = m.n;
    for (const s of m.h || []) this.shots.set(s.id, { s, T: m.T }); for (const [id, x, y, z, vx, vy, vz, sp, to] of m.m || []) { const q = this.shots.get(id); if (q) { const age = q.s.age + m.T - q.T; q.T = m.T; Object.assign(q.s, { x, y, z, vx, vy, vz, sp, to, age }); } } for (const id of m.x || []) this.shots.delete(id);
    if (m.e) this.evq.push(...m.e); this.T = m.T; this.ack = m.a?.[this.me] ?? this.ack ?? 0; this.fresh = true; this.age = 0; return true;
  }
  inputs(I) { return this.S.u.map(u => u.part ? null : u.i === this.me ? I : u.prev.mx === undefined ? NO : u.prev); }
  // 1コマ: 届いていれば戻してなぞり直し、そのあと今の操作で1コマ進める
  step(I) {
    const S = this.S; if (this.fresh) this.sync(); this.seq++; this.pend.push([this.seq, I]); if (this.pend.length > 90) this.pend.shift(); this.out.push(packI(I)); S.ev.length = 0; S.step(DT, this.inputs(I)); S.over = this.over; this.age = (this.age || 0) + DT;
    const now = this.seq, mine = S.ev.filter(e => FREE.has(e.t) || e.u === this.me && MINE.has(e.t) || e.t === 'hit' && e.by === this.me && (this.hits.push([e.u, now]), true)); this.hits = this.hits.filter(h => now - h[1] < 100);
    const theirs = this.evq.filter(e => { if (FREE.has(e.t) || e.u === this.me && MINE.has(e.t)) return false; if (e.t === 'hit' && e.by === this.me) { const j = this.hits.findIndex(h => h[0] === e.u); if (j >= 0) { this.hits.splice(j, 1); return false; } } return true; }); this.evq.length = 0; S.ev = [...theirs, ...mine];
  }
  // 位置のずれは見た目だけ少しずつ寄せる
  *moving() { const S = this.S; for (const u of S.u) if (!u.part) yield [u, u.hp > 0 ? ['x', 'y', 'z'] : [], u.i]; if (S.raid) { yield [S.B, ['x', 'z', 'yaw'], 'B']; for (let i = 0; i < S.B.feet.length; i++) yield [S.B.feet[i], ['x', 'y', 'z'], 'f' + i]; } }
  sync() {
    const S = this.S; this.fresh = false; const was = new Map(); for (const [o, K, id] of this.moving()) was.set(id, K.map(k => o[k])); const w0 = S.u[this.me], x0 = w0.x, z0 = w0.z, dead = w0.hp <= 0;
    restore(S, this.base, this.T, this.me); S.shots = [...this.shots.values()].map(({ s, T }) => { const e = this.T - T; return { ...s, x: s.x + s.vx * e, y: s.y + s.vy * e, z: s.z + s.vz * e, age: s.age + e }; }); this.over = this.base.ov; S.over = this.over;
    this.pend = this.pend.filter(p => p[0] > this.ack); this.lead = this.pend.length; for (const [, I] of this.pend.slice(-60)) { S.step(DT, this.inputs(I)); S.over = this.over; } S.ev.length = 0; if (!dead) this.err = Math.hypot(w0.x - x0, w0.z - z0);
    for (const [o, K, id] of this.moving()) { const a = was.get(id), f = this.off.get(id) || {}; let far = 0; for (const [i, k] of K.entries()) { if (a[i] === undefined) continue; let d = a[i] - o[k] + (f[k] || 0); if (k === 'yaw') d = Math.atan2(Math.sin(d), Math.cos(d)); f[k] = d; if (k !== 'yaw') far += Math.abs(d); } if (far > 26) this.off.delete(id); else this.off.set(id, f); }
  }
  // 描く直前に足し、描いたら引く
  lean(on, dt = 0) { const e = Math.exp(-dt * 11); for (const [o, K, id] of this.moving()) { const f = this.off.get(id); if (f) for (const k of K) if (f[k]) { if (on) { f[k] *= e; o[k] += f[k]; } else o[k] -= f[k]; } } }
  take() { const n = this.seq - this.out.length + 1, i = this.out; this.out = []; return { t: 'i', n, i }; }
}
