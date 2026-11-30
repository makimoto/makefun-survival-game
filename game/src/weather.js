// Day/night cycle and weather. One cycle is TIME.cycle seconds: full day,
// a short dusk, then night. Rain squalls are a fixed, seeded part of the
// island's mood: a squall always rolls over the cove on the second night,
// dousing unprotected fires and chilling the keeper.

import { TIME } from './config.js';

export function phaseAt(tod) {
  if (tod < TIME.dayEnd) return 'day';
  if (tod < TIME.duskEnd) return 'dusk';
  return 'night';
}

/** 0 at deep night, 1 at full day; smooth through dawn and dusk. */
export function daylightAt(tod) {
  if (tod < 6) return tod / 6 * 0.9 + 0.1;                 // dawn ramp
  if (tod < TIME.dayEnd) return 1;
  if (tod < TIME.duskEnd) return 1 - (tod - TIME.dayEnd) / (TIME.duskEnd - TIME.dayEnd) * 0.92;
  if (tod > TIME.cycle - 6) return 0.08 + (tod - (TIME.cycle - 6)) / 6 * 0.5;
  return 0.08;
}

/** Rain intensity 0..1 for a given day/time — deterministic, part of the design. */
export function rainAt(day, tod) {
  // The night-two squall: builds from late dusk, peaks mid-night, clears before dawn.
  if (day === 2 && tod > 106 && tod < 158) {
    const inT = Math.min(1, (tod - 106) / 10);
    const outT = Math.min(1, (tod - 138) / 20);
    return Math.max(0, Math.min(inT, 1 - Math.max(0, outT - 0.35))) * 0.95;
  }
  // A brief day-one shower, just enough to teach what rain does to warmth.
  if (day === 1 && tod > 62 && tod < 74) return 0.45;
  return 0;
}

export function createWeather() {
  return { rain: 0, wind: 0 };
}

export function stepWeather(state, dt) {
  state.tod += dt;
  if (state.tod >= TIME.cycle) { state.tod -= TIME.cycle; state.day += 1; }
  const target = rainAt(state.day, state.tod);
  state.weather.rain += (target - state.weather.rain) * Math.min(1, dt * 2);
  state.weather.wind = Math.sin(state.elapsed * 0.35) * 0.5 + state.weather.rain * 0.8;
}
