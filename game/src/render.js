// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Vector art only: starfield, nebulae, a triangle skiff, four-point shards, spiked
// mines and streaking comets. Text that holds a number is rebuilt only when it changes.
import { FIELD, FONT, LIVES, PALETTE, PLAYER } from './config.js';
import { KIND_COMET, KIND_MINE, KIND_SHARD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(elapsed) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.backdrop);
    grad.addColorStop(1, PALETTE.deep);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two soft nebulae, fixed in the field so screenshots are stable.
    for (const [nx, ny, nr, color] of [[300, 180, 260, PALETTE.nebulaA], [1020, 520, 300, PALETTE.nebulaB], [980, 140, 180, PALETTE.nebulaA]]) {
      const g = context.createRadialGradient(nx, ny, 0, nx, ny, nr);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.globalAlpha = 0.55;
      context.fillStyle = g;
      context.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
    context.globalAlpha = 1;
  }

  function drawStars(state) {
    for (const star of state.stars) {
      const tw = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + star.tw);
      context.globalAlpha = tw;
      context.fillStyle = '#dfe6ff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
  }

  function drawShard(item) {
    const r = item.radius * (1 + 0.12 * Math.sin(item.phase * 2));
    context.save();
    context.translate(item.x, item.y);
    context.rotate(Math.sin(item.phase) * 0.35);
    context.fillStyle = PALETTE.shard;
    context.beginPath();
    context.moveTo(0, -r);
    context.lineTo(r * 0.35, -r * 0.35);
    context.lineTo(r, 0);
    context.lineTo(r * 0.35, r * 0.35);
    context.lineTo(0, r);
    context.lineTo(-r * 0.35, r * 0.35);
    context.lineTo(-r, 0);
    context.lineTo(-r * 0.35, -r * 0.35);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shardCore;
    context.beginPath();
    context.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawMine(item) {
    context.save();
    context.translate(item.x, item.y);
    context.rotate(item.phase * 0.4);
    context.fillStyle = PALETTE.mine;
    for (let spike = 0; spike < 8; spike += 1) {
      const a = (spike / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(Math.cos(a - 0.18) * item.radius * 0.7, Math.sin(a - 0.18) * item.radius * 0.7);
      context.lineTo(Math.cos(a) * item.radius * 1.45, Math.sin(a) * item.radius * 1.45);
      context.lineTo(Math.cos(a + 0.18) * item.radius * 0.7, Math.sin(a + 0.18) * item.radius * 0.7);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.mineCore;
    context.beginPath();
    context.arc(0, 0, item.radius * 0.78, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.mine;
    context.beginPath();
    context.arc(0, 0, item.radius * 0.34, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawComet(item) {
    context.save();
    context.translate(item.x, item.y);
    context.strokeStyle = PALETTE.comet;
    context.lineWidth = 3;
    context.globalAlpha = 0.85;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(-item.vx * 0.09, -item.vy * 0.09);
    context.stroke();
    context.globalAlpha = 1;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(0, 0, item.radius * 0.7, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip(state) {
    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(player.x, player.y);
    context.rotate(player.angle + Math.PI / 2);
    // Engine flame, longer while dashing.
    const flame = (player.dashLeft > 0 ? 26 : 12) + Math.sin(state.elapsed * 30) * 4;
    context.fillStyle = PALETTE.flame;
    context.beginPath();
    context.moveTo(-6, 12);
    context.lineTo(0, 12 + flame);
    context.lineTo(6, 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(0, -18);
    context.lineTo(13, 12);
    context.lineTo(0, 6);
    context.lineTo(-13, 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipDark;
    context.beginPath();
    context.arc(0, -2, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawField(state) {
    drawSky(state.elapsed);
    drawStars(state);
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_SHARD) drawShard(item);
      else if (item.kind === KIND_MINE) drawMine(item);
      else drawComet(item);
    }
    drawShip(state);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(waveLabel(state.wave), 24, 18, 26, PALETTE.text, 'left');
    text(scoreLabel(state.score), FIELD.width / 2, 14, 34, PALETTE.text, 'center');
    if (state.combo > 1) {
      text(comboLabel(state.combo), FIELD.width / 2, 54, 22, PALETTE.shard, 'center');
    }
    // Lives as little ships in the top-right corner.
    const label = 'LIVES';
    text(label, FIELD.width - 24 - LIVES * 30, 18, 26, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const cx = FIELD.width - 24 - (LIVES - 1 - life) * 30 - 8;
      context.save();
      context.translate(cx, 34);
      context.fillStyle = life < state.lives ? PALETTE.ship : '#3a3458';
      context.beginPath();
      context.moveTo(0, -9);
      context.lineTo(7, 7);
      context.lineTo(0, 3);
      context.lineTo(-7, 7);
      context.closePath();
      context.fill();
      context.restore();
    }
    // Dash meter, bottom-left.
    const p = state.player;
    const ready = p.dashCooldown <= 0;
    const frac = ready ? 1 : 1 - p.dashCooldown / PLAYER.dashCooldown;
    context.fillStyle = '#2a2450';
    context.fillRect(24, FIELD.height - 30, 140, 10);
    context.fillStyle = ready ? PALETTE.ship : PALETTE.muted;
    context.fillRect(24, FIELD.height - 30, 140 * frac, 10);
    text(ready ? 'DASH READY [Shift]' : 'DASH…', 24, FIELD.height - 56, 16, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.shard, 'center');
  }

  const TITLE_LINES = [
    'Steer the skiff. Catch gold shards, dodge red mines.',
    'Shards in a row build a combo worth up to x5.',
    'Arrows / WASD or mouse to steer. Shift to dash through danger.',
    '',
  ];
  const PAUSED_LINES = ['The mines will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('NOVA HARVEST', TITLE_LINES, 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `WAVE ${state.wave}  ·  SHARDS ${state.collected}  ·  BEST COMBO x${state.bestCombo}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
