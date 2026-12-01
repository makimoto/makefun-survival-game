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
// An explicitly supplied seed — including the numeric default — is a fixed
// seed. Only an ABSENT seed means "a fresh island each visit" (treating
// the explicit default value itself as a wall-clock request was wrong).
const hasSeedParam = params.has('seed') && Number.isInteger(seedParam);
const seed = hasSeedParam ? seedParam : 20261201;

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
    world = createWorld(hasSeedParam ? seed : (Date.now() % 100000));
    screen = SCREEN_PLAY;
    announce('Day 1. Gather, build, and keep to the firelight at night.');
  }

  // One-shot presses are buffered until a simulation tick consumes them
  // exactly once: take() merges into `pending` every frame, and only the
  // first tick of a frame spends the edges (clearing the queue on frames
  // with no tick loses presses at high refresh, and replaying the same
  // edges on every tick of a slow frame double-fires them).
  let pending = null;
  const IDLE_EDGES = { action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0, confirm: false, pause: false };
  function mergePending(src) {
    if (!pending) { pending = { ...src }; return; }
    pending.mx = src.mx; pending.my = src.my;
    pending.action = pending.action || src.action;
    pending.swing = pending.swing || src.swing;
    pending.eat = pending.eat || src.eat;
    if (src.build >= 0) pending.build = src.build;
    pending.craftToggle = pending.craftToggle || src.craftToggle;
    pending.recipeDelta += src.recipeDelta;
    pending.confirm = pending.confirm || src.confirm;
    pending.pause = pending.pause || src.pause;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    mergePending(input.take());
    const frameInput = pending;
    if (frameInput.confirm) audio.unlock();
    if (frameInput.pause && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; frameInput.pause = false; }
    else if (frameInput.pause && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; frameInput.pause = false; }
    if ((frameInput.confirm || frameInput.action) && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON)) {
      startGame();
      accumulator = 0;
      frameInput.confirm = false; frameInput.action = false;
    }
    if (screen === SCREEN_PLAY) {
      const substeps = world.state.player.sleeping ? 8 : 1;
      let edgesLive = true;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const tickInput = edgesLive ? frameInput : { ...frameInput, ...IDLE_EDGES };
        edgesLive = false;
        for (let k = 0; k < substeps; k += 1) {
          const events = world.step(STEP, k === 0 ? tickInput : { ...tickInput, action: false, swing: false, eat: false, build: -1, craftToggle: false, recipeDelta: 0 });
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
      if (!edgesLive) Object.assign(frameInput, IDLE_EDGES); // spent by the first tick
    } else accumulator = 0;
    renderer.draw(world.state, screen);
  }
  announce('LASTLIGHT COVE. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
