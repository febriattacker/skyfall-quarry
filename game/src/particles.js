// Loose chips of the quarry: mining sparks, block dust, shard sparkles and the burst that marks a
// gravity flip. Everything lives in tile coordinates and is drawn after the world.
import { TILE } from './config.js';

const MAX = 420;

export function createParticles() {
  const list = [];

  function add(x, y, vx, vy, life, color, size, gravity) {
    // Past the cap the oldest chip is the one to lose, so a fresh burst always shows.
    if (list.length >= MAX) list.shift();
    list.push({ x, y, vx, vy, life, max: life, color, size, gravity });
  }

  function burst(x, y, color, count, speed, opts = {}) {
    // spread is in radians around angle; each chip gets its own lifetime and size so the
    // cloud never reads as a perfect circle.
    const { spread = 6.283, gravity = 14, size = 2.4, life = 0.7, angle = 0 } = opts;
    for (let i = 0; i < count; i += 1) {
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.35 + Math.random() * 0.9);
      add(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s,
        life * (0.6 + Math.random() * 0.8),
        color,
        size * (0.6 + Math.random() * 0.8),
        gravity,
      );
    }
  }

  /** A square ring, used when gravity turns over. */
  function ring(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * 6.283;
      add(x, y, Math.cos(a) * speed, Math.sin(a) * speed, 0.55, color, 2.6, 0);
    }
  }

  function trail(x, y, color) {
    add(x + (Math.random() - 0.5) * 0.4, y, (Math.random() - 0.5) * 0.8, 0, 0.45, color, 2, 0);
  }

  function update(dt, gdir) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      // Gravity follows the world's down, and air drag keeps the chips near where they spawned.
      p.vy += (p.gravity ?? 14) * gdir * dt;
      p.vx *= 1 - dt * 1.6;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(ctx, camX, camY) {
    for (const p of list) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = Math.max(1, p.size * a);
      ctx.fillRect(p.x * TILE - camX - s / 2, p.y * TILE - camY - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  return { list, add, burst, ring, trail, update, draw };
}
