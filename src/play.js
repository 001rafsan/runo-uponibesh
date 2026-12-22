// What RUNO Uponibesh shows: lands and soldiers, the round, new soldiers, regions held, and the end-turn button
import { REGIONS, NAMES, think } from './engine.js';
import { COL } from './board.js';
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
export default {
  tapRolls: false,
  badge: (G, p) => bn(G.lands(p).length),
  made: (G, p) => G.regionsOf(p).length > 0,
  color: (G, p) => COL[p],
  status(G, p, me, on) { if (G.out[p]) return 'বিদায়'; if (on && !G.over) return G.phase === 'drop' ? 'সৈন্য নামাচ্ছে' : 'আক্রমণ করছে'; return `${bn(G.soldiers(p))} সৈন্য`; },
  score(G, name, me) {
    const reg = G.regionsOf(me).map(r => REGIONS[r].name).join(', ');
    let h = `<b>রাউন্ড ${bn(Math.min(G.round, G.rounds))}/${bn(G.rounds)}</b> · তোমার ${bn(G.lands(me).length)}টা দেশ, ${bn(G.soldiers(me))} সৈন্য` + (reg ? `<br>পুরো অঞ্চল: ${reg}` : '') + `<br>জিততে: ${bn(G.goal)}টা দেশ`;
    if (!G.over && G.turn === me) h += G.phase === 'drop' ? `<br><b>${bn(G.fresh)}জন নতুন সৈন্য</b>: নিজের একটা দেশ ছোঁও` : '<br>নিজের দেশ (২+ সৈন্য) ছুঁয়ে পাশের শত্রু দেশ ছোঁও';
    return h;
  },
  buttons(G, me) {
    if (G.over || G.turn !== me) return [];
    if (G.phase === 'drop') return [{ label: 'সেরা জায়গায় বসাও', a: think(G), cls: 'alt' }];
    return [{ label: 'পালা শেষ', a: { t: 'end' }, cls: 'red' }];
  },
  botWait: () => 600,
  why: () => 'এখন তোমার পালা নয়',
  async show(ctx, p, a, res) {
    const { sfx } = ctx; if (!res) return;
    if (res.t === 'drop') { sfx.card(); ctx.say(p, `${bn(res.n)} সৈন্য ${NAMES[res.at]}-এ`, ''); }
    else if (res.t === 'attack') {
      sfx.hit(res.ld + 1);
      if (res.took) { sfx.special(); ctx.burst('দখল!', COL[p]); ctx.say(p, `${NAMES[res.to]} আমার!`, 'joy'); ctx.act(p, 'joy', .6); }
      else ctx.say(p, `${res.att.map(bn).join('-')} বনাম ${res.def.map(bn).join('-')}`, res.la > res.ld ? 'cry' : '');
      if (res.knocked != null) { sfx.boom(); ctx.say(res.knocked, 'সব দেশ হারালাম', 'cry'); ctx.act(res.knocked, 'cry', 1.2); }
      if (res.region != null) ctx.toast(`${REGIONS[res.region].name} পুরোটা দখলে: প্রতি পালায় +${bn(REGIONS[res.region].bonus)} সৈন্য`);
    }
    await ctx.sleep(120);
  },
  end(G) {
    const rows = [...Array(G.n).keys()].sort((a, b) => (G.lands(b).length * 1000 + G.soldiers(b)) - (G.lands(a).length * 1000 + G.soldiers(a))).map(p => [p, `${bn(G.lands(p).length)}টা দেশ`, `${bn(G.soldiers(p))} সৈন্য · ${bn(G.won[p])}টা দখল`]);
    return { rows, goal: G.lands(G.winner).length >= G.goal ? 'লক্ষ্যের দেশ দখল' : 'রাউন্ড শেষে সবচেয়ে বেশি দেশ' };
  },
};
