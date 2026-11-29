// Loose chips of the quarry: mining sparks, block dust, shard sparkles and the burst that marks a
// gravity flip. Everything lives in tile coordinates and is drawn after the world.
import { TILE } from './config.js';

// The pool's ceiling; once it is reached the oldest chip makes room for the newest.
const MAX_CHIPS = 420;

export function createParticles() {
  const chips = [];

  function add(x, y, vx, vy, life, color, size, gravity) {
    if (chips.length >= MAX_CHIPS) chips.shift();
    chips.push({ x, y, vx, vy, life, max: life, color, size, gravity });
  }

  function burst(x, y, color, count, speed, opts = {}) {
    // spread is in radians around angle. Each chip differs in direction, speed, lifetime and size,
    // and the speed floor keeps any one of them from crawling out of the cloud.
    const { spread = 6.283, gravity = 14, size = 2.4, life = 0.7, angle = 0 } = opts;
    for (let i = 0; i < count; i += 1) {
      const heading = angle + (Math.random() - 0.5) * spread;
      const velocity = speed * (0.45 + Math.random() * 0.8);
      add(
        x,
        y,
        Math.cos(heading) * velocity,
        Math.sin(heading) * velocity,
        life * (0.6 + Math.random() * 0.8),
        color,
        size * (0.6 + Math.random() * 0.8),
        gravity,
      );
    }
  }

  /** An even ring of chips, used when gravity turns over. */
  function ring(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const heading = (i / count) * 6.283;
      add(x, y, Math.cos(heading) * speed, Math.sin(heading) * speed, 0.55, color, 2.6, 0);
    }
  }

  function trail(x, y, color) {
    add(x + (Math.random() - 0.5) * 0.4, y, (Math.random() - 0.5) * 0.8, 0, 0.45, color, 2, 0);
  }

  function update(dt, gdir) {
    for (let i = chips.length - 1; i >= 0; i -= 1) {
      const chip = chips[i];
      chip.life -= dt;
      if (chip.life <= 0) {
        chips.splice(i, 1);
        continue;
      }
      // Gravity follows the world's down; air drag keeps the chips near where they spawned.
      chip.vy += (chip.gravity ?? 14) * gdir * dt;
      chip.vx *= 1 - dt * 1.6;
      chip.x += chip.vx * dt;
      chip.y += chip.vy * dt;
    }
  }

  function draw(ctx, camX, camY) {
    for (const chip of chips) {
      const fade = Math.max(0, Math.min(1, chip.life / chip.max));
      ctx.globalAlpha = fade;
      ctx.fillStyle = chip.color;
      const side = Math.max(1, chip.size * fade);
      ctx.fillRect(chip.x * TILE - camX - side / 2, chip.y * TILE - camY - side / 2, side, side);
    }
    ctx.globalAlpha = 1;
  }

  return { list: chips, add, burst, ring, trail, update, draw };
}
