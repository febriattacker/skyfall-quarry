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
  STORM,
  TILE,
  VIEW,
  WORLD,
} from './config.js';
import { createAudio } from './audio.js';
import { createDrifters } from './entities.js';
import { createParticles } from './particles.js';
import { createPlayer } from './player.js';
import { clamp, createRandom, lerp } from './random.js';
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

  // The storm's own clock and the two things it throws: sky shards for bonus points and debris
  // that costs a heart. It lives outside `run` because it is the rift's weather, not the miner's.
  const stormRandom = createRandom((seed ^ 0x5f356495) >>> 0);
  const storm = {
    phase: 'calm',
    timer: STORM.firstAt,
    span: STORM.firstAt,
    dark: 0,
    shards: [],
    debris: [],
    spawnShard: 0,
    spawnDebris: 0,
  };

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
    bonus: 0,
    bonusFlash: 0,
    stormFlash: 0,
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
    run.bonus = 0;
    run.bonusFlash = 0;
    run.stormFlash = 0;
    storm.phase = 'calm';
    storm.timer = STORM.firstAt;
    storm.span = STORM.firstAt;
    storm.dark = 0;
    storm.shards.length = 0;
    storm.debris.length = 0;
    storm.spawnShard = 0;
    storm.spawnDebris = 0;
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

  // The rift's weather: a calm countdown, a short warning, then a fixed-length storm that hails
  // storm shards (bonus points) and debris (a heart a hit) down from the hanging island. The six
  // buried shards still decide the run.

  function beginStorm() {
    storm.phase = 'active';
    storm.span = STORM.durationMin + stormRandom() * (STORM.durationMax - STORM.durationMin);
    storm.timer = storm.span;
    storm.spawnShard = 0.25;
    storm.spawnDebris = 1.1;
    audio.stormStart();
    run.stormFlash = 1;
    say('SHARD STORM — gather the falling shards, dodge the debris', 3.6);
  }

  function endStorm() {
    storm.phase = 'calm';
    storm.span = STORM.gapMin + stormRandom() * (STORM.gapMax - STORM.gapMin);
    storm.timer = storm.span;
    audio.stormEnd();
    say('The storm passes', 2);
  }

  function spawnStormShard() {
    if (storm.shards.length >= 26) return;
    const x = clamp(4 + stormRandom() * (world.width - 8), 3, world.width - 4);
    // The storm falls toward the miner's feet: with gravity down it hails from the hanging island's
    // belly, and with gravity up it comes out of the rift below, so it always reads as rain.
    const dir = player.body.gdir;
    storm.shards.push({
      x,
      y: dir > 0 ? world.ceilingFace(Math.round(x)) + 0.8 : world.floorFace(Math.round(x)) - 0.8,
      dir,
      vy: STORM.shardSpeed[0] + stormRandom() * (STORM.shardSpeed[1] - STORM.shardSpeed[0]),
      vx: (stormRandom() - 0.5) * 1.8,
      spin: stormRandom() * 6.283,
      life: STORM.shardLife,
      rest: false,
    });
  }

  function spawnDebris() {
    if (storm.debris.length >= 18) return;
    const at = player.center();
    let x = 3 + stormRandom() * (world.width - 6);
    // Never drop a rock straight on the miner's head: he always gets a moment to move.
    if (Math.abs(x - at.x) < 1.6) x += x < at.x ? -3 : 3;
    x = clamp(x, 3, world.width - 4);
    const dir = player.body.gdir;
    storm.debris.push({
      x,
      y: dir > 0 ? world.ceilingFace(Math.round(x)) + 0.6 : world.floorFace(Math.round(x)) - 0.6,
      dir,
      vy: STORM.debrisSpeed[0] + stormRandom() * (STORM.debrisSpeed[1] - STORM.debrisSpeed[0]),
      vx: (stormRandom() - 0.5) * 2.4,
      size: 0.66 + stormRandom() * 0.42,
      spin: stormRandom() * 6.283,
      life: 14,
    });
  }

  function collectStormShard(shard) {
    run.bonus += STORM.shardBonus;
    run.bonusFlash = 1;
    audio.bonus();
    particles.burst(shard.x, shard.y, '#c8fff6', 22, 6.5, { gravity: 2, life: 0.9, size: 2.6 });
    particles.burst(shard.x, shard.y, '#5ff2d6', 12, 3.4, { gravity: 1, life: 0.7, size: 3.2 });
    particles.ring(shard.x, shard.y, '#eafffb', 12, 4.6);
  }

  function updateStormShards(dt) {
    const at = player.center();
    const reach = 0.9 + PLAYER.width / 2;
    for (let i = storm.shards.length - 1; i >= 0; i -= 1) {
      const shard = storm.shards[i];
      shard.life -= dt;
      if (!shard.rest) {
        shard.vy = Math.min(17, shard.vy + 7 * dt);
        shard.x += shard.vx * dt;
        shard.y += shard.vy * shard.dir * dt;
        if (shard.x < 2.5 || shard.x > world.width - 3.5) shard.vx = -shard.vx;
        const by = Math.floor(shard.y + shard.dir * 0.35);
        if (world.solid(Math.floor(shard.x), by)) {
          shard.y = by + (shard.dir > 0 ? -0.35 : 1.35);
          shard.vy = 0;
          shard.rest = true;
        }
      }
      if (Math.abs(shard.x - at.x) < reach && Math.abs(shard.y - at.y) < 1.25) {
        collectStormShard(shard);
        storm.shards.splice(i, 1);
        continue;
      }
      if (shard.life <= 0) storm.shards.splice(i, 1);
    }
  }

  function updateStormDebris(dt) {
    const b = player.body;
    for (let i = storm.debris.length - 1; i >= 0; i -= 1) {
      const rock = storm.debris[i];
      rock.life -= dt;
      rock.vy = Math.min(19, rock.vy + 8 * dt);
      rock.x += rock.vx * dt;
      rock.y += rock.vy * rock.dir * dt;
      rock.spin += dt * 6.5;
      const r = rock.size / 2;
      const touching =
        b.x + PLAYER.width + 0.12 > rock.x - r &&
        b.x - 0.12 < rock.x + r &&
        b.y + PLAYER.height + 0.12 > rock.y - r &&
        b.y - 0.12 < rock.y + r;
      if (touching) {
        if (run.invuln <= 0) {
          hurt('storm');
          particles.burst(rock.x, rock.y, '#8fa7bd', 16, 6, { gravity: 12, life: 0.55, size: 2.8 });
        }
        storm.debris.splice(i, 1);
        continue;
      }
      const by = Math.floor(rock.y + rock.dir * r);
      if (world.solid(Math.floor(rock.x), by)) {
        particles.burst(rock.x, by, '#6d84a0', 12, 4.5, { gravity: 14, life: 0.5, size: 2.4 });
        run.shake = Math.max(run.shake, 2.5);
        storm.debris.splice(i, 1);
        continue;
      }
      if (rock.life <= 0) storm.debris.splice(i, 1);
    }
  }

  function updateStorm(dt) {
    // The sky gathers before the front lands and clears slowly after it.
    const target = storm.phase === 'active' ? 1 : storm.phase === 'warn' ? 0.45 : 0;
    const rate = target > storm.dark ? 1.7 : 0.8;
    storm.dark += (target - storm.dark) * Math.min(1, dt * rate);

    storm.timer -= dt;
    if (storm.phase === 'calm') {
      if (storm.timer <= STORM.warn) {
        storm.phase = 'warn';
        audio.stormWarn();
        say('STORM INCOMING — shards and debris will fall', 3);
      }
    } else if (storm.phase === 'warn') {
      if (storm.timer <= 0) beginStorm();
    } else {
      storm.spawnShard -= dt;
      if (storm.spawnShard <= 0) {
        spawnStormShard();
        storm.spawnShard = STORM.shardEvery * (0.65 + stormRandom() * 0.8);
      }
      storm.spawnDebris -= dt;
      if (storm.spawnDebris <= 0) {
        spawnDebris();
        storm.spawnDebris = STORM.debrisEvery * (0.75 + stormRandom() * 0.8);
      }
      if (storm.timer <= 0) endStorm();
    }

    updateStormShards(dt);
    updateStormDebris(dt);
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
    run.bonusFlash = Math.max(0, run.bonusFlash - dt * 1.8);
    run.stormFlash = Math.max(0, run.stormFlash - dt * 0.8);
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
      updateStorm(dt);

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
    storm,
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
