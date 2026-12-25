// 部屋と通信。まず公開の中継所（MQTT）で相手を見つけ、できれば直結（WebRTC）に切り替える。直結できない回線でも中継のまま遊べる
//  試験用: ?mock=80 で同じパソコンの中だけ（片道80ms）、?rtc=0 で直結を使わない
const Q = new URLSearchParams(location.search), MOCK = Q.has('mock') ? +Q.get('mock') || 0 : -1, NORTC = Q.get('rtc') === '0';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], ROOT = 'tkg6/', ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
export const MAXP = 12;   // 1部屋の人数（部屋主もふくむ）
const AB = 'ABCDEFGHJKLMNPQRTUVWXY346789', rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => AB[v % AB.length]).join('');
export const okCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), okName = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 8);
const te = new TextEncoder(), td = new TextDecoder(), now = () => performance.now();
// ---- MQTT 3.1.1 の最小限（接続・購読・送信・生存確認だけ）
class Mqtt {
  constructor(url, topics, cb) { this.url = url; this.topics = topics; this.cb = cb; this.ok = false; this.dead = false; this.wait = 1500; this.open(); }
  open() {
    if (this.dead) return; let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return; } w.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); const t = setTimeout(() => { if (!this.ok) w.close(); }, 8000);
    w.onopen = () => this.raw(0x10, [...this.str('MQTT'), 4, 2, 0, 30, ...this.str('tk' + rid(12).toLowerCase())]); w.onerror = () => { }; w.onclose = () => { clearTimeout(t); clearInterval(this.pi); const was = this.ok; this.ok = false; if (was) this.cb.down?.(this); if (!this.dead) { setTimeout(() => this.open(), this.wait); this.wait = Math.min(15000, this.wait * 2); } };
    w.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b; this.parse(); };
  }
  str(s) { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  raw(h, body) { let n = body.length; const L = []; do { let d = n % 128; n = n / 128 | 0; if (n) d |= 128; L.push(d); } while (n); const o = new Uint8Array(1 + L.length + body.length); o[0] = h; o.set(L, 1); o.set(body, 1 + L.length); if (this.w?.readyState === 1) this.w.send(o); }
  parse() {
    for (; ;) {
      const b = this.buf; if (b.length < 2) return; let n = 0, m = 1, i = 1, d; do { if (i >= b.length) return; d = b[i++]; n += (d & 127) * m; m *= 128; } while (d & 128); if (b.length < i + n) return; const p = b.subarray(i, i + n), t = b[0] >> 4; this.buf = b.slice(i + n);
      if (t === 2) { if (p[1]) { this.w.close(); return; } this.ok = true; this.wait = 1500; this.raw(0x82, [0, 1, ...this.topics.flatMap(q => [...this.str(q), 0])]); this.pi = setInterval(() => this.raw(0xC0, []), 20000); } else if (t === 9) this.cb.up?.(this); else if (t === 3) { const l = p[0] << 8 | p[1]; this.cb.msg(td.decode(p.subarray(2, 2 + l)), td.decode(p.subarray(2 + l + (b[0] >> 1 & 3 ? 2 : 0))), this); }
    }
  }
  pub(topic, s) { if (this.ok) { const a = this.str(topic), b = te.encode(s), o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); this.raw(0x30, o); } }
  close() { this.dead = true; clearInterval(this.pi); try { this.raw(0xE0, []); this.w.close(); } catch { } }
}
// 試験用のにせ中継所
class Mock { constructor(topics, cb) { this.t = topics; this.ok = false; this.b = new BroadcastChannel('torikago-mock'); this.b.onmessage = e => setTimeout(() => { if (!this.dead && this.t.includes(e.data[0])) cb.msg(e.data[0], e.data[1], this); }, MOCK + Math.random() * MOCK * .25); setTimeout(() => { this.ok = true; cb.up?.(this); }, 30); } pub(t, s) { this.b.postMessage([t, s]); } close() { this.dead = true; this.b.close(); } }
// 裏のタブでも止まらない時計
export function clock(ms, f) { let w, u; try { u = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`])); w = new Worker(u); w.onmessage = f; } catch { const i = setInterval(f, ms); return () => clearInterval(i); } return () => { w.terminate(); URL.revokeObjectURL(u); }; }
export class Net {
  // h = { msg(相手, 中身), join(相手), leave(相手, 理由), state() }
  constructor(h) { this.h = h; this.id = rid(8); this.on = false; this.host = false; this.code = ''; this.peers = new Map(); this.link = []; this.seen = new Set(); this.k = 0; }
  open(code, host, me) {
    this.on = true; this.host = host; this.code = code || rid(5); this.me = me; this.ready = false; this.t0 = now(); this.joined = host; const b = ROOT + this.code + '/', cb = { msg: (t, s, l) => this.got(t.slice(b.length), s, l), up: () => { this.ready = true; if (!host) this.hello(); this.h.state(); }, down: () => this.h.state() }, T = host ? [b + 'h'] : [b + this.id, b + 'all']; this.b = b;
    this.link = MOCK >= 0 ? [new Mock(T, cb)] : BROKERS.map(u => new Mqtt(u, T, cb)); this.stop = clock(250, () => this.beat());
  }
  close(quiet) { if (!this.on) return; if (!quiet) { if (this.host) this.cast({ t: 'bye' }); else this.toHost({ t: 'bye' }); } this.on = false; this.stop?.(); const L = this.link, P = [...this.peers.values()]; this.link = []; this.peers.clear(); setTimeout(() => { for (const l of L) l.close(); for (const p of P) this.unrtc(p); }, 300); }
  peer(id) { let p = this.peers.get(id); if (!p) { p = { id, last: now(), rtt: 0, rt: [], best: 0, dc: null, tries: 0, tryT: 0 }; this.peers.set(id, p); } return p; }
  // ---- 送る。大事なものは全部の中継所へ（番号で重複を捨てる）、毎秒何度も送るものは一番速い1本だけ
  relay(to, o, one) { const s = JSON.stringify({ ...o, _f: this.id, _k: ++this.k }); if (one !== undefined && this.link[one]?.ok) return this.link[one].pub(this.b + to, s); for (const l of this.link) if (l.ok) l.pub(this.b + to, s); }
  send(id, o, fast) { const p = this.peers.get(id); if (!p) return; if (p.dc?.readyState === 'open') { try { p.dc.send(JSON.stringify(o)); return; } catch { } } this.relay(this.host ? id : 'h', o, fast ? p.best : undefined); }
  toHost(o, fast) { const h = this.hostP; if (h) this.send(h.id, o, fast); else this.relay('h', o); }
  get hostP() { return this.host ? null : [...this.peers.values()][0]; }
  far(id) { return this.peers.get(id)?.dc?.readyState !== 'open'; }
  cast(o) { let far = false; for (const p of this.peers.values()) if (!this.far(p.id)) this.send(p.id, o); else far = true; if (far) this.relay('all', o); }
  // 戦況: 直結の人には個別に、中継の人にはまとめて1回だけ
  stream(m, far, ids) { if (!far) { for (const i of ids) if (!this.far(i)) this.send(i, m); return; } for (const b of new Set(ids.filter(i => this.far(i)).map(i => this.peers.get(i)?.best || 0))) this.relay('all', m, b); }
  hello() { this.relay('h', { t: 'hi', ...this.me }); }
  // ---- 受ける
  got(to, s, l) { let m; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m._f !== 'string' || m._f === this.id || m._f.length > 12) return; const key = m._f + m._k; if (this.seen.has(key)) return; this.seen.add(key); if (this.seen.size > 600) for (const q of this.seen) { this.seen.delete(q); if (this.seen.size < 300) break; } this.take(m._f, m, l); }
  take(id, m, l) {
    if (!this.on) return; if (this.host && m.t === 'hi') { const nw = !this.peers.has(id); if (nw && this.peers.size >= MAXP - 1) return this.relay(id, { t: 'full' }); const p = this.peer(id); p.last = now(); if (nw) { p.name = okName(m.name) || '名無し'; p.paint = m.paint; this.h.join(p); } this.relay(id, { t: 'yo' }); if (nw) this.offer(p); return; }
    if (!this.host && m.t === 'yo') { if (!this.joined) { this.joined = true; this.peer(id); this.h.join(this.peer(id)); } return; } if (!this.host && m.t === 'full') { this.close(true); return this.h.leave(null, '部屋がいっぱい'); }
    const p = this.peers.get(id); if (!p) return; p.last = now(); if (m.t === 'bye') return this.gone(p, 'bye'); if (m.t === 'p1') { const o = { t: 'p2', s: m.s, b: m.b }; if (m.b === 'd') this.send(id, o); else this.relay(this.host ? id : 'h', o, this.link.indexOf(l)); return; }
    if (m.t === 'p2') { const r = now() - m.s; if (m.b === 'd') p.rtt = p.rtt ? p.rtt * .7 + r * .3 : r; else { p.rt[m.b] = p.rt[m.b] ? p.rt[m.b] * .7 + r * .3 : r; let b = p.best; p.rt.forEach((v, i) => { if (this.link[i]?.ok && (!(this.link[b]?.ok) || !p.rt[b] || v < p.rt[b] * .8)) b = i; }); if (b !== p.best) p.best = b; if (this.far(id)) p.rtt = p.rt[b]; } return; }
    if (m.t === 'sdp') return this.sdp(p, m.d); this.h.msg(p, m);
  }
  gone(p, why) { if (!this.peers.delete(p.id)) return; this.unrtc(p); if (this.host) this.h.leave(p, why); else { this.close(true); this.h.leave(p, why); } }
  beat() {
    if (!this.on) return; const t = now(); this.n = (this.n || 0) + 1; if (!this.joined) { if (this.n % 4 === 0) this.hello(); if (t - this.t0 > 15000) { const any = this.ready; this.close(true); this.h.leave(null, any ? 'その番号の部屋が見つからない' : '中継所につながらない'); } return; }
    if (this.host && !this.ready && t - this.t0 > 15000) { this.close(true); return this.h.leave(null, '中継所につながらない'); }
    for (const p of this.peers.values()) { if (t - p.last > (this.host ? 9000 : 11000)) { this.gone(p, 'lost'); continue; } if (this.n % 8 === 0) { if (!this.far(p.id)) this.send(p.id, { t: 'p1', s: t, b: 'd' }); else { const i = (this.n / 8) % this.link.length; const j = this.link[p.best]?.ok && this.n % 24 ? p.best : i; if (this.link[j]?.ok) this.relay(this.host ? p.id : 'h', { t: 'p1', s: t, b: j }, j); } } if (this.host && this.far(p.id) && p.tries < 3 && t - p.tryT > 9000) this.offer(p); } this.h.beat?.();
  }
  // ---- 直結
  unrtc(p) { const c = p.pc; p.pc = p.dc = null; try { c?.close(); } catch { } }
  pc(p) { this.unrtc(p); const c = p.pc = new RTCPeerConnection(ICE); c.onconnectionstatechange = () => { if (['failed', 'closed'].includes(c.connectionState) && p.pc === c) { this.unrtc(p); this.h.state(p); } }; return c; }
  chan(p, d) { d.onopen = () => { p.dc = d; p.rtt = 0; this.h.state(p); }; d.onclose = () => { if (p.dc === d) { p.dc = null; this.h.state(p); } }; d.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m) this.take(p.id, m); }; }
  full(c) { return new Promise(r => { const f = () => r({ type: c.localDescription.type, sdp: c.localDescription.sdp }); if (c.iceGatheringState === 'complete') return f(); const t = setTimeout(f, 2500); c.addEventListener('icegatheringstatechange', () => { if (c.iceGatheringState === 'complete') { clearTimeout(t); f(); } }); }); }
  async offer(p) { p.tries++; p.tryT = now(); if (NORTC || !window.RTCPeerConnection) return; try { const c = this.pc(p); this.chan(p, c.createDataChannel('g')); await c.setLocalDescription(await c.createOffer()); const d = await this.full(c); if (p.pc === c) this.relay(p.id, { t: 'sdp', d }); } catch { } }
  async sdp(p, d) { if (NORTC || !window.RTCPeerConnection || !d) return; try { if (d.type === 'offer' && !this.host) { const c = this.pc(p); c.ondatachannel = e => this.chan(p, e.channel); await c.setRemoteDescription(d); await c.setLocalDescription(await c.createAnswer()); const a = await this.full(c); if (p.pc === c) this.relay('h', { t: 'sdp', d: a }); } else if (d.type === 'answer' && this.host && p.pc?.signalingState === 'have-local-offer') await p.pc.setRemoteDescription(d); } catch { } }
}
