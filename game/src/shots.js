// Screenshot scenes behind ?shot=cover|craft|night|dawn. One canonical
// seeded run: a deterministic autopilot plays the real game — gathers,
// builds the camp, sleeps the first night, fights the second — and each
// scene stops that same run at its moment. No staged state, no hand-written
// HUD numbers: every frame is a state the rules themselves produced.

import { STEP, RECIPES } from './config.js';
import { BEACON } from './world.js';
import { phaseAt } from './weather.js';
import { canAfford } from './crafting.js';
import { SCREEN_PLAY, SCREEN_WON } from './render.js';

const IDLE = () => ({ mx: 0, my: 0, action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0, confirm: false, pause: false });

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function createPilot(state) {
  const tasks = [
    { t: 'obtain', item: 'wood', n: 3 }, { t: 'obtain', item: 'stone', n: 2 },
    { t: 'goto', x: 1006, y: 852 }, { t: 'build', r: 0 },
    { t: 'obtain', item: 'wood', n: 4 }, { t: 'obtain', item: 'frond', n: 3 },
    { t: 'goto', x: 1096, y: 852 }, { t: 'build', r: 1 },
    { t: 'obtain', item: 'berry', n: 3 },
    { t: 'obtain', item: 'fish', n: 1 }, { t: 'cook' },
    { t: 'obtain', item: 'stone', n: 3 }, { t: 'obtain', item: 'wood', n: 6 }, { t: 'obtain', item: 'frond', n: 4 },
    { t: 'sleepUntil', day: 2 },
    // Day 2: stock for spear + beacon + the second (dusk) campfire, cook,
    // then the day plays out by phase.
    { t: 'obtain', item: 'wood', n: 14 }, { t: 'obtain', item: 'stone', n: 7 }, { t: 'obtain', item: 'frond', n: 4 },
    { t: 'build', r: 2 },
    { t: 'obtain', item: 'fish', n: 2 }, { t: 'cook' }, { t: 'cook' },
    { t: 'feed' }, { t: 'feed' },
    { t: 'obtain', item: 'berry', n: 3 },
    { t: 'phase', phase: 'day' },       // cover gather happens via interrupt below
    { t: 'phase', phase: 'dusk' },      // craft interrupt at dusk (real second build)
    { t: 'phase', phase: 'night' },     // fire defence via interrupt
    { t: 'repair' },
  ];
  let idx = 0;
  const flags = { cover: false, cookedAt: -1 };

  function moveToward(input, x, y, stop = 30) {
    const dx = x - state.player.x, dy = y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d > stop) { input.mx = dx / d; input.my = dy / d; return false; }
    return true;
  }
  function nearestNode(item) {
    let best = null, bd = 1e9;
    for (const n of state.nodes) {
      if (n.item !== item || n.amount <= 0) continue;
      const d = dist(state.player, n);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function fire() { return state.structures.find((s) => s.type === 'campfire'); }
  function shelter() { return state.structures.find((s) => s.type === 'shelter'); }

  function step() {
    const input = IDLE();
    const p = state.player;
    if (state.screen !== 'play') return input;
    if (p.sleeping) return input;
    // Eat before anything else when hunger bites.
    if (state.vitals.hunger < 40 && (state.inv.cooked > 0 || state.inv.berry > 0 || state.inv.fish > 0)) { input.eat = true; return input; }

    // Phase interrupts (the screenshot beats), in priority order.
    if (state.day === 2 && phaseAt(state.tod) === 'night') {
      if (state.craftOpen) state.craftOpen = false;
      const f = fire();
      if (f) {
        // Boundary encounter (v2) takes priority over holding the fire:
        // step OUT to the firelight's edge to meet the nearest hound, face
        // it and swing — the capture predicate only fires on a verified hit
        // or refuel banner, so this must actually connect.
        let hound = null, hd = 1e9;
        for (const h of state.hounds) { if (h.state === 'flee') continue; const d = dist(p, h); if (d < hd) { hd = d; hound = h; } }
        if (hound && hd < 200) {
          if (hd > 62) { input.mx = (hound.x - p.x) / hd; input.my = (hound.y - p.y) / hd; }
          else { input.mx = (hound.x - p.x) / hd * 0.01; input.my = (hound.y - p.y) / hd * 0.01; input.swing = true; }
          return input;
        }
        if (!moveToward(input, f.x, f.y, 52)) return input;
        // Keep the fire alive through the squall: feed it before it dies.
        if (f.fuel < 45 && state.inv.wood > 1) { input.action = true; return input; }
        return input;
      }
    }
    if (state.day === 2 && phaseAt(state.tod) === 'dusk') {
      // Dusk beat (v2): no ghost preview — the keeper BUILDS a real second
      // campfire on the hound approach line, through the same build input
      // a player uses, while the craft strip stays open behind the action.
      state.craftOpen = true; state.recipeIndex = 0;
      let hound = null, hd = 1e9;
      for (const h of state.hounds) { const d = dist(p, h); if (d < hd) { hd = d; hound = h; } }
      const fires = state.structures.filter((s) => s.type === 'campfire');
      if (fires.length < 2 && hound) {
        // Face the nearest silhouette; tryBuild places 44 units that way.
        input.mx = (hound.x - p.x) / hd; input.my = (hound.y - p.y) / hd;
        if (canAfford(state, RECIPES[0].cost)) input.build = 0;
        return input;
      }
      // Frame the shot: ease toward the nearest silhouette until it sits
      // in open view (not under the HUD plaques), then hold still.
      if (hound) {
        const sx = hound.x - p.x, sy = hound.y - p.y;
        if (sy < -200) input.my = -0.55; else if (sy > 200) input.my = 0.55;
        if (sx < -420) input.mx = -0.55; else if (sx > 420) input.mx = 0.55;
      }
      return input;
    }
    if (state.day === 2 && phaseAt(state.tod) === 'day' && state.tod >= 72 && !flags.cover) {
      const n = state.nodes.find((nd) => nd.kind === 'berry' && Math.hypot(nd.x - 838, nd.y - 782) < 60) || nearestNode('berry');
      if (n) {
        if (!moveToward(input, n.x, n.y, 38)) return input;
        input.action = true;
        if (state.banner.t > 0 && state.banner.text === '+BERRIES') flags.cover = true;
        return input;
      }
    }
    if (state.day >= 3) {
      if (state.craftOpen) state.craftOpen = false;
      // Top up any beacon material the night's fire ate, then go and repair.
      const missing = Object.entries({ wood: 6, stone: 4, frond: 3 }).find(([k, n]) => state.inv[k] < n);
      if (missing) {
        const n = nearestNode(missing[0]);
        if (n) { if (!moveToward(input, n.x, n.y, 38)) return input; input.action = true; return input; }
      }
      if (!moveToward(input, BEACON.x - 30, BEACON.y + 52, 40)) return input;
      input.action = true;
      return input;
    }

    const task = tasks[idx];
    if (!task) return input;
    if (task.t === 'goto') { if (moveToward(input, task.x, task.y, 16)) idx += 1; }
    else if (task.t === 'obtain') {
      if (state.inv[task.item] >= task.n) { idx += 1; return input; }
      const n = nearestNode(task.item);
      if (!n) return input;
      if (!moveToward(input, n.x, n.y, 38)) return input;
      input.action = true;
    } else if (task.t === 'build') {
      const recipe = RECIPES[task.r];
      if (recipe.id === 'spear' && state.hasSpear) { idx += 1; return input; }
      if (state.structures.some((s) => s.type === recipe.id)) { idx += 1; return input; }
      if (!canAfford(state, recipe.cost)) { // top up the missing item, then retry
        const missing = Object.entries(recipe.cost).find(([k, n]) => state.inv[k] < n);
        if (missing) { tasks.splice(idx, 0, { t: 'obtain', item: missing[0], n: missing[1] }); return input; }
      }
      input.build = task.r; idx += 1;
    } else if (task.t === 'feed') {
      const f = fire();
      if (!f || state.inv.wood <= 1 || f.fuel > 95) { idx += 1; return input; }
      if (!moveToward(input, f.x, f.y, 46)) return input;
      const before = f.fuel;
      input.action = true;
      if (f.fuel > before + 5) idx += 1;
    } else if (task.t === 'cook') {
      const f = fire();
      if (!f || state.inv.fish <= 0) { idx += 1; return input; }
      if (!moveToward(input, f.x, f.y, 46)) return input;
      const before = state.inv.cooked;
      input.action = true;
      if (state.inv.cooked > before) idx += 1;
    } else if (task.t === 'sleepUntil') {
      const s = shelter();
      if (state.day >= task.day) { idx += 1; return input; }
      if (!s) { idx += 1; return input; }
      if (phaseAt(state.tod) === 'day' && state.tod < 92) { // fill the afternoon gathering
        const n = nearestNode('wood');
        if (n) { if (!moveToward(input, n.x, n.y, 38)) return input; input.action = true; return input; }
      }
      if (!moveToward(input, s.x, s.y, 40)) return input;
      if (phaseAt(state.tod) !== 'day') input.action = true;
    } else if (task.t === 'phase') {
      // Stand by the fire and let the phase arrive; interrupts do the acting.
      const f = fire();
      if (f && !moveToward(input, f.x, f.y, 60)) return input;
      if (phaseAt(state.tod) !== task.phase && !(task.phase === 'night' && phaseAt(state.tod) === 'night')) {
        if (task.phase === 'dusk' && phaseAt(state.tod) === 'night') idx += 1;
        else if (task.phase === 'day' && state.tod >= 96) idx += 1;
        else if (task.phase === 'night' && state.day >= 3) idx += 1;
      } else idx += 1;
    } else if (task.t === 'repair') {
      if (!moveToward(input, BEACON.x - 30, BEACON.y + 52, 40)) return input;
      input.action = true;
    }
    return input;
  }
  return { step, flags };
}

const SCENES = {
  cover: (s) => s.day === 2 && s.tod >= 72 && s.tod <= 98 && s.banner.t > 0.4 && s.banner.text === '+BERRIES'
    && s.structures.length >= 2 && s.crabs.some((c) => Math.hypot(c.x - s.player.x, c.y - s.player.y) < 320),
  // v2: a COMPLETED second campfire in the frame, not a ghost preview.
  craft: (s) => s.day === 2 && phaseAt(s.tod) === 'dusk' && s.craftOpen
    && s.structures.filter((x) => x.type === 'campfire').length >= 2
    && s.hounds.some((h) => { const sx = h.x - s.player.x, sy = h.y - s.player.y; return Math.abs(sx) < 460 && sy > -210 && sy < 230 && !(sy < -160 && Math.abs(sx) <= 210); }),
  // v2: a REAL boundary encounter — a verified spear hit / drive-off /
  // emergency refuel banner still on screen, hound at the perimeter.
  night: (s) => s.day === 2 && phaseAt(s.tod) === 'night' && s.tod >= 118 && s.weather.rain > 0.35 && s.hounds.length >= 2 && s.hasSpear
    && s.banner.t > 0.9 && ['SPEAR HIT', 'HOUND DRIVEN OFF', 'FIRE FED', 'FIRE LIT AGAIN'].includes(s.banner.text)
    && s.hounds.some((h) => Math.hypot(h.x - s.player.x, h.y - s.player.y) < 190),
  dawn: (s) => s.beaconLit,
};

const ZOOM = { cover: 1.35, craft: 1.2, night: 1.3, dawn: 0.62 };

/** Run the canonical run until the named scene's moment; return the screen to draw. */
export function stageShot(name, world) {
  const state = world.state;
  const pilot = createPilot(state);
  const pred = SCENES[name] || SCENES.cover;
  const maxSteps = 2600 / STEP;
  for (let i = 0; i < maxSteps; i += 1) {
    world.step(STEP, pilot.step());
    if (pred(state)) break;
    if (state.screen !== 'play' && name !== 'dawn') break;
  }
  state.camZoom = ZOOM[name] || 1;
  if (name === 'dawn') return { screen: SCREEN_WON, met: !!state.beaconLit };
  return { screen: SCREEN_PLAY, met: !!pred(state) };
}
