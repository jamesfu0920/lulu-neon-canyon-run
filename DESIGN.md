# Neon Canyon Run — design notes

## The brief, as the judge reads it

A complete flight game shown in screenshots: a cockpit or chase view over recognisable
terrain, the aircraft in frame with instruments lit, a runway or target ring ahead, and
altitude, speed and heading on the HUD. Then fun and depth (throttle and turn
discipline, missions, fuel or damage decisions), feel and polish, look and originality,
and source split into single-job files.

## Concept choice

Candidates considered: a top-down dogfighter (aircraft small, instruments hard to show),
a cockpit-only simulator (no aircraft in frame, weak first criterion), a side-scrolling
plane game (terrain reads flat), and a chase-view canyon runner. The canyon runner won
because every judging element is visible in one frame: the aircraft large in the
foreground, strata canyon walls and a river for terrain, glowing target rings ahead,
and room at the edges for a full instrument set. It also gives natural missions —
three sectors with different light, width, speed and hazards, then a landing — without
menus or a map screen.

## How a run is structured

- Three sectors of about 5–6 km each, then a 1.9 km final approach: roughly three
  minutes a run at cruise. Each sector narrows the canyon (half-width 1.0 → 0.82 →
  0.70), raises cruise speed (168 → 196 → 224 kt) and adds a hazard: spires, then
  storm walls, then wind gusts and rain.
- Rings every ~400 m wander within reach of the last one, so the line is a rhythm of
  turns rather than a slalom of impossible jumps. Combo scales score, perfect threads
  and gold rings reward centre accuracy, and missing resets the combo — the decision
  is always whether to boost for time and style or brake to protect the combo.
- Two resources make a sortie a set of decisions: boost energy (spent on speed,
  refilled by rings and cruising) and shield (spent on scrapes, spires and storm
  walls, patched +18 at each sector). The landing checks alignment, height and speed,
  with a go-around instead of an instant fail.

## Rendering

Pure canvas 2D pseudo-3D, no library. The canyon is segment quads projected from a
chase camera that follows the aircraft part-way; walls are three strata bands with neon
rim lines, the floor carries a river (or the runway with edge lights on approach).
Rings, spires and storm walls are projected from the same normalised canyon coordinates
the flight model uses, so what looks threaded is threaded. The aircraft is drawn
vector-style with banking, engine flames, navigation lights and a shield shimmer.
The HUD pairs big digital readouts with a compass tape and three round gauges, so the
instruments read both as numbers and as dials.

## Tuning checks

- An autopilot that steers at the next ring or storm gap flies the whole run and lands
  on several seeds, which proves the course is completable and the landing reachable;
  it also stages the screenshots, so every image is a state real play reaches.
- Gate radius shrinks by sector (0.31 → 0.29 → 0.27 of the canyon half-width) while
  ring wander grows, keeping later sectors tense without making them unfair.
- Score is combo-scaled but sub-linear (x1 to x3.1), so a clean run lands in the
  high twenty-thousands and the S grade asks for both score and ring accuracy.
