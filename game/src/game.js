// The rules of the quarry: a title, a run, a way to lose and a way to win. It owns the world, the
// miner, the drifters and the camera, and decides what a click on a block means. The renderer only
// paints what is here, so a screenshot can be staged by setting these same fields.
import {
  BLOCK,
  BLOCKS,
  BEST_KEY,
  FLIP,
  HEARTS,
  HOTBAR,
  PAR,
  PLAYER,
  SHARD_COUNT,
  START_PACK,
  STEP,
  TILE,
  VIEW,
  WORLD,
} from './config.js';
import { createAudio } from './audio.js';
import { createDrifters } from './entities.js';
import { createParticles } from './particles.js';
import { createPlayer } from './player.js';
import { createRandom, lerp } from './random.js';
import { createWorld } from './world.js';

export const MODE = { TITLE: 'title', PLAY: 'play', PAUSED: 'paused', WON: 'won', LOST: 'lost' };

/** The medal a finished run earns, by its time in seconds. */
export function medalFor(seconds) {
  if (seconds <= PAR.riftAce) return 'RIFT ACE';
  if (seconds <= PAR.deepDiver) return 'DEEP DIVER';
  return 'QUARRY HAND';
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(seconds)));
  } catch {
    // Private mode: the best time then only lasts this visit.
  }
}

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const drifters = createDrifters(world, createRandom((seed ^ 0x9e3779b9) >>> 0));
  const particles = createParticles();
  const audio = createAudio();
  const cam = { x: 0, y: 0 };

  const run = {
    mode: MODE.TITLE,
    time: 0,
    shards: 0,
    hearts: HEARTS,
    placed: 0,
    mined: 0,
    best: readBest(),
    gateOpen: false,
    pack: { ...START_PACK },
    slot: 0,
    message: '',
    messageTime: 0,
    shake: 0,
    invuln: 0,
    hurtFlash: 0,
    flipFlash: 0,
    shardFlash: 0,
    flipAngle: 0,
    flipTurns: 0,
    flipFrom: 0,
    flipTo: 0,
    flipT: 1,
    wonTime: 0,
    medal: '',
    cause: '',
    newBest: false,
  };

  const gate = { x: world.mid, y: world.floorFace(world.mid), open: false };

  function say(text, seconds = 2.4) {
    run.message = text;
    run.messageTime = seconds;
  }

  function resetRun() {
    world.reset();
    player.spawn(world.mid);
    drifters.spawnAll();
    particles.list.length = 0;
    gate.y = world.floorFace(world.mid);
    gate.open = false;
    run.time = 0;
    run.shards = 0;
    run.hearts = HEARTS;
    run.placed = 0;
    run.mined = 0;
    run.gateOpen = false;
    run.pack = { ...START_PACK };
    run.slot = 0;
    run.message = '';
    run.messageTime = 0;
    run.shake = 0;
    run.invuln = 0;
    run.hurtFlash = 0;
    run.flipFlash = 0;
    run.shardFlash = 0;
    run.flipAngle = 0;
    run.flipTurns = 0;
    run.flipFrom = 0;
    run.flipTo = 0;
    run.flipT = 1;
    run.cause = '';
    run.medal = '';
    run.newBest = false;
    snapCamera();
  }

  function start() {
    resetRun();
    run.mode = MODE.PLAY;
    say('SPACE flips gravity for one charge. Bring back six sky shards.', 4.2);
  }

  function snapCamera() {
    const c = player.center();
    cam.x = clampCam(c.x * TILE - VIEW.width / 2, 0, WORLD.width * TILE - VIEW.width);
    cam.y = clampCam(c.y * TILE - VIEW.height / 2, 0, WORLD.height * TILE - VIEW.height);
  }

  function clampCam(v, lo, hi) {
    return hi < lo ? lo : Math.max(lo, Math.min(hi, v));
  }

  function doFlip() {
    const blocker = player.flipBlocker();
    if (blocker) {
      say(blocker, 1.1);
      return;
    }
    if (!player.flip()) return;
    // The view turns with the miner: half a turn for every flip, the other way when it is undone.
    run.flipTurns += player.body.gdir < 0 ? 1 : -1;
    run.flipFrom = run.flipAngle;
    run.flipTo = run.flipTurns * Math.PI;
    run.flipT = 0;
    const c = player.center();
    audio.flip(player.body.gdir < 0);
    particles.ring(c.x, c.y, '#8ff6ff', 26, 7);
    particles.ring(c.x, c.y, '#ffffff', 10, 3.4);
    run.shake = Math.max(run.shake, 5);
    run.flipFlash = 1;
  }

  function mineAt(x, y) {
    if (!player.reaches(x, y)) return false;
    const shard = world.shards.find((s) => !s.found && s.x === x && s.y === y);
    const taken = world.dig(x, y);
    if (!taken) return false;
    run.mined += 1;
    const def = BLOCKS[taken.id];
    particles.burst(x + 0.5, y + 0.5, def.light, 10, 5, { gravity: 16, life: 0.5 });
    particles.burst(x + 0.5, y + 0.5, def.base, 7, 3.6, { gravity: 18, life: 0.7, size: 3 });
    if (shard) {
      shard.found = true;
      run.shards += 1;
      audio.shard();
      particles.burst(x + 0.5, y + 0.5, '#a6fff0', 44, 10, { gravity: 2.5, life: 1.4, size: 3.6 });
      particles.burst(x + 0.5, y + 0.5, '#ffffff', 18, 6, { gravity: 1, life: 1, size: 2.6 });
      particles.ring(x + 0.5, y + 0.5, '#d8fff9', 20, 8);
      run.shake = Math.max(run.shake, 8);
      run.shardFlash = 1;
      if (run.shards >= SHARD_COUNT) openGate();
      else say(`Sky shard ${run.shards} of ${SHARD_COUNT}`, 2);
      return true;
    }
    run.pack[taken.drop] = (run.pack[taken.drop] ?? 0) + 1;
    audio.dig(!player.reaches(x, y));
    return true;
  }

  function placeAt(x, y) {
    const id = HOTBAR[run.slot];
    if ((run.pack[id] ?? 0) <= 0) {
      say(`No ${BLOCKS[id].name} left — mine some`, 1.4);
      return false;
    }
    if (!player.reaches(x, y)) return false;
    if (player.overlaps(x, y)) {
      say('Too close to build there', 1.2);
      return false;
    }
    if (!world.place(x, y, id, player.body.gdir)) return false;
    run.pack[id] -= 1;
    run.placed += 1;
    audio.place();
    particles.burst(x + 0.5, y + 0.2, BLOCKS[id].light, 8, 3.2, { gravity: 10, life: 0.35, size: 2.2 });
    return true;
  }

  function openGate() {
    run.gateOpen = true;
    gate.open = true;
    audio.gate();
    particles.burst(gate.x + 0.5, gate.y - 1.5, '#9cffe9', 40, 9, { gravity: -2, life: 1.4, size: 3 });
    say('The gate is awake — bring the shards home', 4);
  }

  function inGate() {
    const b = player.body;
    const left = gate.x - 1.1;
    const right = gate.x + 2.1;
    const top = gate.y - 3.2;
    return b.x + PLAYER.width > left && b.x < right && b.y + PLAYER.height > top && b.y < gate.y + 0.4;
  }

  function hurt(cause) {
    if (run.invuln > 0) return;
    run.hearts -= 1;
    run.invuln = PLAYER.invuln;
    run.hurtFlash = 1;
    run.shake = Math.max(run.shake, 9);
    audio.hurt();
    player.body.vy = -5 * player.body.gdir;
    // Facing is the way the miner looks on screen, so knock him back the other way on screen.
    player.body.vx = -player.body.facing * PLAYER.knockback * 0.5 * player.body.gdir;
    const c = player.center();
    particles.burst(c.x, c.y, '#ff8b7a', 18, 6, { gravity: 4, life: 0.7 });
    if (run.hearts <= 0) lose(cause);
    else say(`${run.hearts} heart${run.hearts === 1 ? '' : 's'} left`, 1.6);
  }

  function lose(cause) {
    if (run.mode !== MODE.PLAY) return;
    run.mode = MODE.LOST;
    run.cause = cause;
    run.hearts = Math.max(0, run.hearts);
    audio.lose();
    run.shake = 12;
  }

  function win() {
    if (run.mode !== MODE.PLAY) return;
    run.mode = MODE.WON;
    run.wonTime = run.time;
    run.medal = medalFor(run.time);
    audio.win();
    if (run.best === 0 || run.time < run.best) {
      run.best = Math.floor(run.time);
      run.newBest = true;
      writeBest(run.time);
    }
    particles.burst(gate.x + 0.5, gate.y - 2, '#b8ffef', 46, 11, { gravity: -4, life: 1.6, size: 3.2 });
  }

  function step(dt, act) {
    // The view-turn eases toward its half turn over FLIP.turnTime, so a flip pressed mid-turn
    // simply reverses from wherever the world is.
    if (run.flipT < 1) {
      run.flipT = Math.min(1, run.flipT + dt / FLIP.turnTime);
      const k = run.flipT * run.flipT * (3 - 2 * run.flipT);
      run.flipAngle = run.flipFrom + (run.flipTo - run.flipFrom) * k;
    }
    run.messageTime = Math.max(0, run.messageTime - dt);
    run.shake *= Math.exp(-dt * 7);
    run.hurtFlash = Math.max(0, run.hurtFlash - dt * 1.6);
    run.flipFlash = Math.max(0, run.flipFlash - dt * 3.6);
    run.shardFlash = Math.max(0, run.shardFlash - dt * 1.1);
    run.invuln = Math.max(0, run.invuln - dt);

    if (run.mode === MODE.TITLE) {
      run.time += dt;
      drifters.update(dt, run.time);
      particles.update(dt, 1);
      // A slow pan across the rift, so the title card sits over the whole quarry.
      cam.x = clampCam(world.mid * TILE - VIEW.width / 2 + Math.sin(run.time * 0.22) * 70, 0, WORLD.width * TILE - VIEW.width);
      cam.y = clampCam(31.5 * TILE - VIEW.height / 2 + Math.sin(run.time * 0.17) * 18, 0, WORLD.height * TILE - VIEW.height);
      return;
    }

    if (run.mode === MODE.PLAY) {
      run.time += dt;
      if (act.flip) doFlip();
      if (act.jump) player.jump();
      // The world is turned over while gravity points up, so screen-left is the miner's left: the
      // walk key is read in screen space and translated into the rotated world. The sprite turns
      // with the key, so his face points the way he walks on screen.
      player.update(dt, player.body.gdir < 0 ? -act.move : act.move, act.move);
      // The rift answers what the miner carries: every shard on the belt draws the drifters in
      // faster, and once the gate wakes they hunt at a run.
      drifters.update(dt, run.time, { shards: run.shards, target: player.center(), gateOpen: run.gateOpen });
      particles.update(dt, player.body.gdir);

      for (let i = 0; i < act.dig; i += 1) mineAt(act.mouse.x, act.mouse.y);
      for (let i = 0; i < act.place; i += 1) placeAt(act.mouse.x, act.mouse.y);

      const b = player.body;
      if (b.y > world.height + 2 || b.y + PLAYER.height < -2 || b.x < -3 || b.x > world.width + 3) {
        lose('void');
      } else if (run.invuln <= 0 && drifters.hits(b.x, b.y, PLAYER.width, PLAYER.height)) {
        hurt('drifter');
      } else if (run.gateOpen && inGate()) {
        win();
      }
      followCamera(dt);
      return;
    }

    if (run.mode === MODE.PAUSED) return;

    // Won or lost: the world keeps drifting behind the card.
    drifters.update(dt * 0.35, run.time);
    particles.update(dt, player.body.gdir);
    followCamera(dt);
  }

  function followCamera(dt) {
    const c = player.center();
    const tx = clampCam(c.x * TILE - VIEW.width / 2, 0, WORLD.width * TILE - VIEW.width);
    const ty = clampCam(c.y * TILE - VIEW.height / 2, 0, WORLD.height * TILE - VIEW.height);
    cam.x = lerp(cam.x, tx, 1 - Math.exp(-dt * 9));
    cam.y = lerp(cam.y, ty, 1 - Math.exp(-dt * 9));
  }

  /** The miner's middle, in screen pixels: the point the view turns around. */
  function playerScreen() {
    const c = player.center();
    return { x: c.x * TILE - cam.x, y: c.y * TILE - cam.y };
  }

  /** A point in the world (in tiles) as screen pixels, through the current view turn. */
  function project(wx, wy) {
    const p = playerScreen();
    const dx = wx * TILE - cam.x - p.x;
    const dy = wy * TILE - cam.y - p.y;
    const cos = Math.cos(run.flipAngle);
    const sin = Math.sin(run.flipAngle);
    return { x: p.x + dx * cos - dy * sin, y: p.y + dx * sin + dy * cos };
  }

  /** The tile under a screen point, undoing the camera and the view turn. */
  function tileAt(sx, sy) {
    const p = playerScreen();
    const dx = sx - p.x;
    const dy = sy - p.y;
    const cos = Math.cos(-run.flipAngle);
    const sin = Math.sin(-run.flipAngle);
    return {
      x: Math.floor((p.x + dx * cos - dy * sin + cam.x) / TILE),
      y: Math.floor((p.y + dx * sin + dy * cos + cam.y) / TILE),
    };
  }

  function nearestShard() {
    const c = player.center();
    let best = null;
    let bestD = Infinity;
    for (const shard of world.shards) {
      if (shard.found) continue;
      const d = Math.hypot(shard.x + 0.5 - c.x, shard.y + 0.5 - c.y);
      if (d < bestD) {
        bestD = d;
        best = shard;
      }
    }
    return best ? { shard: best, distance: bestD } : null;
  }

  function buySlot(index) {
    if (index < 0 || index >= HOTBAR.length) return;
    run.slot = index;
  }

  function restart() {
    if (run.mode === MODE.TITLE) return start();
    resetRun();
    run.mode = MODE.PLAY;
  }

  player.spawn(world.mid);
  snapCamera();

  return {
    seed,
    world,
    player,
    drifters,
    particles,
    audio,
    run,
    gate,
    cam,
    step,
    start,
    restart,
    resetRun,
    snapCamera,
    buySlot,
    mineAt,
    placeAt,
    say,
    lose,
    win,
    inGate,
    nearestShard,
    playerScreen,
    project,
    tileAt,
    STEP,
  };
}
