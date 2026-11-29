// Boot and the one loop: inputs are read every frame, the game advances in fixed 1/60 s steps, and
// the renderer paints what is there. ?seed=N fixes the world; ?shot=start|play|build|end stages a
// screenshot scene, paints it, and sets window.__shotReady when the frame is on screen.
import { STEP, VIEW } from './config.js';
import { createGame, MODE } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas, seed);

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, { hover: game.hover });
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW, game.audio);
  let accumulator = 0;
  let last = performance.now();

  function handleActions(actions) {
    for (const action of actions) {
      if (action === 'mute') {
        game.audio.toggleMute();
        continue;
      }
      if (action === 'pause') {
        if (game.run.mode === MODE.PLAY) game.run.mode = MODE.PAUSED;
        else if (game.run.mode === MODE.PAUSED) game.run.mode = MODE.PLAY;
        continue;
      }
      if (action === 'restart' && game.run.mode !== MODE.TITLE) {
        game.restart();
        continue;
      }
      if (action === 'confirm') {
        if (game.run.mode === MODE.TITLE) game.start();
        else if (game.run.mode === MODE.PAUSED) game.run.mode = MODE.PLAY;
        else if (game.run.mode === MODE.WON || game.run.mode === MODE.LOST) game.restart();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const jump = input.takeJump();
    const flip = input.takeFlip();
    const clicks = input.takeClicks();
    const slot = input.takeSlot();
    if (slot >= 0) game.buySlot(slot);
    handleActions(actions);

    if (game.run.mode === MODE.TITLE && clicks.dig + clicks.place > 0) game.start();
    if (game.run.mode === MODE.WON || game.run.mode === MODE.LOST) {
      if (clicks.dig + clicks.place > 0) game.restart();
    }

    const hover = game.tileAt(input.mouse.x, input.mouse.y);
    game.hover = input.mouse.inside ? hover : null;

    const act = {
      move: input.move(),
      jump: jump && game.run.mode === MODE.PLAY,
      flip: flip && game.run.mode === MODE.PLAY,
      dig: clicks.dig,
      place: clicks.place,
      mouse: hover,
    };

    let steps = 0;
    while (accumulator >= STEP && steps < 8) {
      game.step(STEP, act);
      accumulator -= STEP;
      steps += 1;
      act.jump = false;
      act.flip = false;
      act.dig = 0;
      act.place = 0;
    }
    if (steps === 8) accumulator = 0;

    renderer.draw(game, { hover: game.hover });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE.PLAY) game.run.mode = MODE.PAUSED;
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
