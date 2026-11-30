// Drawing only: world state in, pixels out. Top-down canvas art, all drawn
// in code — sand, grass, palms, the pool, the dark beacon — lit by a
// day/night wash with real light around fires and the relit beacon. The HUD
// is carved-wood plaques in the world's own style: three vitals top-left, a
// sun/moon dial top-centre, the 6-slot inventory along the bottom, and the
// crafting strip above it when open.

import { VIEW, WORLD, PALETTE, FONT, ITEMS, ITEM_LABEL, ITEM_SHORT, RECIPES, BEACON_COST, TIME } from './config.js';
import { ISLAND, POOL, BEACON, onIsland } from './world.js';
import { phaseAt, daylightAt } from './weather.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align = 'left', bold = false) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }
  function plaque(x, y, w, h) {
    ctx.fillStyle = 'rgba(46,32,19,0.92)'; rr(ctx, x + 3, y + 4, w, h, 10); ctx.fill();
    ctx.fillStyle = '#4a3520'; rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 10); ctx.stroke();
  }

  function drawWorld(state, cam) {
    const t = state.elapsed;
    // Sea, with slow moving light flecks.
    ctx.fillStyle = PALETTE.sea; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.seaDeep;
    for (let i = 0; i < 26; i += 1) {
      const x = ((i * 173 + Math.sin(t * 0.4 + i) * 22 - cam.x * 0.4) % (VIEW.width + 80) + VIEW.width + 80) % (VIEW.width + 80) - 40;
      const y = ((i * 269 - cam.y * 0.4) % (VIEW.height + 60) + VIEW.height + 60) % (VIEW.height + 60) - 30;
      ctx.fillRect(x, y, 34, 3);
    }
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Island: wet sand rim, dry sand, grass heart.
    const ell = (rx, ry, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(ISLAND.x, ISLAND.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
    ell(ISLAND.rx + 26, ISLAND.ry + 26, PALETTE.sandWet);
    ell(ISLAND.rx, ISLAND.ry, PALETTE.sand);
    ell(ISLAND.rx - 120, ISLAND.ry - 105, PALETTE.grass);
    ell(ISLAND.rx - 330, ISLAND.ry - 260, PALETTE.grassDark);
    // Headland rock under the beacon.
    ctx.fillStyle = PALETTE.rock; ctx.beginPath(); ctx.ellipse(BEACON.x, BEACON.y + 16, 150, 96, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.rockDark; ctx.beginPath(); ctx.ellipse(BEACON.x - 30, BEACON.y + 34, 90, 52, 0, 0, Math.PI * 2); ctx.fill();
    // Freshwater pool.
    ctx.fillStyle = PALETTE.pool; ctx.beginPath(); ctx.ellipse(POOL.x, POOL.y, POOL.r, POOL.r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(POOL.x - 22, POOL.y - 14, 34, 12, -0.4, 0, Math.PI * 2); ctx.fill();

    drawNodes(state, t);
    drawStructures(state, t);
    drawBeacon(state, t);
    drawCreatures(state, t);
    drawPlayer(state, t);
    ctx.restore();
  }

  function drawNodes(state, t) {
    for (const n of state.nodes) {
      const sway = Math.sin(t * 1.3 + n.sway) * 2;
      if (n.kind === 'berry') {
        ctx.fillStyle = '#3e6b34'; ctx.beginPath(); ctx.arc(n.x, n.y, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4c7d3e'; ctx.beginPath(); ctx.arc(n.x - 10, n.y - 8, 17, 0, Math.PI * 2); ctx.fill();
        if (n.amount > 0) { ctx.fillStyle = '#c9403d'; for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.arc(n.x - 14 + (i * 8) % 26, n.y - 10 + (i * 13) % 22, 4, 0, Math.PI * 2); ctx.fill(); } }
      } else if (n.kind === 'wood') {
        ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(0.5 + n.sway);
        ctx.fillStyle = n.amount > 0 ? '#9a7a52' : '#7d6242';
        ctx.fillRect(-24, -6, 48, 11); ctx.fillRect(-18, 6, 36, 9);
        ctx.restore();
      } else if (n.kind === 'frond') {
        ctx.strokeStyle = '#3f7a37'; ctx.lineWidth = 6;
        for (let i = 0; i < 5; i += 1) { const a = -0.5 + i * 0.45 + sway * 0.01; ctx.beginPath(); ctx.moveTo(n.x, n.y + 8); ctx.quadraticCurveTo(n.x + Math.cos(a) * 22, n.y - 20, n.x + Math.cos(a) * 34, n.y - 26 + Math.sin(a) * 10); ctx.stroke(); }
        ctx.fillStyle = '#6b4a2c'; ctx.fillRect(n.x - 4, n.y, 8, 20);
        if (n.amount <= 0) { ctx.fillStyle = 'rgba(60,50,30,0.5)'; ctx.beginPath(); ctx.arc(n.x, n.y - 8, 16, 0, Math.PI * 2); ctx.fill(); }
      } else if (n.kind === 'stone') {
        ctx.fillStyle = n.amount > 0 ? PALETTE.rock : '#7a7466';
        ctx.beginPath(); ctx.ellipse(n.x, n.y, 24, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PALETTE.rockDark; ctx.beginPath(); ctx.ellipse(n.x - 8, n.y - 5, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      } else if (n.kind === 'fish') {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(n.x, n.y, 16 + Math.sin(t * 2 + n.sway) * 3, 8, 0, 0, Math.PI * 2); ctx.stroke();
        if (n.amount > 0) { ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.ellipse(n.x, n.y, 8, 3.4, 0.4, 0, Math.PI * 2); ctx.fill(); }
      }
      if (n.amount <= 0) { ctx.fillStyle = 'rgba(40,30,15,0.35)'; ctx.beginPath(); ctx.arc(n.x, n.y, 5, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function drawStructures(state, t) {
    for (const s of state.structures) {
      if (s.type === 'campfire') {
        ctx.fillStyle = '#5d4a33'; ctx.beginPath(); ctx.arc(s.x, s.y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#4a3823'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(s.x - 14, s.y + 8); ctx.lineTo(s.x + 14, s.y - 4); ctx.moveTo(s.x - 14, s.y - 4); ctx.lineTo(s.x + 14, s.y + 8); ctx.stroke();
        if (s.fuel > 0) {
          const f = 1 + Math.sin(t * 11 + s.flicker) * 0.18;
          ctx.fillStyle = '#e86a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 8 * f, 9 * f, 15 * f, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f7b733'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 5 * f, 5 * f, 9 * f, 0, 0, Math.PI * 2); ctx.fill();
        } else { ctx.fillStyle = '#999'; ctx.beginPath(); ctx.arc(s.x, s.y - 4, 4, 0, Math.PI * 2); ctx.fill(); }
      } else if (s.type === 'shelter') {
        ctx.fillStyle = '#6f8f4f';
        ctx.beginPath(); ctx.moveTo(s.x - 30, s.y + 16); ctx.lineTo(s.x, s.y - 26); ctx.lineTo(s.x + 30, s.y + 16); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#57703c'; ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(s.x + i * 11, s.y + 14 - Math.abs(i) * 4); ctx.lineTo(s.x + i * 6, s.y - 18 + Math.abs(i) * 3); ctx.stroke(); }
        ctx.fillStyle = '#3c2c18'; ctx.beginPath(); ctx.moveTo(s.x - 11, s.y + 16); ctx.lineTo(s.x, s.y - 4); ctx.lineTo(s.x + 11, s.y + 16); ctx.closePath(); ctx.fill();
      }
    }
    if (state.ghost) {
      const g = state.ghost;
      ctx.save(); ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.arc(g.x, g.y, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffe9a8'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(g.type === 'campfire' ? 'CAMPFIRE HERE' : g.type.toUpperCase(), g.x, g.y - 40);
      ctx.restore();
    }
  }

  function drawBeacon(state, t) {
    const b = BEACON;
    ctx.fillStyle = '#ddd6c4'; ctx.fillRect(b.x - 13, b.y - 66, 26, 72);
    ctx.fillStyle = '#b8b09a'; ctx.fillRect(b.x - 18, b.y - 70, 36, 8);
    ctx.fillStyle = state.beaconLit ? '#ffd968' : '#2c3540';
    ctx.fillRect(b.x - 10, b.y - 96, 20, 26);
    ctx.strokeStyle = '#57503f'; ctx.lineWidth = 3; ctx.strokeRect(b.x - 10, b.y - 96, 20, 26);
    if (state.beaconLit) {
      const a = Math.sin(t * 0.7) * 0.85;
      ctx.save(); ctx.translate(b.x, b.y - 84); ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, 0, 330, 0);
      grad.addColorStop(0, 'rgba(255,220,120,0.5)'); grad.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330, -52); ctx.lineTo(330, 52); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  function drawCreatures(state, t) {
    for (const c of state.crabs) {
      ctx.fillStyle = '#c1503c';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(c.x - 12, c.y - 7, 5, 0, Math.PI * 2); ctx.arc(c.x + 12, c.y - 7, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a03e2e'; ctx.lineWidth = 2;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(c.x + s * 8, c.y + 3); ctx.lineTo(c.x + s * (13 + Math.sin(t * 6 + i) * 2), c.y + 8 + i * 3); ctx.stroke(); }
    }
    for (const h of state.hounds) {
      const a = Math.atan2(state.player.y - h.y, state.player.x - h.x);
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
      ctx.fillStyle = h.state === 'flee' ? 'rgba(24,22,34,0.75)' : '#181624';
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(22, -2, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-36, -7); ctx.lineTo(-34, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath(); ctx.arc(26, -5, 2.6, 0, Math.PI * 2); ctx.arc(26, 2, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(state, t) {
    const p = state.player;
    if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0 && state.screen === 'play') { /* blink */ }
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      // Keeper: oilskin coat, sou'wester hat, facing the way they last moved.
      ctx.fillStyle = '#c98f2e'; ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a87424'; ctx.beginPath(); ctx.arc(p.x, p.y, 15, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
      ctx.fillStyle = '#e8c97a'; ctx.beginPath(); ctx.ellipse(p.x + p.fx * 4, p.y + p.fy * 4 - 2, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2c18'; ctx.beginPath(); ctx.arc(p.x + p.fx * 6, p.y + p.fy * 6 - 2, 2.2, 0, Math.PI * 2); ctx.fill();
      if (state.hasSpear) {
        const sw = p.swing > 0 ? (0.32 - p.swing) / 0.32 * 1.9 - 0.6 : 0;
        const a = Math.atan2(p.fy, p.fx) + sw;
        ctx.strokeStyle = '#8a6134'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(a) * 6, p.y - Math.sin(a) * 6); ctx.lineTo(p.x + Math.cos(a) * 34, p.y + Math.sin(a) * 34); ctx.stroke();
        ctx.fillStyle = '#cfd4d8'; ctx.beginPath(); const tx = p.x + Math.cos(a) * 40, ty = p.y + Math.sin(a) * 40;
        ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(a - 0.4) * 10, ty - Math.sin(a - 0.4) * 10); ctx.lineTo(tx - Math.cos(a + 0.4) * 10, ty - Math.sin(a + 0.4) * 10); ctx.closePath(); ctx.fill();
      }
      if (p.sleeping) text('Z z', p.x + 14, p.y - 18, 16, '#dfe9ff', 'left', true);
    }
  }

  function drawLighting(state, cam) {
    const dl = daylightAt(state.tod);
    const dark = (1 - dl) * 0.78;
    if (dark > 0.02) {
      ctx.fillStyle = `rgba(8,12,38,${dark})`; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const s of state.structures) {
        if (s.type !== 'campfire' || s.fuel <= 0) continue;
        const x = s.x - cam.x, y = s.y - cam.y;
        const g = ctx.createRadialGradient(x, y, 10, x, y, 185);
        g.addColorStop(0, 'rgba(255,170,80,0.5)'); g.addColorStop(1, 'rgba(255,140,50,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 185, 0, Math.PI * 2); ctx.fill();
      }
      if (state.beaconLit) {
        const x = BEACON.x - cam.x, y = BEACON.y - 84 - cam.y;
        const g = ctx.createRadialGradient(x, y, 4, x, y, 120);
        g.addColorStop(0, 'rgba(255,225,140,0.65)'); g.addColorStop(1, 'rgba(255,225,140,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 120, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (state.weather.rain > 0.05) {
      ctx.strokeStyle = `rgba(190,215,235,${0.5 * state.weather.rain})`; ctx.lineWidth = 2;
      const t = state.elapsed;
      for (let i = 0; i < 70; i += 1) {
        const x = (i * 131 + ((t * 620) % 1400)) % (VIEW.width + 60) - 30;
        const y = (i * 197 + ((t * 880) % 900)) % (VIEW.height + 40) - 20;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 17); ctx.stroke();
      }
      if (state.weather.rain > 0.4) { ctx.fillStyle = `rgba(30,50,70,${(state.weather.rain - 0.4) * 0.22})`; ctx.fillRect(0, 0, VIEW.width, VIEW.height); }
    }
  }

  function vitalBar(x, y, label, value, color) {
    text(label, x, y + 15, 14, PALETTE.muted, 'left', true);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 74, y + 2, 148, 14, 6); ctx.fill();
    ctx.fillStyle = color; const w = Math.max(0, Math.min(148, value / 100 * 148));
    if (w > 2) { rr(ctx, x + 74, y + 2, w, 14, 6); ctx.fill(); }
    text(String(Math.max(0, Math.round(value))), x + 230, y + 15, 14, PALETTE.text, 'left', true);
  }

  function drawHud(state) {
    plaque(16, 14, 268, 92);
    vitalBar(28, 24, 'HEALTH', state.vitals.health, PALETTE.health);
    vitalBar(28, 50, 'HUNGER', state.vitals.hunger, PALETTE.hunger);
    vitalBar(28, 76, 'WARMTH', state.vitals.warmth, PALETTE.warmth);
    // Sun/moon dial + day counter.
    plaque(VIEW.width / 2 - 118, 14, 236, 62);
    const cx = VIEW.width / 2 - 82, cy = 45;
    ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();
    const frac = state.tod / TIME.cycle;
    const a = Math.PI * 0.85 + frac * Math.PI * 1.3;
    const day = phaseAt(state.tod) !== 'night';
    ctx.fillStyle = day ? '#ffd968' : '#dfe6f2';
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13, day ? 6 : 5, 0, Math.PI * 2); ctx.fill();
    const phaseLabel = { day: 'DAY', dusk: 'DUSK', night: 'NIGHT' }[phaseAt(state.tod)];
    text(`DAY ${state.day} · ${phaseLabel}`, cx + 30, 52, 21, PALETTE.text, 'left', true);
    // Score plaque.
    plaque(VIEW.width - 216, 14, 200, 62);
    text(`SCORE ${state.score}`, VIEW.width - 200, 52, 21, PALETTE.text, 'left', true);
    // Inventory: six carved slots, always visible.
    const iw = 74, gap = 8, total = iw * 6 + gap * 5, x0 = (VIEW.width - total) / 2, y0 = VIEW.height - 86;
    plaque(x0 - 12, y0 - 10, total + 24, 82);
    const icons = { wood: '#9a7a52', stone: '#a49a88', frond: '#4c8a3f', berry: '#c9403d', fish: '#cfd8dc', cooked: '#e08a3c' };
    ITEMS.forEach((item, i) => {
      const x = x0 + i * (iw + gap);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, x, y0, iw, 58, 8); ctx.fill();
      ctx.fillStyle = icons[item]; ctx.beginPath(); ctx.arc(x + iw / 2, y0 + 20, 11, 0, Math.PI * 2); ctx.fill();
      text(`${ITEM_SHORT[item]} ${state.inv[item]}`, x + iw / 2, y0 + 50, 13.5, PALETTE.text, 'center', true);
    });
    text('WASD move · E gather/use · Space swing · Q eat · 1/2/3 build · C recipes', VIEW.width / 2, VIEW.height - 6, 14, 'rgba(245,236,215,0.75)', 'center');
    if (state.banner.t > 0) {
      const a = Math.min(1, state.banner.t / 0.5);
      ctx.save(); ctx.globalAlpha = a;
      plaque(VIEW.width / 2 - 150, 92, 300, 58);
      text(state.banner.text, VIEW.width / 2, 122, 24, '#ffd968', 'center', true);
      if (state.banner.sub) text(state.banner.sub, VIEW.width / 2, 142, 13.5, PALETTE.muted, 'center');
      ctx.restore();
    }
    if (state.notice.t > 0) text(state.notice.text, VIEW.width / 2, 178, 17, '#ffe9a8', 'center', true);
    if (state.craftOpen) drawCraftStrip(state);
  }

  function drawCraftStrip(state) {
    const w = 1060, x = (VIEW.width - w) / 2, y = VIEW.height - 268;
    plaque(x, y, w, 168);
    text('CRAFTING — what answers the night (keys 1-3 build at your feet)', x + 20, y + 30, 19, '#ffd968', 'left', true);
    RECIPES.forEach((r, i) => {
      const cxp = x + 20 + i * 258, afford = Object.entries(r.cost).every(([k, n]) => state.inv[k] >= n);
      ctx.fillStyle = i === state.recipeIndex ? 'rgba(255,217,104,0.2)' : 'rgba(0,0,0,0.35)';
      rr(ctx, cxp, y + 44, 244, 108, 8); ctx.fill();
      if (i === state.recipeIndex) { ctx.strokeStyle = '#ffd968'; ctx.lineWidth = 2; rr(ctx, cxp, y + 44, 244, 108, 8); ctx.stroke(); }
      text(`${i + 1} · ${r.name}`, cxp + 12, y + 70, 18, PALETTE.text, 'left', true);
      const cost = Object.entries(r.cost).map(([k, n]) => `${ITEM_SHORT[k]} ${state.inv[k]}/${n}`).join('  ·  ');
      text(cost, cxp + 12, y + 94, 14.5, afford ? '#9ed08a' : '#e08a7a', 'left');
      text(r.id === 'spear' && state.hasSpear ? 'Already in hand.' : (afford ? 'Ready — press ' + (i + 1) + ' to build.' : 'Gather more first.'), cxp + 12, y + 118, 14, PALETTE.muted, 'left');
      text(r.hint.split('.')[0] + '.', cxp + 12, y + 140, 12.5, PALETTE.muted, 'left');
    });
    const bx = x + 20 + 3 * 258;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, bx, y + 44, 244, 108, 8); ctx.fill();
    text('★ Beacon Repair', bx + 12, y + 70, 18, '#ffd968', 'left', true);
    const bcost = Object.entries(BEACON_COST).map(([k, n]) => `${ITEM_SHORT[k]} ${state.inv[k]}/${n}`).join('  ·  ');
    text(bcost, bx + 12, y + 94, 14.5, PALETTE.muted, 'left');
    text(state.day >= 3 ? 'Day 3: press E at the beacon.' : `Locked until day 3 (now day ${state.day}).`, bx + 12, y + 118, 14, PALETTE.muted, 'left');
    text('Relight it to be rescued.', bx + 12, y + 140, 12.5, PALETTE.muted, 'left');
  }

  function drawPanel(state, title, lines, prompt) {
    ctx.fillStyle = 'rgba(10,16,24,0.45)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 640, h = 120 + lines.length * 30 + 60, x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
    plaque(x, y, w, h);
    text(title, VIEW.width / 2, y + 66, title.length > 24 ? 29 : 40, '#ffd968', 'center', true);
    lines.forEach((line, i) => text(line, VIEW.width / 2, y + 116 + i * 30, 18, PALETTE.text, 'center'));
    if (prompt) text(prompt, VIEW.width / 2, y + h - 26, 18, '#9ed08a', 'center', true);
  }

  function resultsLines(state) {
    return [
      `Days survived: ${state.daysSurvived}${state.beaconLit ? ' + the rescue dawn' : ''}`,
      `Gathered: ${state.gathered}   ·   Built: ${state.built}   ·   Hounds driven off: ${state.drivenOff}`,
      `Score: ${state.score}      Grade: ${state.grade}`,
    ];
  }

  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d2733'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const cam = {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2)),
    };
    drawWorld(state, cam);
    drawLighting(state, cam);
    drawHud(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(state, 'LASTLIGHT COVE', [
        'The beacon went dark, and the keeper stayed.',
        'Gather by day. Build before dusk. Keep to the firelight at night,',
        'when the Dusk Hounds come down from the trees.',
        'On day 3, relight the beacon — and be rescued.',
      ], 'Press Space or click to begin');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel(state, 'Paused', ['The island waits.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel(state, 'THE LIGHT WENT OUT', [state.overReason, ...resultsLines(state)], 'Press Space to try again');
    } else if (screen === SCREEN_WON) {
      drawPanel(state, 'RESCUED — THE BEACON BURNS', ['A sail answers on the dawn tide.', ...resultsLines(state)], 'Press Space to play again');
    }
  }

  return { draw };
}
