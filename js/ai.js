import { MOVES, isShield } from './build.js';
// CPU の判断。lv: 0=やさしい 1=ふつう 2=つよい（反応の速さと正確さが変わる）
export class AI {
  constructor(i, lv = 2) { this.i = i; this.lv = lv; this.wait = 0; this.side = 1; this.sideT = 0; this.I = { mx: 0, mz: 0 }; this.mem = {}; }
  think(S, dt) {
    const I = this.I; this.wait -= dt; I.dash = false; if (I.pulse) { I.a = I.b = I.e = false; I.pulse = false; }
    if (this.wait > 0) return I; const R = S.rnd; this.wait = [.30, .19, .11][this.lv] * (.7 + R() * .6);
    const u = S.u[this.i]; if (u.hp <= 0) return I; if ((this.tw = (this.tw || 0) - .2) <= 0) { this.tw = 2.5; const L = S.foes(u); if (L.length > 1) { const sc = f => Math.hypot(f.x - u.x, f.z - u.z) + (u.d.beats.includes(f.k) ? -22 : u.d.loses.includes(f.k) ? 18 : 0) + f.hp / f.d.hp * 25 + S.u.filter(q => q !== u && q.team === u.team && q.hp > 0 && q.tgt === f.i).length * 16; u.tgt = L.reduce((a, b) => sc(b) < sc(a) ? b : a).i; } }
    const f = S.foe(u), d = Math.hypot(f.x - u.x, f.z - u.z), C = u.cd, miss = R() < [.35, .12, .03][this.lv]; this.sideT -= this.wait; if (this.sideT <= 0) { this.sideT = .7 + R() * 1.4; this.side = R() < .5 ? -1 : 1; }
    let n = 0, heavy = false; for (const s of S.shots) if (S.u[s.own].team !== u.team) { const L = Math.hypot(s.x - u.x, s.z - u.z), v = Math.hypot(s.vx, s.vz) || 1; if (((u.x - s.x) * s.vx + (u.z - s.z) * s.vz) / (L * v || 1) > .9 && L / v < .55) { n++; heavy ||= s.heavy; } }
    const fa = f.act?.name, swing = d < 26 && ['sword', 'combo', 'bash', 'stomp', 'cleave', 'snip', 'gyro', 'gust'].includes(fa) && !f.act.rec || d < 50 && ['ram', 'nitro', 'torpedo'].includes(fa) && f.act.on || d < 30 && ['bore', 'snatch'].includes(fa) && !f.act.hit && !f.act.rec || d < 20 && fa === 'pogo' && f.y > 4 && !f.act.done || d < 40 && fa === 'whip' && f.act.t > .2 && !f.act.rec || d < 46 && fa === 'maw' && !f.act.bit || d < 28 && fa === 'coil' && f.act.rel && !f.act.hit || (['pile', 'rush', 'dive'].includes(fa) && d < 55 && !f.act.done) && !(fa === 'pile' && f.act.t < .2), charge = (fa === 'rail' || fa === 'bolt') && f.act.t > .42 && f.act.t < .75 || fa === 'throat' && f.act.t > .4 && f.act.t < 1.2 || fa === 'wave' && f.act.t > .6 && f.act.t < .9 || fa === 'snipe' && f.act.t > .28 && f.act.t < .46 || fa === 'hook' && f.act.t < .3;
    I.a = I.b = I.e = I.q = I.dn = false; I.sw = 0; I.mx = this.side; I.mz = 0; const tap = k => { I[k] = true; I.pulse = true; }; const dodge = (z = -.4) => { I.dash = true; I.mx = this.side; I.mz = z; };
    if (miss) return I; if (u.d.custom || u.k === 'haya') return this.free(S, u, f, d, { n, heavy, swing, charge, fa, tap, dodge });
    if (u.k === 'kasasagi') {
      I.mz = f.k === 'mimizuku' ? (d > 34 ? 1 : 0) : d < 42 ? -.9 : d > 66 ? .8 : 0; const threat = n > 1 || heavy || charge || fa === 'gat';
      if (swing) { if (u.en > 25 && R() < .55) dodge(-.8); else if (d < 25 && !C.b) tap('b'); }
      else if (threat && u.en > 22) I.q = true;
      else if (d < 20 && !C.b && f.y < 9) tap('b');
      else if (!C.e && (f.guard || f.stun > 0 || f.act) && d < 60) tap('e');
      else if (!C.a && !(f.k === 'mozu' && f.guard)) tap('a');
      else if (d < 30 && u.en > 45 && f.k === 'mozu') dodge(-1);
    } else if (u.k === 'suzume') {
      I.mz = d > 60 ? .6 : d < 30 && f.k !== 'kasasagi' ? -.4 : f.k === 'kasasagi' ? .8 : f.k === 'mimizuku' ? .9 : 0; const want = f.k === 'kasasagi' ? (d < 48 && !C.pile ? 2 : C.rail > .6 || f.guard ? 3 : 1) : (f.guard || !C.rail ? 1 : d < 30 && !C.pile ? 2 : 3);
      if (fa === 'dive' && !f.act.hit && u.en > 15) I.q = true;
      else if (d < 16 && !C.b && !(f.inv > 0) && f.y < 9) tap('b');
      else if ((n > 2 || heavy || charge) && u.en > 25 && !(u.act?.name === 'gat')) { if ((heavy || charge) && u.en > 45) dodge(0); else I.q = true; }
      else if (!C.e && d > 22 && !f.guard) tap('e');
      else if (want !== u.ow && !u.act && !C.a) I.sw = want;
      else if (u.ow === 3) { I.a = u.en > 15 && (!f.guard || R() < .4) || (u.act?.name === 'gat' && u.en > 4); }
      else if (!C.a && !(u.ow === 2 && d > 50)) tap('a');
    } else if (u.k === 'yodaka') {
      I.mz = d > 15 ? 1 : .1; I.mx *= .7; const scary = f.k === 'suzume' || f.k === 'mozu';
      if (u.fly || u.y > 6) { if (u.y < 6 || !this.alt) this.alt = 14 + R() * 24; const go = u.en > 12; I.mz = d > 48 ? 1 : d < 24 ? -.2 : .35; I.mx = this.side; I.q = go && u.y < this.alt; I.dn = !go; if (u.fd > u.d.fly.crash * .5 && u.en > 35 && R() < [.1, .3, .5][this.lv]) dodge(-.6); if (u.act?.hit) { I.q = u.en > 40 && f.stun <= 0; I.dn = false; return I; } if (!C.st && d < 62) { I.dn = false; tap('b'); } else if (!C.r) tap('a'); }
      else if (swing && u.en > 22 && R() < .6) dodge(scary ? -.8 : .3);
      else if ((heavy || charge) && u.en > 24) { if (R() < .6) dodge(.4); else I.q = true; }
      else if (!C.e && d < 64 && d > 14 && (f.act || f.stun > 0 || f.siege || f.guard) && !(f.k === 'mozu' && f.guard)) tap('e');
      else if (!C.b && d > 14 && d < 78 && !(f.k === 'mozu' && f.guard) && (!['suzume', 'mozu'].includes(f.k) || R() < .25)) tap('b');
      else if (d < 19 && !C.a) I.a = true;
      else if (n > 1 && f.k === 'kasasagi' && u.en > 30) dodge(.9);
      else if (n > 2 && u.en > 35 && f.k !== 'kasasagi' || (d > 18 && u.en > 65 && R() < .75)) I.q = true;
      else if (!C.r && d > 20) I.sw = true;
      else if (d > 26 && u.en > 55) { I.dash = true; I.mx = this.side * .6; I.mz = 1; }
    } else if (u.k === 'mimizuku') {
      I.mz = d < 48 ? -1 : d > 82 ? .7 : 0; const close = f.k === 'yodaka' || f.k === 'mozu';
      if (d < 21 && !C.b && f.y < 9) tap('b');
      else if (swing && u.en > 24 && R() < .6) dodge(-.8);
      else if ((heavy || charge) && u.en > 30 && !u.siege && R() < .7) dodge(0);
      else if (!C.e && d > 20 && !f.guard) tap('e');
      else if (!C.a && !(f.k === 'kasasagi' && f.guard && R() < .7)) { I.q = d > (close ? 46 : 34) && u.en > 25; tap('a'); }
      else if (!C.r && !f.guard) I.sw = true;
      else if (d > (close ? 46 : 34) && u.en > 25) I.q = true;
      else if (d < 32 && u.en > 45) dodge(-1);
    } else {
      I.mz = d > 14 ? 1 : .2; I.mx *= d > 30 ? .55 : .8; if (f.y > 9) { if (!C.b) { tap('b'); return I; } I.sw = u.en > 25; I.mz = 0; return I; } const spin = n > 0 && !heavy || fa === 'gat' || fa === 'laser';
      if ((fa === 'hook' || fa === 'dive' && !f.act.hit) && u.en > 12) I.q = true;
      else if ((heavy || charge) && u.en > 20) dodge(.3);
      else if (swing && f.k !== 'mozu' && u.en > 22 && R() < .6) dodge(f.k === 'suzume' ? -.6 : .5);
      else if (f.guard && f.k === 'suzume' && d < 24) { dodge(.2); }
      else if (spin && u.en > 18 && d > 13) I.q = true;
      else if (!C.e && d < 62 && d > 12 && !(f.k === 'suzume' && f.guard)) tap('e');
      else if (d < 20 && !C.a) I.a = true;
      else if (!C.b && d > 22 && d < 80) tap('b');
      else if (d > 24 && u.en > 55) { I.dash = true; I.mx = this.side * .5; I.mz = 1; }
      else if (d > 24 && d < 60 && u.en > 40) I.sw = true;
    }
    return I;
  }
  // 組んだ機体: 付いている技の届く距離から、間合いと攻撃を決める
  free(S, u, f, d, { n, heavy, swing, charge, fa, tap, dodge }) {
    const I = this.I, R = S.rnd, D = u.d, M = D.m, g0 = M.q, C = u.cd, at = k => M[k] && MOVES[M[k]].rng, near = k => at(k) && (at(k)[1] <= 37 || M[k] === 'cross'), mel = [near('a'), near('b')].filter(Boolean).length, far = ['a', 'b'].some(k => at(k) && at(k)[1] > 60), want = mel && (!far || u.bst > 0 || g0 === 'wing' && ['mimizuku', 'suzume'].includes(f.k)) ? 13 : mel ? 34 : 52, g = M.q;
    I.mz = d > want + 14 ? 1 : d < want - 12 ? -.8 : d > want ? .4 : 0; if (want < 20) I.mx *= .6; const threat = n > 1 || heavy || charge || fa === 'gat', use = k => at(k) && !C[k] && d >= at(k)[0] && d <= at(k)[1] - 2 && (f.y < 9 || at(k)[1] > 30);
    if (D.fly && (u.fly || u.y > 6)) { if (u.y < 6 || !this.alt) this.alt = 14 + R() * 22; const go = u.en > 12; I.mz = d > 48 ? 1 : d < 24 ? -.2 : .35; I.q = go && u.y < this.alt && (g === 'fly' || u.bst > 0); I.dn = !go; if (u.fd > D.fly.crash * .5 && u.en > 35 && R() < [.1, .3, .5][this.lv]) dodge(-.6); if (u.act?.hit) { I.q = g === 'fly' && u.en > 40 && f.stun <= 0; I.dn = false; return I; } if (!C.st && d < 62) { I.dn = false; tap('b'); } else if (g === 'wing') { if ((heavy || charge) && u.en > 22) dodge(.4); I.q = false; I.dn = true; if (!C.a) tap('a'); } else if (D.feather ? !C.r : !C.a) tap('a'); return I; }
    if (u.act?.name === 'gat') { I.a = u.en > 4; return I; } if (u.act?.name === 'combo') { I[u.act.key || 'a'] = true; return I; }
    if (u.act?.name === 'pogo') { I[u.act.key === 'r' ? 'sw' : u.act.key] = u.act.n < 1 || d < 26; I.mz = 1; return I; } if (u.act?.name === 'gyro') { I.mz = d > 8 ? 1 : .2; return I; } if (u.act?.name === 'coil') { const t = u.act.t; if (!u.act.rel) { I[u.act.key === 'r' ? 'sw' : u.act.key] = d > 17 ? t < 1.7 : t < .5 + .6 * R(); I.mz = 1; } return I; }
    if (M.a === 'cross' && !u.act && !C.r && !swing) { const w = d > 32 ? 3 : f.guard || f.siege || f.act && !f.act.rec ? 2 : u.ow === 3 ? 1 : u.ow; if (w !== u.ow && R() < .55) { I.sw = w; return I; } }
    if (M.a === 'cross' && !C.a && !swing && (u.ow === 3 ? d > 20 && d < 80 : d < 30 && f.y < 9)) { tap('a'); return I; }
    const LK = ['b', 'r', 'e'].find(k => ['ram', 'nitro', 'pogo', 'gust', 'bore', 'snatch', 'brood', 'torpedo'].includes(M[k]) && !C[k]), LM = LK && M[LK]; if (LK && !C[LK] && !u.act && f.y < 8 && (LM === 'bore' || LM === 'snatch' ? d < 25 && (LM === 'bore' || f.guard || f.act || R() < .5) : LM === 'brood' ? d > 16 && d < 92 : LM === 'torpedo' ? d > 16 && d < 66 && (f.act || f.stun > 0 || R() < .35) : LM === 'gust' ? d < 22 && (n > 1 || mel === 0 || R() < .3) : LM === 'pogo' ? d > 12 && d < 50 : d > 14 && d < 52) && R() < .5) { if (LK === 'r') I.sw = true; else { tap(LK); if (LM === 'pogo') I.pulse = false; } return I; }
    if (D.loco === 'car' && !u.act && d > 14 && !swing) { I.mz = 1; I.mx *= .5; }
    if (g === 'wing' && u.bst > 1 && !C.st && !u.act && !heavy && !charge && d > 18 && d < 50 && u.en > 45 && (f.act || f.stun > 0 || R() < .35)) { I.q = true; return I; }   // 全開放中は跳び上がって急降下斬り
    if (g === 'wing' && !(u.bst > 0) && !C.q && u.en > 30 && (swing || threat || fa === 'rush') && R() < .9) { I.q = true; I.mz = 1; I.mx *= .5; return I; }
    if (g === 'wing' && (heavy || charge) && u.en > 24) { dodge(.8); return I; }
    if (swing && u.en > 22 && R() < .55) dodge(want < 20 ? .4 : -.8);
    else if (threat && u.en > 22 && (g === 'ring' || isShield(g) || g === 'spin' && !heavy && d > 13)) I.q = true;
    else if ((heavy || charge) && u.en > 24) dodge(.1);
    else if (use('e') && (f.act || f.stun > 0 || R() < .4)) tap('e');
    else if (M.a === 'ow' && !u.act && !C.a && R() < .5 && u.ow !== (d < 34 && !C.pile ? 2 : f.guard || !C.rail ? 1 : 3)) I.sw = d < 34 && !C.pile ? 2 : f.guard || !C.rail ? 1 : 3;
    else if (use('b') && (near('b') || R() < .6)) tap('b');
    else if (use('a') && M.a !== 'cross') { if (near('a') || M.a === 'ow') I.a = true; else tap('a'); if (g === 'siege' && M.a === 'snipe' && d > 36 && u.en > 25) I.q = true; }
    else if (M.r && M.r !== 'swap' && M.r !== 'morph' && use('r') && u.en > 25) I.sw = true;
    else if (g === 'fly' && d > 18 && u.en > 65 && R() < .7) I.q = true;
    else if (want < 20 && d > 26 && u.en > 55) { I.dash = true; I.mx = this.side * .5; I.mz = 1; }
    else if (want > 40 && d < 24 && u.en > 45) dodge(-1);
    return I;
  }
}
