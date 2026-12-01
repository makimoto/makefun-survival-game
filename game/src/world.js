// LASTLIGHT COVE — world state and island generation, and the one step()
// that advances every system together. No drawing and no browser in here:
// step() takes a plain input object, so the live game, the scripted playtest
// and the screenshot scenes all drive exactly the same rules.

import { WORLD, TIME, PLAYER, ITEMS, SCORE } from './config.js';
import { createWeather, stepWeather, phaseAt } from './weather.js';
import { createVitals, stepVitals } from './vitals.js';
import { createNodes, stepNodes, tryGather } from './gathering.js';
import { tryBuild, tryInteract, stepStructures } from './crafting.js';
import { createCreatures, stepCreatures } from './creatures.js';

export const EV_PICKUP = 1;
export const EV_HIT = 2;
export const EV_BUILD = 4;
export const EV_CRAFT = 8;
export const EV_OVER = 16;
export const EV_WIN = 32;
export const EV_EAT = 64;

/** mulberry32: the same seed always grows the same island. */
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Island ellipse: centre, radii. Points outside are open sea. */
export const ISLAND = { x: 1200, y: 800, rx: 990, ry: 625 };
export function onIsland(x, y, shrink = 0) {
  const dx = (x - ISLAND.x) / (ISLAND.rx - shrink);
  const dy = (y - ISLAND.y) / (ISLAND.ry - shrink);
  return dx * dx + dy * dy <= 1;
}
export const POOL = { x: 615, y: 505, r: 92 };
export const BEACON = { x: 1995, y: 330, r: 46 };
/** The camp clearing: thickets and flat ground near where the keeper wakes. */
export const CAMP = { x: 1010, y: 905 };

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    elapsed: 0,
    tod: 26, // wake mid-morning of day 1
    day: 1,
    screen: 'play',
    overReason: '',
    player: { x: CAMP.x, y: CAMP.y + 60, fx: 0, fy: 1, swing: 0, swingCd: 0, invuln: 0, sleeping: false, gatherCd: 0 },
    vitals: createVitals(),
    inv: { wood: 0, stone: 0, frond: 0, berry: 0, fish: 0, cooked: 0 },
    nodes: createNodes(random),
    structures: [],
    hasSpear: false,
    weather: createWeather(),
    crabs: [], hounds: [],
    banner: { text: '', sub: '', t: 0 },
    notice: { text: '', t: 0 },
    score: 0, gathered: 0, built: 0, drivenOff: 0, daysSurvived: 0,
    fx: null, camZoom: 1,
    craftOpen: false, recipeIndex: 0,
    beaconLit: false, beaconBeam: 0,
    grade: '',
  };
  createCreatures(state, random);
  state.random = random;

  function banner(text, sub = '') { state.banner = { text, sub, t: 2.4 }; }
  function notice(text) { state.notice = { text, t: 3.2 }; }
  state.bannerFn = banner; state.noticeFn = notice;

  function gradeFor() {
    const s = state.score;
    if (state.beaconLit) return s >= 1500 ? 'S' : s >= 1100 ? 'A' : s >= 750 ? 'B' : 'C';
    return s >= 900 ? 'B' : s >= 500 ? 'C' : 'D';
  }

  function finish(won, reason) {
    state.screen = won ? 'won' : 'over';
    state.overReason = reason;
    state.grade = gradeFor();
  }

  /** One fixed step. input: {mx,my,action,swing,eat,build,craftToggle,recipeDelta} */
  function step(dt, input) {
    if (state.screen !== 'play') return 0;
    let events = 0;
    const p = state.player;
    state.elapsed += dt;
    const wasDay = state.day;
    stepWeather(state, dt);
    // Surviving a day pays only if the keeper actually lived it — gathering,
    // building or driving a hound off. Zero input over a full cycle earns 0
    // (paying the day-rollover 100 to a keeper who never moved was wrong).
    if (state.day !== wasDay) {
      state.daysSurvived = state.day - 1;
      if (state.gathered > 0 || state.built > 0 || state.drivenOff > 0) state.score += SCORE.day;
    }
    if (state.fx) { state.fx.t -= dt; if (state.fx.t <= 0) state.fx = null; }

    // Movement (not while sleeping).
    if (!p.sleeping) {
      const len = Math.hypot(input.mx, input.my);
      if (len > 0.01) {
        const nx = input.mx / Math.max(1, len), ny = input.my / Math.max(1, len);
        p.fx = nx; p.fy = ny;
        let tx = p.x + nx * PLAYER.speed * dt;
        let ty = p.y + ny * PLAYER.speed * dt;
        // The pool and the sea block walking; the island sand and the beacon
        // headland (a rock arm reaching past the sand ellipse) do not.
        const walkable = (x, y) => (onIsland(x, y, 26) || Math.hypot(x - BEACON.x, y - BEACON.y) < 128) && Math.hypot(x - POOL.x, y - POOL.y) > POOL.r - 8;
        if (walkable(tx, ty)) { p.x = tx; p.y = ty; }
        else if (walkable(p.x, ty)) { p.y = ty; }
        else if (walkable(tx, p.y)) { p.x = tx; }
      }
    } else if (phaseAt(state.tod) === 'day') {
      p.sleeping = false; notice('You wake with the light.');
    }

    if (p.swingCd > 0) p.swingCd -= dt;
    if (p.swing > 0) p.swing -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.gatherCd > 0) p.gatherCd -= dt;
    if (input.swing && p.swingCd <= 0 && !p.sleeping) { p.swing = 0.32; p.swingCd = 0.55; }

    if (input.craftToggle) state.craftOpen = !state.craftOpen;
    if (input.recipeDelta) {
      state.recipeIndex = (state.recipeIndex + input.recipeDelta + 3) % 3;
    }

    if (input.build >= 0) {
      const ev = tryBuild(state, input.build);
      events |= ev;
    }
    if (input.action && p.gatherCd <= 0 && !p.sleeping) {
      p.gatherCd = 0.34;
      events |= tryInteract(state) || tryGather(state);
    }
    if (input.eat) {
      if (state.inv.cooked > 0) { state.inv.cooked -= 1; state.vitals.hunger = Math.min(100, state.vitals.hunger + 46); banner('+HUNGER', 'Cooked fish, still warm'); events |= EV_EAT; }
      else if (state.inv.berry > 0) { state.inv.berry -= 1; state.vitals.hunger = Math.min(100, state.vitals.hunger + 16); banner('+HUNGER', 'Berries, tart and quick'); events |= EV_EAT; }
      else if (state.inv.fish > 0) { state.inv.fish -= 1; state.vitals.hunger = Math.min(100, state.vitals.hunger + 7); state.vitals.health = Math.max(1, state.vitals.health - 2); banner('+HUNGER', 'Raw fish. Better cooked.'); events |= EV_EAT; }
    }

    stepNodes(state, dt);
    stepStructures(state, dt);
    events |= stepCreatures(state, dt);
    stepVitals(state, dt);

    if (state.banner.t > 0) state.banner.t -= dt;
    if (state.notice.t > 0) state.notice.t -= dt;
    if (state.beaconLit) state.beaconBeam += dt;

    if (state.vitals.health <= 0) {
      const phase = phaseAt(state.tod);
      finish(false, state.vitals.hunger <= 0 ? 'Hunger took the keeper.' : state.vitals.warmth <= 0 ? 'The cold took the keeper.' : phase === 'night' ? 'The Dusk Hounds took the keeper.' : 'The island took the keeper.');
      events |= EV_OVER;
    }
    if (state.beaconLit && state.screen === 'play') { finish(true, 'The beacon burns again. A sail answers at dawn.'); events |= EV_WIN; }
    return events;
  }

  return { state, step };
}

export { ITEMS };
