// Neon Canyon Run tuning: every number and colour the flight model and renderer share.
// The playfield is a fixed 1280x720 logical area, scaled to the window by the renderer,
// so no rule depends on the screen size. Distances are metres, speeds are knots,
// altitude is feet and headings are degrees, as the HUD reports them.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** How far ahead the world keeps gates, spires and storm walls spawned, in metres. */
export const SPAWN_AHEAD = 2800;

/** One canyon segment's length; the renderer draws one quad strip per segment. */
export const SEGMENT = 120;

/**
 * The three sectors of the run, then the landing approach. Each sector narrows the
 * canyon, raises the cruise speed and changes the light. `halfWidth` is the player's
 * lateral limit in normalised canyon units (1 is the first sector's wall).
 */
export const SECTORS = [
  {
    name: 'Sector 1 · Dawn Canyon',
    short: 'DAWN CANYON',
    length: 5200,
    halfWidth: 1.0,
    cruiseKt: 168,
    heading: 42,
    gateEvery: 430,
    gateRadius: 0.31,
    spireEvery: 1500,
    wallEvery: 0,
    wind: 0,
    sky: ['#1b2a52', '#7a3b69', '#e8836b'],
    sun: '#ffd9a0',
    wallBands: ['#8a4a3a', '#6e3a34', '#4c2a30'],
    wallBandsAlt: ['#9c5840', '#7c4438', '#57303a'],
    floor: '#33222e',
    rim: '#ffb37a',
    accent: '#39e6ff',
  },
  {
    name: 'Sector 2 · Violet Narrows',
    short: 'VIOLET NARROWS',
    length: 5600,
    halfWidth: 0.82,
    cruiseKt: 196,
    heading: 118,
    gateEvery: 400,
    gateRadius: 0.29,
    spireEvery: 1050,
    wallEvery: 2600,
    wind: 0.12,
    sky: ['#120e33', '#3d1e63', '#93386e'],
    sun: '#f2b8ff',
    wallBands: ['#5c3462', '#452a52', '#2e1e40'],
    wallBandsAlt: ['#6b3f70', '#52325e', '#38254a'],
    floor: '#211631',
    rim: '#e07aff',
    accent: '#39e6ff',
  },
  {
    name: 'Sector 3 · Storm Crown',
    short: 'STORM CROWN',
    length: 6000,
    halfWidth: 0.7,
    cruiseKt: 224,
    heading: 276,
    gateEvery: 380,
    gateRadius: 0.27,
    spireEvery: 850,
    wallEvery: 1700,
    wind: 0.42,
    sky: ['#060b1e', '#14264d', '#2c4a6e'],
    sun: '#bfe3ff',
    wallBands: ['#2c3a58', '#222e48', '#161f36'],
    wallBandsAlt: ['#35466a', '#293858', '#1c2742'],
    floor: '#101827',
    rim: '#5fd0ff',
    accent: '#ffe45e',
  },
];

/** The final approach after sector 3: line up on the runway and put her down. */
export const APPROACH = {
  name: 'Final Approach · Runway 27',
  short: 'RUNWAY 27',
  length: 1900,
  halfWidth: 0.85,
  cruiseKt: 150,
  heading: 270,
  gateEvery: 400,
  gateRadius: 0.33,
  spireEvery: 2000,
  wallEvery: 0,
  wind: 0.05,
  sky: ['#0a1430', '#27406e', '#b8645e'],
  sun: '#ffd9a0',
  wallBands: ['#4a3a52', '#382c44', '#261e34'],
  wallBandsAlt: ['#57445e', '#42344e', '#2e243c'],
  floor: '#1a1c2c',
  rim: '#ffb37a',
  accent: '#4dff9d',
};

export const FLIGHT = {
  /** Lateral and vertical steering acceleration, and how fast velocity settles. */
  steerAccel: 2.6,
  climbAccel: 2.2,
  damping: 2.5,
  /** Boost and brake offsets from cruise speed, in knots. */
  boostKt: 74,
  brakeKt: 58,
  /** Energy: boost drains it, gates and plain cruising refill it. */
  energyMax: 100,
  boostDrain: 26,
  energyRegen: 7,
  gateEnergy: 14,
  /** Shield: the hull's one resource. Scrapes, spires and storm walls spend it. */
  shieldMax: 100,
  scrapeDamage: 16,
  spireDamage: 22,
  wallDamage: 26,
  floorDamage: 12,
  invulnerableAfterHit: 1.1,
};

export const SCORE = {
  gate: 100,
  perfectBonus: 100,
  goldGate: 300,
  maxCombo: 8,
  sectorBonus: 500,
  landingBonus: 1000,
};

export const PALETTE = {
  ink: '#eaf6ff',
  muted: '#9db8cc',
  panel: 'rgba(8, 16, 30, 0.78)',
  panelEdge: 'rgba(95, 208, 255, 0.55)',
  cyan: '#39e6ff',
  gold: '#ffe45e',
  green: '#4dff9d',
  red: '#ff5470',
  violet: '#c86bff',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-canyon-run.best';
