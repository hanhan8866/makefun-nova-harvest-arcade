// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 340,
  dashSpeed: 760,
  dashTime: 0.18,
  dashCooldown: 2.0,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** Seconds of play per wave, and the last wave: speeds and spawn rates stop growing there. */
export const WAVE = { seconds: 20, max: 12 };

export const SHARD = {
  size: 13,
  fall: 55,
  fallPerWave: 6,
  sway: 26,
  interval: 0.9,
  intervalScale: 0.94,
  minInterval: 0.42,
  points: 10,
  comboWindow: 3,
  comboMax: 5,
};

export const MINE = {
  radius: 18,
  speed: 95,
  speedPerWave: 13,
  homing: 0.35,
  interval: 1.7,
  intervalScale: 0.9,
  minInterval: 0.7,
};

export const COMET = {
  radius: 10,
  speed: 420,
  speedPerWave: 18,
  interval: 3.2,
  intervalScale: 0.95,
  minInterval: 1.8,
  dodgePoints: 2,
};

/** How many falling things can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#0b1026',
  deep: '#141038',
  nebulaA: '#3b1d6e',
  nebulaB: '#0e3a5c',
  shard: '#ffd94d',
  shardCore: '#fff3b0',
  mine: '#ff4d5e',
  mineCore: '#7a0e1d',
  comet: '#9be8ff',
  ship: '#4df3d0',
  shipDark: '#1d8f7a',
  flame: '#ffb347',
  panel: '#171233',
  panelEdge: '#4d3a8f',
  text: '#f2f0ff',
  muted: '#a9a3d6',
  danger: '#ff6b7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-harvest.best';
