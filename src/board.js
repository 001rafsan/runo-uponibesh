// The Uponibesh map on the table: 20 hex lands on a painted sea, each in its owner's colour with a soldier and a count.
// Tap your land, then a glowing enemy land next door to attack. Red dice attack, white dice defend.
import { THREE, PI, V, INK, ink, lights, slab, piece, recolor, clock, hop, pulse, boardRoot, hit, sign, inkText, rr, die as makeDie } from './kit3d.js';
import { COLS, ROWS, LANDS, ADJ, REGION } from './engine.js';
import { L } from './scene.js';

export const COL = ['#e5233a', '#1f78e0', '#1a9c48', '#f2b705'];
const R = .6, HW = Math.sqrt(3) * R, W = 6.9, D = 5.1, ZOFF = -.25;
const pos = t => { const r = Math.floor(t / COLS), c = t % COLS; return V((c + (r % 2) * .5 - 2.25) * HW, .13, (r - 1.5) * 1.5 * R + ZOFF); };
const RCOL = ['#e7d6a2', '#cfe3b0', '#d9c6a8', '#bfe0e6'];
function paint(g, w, h) {
  const k = w / W; const sea = g.createLinearGradient(0, 0, 0, h); sea.addColorStop(0, '#2b8fc4'); sea.addColorStop(1, '#1c6fa3'); g.fillStyle = sea; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 4; for (let y = 30; y < h; y += 44) for (let x = (y / 44 % 2) * 40; x < w; x += 90) { g.beginPath(); g.arc(x, y, 14, PI * 1.1, PI * 1.9); g.stroke(); }
  for (let t = 0; t < LANDS; t++) { const p = pos(t); g.fillStyle = RCOL[REGION[t]]; g.beginPath(); for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; g.lineTo((p.x + W / 2 + Math.cos(a) * R * 1.12) * k, (p.z + D / 2 + Math.sin(a) * R * 1.12) * k); } g.closePath(); g.fill(); }
  g.save(); g.globalAlpha = .9; inkText(g, 'UPONIBESH', w / 2, (D - .3) * k, 52, '#ffe9a8'); g.restore();
  g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, w - 10, h - 10);
}
const light = c => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), .35).getHexString();
export function createBoard({ scene, camera }) {
  lights(scene);
  const root = boardRoot(scene, .25), C = clock(); slab(root, W, D, paint, { edge: '#123c57' });
  const hexGeo = new THREE.CylinderGeometry(R * .9, R * .95, .14, 6);
  const tiles = [], men = [], tags = [];
  for (let t = 0; t < LANDS; t++) {
    const g = new THREE.Group(), m = new THREE.Mesh(hexGeo, new THREE.MeshLambertMaterial({ color: '#ccc' })), o = new THREE.Mesh(hexGeo, ink); o.scale.set(1.05, 1.2, 1.05); g.add(o, m); g.userData.m = m.material;
    g.position.copy(pos(t)).setY(.2); root.add(g); tiles.push(g);
    const man = piece('#fff', 'pawn', { scale: .62 }); man.position.copy(pos(t)).add(V(-.17, .14, .05)); root.add(man); men.push(man);
    const tag = sign((x, w, h) => {}, { w: .42, h: .3, px: 128 }); tag.position.copy(pos(t)).add(V(.18, .5, 0)); root.add(tag); tags.push(tag);
  }
  const att = [0, 1, 2].map(i => { const d = makeDie(root, C, { size: .3, color: '#ffd5d5' }); d.mesh.position.set(-2.55 + i * .38, .3, 2.25); d.mesh.visible = false; return d; });
  const def = [0, 1].map(i => { const d = makeDie(root, C, { size: .3 }); d.mesh.position.set(1.95 + i * .38, .3, 2.25); d.mesh.visible = false; return d; });
  const shown = Array(LANDS).fill(null);
  function label(t, n, c) { const key = n + c; if (shown[t] === key) return; shown[t] = key; tags[t].userData.redraw((g, w, h) => { g.fillStyle = '#fff'; rr(g, 6, 6, w - 12, h - 12, 22); g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); inkText(g, String(n), w / 2, h / 2 + 2, 56, c); }); }
  let state = null, me = 0, on = false, sel = -1;
  function paintAll(G) { for (let t = 0; t < LANDS; t++) { const c = COL[G.own[t]] || '#999'; tiles[t].userData.m.color.set(light(c)); recolor(men[t], c); label(t, G.army[t], c); } }
  const mine = G => G && !G.over && G.turn === me;
  function glow() {
    const G = state; men.forEach(o => { o.userData.ring.visible = false; }); tiles.forEach(g => { g.position.y = .2; g.userData.m.emissive?.set('#000'); });
    if (!on || !mine(G)) return;
    if (G.phase === 'drop') { G.lands(me).forEach(t => { men[t].userData.ring.visible = true; }); return; }
    if (sel >= 0 && !G.canAttack(sel, ADJ[sel].find(b => G.own[b] !== me) ?? -1)) sel = -1;
    if (sel < 0) { G.lands(me).forEach(t => { if (G.army[t] >= 2 && ADJ[t].some(b => G.own[b] !== me)) men[t].userData.ring.visible = true; }); return; }
    tiles[sel].position.y = .3; men[sel].userData.ring.visible = true;
    ADJ[sel].forEach(b => { if (G.own[b] !== me) { men[b].userData.ring.visible = true; tiles[b].userData.m.emissive.set('#5a0000'); } });
  }
  return {
    root,
    async sync(G, viewer, { instant = false, res } = {}) {
      me = viewer;
      if (!instant && res && state) {
        if (res.t === 'drop') { label(res.at, G.army[res.at], COL[G.own[res.at]]); const o = men[res.at], b = o.position.clone(); await hop(C, o, b, { h: .45, dur: .35 }); }
        else if (res.t === 'attack') {
          const o = men[res.from], a = o.position.clone(), mid = a.clone().lerp(pos(res.to), .55).setY(a.y);
          await hop(C, o, mid, { h: .3, dur: .25 }); tiles[res.to].userData.m.emissive.set('#ff3b1f'); await C.wait(.15); tiles[res.to].userData.m.emissive.set('#000'); await hop(C, o, a, { h: .15, dur: .2 });
          if (res.took) { const g = tiles[res.to]; await C.tween(.3, e => { g.rotation.y = e * PI; }); g.rotation.y = 0; }
        }
      }
      state = G; paintAll(G); glow();
    },
    hilite(G, viewer, v) { me = viewer; state = G; on = v; if (!v) sel = -1; glow(); },
    pointer(type, { x, y, G, can, choose }) {
      if (!can || !on || !mine(G)) return type === 'move' ? '' : false;
      const t = hit(camera, tiles, x, y); if (type === 'move') return t >= 0 && (G.own[t] === me || (sel >= 0 && G.canAttack(sel, t))) ? 'pointer' : '';
      if (type !== 'down' || t < 0) return false;
      if (G.phase === 'drop') { if (G.own[t] === me) { choose({ t: 'drop', at: t }); return true; } return false; }
      if (sel >= 0 && G.canAttack(sel, t)) { choose({ t: 'attack', from: sel, to: t }); return true; }
      if (G.own[t] === me && G.army[t] >= 2) { sel = t; glow(); return true; }
      return false;
    },
    async roll(v, ms, p, res) {
      if (!res?.att) return; att.forEach((d, i) => { d.mesh.visible = i < res.att.length; }); def.forEach((d, i) => { d.mesh.visible = i < res.def.length; });
      await Promise.all([...res.att.map((x, i) => att[i].roll(x, ms)), ...res.def.map((x, i) => def[i].roll(x, ms))]);
    },
    show() {},
    screen(t) { const w = tiles[t].getWorldPosition(V(0, 0, 0)).project(camera); return [(w.x + 1) / 2 * innerWidth, (1 - w.y) / 2 * innerHeight]; },
    update(dt, T) { root.scale.setScalar(L.tall ? .93 : 1); root.position.z = L.tall ? -.5 : .25; C.update(dt); pulse(men, T); tags.forEach(s => s.quaternion.copy(camera.quaternion)); },
    clear() { on = false; sel = -1; glow(); },
  };
}
