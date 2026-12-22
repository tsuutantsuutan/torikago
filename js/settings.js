// 設定の保存・キー割り当て・ゲームパッド
const KEY = 'torikago.v2';
export const ACTS = [['up', '前へ'], ['down', '後ろへ'], ['left', '左へ'], ['right', '右へ'], ['dash', 'ブースト回避'], ['a', '主武器'], ['b', '副武器'], ['q', '防御・上昇・固定'], ['dn', '下降（ヨダカ）'], ['e', '必殺技'], ['r', '武器替え・サブ射撃'], ['tg', '狙う相手を替える'], ['nv', '向かう拠点を替える'], ['w1', '武器1（スズメ）'], ['w2', '武器2（スズメ）'], ['w3', '武器3（スズメ）'], ['pause', '一時停止']];
export const DEFKEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], dash: ['ShiftLeft', 'Space'], a: ['Mouse0', 'KeyJ'], b: ['Mouse2', 'KeyK'], q: ['KeyQ', 'KeyL'], dn: ['KeyC', 'ControlLeft'], e: ['KeyE', ''], r: ['KeyR', ''], tg: ['Tab', 'Mouse1'], nv: ['KeyF', ''], w1: ['Digit1', ''], w2: ['Digit2', ''], w3: ['Digit3', ''], pause: ['Escape', 'KeyP'] };
export const PRESETS = [
  { name: 'かるい', scale: 65, shadow: 0, bloom: false, fxq: .35, model: 0, detail: false, weather: false, aa: false },
  { name: 'ふつう', scale: 100, shadow: 1, bloom: true, fxq: .7, model: 1, detail: true, weather: true, aa: true },
  { name: 'きれい', scale: 130, shadow: 2, bloom: true, fxq: 1, model: 2, detail: true, weather: true, aa: true },
  { name: '最高', scale: 200, shadow: 3, bloom: true, fxq: 1, model: 2, detail: true, weather: true, aa: true }];
const DEF = () => ({ preset: 1, ...PRESETS[1], name: undefined, auto: true, fps: false, vol: 80, se: 80, bgm: 55, dist: 100, shake: 100, fov: 52, sortie: true, keys: structuredClone(DEFKEYS) });
export const cfg = DEF();
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in cfg) if (k !== 'keys' && typeof o[k] === typeof cfg[k]) cfg[k] = o[k]; for (const k in cfg.keys) if (Array.isArray(o.keys?.[k])) cfg.keys[k] = o.keys[k].slice(0, 2); } catch { }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { } }
export function preset(i) { const { name, ...p } = PRESETS[i]; Object.assign(cfg, p, { preset: i }); }
export function resetKeys() { cfg.keys = structuredClone(DEFKEYS); }
const NAMES = { Space: 'スペース', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', AltLeft: '左Option', AltRight: '右Option', MetaLeft: '左⌘', MetaRight: '右⌘', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', Mouse0: '左クリック', Mouse1: '中クリック', Mouse2: '右クリック', Mouse3: 'サイド1', Mouse4: 'サイド2' };
export const keyName = c => !c ? '―' : NAMES[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'テンキー');
// 割り当て。同じキーが他で使われていたら、そちらから外す（外した操作の名前を返す）
export function bind(act, slot, code) { let from = ''; for (const [k, n] of ACTS) cfg.keys[k].forEach((c, i) => { if (c === code && !(k === act && i === slot)) { cfg.keys[k][i] = ''; from = n; } }); cfg.keys[act][slot] = code; save(); return from; }
export const down = new Set();
const on = a => cfg.keys[a].some(c => c && down.has(c)); let pad = null, padPrev = {};
export function gamepad() { const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected); if (!g) { pad = null; return null; } const b = i => !!g.buttons[i]?.pressed, dz = v => Math.abs(v) < .2 ? 0 : v; pad = { mx: dz(g.axes[0]), mz: -dz(g.axes[1]), dash: b(0), tg: b(1) || b(11), nv: b(12) || b(10), r: b(2), e: b(3), q: b(4), dn: b(6), b: b(5), a: b(7), pause: b(9) }; pad.pauseEdge = pad.pause && !padPrev.pause; padPrev = pad; return pad; }
export function read() { const p = pad || {}; return { mx: (on('right') ? 1 : 0) - (on('left') ? 1 : 0) || p.mx || 0, mz: (on('up') ? 1 : 0) - (on('down') ? 1 : 0) || p.mz || 0, a: on('a') || !!p.a, b: on('b') || !!p.b, q: on('q') || !!p.q, dn: on('dn') || !!p.dn, e: on('e') || !!p.e, dash: on('dash') || !!p.dash, tg: on('tg') || p.tg ? 1 : 0, nav: on('nv') || p.nv ? 1 : 0, sw: on('w1') ? 1 : on('w2') ? 2 : on('w3') ? 3 : on('r') || !!p.r }; }
export const isKey = (a, c) => cfg.keys[a].includes(c);
