// The flight model and the run's rules, with no drawing and no browser in it: the
// aircraft's lateral and vertical position in the canyon, throttle, energy and
// shield, the gates, rock spires and storm walls ahead, sector progression, the
// landing approach, score and combo. step() advances one fixed step and returns
// what happened as bit flags, so the caller can answer with sound and announcements
// without the world knowing about screens.
//
// Positions are normalised canyon units: x is -1 at the first sector's left wall
// and 1 at its right, y is -1 on the canyon floor and about 1 at the rim. Features
// carry an absolute distance `pos` in metres from the start of the run; how far
// ahead one is, is pos - state.distance.

import { APPROACH, FLIGHT, SCORE, SECTORS, SPAWN_AHEAD } from './config.js';

export const EVENT_GATE = 1;
export const EVENT_PERFECT = 2;
export const EVENT_MISS = 4;
export const EVENT_HIT = 8;
export const EVENT_SECTOR = 16;
export const EVENT_WIN = 32;
export const EVENT_CRASH = 64;
export const EVENT_WALL = 128;
export const EVENT_GO_AROUND = 256;

const KT_TO_MS = 0.514444;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The distance at which each sector (and the approach) begins. */
export const SECTOR_STARTS = (() => {
  const starts = [];
  let at = 0;
  for (const sector of SECTORS) {
    starts.push(at);
    at += sector.length;
  }
  starts.push(at); // the approach
  return starts;
})();

export const RUN_LENGTH = SECTOR_STARTS[3] + APPROACH.length;

