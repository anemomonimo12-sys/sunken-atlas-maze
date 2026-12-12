// Keyboard and mouse, translated into intentions the world understands: a held direction,
// one-shot actions (pause, restart, confirm, mute, help) and clicks in stage coordinates.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_HELP = 'help';

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};
const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM, Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART, KeyM: ACTION_MUTE, KeyH: ACTION_HELP,
};

export function createInput(canvas) {
  const held = [];
  const actions = [];
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      if (!held.some((d) => d.dx === direction.dx && d.dy === direction.dy)) held.push(direction);
      return;
    }
    const action = KEY_ACTIONS[event.code];
    if (action && !event.repeat) { event.preventDefault(); actions.push(action); }
  });
  window.addEventListener('keyup', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (!direction) return;
    const index = held.findIndex((d) => d.dx === direction.dx && d.dy === direction.dy);
    if (index >= 0) held.splice(index, 1);
  });
  window.addEventListener('blur', () => { held.length = 0; });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (VIEW.width / rect.width),
      y: (event.clientY - rect.top) * (VIEW.height / rect.height),
    });
  });

  return {
    // The most recently pressed direction wins, so turning a corner feels instant.
    heldDirection() { return held.length > 0 ? held[held.length - 1] : null; },
    takeActions() { return actions.splice(0, actions.length); },
    takeClicks() { return clicks.splice(0, clicks.length); },
  };
}
