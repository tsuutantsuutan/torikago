// 訓練（チュートリアル）: 今選んでいる機体で、動き方から実戦までを順に試す。技の説明は機体の部品から自動で決まる
import { MOVES } from './build.js';
import { AI } from './ai.js';
import { cfg, keyName } from './settings.js';
import { ic } from './icons.js';
const $ = q => document.querySelector(q), NO = { mx: 0, mz: 0 }, caps = a => cfg.keys[a].filter(Boolean).map(c => `<kbd>${keyName(c)}</kbd>`).join('<i>か</i>') || '<kbd>未設定</kbd>';
const HOLD = { ring: ['押している間、前からの弾を消す。', '防壁を張りつづける'], shield: ['押している間、前からの攻撃を大きく減らす。', '盾を構えつづける'], spin: ['押している間、前からの軽い弾を切り落とす。', '回転ガードをつづける'], wing: ['押している間、翼を前に閉じて攻撃を受け止める。離すと突風が出て、受けた分だけ強く押し返す。', '翼を閉じて受け、離して押し返す'], siege: ['足を固定する。硬くなり、大砲を速く撃てる。', '固定をつづける'] };
export class Tutorial {
  // h = { S, me, play(音), msg(字, 色, 秒), quit() }
  constructor(h) {
    Object.assign(this, h); const S = this.S, u = this.u = S.u[this.me]; S.tut = true; S.limit = 1e9; this.n = 0; this.p = 0; this.done = 0; this.key = ''; this.prev = {}; this.v = 0; this.ai = new AI(1, 0); this.A = S.u[1]; this.B = S.u[2]; this.A.d = { ...this.A.d, name: '訓練機1' }; this.B.d = { ...this.B.d, name: '訓練機2' }; this.t = 0; u.tgt = 1;
    const lost = S.lost.bind(S); S.lost = (a, b) => { if (b === u) { b.hp = b.d.hp * .6; b.stun = 0; this.msg('訓練なので立て直した', '#6fcfff', 1.2); return; } lost(a, b); };   // 自分は落ちない
    this.L = this.steps(); const e = this.e = $('#tut'); e.hidden = false; this.enter();
  }
  steps() {
    const u = this.u, S = this.S, M = u.d.m, L = [], add = (t, d, keys, icon, f, o = {}) => L.push({ t, d, keys, icon, f, ...o }), did = (k, want, d) => { let sum = 0, uses = 0; return { reset: () => { sum = uses = 0; }, f: (I, ev, dt) => { for (const e of ev) { if (e.t === 'hit' && e.by === u.i && this.key === k) sum += e.dmg; if (e.t === 'act' && e.u === u.i && this.key === k) uses++; } return Math.max(sum / want, uses / 9); } }; };
    { let d = 0; add('移動', '前後左右に歩いてみよう。機体は、いつも狙った敵の方を向く。', ['up', 'left', 'down', 'right'], 'turn', (I, ev, dt) => { d += Math.hypot(u.vx, u.vz) * dt; return d / 70; }, { one: true }); }
    { let n = 0; add('ブースト回避', '動きながら押すと、その方向へ一気にすべる。出た直後は攻撃が当たらない。下の「出力」を使う。', ['dash'], 'spd', (I, ev) => { n += ev.filter(e => e.t === 'dash' && e.u === u.i).length; return n / 3; }, { goal: '3回つかう' }); }
    const near = v => MOVES[v].rng?.[1] < 30 ? '近づいてから使おう。' : '離れていても届く。';
    if (M.a) { const q = did('a', 170); add(`主武器　${MOVES[M.a].s}`, `${near(M.a)}押しつづけるか連打で、訓練機1に当てよう。`, ['a'], MOVES[M.a].ic, q.f, { ...q, goal: '当ててゲージを満たす' }); }
    if (M.b) { const q = did('b', 90); add(`副武器　${MOVES[M.b].s}`, `${near(M.b)}`, ['b'], MOVES[M.b].ic, q.f, { reset: q.reset, goal: '訓練機1に当てる' }); }
    if (HOLD[M.q]) { let t = 0, fl = 0; const [d, g] = HOLD[M.q]; add(`防御　${MOVES[M.q].s}`, M.q === 'siege' ? d : d + '訓練機1が撃ってくるので受けてみよう。', ['q'], MOVES[M.q].ic, (I, ev, dt) => { if (u.guard || u.siege) t += dt; if (M.q === 'wing') { fl += ev.some(e => e.t === 'flap' && e.u === u.i); return Math.min(1, t / 1.2) * .7 + (fl ? .3 : 0); } return t / 2.2; }, { goal: g, fire: M.q !== 'siege' }); }
    if (M.q === 'fly') {
      add('飛ぶ', '押すと飛び立ち、押している間は昇る。離すとその高さで滑空する。', ['q'], 'fly', () => u.y / 22, { goal: '高度22まで昇る', air: true });
      { const q = did('a', 60); add('空からの攻撃　羽根弾', '飛んだまま押しつづけると連射できる。落ちたらまた飛び立とう。', ['a'], 'feather', (I, ev, dt) => q.f(I, u.y > 3 ? ev : [], dt), { reset: q.reset, goal: '空中から当てる', air: true }); }
      { let n = 0; add('急降下', '飛んでいるときに押すと、敵へ突っこむ。', ['b'], 'dive', (I, ev) => { n += ev.some(e => e.t === 'act' && e.u === u.i && e.name === 'dive' && this.key === 'b'); return n; }, { goal: '1回つかう', air: true }); }
      add('着地', '押すと降りる。飛行中に続けて攻撃を受けると墜落するので、危ないときは早めに降りよう。', ['dn'], 'stomp', () => u.y < .5 && !u.fly ? 1 : 0, { goal: '地面に降りる' });
    }
    if (M.e) { let n = 0; add(`必殺技　${MOVES[M.e].s}`, '強いけれど、次に使えるまで時間がかかる。右下の武器の欄で残り時間が分かる。', ['e'], MOVES[M.e].ic, (I, ev) => { n += ev.some(e => e.t === 'act' && e.u === u.i && this.key === 'e'); return n; }, { goal: '1回つかう', ready: true }); }
    if (M.q === 'wing' && M.e === 'burst') { let n = 0; add('飛んで急降下', `全開放の間は、防御のボタンで空へ飛べる。高く上がったら 副武器のボタンで急降下斬り。`, ['q', 'b'], 'dive', (I, ev) => { if (!u.act && !u.bst) { u.bst = u.d.burst.last; u.en = 100; } n += ev.some(e => e.t === 'act' && e.u === u.i && e.name === 'dive'); return n; }, { goal: '1回つかう', air: true, go: () => { u.bst = u.d.burst.last; u.en = 100; u.cd = {}; } }); }
    if (M.r === 'swap' || M.r === 'morph') { let n = 0; add(M.r === 'morph' ? '変形' : '武器替え', M.r === 'morph' ? '押すたびに、大剣・断ち鋏・レール砲と形が変わる。変形しながら周りも斬れる。1・2・3 で直接えらぶこともできる。' : '押すたびに持ち替える。1・2・3 で直接えらぶこともできる。', ['r'], 'swap', (I, ev) => { n += ev.filter(e => e.t === 'swap' && e.u === u.i).length; return n / 2; }, { goal: '2回持ち替える' }); }
    else if (M.r) { let n = 0; add(`サブ武器　${MOVES[M.r].s}`, near(M.r), ['r'], MOVES[M.r].ic, (I, ev) => { n += ev.some(e => e.t === 'act' && e.u === u.i && this.key === 'r'); return n; }, { goal: '1回つかう', ready: true }); }
    add('狙いを替える', '敵が2機いる。押すたびに、狙う相手が切り替わる。', ['tg'], 'foe', () => u.tgt === 2 ? 1 : 0, { goal: '訓練機2を狙う', go: () => { u.tgt = 1; } });
    add('撃破する', '訓練機2は弱っている。好きな武器で落とそう。', ['a', 'b'], 'duel1', () => 1 - Math.max(0, this.B.hp) / this.B.d.hp / .22, { goal: '訓練機2を落とす', kill: 2, go: () => { this.B.hp = this.B.d.hp * .22; u.tgt = 2; }, jump: () => S.hurt(u, this.B, 9999, 0, { sure: true }) });
    add('実戦', '訓練機1が動きだす。光って音が鳴ったら攻撃の合図。ブーストで避けて、隙に反撃しよう。', ['dash', 'a'], 'duel1', () => 1 - Math.max(0, this.A.hp) / this.A.d.hp / .5, { goal: '訓練機1を落とす', kill: 1, last: true, go: () => { this.A.hp = this.A.d.hp * .5; u.tgt = 1; u.hp = u.d.hp; }, jump: () => S.hurt(u, this.A, 9999, 0, { sure: true }) });
    return L;
  }
  enter() { const s = this.s = this.L[this.n]; this.p = 0; this.done = 0; s.reset?.(); this.u.en = 100; if (s.ready) this.u.cd = {}; s.go?.(); this.draw(); }
  // 訓練機の操作
  foe(u, dt) { const s = this.s; if (this.S.over || this.done) return NO; if (s.last) return this.ai.think(this.S, dt); if (u.i === 1 && s.fire) { this.v += dt; return { mx: 0, mz: 0, a: this.v % 1.2 < .3 }; } return NO; }
  // 計算を1コマ進めた直後に呼ぶ（I=自分の操作）
  step(I, dt) {
    const S = this.S, u = this.u, s = this.s; if (this.off || S.over && !s.last) return; for (const [k, q] of [['a', I.a], ['b', I.b], ['e', I.e], ['r', I.sw]]) if (q && !this.prev[k] || q && !this.key) this.key = k; this.prev = { a: I.a, b: I.b, e: I.e, r: I.sw };
    u.hp = Math.max(u.hp, s.last ? 0 : u.d.hp * .5); if (s.air) u.en = Math.max(u.en, 45); for (const f of [this.A, this.B]) if (f.hp > 0 && f.i !== s.kill) { if (f.hp < f.d.hp * .5) f.hp = f.d.hp; } if (this.B.hp <= 0 && s.last) u.tgt = 1;
    if (this.done) { this.done -= dt; if (this.done <= 0) { if (++this.n < this.L.length) this.enter(); else this.close(); } return; }
    const p = Math.min(1, Math.max(this.p, s.f(I, S.ev, dt) || 0)); if (p !== this.p) { this.p = p; const b = this.e.querySelector('.tb'); if (b) b.style.setProperty('--v', p * 100 + '%'); } if (p >= .999) { this.done = s.last ? .1 : 1.1; this.play('boot'); this.e.classList.add('ok'); }
  }
  next() { if (this.done || this.off) return; const s = this.s; if (s.jump) { this[s.kill === 1 ? 'A' : 'B'].safe = 0; this[s.kill === 1 ? 'A' : 'B'].inv = 0; s.jump(); } this.p = 1; this.done = .05; this.play('ui'); }
  draw() {
    const s = this.s, e = this.e; e.classList.remove('ok'); e.innerHTML = `<section class="pn"><header><span>訓練</span><ol>${this.L.map((q, i) => `<li class="${i < this.n ? 'd' : i === this.n ? 'n' : ''}"></li>`).join('')}</ol><output>${this.n + 1} / ${this.L.length}</output></header><div class="tm">${ic(s.icon)}<div><h2>${s.t}</h2><p>${s.d}</p></div></div><div class="tk">${s.keys.map(k => `<span>${s.keys.length > 1 && !s.one ? `<em>${{ dash: '回避', a: '主武器', b: '副武器' }[k] || ''}</em>` : ''}${s.one ? `<kbd>${keyName(cfg.keys[k].find(Boolean))}</kbd>` : caps(k)}</span>`).join('')}</div><div class="tb"><i></i><b>${s.goal || '歩いてゲージを満たす'}</b><strong>できた！</strong></div><footer><button id="tskip">この項目をとばす</button><button id="tquit">訓練をやめる</button></footer></section>`; $('#tskip').onclick = ev => { ev.currentTarget.blur(); this.next(); }; $('#tquit').onclick = () => this.quit();
  }
  close() { this.off = true; if (this.e) this.e.hidden = true; }
}
// 訓練が終わったあとの画面: 本番のルールを絵で
export const lesson = () => `<div class="ls">${[['zone', '拠点戦', [['zone', '拠点の輪に入って制圧する'], ['cost', '拠点が多いほど敵の戦力が減る'], ['again', 'やられても7秒で再出撃']]], ['raid', '巨大ボス戦', [['bleg', '脚を壊すと倒れて弱点が開く'], ['missile', '地面の赤い印からすぐ出る'], ['shield', '大技は水色の印に隠れる']]]].map(([k, t, L]) => `<div>${ic(k)}<h3>${t}</h3><ul>${L.map(([i, s]) => `<li>${ic(i)}${s}</li>`).join('')}</ul><button data-go="${k}" class="go">${t}へ出撃</button></div>`).join('')}</div>`;
