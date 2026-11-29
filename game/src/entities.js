// Drifters: the quarry's only wildlife. Shards of living stone that float in the rift, bob on their
// own and turn when the rock in front of them runs out. They cannot be mined; they cost a heart on
// contact and are the reason a long fall through the rift is not just a fall.
import { DRIFTER, DRIFTERS, HUNT } from './config.js';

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
      const right = random() < 0.5 ? 1 : -1;
      list.push({
        x,
        y,
        homeY: y,
        baseY: y,
        pdir: right,
        vx: right * DRIFTER.speed,
        phase: random() * 6.283,
        spin: random() * 6.283,
        hurt: 0,
      });
    }
  }

  /**
   * Drifters patrol the rift until the miner carries shards. Each shard on the belt makes them
   * faster and pulls them off their patrol line toward the miner, in height as well as across,
   * so five shards turns the quarry into a chase.
   */
  function update(dt, time, opts = {}) {
    const { shards = 0, target = null, gateOpen = false } = opts;
    const pull = Math.min(1, shards * HUNT.pullPerShard);
    const speed = DRIFTER.speed * (1 + shards * HUNT.speedPerShard) * (gateOpen ? HUNT.gateRush : 1);
    for (const d of list) {
      const chase = target ? Math.sign(target.x - d.x) * speed : 0;
      const want = d.pdir * speed * (1 - pull) + chase * pull;
      d.vx += (want - d.vx) * Math.min(1, dt * 6);

      const stepX = d.vx * dt;
      if (Math.abs(stepX) > 0.0001) {
        const next = d.x + stepX;
        if (world.solid(Math.floor(next + Math.sign(stepX) * 0.9), Math.floor(d.y))) {
          d.pdir *= -1;
          d.vx = 0;
        } else {
          d.x = next;
        }
      }
      if (d.x < 2 || d.x > world.width - 3) {
        d.pdir *= -1;
        d.vx = 0;
      }

      // Hunting drifters rise and fall to the miner's row; idle ones drift back to their patrol.
      if (target && pull > 0) d.homeY += (target.y - d.homeY) * Math.min(1, dt * 0.45 * pull);
      else d.homeY += (d.baseY - d.homeY) * Math.min(1, dt * 0.6);
      d.homeY = Math.max(21.5, Math.min(world.floorFace(Math.round(d.x)) - 1.5, d.homeY));
      d.y = d.homeY + Math.sin(time * 1.3 + d.phase) * (2.1 - pull * 0.9);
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
