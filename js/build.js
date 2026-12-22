// 機体を部品から組む: 部品表・重さ・コスト・技の割り当て（描画なし。Node でも動く）
import { MECHS } from './data.js';
export const SRC = ['kasasagi', 'suzume', 'mozu', 'yodaka', 'mimizuku'], SLOT = { head: '頭', torso: '胴', sh: '肩', armR: '右腕', armL: '左腕', legs: '脚', back: '背中' };
// w=重さ c=コスト cap=脚が支えられる重さ
export const PARTS = {
  head: { kasasagi: { n: '測距バイザー', w: 4, c: 30 }, suzume: { n: '半球装甲頭', w: 6, c: 30 }, mozu: { n: '般若面', w: 4, c: 20 }, yodaka: { n: '夜目兜', w: 5, c: 30 }, mimizuku: { n: '九眼索敵頭', w: 7, c: 30 } },
  torso: { kasasagi: { n: '外套つき軽装胴', w: 22, c: 70, t: '標準的でくせがない' }, suzume: { n: '重装甲胴', w: 38, c: 110, t: '軽い連撃のダメージを3分の1減らす' }, mozu: { n: '肋骨胴', w: 20, c: 60, t: '胸バルカンを内蔵' }, yodaka: { n: '流線胴', w: 20, c: 50, t: '軽くて安い' }, mimizuku: { n: '弾倉胴', w: 34, c: 100, t: '全身ミサイルを内蔵' } },
  sh: { kasasagi: { n: '軽装肩', w: 4, c: 10 }, suzume: { n: '重装甲肩', w: 10, c: 25, t: '耐久と踏んばりが高い' }, mozu: { n: '棘つき肩', w: 4, c: 10 }, yodaka: { n: '巻き上げ機つき肩', w: 4, c: 10 }, mimizuku: { n: '誘導弾の肩', w: 5, c: 20, t: '小型誘導弾を内蔵' } },
  armR: { kasasagi: { n: '長槍', w: 6, c: 35, t: '突き。盾型ビットと組むと大剣になる' }, suzume: { n: '規格外武器', w: 16, c: 70, t: 'レール砲・杭・ガトリングを持ち替える' }, mozu: { n: '二刀の右腕', w: 9, c: 50, t: '左もモズにすると四刀の技がそろう' }, yodaka: { n: '鉤縄の右腕', w: 7, c: 35, t: '爪と、相手を引き寄せる鉤縄' }, mimizuku: { n: '小型の右手', w: 2, c: 10, t: '軽くて安い。技は殴るだけ' } },
  armL: { kasasagi: { n: '腕刃', w: 4, c: 15, t: '前腕の刃で素早く斬る' }, suzume: { n: '大盾', w: 8, c: 35, t: '盾で防ぐ・殴る' }, mozu: { n: '二刀の左腕', w: 9, c: 50, t: '右もモズにすると四刀の技がそろう' }, yodaka: { n: '爪の左腕', w: 5, c: 25, t: '素早い爪' }, mimizuku: { n: '小型の左手', w: 1, c: 10, t: '軽くて安い。技は殴るだけ' } },
  legs: { kasasagi: { n: '標準二脚', c: 50, cap: 74 }, suzume: { n: '重二脚', c: 80, cap: 94 }, mozu: { n: '俊足二脚', c: 60, cap: 62 }, yodaka: { n: '逆関節脚', c: 50, cap: 70 }, mimizuku: { n: '四脚', c: 90, cap: 102, t: '踏みつけと四脚固定が使える' } },
  back: { none: { n: 'なし', w: 0, c: 0, t: '身軽で速い' }, kasasagi: { n: '盾型ビット', w: 12, c: 90, t: 'レーザーと円環防壁' }, yodaka: { n: '主翼', w: 14, c: 100, t: '空を飛べる' }, mimizuku: { n: '長距離砲', w: 24, c: 90, t: '射程の長い一撃' } },
};
export const COSTCAP = 400, OWNBACK = { kasasagi: 'kasasagi', suzume: 'none', mozu: 'none', yodaka: 'yodaka', mimizuku: 'mimizuku' };
export const stockParts = k => ({ head: k, torso: k, sh: k, armR: k, armL: k, legs: k, back: OWNBACK[k] });
// 技: from=その技を持つ部品（全部そろうと使える） keys=割り当てられる操作 rng=届く距離
export const MOVES = {
  laser: { n: 'ビットレーザー', s: 'レーザー', from: { back: 'kasasagi' }, keys: 'ab', rng: [0, 85], cd: 'laser', ic: 'laser' }, ring: { n: '円環防壁（押し続け）', s: '防壁', from: { back: 'kasasagi' }, keys: 'q', ic: 'ring' },
  sword: { n: 'バスターソード', s: '大剣', from: { back: 'kasasagi', armR: 'kasasagi' }, keys: 'ba', rng: [0, 22], ic: 'sword' }, wave: { n: '光刃波', s: '光刃波', from: { back: 'kasasagi', armR: 'kasasagi' }, keys: 'e', rng: [0, 60], ic: 'wave' }, lance: { n: '長槍突き', s: '槍突き', from: { armR: 'kasasagi' }, keys: 'ab', rng: [0, 30], ic: 'lance' }, edge: { n: '腕刃で斬る', s: '腕刃', from: { armL: 'kasasagi' }, keys: 'ba', rng: [0, 16], ic: 'slash' },
  ow: { n: '規格外武器を撃つ', s: '大型武器', from: { armR: 'suzume' }, keys: 'a', rng: [0, 80], ic: 'rail' }, swap: { n: '武器を替える（1・2・3）', s: '武器替え', from: { armR: 'suzume' }, keys: 'r', ic: 'swap' }, bash: { n: '盾で殴る', s: '盾打ち', from: { armL: 'suzume' }, keys: 'b', rng: [0, 17], ic: 'bash' }, shield: { n: '盾を構える（押し続け）', s: '盾構え', from: { armL: 'suzume' }, keys: 'q', ic: 'shield' }, launcher: { n: '肩ミサイル', s: 'ミサイル', from: { torso: 'suzume' }, keys: 'e', rng: [20, 110], ic: 'missile' },
  blades: { n: '四刀連撃（連打）', s: '四刀連撃', any: 'mozu', from: {}, keys: 'ab', rng: [0, 20], ic: 'slash' }, knife: { n: '投げナイフ', s: 'ナイフ', any: 'mozu', from: {}, keys: 'b', rng: [18, 80], ic: 'knife' }, spin: { n: '回転ガード（押し続け）', s: '回転防御', from: { armR: 'mozu', armL: 'mozu' }, keys: 'q', ic: 'spin' }, rush: { n: '百舌の早贄（突進乱舞）', s: '乱舞', from: { armR: 'mozu', armL: 'mozu' }, keys: 'e', rng: [10, 62], ic: 'rush' }, vulcan: { n: '胸バルカン（押し続け）', s: 'バルカン', from: { torso: 'mozu' }, keys: 'r', rng: [15, 60], ic: 'vulcan' },
  claws: { n: '爪の三連撃', s: '爪連撃', any: 'yodaka', from: {}, keys: 'ab', rng: [0, 19], ic: 'claw' }, hook: { n: '鉤縄で引き寄せ', s: '鉤縄', from: { armR: 'yodaka' }, keys: 'b', rng: [14, 76], ic: 'hook' }, fly: { n: '飛ぶ・上昇（離すと滑空、C で下降）', s: '飛ぶ', from: { back: 'yodaka' }, keys: 'q', ic: 'fly' }, dive: { n: '夜鷹落とし', s: '夜鷹落とし', from: { back: 'yodaka' }, keys: 'e', rng: [12, 62], ic: 'dive' }, feather: { n: '羽根弾', s: '羽根弾', from: { back: 'yodaka' }, keys: 'ra', rng: [15, 80], ic: 'feather' },
  snipe: { n: '肩の長距離砲', s: '長距離砲', from: { back: 'mimizuku' }, keys: 'ab', rng: [0, 120], ic: 'cannon' }, stomp: { n: '踏みつけ（全方位）', s: '踏みつけ', from: { legs: 'mimizuku' }, keys: 'b', rng: [0, 20], ic: 'stomp' }, siege: { n: '四脚固定（押し続け）', s: '四脚固定', from: { legs: 'mimizuku' }, keys: 'q', ic: 'siege' }, salvo: { n: '全身ミサイル', s: '全身ミサイル', from: { torso: 'mimizuku' }, keys: 'e', rng: [20, 120], ic: 'missiles' }, seeker: { n: '小型誘導弾', s: '誘導弾', from: { sh: 'mimizuku' }, keys: 'rab', rng: [15, 100], ic: 'seeker' },
  punch: { n: '殴る', s: '殴る', from: {}, keys: 'ba', rng: [0, 14], ic: 'bash' },
};
// 技の数値はもとの機体から借りる
const WSRC = { laser: ['kasasagi', 'laser'], sword: ['kasasagi', 'sword'], wave: ['kasasagi', 'wave'], bash: ['suzume', 'bash'], launcher: ['suzume', 'missile'], blades: ['mozu', 'combo'], knife: ['mozu', 'knife'], rush: ['mozu', 'rush'], vulcan: ['mozu', 'vulcan'], claws: ['yodaka', 'combo'], hook: ['yodaka', 'hook'], dive: ['yodaka', 'dive'], feather: ['yodaka', 'feather'], snipe: ['mimizuku', 'snipe'], stomp: ['mimizuku', 'stomp'], salvo: ['mimizuku', 'missile'], seeker: ['mimizuku', 'seeker'] };
const OWN = { lance: { dmg: 84, wind: .30, rec: .24, end: .42, range: 19, cd: 1.15, st: 55 }, edge: { dmg: 66, wind: .18, rec: .18, end: .34, range: 13, cd: .9, st: 40 }, punch: { dmg: 48, wind: .22, rec: .22, end: .40, range: 11, cd: 1.0, st: 60 } };
// 技に使う枠と部品。any は左右どちらかの腕にあれば使える
export const uses = (v, slot, k) => MOVES[v].from[slot] === k || MOVES[v].any === k && (slot === 'armR' || slot === 'armL');
export const offers = p => Object.keys(MOVES).filter(k => Object.entries(MOVES[k].from).every(([s, v]) => p[s] === v) && (!MOVES[k].any || p.armR === MOVES[k].any || p.armL === MOVES[k].any) && !(k === 'punch' && p.armL === 'kasasagi'));
const TWIN = { blades: 'claws', claws: 'blades' };   // 連撃は1種類だけ
export const choices = (p, key) => offers(p).filter(k => MOVES[k].keys.includes(key));
// 選んだ技を整える: 使えなくなった技は外し、同じ技を2つの操作に置かない
export function assign(p, m = {}, pin) {   // pin = いま選んだ操作（先に決める）
  const o = {}, used = new Set(), order = pin ? [pin, ...'aqerb'.replace(pin, '')] : [...'aqerb'];
  for (const key of order) { const L = choices(p, key).filter(k => k !== 'swap'); let v = m[key]; if (key === 'r' && p.armR === 'suzume' && (o.a || m.a || 'ow') === 'ow') v = 'swap'; else { if (!L.includes(v) || used.has(v)) v = L.find(k => !used.has(k) && k !== 'punch' && !Object.entries(m).some(([q, w]) => q !== key && w === k && !(q in o) && choices(p, q).includes(w))) || L.find(k => !used.has(k) && k !== 'punch') || (L.includes('punch') && !used.has('punch') ? 'punch' : null); } if (v) { o[key] = v; used.add(v); if (TWIN[v]) used.add(TWIN[v]); } }
  if (o.r === 'swap' && o.a !== 'ow') { const v = choices(p, 'r').find(k => k !== 'swap' && !used.has(k)); if (v) o.r = v; else delete o.r; } return Object.fromEntries([...'abqer'].filter(k => o[k]).map(k => [k, o[k]]));
}
const sum = (p, f) => Object.keys(SLOT).reduce((a, s) => a + (PARTS[s][p[s]][f] || 0), 0);
export function check(p) { const w = sum(p, 'w'), c = sum(p, 'c'), cap = PARTS.legs[p.legs].cap; return { w, c, cap, ok: w <= cap && c <= COSTCAP, over: w > cap ? '重すぎて脚が支えられない' : c > COSTCAP ? `コストが上限 ${COSTCAP} を超えている` : '' }; }
const HP = { head: .08, torso: .46, sh: .13, armR: .025, armL: .025, legs: .28 }, PO = { torso: .5, legs: .35, sh: .15 }, TU = { legs: .7, torso: .3 }, mix = (p, T, f) => Object.entries(T).reduce((a, [s, k]) => a + MECHS[p[s]][f] * k, 0);
const JOINT = { kasasagi: [8.8, 1.4, 2.7, 4.6, 3], suzume: [7.2, 1, 2.7, 3.9, 3.1], mozu: [7.8, 1.3, 3.9, 5.2, 3], yodaka: [8.6, 1.3, 3.2, 4.4, 3.6], mimizuku: [6.2, 1.2, 2.5, 3.5, 3.9] };   // 腰の高さ・腰→胴・胴→肩・胴→首・頭の高さ
// 組んだ機体だけの威力補正。連携が切れて弱くなる技を持ち上げ、単体で強い技を抑える（dev/bldbal.mjs で調整）
const TUNE = { laser: .98, launcher: .85, snipe: 1.7, lance: 1.35, edge: 1.35, punch: 1.35, vulcan: 1.5, blades: 1.4, claws: 1.4, knife: 1.25, seeker: 1.3, salvo: 1.45, hook: 1.2, feather: 1.1, stomp: 1.2, ow: 1.25 }, pow = (W, k) => ({ ...W, dmg: Array.isArray(W.dmg) ? W.dmg.map(v => Math.round(v * k)) : +(W.dmg * k).toFixed(1) });
const DROP = { kasasagi: 2.2, suzume: 2.5, mozu: 2, yodaka: 3.2, mimizuku: 1.9 };   // 肩→肘の長さ
export function derive(b) {   // 設計図 → 戦闘で使うデータ
  const p = b.p, m = assign(p, b.m), q = check(p), ref = sum(stockParts(p.legs), 'w'), k = Math.max(.62, Math.min(1.22, 1 + (ref - q.w) / ref * .45)), M = MECHS[p.legs], J = JOINT, dy = J[p.legs][0] + J[p.legs][1];
  const d = { name: b.name, custom: true, p: { ...p }, m, cost: q.c, w: q.w, code: 'CUSTOM', role: [...new Set([m.a, m.b, m.q].filter(Boolean).map(v => MOVES[v].s))].join('・'), hp: Math.round(mix(p, HP, 'hp') / 10) * 10, spd: +(M.spd * k).toFixed(1), turn: +mix(p, TU, 'turn').toFixed(1), poise: Math.round(mix(p, PO, 'poise')), r: Math.max(M.r, MECHS[p.torso].r - .3), h: +(dy + J[p.torso][3] + J[p.head][4]).toFixed(1), color: b.paint?.glow || MECHS[p.back === 'none' ? p.torso : p.back].color, beats: [], loses: [], why: '', keys: {},
    ay: dy + J[p.torso][2] - DROP[p.sh] - (J[p.armR][0] + J[p.armR][1] + J[p.armR][2] - DROP[p.armR]), sy: dy + J[p.torso][2] - (J[p.sh][0] + J[p.sh][1] + J[p.sh][2]), by: p.back === 'none' ? 0 : dy + J[p.torso][2] - (J[p.back][0] + J[p.back][1] + J[p.back][2]), ty: dy - J[p.torso][0] - J[p.torso][1] };
  for (const key of 'abqer') { const v = m[key]; if (!v) continue; d.keys[key] = MOVES[v].n; if (OWN[v]) d[v === 'edge' ? 'punch' : v] = OWN[v]; if (WSRC[v]) d[WSRC[v][1]] = MECHS[WSRC[v][0]][WSRC[v][1]]; if (v === 'ow') for (const w of ['rail', 'pile', 'gat']) d[w] = MECHS.suzume[w]; if (v === 'siege') d.siege = MECHS.mimizuku.siege; const G = { ring: 'kasasagi', shield: 'suzume', spin: 'mozu' }[v]; if (G) d.guard = MECHS[G].guard; }
  if (p.back === 'yodaka') { const F = MECHS.yodaka.fly, z = q.w / 55; d.fly = { ...F, climb: F.climb * Math.max(.9, z), glide: F.glide * Math.max(.9, z), up: F.up / Math.max(.9, z), move: F.move }; d.stoop = MECHS.yodaka.stoop; d.feather = MECHS.yodaka.feather; }
  d.t = { armor: p.torso === 'suzume', parry: p.armR === 'mozu' && p.armL === 'mozu' };
  const full = SRC.some(k => ['torso', 'sh', 'armR', 'armL', 'legs'].every(q => p[q] === k)); if (!full) for (const v of Object.values(m)) { const t = TUNE[v]; if (!t) continue; if (v === 'ow') for (const w of ['rail', 'pile', 'gat']) d[w] = pow(d[w], t); else { const n = v === 'edge' ? 'punch' : WSRC[v]?.[1] || v; d[n] = pow(d[n], t); } } if (p.back === 'none' && !full) d.spd = +(d.spd * 1.08).toFixed(1);
  const one = k => (p.armR === k) !== (p.armL === k); if (d.combo && one(m.a === 'blades' || m.b === 'blades' ? 'mozu' : 'yodaka')) d.combo = { ...d.combo, dmg: d.combo.dmg.map(v => Math.round(v * .85)) }; if (d.knife && one('mozu')) d.knife = { ...d.knife, n: 2 };   // 片腕だけなら軽くなる
  return d;
}
// もとの5機にも同じ形の情報を持たせる
const STOCKM = { kasasagi: { a: 'laser', b: 'sword', q: 'ring', e: 'wave' }, suzume: { a: 'ow', b: 'bash', q: 'shield', e: 'launcher', r: 'swap' }, mozu: { a: 'blades', b: 'knife', q: 'spin', e: 'rush', r: 'vulcan' }, yodaka: { a: 'claws', b: 'hook', q: 'fly', e: 'dive', r: 'feather' }, mimizuku: { a: 'snipe', b: 'stomp', q: 'siege', e: 'salvo', r: 'seeker' } };
for (const k of SRC) Object.assign(MECHS[k], { p: stockParts(k), m: STOCKM[k], t: { armor: k === 'suzume', parry: k === 'mozu' }, w: sum(stockParts(k), 'w'), ay: 0, by: 0, ty: 0, sy: 0 });
export const register = (id, b) => { const d = derive(b); d.id = id; d.build = b; Object.defineProperty(MECHS, id, { value: d, enumerable: false, configurable: true, writable: true }); return d; };   // 一覧（もとの5機）には出さず、名前で引けるようにする
export const ACTNAME = { ow: 0, launcher: 'missile', salvo: 'missile', blades: 'combo', claws: 'combo', edge: 'punch' };
