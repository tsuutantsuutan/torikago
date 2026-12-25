// 部品のつなぎ合わせ: もとの機体の GLB から部位を取り出し、1つの骨組みに組む。違う機体どうしの継ぎ目には接続部品を足す
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = THREE.Vector3, PI = Math.PI, cp = a => new V(a[0], a[2], -a[1]);
// 胴に付いているが「背中」に属する関節
const BACK = { yodaka: n => /^H_/.test(n), mozu: n => /^H_HINGE_(004|005|006|011|012|013)$/.test(n) };
const IN = { kasasagi: 1.9, suzume: 1.6, mozu: 2.4, yodaka: 1.8, mimizuku: 1.9, hashibiro: 2.15, arisui: 2.2, haya: 2.1 }, ARMIN = { haya: 1.1, ougi: 1.0, kasasagi: 1.1, suzume: 1.1, mozu: 1.4, yodaka: 1.6, mimizuku: .4 };
const met = (g, c = [.075, .08, .09], m = .85, r = .42, role = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, C = new Float32Array(n * 3), R = new Float32Array(n * 3), O = new Float32Array(n); for (let i = 0; i < n; i++) { C.set(c, i * 3); R.set([m, r, 1], i * 3); O[i] = role; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMR', new THREE.BufferAttribute(R, 3)); g.setAttribute('aRole', new THREE.BufferAttribute(O, 1)); return g; };
const lathe = (P, seg = 28) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const STEEL = [.42, .43, .45], DARK = [.025, .027, .032];
const bellows = (r, h, n) => { const P = [[r * .8, -h / 2]]; for (let i = 0; i < n; i++) { const y = -h / 2 + h * (i + .5) / n, q = h / n; P.push([r * .86, y - q * .42], [r, y - q * .16], [r, y + q * .16], [r * .86, y + q * .42]); } P.push([r * .8, h / 2]); return lathe(P); };
const tube = (pts, r, seg = 26, rad = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V(...p))), seg, r, rad);
const mesh = L => { const m = new THREE.Mesh(mergeGeometries(L)); m.name = '#body'; m.userData.own = 1; return m; };
// 背中や肩の表面の位置を、部品の頂点から測る
function surf(node, base, f, pick) { let v = null; const m = new THREE.Matrix4(), inv = node.matrixWorld.clone().invert(), p = new V(); node.traverse(o => { if (!o.isMesh || o.name !== '#body' && !o.name.startsWith('#body_')) return; m.multiplyMatrices(inv, o.matrixWorld); const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 1) { p.fromBufferAttribute(a, i).applyMatrix4(m).add(base); if (f(p)) { const q = pick(p); if (v === null || q < v) v = q; } } }); return v; }
export function assemble(b, T) {   // T[機体] = [読み込んだ形, 情報]
  const P = b.p, use = [...new Set(Object.values(P).filter(k => k !== 'none'))], C = {}, rest = {}; for (const k of use) { const s = T[k][0].clone(true), n = {}; s.updateMatrixWorld(true); s.traverse(o => { if (o.name && !o.isMesh) n[o.name] = o; }); C[k] = { s, n, m: T[k][1] }; rest[k] = {}; for (const q in T[k][1].bones) rest[k][q] = cp(T[k][1].bones[q][0]); }
  const root = new THREE.Group(), L = C[P.legs], TT = C[P.torso], SH = C[P.sh], H = C[P.head], B = P.back !== 'none' ? C[P.back] : null, R = {}, bones = {}, hinges = {}, rl = rest[P.legs], rt = rest[P.torso], rs = rest[P.sh], rh = rest[P.head], X = [];
  const put = (k, name, par, at) => { const o = C[k].n[name]; o.removeFromParent(); R[name] = at.clone(); bones[name] = par; o.position.copy(at).sub(par ? R[par] : new V()); return o; };
  const sub = (k, name, par, d) => { R[name] = rest[k][name].clone().add(d); bones[name] = par; };
  // 腰から下
  const pelvis = put(P.legs, 'pelvis', null, rl.pelvis); L.n.torso.removeFromParent(); root.add(pelvis); for (const q in rl) if (/^(leg|foot)/.test(q)) sub(P.legs, q, L.m.bones[q][1], new V()); if (P.legs === 'mozu' && P.armR !== 'mozu' && P.armL !== 'mozu') for (const c of [...pelvis.children]) if (c.name.startsWith('KNIFE')) pelvis.remove(c);
  // 胴
  const jt = new V(rt.torso.x - rt.pelvis.x + rl.pelvis.x, rl.torso.y, rl.torso.z), dT = jt.clone().sub(rt.torso); for (const q of ['head', 'armUR', 'armUL', 'arm2UR', 'arm2UL', 'gun', 'OW1', 'OW2', 'OW3']) TT.n[q]?.removeFromParent();
  const own = { kasasagi: 'kasasagi', yodaka: 'yodaka', mimizuku: 'mimizuku', haya: 'haya' }[P.torso], keepBack = P.back === own, isB = BACK[P.torso]; const wings = P.back === 'yodaka' ? Object.values(C.yodaka.n).filter(o => BACK.yodaka(o.name)) : [];
  if (isB && !keepBack && (P.torso === 'yodaka' || B)) for (const c of [...TT.n.torso.children]) if (isB(c.name)) c.removeFromParent();
  const HB = P.back === 'haya' ? C.haya.n.BKH : null; if (P.torso === 'haya' && !HB) C.haya.n.BKH.removeFromParent();   // ハヤブサの背中は胴から外せる
  const torso = put(P.torso, 'torso', 'pelvis', jt); pelvis.add(torso);
  // 頭
  const jh = rt.head.clone().add(dT); torso.add(put(P.head, 'head', 'torso', jh));
  // 肩: 胴の肩の面に、付け根の面を合わせる。腕（前腕から先）は肘でつなぐ
  const same = P.sh === P.torso, EL = []; for (const s of 'RL') {
    const e = s === 'L' ? 1 : -1, n = 'armU' + s, f = 'armL' + s, k = P['arm' + s], ra = rest[k], own = k === P.sh, base = (w, m) => w === P.torso ? rest[w][m].clone().add(dT) : new V(e * (IN[P.torso] + ARMIN[w]), rt[n].y + dT.y, rt[n].z + dT.z), at = base(P.sh, n), E = at.clone().add(rs[f]).sub(rs[n]);
    const U = put(P.sh, n, 'torso', at); torso.add(U); R[f] = E; bones[f] = n; if (!own) { SH.n[f].removeFromParent(); U.add(put(k, f, n, E)); EL.push([U, E.clone().sub(at), k, e]); } R['hand' + s] = ra['hand' + s].clone().add(E).sub(ra[f]); bones['hand' + s] = f;
    if (k === 'mozu') { const d = base(k, n).sub(ra[n]); torso.add(put(k, 'arm2U' + s, 'torso', ra['arm2U' + s].clone().add(d))); for (const q of ['arm2L', 'hand2']) sub(k, q + s, C[k].m.bones[q + s][1], d); }
  }
  if (P.armR === 'suzume') for (const q of ['OW1', 'OW2', 'OW3']) { const o = C.suzume.n[q], p0 = o.position.clone().add(rest.suzume.torso).add(R.handR).sub(rest.suzume.handR); torso.add(o); o.position.copy(p0).sub(jt); }
  const ER = { ougi: .60, kasasagi: .6, suzume: .74, mozu: .78, yodaka: .7, mimizuku: .5, isuka: .62, hebikui: .66, haya: .54 }; for (const [U, p, k, e] of EL) { const q = Math.max(ER[P.sh], ER[k]) * .92; U.add(mesh([met(new THREE.SphereGeometry(q, 20, 14).translate(p.x, p.y, p.z), DARK, .6, .5), met(lathe([[q * .3, -q * 1.12], [q * .72, -q * 1.1], [q * .86, -q * .9], [q * .86, q * .9], [q * .72, q * 1.1], [q * .3, q * 1.12]]).rotateZ(PI / 2).translate(p.x, p.y, p.z)), met(new THREE.TorusGeometry(q * .56, q * .07, 8, 24).rotateY(PI / 2).translate(p.x + e * q * 1.08, p.y, p.z), [.16, .165, .18], 1, .4)])); }
  root.updateMatrixWorld(true);
  // 背中
  const y0 = R.armUR.y, back = () => surf(torso, jt, p => Math.abs(p.x) < 1.9 && p.y > y0 - 2.2 && p.y < y0 + .4 && !(P.torso === 'kasasagi' && p.x < -1.5), p => p.z) ?? -2, meta = { bones: {}, hinges, bits: {}, off: null, src: P, mix: true, height: 0 };
  let bz = 0; if (B && !keepBack) {
    bz = back();
    if (P.back === 'kakko' || P.back === 'pen') { const o = C[P.back].n.torso, r = rest[P.back].torso; for (const q of [...o.children]) if (/^(head|armU)/.test(q.name)) q.removeFromParent(); o.removeFromParent(); o.name = 'BK'; torso.add(o); o.position.set(0, r.y + y0 - rest[P.back].armUR.y - jt.y, r.z + bz + 2.15 - jt.z); meta.bk = o.position.toArray(); }
    if (HB) { const q = rest.haya; HB.removeFromParent(); torso.add(HB); HB.position.set(0, q.BKH.y + y0 - q.armUR.y - jt.y, q.BKH.z + bz + 1.55 - jt.z); meta.hb = [0, y0 - q.armUR.y, bz + 1.55]; const fr = -(surf(torso, jt, p => Math.abs(p.x) < 2.2 && p.y > y0 - 4 && p.y < y0, p => -p.z) ?? -1.9); meta.reach = Math.max(0, Math.min(6, fr - 1.9 - (bz + 1.55))); meta.dbg = [bz, fr];   // 厚い体でも翼の盾が胸の前まで届くように、翼の腕を伸ばす長さ
      X.push([met(new THREE.BoxGeometry(1.5, 1.6, .9).translate(0, y0 - .6, bz - .05), DARK, .6, .5)], [met(lathe([[0, -.35], [.8, -.35], [1, -.1], [1, .1], [.6, .4], [0, .45]]).rotateX(-PI / 2).translate(0, y0 - .6, bz + .05))]); }
    if (P.back === 'yodaka') { const d = new V(0, y0 - rest.yodaka.armUR.y + .1, bz - (-2.05)); for (const w of wings) { const p0 = w.position.clone().add(rest.yodaka.torso).add(d); torso.add(w); w.position.copy(p0).sub(jt); } const y = 13.4 + d.y, z = bz;   // 主翼の付け根を抱える架台
      for (const e of [-1, 1]) X.push([met(tube([[e * .15, y - 1.5, z + .5], [e * .7, y - .7, z - .1], [e * 1.35, y + .1, z - .38], [e * 1.95, y + .9, z - .5]], .26), DARK, .6, .5)], [met(tube([[e * .1, y + .7, z + .4], [e * .8, y + .65, z - .2], [e * 1.8, y + .75, z - .5]], .17), STEEL, 1, .3)], [met(new THREE.SphereGeometry(.42, 18, 12).scale(1, 1, .7).translate(e * 1.75, y + .7, z - .5))]); X.push([met(lathe([[0, -.4], [.7, -.4], [.95, -.1], [.95, .15], [.6, .42], [0, .5]]).rotateX(-PI / 2).scale(1, 1.35, 1).translate(0, y - .3, z), [.075, .08, .09], .8, .45, 2)]); }
    if (P.back === 'mimizuku') {   // 砲は肩の低い側に載せ、背中から短い腕と油圧で支える
      const g = C.mimizuku.n.gun, r = rest.mimizuku.gun, hw = -(surf(H.n.head, R.head, p => p.z > -1.5 && p.z < 1.6 && p.y > R.head.y + .2 && p.y < R.head.y + 2.6, p => p.x) ?? -1.2), ax = Math.max(1.9, hw + .8), top = e => { const n = 'armU' + (e > 0 ? 'L' : 'R'); return Math.max(y0 + .1, -(surf(SH.n[n], R[n], p => p.x * e > ax - .8 && p.x * e < ax + .8 && p.z > -2.6 && p.z < 2.6, p => -p.y) ?? -y0)); }, tr = top(-1), tl = top(1), e = tl < tr - .7 ? 1 : -1, y = Math.max(y0 + 1.25, Math.min(tr, tl) + .95), x = e * ax, at = new V(x, y, r.z + .1); torso.add(g); R.gun = at; bones.gun = 'torso'; g.position.copy(at).sub(jt); meta.gunX = x; const zb = Math.min(-1.5, bz + .75);
      X.push([met(tube([[x * .5, y0 - .9, zb + .55], [x * .72, y0 - .1, zb - .05], [x * .92, (y0 + y) / 2 + .1, zb + .15], [x, y - .25, -.75]], .36, 26, 14), DARK, .6, .5)], [met(tube([[x * .62 + e * .5, y0 - 1.1, zb + .5], [x + e * .22, y - .45, -1.1]], .15, 4, 10), STEEL, 1, .28)], [met(tube([[x * .62 + e * .5, y0 - 1.1, zb + .5], [x * .8 + e * .36, (y0 + y) / 2 - .5, (zb - .6) / 2]], .26, 4, 12))], [met(new THREE.SphereGeometry(.55, 20, 14).translate(x, y - .2, -.55))], [met(new THREE.SphereGeometry(.62, 20, 14).scale(1.2, 1, 1).translate(x * .58, y0 - .95, zb + .45), [.075, .08, .09], .8, .45, 2)]); }
    if (P.back === 'kasasagi') {   // ビットは背中の弧状レールに吊り、すそへ流れる外套にする
      const m = C.kasasagi.m.bits, a = -.93, M = {}; for (const k in m) { const p = cp(m[k]['1'][0]); M[k] = p; } const N = Object.keys(M).length, mid = Object.values(M).reduce((q, p) => q.add(p), new V()).divideScalar(N); const rot = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), a), dy = y0 - rest.kasasagi.armUR.y, to = new V(0, mid.y + dy, bz - .95); meta.off = { rot, c: mid, to }; const pts = Object.values(M).map(p => p.clone().sub(mid).applyQuaternion(rot).add(to)), hi = pts.filter(p => p.y > to.y).sort((p, q) => p.x - q.x), lo = pts.filter(p => p.y <= to.y).sort((p, q) => p.x - q.x);
      for (const [S, r] of [[hi, .16], [lo, .13]]) { const l = S.map(p => [p.x, p.y, p.z + .32]); X.push([met(tube(l, r, 34, 10), STEEL, 1, .3)]); for (const p of S) X.push([met(new THREE.SphereGeometry(.24, 12, 8).translate(p.x, p.y, p.z + .22))]); const q = l[l.length >> 1]; for (const e of [-.5, .5]) X.push([met(tube([[q[0] + e, q[1], q[2]], [e * .9, q[1] + .3, (q[2] + bz) / 2 + .1], [e, Math.max(q[1] + .5, jt.y + 1.2), bz + .8]], .17, 20, 10), DARK, .6, .5)]); }
      X.push([met(lathe([[0, -.35], [.8, -.35], [1, -.1], [1, .1], [.6, .4], [0, .45]]).rotateX(-PI / 2).scale(1, 1.3, 1).translate(0, y0 - .7, bz + .1), [.075, .08, .09], .8, .45, 2)]); }
  }
  if (P.back === 'mimizuku' && keepBack) { torso.add(put('mimizuku', 'gun', 'torso', rest.mimizuku.gun.clone().add(dT))); }
  if (P.back === 'kasasagi') { for (const k in B.m.bits) { meta.bits[k] = B.m.bits[k]; const o = B.n[k]; o.removeFromParent(); root.add(o); } if (keepBack) meta.off = { d: dT.clone() }; }
  // 継ぎ目
  if (P.legs !== P.torso) { X.push([met(bellows(1.02, 2.3, 5).scale(1.12, 1, .92).translate(jt.x, jt.y - .15, jt.z), DARK, .3, .7)], [met(lathe([[.7, -.32], [1.3, -.22], [1.42, 0], [1.3, .22], [.7, .32]]).scale(1.1, 1, .9).translate(jt.x, jt.y + .62, jt.z))]); for (const e of [-1, 1]) X.push([met(tube([[e * .55, jt.y - 1.1, jt.z - .7], [e * .78, jt.y - .1, jt.z - .98], [e * .6, jt.y + 1, jt.z - .7]], .13, 16, 8), DARK, .5, .55)]);
    if (P.torso === 'mozu') for (const e of [-1, 1]) X.push([met(tube([[e * .7, jt.y + 1.3, jt.z - 1.1], [e * 1.3, jt.y + .7, jt.z - 1.9], [e * 1.8, jt.y - .3, jt.z - 3]], .3, 18, 12), DARK, .6, .5)], [met(new THREE.SphereGeometry(.42, 16, 12).translate(e * 1.8, jt.y - .3, jt.z - 3))]);
    if (P.legs === 'mozu') { const p = rl.pelvis, Y = []; for (const e of [-1, 1]) Y.push(met(tube([[e * .5, 8.2, -.7], [e * 1.1, 8.15, -1.7], [e * 1.6, 7.5, -2.65]], .27, 18, 12), DARK, .6, .5), met(new THREE.SphereGeometry(.46, 16, 12).translate(e * 1.62, 7.6, -2.7))); pelvis.add(mesh(Y.map(g => g.translate(-p.x, -p.y, -p.z)))); } }
  if (P.head !== P.torso) X.push([met(bellows(.62, 1.5, 4).translate(jh.x, jh.y - .1, jh.z + .05), DARK, .3, .7)], [met(lathe([[.5, -.16], [.92, -.1], [1, .06], [.85, .2], [.5, .24]]).translate(jh.x, jh.y - .42, jh.z + .05))]);
  for (const s of 'RL') { const e = s === 'L' ? 1 : -1, at = R['armU' + s], q = R['arm2U' + s], sh = (p, r) => { const x0 = e * Math.min(1.1, Math.abs(p.x) - .8), w = Math.abs(p.x - x0); X.push([met(new THREE.SphereGeometry(r, 22, 16).translate(p.x - e * .15, p.y, p.z), STEEL, 1, .34)], [met(lathe([[r * .5, 0], [r * 1.16, w * .12], [r * 1.2, w * .4], [r * .92, w * .72], [r * .8, w]]).rotateZ(-e * PI / 2).translate(x0, p.y, p.z))]); }; if (!same) sh(at, .74); if (q && P.torso !== 'mozu') sh(q, .55); }
  if (X.length) { const m = mesh(X.map(q => q[0].translate(-jt.x, -jt.y, -jt.z))); torso.add(m); }
  // 開閉する装甲
  const add = (k, f) => { for (const h in C[k].m.hinges) { const o = C[k].n[h], q = C[k].m.hinges[h]; if (!o || !f(h, q.bone)) continue; let r = o; while (r.parent) r = r.parent; if (r !== root) continue; const id = k + '~' + h; o.name = id; hinges[id] = { ...q, at: rest[k][q.bone], src: k }; } }; for (const k of use) add(k, () => true);
  for (const q in R) meta.bones[q] = [[R[q].x, -R[q].z, R[q].y], bones[q]]; if (P.back === 'kasasagi') meta.hk = { hand: rest.kasasagi.handR, dy: R.torso.y - rest.kasasagi.torso.y, d: R.handR.clone().sub(rest.kasasagi.handR) };
  if (P.armL === 'hebikui') meta.segs = C.hebikui.m.segs;
  meta.wheels = L.m.wheels; meta.tracks = L.m.tracks;
  root.updateMatrixWorld(true); const top = new THREE.Box3().setFromObject(H.n.head); meta.height = top.max.y; meta.jet = { d: dT, bz: B && !keepBack ? bz : null }; return [root, meta];
}
