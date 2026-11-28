// Staged scenes for the screenshots. Each one builds a real game state — a mined shaft, a bridge of
// placed blocks, a miner falling upward, the gate lit — and then leaves the renderer to draw it.
// They are the ordinary game on the ordinary world; nothing is painted over the canvas afterwards.
import { BLOCK, PLAYER, SHARD_COUNT, TILE, VIEW, WORLD } from './config.js';
import { MODE } from './game.js';

function fill(world, x0, x1, y0, y1, id) {
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) world.set(x, y, id);
}

function stand(game, x) {
  const face = game.world.floorFace(x);
  game.player.body.x = x + 0.5 - PLAYER.width / 2;
  game.player.body.y = face - PLAYER.height;
  game.player.body.vy = 0;
  game.player.body.vx = 0;
  game.player.body.gdir = 1;
  game.player.body.onGround = true;
}

function sparks(game, x, y, color, count, speed, gravity) {
  game.particles.burst(x, y, color, count, speed, { gravity, life: 0.9, size: 2.6 });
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
    game.cam.x = Math.max(0, Math.min(WORLD.width * TILE - VIEW.width, mid * TILE - VIEW.width / 2 + Math.sin(7.4 * 0.22) * 70));
    game.cam.y = Math.max(0, Math.min(WORLD.height * TILE - VIEW.height, 31.5 * TILE - VIEW.height / 2 + Math.sin(7.4 * 0.17) * 18));
    return;
  }

  if (name === 'play') {
    // A run in progress: two shards found, a shaft dug down from the surface, a few blocks set in
    // the rift, and the miner mid-fall with gravity flipped upward toward the hanging island.
    run.mode = MODE.PLAY;
    run.time = 96;
    run.shards = 2;
    run.hearts = 2;
    run.placed = 17;
    run.mined = 63;

    for (let i = 0; i < 3; i += 1) world.shards[i].found = true;
    world.shards[0].x = mid + 9;
    fill(world, mid + 8, mid + 10, world.floorFace(mid + 9) - 5, world.floorFace(mid + 9) - 1, BLOCK.AIR);

    // A little terrace of placed blocks near the shaft mouth.
    for (let x = mid + 3; x <= mid + 7; x += 1) world.set(x, world.floorFace(x) - 1, BLOCK.CAP);
    for (let x = mid + 5; x <= mid + 6; x += 1) world.set(x, world.floorFace(x) - 2, BLOCK.SLATE);

    // A stepped bridge out into the rift, the way a player reaches the far shards.
    const baseY = world.floorFace(mid) - 1;
    for (let i = 0; i < 9; i += 1) {
      world.set(mid - 10 + i, baseY - Math.floor(i / 3), i % 3 === 2 ? BLOCK.COPPER : BLOCK.SLATE);
    }

    // Rising toward a shard still buried in the hanging island's belly, with the quarry island
    // just at the bottom of the frame. The shard is the world's own, moved a couple of blocks
    // closer to the underside so the glow reads in the frame.
    const nearShard = world.shards[3];
    world.set(nearShard.x, nearShard.y, BLOCK.SLATE);
    nearShard.x = mid + 4;
    nearShard.y = 20;
    world.set(nearShard.x, nearShard.y, BLOCK.SHARD);
    world.set(mid + 3, 21, BLOCK.AIR);
    world.set(mid + 5, 21, BLOCK.AIR);
    player.body.x = mid + 5;
    player.body.y = 29.4;
    player.body.gdir = -1;
    player.body.vy = -12;
    player.body.vx = 1.4;
    player.body.onGround = false;
    player.body.facing = 1;

    game.drifters.list[0].x = mid + 12;
    game.drifters.list[0].homeY = 30;
    game.drifters.list[0].y = 30;
    game.drifters.list[1].x = mid - 14;
    game.drifters.list[1].homeY = 22;
    game.drifters.list[1].y = 22;

    for (let i = 0; i < 12; i += 1) {
      game.particles.add(mid + 5 + (Math.random() - 0.5) * 0.6, 29.4 + 1.8 + i * 0.55, (Math.random() - 0.5) * 0.7, 2.5, 0.9, '#8ff6ff', 3, 0);
    }
    sparks(game, mid + 9.5, world.floorFace(mid + 9) - 3, '#9ffcec', 22, 6, 2);
    game.snapCamera();
    game.hover = { x: mid + 4, y: world.floorFace(mid) - 2 };
    return;
  }

  if (name === 'build') {
    // The gate is awake: six shards home, a wide bridge laid across the gap, and the miner standing
    // on the build with the pack half spent.
    run.mode = MODE.PLAY;
    run.time = 133;
    run.shards = SHARD_COUNT;
    run.gateOpen = true;
    game.gate.open = true;
    run.hearts = 3;
    run.placed = 41;
    run.mined = 96;
    for (const shard of world.shards) shard.found = true;

    const baseY = world.floorFace(mid) - 1;
    // A stepped ramp of placed blocks climbing into the rift, three blocks wide at the top.
    for (let i = 0; i < 16; i += 1) {
      const x = mid - 8 + i;
      const y = baseY - Math.floor(i / 2);
      world.set(x, y, (i * 3) % 5 === 0 ? BLOCK.COPPER : BLOCK.CAP);
      world.set(x, y - 1, i % 2 === 0 ? BLOCK.SLATE : BLOCK.COPPER);
    }
    for (let x = mid - 8; x <= mid + 7; x += 1) world.set(x, baseY + 1, BLOCK.SLATE);

    stand(game, mid + 4);
    player.body.y = baseY - 1 - PLAYER.height;
    player.body.onGround = true;
    game.snapCamera();
    game.hover = { x: mid + 6, y: baseY - 4 };
    run.message = 'The gate is awake — bring the shards home';
    run.messageTime = 3;
    return;
  }

  // 'end': the win card over the quarry, with the gate's light behind it.
  run.mode = MODE.WON;
  run.time = 142.6;
  run.wonTime = 142.6;
  run.shards = SHARD_COUNT;
  run.gateOpen = true;
  game.gate.open = true;
  run.hearts = 1;
  run.placed = 64;
  run.mined = 143;
  run.best = 142;
  run.newBest = true;
  for (const shard of world.shards) shard.found = true;
  stand(game, mid + 1);
  const baseY = world.floorFace(mid) - 1;
  for (let i = 0; i < 7; i += 1) world.set(mid - 6 + i, baseY - 1 - Math.floor(i / 2), BLOCK.CAP);
  for (let i = 0; i < 24; i += 1) {
    game.particles.add(mid + 0.5 + (Math.random() - 0.5) * 2.4, baseY - Math.random() * 4, (Math.random() - 0.5) * 1.2, -2 - Math.random() * 3, 1.6, '#b8ffef', 3, 0);
  }
  game.snapCamera();
}
