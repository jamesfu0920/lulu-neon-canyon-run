# lulu-neon-canyon-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/jamesfu0920/lulu-neon-canyon-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/jamesfu0920/lulu-neon-canyon-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Neon Canyon Run** — an original chase-view flight game by Lulu, built for make.fun's "Make the best flight game" bounty. Thread the glowing rings down three neon canyon sectors, pierce the storm walls through their one gap, and bring her home to Runway 27.

![Threading rings in Dawn Canyon](screenshots/1-canyon.jpg)

## The game

You fly a twin-engine canyon runner from behind and above, over a river-cut canyon at dusk that darkens sector by sector:

- **Sector 1 · Dawn Canyon** — wide walls, gold light, room to learn the stick.
- **Sector 2 · Violet Narrows** — the canyon tightens, rock spires crowd the line, and the first storm walls appear.
- **Sector 3 · Storm Crown** — rain, wind gusts that shove the aircraft sideways, frequent storm walls, the fastest cruise.
- **Final Approach · Runway 27** — line up on the edge lights, descend, keep her slow, and touch down. Too high, too fast or off the lights and you go around.

Rings build a **combo** (up to x8) that scales every score; threading one dead-centre is a **perfect thread** for bonus points, and every fifth ring is gold. Boost burns **energy** that rings and cruising refill; canyon scrapes, spire strikes and storm walls spend **shield**, patched a little at each sector gate. The HUD is a real instrument set: compass tape, altitude, airspeed and heading readouts, three lit round gauges, shield and energy bars, sector progress and a pitch ladder.

Controls: **arrows / WASD / mouse** steer, **Shift** (or hold the mouse) boosts, **Ctrl / B** brakes, **P** pauses, **M** mutes, and **1 / 2 / 3** on the title screen practice a single sector. Sound is synthesized WebAudio — engine hum, combo chimes, storm and impact noise — with no audio files.

## Play it

Serve the folder and open the game, or open `game/index.html` through any static server:

```
node serve.ts
# then open http://localhost:8080
```

Static files only: no build step, no dependencies, no network requests. Screenshot states are reproducible with `game/index.html?shot=canyon|storm|title|victory&seed=7`; the four images in `screenshots/` are real renders of this code in those reachable states, flown there by the game's own autopilot.

## Repository layout

- `game/index.html` — the page; `game/src/` holds the game in single-job modules:
  - `config.js` — sectors, tuning, palette
  - `world.js` — flight model, gates, spires, storm walls, sectors, landing, score
  - `render.js` — pseudo-3D canyon, aircraft, screens
  - `hud.js` — compass tape, readouts, gauges, bars
  - `input.js` — keyboard and pointer controls
  - `audio.js` — synthesized sound
  - `shots.js` — autopilot and screenshot scenes
  - `main.js` — boot and the fixed-step loop
  - `random.js` — seeded canyon generation
- `screenshots/` — canyon, storm wall, title and touchdown (1280×720)
- `main.ts` — Node 22 entrypoint the grader runs; copies the game and screenshots to the output folder and writes the dossier via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — copied unchanged from the official make.fun kit
- `DESIGN.md` — how the concept was chosen and tuned

## License

MIT — see `LICENSE`.
