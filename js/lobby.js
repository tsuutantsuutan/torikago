// 部屋: 誰がどの席に座り、何に乗り、いつ出撃するか。戦闘中は同期（sync.js）と通信（net.js）をつなぐ
import { MECHS, MAPS, ZONES, RAIDS } from './data.js';
import { SRC, register, check } from './build.js';
import { okBuild, okPaint, stockPaints } from './garage.js';
import { Net, okCode, okName, MAXP } from './net.js';
import { Host, Guest, FAR } from './sync.js';
import { ic } from './icons.js';
const $ = q => document.querySelector(q), $$ = q => document.querySelectorAll(q), hash = s => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ s.charCodeAt(i); } return 'x' + (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const MAXN = 6;   // 片方の陣営の最大の機数
const EMPTY = () => Array(MAXN).fill(null), KIND = ['zone', 'duel', 'raid'], get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
export class Lobby {
  // h = { ses, cnt, draw(), start(o), begin(), menu(), msg(t, c, s), play(名), S(), mode() }
  constructor(h) { this.h = h; this.on = false; this.host = false; this.G = this.H = null; this.play = false; this.room = null; this.name = okName(get('torikago.name')); this.err = ''; this.busy = false; $('#net').onclick = () => { h.play('ui'); if (this.on) return; this.dialog(); }; const c = okCode(new URLSearchParams(location.search).get('room')); if (c) setTimeout(() => this.dialog(c), 300); }
  // ---- 自作機は設計図ごと送り、全員の手もとで同じ名前（設計図から決まる）で登録する
  nid(k) { const b = MECHS[k]?.build; if (!b || k[0] === 'x') return k; const q = okBuild(b), id = hash(JSON.stringify(q)); if (!MECHS[id]) this.reg(id, q); return id; }
  reg(id, b) { if (MECHS[id]) return true; const q = okBuild(b); if (!q || !check(q.p).ok || hash(JSON.stringify(q)) !== id) return false; register(id, q).code = '自作'; MECHS[id].paint = q.paint; return true; }
  ok(k) { return typeof k === 'string' && (SRC.includes(k) || k[0] === 'x' && !!MECHS[k]?.build); }
  bundle(k) { return MECHS[k]?.build && k[0] === 'x' ? { b: MECHS[k].build } : {}; }
  // ---- 入り口
  dialog(code = '') {
    const d = $('#nd'); d.hidden = false; d.innerHTML = `<section class="pn"><header><h2>${ic('net')}ネット対戦</h2><button id="nx">閉じる</button></header><label class="nm"><span>呼び名（本名は入れない）</span><input id="nn" maxlength="8" autocomplete="off" spellcheck="false" value="${this.name}" placeholder="8文字まで"></label><div class="nc"><div><h3>部屋を作る</h3><p>作った人が作戦・戦場・CPU の強さを決める。空いた席には CPU が座る。${MAXP}人まで入れる。</p><button id="nm" class="go">部屋を作る</button></div><div><h3>番号で入る</h3><p>友達から聞いた5文字の番号を入れる。</p><div class="row"><input id="nk" maxlength="5" autocomplete="off" spellcheck="false" value="${code}" placeholder="番号"><button id="nj" class="go">入る</button></div></div></div><p id="ne">${this.err || '知り合いどうしで遊ぶためのもの。直結でつながると、技術的には相手に通信先（IPアドレス）が伝わる。'}</p></section>`; d.querySelector('section').classList.toggle('bad', !!this.err); this.err = '';
    const nm = () => { this.name = okName($('#nn').value) || 'パイロット'; put('torikago.name', this.name); }; $('#nx').onclick = () => { d.hidden = true; if (this.net?.on && !this.on) this.net.close(true); this.busy = false; }; $('#nm').onclick = () => { if (this.busy) return; nm(); this.enter('', true); }; const join = () => { if (this.busy) return; const c = okCode($('#nk').value); if (c.length < 5) { $('#ne').textContent = '番号は5文字。'; return; } nm(); this.enter(c, false); }; $('#nj').onclick = join; $('#nk').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) join(); }; (this.name ? $('#nk') : $('#nn')).focus();
  }
  enter(code, host) {
    this.busy = true; $('#ne').textContent = host ? '部屋を作っている' : '部屋を探している'; const n = this.net = new Net({ msg: (p, m) => this.msg(p, m), join: p => this.join(p), leave: (p, w) => this.left(p, w), state: p => this.state(p), beat: () => this.beat() }); n.open(code, host, { name: this.name, paint: stockPaints() }); this.host = host; this.done = null; if (host) { const w = setInterval(() => { if (!n.on) return clearInterval(w); if (n.ready) { clearInterval(w); this.make(); } }, 100); }
  }
  into() { this.on = true; this.busy = false; $('#nd').hidden = true; document.body.classList.add('net'); this.solo = structuredClone(this.h.ses); }
  make() {
    this.into(); const s = this.h.ses, fix = t => [...t, ...SRC, ...SRC].slice(0, MAXN).map(k => this.nid(k)); s.team = s.team.map(fix); this.room = { v: 1, ph: 'lobby', mid: 0, who: [[this.net.id, ...EMPTY().slice(1)], EMPTY()], ppl: { [this.net.id]: { n: this.name, ok: true, p: stockPaints() } }, host: this.net.id }; this.pull(); this.h.play('boot'); this.h.draw(true);
  }
  leave(why = '', quiet) { if (!this.on && !this.net?.on) return; const was = this.on; this.net?.close(quiet); this.on = this.play = this.busy = false; this.H = this.G = null; this.room = null; document.body.classList.remove('net'); if (this.solo) Object.assign(this.h.ses, this.solo); this.solo = null; if (was) this.h.draw(true); if (why) { this.err = why; if (this.h.mode() === 'menu') this.dialog(); } }
  // ---- 席
  get id() { return this.net.id; }
  pos(id = this.id) { for (const s of [0, 1]) { const i = this.room.who[s].indexOf(id); if (i >= 0 && this.valid(s, i)) return [s, i]; } return null; }
  valid(s, i) { return i >= 0 && i < this.h.cnt() && !(s && this.h.ses.kind === 'raid'); }
  unit(s, i) { return s ? this.h.cnt() + i : i; }
  get seat() { return this.me ?? 0; }
  who(s, i) { return this.valid(s, i) ? this.room.who[s][i] : null; }
  tag(s, i) { const w = this.who(s, i); return w === this.id ? `<u>自分</u>` : w ? `<u>${this.room.ppl[w]?.n || ''}</u>` : `CPU <span class="sit" data-s="${s}" data-i="${i}">座る</span>`; }
  mine(s, i) { const w = this.who(s, i); return w === this.id || this.host && !w; }   // この席の機体を自分が選べるか
  place(id, want) { const r = this.room, free = (s, i) => this.valid(s, i) && !r.who[s][i], clr = () => { for (const t of r.who) t.forEach((w, i) => { if (w === id) t[i] = null; }); }; if (want) { if (free(...want)) { clr(); r.who[want[0]][want[1]] = id; } return; } if (this.pos(id)) return; clr(); for (const s of this.h.cnt() === 1 ? [1, 0] : [0, 1]) for (let i = 0; i < MAXN; i++) if (free(s, i)) { r.who[s][i] = id; return; } }
  sit(s, i) { if (this.host) { this.place(this.id, [s, i]); this.pull(); this.h.draw(true); } else this.net.toHost({ t: 'seat', s, i }); this.h.play('servo'); }
  // ---- 部屋主: 手もとの設定を部屋へ写して配る
  // 席が足りなければ、拠点戦とボス戦は人数の枠を自動で広げる
  fit() { const r = this.room, s = this.h.ses, k = s.kind === 'zone' ? 'zn' : s.kind === 'raid' ? 'rn' : ''; for (;;) { for (const id in r.ppl) this.place(id); if (!k || s[k] >= MAXN || r.ph !== 'lobby' || Object.keys(r.ppl).every(id => this.pos(id))) return; s[k]++; } }
  pull() { const r = this.room, s = this.h.ses; this.fit(); Object.assign(r, { kind: s.kind, n: s.n, zn: s.zn, rn: s.rn, map: s.map, boss: s.boss, lv: s.lv, team: s.team.map(t => t.map(k => this.nid(k))) }); r.b = {}; for (const k of r.team.flat()) if (MECHS[k]?.build) r.b[k] = MECHS[k].build; r.v++; this.push(); }
  push() { if (this.host && this.on) { for (const p of this.net.peers.values()) { const q = this.room.ppl[p.id]; if (q) { q.r = Math.round(p.rtt); q.f = this.net.far(p.id); } } this.net.cast({ t: 'room', r: this.room }); this.strip(); } }
  mech(k) { k = this.nid(k); const p = this.pos(); if (this.host || !p) return; this.h.ses.team[p[0]][p[1]] = k; this.net.toHost({ t: 'mech', k, ...this.bundle(k) }); }
  ready() { const q = this.room.ppl[this.id]; if (q) { q.ok = !q.ok; this.net.toHost({ t: 'ok', v: q.ok }); this.h.play(q.ok ? 'boot' : 'ui'); this.h.draw(); } }
  get goText() { if (this.host) { const L = Object.entries(this.room.ppl).filter(([i]) => i !== this.id), n = L.filter(q => q[1].ok).length; return ['出撃', L.length ? `準備 ${n} / ${L.length} 人` : '友達を待つか、このまま出撃']; } return this.room.ph !== 'lobby' ? ['戦闘中', '終わるまで待つ'] : this.room.ppl[this.id]?.ok ? ['準備完了', '部屋主の出撃を待っている'] : ['準備完了にする', '機体を選んだら押す']; }
  // ---- つながり
  join(p) { if (!this.host) return this.into(); this.room.ppl[p.id] = { n: p.name, ok: false, p: Object.fromEntries(SRC.map(k => [k, okPaint(p.paint?.[k])]).filter(q => q[1])) }; this.place(p.id); this.pull(); this.h.play('boot'); this.h.draw(); if (this.h.mode() === 'fight') this.h.msg(`${p.name} が部屋に来た`, '#6fcfff', 1.4); }
  left(p, why) {
    if (this.host && p) { const r = this.room, q = r.ppl[p.id]; this.toCpu(p.id); this.wait?.delete(p.id); delete r.ppl[p.id]; for (const t of r.who) t.forEach((w, i) => { if (w === p.id) t[i] = null; }); this.pull(); this.h.play('ui'); this.h.draw(); if (this.play && q) this.h.msg(`${q.n} が抜けた`, '#ffb14a', 1.6); return; }
    const w = why === 'bye' ? '部屋主が部屋を閉じた' : why === 'lost' ? '部屋主との接続が切れた' : why; const S = this.h.S(); if (this.play && this.G && S && !S.over) { S.guest = false; this.leave('', true); this.h.msg('部屋主が抜けた　CPU と続行', '#ffb14a', 2.6); return; } const hold = ['hold', 'sortie'].includes(this.h.mode()); this.leave(hold ? '' : w, true); if (hold) { this.h.menu(); this.err = w; this.dialog(); }
  }
  toCpu(id) { const i = this.seats?.get(id); if (i === undefined) return; this.H?.drop(i); this.seats.delete(id); const S = this.h.S(); if (S?.names) S.names[i] = null; }
  state(p) { if (!this.on) return; if (this.host) { if (p && this.H) { const q = this.H.q.get(this.seats.get(p.id)); if (q) q.far = this.net.far(p.id); this.H.rekey(this.net.far(p.id)); } this.push(); } else { this.strip(); if (this.G) this.G.need = true; } }
  beat() { this.bn = (this.bn || 0) + 1; if (this.on && this.host && this.bn % (this.play ? 16 : 8) === 0) this.push(); if (this.host && this.wait) this.gate(); if (this.G?.need && this.bn % 2 === 0) { this.G.need = false; this.net.toHost({ t: 'key' }); } if (!this.host && this.on && this.bn % 8 === 0) this.strip(); this.h.back?.(); }
  // ---- 届いたもの
  msg(p, m) {
    if (this.host) {
      const r = this.room, q = r?.ppl[p.id]; if (!q) return; switch (m.t) {
        case 'i': { const i = this.seats?.get(p.id); if (i !== undefined) this.H?.recv(i, m); return; } case 'key': return this.H?.rekey(this.net.far(p.id));
        case 'seat': if (r.ph === 'lobby' && [0, 1].includes(m.s) && Number.isInteger(m.i) && m.i >= 0 && m.i < MAXN) { this.place(p.id, [m.s, m.i]); this.pull(); this.h.draw(); } return;
        case 'mech': { const s = this.pos(p.id); if (s && (m.b ? this.reg(m.k, m.b) : true) && this.ok(m.k)) { this.h.ses.team[s[0]][s[1]] = m.k; this.pull(); this.h.draw(); } return; }
        case 'ok': q.ok = !!m.v; this.push(); return this.h.draw(); case 'rdy': if (m.m === r.mid && m.s === this.stage) this.wait?.delete(p.id); return this.gate(); case 'quit': if (m.m === r.mid) { this.wait?.delete(p.id); if (this.play && this.seats?.has(p.id)) { this.toCpu(p.id); this.h.msg(`${q.n} が戦闘から抜けた`, '#ffb14a', 1.6); } } return;
        case 'pick': { const i = this.seats?.get(p.id), S = this.h.S(); if (i === undefined || !this.H) return; if (m.k && (m.b ? this.reg(m.k, m.b) : true) && this.ok(m.k)) { if (m.b) this.net.cast({ t: 'reg', k: m.k, b: m.b }); if (S.u[i].hp <= 0) S.u[i].next = m.k; } if (Number.isInteger(m.w) && m.w >= -1 && m.w < 3 && S.zone) S.u[i].from = m.w; return; }
      } return;
    }
    switch (m.t) {
      case 's': if (this.G) { this.G.recv(m); } return; case 'reg': this.reg(m.k, m.b); return; case 'go': if (m.m === this.mid) this.go(); return; case 'cine': if (m.m === this.mid) this.cine(); return; case 'skip': if (m.m === this.mid) { this.cut = true; this.h.skip(); this.arm0(); } return;
      case 'room': {
        const r = m.r, num = (v, a, d) => Number.isInteger(v) && v >= a && v <= MAXN ? v : d; if (!r || !KIND.includes(r.kind) || !Array.isArray(r.team) || !(r.v > (this.room?.v || 0) || r.ph !== this.room?.ph || r.mid !== this.room?.mid)) { if (r && this.room) { this.room.ppl = r.ppl; this.strip(); if (this.h.mode() === 'menu') this.h.draw(); } return; } for (const k in r.b || {}) this.reg(k, r.b[k]); for (const id in r.ppl) { r.ppl[id].n = okName(r.ppl[id].n); r.ppl[id].p = Object.fromEntries(SRC.map(k => [k, okPaint(r.ppl[id].p?.[k])]).filter(q => q[1])); }
        const s = this.h.ses, was = this.room, first = !was; this.room = r; Object.assign(s, { kind: r.kind, n: num(r.n, 1, 1), zn: num(r.zn, 4, 4), rn: num(r.rn, 3, 3), map: MAPS[r.map] ? r.map : s.map, lv: [0, 1, 2].includes(r.lv) ? r.lv : 1, team: r.team.map(t => t.map(k => this.ok(k) ? k : 'suzume')) }); if (RAIDS[r.boss]) s.boss = r.boss; if (first) { this.h.play('boot'); const p0 = this.pos(); if (p0 && this.solo) this.mech(this.solo.team[0][this.solo.sel[0]]); }
        if (r.ph === 'load' && r.mid !== this.mid && this.pos() && r.in?.includes(this.id)) return this.run(r); if (r.ph === 'cine' && r.mid === this.mid) this.cine(); if (r.ph === 'play' && r.mid === this.mid) this.go(); if (r.ph === 'lobby' && this.play && !this.h.S()?.over) { this.h.menu(); this.h.msg('部屋主が戦いを切り上げた', '#ffb14a', 2); } if (r.ph === 'lobby' && this.mid && !this.play && this.h.mode() !== 'menu' && this.h.mode() !== 'end') this.h.menu(); this.h.draw(true); return;
      }
    }
  }
  // ---- 出撃
  launch(o = {}) { if (!this.host || !this.pos()) return this.h.msg('席に座ってから出撃する', '#ffb14a', 1.6); const r = this.room; r.ph = 'load'; r.mid = Math.random() * 1e9 | 0; r.seed = Math.random() * 1e9 | 0; r.cine = o.cine ?? this.h.cine0(); for (const i in r.ppl) if (i !== this.id) r.ppl[i].ok = false; r.in = Object.keys(r.ppl).filter(i => this.pos(i)); this.pull(); this.run(r); }
  run(r) {
    this.mid = r.mid; this.play = true; this.started = this.armed = this.shown = this.cut = false; this.stage = r.cine ? 0 : 1; this.seats = new Map(); for (const s of [0, 1]) for (let i = 0; i < this.h.cnt(); i++) { const w = this.who(s, i); if (w) this.seats.set(w, this.unit(s, i)); } this.me = this.seats.get(this.id); this.H = this.G = null; if (this.host) { this.queue(); } $('#nd').hidden = true; $('#end').hidden = true; this.h.start({ net: true, seed: r.seed });
  }
  queue() { this.wait = new Set([...this.seats.keys()].filter(i => i !== this.id)); this.t0 = performance.now(); }
  // 戦場ができた直後
  rig(S) { S.names = S.u.map(() => null); const pt = S.paints = S.u.map(() => null); for (const [id, i] of this.seats) { const q = this.room.ppl[id]; S.names[i] = id === this.id ? null : q?.n; pt[i] = id === this.id ? undefined : q?.p; } if (this.host) { this.H = new Host(S); for (const [id, i] of this.seats) if (id !== this.id) this.H.seat(i, this.net.far(id)); } else this.G = new Guest(S, this.me); }
  // 段階0=全員の読み込み待ち → 出撃シーンを全員同時に流す → 段階1=見終わるのを待つ → 戦闘開始
  arrived() { this.armed = true; if (this.host) this.gate(); else { this.net.toHost({ t: 'rdy', m: this.mid, s: this.stage }); this.arm0(); if (this.started && this.armed) this.h.begin(); } }
  gate() {
    if (!this.wait || !this.armed || this.wait.size && performance.now() - this.t0 < (this.stage ? 45000 : 90000)) return; const r = this.room;
    if (!this.stage) { r.ph = 'cine'; r.v++; this.queue(); this.net.cast({ t: 'cine', m: this.mid }); this.push(); this.stage = 1; this.armed = false; return this.h.cine(); }
    this.wait = null; r.ph = 'play'; r.v++; this.net.cast({ t: 'go', m: this.mid }); this.push(); this.started = true; this.h.begin();
  }
  cine() { if (this.host || !this.play || this.shown) return; this.shown = true; this.arm0(); }
  // 参加者: 読み込みが済んでいて合図もあれば流す。とばされた後なら、そのまま見終わったことにする
  arm0() { if (this.host || !this.armed || this.stage || !(this.shown || this.cut)) return; this.stage = 1; if (this.cut) this.net.toHost({ t: 'rdy', m: this.mid, s: 1 }); else { this.armed = false; this.h.cine(); } }
  cutAll() { this.net.cast({ t: 'skip', m: this.mid }); }
  go() { if (this.started) return; this.started = true; if (this.armed) this.h.begin(); }
  get waiting() { return this.host ? [...(this.wait || [])].map(i => this.room.ppl[i]?.n).filter(Boolean).join('、') || '味方' : '全員の準備'; }
  // 戦闘中: 参加者の1コマ / 部屋主の1コマのあと
  step(I) { const G = this.G; G.step(I); const h = this.net.hostP; if (h && G.seq % (this.net.far(h.id) ? FAR : 2) === 0) this.net.toHost(G.take(), true); }
  sent() { const H = this.H; if (!H) return; const L = [...this.seats.keys()].filter(i => i !== this.id), near = L.filter(i => !this.net.far(i)), far = L.filter(i => this.net.far(i)), [a, b] = H.after(near.length > 0, far.length > 0); if (a) this.net.stream(a, false, near); if (b) this.net.stream(b, true, far); }
  pick(k, w) { if (this.host) { if (k && MECHS[k].build) this.net.cast({ t: 'reg', k, b: MECHS[k].build }); } else this.net.toHost({ t: 'pick', ...(k ? { k, ...this.bundle(k) } : {}), ...(w !== undefined ? { w } : {}) }); }
  paint(i) { const p = this.play && this.h.S()?.paints?.[i]; return p === undefined || p === false ? undefined : p; }   // undefined=自分の塗装のまま
  quit() { if (!this.play) return; this.play = false; this.wait = null; if (this.host && this.on) { this.H = null; this.room.ph = 'lobby'; this.pull(); } else if (this.on) { this.G = null; this.net.toHost({ t: 'quit', m: this.mid }); } }
  // ---- 画面上の帯: 部屋の番号と、いる人
  strip() {
    const e = $('#room'); e.hidden = !this.on; $('#brief').hidden = this.on; $('#net').hidden = $('#tutb').hidden = this.on; if (!this.on || !this.room) return; const L = Object.entries(this.room.ppl), sig = JSON.stringify([this.net.code, L.map(([i, q]) => [i, q.n, q.ok, Math.round((q.r || 0) / 20), q.f, !!this.pos(i)])]); if (sig === this.sig && e.firstChild) return; this.sig = sig;
    e.classList.toggle('many', L.length > 4); e.innerHTML = `<div class="cd"><small>部屋の番号　${L.length} / ${MAXP} 人</small><b>${this.net.code}</b></div><button id="rl">招待リンクをコピー</button><ul>${L.map(([i, q]) => `<li title="${q.n}${!this.pos(i) ? '（席なし）' : i === this.room.host ? '（部屋主）' : q.ok ? '（準備完了）' : '（準備中）'}" class="${q.ok || i === this.room.host ? 'ok' : ''}">${ic(i === this.room.host ? 'base' : 'ally')}<div><b>${q.n}${i === this.id ? '（自分）' : ''}</b><small>${!this.pos(i) ? '席なし・次を待つ' : i === this.room.host ? '部屋主' : `${q.ok ? '準備完了' : '準備中'}　${q.r ? `${q.f ? '中継' : '直結'} ${q.r}ms` : '接続中'}`}</small></div></li>`).join('')}</ul><button id="rx">部屋を出る</button>`; $('#rx').onclick = () => { this.h.play('ui'); this.leave(); }; $('#rl').onclick = async () => { const u = new URL(location.href); u.search = ''; u.searchParams.set('room', this.net.code); try { await navigator.clipboard.writeText(u.href); $('#rl').textContent = 'コピーした'; } catch { $('#rl').textContent = '番号を伝えて'; } setTimeout(() => { if ($('#rl')) $('#rl').textContent = '招待リンクをコピー'; }, 1600); };
  }
}
addEventListener('pagehide', () => window.__lobby?.net?.on && window.__lobby.net.close());
