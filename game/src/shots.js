// Staged scenes for the screenshots, in the order they are delivered: the shard storm breaking over
// the miner on the hanging island, the cutter digging a buried shard, a flip caught mid-air and the
// title. Each one builds a real game state and then leaves the renderer to draw it; nothing is
// painted over the canvas afterwards.
import { BLOCK, PLAYER, SHARD_COUNT, TILE, VIEW, WORLD } from './config.js';
import { MODE, medalFor } from './game.js';

function sparks(game, x, y, color, count, speed, gravity) {
  game.particles.burst(x, y, color, count, speed, { gravity, life: 0.9, size: 2.6 });
}

/**
 * Gravity up, in a cut through the hanging island's belly: the rock the miner stands on is the
 * island's underside, and the rift below it is the sky of the turned view.
 */
function hangUnderCeiling(game, column, cutLeft, cutRight, cutDepth) {
  const { world, player, run } = game;
  const x = column;
  const roof = world.ceilingFace(x) - 2;
  for (let dx = cutLeft; dx <= cutRight; dx += 1) {
    for (let dy = 1; dy <= cutDepth; dy += 1) world.set(x + dx, roof + dy, BLOCK.AIR);
  }

  player.body.x = x + 2.5 - PLAYER.width / 2;
  player.body.y = roof + 1;
  player.body.gdir = -1;
  player.body.vx = 0;
  player.body.vy = 0;
  player.body.onGround = true;
  player.body.facing = 1;
  player.body.charges = 3;
  player.body.chargeProgress = 0.4;
  // The view is already turned over: this is the quarry as it looks with gravity up.
  run.flipTurns = 1;
  run.flipAngle = Math.PI;
  run.flipT = 1;
  return { x, roof };
}

export function stageShot(name, game) {
  game.resetRun();
  const { world, player, run, storm } = game;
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

  if (name === 'storm') {
    // A front at full fury over the hanging island: rain, a sky full of falling storm shards, debris
    // tumbling with them, and the miner hanging under the ceiling to grab what he can.
    run.mode = MODE.PLAY;
    run.time = 64;
    run.shards = 3;
    run.hearts = 3;
    run.placed = 21;
    run.mined = 64;
    run.bonus = 600;
    run.bonusFlash = 0;
    for (let i = 0; i < 3; i += 1) world.shards[i].found = true;

    // Stand the miner under a low lobe of the hanging island, so the turned view can catch the
    // quarry island overhead as well as the island he is standing on.
    let column = mid;
    let lowest = world.ceilingFace(mid);
    for (let x = mid - 20; x <= mid + 20; x += 1) {
      const face = world.ceilingFace(x);
      if (face > lowest) {
        lowest = face;
        column = x;
      }
    }
    const { x, roof } = hangUnderCeiling(game, column, -6, 5, 4);
    player.body.facing = -1;

    storm.phase = 'active';
    storm.span = 18;
    storm.timer = 12.4;
    storm.dark = 1;
    storm.spawnShard = 0.4;
    storm.spawnDebris = 1.2;

    // Shards already out of the rift, hanging in the dark sky above the miner on their way to him.
    const shards = [
      [x - 4.4, roof + 2.6],
      [x - 1.0, roof + 5.4],
      [x + 2.6, roof + 3.4],
      [x + 5.4, roof + 8.6],
      [x - 6.8, roof + 9.4],
      [x + 7.2, roof + 1.9],
      [x + 0.4, roof + 12.6],
      [x - 3.2, roof + 14.2],
      [x + 9.4, roof + 13.2],
    ];
    storm.shards.length = 0;
    for (const [sx, sy] of shards) {
      storm.shards.push({ x: sx, y: sy, dir: -1, vy: 6.4, vx: 0.2, spin: sx, life: 6.5, rest: false });
    }

    // Debris on its way, big and warm-lit so it reads against the rain.
    storm.debris.length = 0;
    const rocks = [
      [x - 5.6, roof + 4.4, 1.0, 1.1],
      [x + 4.2, roof + 7.6, 0.9, 2.4],
      [x + 8.4, roof + 3.2, 0.82, 4.1],
      [x + 1.4, roof + 11.4, 0.86, 5.3],
    ];
    for (const [rx, ry, size, spin] of rocks) {
      storm.debris.push({ x: rx, y: ry, dir: -1, vy: 10, vx: 0.3, size, spin, life: 12 });
    }

    // Rain flecks already in the air around the miner.
    for (let i = 0; i < 12; i += 1) {
      game.particles.add(
        x + (Math.random() - 0.5) * 14,
        roof + 1.5 + Math.random() * 9,
        -0.4,
        3.4 + Math.random() * 2.6,
        0.7,
        'rgba(198, 234, 255, 0.9)',
        1.8,
        0,
      );
    }
    sparks(game, x + 0.5, roof + 2, '#bdf6ff', 10, 3.4, 2);

    game.drifters.list[0].x = mid + 13;
    game.drifters.list[0].homeY = 31;
    game.drifters.list[0].y = 31;

    // Sit the miner low in the frame: the quarry island hangs at the top of the turned view, the
    // storm fills the middle, and the hanging island's mass runs under his boots.
    game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, (x + 0.7) * TILE - VIEW.width / 2));
    game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, 200));
    return;
  }

  if (name === 'dig') {
    // Normal play in the cut: two rows of the hanging island's belly are opened out, a sky crystal is
    // still wedged in the far wall, and the miner hangs from the roof of the cut, mid-dig.
    run.mode = MODE.PLAY;
    run.time = 63;
    run.shards = 3;
    run.hearts = 3;
    run.placed = 26;
    run.mined = 71;
    for (let i = 0; i < 3; i += 1) world.shards[i].found = true;

    const { x, roof } = hangUnderCeiling(game, mid - 1, -5, 2, 3);
    player.body.facing = -1;

    // The crystal is left in the wall the cut ends against, so it is lit from the open side.
    const crystal = world.shards.find((s) => !s.found);
    world.set(crystal.x, crystal.y, BLOCK.SLATE);
    crystal.x = x + 3;
    crystal.y = roof + 2;
    world.set(crystal.x, crystal.y, BLOCK.SHARD);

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
    run.bonus = 450;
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
