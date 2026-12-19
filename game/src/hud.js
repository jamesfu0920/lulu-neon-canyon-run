// The instrument panel and flight HUD: a compass tape across the top, big altitude,
// speed and heading readouts, score and combo, shield and energy bars, sector
// progress, and three lit round gauges along the bottom edge. Drawn large and
// high-contrast so the instruments read at a glance, even shrunk.

import { APPROACH, FIELD, FONT, MONO, PALETTE, SECTORS } from './config.js';
import { RUN_LENGTH, SECTOR_STARTS } from './world.js';

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, align = 'left', font = FONT, weight = 700) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function bar(ctx, x, y, w, h, fraction, color, label, valueText) {
  text(ctx, label, x, y - 13, 15, PALETTE.muted, 'left', FONT, 800);
  text(ctx, valueText, x + w, y - 13, 15, color, 'right', MONO, 700);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(120, 160, 190, 0.22)';
  ctx.fill();
  const filled = Math.max(0, Math.min(1, fraction)) * w;
  if (filled > 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, filled, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // Segment ticks, like a real gauge's divisions.
  ctx.strokeStyle = 'rgba(6, 12, 22, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 10; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + (w / 10) * i, y + 1);
    ctx.lineTo(x + (w / 10) * i, y + h - 1);
    ctx.stroke();
  }
}

function gauge(ctx, cx, cy, r, fraction, label, value, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6, 14, 26, 0.88)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, start, start + sweep);
  ctx.strokeStyle = 'rgba(120, 160, 190, 0.3)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, start, start + sweep * Math.max(0, Math.min(1, fraction)));
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.stroke();
  const angle = start + sweep * Math.max(0, Math.min(1, fraction));
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * (r - 14), cy + Math.sin(angle) * (r - 14));
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  text(ctx, value, cx, cy + r * 0.52, 17, PALETTE.ink, 'center', MONO, 700);
  text(ctx, label, cx, cy - r - 12, 13, PALETTE.muted, 'center', FONT, 800);
}

function compassTape(ctx, heading) {
  const w = 460;
  const x = FIELD.width / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 44, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, 36, 8);
  ctx.clip();
  const pxPerDeg = 4.2;
  const firstTick = Math.floor((heading - 60) / 5) * 5;
  for (let tick = firstTick; tick <= heading + 60; tick += 5) {
    const value = ((tick % 360) + 360) % 360;
    const tx = FIELD.width / 2 + (tick - heading) * pxPerDeg;
    const major = value % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.ink : PALETTE.muted;
    ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, y + 30);
    ctx.lineTo(tx, y + (major ? 18 : 24));
    ctx.stroke();
    if (major) {
      const label = value === 0 ? 'N' : value === 90 ? 'E' : value === 180 ? 'S' : value === 270 ? 'W'
        : String(value / 10).padStart(2, '0');
      text(ctx, label, tx, y + 13, 15, value % 90 === 0 ? PALETTE.gold : PALETTE.ink, 'center', MONO, 700);
    }
  }
  ctx.restore();
  // The lubber line: the heading the nose is actually on.
  ctx.beginPath();
  ctx.moveTo(FIELD.width / 2 - 9, y + 44);
  ctx.lineTo(FIELD.width / 2 + 9, y + 44);
  ctx.lineTo(FIELD.width / 2, y + 56);
  ctx.closePath();
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  text(ctx, `HDG ${String(heading).padStart(3, '0')}°`, FIELD.width / 2, y + 72, 20, PALETTE.gold, 'center', MONO, 800);
}

function sectorProgress(ctx, state) {
  const defs = [...SECTORS, APPROACH];
  const x = 28;
  const y = FIELD.height - 34;
  const w = 430;
  text(ctx, defs[state.sector].short, x, y - 16, 16, PALETTE.cyan, 'left', FONT, 800);
  const totalKm = (RUN_LENGTH / 1000).toFixed(1);
  const doneKm = (Math.min(state.distance, RUN_LENGTH) / 1000).toFixed(1);
  text(ctx, `${doneKm} / ${totalKm} km`, x + w, y - 16, 15, PALETTE.muted, 'right', MONO, 700);
  ctx.beginPath();
  ctx.roundRect(x, y, w, 10, 5);
  ctx.fillStyle = 'rgba(120, 160, 190, 0.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, w * Math.min(1, state.distance / RUN_LENGTH), 10, 5);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fill();
  // Sector boundary ticks.
  ctx.fillStyle = PALETTE.ink;
  for (let i = 1; i < 4; i += 1) {
    const tx = x + w * (SECTOR_STARTS[i] / RUN_LENGTH);
    ctx.fillRect(tx - 1, y - 3, 2, 16);
  }
}

