// Staged scenes for the screenshots, in the order they are delivered: the cut in the hanging
// island's belly, a flip caught mid-air, the title, and the gate taking the last shard. Each one
// builds a real game state and then leaves the renderer to draw it. They are the ordinary game on
// the ordinary world; nothing is painted over the canvas afterwards.
import { BLOCK, PLAYER, SHARD_COUNT, TILE, VIEW, WORLD } from './config.js';
import { MODE, medalFor } from './game.js';

function sparks(game, x, y, color, count, speed, gravity) {
  game.particles.burst(x, y, color, count, speed, { gravity, life: 0.9, size: 2.6 });
}

function look(game, x, y) {
  game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, x * TILE - VIEW.width / 2));
  game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, y * TILE - VIEW.height / 2));
}

export function stageShot(name, game) {
  game.resetRun();
  const { world, player, run } = game;
  const mid = world.mid;
  run.best = 118;
  run.pack = { [BLOCK.CAP]: 12, [BLOCK.SLATE]: 9, [BLOCK.COPPER]: 4 };

  if (name === 'start') {
    run.mode = MODE.TITLE;
    run.time = 7.4;
    run.best = 148;
    game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, mid * TILE - VIEW.width / 2 + Math.sin(7.4 * 0.22) * 70));
    game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, 31.5 * TILE - VIEW.height / 2 + Math.sin(7.4 * 0.17) * 18));
    return;
  }

  if (name === 'cover') {
    // Gravity up, in the cut: two rows of the hanging island's belly are opened out, a sky crystal
    // is still wedged in the far wall, and the miner hangs from the roof of the cut, mid-dig.
    run.mode = MODE.PLAY;
    run.time = 63;
    run.shards = 3;
    run.hearts = 3;
    run.placed = 26;
    run.mined = 71;
    for (let i = 0; i < 3; i += 1) world.shards[i].found = true;

    const x = mid - 1;
    const roof = world.ceilingFace(x) - 2;
    for (let dx = -5; dx <= 2; dx += 1) {
      for (let y = roof + 1; y <= roof + 3; y += 1) world.set(x + dx, y, BLOCK.AIR);
    }

    // The crystal is left in the wall the cut ends against, so it is lit from the open side.
    const crystal = world.shards.find((s) => !s.found);
    world.set(crystal.x, crystal.y, BLOCK.SLATE);
    crystal.x = x + 3;
    crystal.y = roof + 2;
    world.set(crystal.x, crystal.y, BLOCK.SHARD);

    player.body.x = x + 0.5 - PLAYER.width / 2;
    player.body.y = roof + 1;
    player.body.gdir = -1;
    player.body.vx = 0;
    player.body.vy = 0;
    player.body.onGround = true;
    player.body.facing = -1;
    player.body.charges = 3;
    player.body.chargeProgress = 0.45;
    // The view is already turned over: this is the quarry as it looks with gravity up.
    run.flipTurns = 1;
    run.flipAngle = Math.PI;
    run.flipT = 1;

    game.drifters.list[0].x = mid + 13;
    game.drifters.list[0].homeY = 31;
    game.drifters.list[0].y = 31;

    // Chips off the block being mined, falling the way gravity is pulling them.
    sparks(game, crystal.x + 0.15, crystal.y + 0.5, '#a6fff0', 22, 4.6, 4);
    sparks(game, crystal.x + 0.15, crystal.y + 0.5, '#dfefff', 10, 3.4, 6);
    for (let i = 0; i < 10; i += 1) {
      game.particles.add(
        x + 0.5 + (Math.random() - 0.5) * 1.6,
        roof + 1.2 + Math.random() * 1.6,
        (Math.random() - 0.5) * 0.8,
        1 + Math.random() * 1.6,
        0.9,
        '#9ffcec',
        2.4,
        0,
      );
    }

    game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, (x + 0.44) * TILE - VIEW.width / 2));
    game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, (roof + 1.95) * TILE - VIEW.height / 2));
    return;
  }

  if (name === 'flip') {
    // Mid-flip over the rift: the anchor has let go, the view is a little past halfway through its
    // half turn, and the miner is still in the air with the world tipping over around him.
    run.mode = MODE.PLAY;
    run.time = 88;
    run.shards = 4;
    run.hearts = 2;
    run.placed = 31;
    run.mined = 84;
    for (let i = 0; i < 4; i += 1) world.shards[i].found = true;

    player.body.x = mid + 7;
    player.body.y = 30;
    player.body.gdir = -1;
    player.body.vx = 1.4;
    player.body.vy = -3.4;
    player.body.onGround = false;
    player.body.facing = 1;
    player.body.charges = 1;
    player.body.chargeProgress = 0.55;
    player.body.airborneLock = true;
    player.body.airSince = 0.04;
    player.body.airFlips = 0;
    player.body.spin = 0.7;

    run.flipTurns = 1;
    run.flipFrom = 0;
    run.flipTo = Math.PI;
    run.flipT = 0.35;
    run.flipAngle = Math.PI * 0.35;
    run.flipFlash = 0.42;

    game.drifters.list[0].x = mid + 2;
    game.drifters.list[0].homeY = 29;
    game.drifters.list[0].y = 29;
    game.drifters.list[1].x = mid + 14;
    game.drifters.list[1].homeY = 33;
    game.drifters.list[1].y = 33;
    game.drifters.list[2].x = mid - 6;
    game.drifters.list[2].homeY = 31;
    game.drifters.list[2].y = 31;

    // The ring the flip throws off, still around the miner as he falls away from the rock.
    game.particles.ring(player.body.x + 0.44, player.body.y + 0.95, '#d8fff9', 24, 7.5);
    sparks(game, player.body.x + 0.44, player.body.y + 0.95, '#8ff6ff', 14, 5, 1);

    game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, (mid + 7.44) * TILE - VIEW.width / 2));
    game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, 30.95 * TILE - VIEW.height / 2));
    return;
  }

  if (name === 'win') {
    // The sixth shard is home: the gate drinks the light and the run is counted.
    run.mode = MODE.WON;
    run.time = 112;
    run.wonTime = 112;
    run.shards = SHARD_COUNT;
    run.hearts = 2;
    run.placed = 38;
    run.mined = 96;
    run.gateOpen = true;
    game.gate.open = true;
    run.best = 112;
    run.newBest = true;
    run.medal = medalFor(run.time);
    for (const shard of world.shards) shard.found = true;

    // A haul up the quarry face and a road welded under the hanging island, so the finish reads as
    // the end of a real run.
    const baseY = world.floorFace(mid) - 1;
    for (let i = 0; i < 9; i += 1) {
      const x = mid - 6 + i;
      world.set(x, baseY - Math.floor(i / 2), (i * 3) % 5 === 0 ? BLOCK.COPPER : BLOCK.CAP);
    }
    for (let x = mid - 19; x <= mid - 8; x += 1) {
      world.set(x, world.ceilingFace(x) + 2, (x * 3) % 7 === 0 ? BLOCK.COPPER : BLOCK.SLATE, -1);
    }

    player.body.x = mid - 0.3;
    player.body.y = world.floorFace(mid) - PLAYER.height;
    player.body.gdir = 1;
    player.body.vx = 0;
    player.body.vy = 0;
    player.body.onGround = true;
    player.body.facing = 1;
    player.body.charges = 2;
    player.body.chargeProgress = 0;

    for (let i = 0; i < 26; i += 1) {
      game.particles.add(
        mid + 0.5 + (Math.random() - 0.5) * 2.4,
        baseY - 1 - Math.random() * 6,
        (Math.random() - 0.5) * 1.2,
        -1.8 - Math.random() * 3.4,
        1.6,
        '#b8ffef',
        3,
        0,
      );
    }
    sparks(game, mid + 0.5, baseY - 3, '#ffd59a', 14, 4, 12);
    // The card sits over the middle, so the gate and the miner stand clear of it in the corner.
    game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, mid * TILE - 986));
    game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, 500));
    return;
  }
}
