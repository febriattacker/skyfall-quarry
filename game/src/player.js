// The miner: a small box that walks, jumps and falls through the block grid, plus the one rule
// that makes the quarry a puzzle — its own gravity can be flipped, so it can fall up as easily as
// down. Collisions are resolved on each axis in small steps so a long fall never tunnels.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gdir: 1,
    onGround: false,
    facing: 1,
    coyote: 0,
    flipLock: 0,
    spin: 0,
  };

  function spawn(x) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = world.floorFace(x) - PLAYER.height;
    body.vx = 0;
    body.vy = 0;
    body.gdir = 1;
    body.onGround = true;
    body.facing = 1;
    body.coyote = 0;
    body.flipLock = 0;
    body.spin = 0;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /** Turn the miner's gravity over. True when the flip happened, false while it recharges. */
  function flip() {
    if (body.flipLock > 0) return false;
    body.gdir = -body.gdir;
    body.vy *= -0.22;
    body.flipLock = PLAYER.flipCooldown;
    body.spin = 1;
    return true;
  }

  function update(dt, move) {
    body.flipLock = Math.max(0, body.flipLock - dt);
    body.spin = Math.max(0, body.spin - dt * 3.4);

    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move === 0 ? body.facing : Math.sign(move);

    body.vy += PLAYER.gravity * body.gdir * dt;
    body.vy = Math.max(-PLAYER.maxFall, Math.min(PLAYER.maxFall, body.vy));

    // Horizontal: step the move so a fast body cannot pass through a one-block wall.
    const dx = body.vx * dt;
    const stepsX = Math.max(1, Math.ceil(Math.abs(dx) / 0.35));
    for (let i = 0; i < stepsX; i += 1) {
      const nx = body.x + dx / stepsX;
      if (!blocked(nx, body.y)) body.x = nx;
      else {
        body.vx = 0;
        break;
      }
    }

    // Vertical: land on whichever side the gravity pulls the body toward.
    const dy = body.vy * dt;
    const stepsY = Math.max(1, Math.ceil(Math.abs(dy) / 0.35));
    body.onGround = false;
    for (let i = 0; i < stepsY; i += 1) {
      const ny = body.y + dy / stepsY;
      if (!blocked(body.x, ny)) {
        body.y = ny;
        continue;
      }
      if (body.vy > 0) body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      else body.y = Math.floor(ny) + 1 + 0.001;
      if (body.vy * body.gdir > 0) body.onGround = true;
      body.vy = 0;
      break;
    }

    if (body.onGround) body.coyote = PLAYER.coyote;
    else body.coyote = Math.max(0, body.coyote - dt);

    if (blocked(body.x, body.y)) {
      // A block was set down across the body from another side: ease it out of the way.
      body.y += body.gdir * 0.9;
    }
  }

  function jump() {
    if (body.onGround || body.coyote > 0) {
      body.vy = -PLAYER.jump * body.gdir;
      body.coyote = 0;
      body.onGround = false;
      return true;
    }
    return false;
  }

  /** Whether a cell is within the miner's reach (measured from the middle of the body). */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell would overlap the body (never place a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  function center() {
    return { x: body.x + PLAYER.width / 2, y: body.y + PLAYER.height / 2 };
  }

  return { body, spawn, update, jump, flip, reaches, overlaps, center, blocked };
}
