// Keyboard and pointer input. Held keys give a steering vector; the pointer steers the ship
// toward itself while it moves; one-shot presses (start, restart, pause, dash) are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DASH = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(target) {
  const keys = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let pointer = null;
  let pointerAt = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (DASH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DASH;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
    else if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
  });
  window.addEventListener('blur', () => {
    keys.left = keys.right = keys.up = keys.down = false;
    pointer = null;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    pointerAt = performance.now();
  });
  target.addEventListener('pointerdown', (event) => {
    if (event.button === 2) actions |= ACTION_DASH;
    else actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering vector {x, y}, each -1..1: keys win, else the pointer target, else still. */
    vector(canvasWidth, canvasHeight, shipX, shipY) {
      const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        return { x: kx / len, y: ky / len };
      }
      if (pointer !== null && performance.now() - pointerAt < 2500) {
        // Pointer position is in window pixels; the field is scaled to fit, so steer by
        // direction only: the ship chases the pointer's direction from its own position.
        const scale = Math.min(canvasWidth / 1280, canvasHeight / 720);
        const ox = (canvasWidth - 1280 * scale) / 2;
        const oy = (canvasHeight - 720 * scale) / 2;
        const tx = (pointer.x - ox) / scale;
        const ty = (pointer.y - oy) / scale;
        const dx = tx - shipX;
        const dy = ty - shipY;
        const len = Math.hypot(dx, dy);
        if (len > 24) return { x: dx / len, y: dy / len };
      }
      return { x: 0, y: 0 };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. Dash is kept
        apart: handleActions clears confirm/pause, step() takes the dash itself. */
    takeActions() {
      const taken = actions & (ACTION_CONFIRM | ACTION_PAUSE);
      actions &= ~(ACTION_CONFIRM | ACTION_PAUSE);
      return taken;
    },
    /** The dash presses since the last call (ACTION_DASH), cleared on read. */
    takeDash() {
      const taken = actions & ACTION_DASH;
      actions &= ~ACTION_DASH;
      return taken;
    },
  };
}
