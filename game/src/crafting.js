// Crafting and building. Three recipes on the crafting strip (keys 1-3 or
// click, C opens the strip): Campfire, Lean-to Shelter, Wooden Spear — plus
// the one build that is not on the strip: repairing the beacon on day 3,
// done with E at the beacon itself. Fires burn fuel; feed them driftwood
// or they go out, and a squall shortens a fire's life unless it is tended.

import { RECIPES, BEACON_COST, SCORE } from './config.js';
import { BEACON } from './world.js';
import { phaseAt } from './weather.js';

export function canAfford(state, cost) {
  return Object.entries(cost).every(([item, n]) => state.inv[item] >= n);
}
export function payCost(state, cost) {
  for (const [item, n] of Object.entries(cost)) state.inv[item] -= n;
}

/** Is there a lit campfire within `dist` of a point? Warmth and safety read this. */
export function litFireNear(state, x, y, dist) {
  for (const s of state.structures) {
    if (s.type === 'campfire' && s.fuel > 0 && Math.hypot(s.x - x, s.y - y) <= dist) return s;
  }
  return null;
}

export function tryBuild(state, recipeIndex) {
  const recipe = RECIPES[recipeIndex];
  if (!recipe) return 0;
  if (recipe.id === 'spear' && state.hasSpear) { state.noticeFn('You already carry a spear.'); return 0; }
  if (!canAfford(state, recipe.cost)) {
    const missing = Object.entries(recipe.cost).filter(([i, n]) => state.inv[i] < n).map(([i, n]) => `${n - state.inv[i]} more ${i}`).join(', ');
    state.noticeFn(`Not enough: ${missing}.`);
    return 0;
  }
  payCost(state, recipe.cost);
  const p = state.player;
  if (recipe.id === 'spear') {
    state.hasSpear = true;
    state.bannerFn('SPEAR CRAFTED', 'Space to swing. Hounds think twice now.');
  } else {
    const x = p.x + p.fx * 44, y = p.y + p.fy * 44;
    // Flicker phase comes from the world's seeded stream, never Math.random:
    // the same seed must render the same fire, pixel for pixel.
    state.structures.push({ type: recipe.id, x, y, fuel: recipe.id === 'campfire' ? 55 : 0, flicker: (state.random ? state.random() : 0.5) * 9 });
    state.bannerFn(recipe.id === 'campfire' ? 'CAMPFIRE BUILT' : 'SHELTER BUILT', recipe.hint);
  }
  state.built += 1;
  state.score += SCORE.build;
  return 12; // EV_BUILD | EV_CRAFT
}

/** E pressed with no node in reach: beacon, shelter sleep, fire cooking/tending. */
export function tryInteract(state) {
  const p = state.player;
  // Beacon repair — the win, from day 3, at the beacon itself.
  if (Math.hypot(p.x - BEACON.x, p.y - BEACON.y) <= 96) {
    if (state.day < 3) { state.noticeFn(`The beacon is dark. Its lamp housing is smashed — repair it on day 3.`); return 0; }
    if (state.beaconLit) return 0;
    if (!canAfford(state, BEACON_COST)) {
      state.noticeFn('To relight: 6 driftwood, 4 stone, 3 palm fronds.');
      return 0;
    }
    payCost(state, BEACON_COST);
    state.beaconLit = true;
    state.score += SCORE.repair;
    state.bannerFn('THE BEACON BURNS', 'Relit with driftwood, stone and frond.');
    return 32; // EV_WIN handled by world
  }
  // Shelter: sleep through the dangerous hours. (By day it does not claim
  // the press — cooking and fire-tending beside the camp still work.)
  for (const s of state.structures) {
    if (s.type === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) <= 84) {
      const phase = phaseAt(state.tod);
      if (phase === 'day') break;
      p.sleeping = true;
      state.noticeFn('You sleep under the lean-to. The night passes outside.');
      return 8;
    }
  }
  // Campfire: cook a fish if you carry one, else feed the fire a driftwood.
  const fire = litFireNear(state, p.x, p.y, 92) || state.structures.find((s) => s.type === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) <= 92);
  if (fire) {
    if (fire.fuel <= 0 && state.inv.wood > 0) {
      state.inv.wood -= 1; fire.fuel = Math.min(120, fire.fuel + 45);
      state.bannerFn('FIRE LIT AGAIN', 'Driftwood catches. The light holds.');
      return 8;
    }
    if (state.inv.fish > 0) {
      if (fire.fuel <= 0) { state.noticeFn('The fire is out, and no driftwood to relight it.'); return 0; }
      state.inv.fish -= 1; state.inv.cooked += 1;
      state.bannerFn('FISH COOKED', 'Q to eat: cooked fish restores far more.');
      return 8;
    }
    if (state.inv.wood > 0) {
      state.inv.wood -= 1; fire.fuel = Math.min(120, fire.fuel + 45);
      state.bannerFn('FIRE FED', 'Driftwood catches. The light holds.');
      return 8;
    }
    state.noticeFn('A campfire: cook fish here, or feed it driftwood.');
    return 0;
  }
  return 0;
}

export function stepStructures(state, dt) {
  for (const s of state.structures) {
    if (s.type !== 'campfire' || s.fuel <= 0) continue;
    s.fuel -= dt * (1 + state.weather.rain * 0.9); // rain eats an untended fire
    if (s.fuel < 0) s.fuel = 0;
  }
}