/** Paint every instrument over the scene. `world` supplies the live readings. */
export function drawHud(ctx, world, showMessage = true) {
  const state = world.state;
  const heading = world.headingDeg();
  const altitude = world.altitudeFt();
  const speed = Math.round(state.speedKt);

  compassTape(ctx, heading);

  // Left stack: altitude and speed, the two numbers a pilot never stops reading.
  panel(ctx, 24, 96, 196, 128);
  text(ctx, 'ALTITUDE', 42, 120, 15, PALETTE.muted, 'left', FONT, 800);
  text(ctx, `${altitude.toLocaleString('en-US')}`, 42, 152, 40, PALETTE.ink, 'left', MONO, 800);
  text(ctx, 'ft', 196, 158, 18, PALETTE.muted, 'right', FONT, 700);
  text(ctx, 'AIRSPEED', 42, 188, 15, PALETTE.muted, 'left', FONT, 800);
  text(ctx, `${speed}`, 42, 214, 34, state.boosting ? PALETTE.gold : PALETTE.cyan, 'left', MONO, 800);
  text(ctx, state.boosting ? 'kt · BOOST' : state.braking ? 'kt · BRAKE' : 'kt', 196, 218, 16,
    state.boosting ? PALETTE.gold : PALETTE.muted, 'right', FONT, 800);

  // Right stack: score, combo and rings.
  panel(ctx, FIELD.width - 220, 96, 196, 128);
  text(ctx, 'SCORE', FIELD.width - 42, 120, 15, PALETTE.muted, 'right', FONT, 800);
  text(ctx, state.score.toLocaleString('en-US'), FIELD.width - 42, 152, 38, PALETTE.ink, 'right', MONO, 800);
  const comboColor = state.combo >= 5 ? PALETTE.gold : state.combo > 0 ? PALETTE.green : PALETTE.muted;
  text(ctx, state.combo > 0 ? `COMBO x${state.combo}` : 'COMBO —', FIELD.width - 42, 188, 22, comboColor, 'right', FONT, 900);
  text(ctx, `RINGS ${state.gatesHit}/${state.gatesSeen}`, FIELD.width - 42, 214, 17, PALETTE.muted, 'right', MONO, 700);

  // Shield and energy, bottom right where a warning cannot be missed.
  const bx = FIELD.width - 320;
  bar(ctx, bx, FIELD.height - 86, 292, 15, state.shield / 100,
    state.shield > 45 ? PALETTE.green : state.shield > 22 ? PALETTE.gold : PALETTE.red,
    'SHIELD', `${Math.ceil(state.shield)}%`);
  bar(ctx, bx, FIELD.height - 44, 292, 15, state.energy / 100, PALETTE.cyan,
    'BOOST ENERGY', `${Math.round(state.energy)}%`);

  sectorProgress(ctx, state);

  // Lit gauges along the bottom centre: speed, altitude, heading.
  const gy = FIELD.height - 58;
  gauge(ctx, FIELD.width / 2 - 118, gy, 42, speed / 320, 'SPEED kt', `${speed}`, PALETTE.cyan);
  gauge(ctx, FIELD.width / 2, gy, 46, altitude / 3400, 'ALTITUDE ft', `${altitude}`, PALETTE.green);
  gauge(ctx, FIELD.width / 2 + 118, gy, 42, heading / 360, 'HEADING', `${String(heading).padStart(3, '0')}°`, PALETTE.gold);

  // Wind warning in the storm sector.
  if (Math.abs(state.wind) > 0.16) {
    const dir = state.wind > 0 ? '▶▶' : '◀◀';
    panel(ctx, FIELD.width / 2 - 118, 104, 236, 40, 10);
    text(ctx, `WIND GUST ${dir}`, FIELD.width / 2, 124, 19, PALETTE.violet, 'center', FONT, 900);
  }

  // Low shield warning.
  if (state.shield <= 25 && !state.finished) {
    const blink = Math.floor(state.time * 2.4) % 2 === 0;
    if (blink) text(ctx, '⚠ SHIELD LOW', FIELD.width / 2, 168, 26, PALETTE.red, 'center', FONT, 900);
  }

  // The run's running commentary: ring results, sector names, warnings.
  if (showMessage && state.message && state.time < state.messageUntil) {
    const remaining = state.messageUntil - state.time;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remaining / 0.45);
    text(ctx, state.message, FIELD.width / 2, 212, 34, PALETTE.ink, 'center', FONT, 900);
    if (state.messageSub) text(ctx, state.messageSub, FIELD.width / 2, 244, 19, PALETTE.cyan, 'center', FONT, 700);
    ctx.restore();
  }
}
