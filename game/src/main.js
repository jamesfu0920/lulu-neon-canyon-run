// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. Screens: title (with a demo flight behind it), play,
// paused, and the debrief after touchdown or a crash.
//
// ?seed=N fixes the canyon. ?shot=canyon|storm|title|victory (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CRASH, EVENT_GATE, EVENT_HIT, EVENT_MISS, EVENT_PERFECT,
  EVENT_SECTOR, EVENT_WALL, EVENT_WIN, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE,
  ACTION_SECTOR_1, ACTION_SECTOR_2, ACTION_SECTOR_3, createInput,
} from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer,
} from './render.js';
import { autopilot, stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let endTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startRun(sector = 0) {
    world.reset(sector);
    accumulator = 0;
    endTimer = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`${world.sectorDef().name}. Thread the rings.`);
  }

  function finishRun() {
    const state = world.state;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    screen = state.landed ? SCREEN_WIN : SCREEN_OVER;
    announce(state.landed
      ? `Touchdown. Score ${state.score}. Grade ${world.grade()}.`
      : `Aircraft down. Score ${state.score}.`);
  }

  function handleEvents(events) {
    const state = world.state;
    if (events & EVENT_GATE) audio.gate(state.combo, Boolean(events & EVENT_PERFECT));
    if (events & EVENT_MISS) audio.miss();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Hit. Shield ${Math.ceil(state.shield)} percent.`);
    }
    if (events & EVENT_WALL) audio.wall();
    if (events & EVENT_SECTOR) {
      audio.sector();
      announce(world.sectorDef().name);
    }
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_CRASH) audio.crash();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.muted);
      announce(audio.muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) {
      if (actions & ACTION_SECTOR_1) startRun(0);
      else if (actions & ACTION_SECTOR_2) startRun(1);
      else if (actions & ACTION_SECTOR_3) startRun(2);
      else if (actions & ACTION_CONFIRM) startRun(0);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The demo flight: the autopilot flies the canyon behind the title panel.
      world.step(STEP, autopilot(world), true);
      if (world.state.finished) world.reset(0);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.read(), false);
    handleEvents(events);
    if (world.state.finished) {
      // Let the touchdown or the crash breathe for a moment before the debrief.
      endTimer += STEP;
      if (endTimer > 1.1) finishRun();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    audio.engine(world.state.speedKt, world.state.boosting, screen === SCREEN_PLAY);
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running flight rather than letting the canyon fly itself.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Canyon Run. Press Space or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