export function createWorld(random) {
  const player = { x: 0, y: 0.05, vx: 0, vy: 0, roll: 0, pitch: 0, invulnerable: 0 };
  const state = {
    player,
    time: 0,
    distance: 0,
    speedKt: SECTORS[0].cruiseKt,
    boosting: false,
    braking: false,
    shield: FLIGHT.shieldMax,
    energy: FLIGHT.energyMax,
    score: 0,
    combo: 0,
    bestCombo: 0,
    gatesHit: 0,
    gatesSeen: 0,
    perfects: 0,
    hits: 0,
    sector: 0,
    wind: 0,
    shake: 0,
    flash: 0,
    finished: false,
    landed: false,
    crashed: false,
    message: '',
    messageSub: '',
    messageUntil: 0,
    gates: [],
    spires: [],
    walls: [],
    particles: [],
  };
  let nextGateAt = 0;
  let nextSpireAt = 0;
  let nextWallAt = 0;
  let gateCount = 0;
  let lastGate = { x: 0, y: 0.05 };

  function sectorAt(distance) {
    if (distance >= SECTOR_STARTS[3]) return 3;
    if (distance >= SECTOR_STARTS[2]) return 2;
    if (distance >= SECTOR_STARTS[1]) return 1;
    return 0;
  }

  /** The sector definition in force, the approach counting as the fourth. */
  function sectorDef(index = state.sector) {
    return index >= 3 ? APPROACH : SECTORS[index];
  }

  function say(text, sub, seconds = 2.2) {
    state.message = text;
    state.messageSub = sub;
    state.messageUntil = state.time + seconds;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.35 + random() * 0.85);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 0,
        maxLife: 0.55 + random() * 0.6,
        color,
        size: 2 + random() * 3.5,
      });
    }
  }

  function spawnGate(pos) {
    const def = sectorDef(sectorAt(pos));
    gateCount += 1;
    // Gates wander, but never further than a pilot at cruise can reach in time.
    const reach = 0.72;
    const cx = clamp(lastGate.x + (random() * 2 - 1) * reach, -def.halfWidth + 0.22, def.halfWidth - 0.22);
    const cy = clamp(lastGate.y + (random() * 2 - 1) * 0.55, -0.55, 0.72);
    lastGate = { x: cx, y: cy };
    state.gates.push({
      pos, cx, cy,
      radius: def.gateRadius ?? 0.33,
      gold: gateCount % 5 === 0,
      done: false,
      hit: false,
      perfect: false,
    });
  }

  function spawnSpire(pos) {
    const def = sectorDef(sectorAt(pos));
    state.spires.push({
      pos,
      x: (random() * 2 - 1) * (def.halfWidth - 0.12),
      top: -0.25 + random() * 0.75,
      width: 0.13 + random() * 0.1,
      done: false,
    });
  }

  function spawnWall(pos) {
    const def = sectorDef(sectorAt(pos));
    state.walls.push({
      pos,
      gapX: (random() * 2 - 1) * (def.halfWidth - 0.34),
      gapY: -0.3 + random() * 0.85,
      gapRadius: 0.4,
      done: false,
      cleared: false,
    });
  }

  /** Keep the course built SPAWN_AHEAD metres in front of the aircraft. */
  function buildCourse() {
    const horizon = Math.min(state.distance + SPAWN_AHEAD, SECTOR_STARTS[3]);
    while (nextGateAt < horizon) {
      spawnGate(nextGateAt);
      nextGateAt += sectorDef(sectorAt(nextGateAt)).gateEvery ?? 400;
    }
    while (nextSpireAt < horizon) {
      if (nextSpireAt > 900) spawnSpire(nextSpireAt);
      nextSpireAt += sectorDef(sectorAt(nextSpireAt)).spireEvery ?? 1200;
    }
    while (nextWallAt < horizon) {
      const every = sectorDef(sectorAt(nextWallAt)).wallEvery ?? 0;
      if (every > 0 && nextWallAt > SECTOR_STARTS[1] + 800) spawnWall(nextWallAt);
      nextWallAt += every > 0 ? every : 700;
    }
  }

  function reset(startSector = 0) {
    player.x = 0;
    player.y = 0.05;
    player.vx = 0;
    player.vy = 0;
    player.roll = 0;
    player.pitch = 0;
    player.invulnerable = 0;
    state.time = 0;
    state.distance = SECTOR_STARTS[startSector];
    state.sector = startSector;
    state.speedKt = sectorDef(startSector).cruiseKt;
    state.boosting = false;
    state.braking = false;
    state.shield = FLIGHT.shieldMax;
    state.energy = FLIGHT.energyMax;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.gatesHit = 0;
    state.gatesSeen = 0;
    state.perfects = 0;
    state.hits = 0;
    state.wind = 0;
    state.shake = 0;
    state.flash = 0;
    state.finished = false;
    state.landed = false;
    state.crashed = false;
    state.gates = [];
    state.spires = [];
    state.walls = [];
    state.particles = [];
    gateCount = 0;
    lastGate = { x: 0, y: 0.05 };
    nextGateAt = state.distance + 650;
    nextSpireAt = state.distance + 1100;
    nextWallAt = state.distance + 1500;
    buildCourse();
    say(sectorDef(startSector).name, 'Thread the rings. Mind the walls.', 2.6);
  }

  function damage(amount, events) {
    if (player.invulnerable > 0 || state.finished) return events;
    state.shield = Math.max(0, state.shield - amount);
    state.combo = 0;
    state.hits += 1;
    state.shake = Math.min(1, state.shake + 0.75);
    state.flash = 1;
    player.invulnerable = FLIGHT.invulnerableAfterHit;
    burst(player.x, player.y, '#ff9a5e', 16, 0.7);
    if (state.shield <= 0) {
      state.crashed = true;
      state.finished = true;
      say('AIRCRAFT DOWN', 'The canyon keeps another one.', 4);
      return events | EVENT_CRASH;
    }
    return events | EVENT_HIT;
  }

  /** The next feature the pilot must answer: a gate, or a storm wall's gap. */
  function nextTarget() {
    let best = null;
    for (const gate of state.gates) {
      if (!gate.done && gate.pos > state.distance) {
        best = { kind: 'gate', x: gate.cx, y: gate.cy, ahead: gate.pos - state.distance, gate };
        break;
      }
    }
    for (const wall of state.walls) {
      if (!wall.done && wall.pos > state.distance) {
        const ahead = wall.pos - state.distance;
        if (!best || ahead < best.ahead) {
          best = { kind: 'wall', x: wall.gapX, y: wall.gapY, ahead, wall };
        }
        break;
      }
    }
    if (state.sector >= 3) {
      return { kind: 'runway', x: 0, y: -0.62, ahead: RUN_LENGTH - state.distance };
    }
    return best;
  }

  /**
   * One fixed step. `input` is {x, y, boost, brake} from the controls (or an
   * autopilot). With `harmless` set (the title screen's demo flight) the aircraft
   * flies the course but nothing can hurt it and nothing scores.
   */
  function step(dt, input, harmless = false) {
    let events = 0;
    if (state.finished && !harmless) {
      state.shake = Math.max(0, state.shake - dt * 1.6);
      updateParticles(dt);
      return events;
    }
    const def = sectorDef();
    state.time += dt;

    // Wind: a slow gusting push in the storm sector, announced on the HUD.
    state.wind = (def.wind ?? 0) * Math.sin(state.time * 0.45) * (0.6 + 0.4 * Math.sin(state.time * 1.7));

    // Steering: velocity chases the stick, position follows velocity. Roll and
    // pitch are presentation, eased toward what the velocity implies.
    player.vx += (input.x * 1.05 - player.vx) * Math.min(1, FLIGHT.damping * dt)
      + state.wind * dt * 0.55;
    player.vy += (input.y * 0.85 - player.vy) * Math.min(1, FLIGHT.damping * dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.roll += (clamp(-player.vx * 0.85, -0.95, 0.95) - player.roll) * Math.min(1, 7 * dt);
    player.pitch += (clamp(player.vy * 0.5, -0.45, 0.45) - player.pitch) * Math.min(1, 6 * dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Throttle: cruise, boost on energy, brake for tight gates. Boosting into a
    // gate is worth more only because the combo clock is the pilot's nerve.
    state.boosting = Boolean(input.boost) && state.energy > 1;
    state.braking = Boolean(input.brake) && !state.boosting;
    if (state.boosting) state.energy = Math.max(0, state.energy - FLIGHT.boostDrain * dt);
    else state.energy = Math.min(FLIGHT.energyMax, state.energy + FLIGHT.energyRegen * dt);
    const targetKt = def.cruiseKt
      + (state.boosting ? FLIGHT.boostKt : 0)
      - (state.braking ? FLIGHT.brakeKt : 0);
    state.speedKt += (targetKt - state.speedKt) * Math.min(1, 1.6 * dt);
    const previousDistance = state.distance;
    state.distance += state.speedKt * KT_TO_MS * dt;
    buildCourse();

    // Canyon walls and floor.
    const limit = def.halfWidth;
    if (Math.abs(player.x) > limit) {
      player.x = clamp(player.x, -limit, limit);
      player.vx *= 0.35;
      if (!harmless) {
        state.shield = Math.max(0, state.shield - FLIGHT.scrapeDamage * dt);
        state.shake = Math.min(1, state.shake + dt * 2.2);
        if (random() < 0.5) burst(player.x, player.y - 0.1, '#ffd27a', 2, 0.45);
        if (state.shield <= 0) events = damage(1, events);
      }
    }
    if (player.y < -0.88) {
      player.y = -0.88;
      player.vy = Math.abs(player.vy) * 0.4;
      if (!harmless && state.sector < 3) events = damage(FLIGHT.floorDamage, events);
    }
    if (player.y > 1.0) {
      player.y = 1.0;
      player.vy = Math.min(player.vy, 0);
    }

    // Gates: judged as the aircraft crosses their plane.
    for (const gate of state.gates) {
      if (gate.done || gate.pos > state.distance) continue;
      if (gate.pos < previousDistance - 60) { gate.done = true; continue; }
      gate.done = true;
      if (harmless) continue;
      state.gatesSeen += 1;
      const off = Math.hypot(player.x - gate.cx, player.y - gate.cy);
      if (off <= gate.radius) {
        gate.hit = true;
        gate.perfect = off <= gate.radius * 0.34;
        state.gatesHit += 1;
        state.combo = Math.min(SCORE.maxCombo, state.combo + 1);
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const base = gate.gold ? SCORE.goldGate : SCORE.gate;
        const comboScale = 1 + 0.3 * (state.combo - 1);
        const gained = Math.round(base * comboScale
          + (gate.perfect ? SCORE.perfectBonus * comboScale : 0));
        state.score += gained;
        state.energy = Math.min(FLIGHT.energyMax, state.energy + FLIGHT.gateEnergy);
        burst(gate.cx, gate.cy, gate.gold ? '#ffe45e' : '#39e6ff', gate.perfect ? 26 : 16, 0.8);
        say(gate.perfect ? 'PERFECT THREAD' : gate.gold ? 'GOLD RING' : 'RING CLEARED',
          `+${gained} · combo x${state.combo}`, 1.5);
        events |= gate.perfect ? EVENT_GATE | EVENT_PERFECT : EVENT_GATE;
        if (gate.perfect) state.perfects += 1;
      } else {
        state.combo = 0;
        say('RING MISSED', 'Combo lost. The next one is already coming.', 1.5);
        events |= EVENT_MISS;
      }
    }

    // Rock spires: solid from the floor to their tip.
    for (const spire of state.spires) {
      if (spire.done || spire.pos > state.distance) continue;
      spire.done = true;
      if (harmless) continue;
      if (Math.abs(player.x - spire.x) < spire.width && player.y < spire.top) {
        say('SPIRE STRIKE', 'Shield took the hit. Climb or go around.', 1.8);
        events = damage(FLIGHT.spireDamage, events);
      }
    }

    // Storm walls: one gap, everything else is weather with intent.
    for (const wall of state.walls) {
      if (wall.done || wall.pos > state.distance) continue;
      wall.done = true;
      if (harmless) continue;
      const off = Math.hypot(player.x - wall.gapX, player.y - wall.gapY);
      if (off <= wall.gapRadius) {
        wall.cleared = true;
        state.score += 150;
        burst(wall.gapX, wall.gapY, '#c86bff', 18, 0.7);
        say('STORM WALL PIERCED', '+150 · through the eye of it', 1.6);
        events |= EVENT_WALL;
      } else {
        say('STORM WALL', 'The gap was the only way through.', 1.8);
        events = damage(FLIGHT.wallDamage, events);
      }
    }

    // Sector progression and the landing.
    const nowSector = sectorAt(state.distance);
    if (nowSector !== state.sector) {
      state.sector = nowSector;
      if (!harmless) {
        state.score += SCORE.sectorBonus;
        state.shield = Math.min(FLIGHT.shieldMax, state.shield + 18);
        events |= EVENT_SECTOR;
      }
      say(sectorDef(nowSector).name,
        nowSector >= 3 ? 'Line up on the lights. Descend to the strip.' : 'Shield patched +18. Keep threading.',
        2.8);
    }
    if (state.distance >= RUN_LENGTH && !state.finished) {
      const aligned = Math.abs(player.x) < 0.42 && player.y < -0.3 && state.speedKt < 215;
      if (aligned || harmless) {
        state.landed = true;
        state.finished = true;
        if (!harmless) {
          state.score += SCORE.landingBonus + Math.round(state.shield) * 5;
          events |= EVENT_WIN;
        }
        say('TOUCHDOWN · RUNWAY 27', 'She rolls out under the neon. Run complete.', 4);
      } else {
        // A go-around: circle back to the start of the approach, shield permitting.
        state.distance = SECTOR_STARTS[3];
        state.shield = Math.max(0, state.shield - 10);
        say('GO AROUND', 'Too high, too fast, or off the lights. Coming back.', 2.6);
        events |= EVENT_GO_AROUND;
        if (state.shield <= 0) events = damage(1, events);
      }
    }

    // Drop features well behind, keep the arrays short.
    if (state.gates.length > 24) state.gates = state.gates.filter((g) => g.pos > state.distance - 300);
    if (state.spires.length > 24) state.spires = state.spires.filter((s) => s.pos > state.distance - 300);
    if (state.walls.length > 12) state.walls = state.walls.filter((w) => w.pos > state.distance - 300);

    state.shake = Math.max(0, state.shake - dt * 1.7);
    state.flash = Math.max(0, state.flash - dt * 2.4);
    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= dt * 0.35;
      if (p.life >= p.maxLife) state.particles.splice(i, 1);
    }
  }

  /** Altitude in feet, as the HUD reports it. */
  function altitudeFt() {
    return Math.round(1650 + player.y * 980 + state.sector * 240);
  }

  /** Heading in degrees, swinging with the turn and the canyon's curve. */
  function headingDeg() {
    const curve = Math.cos(state.distance * 0.0016) * 14;
    const deg = sectorDef().heading + player.vx * 30 + curve;
    return ((Math.round(deg) % 360) + 360) % 360;
  }

  /** A letter grade for the debrief, from score and how clean the run was. */
  function grade() {
    if (state.crashed) return '—';
    const ratio = state.gatesSeen > 0 ? state.gatesHit / state.gatesSeen : 0;
    if (state.score >= 26000 && ratio > 0.8) return 'S';
    if (state.score >= 19000) return 'A';
    if (state.score >= 13000) return 'B';
    if (state.score >= 8000) return 'C';
    return 'D';
  }

  reset(0);
  return { state, reset, step, nextTarget, sectorDef, altitudeFt, headingDeg, grade };
}
