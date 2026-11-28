// Drifters: the quarry's only wildlife. Shards of living stone that float in the rift, bob on their
// own and turn when the rock in front of them runs out. They cannot be mined; they cost a heart on
// contact and are the reason a long fall through the rift is not just a fall.
import { DRIFTER, DRIFTERS } from './config.js';

export function createDrifters(world, random) {
  const list = [];

  function spawnAll() {
    list.length = 0;
    for (let i = 0; i < DRIFTERS; i += 1) {
      let x = 0;
      let y = 0;
      for (let attempt = 0; attempt < 200; attempt += 1) {
        x = 5 + Math.floor(random() * (world.width - 10));
        y = 23 + Math.floor(random() * 17);
        if (!world.solid(x, y) && !world.solid(x, y + 1) && !world.solid(x, y - 1)) break;
      }
      list.push({
        x,
        y,
        homeY: y,
        vx: random() < 0.5 ? -DRIFTER.speed : DRIFTER.speed,
        phase: random() * 6.283,
        spin: random() * 6.283,
        hurt: 0,
      });
    }
  }

  function update(dt, time) {
    for (const d of list) {
      const next = d.x + d.vx * dt;
      if (world.solid(Math.floor(next + Math.sign(d.vx) * 0.9), Math.floor(d.y))) d.vx *= -1;
      else d.x = next;
      if (d.x < 2 || d.x > world.width - 3) d.vx *= -1;
      d.y = d.homeY + Math.sin(time * 1.3 + d.phase) * 2.1;
      d.spin += dt * 1.7;
      d.hurt = Math.max(0, d.hurt - dt);
    }
  }

  /** True when the box overlaps a drifter; the drifter is shoved back a little. */
  function hits(x, y, w, h) {
    for (const d of list) {
      const r = DRIFTER.size / 2 + 0.1;
      if (x + w > d.x - r && x < d.x + r && y + h > d.y - r && y < d.y + r) {
        d.hurt = 0.3;
        d.vx = x < d.x ? Math.abs(d.vx) : -Math.abs(d.vx);
        d.x += x < d.x ? 0.35 : -0.35;
        return d;
      }
    }
    return null;
  }

  spawnAll();
  return { list, update, hits, spawnAll };
}
