// Keyboard and pointer input, mapped into the game's fixed 1280 by 720 logical frame.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const state = {
    mouse: { x: VIEW.width / 2, y: VIEW.height / 2 },
    down: false,
    keys: { space: false },
    actions: [],
  };

  function toLogical(event) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return { x: 0, y: 0 };
    return {
      x: ((event.clientX - r.left) / r.width) * VIEW.width,
      y: ((event.clientY - r.top) / r.height) * VIEW.height,
    };
  }

  window.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const p = toLogical(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    state.down = true;
    state.actions.push({ type: 'down' });
    event.preventDefault();
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button !== 0) return;
    const p = toLogical(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    if (state.down) {
      state.down = false;
      state.actions.push({ type: 'up' });
    }
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    state.actions.push({ type: 'right' });
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      state.keys.space = true;
      event.preventDefault();
      if (!event.repeat) state.actions.push({ type: 'confirm' });
      return;
    }
    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      if (!event.repeat) state.actions.push({ type: 'confirm' });
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyC') state.actions.push({ type: 'curl' });
    else if (event.code === 'KeyR') state.actions.push({ type: 'restart' });
    else if (event.code === 'KeyM') state.actions.push({ type: 'mute' });
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') state.keys.space = false;
  });

  window.addEventListener('blur', () => {
    state.keys.space = false;
    if (state.down) {
      state.down = false;
      state.actions.push({ type: 'up' });
    }
  });

  return {
    state,
    /** Take the actions queued since the last frame. */
    take() {
      const list = state.actions;
      state.actions = [];
      return list;
    },
    isDown() {
      return state.down;
    },
    spaceHeld() {
      return state.keys.space;
    },
  };
}
