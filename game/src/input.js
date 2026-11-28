// Keyboard and mouse, read into the few actions the game understands. Edges (a key pressed once) are
// queued and consumed by the simulation, so a tap is never lost between frames; the mouse is kept in
// canvas pixels and in tiles, and a right click places just as a left click mines.
import { TILE } from './config.js';

export function createInput(canvas, view, audio) {
  const held = new Set();
  const pressed = new Set();
  const actions = [];
  const mouse = { x: view.width / 2, y: view.height / 2, tx: 0, ty: 0, inside: false };
  let clicks = { dig: 0, place: 0 };
  let slot = -1;

  const LEFT = ['ArrowLeft', 'KeyA'];
  const RIGHT = ['ArrowRight', 'KeyD'];
  const JUMP = ['ArrowUp', 'KeyW'];

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouse.x = ((event.clientX - rect.left) / rect.width) * view.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * view.height;
    mouse.inside = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= view.width && mouse.y <= view.height;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if ([...LEFT, ...RIGHT, ...JUMP, 'Space', 'Tab'].includes(code)) event.preventDefault();
    held.add(code);
    audio.unlock();
    if (code === 'Space') pressed.add('flip');
    if (JUMP.includes(code)) pressed.add('jump');
    if (code === 'Enter' || code === 'NumpadEnter') actions.push('confirm');
    if (code === 'Escape' || code === 'KeyP') actions.push('pause');
    if (code === 'KeyR') actions.push('restart');
    if (code === 'KeyM') actions.push('mute');
    if (code === 'Digit1') slot = 0;
    if (code === 'Digit2') slot = 1;
    if (code === 'Digit3') slot = 2;
  });

  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mouseenter', toCanvas);
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    toCanvas(event);
    audio.unlock();
    if (event.button === 0) clicks.dig += 1;
    if (event.button === 2) clicks.place += 1;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    slot = event.deltaY > 0 ? 1 : 2;
  }, { passive: false });

  return {
    mouse,
    /** -1, 0 or 1: held direction. */
    move() {
      const left = LEFT.some((c) => held.has(c));
      const right = RIGHT.some((c) => held.has(c));
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True once per press of the jump key. */
    takeJump() {
      const had = pressed.has('jump');
      pressed.delete('jump');
      return had;
    },
    /** True once per press of space. */
    takeFlip() {
      const had = pressed.has('flip');
      pressed.delete('flip');
      return had;
    },
    takeClicks() {
      const out = clicks;
      clicks = { dig: 0, place: 0 };
      return out;
    },
    takeSlot() {
      if (slot < 0) return -1;
      const out = slot === 2 ? 2 : slot;
      slot = -1;
      return out;
    },
    takeActions() {
      const out = actions.slice();
      actions.length = 0;
      return out;
    },
    /** Tile under the pointer, given the camera's world offset. */
    tileUnder(camX, camY) {
      mouse.tx = Math.floor((camX + mouse.x) / TILE);
      mouse.ty = Math.floor((camY + mouse.y) / TILE);
      return { x: mouse.tx, y: mouse.ty };
    },
  };
}
