// Boot and the one loop for LASTLIGHT COVE: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, play, paused, and the two endings (the light went
// out / rescued). Sleeping runs the clock fast — the night passes outside
// the lean-to while hunger ticks down.
//
// ?seed=N fixes the island. ?shot=cover|craft|night|dawn (with &seed=N)
// stages that scene from the canonical run in shots.js, paints it twice and
// sets window.__shotReady for the screenshot.

import { STEP } from './config.js';
import { createWorld, EV_PICKUP, EV_HIT, EV_BUILD, EV_OVER, EV_WIN, EV_EAT } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261201;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const world = createWorld(seed);
  const scene = stageShot(name, world);
  window.__shotMeta = scene;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let world = createWorld(seed);
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startGame() {
    world = createWorld(seed === 20261201 ? (Date.now() % 100000) : seed);
    screen = SCREEN_PLAY;
    announce('Day 1. Gather, build, and keep to the firelight at night.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const frameInput = input.take();
    if (frameInput.confirm) audio.unlock();
    if (frameInput.pause && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (frameInput.pause && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    if ((frameInput.confirm || frameInput.action) && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON)) {
      startGame();
      accumulator = 0;
    }
    if (screen === SCREEN_PLAY) {
      const substeps = world.state.player.sleeping ? 8 : 1;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        for (let k = 0; k < substeps; k += 1) {
          const events = world.step(STEP, k === 0 ? frameInput : { ...frameInput, action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0 });
          if (events & EV_PICKUP) audio.pickup();
          if (events & EV_BUILD) audio.build();
          if (events & EV_HIT) { audio.hit(); announce('Hurt! Watch your health.'); }
          if (events & EV_EAT) audio.eat();
          if (events & EV_WIN) { audio.win(); screen = SCREEN_WON; announce('Rescued! The beacon burns again.'); }
          if (events & EV_OVER) { screen = SCREEN_OVER; announce('The light went out. ' + world.state.overReason); }
          if (screen !== SCREEN_PLAY) break;
        }
        if (screen !== SCREEN_PLAY) { accumulator = 0; break; }
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen);
  }
  announce('LASTLIGHT COVE. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
