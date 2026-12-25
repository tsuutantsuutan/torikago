// GLB の関節を「この部位をこの向きへ」で動かす。向きは機体から見て x:左(+) y:上 z:前
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MECHS } from './data.js';
import { assemble } from './assemble.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, ONE = new V(1, 1, 1);
const cp = a => new V(a[0], a[2], -a[1]), cq = a => new Q(a[0], a[2], -a[1], a[3]);
const damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cache = {}, metas = {}, ready = {};
const tplOf = (name, lo) => ready[name + (lo ? '_lo' : '')] || ready[name + '_lo'] || ready[name];
export const instMech = (name, lo) => new Rig(name, ...tplOf(name, lo));   // 読み込みずみの機体をすぐ作る（再出撃用）
export const has = name => !!(ready[name] || ready[name + '_lo']);
export const forget = name => { for (const k of [name, name + '_lo']) { delete ready[k]; delete cache[k]; } };   // 組み直したとき
export function loadMech(name, lo = false) {
  let b = MECHS[name]?.build; if (b) { b = structuredClone(b); const k = name + (lo ? '_lo' : ''), src = [...new Set(Object.values(b.p).filter(q => q !== 'none'))]; cache[k] ||= Promise.all(src.map(q => loadMech(q, lo))).then(() => assemble(b, Object.fromEntries(src.map(q => [q, tplOf(q, lo)])))); const c = cache[k]; return c.then(t => { if (cache[k] === c) ready[k] = t; return new Rig(name, ...t); }); }   // 部品だけのもの（変形部品）は形だけ読む
  const k = name + (lo ? '_lo' : ''); metas[name] ||= fetch(`assets/${name}.json`).then(r => r.json());
  cache[k] ||= Promise.all([new GLTFLoader().loadAsync(`assets/${k}.glb`), metas[name]]).then(([g, m]) => [bakeTemplate(g.scene), m]);
  return cache[k].then(t => { ready[k] = t; return MECHS[name]?.part ? null : new Rig(name, ...t); });
}
// 塗る場所: 1=主 2=副 3=差し色 4=明るい装甲 5=布（副の暗い色） 0=塗らない金属
const ROLE = n => /main|DeepGreen/.test(n) ? 1 : /cloth/.test(n) ? 5 : /sub|Moss/.test(n) ? 2 : /accent|Copper|tip/.test(n) ? 3 : /pale|Bone/.test(n) ? 4 : 0;
// 関節ごとに、塗装・光・目の3つへまとめる（描画の回数を減らす）
export function bakeTemplate(scene) {
  scene.updateMatrixWorld(true); const by = new Map();
  scene.traverse(o => { if (!o.isMesh) return; let p = o.parent; while (p && /^(m_|x_)/.test(p.name)) p = p.parent; if (!by.has(p)) by.set(p, { body: [], glow: [], eye: [] }); const m = o.material, e = m.emissive, lit = e && e.r + e.g + e.b > 0 && m.emissiveIntensity > 0; by.get(p)[lit ? /glass|core|halo|eye|visor/i.test(m.name) ? 'eye' : 'glow' : 'body'].push(o); });
  for (const [p, sets] of by) {
    const inv = p.matrixWorld.clone().invert(); for (const L of Object.values(sets)) for (const o of L) o.userData.m = inv.clone().multiply(o.matrixWorld);
    [...p.children].forEach(c => { if (/^(m_|x_)/.test(c.name) || c.isMesh) p.remove(c); });
    for (const k in sets) { const L = sets[k]; if (!L.length) continue; let nv = 0, ni = 0; for (const o of L) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), R = new Float32Array(nv * 3), O = new Float32Array(nv), I = new Uint32Array(ni); let v = 0, i = 0; const t = new V(), nm = new THREE.Matrix3();
      for (const o of L) { const g = o.geometry, a = g.attributes, m = o.material, c = k === 'body' ? m.color : m.emissive, n = a.position.count, rl = ROLE(m.name); O.fill(rl, v, v + n); nm.getNormalMatrix(o.userData.m); for (let j = 0; j < n; j++) { t.fromBufferAttribute(a.position, j).applyMatrix4(o.userData.m).toArray(P, (v + j) * 3); t.fromBufferAttribute(a.normal, j).applyMatrix3(nm).normalize().toArray(N, (v + j) * 3); C[(v + j) * 3] = c.r; C[(v + j) * 3 + 1] = c.g; C[(v + j) * 3 + 2] = c.b; R[(v + j) * 3] = m.metalness; R[(v + j) * 3 + 1] = m.roughness; R[(v + j) * 3 + 2] = a.color ? a.color.getX(j) : 1; } if (g.index) for (let j = 0; j < g.index.count; j++) I[i++] = g.index.getX(j) + v; else for (let j = 0; j < n; j++) I[i++] = v + j; v += n; }
      const G = new THREE.BufferGeometry(); for (const [q, A] of [['position', P], ['normal', N], ['color', C], ['aMR', R]]) G.setAttribute(q, new THREE.BufferAttribute(A, 3)); G.setAttribute('aRole', new THREE.BufferAttribute(O, 1)); let J = I; if (/^OW/.test(p.name)) { const low = q => P[q * 3 + 1] < -7.3 && P[q * 3] > -2.4; J = []; for (let q = 0; q < I.length; q += 3) if (!low(I[q])) J.push(I[q], I[q + 1], I[q + 2]); J = new Uint32Array(J); } G.setIndex(new THREE.BufferAttribute(J, 1)); const M = new THREE.Mesh(G); M.name = '#' + k; p.add(M); }
  }
  return scene;
}
// 塗装: むら・擦れ・隙間の陰・ふちの照り返しを計算で足す
export const PAINT = { detail: { value: 1 } };
export function bodyMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1 }), U = { flash: { value: 0 }, fcol: { value: new THREE.Color(1, .5, .3) }, heat: { value: 0 }, air: { value: new THREE.Vector4(0, -1, 0, 0) }, detail: PAINT.detail, pal: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) } }; m.userData.U = U;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMR;attribute float aRole;uniform vec4 pal[6];varying vec3 vMR,vOb;varying vec4 vPal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=position;vMR=aMR;vPal=pal[int(aRole+.5)];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vMR,vOb;varying vec4 vPal;uniform float flash,heat,detail;uniform vec4 air;uniform vec3 fcol;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=vMR.y;float wn=.5,sc=0.,gr=0.;if(detail>.5){wn=n3(vOb*1.1)*.6+n3(vOb*4.3)*.4;sc=smoothstep(.72,.80,n3(vOb*vec3(2.4,10.,2.4)))*.6+smoothstep(.78,.84,n3(vOb*vec3(14.,3.,14.)))*.4;gr=(1.-smoothstep(.35,.85,vMR.z))*(.4+.6*n3(vOb*2.7));}
roughnessFactor=clamp(roughnessFactor+(wn-.5)*.34-sc*.16+gr*.22,.07,1.);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=vMR.x;if(vPal.a>.5){diffuseColor.rgb=vPal.rgb;}diffuseColor.rgb*=.86+.28*wn;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.035,sc*.35);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.36,.30)+vec3(.008,.006,.004),gr*.65);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
float ao=vMR.z;reflectedLight.indirectDiffuse*=ao*ao;reflectedLight.indirectSpecular*=mix(ao*ao,1.,.08);reflectedLight.directDiffuse*=mix(1.,ao,.55);reflectedLight.directSpecular*=mix(1.,ao,.6);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=fcol*flash*(.10+fr*.9);if(air.w>.01){float aq=max(dot(normal,normalize((viewMatrix*vec4(air.xyz,0.)).xyz)),0.);totalEmissiveRadiance+=mix(vec3(1.,.16,.02),vec3(1.,.55,.2),aq*aq)*air.w*pow(aq,3.6)*(.35+n3(vOb*1.6));}if(heat>.01){float bm=smoothstep(.64,.80,n3(vOb*.75+4.)),cr=pow(1.-abs(2.*n3(vOb*3.4)-1.),22.);diffuseColor.rgb*=1.-min(.8,heat*2.2)*bm;totalEmissiveRadiance+=vec3(1.,.25,.05)*heat*cr*bm*3.5;}`);
  }; return m;
}
const SEG = [['armU', 'armL'], ['armL', 'hand'], ['arm2U', 'arm2L'], ['arm2L', 'hand2'], ['legU', 'legL'], ['legL', 'legM'], ['legL', 'foot'], ['legM', 'foot'], ['leg2U', 'leg2L'], ['leg2L', 'foot2']];
export class Rig {
  constructor(name, tpl, meta) {
    const scene = tpl.clone(true); this.tpl = tpl; this.name = name; this.meta = meta; this.g = new THREE.Group(); this.g.add(scene); this.n = {}; this.body = bodyMat(); this.glowM = new THREE.MeshBasicMaterial({ vertexColors: true }); this.eyeM = new THREE.MeshBasicMaterial({ vertexColors: true }); this.power = 1; this.eyes = 1; this.eyeCol = null; this.p = MECHS[name]?.p ; if (meta.src) meta.hinges = { ...meta.hinges };
    scene.traverse(o => { if (o.name && !o.isMesh) this.n[o.name] = o; if (o.isMesh) { const k = o.name.slice(1).replace(/_\d+$/, ''); o.material = k === 'body' ? this.body : k === 'eye' ? this.eyeM : this.glowM; o.castShadow = k === 'body'; o.receiveShadow = k === 'body'; o.frustumCulled = false; } });
    this.rest = {}; this.dir = {}; this.par = {}; for (const k in meta.bones) { this.rest[k] = cp(meta.bones[k][0]); this.par[k] = meta.bones[k][1]; }
    this.rd = {}; this.len = {}; for (const s of 'RL') { for (const [a, b] of SEG) if (this.rest[a + s] && this.rest[b + s] && !(a === 'legL' && b === 'foot' && this.rest['legM' + s])) { const d = this.rest[b + s].clone().sub(this.rest[a + s]); this.len[a + s] = d.length(); this.rd[a + s] = d.normalize(); }
      const q = s === 'L' ? 1 : -1; if (this.rest['hand' + s]) this.rd['hand' + s] = this.p['arm' + s] === 'mozu' ? new V(q * .2, 1, .06).normalize() : this.p['arm' + s] === 'yodaka' ? new V(0, -1, .05).normalize() : this.p['arm' + s] === 'hebikui' ? new V(0, 0, 1) : this.p['arm' + s] === 'haya' ? (s === 'R' ? new V(0, 0, 1) : new V(-.0217, .6365, .7709).normalize()) : this.p['arm' + s] === 'mimizuku' ? new V(0, -.1, 1).normalize() : new V(0, 1, 0); if (this.rest['hand2' + s]) this.rd['hand2' + s] = new V(-q * .1, .42, .9).normalize(); }
    for (const k in this.rd) this.dir[k] = this.rd[k].clone(); this.w = {}; for (const k in this.rest) this.w[k] = new Q();
    this.feet = []; for (const [a, b, m, f] of [['legU', 'legL', 'legM', 'foot'], ['leg2U', 'leg2L', '', 'foot2']]) for (const s of 'RL') if (this.rest[a + s]) { const has = m && this.rest[m + s], end = has ? this.rest[m + s] : this.rest[f + s], h = this.rest[a + s], k = this.rest[b + s], ax = end.clone().sub(h).normalize(), pole = k.clone().sub(h); pole.addScaledVector(ax, -pole.dot(ax)).normalize(); this.feet.push({ s, U: a + s, L: b + s, M: has ? m + s : null, F: f + s, id: (a === 'leg2U' ? '2' : '') + s, home: this.rest[f + s].clone(), pole }); }
    this.hinges = Object.entries(meta.hinges).map(([k, h]) => { const p = cp(h.pivot), b = h.at || this.rest[h.bone], src = h.src || name, K = h.keys.map(e => { const rq = cq(e[1]); return { p: p.clone().applyQuaternion(rq).add(cp(e[0])).sub(b), q: rq }; }); return { o: this.n[k], K, src, id: k.split('HAY_')[1], w: src === 'haya' && K.length === 3, grp: src === 'mimizuku' && /_(002|005|008|011|026|027|028|029)$/.test(k) ? 'b' : 'a' }; }).filter(h => h.o);
    if (meta.reach > .05) { const W = this.hinges.filter(h => h.w), at = (c, s) => W.find(h => h.id === c + s); for (const s of 'RL') for (const [x, y, f] of [['X', 'Y', 'F'], ['Q', 'Z', 'G']]) { const a = at(x, s), b = at(y, s); if (!a || !b) continue; const z0 = a.K[2].p.z, z1 = b.K[2].p.z, L = b.K[2].p.distanceTo(a.K[2].p); for (const h of W) if ((h.id[0] === f || h.id[0] === y) && h.id[1] === s) h.K[2].p.z += meta.reach * clamp((h.K[2].p.z - z0) / (z1 - z0), 0, 1); a.str = meta.reach / L; } }
    this.bits = Object.keys(meta.bits).sort().map((k, i) => { const m = {}; for (const f in meta.bits[k]) m[f] = { p: cp(meta.bits[k][f][0]), q: cq(meta.bits[k][f][1]) }; return { o: this.n[k], m, i, p: m[1].p.clone(), q: m[1].q.clone(), kick: 0, age: 1 }; });
    this.knives = Object.keys(this.n).filter(k => k.startsWith('KNIFE')).map(k => this.n[k]); this.msl = Object.keys(this.n).filter(k => k.startsWith('MSL_')).map(k => this.n[k]);
    this.segs = Object.keys(meta.segs || {}).map((_, i) => this.n['SEG' + i]).filter(Boolean); if (this.segs.length) this.mkWire(); this.wheels = Object.entries(meta.wheels || {}).map(([k, w]) => ({ o: this.n[k], r: w[0], ax: w[1], steer: w[2], k: w[3], x: 0, side: /R\d*$/.test(k) ? -1 : 1 })).filter(w => w.o); for (const w of this.wheels) w.o.rotation.order = 'YXZ'; this.tracks = (meta.tracks || []).map(t => this.mkTrack(t)); this.hullOn = !this.feet.length; this.orate = {}; this.tw = 0; this.ext = this.extTo = 0; this.bitMode = 'mantle'; this.open = 0; this.openTo = 0; this.wing = 0; this.wingTo = 0; this.wingR = 9;   // 翼: 0=たたむ 1=開く 2=前に閉じて盾
     this.openB = 0; this.openBTo = 0; this.torso = { yaw: 0, pitch: 0, roll: 0, y: 0, x: 0, z: 0, hy: 0, hr: 0, hz: 0 }; this.tt = {}; this.hd = { yaw: 0, pitch: 0 }; this.gun = { yaw: 0, pitch: 0 }; this.spin = 0; this.ring = 0; this.flash = 0; this.heat = 0; this.pelvis0 = this.n.pelvis.position.clone(); this.showOW(1); this.opens = null; this.paint(MECHS[name]?.paint);
  }
  // 塗り替え。空の色はもとのまま。c = {main, sub, accent, pale, glow}
  paint(c) { const P = this.body.userData.U.pal.value, col = new THREE.Color(); [null, 'main', 'sub', 'accent', 'pale', 'sub'].forEach((k, i) => { const v = k && c?.[k]; if (!v) return P[i].set(0, 0, 0, 0); col.set(v); const q = i === 5 ? .6 : 1; P[i].set(col.r * q, col.g * q, col.b * q, 1); }); this.glowC = c?.glow ? new THREE.Color(c.glow) : null; for (const m of [this.glowM, this.eyeM]) { m.vertexColors = !this.glowC; m.needsUpdate = true; } this._scan = undefined; }
  // ハヤブサの羽は60枚以上あるので、戦うときは1つの形にまとめて描く（羽ごとの動きは骨として渡す）
  skin() {
    if (this.sk) return this; this.sk = 1; const ids = Object.keys(this.n).filter(k => k.includes('H_HAY_')); if (!ids.length) return this; const T = this.tpl, C = T.userData.sk ||= {}, own = {};
    for (const k of ids) for (const m of [...this.n[k].children]) if (m.isMesh && m.name[0] === '#') { (own[m.name] ||= []).push([ids.indexOf(k), m.geometry]); m.removeFromParent(); }
    const sk = new THREE.Skeleton(ids.map(k => this.n[k]), ids.map(() => new M4()));
    for (const k in own) { const g = C[k] ||= mergeGeometries(own[k].map(([i, q]) => { const c = new THREE.BufferGeometry(); for (const a in q.attributes) c.setAttribute(a, q.attributes[a]); c.setIndex(q.index); const n = q.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let j = 0; j < n; j++) { I[j * 4] = i; W[j * 4] = 1; } c.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); c.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return c; }));
      const o = new THREE.SkinnedMesh(g, k === '#body' ? this.body : k === '#eye' ? this.eyeM : this.glowM); o.name = k; o.castShadow = o.receiveShadow = k === '#body'; o.frustumCulled = false; this.g.add(o); o.bind(sk, new M4()); }
    return this;
  }
  get vis() { return this.g.visible; }
  showOW(i) { this.ow = i; for (const k of [1, 2, 3]) if (this.n['OW' + k]) this.n['OW' + k].visible = k === i; if (this.p.armR === 'suzume' && this.n.WPN) this.n.WPN.visible = i === 0; }
  shadow(on) { if (this._sh === on) return; this._sh = on; this.g.traverse(o => { if (o.isMesh) o.castShadow = on && o.material === this.body; }); }
  update(dt, pose = {}, rate = 14) {
    const t = this.torso, T = Object.assign(this.tt, { yaw: 0, pitch: 0, roll: 0, y: 0, x: 0, z: 0, hy: 0, hr: 0, hz: 0 }, pose.torso), k = damp(rate, dt); for (const a in t) t[a] += (T[a] - t[a]) * k;
    const H = pose.head || {}, kh = damp(9, dt); this.hd.yaw += ((H.yaw || 0) - this.hd.yaw) * kh; this.hd.pitch += ((H.pitch || 0) - this.hd.pitch) * kh;
    this.n.pelvis.position.set(this.pelvis0.x + t.x, this.pelvis0.y + t.y, this.pelvis0.z + t.z); this.n.pelvis.rotation.set(t.pitch * .45, t.yaw * .3 + t.hy, t.roll * .5 + t.hr); this.n.torso.rotation.set(t.pitch * .55, t.yaw * .7 - t.hy * 1.9, t.roll * .5 - t.hr * 1.5); this.n.head.rotation.set(-t.pitch * .6 + this.hd.pitch, -t.yaw * .8 + this.hd.yaw + t.hy * .9, -t.roll * .7); if (this.hullOn) { const u = pose.hull || {}, p = this.n.pelvis; p.position.set(this.pelvis0.x, this.pelvis0.y + (u.y || 0), this.pelvis0.z); p.rotation.set(u.p || 0, 0, u.r || 0); this.n.torso.rotation.x = t.pitch * .8 - (u.p || 0); this.n.torso.rotation.z = t.roll * .8 - (u.r || 0); this.n.torso.rotation.y += t.yaw * .3 + t.hy * 1.9; } if (pose.hip) { this.n.pelvis.rotation.order = 'YXZ'; this.n.pelvis.rotation.y += pose.hip; this.n.torso.rotation.order = 'YXZ'; this.n.torso.rotation.y -= pose.hip; } if (pose.tw) { this.n.torso.rotation.y += pose.tw; this.n.head.rotation.y -= pose.tw * (pose.twHead ?? 1); } const h0 = this.head0 ||= this.n.head.position.clone(); this.n.head.position.z = h0.z + t.hz;
    if (this.n.gun) { const g = pose.gun || {}; this.gun.yaw += ((g.yaw || 0) - this.gun.yaw) * kh; this.gun.pitch += ((g.pitch || 0) - this.gun.pitch) * kh; this.n.gun.rotation.set(this.gun.pitch, this.gun.yaw, 0, 'YXZ'); }
    const a = new V(), q = new Q(), ik = pose.legs;
    if (ik) this.legs(ik);
    for (const key in this.dir) {
      const leg = key.startsWith('leg'); if (!(leg && ik)) { const want = pose[key]; a.copy(this.rd[key]); if (want) a.set(...want).normalize(); this.dir[key].lerp(a, damp(rate, dt)).normalize(); }
      const w = this.w[key]; w.setFromUnitVectors(this.rd[key], this.dir[key]);
      if (pose.spin && key.startsWith('hand')) { const f = this.dir[key.replace('hand2', 'arm2L').replace(/^hand([RL])/, 'armL$1')], s = key.endsWith('L') ? 1 : -1, ph = (key.startsWith('hand2') ? Math.PI : 0) + (s > 0 ? 0 : Math.PI); w.premultiply(q.setFromAxisAngle(f, s * this.spin + ph)); }
      if (/^(armU|arm2U|legU|leg2U)/.test(key)) this.n[key].quaternion.copy(w); else this.n[key].quaternion.copy(q.copy(this.w[this.par[key]]).invert().multiply(w));
    }
    for (const f of this.feet) { q.copy(this.n.pelvis.quaternion).multiply(this.w[f.M || f.L]).invert(); const tp = ik?.[f.id]?.[3]; if (tp) q.multiply(new Q().setFromAxisAngle(new V(1, 0, 0), tp)); this.n[f.F].quaternion.copy(q); }
    if (pose.spin) this.spin += dt * 26;
    const ko = damp(9, dt); if (this.opens) for (const k in this.openT) this.opens[k] = (this.opens[k] || 0) + (this.openT[k] - (this.opens[k] || 0)) * (this.orate[k] ? damp(this.orate[k], dt) : ko); this.open += (this.openTo - this.open) * ko; this.openB += (this.openBTo - this.openB) * ko;
    this.wing += (this.wingTo - this.wing) * damp(this.wingR, dt); for (const h of this.hinges) { if (h.w) { const x = clamp(this.wing, 0, 2), i = Math.min(1, x | 0), f = x - i; h.o.position.lerpVectors(h.K[i].p, h.K[i + 1].p, f); h.o.quaternion.copy(h.K[i].q).slerp(h.K[i + 1].q, f); if (h.str) h.o.scale.z = 1 + h.str * Math.max(0, x - 1); continue; } const n = h.K.length - 1, op = this.opens ? this.opens[h.src] || 0 : this.open, x = clamp(h.grp === 'b' ? Math.max(this.openB, op) : op, 0, 1) * n, i = Math.min(n - 1, x | 0), f = x - i; h.o.position.lerpVectors(h.K[i].p, h.K[i + 1].p, f); h.o.quaternion.copy(h.K[i].q).slerp(h.K[i + 1].q, f); }
    if (this.segs.length) this.whip(dt); if (this.bits.length) this.moveBits(dt);
    this.flash = Math.max(0, this.flash - dt * 6); const U = this.body.userData.U; U.flash.value = this.flash * .55; U.heat.value = this.heat; const gc = this.glowC, gk = 1.9 * this.power * (1 + this.flash * .5); gc ? this.glowM.color.copy(gc).multiplyScalar(gk) : this.glowM.color.setScalar(gk); const e = 1.35 * this.eyes; if (this.eyeCol) this.eyeM.color.setRGB(...this.eyeCol).multiplyScalar(e); else if (gc) this.eyeM.color.copy(gc).multiplyScalar(e); else this.eyeM.color.setScalar(e);
    if (this.scan !== this._scan) { this._scan = this.scan; this.eyeM.vertexColors = !this.scan && !gc; this.eyeM.needsUpdate = true; } if (this.scan) this.eyeM.color.setRGB(1.9 * this.eyes, .06, .04);
  }
  // 履帯: 転輪の外周をたどる道にコマを並べ、走った分だけ送る
  mkTrack(t) {
    const pts = [], th = .13; for (const [y, z, r] of t.c) for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; pts.push([-y + Math.cos(a) * (r + th), z + Math.sin(a) * (r + th)]); }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, H = [...half(pts), ...half(pts.reverse())];   // 反時計回り（下を後ろ→前）
    const S = [0]; for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = S[S.length - 1], N = Math.round(L / .56), pl = L / N, w = t.w;
    const bx = (sx, sy, sz, x, y, z, c, m, ro, role = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed().translate(x, y, z), n = g.attributes.position.count; g.deleteAttribute('uv'); const C = new Float32Array(n * 3), R = new Float32Array(n * 3); for (let i = 0; i < n; i++) { C.set(c, i * 3); R.set([m, ro, .85], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMR', new THREE.BufferAttribute(R, 3)); g.setAttribute('aRole', new THREE.BufferAttribute(new Float32Array(n).fill(role), 1)); return g; }, dk = [.045, .047, .052], st = [.30, .30, .31];
    const g = mergeGeometries([bx(w * 1.96, .13, pl * .80, 0, 0, 0, dk, .7, .55), bx(w * .62, .10, pl * .62, -w * .62, -.10, 0, [.018, .018, .02], .1, .8), bx(w * .62, .10, pl * .62, w * .62, -.10, 0, [.018, .018, .02], .1, .8), bx(w * 1.9, .15, .09, 0, -.10, pl * .28, st, 1, .4), bx(.14, .30, pl * .5, 0, .18, 0, st, 1, .4), bx(.16, .17, pl * .98, -w * .92, .01, 0, st, 1, .38), bx(.16, .17, pl * .98, w * .92, .01, 0, st, 1, .38)]);
    const m = new THREE.InstancedMesh(g, this.body, N); m.name = '#body'; m.userData.own = 1; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.copy(cp([t.x, 0, 0])).sub(this.rest.pelvis); this.n.pelvis.add(m); const k = { m, H, S, L, N, pl, s: 0, side: t.side === 'R' ? -1 : 1 }; this.layTrack(k); return k;
  }
  layTrack(k) { const M = new M4(), q = new Q(), X = new V(1, 0, 0), p = new V(); let j = 0; for (let i = 0; i < k.N; i++) { const s = ((i * k.pl + k.s) % k.L + k.L) % k.L; if (s < k.S[j]) j = 0; while (k.S[j + 1] < s) j++; const a = k.H[j], b = k.H[(j + 1) % k.H.length], f = (s - k.S[j]) / (k.S[j + 1] - k.S[j] || 1); p.set(0, a[1] + (b[1] - a[1]) * f, a[0] + (b[0] - a[0]) * f); q.setFromAxisAngle(X, -Math.atan2(b[1] - a[1], b[0] - a[0])); k.m.setMatrixAt(i, M.compose(p, q, ONE)); } k.m.instanceMatrix.needsUpdate = true; }
  roll(dt, v, w, steer, fan = 1) {   // v=前進の速さ w=車体の旋回の速さ
    for (const o of this.wheels) { if (o.ax === 'z') { o.x += dt * o.k * fan; o.o.rotation.y = o.x; continue; } const c = v - o.side * w * 3; o.x += c / o.r * dt; o.o.rotation.x = o.x % (Math.PI * 2); if (o.steer) o.o.rotation.y = steer; }
    for (const k of this.tracks) { const d = (v - k.side * w * 3) * dt; if (Math.abs(d) > 1e-4) { k.s = (k.s - d) % k.L; this.layTrack(k); } }
  }
  // 蛇腹剣: 節は手の向きを少しずつ遅れて追う。伸ばすほど遅れが大きくなり、鞭のようにしなる
  mkWire() { const g = new THREE.CylinderGeometry(.11, .11, 1, 7).rotateX(Math.PI / 2).translate(0, 0, .5), m = new THREE.MeshStandardMaterial({ color: '#8a8f96', metalness: 1, roughness: .35, emissive: '#ff7a20', emissiveIntensity: 1.1 }); this.wires = this.segs.map(() => { const w = new THREE.Mesh(g, m); w.name = 'wire'; w.visible = false; w.frustumCulled = false; this.n.handL.add(w); return w; }); this.segD = this.segs.map(() => new V(0, 0, 1)); this.segP = new V(); }
  whip(dt) {
    const h = this.n.handL, q = new Q(), iq = new Q(), D = new V(), p = new V(0, 0, .55), l = new V(), t = new V(), Z = new V(0, 0, 1); this.ext += (this.extTo - this.ext) * damp(this.extTo > this.ext ? 17 : 11, dt); const k = this.ext, free = k > .04; h.updateWorldMatrix(true, false); h.getWorldQuaternion(q); iq.copy(q).invert(); D.copy(Z).applyQuaternion(q); this.wt = (this.wt || 0) + dt;
    this.segs.forEach((s, i) => { const d = this.segD[i]; d.lerp(i ? this.segD[i - 1] : D, free ? damp(this.stiff || 34, dt) : 1).normalize(); l.copy(d).applyQuaternion(iq); if (free && this.screw) { const a = this.wt * 30 - i * .95; l.x += Math.cos(a) * .34 * this.screw * k; l.y += Math.sin(a) * .34 * this.screw * k; l.normalize(); } t.copy(p); p.addScaledVector(l, i ? 1 + k * 2.75 : 1 + k * 1.2); s.position.copy(p); s.quaternion.setFromUnitVectors(Z, l); if (this.screw && free) s.quaternion.multiply(q.setFromAxisAngle(Z, this.wt * 26 * this.screw)); const w = this.wires[i]; w.visible = free; if (free) { w.position.copy(t); w.quaternion.setFromUnitVectors(Z, l); w.scale.set(1, 1, t.distanceTo(p)); } });
  }
  // 足首の行き先（機体座標）から、ももとすねの向きを逆算する
  legs(ik) {
    const P = this.n.pelvis, pi = P.quaternion.clone().invert(), hip = new V(), tg = new V(), ax = new V(), pole = new V(), kn = new V();
    for (const f of this.feet) {
      const w = ik[f.id] || f.home.toArray(); tg.set(w[0], w[1], w[2]).sub(P.position).applyQuaternion(pi); hip.copy(this.rest[f.U]).sub(this.rest.pelvis);
      if (f.M) { const d = this.dir[f.M].copy(this.rd[f.M]); d.z += clamp((w[2] - f.home.z) * .05, -.25, .25); d.normalize(); tg.addScaledVector(d, -this.len[f.M]); }
      const A = this.len[f.U], B = this.len[f.L]; ax.copy(tg).sub(hip); const D = clamp(ax.length(), Math.abs(A - B) + .05, (A + B) * .998); ax.normalize(); const c = (A * A + D * D - B * B) / (2 * A * D), h = Math.sqrt(Math.max(0, 1 - c * c)) * A; pole.copy(f.pole).addScaledVector(ax, -f.pole.dot(ax)).normalize();
      kn.copy(ax).multiplyScalar(c * A).addScaledVector(pole, h); this.dir[f.U].copy(kn).normalize(); this.dir[f.L].copy(ax).multiplyScalar(D).sub(kn).normalize();
    }
  }
  rel(bone) { this.g.updateMatrixWorld(true); return new M4().copy(this.g.matrixWorld).invert().multiply(this.n[bone].matrixWorld).multiply(new M4().makeTranslation(...this.rest[bone].clone().negate().toArray())); }
  world(bone, off, out = new V()) { if (!this.n[bone]) { const p = this.pelvis0, o = off || [0, 0, 0]; off = /^foot/.test(bone) ? [(/R$/.test(bone) ? -2.7 : 2.7) + o[0], .4 - p.y + o[1], 1 + o[2]] : off; bone = 'pelvis'; }   // 足のない脚は車体の下を足もととみなす
    this.n[bone].updateWorldMatrix(true, false); return out.set(...(off || [0, 0, 0])).applyMatrix4(this.n[bone].matrixWorld); }
  moveBits(dt) {
    const mode = this.bitMode, B = mode === 'mantle' ? this.rel('torso') : mode === 'sword' ? this.rel('handR') : null, f = { mantle: 1, laser: 57, ring: 90, sword: 130 }[mode], of = this.meta.off, hk = this.meta.hk, dy = hk ? hk.dy : 0, m = new M4(), s = new V(), p = new V(), q = new Q(), RC = new V(.4, 10.2, 6.6), rz = new Q(); const ly = B ? 0 : dy; this.ring += dt * 1.1; this.bt = (this.bt || 0) + dt;
    for (const b of this.bits) {
      p.copy(b.m[f].p); q.copy(b.m[f].q); if (of && mode === 'mantle') { if (of.d) p.add(of.d); else { p.sub(of.c).applyQuaternion(of.rot).add(of.to); q.premultiply(of.rot); } } else if (hk && mode === 'sword') p.add(hk.d); if (B) { m.compose(p, q, ONE).premultiply(B).decompose(p, q, s); }
      if (mode === 'laser') { p.y += Math.sin(this.bt * 3 + b.i * 1.7) * .25; p.z -= b.kick * 2.2; } if (mode === 'ring') { rz.setFromAxisAngle(new V(0, 0, 1), this.ring); p.sub(RC).applyQuaternion(rz).add(RC); q.premultiply(rz); }
      p.y += ly; b.kick = Math.max(0, b.kick - dt * 6); if (b.mode !== mode) { b.mode = mode; b.age = 0; b.lock = false; } b.age += dt; const far = b.p.distanceTo(p), r = (mode === 'mantle' ? 9 : 17) + b.age * 40; if (B && !b.lock && b.age > .16 && (far < .8 || b.age > .3)) b.lock = true; if (b.lock) { b.p.copy(p); b.q.copy(q); } else { b.p.lerp(p, damp(far < .5 && b.age > .3 ? 90 : r, dt)); b.q.slerp(q, damp(far < .5 && b.age > .3 ? 90 : r, dt)); } b.o.position.copy(b.p); b.o.quaternion.copy(b.q);
    }
  }
}
