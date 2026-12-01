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

  function drawWorld(state, cam, vw, vh) {
    const t = state.elapsed;
    // Sea, with slow moving light flecks.
    ctx.fillStyle = PALETTE.sea; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = PALETTE.seaDeep;
    for (let i = 0; i < 26; i += 1) {
      const x = ((i * 173 + Math.sin(t * 0.4 + i) * 22 - cam.x * 0.4) % (vw + 80) + vw + 80) % (vw + 80) - 40;
      const y = ((i * 269 - cam.y * 0.4) % (vh + 60) + vh + 60) % (vh + 60) - 30;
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
        // Berry thicket: big, gold-ringed while it carries fruit, so a
        // gathering spot reads as a gathering spot at thumbnail size.
        ctx.fillStyle = '#3e6b34'; ctx.beginPath(); ctx.arc(n.x, n.y, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4c7d3e'; ctx.beginPath(); ctx.arc(n.x - 13, n.y - 11, 23, 0, Math.PI * 2); ctx.fill();
        if (n.amount > 0) {
          ctx.strokeStyle = '#ffd968'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(n.x, n.y, 42 + Math.sin(t * 3 + n.sway) * 2, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ff2e2e'; for (let i = 0; i < 6; i += 1) { ctx.beginPath(); ctx.arc(n.x - 19 + (i * 11) % 38, n.y - 15 + (i * 17) % 32, 6.5, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 6; i += 1) { ctx.beginPath(); ctx.arc(n.x - 21 + (i * 11) % 38, n.y - 17 + (i * 17) % 32, 2, 0, Math.PI * 2); ctx.fill(); }
        }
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
        // Stone ring first: a built fire must not read as a dropped match.
        ctx.fillStyle = '#8d8578';
        for (let i = 0; i < 9; i += 1) { const a = i / 9 * Math.PI * 2; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 30, s.y + Math.sin(a) * 24, 8, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#5d4a33'; ctx.beginPath(); ctx.arc(s.x, s.y, 24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#4a3823'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(s.x - 17, s.y + 10); ctx.lineTo(s.x + 17, s.y - 5); ctx.moveTo(s.x - 17, s.y - 5); ctx.lineTo(s.x + 17, s.y + 10); ctx.stroke();
        if (s.fuel > 0) {
          const f = 1 + Math.sin(t * 11 + s.flicker) * 0.18;
          ctx.fillStyle = '#e86a2a'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 11 * f, 13 * f, 21 * f, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f7b733'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 7 * f, 7 * f, 13 * f, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 4 * f, 3.5 * f, 7 * f, 0, 0, Math.PI * 2); ctx.fill();
        } else { ctx.fillStyle = '#999'; ctx.beginPath(); ctx.arc(s.x, s.y - 4, 5, 0, Math.PI * 2); ctx.fill(); }
      } else if (s.type === 'shelter') {
        // Lean-to: terracotta roof against the green island, black doorway —
        // a built shelter, not a bush.
        ctx.fillStyle = '#c96f3b';
        ctx.beginPath(); ctx.moveTo(s.x - 44, s.y + 22); ctx.lineTo(s.x, s.y - 38); ctx.lineTo(s.x + 44, s.y + 22); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8a4526'; ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(s.x + i * 16, s.y + 20 - Math.abs(i) * 6); ctx.lineTo(s.x + i * 9, s.y - 27 + Math.abs(i) * 4); ctx.stroke(); }
        ctx.strokeStyle = '#5d3d22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x - 44, s.y + 22); ctx.lineTo(s.x, s.y - 38); ctx.lineTo(s.x + 44, s.y + 22); ctx.stroke();
        ctx.fillStyle = '#140d06'; ctx.beginPath(); ctx.moveTo(s.x - 16, s.y + 22); ctx.lineTo(s.x, s.y - 6); ctx.lineTo(s.x + 16, s.y + 22); ctx.closePath(); ctx.fill();
      }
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
      const grad = ctx.createLinearGradient(0, 0, 760, 0);
      grad.addColorStop(0, 'rgba(191,227,255,0.62)'); grad.addColorStop(1, 'rgba(191,227,255,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(760, -110); ctx.lineTo(760, 110); ctx.closePath(); ctx.fill();
      ctx.restore();
      // The answering sail, out on the water the beam sweeps.
      ctx.fillStyle = '#20242c'; ctx.fillRect(2246, 196, 34, 6);
      ctx.fillStyle = '#f5ecd7'; ctx.beginPath(); ctx.moveTo(2263, 196); ctx.lineTo(2263, 158); ctx.lineTo(2286, 196); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#dfe6f2'; ctx.beginPath(); ctx.moveTo(2259, 196); ctx.lineTo(2259, 166); ctx.lineTo(2242, 196); ctx.closePath(); ctx.fill();
    }
  }

  function drawCreatures(state, t) {
    for (const c of state.crabs) {
      // Shore crab: saturated scarlet, dark outline, pincers you can count
      // at thumbnail size — a threat, not a decoration.
      ctx.strokeStyle = '#4d0f04'; ctx.lineWidth = 3;
      ctx.fillStyle = '#e0341f';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, 20, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (const s of [-1, 1]) { // the great pincers, raised
        ctx.beginPath(); ctx.arc(c.x + s * 24, c.y - 13, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4d0f04'; ctx.beginPath(); ctx.moveTo(c.x + s * 24, c.y - 13); ctx.lineTo(c.x + s * 33, c.y - 22); ctx.lineTo(c.x + s * 29, c.y - 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0341f';
      }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c.x - 7, c.y - 10, 3.4, 0, Math.PI * 2); ctx.arc(c.x + 7, c.y - 10, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a0500'; ctx.beginPath(); ctx.arc(c.x - 7, c.y - 10, 1.8, 0, Math.PI * 2); ctx.arc(c.x + 7, c.y - 10, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8f1d0d'; ctx.lineWidth = 3.5;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(c.x + s * 15, c.y + 6); ctx.lineTo(c.x + s * (24 + Math.sin(t * 6 + i) * 2), c.y + 13 + i * 4); ctx.stroke(); }
    }
    for (const h of state.hounds) {
      // Dusk Hound: a low, broken quadruped silhouette with a pale rim
      // against the dark and two large eyes in the hounds' own magenta.
      const a = Math.atan2(state.player.y - h.y, state.player.x - h.x);
      const windup = h.atkT > 0;
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
      if (windup) ctx.translate(0, 4); // the crouch before the lunge
      ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 5;
      for (const [lx, ly] of [[16, 10], [4, 13], [-12, 13], [-22, 9]]) { ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx + (windup ? -3 : 1), ly + 9); ctx.stroke(); }
      ctx.fillStyle = h.state === 'flee' ? 'rgba(24,22,34,0.75)' : '#181624';
      ctx.beginPath(); ctx.ellipse(0, 0, 37, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(34, -3, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(28, -14); ctx.lineTo(33, -26); ctx.lineTo(38, -13); ctx.closePath(); ctx.fill(); // ear
      ctx.beginPath(); ctx.moveTo(-34, -2); ctx.lineTo(-52, -10); ctx.lineTo(-50, 5); ctx.closePath(); ctx.fill(); // tail
      ctx.strokeStyle = 'rgba(150,170,255,0.85)'; ctx.lineWidth = 3; // rim light along the back
      ctx.beginPath(); ctx.ellipse(0, 0, 37, 17, 0, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
      ctx.fillStyle = 'rgba(255,56,96,0.28)';
      ctx.beginPath(); ctx.arc(41, -7, 9, 0, Math.PI * 2); ctx.arc(41, 3, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.houndEye;
      ctx.beginPath(); ctx.arc(41, -7, 4.6, 0, Math.PI * 2); ctx.arc(41, 3, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(42.5, -8.5, 1.6, 0, Math.PI * 2); ctx.arc(42.5, 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Spear-hit feedback: a starburst at the point of impact, fading fast.
    if (state.fx) {
      const k = state.fx.t / 0.55;
      ctx.save(); ctx.globalAlpha = Math.min(1, k + 0.25);
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4;
      const r = 14 + (1 - k) * 26;
      for (let i = 0; i < 6; i += 1) { const a = i / 6 * Math.PI * 2 + 0.4; ctx.beginPath(); ctx.moveTo(state.fx.x + Math.cos(a) * r * 0.4, state.fx.y + Math.sin(a) * r * 0.4); ctx.lineTo(state.fx.x + Math.cos(a) * r, state.fx.y + Math.sin(a) * r); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawPlayer(state, t) {
    const p = state.player;
    if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0 && state.screen === 'play') { /* blink */ }
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 20, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      // Keeper: a figure, not a disc — oilskin coat with a dark outline,
      // sou'wester hat, face turned the way they last moved.
      ctx.fillStyle = '#c98f2e'; ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a2f08'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#a87424'; ctx.beginPath(); ctx.arc(p.x, p.y, 22, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 3, 25, 10, 0, 0, Math.PI * 2); ctx.fill(); // hat brim
      ctx.fillStyle = '#e8c97a'; ctx.beginPath(); ctx.ellipse(p.x + p.fx * 5, p.y + p.fy * 5 - 4, 12, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.ellipse(p.x + p.fx * 5, p.y + p.fy * 5 - 6, 12, 5, 0, 0, Math.PI * 2); ctx.fill(); // hat crown
      ctx.fillStyle = '#3a2c18'; ctx.beginPath(); ctx.arc(p.x + p.fx * 9, p.y + p.fy * 9 - 3, 3, 0, Math.PI * 2); ctx.arc(p.x + p.fx * 3, p.y + p.fy * 3 - 1, 3, 0, Math.PI * 2); ctx.fill();
      if (state.hasSpear) {
        // The spear is HELD, two-handed across the facing, and sweeps the
        // same arc the hit test uses when it swings.
        const sw = p.swing > 0 ? (0.32 - p.swing) / 0.32 * 1.9 - 0.6 : 0;
        const a = Math.atan2(p.fy, p.fx) + sw;
        if (p.swing > 0) { // the visible swing arc = the hit cone
          ctx.fillStyle = 'rgba(255,233,168,0.3)';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, 78, a - 1.25, a + 0.35); ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = '#6e4a22'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(a) * 10, p.y - Math.sin(a) * 10); ctx.lineTo(p.x + Math.cos(a) * 52, p.y + Math.sin(a) * 52); ctx.stroke();
        ctx.strokeStyle = '#a4763e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x - Math.cos(a) * 10, p.y - Math.sin(a) * 10); ctx.lineTo(p.x + Math.cos(a) * 52, p.y + Math.sin(a) * 52); ctx.stroke();
        ctx.fillStyle = '#e8edf2'; ctx.beginPath(); const tx = p.x + Math.cos(a) * 62, ty = p.y + Math.sin(a) * 62;
        ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(a - 0.38) * 15, ty - Math.sin(a - 0.38) * 15); ctx.lineTo(tx - Math.cos(a + 0.38) * 15, ty - Math.sin(a + 0.38) * 15); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5d6670'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      if (p.sleeping) text('Z z', p.x + 20, p.y - 26, 20, '#dfe9ff', 'left', true);
      // Pickup readout AT the keeper: item + count where the hands are,
      // not only in a banner at the top of the frame.
      if (state.banner.t > 0 && state.banner.text.startsWith('+')) {
        const label = state.banner.sub ? `${state.banner.text} · ${state.banner.sub}` : state.banner.text;
        ctx.font = `bold 19px ${FONT}`;
        const w = ctx.measureText(label).width + 22;
        ctx.fillStyle = 'rgba(46,32,19,0.92)'; rr(ctx, p.x - w / 2, p.y - 62, w, 30, 8); ctx.fill();
        ctx.strokeStyle = '#ffd968'; ctx.lineWidth = 2; rr(ctx, p.x - w / 2, p.y - 62, w, 30, 8); ctx.stroke();
        text(label, p.x, p.y - 40, 19, '#ffd968', 'center', true);
      }
    }
  }

  function drawLighting(state, cam, vw, vh) {
    const dl = daylightAt(state.tod);
    const dark = (1 - dl) * 0.78;
    if (dark > 0.02) {
      ctx.fillStyle = `rgba(8,12,38,${dark})`; ctx.fillRect(0, 0, vw, vh);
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
      // Squall streaks: bright, long and dense — weather must survive
      // downsampling to a thumbnail, especially against the night wash.
      // Drop positions come from a deterministic integer hash, not a
      // linear stride: strides chain into rigid diagonal striped bars.
      const hash01 = (n) => {
        let h = Math.imul(n | 0, 2654435761);
        h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
        return (h >>> 0) / 4294967296;
      };
      const t = state.elapsed;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 150; i += 1) {
        const rx = hash01(i * 3 + 11), ry = hash01(i * 3 + 12), rv = hash01(i * 3 + 13);
        const y = ((ry * (vh + 40) + t * 880) % (vh + 40)) - 20;
        const x = ((rx * (vw + 60) - t * 180) % (vw + 60) + vw + 60) % (vw + 60) - 30;
        const len = 19 + rv * 14;
        ctx.strokeStyle = `rgba(215,235,250,${(0.5 + rv * 0.45) * state.weather.rain})`;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.32, y + len); ctx.stroke();
      }
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 60; i += 1) { // a second, finer sheet near the light
        const rx = hash01(1000 + i * 3 + 11), ry = hash01(1000 + i * 3 + 12), rv = hash01(1000 + i * 3 + 13);
        const y = ((ry * (vh + 40) + t * 990) % (vh + 40)) - 20;
        const x = ((rx * (vw + 60) - t * 220) % (vw + 60) + vw + 60) % (vw + 60) - 30;
        const len = 13 + rv * 11;
        ctx.strokeStyle = `rgba(255,255,255,${(0.28 + rv * 0.3) * state.weather.rain})`;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.32, y + len); ctx.stroke();
      }
      if (state.weather.rain > 0.4) { ctx.fillStyle = `rgba(30,50,70,${(state.weather.rain - 0.4) * 0.22})`; ctx.fillRect(0, 0, vw, vh); }
    }
  }

  function vitalIcon(kind, cx, cy, color) {
    ctx.fillStyle = color;
    if (kind === 'health') { // heart
      ctx.beginPath(); ctx.moveTo(cx, cy + 10);
      ctx.bezierCurveTo(cx - 15, cy - 2, cx - 9, cy - 13, cx, cy - 5);
      ctx.bezierCurveTo(cx + 9, cy - 13, cx + 15, cy - 2, cx, cy + 10); ctx.fill();
    } else if (kind === 'hunger') { // apple
      ctx.beginPath(); ctx.arc(cx, cy + 2, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.quadraticCurveTo(cx + 3, cy - 12, cx + 8, cy - 13); ctx.stroke();
    } else { // warmth: flame
      ctx.beginPath(); ctx.moveTo(cx, cy - 13);
      ctx.quadraticCurveTo(cx + 10, cy - 1, cx + 7, cy + 6);
      ctx.quadraticCurveTo(cx + 4, cy + 12, cx, cy + 12);
      ctx.quadraticCurveTo(cx - 4, cy + 12, cx - 7, cy + 6);
      ctx.quadraticCurveTo(cx - 10, cy - 1, cx, cy - 13); ctx.fill();
    }
  }

  function vitalBar(x, y, kind, label, value, color) {
    vitalIcon(kind, x + 13, y + 15, color);
    text(label, x + 32, y + 21, 15, PALETTE.muted, 'left', true);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 108, y + 4, 118, 17, 6); ctx.fill();
    ctx.fillStyle = color; const w = Math.max(0, Math.min(118, value / 100 * 118));
    if (w > 2) { rr(ctx, x + 108, y + 4, w, 17, 6); ctx.fill(); }
    // The number is the readout: 30 logical px, readable at thumbnail size.
    text(String(Math.max(0, Math.round(value))), x + 234, y + 26, 30, PALETTE.text, 'left', true);
  }

  function drawHud(state) {
    plaque(16, 14, 292, 118);
    vitalBar(28, 24, 'health', 'HEALTH', state.vitals.health, PALETTE.health);
    vitalBar(28, 58, 'hunger', 'HUNGER', state.vitals.hunger, PALETTE.hunger);
    vitalBar(28, 92, 'warmth', 'WARMTH', state.vitals.warmth, PALETTE.warmth);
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
    // Inventory: six carved slots, always visible — big item discs with a
    // separate count badge, so both survive the contact-sheet downscale.
    const iw = 84, gap = 8, total = iw * 6 + gap * 5, x0 = (VIEW.width - total) / 2, y0 = VIEW.height - 92;
    plaque(x0 - 12, y0 - 10, total + 24, 88);
    const icons = { wood: '#b08a58', stone: '#b5ab97', frond: '#58a047', berry: '#ff2e2e', fish: '#dbe4ea', cooked: '#f09a44' };
    ITEMS.forEach((item, i) => {
      const x = x0 + i * (iw + gap);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, x, y0, iw, 64, 8); ctx.fill();
      ctx.fillStyle = icons[item]; ctx.beginPath(); ctx.arc(x + iw / 2, y0 + 24, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,4,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + iw / 2, y0 + 24, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#2c1e0e'; ctx.beginPath(); ctx.arc(x + iw - 13, y0 + 11, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd968'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + iw - 13, y0 + 11, 12, 0, Math.PI * 2); ctx.stroke();
      text(String(state.inv[item]), x + iw - 13, y0 + 18, 17, '#ffd968', 'center', true);
      text(ITEM_SHORT[item], x + iw / 2, y0 + 58, 14, PALETTE.text, 'center', true);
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

  function drawWonCard(state) {
    // Dawn payoff: a compact corner card, not a modal — the relit beacon,
    // the keeper beside it and the camp stay in the frame and in charge.
    const w = 400, h = 158, x = 16, y = VIEW.height - 108 - h;
    ctx.fillStyle = 'rgba(10,16,24,0.28)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    plaque(x, y, w, h);
    text('RESCUED — THE BEACON BURNS', x + 18, y + 38, 21, '#ffd968', 'left', true);
    text('A sail answers on the dawn tide.', x + 18, y + 66, 16, PALETTE.text, 'left');
    resultsLines(state).forEach((line, i) => text(line, x + 18, y + 94 + i * 24, 15.5, PALETTE.text, 'left'));
  }

  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a141c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Per-scene camera zoom (shots set state.camZoom): a tighter frame for
    // encounters, a wider one for the dawn payoff. The HUD never zooms.
    const zoom = state.camZoom || 1;
    const vw = VIEW.width / zoom, vh = VIEW.height / zoom;
    // Clip world + lighting to the VIEW rectangle: the canvas can be taller
    // than the view (letterbox), and unclipped world drawing would spill
    // daylight colours into those strips even at night.
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, VIEW.width * view.scale, VIEW.height * view.scale);
    ctx.clip();
    ctx.setTransform(view.scale * zoom, 0, 0, view.scale * zoom, view.x, view.y);
    const cam = {
      x: Math.max(0, Math.min(WORLD.width - vw, state.player.x - vw / 2)),
      y: Math.max(0, Math.min(WORLD.height - vh, state.player.y - vh / 2)),
    };
    drawWorld(state, cam, vw, vh);
    drawLighting(state, cam, vw, vh);
    ctx.restore();
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(state);
    if (screen === SCREEN_WON) { drawWonCard(state); return; }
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
