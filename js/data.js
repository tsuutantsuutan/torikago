// 機体データ。数字はここだけ直せばよい（dev/balance.mjs で勝率を測れる）
//  st=よろけ値 / heavy=重い攻撃（モズの回転ガードを破る） / cd=再使用までの秒
export const MECHS = {
  kasasagi: { name: 'カササギ', cost: 300, code: 'KSG-01', role: 'ビット射撃・防壁', hp: 1630, spd: 30, turn: 5, poise: 42, r: 3.6, h: 16, color: '#35e0cf',
    beats: ['suzume', 'mimizuku'], loses: ['mozu', 'yodaka'], why: '円環の防壁が実弾もレール砲も止める。鈍いスズメをビットで削れる',
    laser: { dmg: 17, n: 8, cd: 1.7, speed: 240, st: 7 }, sword: { dmg: 175, wind: .58, rec: .42, end: .64, range: 21, cd: 1.1, st: 90 }, wave: { dmg: 230, wind: .95, rec: .45, end: .68, cd: 13, speed: 130, st: 100 }, guard: { arc: 1.25, drain: 13, per: .10, move: .5 },
    keys: { a: 'ビットレーザー', b: 'バスターソード', q: '円環防壁（押し続け）', e: '光刃波' } },
  suzume: { name: 'スズメ', cost: 350, code: 'SZM-20', role: '規格外武器・重装甲', hp: 1980, spd: 22, turn: 2.6, poise: 105, r: 4.2, h: 14, color: '#ff9a3c',
    beats: ['mozu', 'yodaka'], loses: ['kasasagi', 'mimizuku'], why: '厚い装甲は速い連撃でよろけない。レール砲と大杭は回転ガードを破る',
    rail: { dmg: 215, wind: .75, rec: .38, end: .6, cd: 2.3, speed: 430, st: 100 }, pile: { dmg: 290, wind: .44, rec: .55, end: .85, rush: 64, range: 14, cd: 4.5, st: 120 }, gat: { dmg: 8.5, rate: .07, speed: 260, st: 3, drain: 9 }, bash: { dmg: 64, wind: .24, rec: .24, end: .42, range: 13, cd: 1.2, st: 110 }, missile: { dmg: 21, n: 8, cd: 9, speed: 75, st: 12 }, guard: { arc: 1.1, drain: 9, per: .08, move: .45, cut: .3 },
    keys: { a: '規格外武器を撃つ', b: '盾で殴る', q: '盾を構える（押し続け）', e: '肩ミサイル', r: '武器を替える（1・2・3）' } },
  mozu: { name: 'モズ', cost: 250, code: 'MOZ-44', role: '四刀・超高速格闘', hp: 1270, spd: 40, turn: 7, poise: 34, r: 3.9, h: 17, color: '#b6ff3a',
    beats: ['kasasagi', 'yodaka'], loses: ['suzume', 'mimizuku'], why: '回転ガードでレーザーを切り裂いて近づける。刀は防壁をすり抜ける',
    combo: { dmg: [28, 28, 34, 76], wind: [.15, .11, .15, .29], act: .08, rec: .13, end: .48, range: 15, st: 24 }, knife: { dmg: 24, n: 3, cd: 1.6, speed: 160, st: 12 }, vulcan: { dmg: 3.6, rate: .07, speed: 230, st: 1.5, drain: 8 }, rush: { dmg: 15, n: 9, speed: 98, cd: 11, st: 20 }, guard: { arc: 1.45, drain: 15, per: 0, shot: .5, move: .85, tick: 8 },
    keys: { a: '四刀連撃（連打）', b: '投げナイフ', q: '回転ガード（押し続け）', e: '百舌の早贄（突進乱舞）', r: '胸バルカン（押し続け）' } },
  yodaka: { name: 'ヨダカ', cost: 300, code: 'YDK-13', role: '飛翔・鉤縄・奇襲', hp: 1500, spd: 34, turn: 6, poise: 46, r: 3.8, h: 16.5, color: '#ffb347',
    beats: ['kasasagi', 'mimizuku'], loses: ['suzume', 'mozu'], why: '鉤縄は防壁の横から相手を引きずり出す。砲撃機には空から降りる',
    combo: { dmg: [27, 27, 54], wind: [.17, .14, .28], act: .09, rec: .15, end: .48, range: 14.5, st: 15 }, hook: { dmg: 80, cd: 3.6, speed: 215, st: 0, wind: .24 }, feather: { dmg: 19, air: 11, n: 5, cd: 1.5, cdAir: .36, speed: 175, st: 7 }, dive: { dmg: 225, wind: .5, cd: 12, range: 13, st: 120, h: 27 }, stoop: { dmg: 105, wind: .12, cd: 2.4, range: 12, st: 70, h: 17 }, fly: { climb: 26, glide: 11, h: 13, max: 46, up: 36, down: 42, move: 2.15, crash: 115, hurt: 110 },
    keys: { a: '爪の三連撃（飛んでいる間は羽根弾）', b: '鉤縄で引き寄せ（飛んでいる間は急降下）', q: '飛ぶ・上昇（離すと滑空、C で下降）', e: '夜鷹落とし', r: '羽根弾' } },
  mimizuku: { name: 'ミミズク', cost: 350, code: 'MMZ-09', role: '四脚砲撃・全身ミサイル', hp: 1580, spd: 21, turn: 3.4, poise: 80, r: 5, h: 14, color: '#ff6a3c',
    beats: ['suzume', 'mozu'], loses: ['kasasagi', 'yodaka'], why: '射程と火力で鈍い相手を外から崩す。踏みつけで刀も寄せつけない',
    snipe: { dmg: 74, wind: .46, rec: .28, end: .44, cd: 1.8, speed: 420, st: 60 }, stomp: { dmg: 64, wind: .3, rec: .3, end: .5, cd: 2.1, range: 16.5, st: 110 }, missile: { dmg: 13, n: 24, cd: 12, speed: 70, st: 8 }, seeker: { dmg: 20, n: 4, cd: 4.5, speed: 85, st: 9 }, siege: { drain: 5, cut: .62, st: .35 },
    keys: { a: '肩の長距離砲', b: '踏みつけ（全方位）', q: '四脚固定（押し続け。硬くなり連射が速い）', e: '全身ミサイル', r: '小型誘導弾' } },
  haya: { name: 'ハヤブサ', cost: 350, code: 'HYB-00', role: '光線銃・光の剣・翼の盾', hp: 1610, spd: 35, turn: 5.8, poise: 54, r: 3.8, h: 19, color: '#ffd83a',
    beats: ['kasasagi', 'yodaka'], loses: ['suzume', 'mimizuku'], why: '翼で受けて突風で押し返し、すばやく斬りこむ。大砲の重い一撃は受けきれない',
    rifle: { dmg: 62, wind: .15, rec: .12, end: .28, cd: .9, speed: 340, st: 30 }, combo: { dmg: [31, 31, 66], wind: [.18, .15, .27], act: .09, rec: .14, end: .46, range: 15.5, st: 24 }, vulcan: { dmg: 3.2, rate: .06, speed: 230, st: 1.2, drain: 9 }, burst: { dmg: 40, wind: .40, end: .30, range: 15, st: 60, cd: 18, last: 8, spd: 1.3, pow: 1.15, load: .6 },
    guard: { arc: 1.45, drain: 9, per: .06, move: .7, cut: .16 }, flap: { dmg: 26, gain: .9, max: 110, wind: .08, end: .34, range: 17, st: 64, push: 62, cd: 1.2 },
    fly: { climb: 17, glide: 6, h: 13, max: 40, up: 38, down: 42, move: 1.6, crash: 120, hurt: 80 }, stoop: { dmg: 120, wind: .14, cd: 2.6, range: 13, st: 80, h: 18 },
    keys: { a: '光線銃', b: '光の剣（連打。飛んでいる間は急降下斬り）', q: '翼の盾（押し続け。離すと突風で反撃。全開放中は飛ぶ）', e: '全開放（8秒間、速く強くなり空も飛べる）', r: '頭部機関砲（押し続け）' } },
};
export const OW = { 1: { key: 'rail', name: '長嘴（レール砲）' }, 2: { key: 'pile', name: '破城杭（パイル）' }, 3: { key: 'gat', name: '嵐籠（三連ガトリング）' } };
// 戦場: R=半径 cover=[x, z, 半径, 高さ] 見た目は maps.js
export const MAPS = {
  cage: { name: '鳥籠', note: '夕暮れの檻。標準の広さ', R: 105, cover: [[38, 30, 6, 13], [-38, -30, 6, 13], [-46, 36, 5, 13], [46, -36, 5, 13], [0, 62, 5, 13], [0, -62, 5, 13]] },
  rain: { name: '夜雨の屋上', note: '濡れた床に街明かり。遮蔽物が多い', R: 110, cover: [[30, 0, 6, 16], [-30, 0, 6, 16], [55, 48, 7, 20], [-55, -48, 7, 20], [-55, 48, 5, 10], [55, -48, 5, 10], [0, 70, 6, 14], [0, -70, 6, 14]] },
  desert: { name: '砂海の残骸', note: '真昼の砂漠。広くて射撃向き', R: 135, cover: [[48, 40, 7, 18], [-52, -34, 8, 22], [-60, 52, 6, 12], [66, -44, 6, 12], [6, 88, 7, 16], [-8, -88, 7, 16]] },
  snow: { name: '氷原の工廠', note: '吹雪とオーロラ。狭くて格闘向き', R: 92, cover: [[34, 34, 5.5, 15], [-34, 34, 5.5, 15], [34, -34, 5.5, 15], [-34, -34, 5.5, 15]] },
};
// 拠点戦の戦場。cover は半分だけ書き、180度回した位置にも置く（どちらの陣営も同じ条件になる）
const HALF = [[46, -36, 8, 26], [-42, -54, 9, 36], [0, -100, 11, 30], [60, -106, 9, 22], [-62, -118, 10, 40], [116, -94, 8, 24], [156, -56, 9, 32], [-106, -72, 11, 30], [-158, -34, 10, 36], [74, -6, 6, 12], [-24, -26, 5, 9], [150, -122, 9, 18], [-122, -142, 8, 20], [36, -148, 7, 14], [-36, -148, 7, 14], [92, -62, 4.5, 8], [196, -20, 9, 28]];
export const ZONES = {
  ruins: { name: '巣跡の街', note: '檻の外に広がる廃都。高い建物の陰を縫って拠点へ', R: 232, base: [[0, -192], [0, 192]], pts: [['A', -112, 42], ['B', 0, 0], ['C', 112, -42]], cover: [...HALF, ...HALF.map(([x, z, r, h]) => [-x, -z, r, h]), [0, 0, 3, 30], [-112, 42, 3, 30], [112, -42, 3, 30]] },
};
// 拠点戦のルール。power=各軍の戦力（0 で負け） cost は機体ごと（落ちると戦力から引かれる）
export const RULE = { power: 5000, limit: 420, hp: 1.4, r: 25, cap: 6, drain: 4, respawn: 7, safe: 3, baseR: 44, heal: .10, lock: 88, keep: 125, cruise: 1.85 };
// 巨大ボス戦。脚を両方壊すと崩れ落ちて胸の炉が開く
export const RAIDS = {
  hearth: { name: '火床', note: '檻の底に沈んだ製鉄所。防壁は熱波をさえぎるが、突進で砕かれる', R: 158, cover: [[62, 44, 8, 30], [-62, 44, 8, 30], [0, 92, 9, 34], [98, -26, 8, 28], [-98, -26, 8, 28], [54, -92, 9, 32], [-54, -92, 9, 32], [112, 74, 7, 24], [-112, 74, 7, 24]],
    b: { id: 'hikui', name: '火喰', kind: '歩行要塞', kana: 'ヒクイ', tall: 82, ph: ['出力上昇', '炉心暴走'], core: '炉', open: '炉が開いた　撃ち込め！', big: '熱波', warn: '熱波が来る　防壁のかげへ', tip: '炉に撃ち込めば熱波を止められる', brief: '歩く要塞「火喰」を力を合わせて落とす。脚を両方壊すと崩れ落ち、胸の炉がむき出しになる。', how: [['bleg', '両脚を壊す', '崩れて炉が開く'], ['btur', '砲座を壊す', '砲撃が止まる'], ['bhead', 'とさかを壊す', '熱線が消える']], fire: ['#ff7a28', '#ffc060', '#ffb060'], dust: '#5e4e46' } },
  dome: { name: '月の温室', note: '夜の水鏡に沈む巨大な温室。石の柱が光をさえぎる', R: 150, cover: [[46, 58, 7, 34], [-46, 58, 7, 34], [84, 8, 7, 34], [-84, 8, 7, 34], [46, -58, 7, 34], [-46, -58, 7, 34], [0, 104, 7.5, 34], [104, -58, 7, 34], [-104, -58, 7, 34]], q: { boss: 50000, leg: 4000, tur: 5200, head: 7000, need: 2700, knee: 2.4 },
    b: { id: 'kujaku', name: '孔雀', kind: '千眼の巨人', kana: 'クジャク', tall: 108, ph: ['開眼', '千眼解放'], core: '集光器', open: '集光器が開いた　撃ち込め！', big: '千眼一閃', warn: '千の目が光る　柱のかげへ', tip: '胸の集光器に撃ち込めば止められる', brief: '扇を背負った巨人「孔雀」を力を合わせて落とす。脚を両方壊すとひざをつき、胸の集光器が開く。扇を壊すほど光の数が減る。', how: [['bleg', '両脚を壊す', 'ひざをつき胸が開く'], ['btur', '左右の扇を壊す', '光の目が減る'], ['bhead', '仮面を割る', '大きくよろける']], fire: ['#3affc0', '#d8fff0', '#7affd8'], dust: '#3e5660' } },
  wreck: { name: '船の墓場', note: '干上がった海に並ぶ廃船。船首と積み荷が盾になるが、暴走で砕かれる', R: 164, cover: [[70, 40, 8.5, 32], [-70, 40, 8.5, 32], [0, 100, 9, 34], [98, -34, 8.5, 30], [-98, -34, 8.5, 30], [62, -88, 9, 32], [-62, -88, 9, 32], [116, 82, 7.5, 26], [-116, 82, 7.5, 26]], q: { boss: 46000, leg: 2700, tur: 3600, head: 7600, need: 2900, knee: 1.5 },
    b: { id: 'gunkan', name: '軍艦鳥', kind: '六脚の艦', kana: 'グンカンドリ', tall: 86, ph: ['戦闘増速', '総員狂乱'], core: '赤い袋', open: '袋が落ちてきた　撃ち込め！', big: '大爆鳴', warn: '袋がふくらむ　廃船のかげへ', tip: '赤い袋に撃ち込めば止められる', brief: '六本脚の艦「軍艦鳥」を力を合わせて落とす。脚を3本折ると、腹の赤い袋ごと地面へ落ちる。脚の間へもぐるなら回転に注意。', how: [['bleg', '脚を3本折る', '腹の袋が落ちてくる'], ['btur', '砲と発射架を壊す', '砲撃が止まる'], ['bhead', '冠を壊す', '熱線が消える']], fire: ['#ff4a38', '#ffc8b0', '#ff8a70'], dust: '#6a665c' } },
};
export const RAID = { hp: 1.5, limit: 540, lives: 6, respawn: 6, safe: 3, boss: 54000, leg: 4300, tur: 3600, head: 8200, need: 2700, heal: .25, down: 11, dmg: [.8, 1.15, 2.1], gap: [1.15, .75, .3], bhp: [.82, 1, 1.25] };

