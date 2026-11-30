// The keeper's three vitals: Health, Hunger, Warmth. Hunger always drains.
// Warmth is the night stat: it falls after dark and in rain, and only fire,
// daylight or the shelter gives it back. Health is the sum of the other two:
// starve or freeze and it goes; eat, warm up by a fire, and it returns.

import { VITALS } from './config.js';
import { phaseAt } from './weather.js';
import { litFireNear } from './crafting.js';

export function createVitals() {
  return { health: 100, hunger: 82, warmth: 96 };
}

export function stepVitals(state, dt) {
  const v = state.vitals;
  const phase = phaseAt(state.tod);
  const night = phase !== 'day';
  const rain = state.weather.rain;
  const nearFire = litFireNear(state, state.player.x, state.player.y, 170);
  const sheltered = state.player.sleeping;

  v.hunger = Math.max(0, v.hunger - (night ? VITALS.hungerDrainNight : VITALS.hungerDrain) * dt * (sheltered ? 0.8 : 1));

  if (nearFire) v.warmth = Math.min(VITALS.max, v.warmth + VITALS.warmthFireGain * dt);
  else if (sheltered) v.warmth = Math.min(VITALS.max, v.warmth + 1.4 * dt);
  else {
    if (night) v.warmth = Math.max(0, v.warmth - VITALS.warmthNightLoss * dt);
    else v.warmth = Math.min(VITALS.max, v.warmth + VITALS.warmthDayGain * dt);
    if (rain > 0.25) v.warmth = Math.max(0, v.warmth - VITALS.warmthRainLoss * rain * dt);
  }

  if (v.hunger <= 0 || v.warmth <= 0) v.health = Math.max(0, v.health - VITALS.healthStarveLoss * dt);
  else if (nearFire && v.hunger > 45 && v.warmth > 45) v.health = Math.min(VITALS.max, v.health + VITALS.healthRegen * dt);
  state.nearFire = nearFire;
}
