// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by an autopilot, so the frame is
// what a short game really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_MINE, KIND_SHARD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer toward the nearest shard, pushed away from mines inside `radius`. */
function autopilot(state, radius) {
  const player = state.player;
  let tx = FIELD.width / 2;
  let ty = FIELD.height / 3;
  let bestDist = Infinity;
  for (const item of state.items) {
    if (!item.active || item.kind !== KIND_SHARD) continue;
    const d = Math.hypot(item.x - player.x, item.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      tx = item.x;
      ty = item.y;
    }
  }
  let dx = tx - player.x;
  let dy = ty - player.y;
  for (const item of state.items) {
    if (!item.active || item.kind === KIND_SHARD) continue;
    const ddx = player.x - item.x;
    const ddy = player.y - item.y;
    const d = Math.hypot(ddx, ddy);
    if (d > 0 && d < radius) {
      const push = (radius - d) / radius * 3.2;
      dx += (ddx / d) * push * 100;
      dy += (ddy / d) * push * 100;
    }
  }
  const len = Math.hypot(dx, dy);
  if (len < 1) return { x: 0, y: 0, dash: false };
  let dash = false;
  for (const item of state.items) {
    if (!item.active || item.kind === KIND_SHARD) continue;
    if (Math.hypot(item.x - player.x, item.y - player.y) < 62 && player.dashCooldown <= 0) dash = true;
  }
  return { x: dx / len, y: dy / len, dash };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const radius = name === 'end' ? 55 : 190;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(world.state, radius);
    if (world.step(STEP, move, move.dash, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
