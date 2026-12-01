// The game's rules and state, with no drawing and no browser in it: the salvage skiff,
// the pools of shards, mines and comets, spawning, collisions, combo, score, lives and
// waves. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import { COMET, FIELD, LIVES, MINE, PLAYER, POOL_SIZE, SHARD, WAVE } from './config.js';

export const KIND_SHARD = 0;
export const KIND_MINE = 1;
export const KIND_COMET = 2;

export const EVENT_HIT = 1;
export const EVENT_COLLECT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;

function overlapsCircle(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy < r * r;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height - 110, radius: PLAYER.radius,
    invulnerable: 0, dashLeft: 0, dashCooldown: 0, angle: -Math.PI / 2,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_SHARD, x: 0, y: 0, radius: 0, speed: 0, vx: 0, vy: 0, phase: 0, spin: 0 });
  }
  const stars = [];
  for (let index = 0; index < 130; index += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.6 + random() * 1.6, tw: random() * Math.PI * 2 });
  }
  const state = {
    player, items, stars,
    score: 0, lives: LIVES, wave: 1, elapsed: 0,
    combo: 0, comboLeft: 0, bestCombo: 0,
    shardTimer: 0.4, mineTimer: 1.2, cometTimer: 2.2, collected: 0, dodged: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 110;
    player.invulnerable = 0;
    player.dashLeft = 0;
    player.dashCooldown = 0;
    player.angle = -Math.PI / 2;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.elapsed = 0;
    state.combo = 0;
    state.comboLeft = 0;
    state.bestCombo = 0;
    state.shardTimer = 0.4;
    state.mineTimer = 1.2;
    state.cometTimer = 2.2;
    state.collected = 0;
    state.dodged = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function waveScale() {
    return state.wave - 1;
  }

  function spawnShard() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_SHARD;
    item.radius = SHARD.size;
    item.x = 30 + random() * (FIELD.width - 60);
    item.y = -SHARD.size;
    item.speed = SHARD.fall + SHARD.fallPerWave * waveScale() + random() * 20;
    item.vx = 0;
    item.vy = item.speed;
    item.phase = random() * Math.PI * 2;
    item.spin = 0;
  }

  function spawnMine() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_MINE;
    item.radius = MINE.radius;
    item.x = 40 + random() * (FIELD.width - 80);
    item.y = -MINE.radius;
    item.speed = MINE.speed + MINE.speedPerWave * waveScale();
    item.vx = 0;
    item.vy = item.speed;
    item.phase = random() * Math.PI * 2;
    item.spin = 0;
  }

  function spawnComet() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_COMET;
    item.radius = COMET.radius;
    item.x = 40 + random() * (FIELD.width - 80);
    item.y = -COMET.radius;
    item.speed = COMET.speed + COMET.speedPerWave * waveScale();
    item.vx = (random() - 0.5) * 160;
    item.vy = item.speed;
    item.phase = random() * Math.PI * 2;
    item.spin = 0;
  }

  function shardInterval() {
    return Math.max(SHARD.minInterval, SHARD.interval * SHARD.intervalScale ** waveScale());
  }

  function mineInterval() {
    return Math.max(MINE.minInterval, MINE.interval * MINE.intervalScale ** waveScale());
  }

  function cometInterval() {
    return Math.max(COMET.minInterval, COMET.interval * COMET.intervalScale ** waveScale());
  }

  /**
   * One fixed step. `move` is a steering vector {x, y} of length at most 1; `dash`
   * spends the dash if it is ready. With `harmless` set (the title screen's backdrop)
   * things drift but nothing touches the player and nothing scores.
   */
  function step(dt, move, dash, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (wave !== state.wave) {
      state.wave = wave;
      events |= EVENT_WAVE;
    }

    if (state.comboLeft > 0) {
      state.comboLeft -= dt;
      if (state.comboLeft <= 0) state.combo = 0;
    }

    // Steering: dash bursts in the steered direction, else normal speed.
    if (dash && player.dashCooldown <= 0 && (move.x !== 0 || move.y !== 0)) {
      player.dashLeft = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
    }
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.dashLeft > 0) player.dashLeft -= dt;
    const speed = player.dashLeft > 0 ? PLAYER.dashSpeed : PLAYER.speed;
    player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + move.x * speed * dt));
    player.y = Math.min(FIELD.height - player.radius, Math.max(player.radius, player.y + move.y * speed * dt));
    if (move.x !== 0 || move.y !== 0) player.angle = Math.atan2(move.y, move.x);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += shardInterval();
    }
    state.mineTimer -= dt;
    if (state.mineTimer <= 0) {
      spawnMine();
      state.mineTimer += mineInterval();
    }
    state.cometTimer -= dt;
    if (state.cometTimer <= 0) {
      spawnComet();
      state.cometTimer += cometInterval();
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.phase += dt * 3;
      if (item.kind === KIND_SHARD) {
        item.y += item.vy * dt;
        item.x += Math.sin(item.phase) * SHARD.sway * dt;
      } else if (item.kind === KIND_MINE) {
        // Slow homing: drift toward the player's x while falling.
        if (!harmless) {
          const dx = player.x - item.x;
          item.vx += Math.sign(dx) * MINE.homing * item.speed * dt;
          item.vx = Math.max(-70, Math.min(70, item.vx));
        }
        item.x += item.vx * dt;
        item.y += item.vy * dt;
      } else {
        item.x += item.vx * dt;
        item.y += item.vy * dt;
      }
      if (item.y - item.radius > FIELD.height || item.x < -60 || item.x > FIELD.width + 60) {
        item.active = false;
        if (!harmless && item.kind !== KIND_SHARD) {
          state.score += COMET.dodgePoints;
          state.dodged += 1;
        }
        continue;
      }
      if (harmless || !overlapsCircle(item.x, item.y, item.radius, player.x, player.y, player.radius)) continue;
      if (item.kind === KIND_SHARD) {
        item.active = false;
        state.combo = Math.min(SHARD.comboMax, state.combo + 1);
        state.comboLeft = SHARD.comboWindow;
        if (state.combo > state.bestCombo) state.bestCombo = state.combo;
        state.score += SHARD.points * state.combo;
        state.collected += 1;
        events |= EVENT_COLLECT;
      } else if (player.invulnerable === 0 && player.dashLeft <= 0) {
        item.active = false;
        state.lives -= 1;
        state.combo = 0;
        state.comboLeft = 0;
        player.invulnerable = PLAYER.invulnerable;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      } else if (item.kind !== KIND_SHARD) {
        // Dashed through a hazard: it shatters, no life lost, small bonus.
        item.active = false;
        state.score += 5;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