// 変形部品の持ち主（部品だけで、機体としては出てこない）。数値は胴・腕の耐久などの計算に使う
for (const [k, v] of Object.entries({
  isuka: { name: 'イスカ', hp: 1700, turn: 4.6, poise: 50, r: 3.8, spd: 30, color: '#ff6a3c' }, hebikui: { name: 'ヘビクイワシ', hp: 1500, turn: 5, poise: 45, r: 3.8, spd: 32, color: '#ff8a3c' },
  kera: { name: 'キツツキ', hp: 1700, turn: 6.4, poise: 48, r: 4.2, spd: 34, color: '#ffb84a' }, ougi: { name: 'オウギワシ', hp: 2000, turn: 4.6, poise: 74, r: 4.4, spd: 31, color: '#ff8a3c' },
  kakko: { name: 'カッコウ', hp: 1700, turn: 5.4, poise: 50, r: 4.2, spd: 32, color: '#8affa0' }, pen: { name: 'ペンギン', hp: 1800, turn: 5.0, poise: 58, r: 4.2, spd: 33, color: '#6ac0ff' },
  raicho: { name: 'ライチョウ', hp: 2350, turn: 3.4, poise: 135, r: 5.2, spd: 26, color: '#ff5a3c' }, michi: { name: 'ミチバシリ', hp: 1400, turn: 4.4, poise: 46, r: 4.8, spd: 47, color: '#ffa03c' },
  sagi: { name: 'サギ', hp: 1520, turn: 7.6, poise: 38, r: 3.6, spd: 37, color: '#7cc8ff' }, nagi: { name: 'ミズナギドリ', hp: 1900, turn: 5.8, poise: 66, r: 5.0, spd: 42, color: '#4af0ff' },
  hashibiro: { name: 'ハシビロコウ', hp: 2050, turn: 3.6, poise: 88, r: 4.2, spd: 25, color: '#ffc04a' }, arisui: { name: 'アリスイ', hp: 1560, turn: 6.4, poise: 56, r: 3.9, spd: 34, color: '#7dff8a' } })) Object.defineProperty(MECHS, k, { value: { ...v, part: true, beats: [], loses: [] }, enumerable: false, configurable: true, writable: true });
export const FORM = { 1: { name: '大鋏：大剣', ic: 'sword' }, 2: { name: '大鋏：断ち鋏', ic: 'snip' }, 3: { name: '大鋏：レール砲', ic: 'rail' } };
