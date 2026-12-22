// RUNO Uponibesh (উপনিবেশ): a war for land on a map of 20 hex territories in 4 regions. Pure rules: no screen, no network.
// Each turn: drop your new soldiers on one of your lands, then attack next-door enemy lands with dice as long as you like.
// Win by holding the whole map (quick: 14 lands), or hold the most land when the rounds run out. 2 to 4 players, everyone for themselves.
export function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const COLS = 5, ROWS = 4, LANDS = COLS * ROWS;
export const NAMES = ['মেঘচর', 'নীলগাঁও', 'শালবন', 'ঝাউপাড়া', 'সোনাদ্বীপ', 'কাশবন', 'বাঁশঘাট', 'তালতলা', 'বালুচর', 'মোহনা', 'টিলাপুর', 'পাথরঘাটা', 'হিজলতলা', 'লালমাটি', 'শঙ্খপুর', 'ঝর্নাপাড়', 'চাঁদপাহাড়', 'কেয়াবন', 'নোনাজল', 'প্রবালপুর'];
export const REGION = [...Array(LANDS).keys()].map(i => { const r = Math.floor(i / COLS), c = i % COLS; return r < 2 ? (c < 3 ? 0 : 1) : (c < 2 ? 2 : 3); });
export const REGIONS = [{ name: 'উত্তর চর', bonus: 3 }, { name: 'পূর্ব বন', bonus: 2 }, { name: 'পাহাড়ি দেশ', bonus: 2 }, { name: 'দক্ষিণ সাগরপাড়', bonus: 3 }];
export const ADJ = [...Array(LANDS).keys()].map(i => { const r = Math.floor(i / COLS), c = i % COLS, o = r % 2;
  const d = [[0, -1], [0, 1], [-1, o - 1], [-1, o], [1, o - 1], [1, o]]; return d.map(([a, b]) => [r + a, c + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < ROWS && b < COLS).map(([a, b]) => a * COLS + b); });
export const RULES = { classic: { rounds: 20, goal: LANDS, extra: 8 }, quick: { rounds: 10, goal: 15, extra: 5 } };

export class Game {
  constructor({ n = 2, rnd = Math.random, rules = 'classic' } = {}) {
    n = Math.max(2, Math.min(4, n | 0)); const R = RULES[rules] || RULES.classic;
    Object.assign(this, { n, rnd, rules, round: 1, rounds: R.rounds, goal: R.goal, over: false, winner: -1, winners: [], gained: 0, prize: 0, phase: 'drop',
      own: Array(LANDS).fill(-1), army: Array(LANDS).fill(1), out: Array(n).fill(false), fresh: 0, attacks: 0, won: Array(n).fill(0), lost: Array(n).fill(0), last: null, die: 0 });
    const deck = [...Array(LANDS).keys()]; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    deck.forEach((t, k) => { this.own[t] = k % n; });
    const each = Math.round(R.extra * 2 / n) + 4; // extra soldiers per player on top of 1 per land
    for (let p = 0; p < n; p++) { const mine = this.lands(p); for (let k = 0; k < each; k++) this.army[mine[Math.floor(rnd() * mine.length)]]++; }
    this.turn = Math.floor(rnd() * n); this.first = this.turn; this.fresh = this.income(this.turn);
  }
  lands(p) { return [...Array(LANDS).keys()].filter(t => this.own[t] === p); }
  regionsOf(p) { return REGIONS.map((_, r) => r).filter(r => REGION.every((g, t) => g !== r || this.own[t] === p)); }
  income(p) { return Math.max(3, Math.floor(this.lands(p).length / 3)) + this.regionsOf(p).reduce((s, r) => s + REGIONS[r].bonus, 0); }
  soldiers(p) { return this.lands(p).reduce((s, t) => s + this.army[t], 0); }
  canAttack(a, b) { return this.own[a] === this.turn && this.own[b] !== this.turn && this.army[a] >= 2 && ADJ[a].includes(b); }
  moves() {
    if (this.over) return []; const p = this.turn;
    if (this.phase === 'drop') return this.lands(p).map(at => ({ t: 'drop', at }));
    const out = [{ t: 'end' }]; for (const a of this.lands(p)) if (this.army[a] >= 2) for (const b of ADJ[a]) if (this.own[b] !== p) out.push({ t: 'attack', from: a, to: b });
    return out;
  }
  act(p, a) {
    if (this.over || p !== this.turn || !a) return false;
    if (a.t === 'drop') {
      if (this.phase !== 'drop' || this.own[a.at] !== p) return false;
      const n = this.fresh; this.army[a.at] += n; this.fresh = 0; this.phase = 'war'; this.attacks = 0;
      this.last = { p, t: 'drop', at: a.at, n }; return { t: 'drop', at: a.at, n };
    }
    if (a.t === 'attack') {
      if (this.phase !== 'war' || !this.canAttack(a.from, a.to) || this.attacks >= 60) return false;
      const d = this.own[a.to], roll = k => [...Array(k)].map(() => 1 + Math.floor(this.rnd() * 6)).sort((x, y) => y - x);
      const att = roll(Math.min(3, this.army[a.from] - 1)), def = roll(Math.min(2, this.army[a.to]));
      let la = 0, ld = 0; for (let i = 0; i < Math.min(att.length, def.length); i++) { if (att[i] > def[i]) ld++; else la++; }
      this.army[a.from] -= la; this.army[a.to] -= ld; this.lost[p] += la; this.lost[d] += ld; this.attacks++;
      const res = { t: 'attack', from: a.from, to: a.to, att, def, la, ld, die: att[0], who: d };
      if (this.army[a.to] <= 0) { const move = this.army[a.from] - 1; this.own[a.to] = p; this.army[a.to] = move; this.army[a.from] = 1; this.won[p]++; res.took = true; res.move = move;
        if (!this.lands(d).length) { this.out[d] = true; res.knocked = d; }
        const r = REGION[a.to]; if (this.regionsOf(p).includes(r)) res.region = r; }
      this.die = att[0]; this.last = { p, ...res };
      if (this.lands(p).length >= this.goal || this.out.filter(x => !x).length === 1) { this.finish(); res.end = true; }
      return res;
    }
    if (a.t === 'end') {
      if (this.phase !== 'war') return false; this.last = { p, t: 'end' };
      let q = p; do { q = (q + 1) % this.n; if (q === this.first) this.round++; } while (this.out[q]);
      if (this.round > this.rounds) { this.finish(); return { t: 'end', end: true }; }
      this.turn = q; this.phase = 'drop'; this.fresh = this.income(q); return { t: 'end', next: q, fresh: this.fresh };
    }
    return false;
  }
  finish() {
    this.phase = 'over'; this.over = true; const live = [...Array(this.n).keys()];
    const key = p => this.lands(p).length * 1000 + this.soldiers(p), best = Math.max(...live.map(key));
    this.winners = live.filter(p => key(p) === best); this.winner = this.winners[0]; this.turn = this.winner;
    this.gained = 30 + this.lands(this.winner).length * 5; this.prize = this.gained;
  }
  snapshot() { const { rnd, ...s } = this; return JSON.parse(JSON.stringify(s)); }
  static fromSnapshot(s, rnd = Math.random) { const g = Object.create(Game.prototype); Object.assign(g, JSON.parse(JSON.stringify(s)), { rnd }); return g; }
}
export const viewFor = g => g.snapshot();
export const adopt = s => Game.fromSnapshot(s);
export function legal(g, p) { return g.over || p !== g.turn ? [] : g.moves(); }
// bots: drop on the border land with the best target, attack when the odds are good, finish regions first
export function think(g, rnd = Math.random) {
  if (g.over) return null; const p = g.turn;
  const enemyNext = t => ADJ[t].filter(b => g.own[b] !== p);
  const regionGain = b => { const r = REGION[b]; return REGION.every((x, t) => x !== r || t === b || g.own[t] === p) ? REGIONS[r].bonus * 2 : 0; };
  if (g.phase === 'drop') {
    let best = null, s = -Infinity;
    for (const t of g.lands(p)) { const en = enemyNext(t); if (!en.length) continue; const weak = Math.min(...en.map(b => g.army[b])), v = (g.army[t] + g.fresh) / weak + Math.max(...en.map(regionGain)) * .3 + rnd() * .2; if (v > s) { s = v; best = t; } }
    return { t: 'drop', at: best ?? g.lands(p)[0] };
  }
  let best = null, s = 1.15 + (g.round > g.rounds - 3 ? -.3 : 0);
  for (const a of g.lands(p)) { if (g.army[a] < 3) continue; for (const b of enemyNext(a)) { const v = (g.army[a] - 1) / g.army[b] + regionGain(b) * .1 + (g.lands(g.own[b]).length === 1 ? .5 : 0) + rnd() * .05; if (v > s) { s = v; best = { t: 'attack', from: a, to: b }; } } }
  return best || { t: 'end' };
}
export function applyMove(g, p, a) { if (!a || !['drop', 'attack', 'end'].includes(a.t)) return false; return g.act(p, a); }
export function sanitize(m) { const t = String(m?.t || ''), I = v => Math.max(0, Math.min(LANDS - 1, v | 0));
  if (t === 'drop') return { t, at: I(m.at) }; if (t === 'attack') return { t, from: I(m.from), to: I(m.to) }; if (t === 'end') return { t }; return null; }
export function waitFor(g, a, res) { if (a.t === 'deal') return 1500; if (a.t === 'attack') return 1500 + (res?.took ? 500 : 0); return 800; }
export const GAME = { id: 'uponibesh', min: 2, max: 4, modes: [2, 3, 4], mode: 2 };
export const VARIANTS = ['classic', 'quick'];
export const create = ({ n, rnd, rules }) => new Game({ n, rnd, rules });
