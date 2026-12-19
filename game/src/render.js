// Drawing only: the world's state and the current screen in, pixels out. A pseudo-3D
// chase view down a neon canyon — segment quads for the strata walls and river floor,
// projected rings, rock spires and storm walls, a built-looking aircraft banking in
// the foreground, and the instrument HUD over it all. The 1280x720 playfield is
// scaled to fit the window and centred.

import { FIELD, FONT, MONO, PALETTE, SEGMENT } from './config.js';
import { hash01 } from './random.js';
import { drawHud } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /**
   * Project a point `ahead` metres in front of the aircraft, at normalised canyon
   * position (nx, ny), to screen pixels. The canyon's centreline curves with
   * distance; the camera follows the aircraft part-way, so the aircraft stays in
   * frame while the world answers the stick.
   */
  function makeProjector(state) {
    const horizon = 322 - state.player.y * 44;
    return function project(ahead, nx, ny) {
      const d = Math.max(-140, ahead);
      const s = 250 / (250 + Math.max(0, d));
      const curve = Math.sin((state.distance + d) * 0.0016) * 150
        + Math.sin((state.distance + d) * 0.00043) * 210;
      return {
        x: FIELD.width / 2 + (nx - state.player.x * 0.62) * 565 * s + curve * s * s,
        y: horizon - (ny - state.player.y * 0.38) * 305 * s,
        s,
      };
    };
  }

  function quad(points, fill) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawSky(state, def) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, def.sky[0]);
    grad.addColorStop(0.52, def.sky[1]);
    grad.addColorStop(0.78, def.sky[2]);
    grad.addColorStop(1, def.floor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stars, denser as the sectors darken.
    const starCount = state.sector === 0 ? 70 : state.sector === 1 ? 130 : 190;
    ctx.fillStyle = 'rgba(234, 246, 255, 0.85)';
    for (let i = 0; i < starCount; i += 1) {
      const sx = hash01(i * 17 + 3) * FIELD.width;
      const sy = hash01(i * 31 + 7) * 300;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 1.3 + i));
      ctx.globalAlpha = tw * (1 - sy / 340);
      ctx.fillRect(sx, sy, hash01(i * 7) > 0.85 ? 2.6 : 1.6, 1.6);
    }
    ctx.globalAlpha = 1;

    // The low sun (or storm moon) the canyon runs toward.
    const sunX = FIELD.width / 2 + Math.sin(state.distance * 0.00043) * 150;
    const sunY = 296 - state.player.y * 30;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, def.sun);
    glow.addColorStop(0.22, 'rgba(255, 210, 160, 0.5)');
    glow.addColorStop(1, 'rgba(255, 210, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fillStyle = def.sun;
    ctx.fill();

    // Distant mesas on the horizon, parallaxed against the run.
    ctx.fillStyle = 'rgba(20, 18, 44, 0.55)';
    for (let i = 0; i < 9; i += 1) {
      const base = ((i * 260 - (state.distance * 0.35) % 2340) + 2340) % 2340 - 420;
      const w = 190 + hash01(i * 13) * 170;
      const h = 46 + hash01(i * 29) * 74;
      const top = 330 - state.player.y * 26 - h;
      ctx.beginPath();
      ctx.moveTo(base, 336 - state.player.y * 26);
      ctx.lineTo(base + w * 0.18, top);
      ctx.lineTo(base + w * 0.82, top);
      ctx.lineTo(base + w, 336 - state.player.y * 26);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawCanyon(state, def, project) {
    const approach = state.sector >= 3;
    const rows = [];
    for (let d = 2760; d >= -SEGMENT; d -= SEGMENT) {
      const segIndex = Math.floor((state.distance + d) / SEGMENT);
      const wobble = Math.sin((state.distance + d) * 0.004) * 0.07;
      const floorHalf = def.halfWidth + 0.38 + wobble;
      const topHalf = floorHalf + 0.95 + hash01(segIndex * 3) * 0.3;
      const topY = 0.78 + hash01(segIndex * 5 + 1) * 0.34;
      rows.push({
        d,
        segIndex,
        floorHalf,
        lt: project(d, -topHalf, topY),
        lb: project(d, -floorHalf, -1.06),
        rb: project(d, floorHalf, -1.06),
        rt: project(d, topHalf, topY),
        riverL: project(d, -0.12, -1.05),
        riverR: project(d, 0.12, -1.05),
        stripL: project(d, -0.46, -1.05),
        stripR: project(d, 0.46, -1.05),
      });
    }
    // Far to near, so nearer rock paints over farther rock.
    for (let i = 0; i < rows.length - 1; i += 1) {
      const far = rows[i];
      const near = rows[i + 1];
      const bands = far.segIndex % 2 === 0 ? def.wallBands : def.wallBandsAlt;
      const shade = clamp(1 - far.d / 3200, 0.25, 1);
      // Three strata bands per wall, interpolated between rim and floor.
      for (let b = 0; b < 3; b += 1) {
        const t0 = b / 3;
        const t1 = (b + 1) / 3;
        const mix = (top, bottom, t) => ({
          x: top.x + (bottom.x - top.x) * t,
          y: top.y + (bottom.y - top.y) * t,
        });
        ctx.globalAlpha = 0.35 + shade * 0.65;
        quad([mix(far.lt, far.lb, t0), mix(far.lt, far.lb, t1),
          mix(near.lt, near.lb, t1), mix(near.lt, near.lb, t0)], bands[b]);
        quad([mix(far.rt, far.rb, t0), mix(far.rt, far.rb, t1),
          mix(near.rt, near.rb, t1), mix(near.rt, near.rb, t0)], bands[b]);
      }
      ctx.globalAlpha = 1;
      // Canyon floor, then the river or the runway down its middle. A seam across
      // each segment makes the ground's speed readable.
      quad([far.lb, far.rb, near.rb, near.lb], def.floor);
      ctx.beginPath();
      ctx.moveTo(far.lb.x, far.lb.y);
      ctx.lineTo(far.rb.x, far.rb.y);
      ctx.strokeStyle = 'rgba(160, 200, 230, 0.13)';
      ctx.lineWidth = Math.max(1, 2.2 * far.lb.s);
      ctx.stroke();
      if (approach) {
        quad([far.stripL, far.stripR, near.stripR, near.stripL], '#2a3140');
        if (far.segIndex % 2 === 0) {
          const cl = project(far.d, -0.035, -1.04);
          const cr = project(far.d, 0.035, -1.04);
          const nl = project(near.d, -0.035, -1.04);
          const nr = project(near.d, 0.035, -1.04);
          quad([cl, cr, nr, nl], '#e8f2ff');
        }
        // Runway edge lights.
        for (const side of [-0.5, 0.5]) {
          const p = project(far.d, side, -1.0);
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1.4, 5 * p.s), 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.gold;
          ctx.fill();
        }
      } else {
        quad([far.riverL, far.riverR, near.riverR, near.riverL],
          state.sector === 2 ? '#14425e' : '#175a72');
        // A bright thread of current down the river's centre.
        const cl = project(far.d, -0.03, -1.04);
        const cr = project(far.d, 0.03, -1.04);
        const nl = project(near.d, -0.03, -1.04);
        const nr = project(near.d, 0.03, -1.04);
        ctx.globalAlpha = 0.5 + shade * 0.5;
        quad([cl, cr, nl, nr], PALETTE.cyan);
        ctx.globalAlpha = 1;
      }
    }
    // Neon rim lines along both canyon lips and the floor edges.
    ctx.lineJoin = 'round';
    for (const key of ['lt', 'rt']) {
      ctx.beginPath();
      rows.forEach((row, i) => {
        if (i === 0) ctx.moveTo(row[key].x, row[key].y);
        else ctx.lineTo(row[key].x, row[key].y);
      });
      ctx.strokeStyle = def.rim;
      ctx.lineWidth = 3;
      ctx.shadowColor = def.rim;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    for (const key of ['lb', 'rb']) {
      ctx.beginPath();
      rows.forEach((row, i) => {
        if (i === 0) ctx.moveTo(row[key].x, row[key].y);
        else ctx.lineTo(row[key].x, row[key].y);
      });
      ctx.strokeStyle = 'rgba(57, 230, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawSpires(state, def, project) {
    const sorted = [...state.spires].sort((a, b) => b.pos - a.pos);
    for (const spire of sorted) {
      const ahead = spire.pos - state.distance;
      if (ahead < -80 || ahead > 2700) continue;
      const baseL = project(ahead, spire.x - spire.width, -1.06);
      const baseR = project(ahead, spire.x + spire.width, -1.06);
      const tip = project(ahead, spire.x, spire.top);
      const shade = clamp(1 - ahead / 3000, 0.3, 1);
      ctx.globalAlpha = 0.45 + shade * 0.55;
      quad([baseL, baseR, tip], def.wallBands[2]);
      // A lit facet down the spire's sunward face, so it reads as rock, not a sign.
      const mid = project(ahead, spire.x + spire.width * 0.25, -1.06);
      quad([mid, baseR, tip], def.wallBands[0]);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(baseL.x, baseL.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(baseR.x, baseR.y);
      ctx.strokeStyle = def.rim;
      ctx.lineWidth = Math.max(1, 2.4 * tip.s);
      ctx.stroke();
      // A warning beacon on tall spires.
      if (spire.top > 0.15 && Math.floor(state.time * 1.6 + spire.pos) % 2 === 0) {
        ctx.beginPath();
        ctx.arc(tip.x, tip.y - 4, Math.max(1.6, 4.5 * tip.s), 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.red;
        ctx.fill();
      }
    }
  }

  function drawWalls(state, project) {
    const sorted = [...state.walls].sort((a, b) => b.pos - a.pos);
    for (const wall of sorted) {
      const ahead = wall.pos - state.distance;
      if (ahead < -60 || ahead > 2700) continue;
      // The wall fills the canyon's cross-section: rim to rim, floor to sky.
      const tl = project(ahead, -2.1, 1.35);
      const tr = project(ahead, 2.1, 1.35);
      const br = project(ahead, 1.45, -1.1);
      const bl = project(ahead, -1.45, -1.1);
      const gap = project(ahead, wall.gapX, wall.gapY);
      const gapR = wall.gapRadius * 565 * gap.s;
      const wallPath = () => {
        ctx.beginPath();
        ctx.moveTo(tl.x, tl.y);
        ctx.lineTo(tr.x, tr.y);
        ctx.lineTo(br.x, br.y);
        ctx.lineTo(bl.x, bl.y);
        ctx.closePath();
        ctx.moveTo(gap.x + gapR, gap.y);
        ctx.arc(gap.x, gap.y, gapR, 0, Math.PI * 2, true);
      };
      wallPath();
      ctx.fillStyle = 'rgba(104, 52, 204, 0.30)';
      ctx.fill('evenodd');
      // Storm cells boiling inside the wall, clipped to its face.
      ctx.save();
      wallPath();
      ctx.clip('evenodd');
      for (let i = 0; i < 26; i += 1) {
        const seed = Math.floor(wall.pos) + i * 137;
        const cx = tl.x + hash01(seed) * (tr.x - tl.x);
        const cy = tl.y + hash01(seed + 1) * (bl.y - tl.y);
        const cr = (30 + hash01(seed + 2) * 90) * gap.s + 8;
        const blob = ctx.createRadialGradient(cx, cy, 2, cx, cy, cr);
        blob.addColorStop(0, i % 3 === 0 ? 'rgba(190, 130, 255, 0.20)' : 'rgba(60, 30, 130, 0.22)');
        blob.addColorStop(1, 'rgba(60, 30, 130, 0)');
        ctx.fillStyle = blob;
        ctx.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
      }
      ctx.restore();
      // Lightning crawling over the wall face.
      ctx.strokeStyle = 'rgba(200, 160, 255, 0.75)';
      ctx.lineWidth = Math.max(1, 2 * gap.s);
      for (let i = 0; i < 3; i += 1) {
        const seed = Math.floor(state.time * 7) * 31 + i * 101 + Math.floor(wall.pos);
        let px = tl.x + hash01(seed) * (tr.x - tl.x);
        let py = tl.y + hash01(seed + 1) * 60 * gap.s;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let step = 0; step < 4; step += 1) {
          px += (hash01(seed + step * 3) - 0.5) * 90 * gap.s;
          py += 70 * gap.s;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // The gap's ring: the only way through, lit like a gate.
      ctx.beginPath();
      ctx.arc(gap.x, gap.y, gapR, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.violet;
      ctx.lineWidth = Math.max(2, 7 * gap.s);
      ctx.shadowColor = PALETTE.violet;
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (ahead < 900 && ahead > 0) {
        ctx.font = `800 ${Math.max(13, 21 * gap.s + 8)}px ${FONT}`;
        ctx.fillStyle = PALETTE.violet;
        ctx.textAlign = 'center';
        ctx.fillText(`STORM WALL ${Math.round(ahead)}m`, gap.x, gap.y - gapR - 16);
      }
    }
  }

  function drawGates(state, project, nextGate) {
    const sorted = [...state.gates].sort((a, b) => b.pos - a.pos);
    for (const gate of sorted) {
      const ahead = gate.pos - state.distance;
      if (ahead < 12 || ahead > 2700) continue;
      const c = project(ahead, gate.cx, gate.cy);
      const r = gate.radius * 565 * c.s;
      if (r < 3) continue;
      const isNext = gate === nextGate;
      const color = gate.done
        ? (gate.hit ? 'rgba(77, 255, 157, 0.5)' : 'rgba(255, 84, 112, 0.4)')
        : gate.gold ? PALETTE.gold : PALETTE.cyan;
      // Soft halo, then the ring itself, then rotating ticks so it feels powered.
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = isNext ? 0.35 : 0.18;
      ctx.lineWidth = Math.max(2, 16 * c.s);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.6, 6.5 * c.s);
      ctx.shadowColor = color;
      ctx.shadowBlur = isNext ? 18 : 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, 3.4 * c.s);
      for (let i = 0; i < 8; i += 1) {
        const a = state.time * (isNext ? 1.6 : 0.7) + (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(c.x + Math.cos(a) * r * 1.06, c.y + Math.sin(a) * r * 1.06);
        ctx.lineTo(c.x + Math.cos(a) * r * 1.22, c.y + Math.sin(a) * r * 1.22);
        ctx.stroke();
      }
      // Centre pip: aim here for the perfect thread.
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(1.6, 4.5 * c.s), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      if (isNext && ahead > 0) {
        ctx.font = `800 19px ${MONO}`;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.fillText(`${gate.gold ? 'GOLD RING' : 'RING'} ${Math.round(ahead)}m`, c.x, c.y + r + 34);
        // Chevrons pulling the eye to the ring.
        const bob = Math.sin(state.time * 5) * 5;
        ctx.beginPath();
        ctx.moveTo(c.x - 16, c.y - r - 52 + bob);
        ctx.lineTo(c.x, c.y - r - 38 + bob);
        ctx.lineTo(c.x + 16, c.y - r - 52 + bob);
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
  }

  function drawParticles(state, project) {
    for (const p of state.particles) {
      const at = project(30, p.x, p.y);
      const fade = 1 - p.life / p.maxLife;
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.arc(at.x, at.y, p.size * (1.6 - fade * 0.6), 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Speed streaks past the canopy, faster and longer on boost.
    const streaks = state.boosting ? 46 : 24;
    ctx.strokeStyle = 'rgba(200, 240, 255, 0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < streaks; i += 1) {
      const cycle = (hash01(i * 41) + state.distance * 0.004 * (1 + hash01(i * 3))) % 1;
      const angle = hash01(i * 53) * Math.PI * 2;
      const dist = 130 + cycle * 620;
      const x = FIELD.width / 2 + Math.cos(angle) * dist * 1.25;
      const y = 360 + Math.sin(angle) * dist * 0.72;
      const len = 8 + cycle * (state.boosting ? 46 : 26);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len * 0.72);
      ctx.stroke();
    }
    // Storm rain in sector 3.
    if (state.sector === 2) {
      ctx.strokeStyle = 'rgba(160, 210, 255, 0.35)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 90; i += 1) {
        const rx = (hash01(i * 61) * FIELD.width + state.time * 260) % FIELD.width;
        const ry = (hash01(i * 71) * FIELD.height + state.time * 900) % FIELD.height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 22);
        ctx.stroke();
      }
    }
  }

  /** The aircraft: a twin-engine canyon runner seen from behind and above. */
  function drawAircraft(state) {
    const p = state.player;
    const x = FIELD.width / 2 + p.x * 205;
    const y = 496 - p.y * 80 + Math.sin(state.time * 2.1) * 3;
    const blink = p.invulnerable > 0 && Math.floor(state.time * 14) % 2 === 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.roll * 0.82);
    ctx.scale(1, 1 - Math.abs(p.pitch) * 0.22);
    if (blink) ctx.globalAlpha = 0.45;

    // Engine glow first, under everything.
    const flame = state.boosting ? 74 + Math.sin(state.time * 42) * 12 : 38 + Math.sin(state.time * 30) * 6;
    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(side * 34, 34, side * 34, 34 + flame);
      grad.addColorStop(0, 'rgba(190, 245, 255, 0.95)');
      grad.addColorStop(0.35, state.boosting ? 'rgba(255, 190, 80, 0.9)' : 'rgba(80, 200, 255, 0.8)');
      grad.addColorStop(1, 'rgba(80, 160, 255, 0)');
      ctx.beginPath();
      ctx.moveTo(side * 34 - 11, 32);
      ctx.lineTo(side * 34 + 11, 32);
      ctx.lineTo(side * 34, 34 + flame);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    const hull = ctx.createLinearGradient(0, -86, 0, 46);
    hull.addColorStop(0, '#dfe9f4');
    hull.addColorStop(0.45, '#8fa8c4');
    hull.addColorStop(1, '#46586e');
    const wingGrad = ctx.createLinearGradient(-190, 0, 190, 0);
    wingGrad.addColorStop(0, '#5a708c');
    wingGrad.addColorStop(0.5, '#aebfd4');
    wingGrad.addColorStop(1, '#5a708c');

    // Swept main wings with neon leading edges and tip pods.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 22, -18);
      ctx.lineTo(side * 188, 44);
      ctx.lineTo(side * 196, 60);
      ctx.lineTo(side * 96, 44);
      ctx.lineTo(side * 30, 34);
      ctx.closePath();
      ctx.fillStyle = wingGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 34, 52, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 22, -18);
      ctx.lineTo(side * 188, 44);
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = PALETTE.cyan;
      ctx.shadowBlur = 9;
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Wing stripes.
      ctx.beginPath();
      ctx.moveTo(side * 78, 2);
      ctx.lineTo(side * 128, 34);
      ctx.lineTo(side * 112, 40);
      ctx.lineTo(side * 66, 12);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 120, 90, 0.85)';
      ctx.fill();
      // Navigation light: red left, green right, blinking.
      const lit = Math.floor(state.time * 1.8) % 2 === 0;
      ctx.beginPath();
      ctx.arc(side * 192, 52, lit ? 6 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = side < 0 ? PALETTE.red : PALETTE.green;
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = lit ? 14 : 0;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Tail fins.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 26, 8);
      ctx.lineTo(side * 62, 52);
      ctx.lineTo(side * 40, 56);
      ctx.lineTo(side * 18, 34);
      ctx.closePath();
      ctx.fillStyle = '#6d84a2';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 34, 52, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Fuselage: a tapered body with a lit canopy and spine stripe.
    ctx.beginPath();
    ctx.moveTo(0, -92);
    ctx.bezierCurveTo(24, -70, 34, -28, 34, 12);
    ctx.bezierCurveTo(34, 36, 24, 48, 12, 50);
    ctx.lineTo(-12, 50);
    ctx.bezierCurveTo(-24, 48, -34, 36, -34, 12);
    ctx.bezierCurveTo(-34, -28, -24, -70, 0, -92);
    ctx.closePath();
    ctx.fillStyle = hull;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 34, 52, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(7, -30);
    ctx.lineTo(7, 44);
    ctx.lineTo(-7, 44);
    ctx.lineTo(-7, -30);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 120, 90, 0.9)';
    ctx.fill();

    const canopy = ctx.createLinearGradient(0, -76, 0, -18);
    canopy.addColorStop(0, '#bdf3ff');
    canopy.addColorStop(0.5, '#2e7fb8');
    canopy.addColorStop(1, '#123a5e');
    ctx.beginPath();
    ctx.ellipse(0, -46, 15, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = canopy;
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 26, 44, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-5, -58, 5, 13, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();

    // Engine intakes and exhausts.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 34, 38, 13, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1c2a3c';
      ctx.fill();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    // Shield shimmer while invulnerable after a hit.
    if (p.invulnerable > 0) {
      ctx.beginPath();
      ctx.ellipse(0, -8, 150, 78, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(57, 230, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.shadowColor = PALETTE.cyan;
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function drawPitchLadder(state) {
    // A small artificial-horizon ladder around the nose, as a real HUD carries.
    const cx = FIELD.width / 2 + state.player.x * 205;
    const cy = 404 - state.player.y * 80;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.player.roll * 0.55);
    ctx.strokeStyle = 'rgba(77, 255, 157, 0.8)';
    ctx.lineWidth = 2.4;
    for (const [dy, w] of [[-56, 44], [-28, 62], [28, 62], [56, 44]]) {
      ctx.beginPath();
      ctx.moveTo(-w - 26, dy);
      ctx.lineTo(-26, dy);
      ctx.moveTo(26, dy);
      ctx.lineTo(w + 26, dy);
      ctx.stroke();
    }
    // Flight-path marker.
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(-13, 0);
    ctx.moveTo(13, 0);
    ctx.lineTo(34, 0);
    ctx.moveTo(0, -13);
    ctx.lineTo(0, -26);
    ctx.stroke();
    ctx.restore();
  }

  function panelBox(x, y, w, h) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fillStyle = 'rgba(6, 13, 26, 0.82)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function line(value, x, y, size, color, align = 'center', font = FONT, weight = 700) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function drawTitle(state, best) {
    panelBox(56, 84, 560, 552);
    line('NEON', 92, 158, 76, PALETTE.cyan, 'left', FONT, 900);
    line('CANYON RUN', 92, 228, 76, PALETTE.ink, 'left', FONT, 900);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(94, 272, 210, 5);
    line('Thread the rings. Pierce the storm walls.', 92, 306, 21, PALETTE.muted, 'left');
    line('Bring her home to Runway 27.', 92, 336, 21, PALETTE.muted, 'left');
    const rows = [
      ['STEER', 'Arrows / WASD / mouse'],
      ['BOOST · BRAKE', 'Shift / hold mouse · Ctrl or B'],
      ['PAUSE · SOUND', 'P · M'],
      ['PRACTICE SECTOR', '1 Dawn · 2 Violet · 3 Storm'],
    ];
    rows.forEach(([key, value], i) => {
      const y = 392 + i * 40;
      line(key, 92, y, 17, PALETTE.cyan, 'left', FONT, 900);
      line(value, 580, y, 19, PALETTE.ink, 'right');
    });
    line('3 sectors · combo rings · shield & energy · one landing', 92, 566, 17, PALETTE.muted, 'left');
    const pulse = 0.72 + 0.28 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = pulse;
    line('PRESS SPACE OR CLICK TO FLY', 336, 606, 24, PALETTE.gold, 'center', FONT, 900);
    ctx.restore();
    if (best > 0) line(`BEST ${best.toLocaleString('en-US')}`, 580, 120, 19, PALETTE.gold, 'right', MONO, 800);
  }

  function drawDebrief(world, best, won) {
    const state = world.state;
    panelBox(FIELD.width / 2 - 330, 92, 660, 536);
    line(won ? 'TOUCHDOWN' : 'AIRCRAFT DOWN', FIELD.width / 2, 158, 58,
      won ? PALETTE.green : PALETTE.red, 'center', FONT, 900);
    line(won ? 'Runway 27 · run complete' : 'The canyon keeps another one',
      FIELD.width / 2, 206, 21, PALETTE.muted);
    if (won) {
      ctx.beginPath();
      ctx.arc(FIELD.width / 2 + 238, 158, 44, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.stroke();
      line(world.grade(), FIELD.width / 2 + 238, 160, 52, PALETTE.gold, 'center', FONT, 900);
      line('GRADE', FIELD.width / 2 + 238, 216, 14, PALETTE.muted, 'center', FONT, 800);
    }
    const rows = [
      ['SCORE', state.score.toLocaleString('en-US')],
      ['BEST', Math.max(best, state.score).toLocaleString('en-US')],
      ['RINGS THREADED', `${state.gatesHit} / ${state.gatesSeen}`],
      ['PERFECT THREADS', `${state.perfects}`],
      ['BEST COMBO', `x${Math.max(1, state.bestCombo)}`],
      ['HITS TAKEN', `${state.hits}`],
      ['SHIELD REMAINING', `${Math.ceil(state.shield)}%`],
      ['DISTANCE FLOWN', `${(Math.min(state.distance, 18600) / 1000).toFixed(1)} km`],
    ];
    rows.forEach(([key, value], i) => {
      const y = 262 + i * 40;
      line(key, FIELD.width / 2 - 268, y, 18, PALETTE.muted, 'left', FONT, 800);
      line(value, FIELD.width / 2 + 268, y, 24, PALETTE.ink, 'right', MONO, 800);
    });
    const pulse = 0.72 + 0.28 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = pulse;
    line('PRESS SPACE TO FLY AGAIN', FIELD.width / 2, 592, 23, PALETTE.gold, 'center', FONT, 900);
    ctx.restore();
  }

  function drawPaused() {
    panelBox(FIELD.width / 2 - 260, 240, 520, 240);
    line('PAUSED', FIELD.width / 2, 312, 52, PALETTE.ink, 'center', FONT, 900);
    line('The canyon waits. Press P or Space to resume.', FIELD.width / 2, 372, 20, PALETTE.muted);
    line('Arrows / WASD / mouse steer · Shift boosts · Ctrl brakes', FIELD.width / 2, 416, 17, PALETTE.cyan);
  }

  /** Paint one frame: the scene, the HUD, and the current screen's panel. */
  function draw(world, screen, best) {
    const state = world.state;
    const def = world.sectorDef();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#060b1e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();
    if (state.shake > 0.01) {
      const mag = state.shake * 13;
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }
    const project = makeProjector(state);
    const target = world.nextTarget();
    const nextGate = target && target.kind === 'gate' ? target.gate : null;
    drawSky(state, def);
    drawCanyon(state, def, project);
    drawSpires(state, def, project);
    drawWalls(state, project);
    drawGates(state, project, nextGate);
    drawParticles(state, project);
    drawAircraft(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawPitchLadder(state);
    ctx.restore();

    // Vignette and hit flash, over the scene but under the instruments.
    const vig = ctx.createRadialGradient(640, 360, 340, 640, 360, 820);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,4,12,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (state.flash > 0.02) {
      ctx.fillStyle = `rgba(255, 70, 80, ${state.flash * 0.22})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.boosting && screen === SCREEN_PLAY) {
      ctx.strokeStyle = 'rgba(255, 228, 94, 0.5)';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, FIELD.width - 8, FIELD.height - 8);
    }

    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
    } else if (screen === SCREEN_WIN) {
      drawHud(ctx, world, false);
      drawDebrief(world, best, true);
    } else if (screen === SCREEN_OVER) {
      drawHud(ctx, world, false);
      drawDebrief(world, best, false);
    } else {
      drawHud(ctx, world);
      if (screen === SCREEN_PAUSED) drawPaused();
    }
  }

  return { draw };
}
