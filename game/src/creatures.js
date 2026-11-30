// Creatures. By day, shore crabs wander the sand and pinch — a nuisance, not
// a threat. By night the Dusk Hounds come down from the treeline: shadow
// wolves with ember eyes that hunt the keeper, will not cross firelight,
// and can be driven off with a spear (two hits) or out-waited by the fire.

import { SCORE } from './config.js';
import { phaseAt } from './weather.js';
import { litFireNear } from './crafting.js';
import { onIsland } from './world.js';

export function createCreatures(state, random) {
  state.crabs = [];
  for (let i = 0; i < 6; i += 1) {
    const a = random() * Math.PI * 2;
    const hx = 1200 + Math.cos(a) * (700 + random() * 200), hy = 800 + Math.sin(a) * (430 + random() * 130);
    state.crabs.push({
      x: hx, y: hy, hx, hy,
      a: random() * Math.PI * 2, t: random() * 3, pinchCd: 0,
    });
  }
  // Keep one crab working the beach near the camp thicket: the day threat.
  state.crabs[0].x = 905; state.crabs[0].y = 700; state.crabs[0].hx = 905; state.crabs[0].hy = 700;
  state.hounds = [];
  state.houndTimer = 0;
}

function spawnHound(state) {
  const p = state.player;
  const a = state.random() * Math.PI * 2;
  const d = phaseAt(state.tod) === 'dusk' ? 320 + state.random() * 60 : 560 + state.random() * 160;
  let x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
  if (!onIsland(x, y, 10)) { x = p.x - Math.cos(a) * d * 0.6; y = p.y - Math.sin(a) * d * 0.6; }
  state.hounds.push({ x, y, hp: 2, state: 'stalk', t: 0, hitCd: 0, vx: 0, vy: 0 });
}

export function stepCreatures(state, dt) {
  let events = 0;
  const p = state.player;
  const phase = phaseAt(state.tod);

  // Crabs: sideways little wanderers; a pinch costs a little health.
  for (const c of state.crabs) {
    c.t -= dt;
    if (c.t <= 0) { c.t = 1.5 + state.random() * 2.5; c.a = state.random() * Math.PI * 2; }
    c.x += Math.cos(c.a) * 26 * dt; c.y += Math.sin(c.a) * 26 * dt;
    // Crabs keep to their own stretch of beach: leash them to home.
    const hd = Math.hypot(c.x - c.hx, c.y - c.hy);
    if (hd > 95) { c.a = Math.atan2(c.hy - c.y, c.hx - c.x); }
    if (c.pinchCd > 0) c.pinchCd -= dt;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 30 && c.pinchCd <= 0 && !p.sleeping) {
      c.pinchCd = 2.2;
      state.vitals.health = Math.max(0, state.vitals.health - 3);
      state.bannerFn('PINCHED!', 'A shore crab objects to you.');
      events |= 2; // EV_HIT
    }
  }

  // Hounds gather as silhouettes at dusk, hunt at night, leave at dawn.
  const wantHounds = phase === 'night' ? 2 + state.day : phase === 'dusk' ? 2 : 0;
  state.houndTimer -= dt;
  if (state.hounds.length < wantHounds && state.houndTimer <= 0) { spawnHound(state); state.houndTimer = 2.5; }
  if (phase === 'day' && state.tod > 8) state.hounds = state.hounds.filter((h) => h.state === 'flee');

  const fire = litFireNear(state, p.x, p.y, 175);
  for (const h of state.hounds) {
    if (h.hitCd > 0) h.hitCd -= dt;
    const dx = p.x - h.x, dy = p.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    // Spear swing: a hit inside the arc drives the hound back.
    if (p.swing > 0.15 && h.hitCd <= 0 && d < 74) {
      const facing = Math.atan2(p.fy, p.fx), toward = Math.atan2(dy, dx);
      let diff = Math.abs(facing - toward); if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.25 || !state.hasSpear) {
        h.hitCd = 0.6; h.hp -= state.hasSpear ? 1 : 0;
        if (state.hasSpear && h.hp <= 0) { h.state = 'flee'; state.drivenOff += 1; state.score += SCORE.driveOff; state.bannerFn('HOUND DRIVEN OFF', 'It melts back into the trees.'); }
        else { h.x -= dx / d * 60; h.y -= dy / d * 60; if (state.hasSpear) state.bannerFn('SPEAR HIT', 'One more will drive it off.'); }
      }
    }
    if (h.state === 'flee') {
      h.x -= dx / d * 150 * dt; h.y -= dy / d * 150 * dt;
      if (d > 640) h.dead = true;
      continue;
    }
    if (phase === 'dusk') { // silhouettes: keep their distance, watch
      if (d < 330) { h.x -= dx / d * 40 * dt; h.y -= dy / d * 40 * dt; }
      continue;
    }
    if (phase !== 'night') continue;
    // Night hunt: approach, but never cross into firelight; strike from the dark.
    const fireBlock = fire && Math.hypot(fire.x - h.x, fire.y - h.y) < 190;
    const speed = p.sleeping ? 30 : 96;
    if (d > 44 && !fireBlock) { h.x += dx / d * speed * dt; h.y += dy / d * speed * dt; }
    else if (fireBlock && d > 200) { h.x += dx / d * speed * 0.5 * dt; h.y += dy / d * speed * 0.5 * dt; }
    if (d < 40 && !p.sleeping && p.invuln <= 0 && !fire) {
      p.invuln = 1.1;
      state.vitals.health = Math.max(0, state.vitals.health - 9);
      state.bannerFn('BITTEN!', 'Dusk Hound! Get to firelight — or fight.');
      events |= 2;
    }
  }
  state.hounds = state.hounds.filter((h) => !h.dead);
  return events;
}
