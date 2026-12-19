// The screenshot scenes behind ?shot=canyon|storm|title|victory. Each one flies the
// real rules forward with a simple autopilot — steer at the next ring or storm gap,
// boost on the straights, brake when badly lined up — so every frame is a state a
// player really reaches, and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Steering toward the world's next target, as a competent pilot would fly it. */
export function autopilot(world) {
  const state = world.state;
  const target = world.nextTarget();
  if (!target) return { x: 0, y: 0, boost: false, brake: false };
  const dx = target.x - state.player.x;
  const dy = target.y - state.player.y;
  const urgency = target.ahead < 520 ? 1.5 : 1.05;
  return {
    x: clamp(dx * 2.1 * urgency - state.player.vx * 0.55, -1, 1),
    y: clamp(dy * 2.0 * urgency - state.player.vy * 0.55, -1, 1),
    boost: target.ahead > 760 && Math.abs(dx) < 0.25 && state.energy > 35,
    brake: target.ahead < 420 && Math.hypot(dx, dy) > 0.5,
  };
}

function fly(world, seconds, harmless = false) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && !world.state.finished; i += 1) {
    world.step(STEP, autopilot(world), harmless);
  }
}

/** Fly until the next ring sits in the sweet spot of the frame, 340–560 m out. */
function frameNextRing(world) {
  for (let i = 0; i < 60 * 20 && !world.state.finished; i += 1) {
    const target = world.nextTarget();
    if (target && target.kind === 'gate' && target.ahead > 340 && target.ahead < 560
      && world.state.combo >= 3) return;
    world.step(STEP, autopilot(world), false);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Unknown names give the title scene.
 */
export function stageShot(name, world) {
  if (name === 'canyon') {
    world.reset(0);
    fly(world, 16);
    frameNextRing(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'storm') {
    world.reset(2);
    // Fly until a storm wall is close enough to fill the frame, ring combo alive.
    for (let i = 0; i < 60 * 90 && !world.state.finished; i += 1) {
      const wall = world.state.walls.find((w) => !w.done && w.pos > world.state.distance);
      if (wall && wall.pos - world.state.distance < 620 && world.state.gatesHit >= 2) break;
      world.step(STEP, autopilot(world), false);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'victory') {
    world.reset(0);
    // Fly the whole run for real; the autopilot is good enough to bring her home,
    // and if the storm gets her, the debrief still shows a genuine end state.
    fly(world, 420);
    return { screen: world.state.landed ? SCREEN_WIN : SCREEN_PLAY, best: world.state.score };
  }
  // Title: the demo flight behind the panel, mid-canyon with a ring ahead.
  world.reset(0);
  fly(world, 9, true);
  for (let i = 0; i < 60 * 30; i += 1) {
    const target = world.nextTarget();
    if (target && target.kind === 'gate' && target.ahead > 290 && target.ahead < 410
      && world.state.player.x > -0.05) break;
    world.step(STEP, autopilot(world), true);
  }
  return { screen: SCREEN_TITLE, best: 11840 };
}
