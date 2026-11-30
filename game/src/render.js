// Everything the player sees: the rift sky, the two islands, the shards, the drifters, the miner and
// the HUD. The renderer reads the game state and never changes it, so a screenshot is just a draw of
// a state staged by shots.js.
import { BLOCK, BLOCKS, GATE_HALF, HEARTS, HOTBAR, PLAYER, SHARD_COUNT, SKY, TILE, VIEW, WORLD } from './config.js';
import { MODE, medalFor } from './game.js';
import { clamp, hash2, lerp } from './random.js';

const MONO = "'Consolas', 'SFMono-Regular', 'DejaVu Sans Mono', monospace";
const SANS = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
const ACCENT = '#6ff2d8';
const WARM = '#ffb457';
const DIM = '#8fa7bd';

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function text(ctx, str, x, y, opts = {}) {
  const { size = 18, color = '#e9f6ff', align = 'left', font = SANS, weight = 700, spacing = 0, alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function clock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;

  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    const nx = hash2(i, 17);
    const ny = hash2(i, 91);
    stars.push({ x: nx * 2100, y: ny * 1500, r: 0.9 + hash2(i, 33) * 1.9, p: hash2(i, 5) * 6.283 });
  }

  // Rain lives in screen space, so it keeps falling down the screen even when the view has turned
  // over with the miner's gravity.
  const rain = [];
  for (let i = 0; i < 190; i += 1) {
    rain.push({
      x: hash2(i, 401) * 1600 - 160,
      y: hash2(i, 402) * 1100,
      len: 14 + hash2(i, 403) * 34,
      speed: 620 + hash2(i, 404) * 620,
      alpha: 0.16 + hash2(i, 405) * 0.4,
      wide: hash2(i, 406) > 0.86,
    });
  }

  const farRocks = [];
  for (let i = 0; i < 9; i += 1) {
    farRocks.push({
      x: hash2(i, 201) * 2400 - 200,
      y: 120 + hash2(i, 202) * 900,
      w: 70 + hash2(i, 203) * 150,
      h: 22 + hash2(i, 204) * 44,
      tone: 0.4 + hash2(i, 205) * 0.5,
    });
  }

  function drawSky(time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, SKY.top);
    g.addColorStop(0.24, SKY.upper);
    g.addColorStop(0.58, SKY.rift);
    g.addColorStop(0.8, SKY.lower);
    g.addColorStop(1, SKY.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Two soft glows where the rift breathes, plus a faint band of light down the middle.
    const breathe = 0.5 + 0.5 * Math.sin(time * 0.6);
    const glow = ctx.createRadialGradient(VIEW.width * 0.62, VIEW.height * 0.52, 40, VIEW.width * 0.62, VIEW.height * 0.52, 520);
    glow.addColorStop(0, `rgba(88, 224, 208, ${0.13 + breathe * 0.05})`);
    glow.addColorStop(1, 'rgba(88, 224, 208, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const glow2 = ctx.createRadialGradient(VIEW.width * 0.18, VIEW.height * 0.72, 20, VIEW.width * 0.18, VIEW.height * 0.72, 460);
    glow2.addColorStop(0, 'rgba(255, 150, 90, 0.08)');
    glow2.addColorStop(1, 'rgba(255, 150, 90, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawStars(camX, camY, time) {
    ctx.save();
    for (const s of stars) {
      const x = (((s.x - camX * 0.12) % 2100) + 2100) % 2100;
      const y = (((s.y - camY * 0.12) % 1500) + 1500) % 1500;
      if (x > VIEW.width + 4 || y > VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.p);
      ctx.globalAlpha = 0.28 + tw * 0.5;
      ctx.fillStyle = s.r > 1.9 ? '#cfe9ff' : '#8fb6d8';
      ctx.fillRect(x, y, s.r, s.r);
    }
    ctx.restore();
  }

  function drawFarRocks(camX, camY) {
    ctx.save();
    for (const rock of farRocks) {
      const x = (((rock.x - camX * 0.32) % 2400) + 2400) % 2400 - 200;
      const y = (((rock.y - camY * 0.32) % 1500) + 1500) % 1500 - 200;
      if (x > VIEW.width + rock.w || y > VIEW.height + rock.h) continue;
      ctx.fillStyle = `rgba(44, 92, 108, ${0.06 + rock.tone * 0.05})`;
      roundRect(ctx, x, y, rock.w, rock.h, 9);
      ctx.fill();
      ctx.fillStyle = `rgba(147, 220, 230, ${0.03 + rock.tone * 0.03})`;
      roundRect(ctx, x + 3, y + 2, rock.w - 6, 4, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** The storm's shade: a huge fill inside the turned view, so sky and rock darken evenly at any
   *  flip angle. Drawn before the miner and the storm's own shards so those stay bright. */
  function drawStormTint(game) {
    const dark = game.storm.dark;
    if (dark <= 0.01) return;
    ctx.fillStyle = `rgba(3, 9, 22, ${0.52 * dark})`;
    ctx.fillRect(-2600, -2600, 6200, 6200);
    ctx.fillStyle = `rgba(28, 54, 92, ${0.16 * dark})`;
    ctx.fillRect(-2600, -2600, 6200, 6200);
  }

  function drawRain(game) {
    const dark = game.storm.dark;
    if (dark < 0.02) return;
    const t = game.run.time;
    const span = VIEW.height + 160;
    ctx.save();
    ctx.lineCap = 'round';
    for (const drop of rain) {
      const y = ((drop.y + t * drop.speed) % span) - 80;
      const x = (((drop.x - t * 90) % 1600) + 1600) % 1600 - 160;
      const lean = drop.len * 0.26;
      ctx.globalAlpha = Math.min(1, drop.alpha * dark);
      ctx.strokeStyle = drop.wide ? 'rgba(214, 240, 255, 0.95)' : 'rgba(150, 205, 240, 0.85)';
      ctx.lineWidth = drop.wide ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean, y + drop.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Storm shards: the same teal crystal as a buried shard, smaller, with a bright trail so it
   *  reads as falling through the rain. */
  function drawStormShards(game) {
    const time = game.run.time;
    for (const shard of game.storm.shards) {
      const cx = shard.x * TILE;
      const cy = shard.y * TILE;
      const fade = Math.min(1, shard.life / 0.9);
      // The streak sits behind the shard along its fall, whichever way the storm is pouring.
      const back = shard.dir > 0 ? -TILE * 2.4 : TILE * 2.4;
      const trail = ctx.createLinearGradient(cx, cy + back, cx, cy);
      trail.addColorStop(0, 'rgba(126, 255, 233, 0)');
      trail.addColorStop(1, `rgba(126, 255, 233, ${0.5 * fade})`);
      ctx.fillStyle = trail;
      ctx.fillRect(cx - 2.5, Math.min(cy, cy + back), 5, TILE * 2.4);

      const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, TILE * 1.7);
      halo.addColorStop(0, `rgba(196, 255, 247, ${0.8 * fade})`);
      halo.addColorStop(0.45, `rgba(95, 242, 214, ${0.28 * fade})`);
      halo.addColorStop(1, 'rgba(95, 242, 214, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(cx - TILE * 1.7, cy - TILE * 1.7, TILE * 3.4, TILE * 3.4);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(time * 2.4 + shard.spin) * 0.45);
      const r = TILE * 0.3;
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#d9fffb';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.35);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r * 1.35);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(95, 242, 214, 0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.35);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, r * 1.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** Storm debris: a jagged chunk of rock tumbling down, warm-lit so it reads against the rain. */
  function drawStormDebris(game) {
    for (const rock of game.storm.debris) {
      const cx = rock.x * TILE;
      const cy = rock.y * TILE;
      const r = rock.size * TILE * 0.5;
      const back = rock.dir > 0 ? -TILE * 2.6 : TILE * 2.6;
      const trail = ctx.createLinearGradient(cx, cy + back, cx, cy);
      trail.addColorStop(0, 'rgba(210, 200, 190, 0)');
      trail.addColorStop(1, 'rgba(210, 200, 190, 0.28)');
      ctx.fillStyle = trail;
      ctx.fillRect(cx - 3.5, Math.min(cy, cy + back), 7, TILE * 2.6);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rock.spin);
      // A five-sided lump rather than a box, so it is never mistaken for a stone the quarry laid.
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.55);
      ctx.lineTo(-r * 0.25, -r);
      ctx.lineTo(r * 0.85, -r * 0.6);
      ctx.lineTo(r, r * 0.45);
      ctx.lineTo(r * 0.2, r);
      ctx.lineTo(-r * 0.9, r * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#3a4f68';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.55);
      ctx.lineTo(-r * 0.25, -r);
      ctx.lineTo(r * 0.85, -r * 0.6);
      ctx.lineTo(r * 0.3, -r * 0.15);
      ctx.lineTo(-r * 0.7, -r * 0.1);
      ctx.closePath();
      ctx.fillStyle = '#6a88a8';
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 158, 96, 0.9)';
      ctx.beginPath();
      ctx.arc(r * 0.1, r * 0.3, r * 0.26, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBlock(world, px, py, id, x, y, time) {
    const def = BLOCKS[id];
    if (id === BLOCK.HOLLOW) {
      // A pocket inside the rock: a shadow with just enough grain to read as depth, not sky.
      ctx.fillStyle = '#26374b';
      ctx.fillRect(px, py, TILE + 0.5, TILE + 0.5);
      ctx.fillStyle = 'rgba(64, 92, 120, 0.18)';
      ctx.fillRect(px + 2, py + TILE - 5, TILE - 4, 5);
      ctx.fillStyle = 'rgba(38, 58, 82, 0.35)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, 2);
      if (hash2(x, y) > 0.6) {
        ctx.fillStyle = 'rgba(90, 130, 160, 0.12)';
        ctx.fillRect(px + 6, py + TILE - 8, 5, 4);
      }
      return;
    }
    // Per-block tone shake keeps a wall of one kind from reading as a single flat slab.
    const tone = hash2(x * 3 + 11, y * 5 + 7);
    ctx.fillStyle = def.base;
    ctx.fillRect(px, py, TILE + 0.5, TILE + 0.5);
    ctx.globalAlpha = 0.1 + tone * 0.1;
    ctx.fillStyle = tone > 0.5 ? def.light : def.dark;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.globalAlpha = 1;

    if (id === BLOCK.SHARD) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2 + x * 0.8 + y * 0.4);
      const cx = px + TILE / 2;
      const cy = py + TILE / 2;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.7);
      g.addColorStop(0, `rgba(150, 255, 238, ${0.45 + pulse * 0.25})`);
      g.addColorStop(0.4, `rgba(95, 242, 214, ${0.16 + pulse * 0.08})`);
      g.addColorStop(1, 'rgba(95, 242, 214, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - TILE * 1.7, cy - TILE * 1.7, TILE * 3.4, TILE * 3.4);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(time * 0.7 + x) * 0.12);
      ctx.fillStyle = '#9ffcec';
      ctx.beginPath();
      ctx.moveTo(0, -TILE * 0.42);
      ctx.lineTo(TILE * 0.3, 0);
      ctx.lineTo(0, TILE * 0.42);
      ctx.lineTo(-TILE * 0.3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -TILE * 0.28);
      ctx.lineTo(TILE * 0.12, -TILE * 0.04);
      ctx.lineTo(-TILE * 0.08, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    const n = hash2(x, y);
    // Grain: one chip of a lighter or darker tone per block, always in the same corner.
    if (n < 0.36) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = def.dark;
      ctx.fillRect(px + 4, py + 6, 6, 5);
      ctx.fillRect(px + 13, py + 14, 4, 4);
      ctx.globalAlpha = 1;
    } else if (n > 0.66) {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = def.light;
      ctx.fillRect(px + 5, py + 5, 5, 4);
      ctx.globalAlpha = 1;
    }

    if (id === BLOCK.COPPER) {
      // The hanging island's crystal seams burn brighter; their glow is laid over the rock in
      // drawVeinGlow, so the upside-down zone reads at a glance.
      const overhead = y <= world.ceilingFace(x);
      ctx.fillStyle = overhead ? '#ffc773' : '#e79a55';
      for (let i = 0; i < 3; i += 1) {
        const ox = 5 + hash2(x * 3 + i, y * 5) * (TILE - 10);
        const oy = 5 + hash2(x * 7, y * 3 + i) * (TILE - 10);
        ctx.beginPath();
        ctx.arc(px + ox, py + oy, overhead ? 3.1 : 2.4, 0, 6.283);
        ctx.fill();
      }
      ctx.fillStyle = overhead ? 'rgba(255, 248, 222, 0.95)' : 'rgba(255, 210, 160, 0.55)';
      ctx.beginPath();
      ctx.arc(px + 7, py + 7, overhead ? 2 : 1.2, 0, 6.283);
      ctx.fill();
    }

    if (id === BLOCK.ANCHOR) {
      ctx.strokeStyle = 'rgba(90, 115, 150, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + TILE - 5);
      ctx.lineTo(px + TILE - 4, py + 5);
      ctx.stroke();
    }

    // Frost grows along the exposed faces: tufts on top, icicles underneath.
    if (id === BLOCK.CAP) {
      if (!world.solid(x, y - 1)) {
        ctx.fillStyle = '#9fe6d2';
        for (let i = 0; i < 3; i += 1) {
          const h = 3 + hash2(x * 5 + i, y) * 5;
          const bx = px + 4 + i * 8 + hash2(x, y + i) * 2;
          ctx.beginPath();
          ctx.moveTo(bx, py);
          ctx.lineTo(bx + 3, py);
          ctx.lineTo(bx + 1.5, py - h);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (!world.solid(x, y + 1)) {
        ctx.fillStyle = '#e6f7ff';
        for (let i = 0; i < 3; i += 1) {
          const h = 3 + hash2(x * 7 + i, y + 3) * 7;
          const bx = px + 4 + i * 8 + hash2(x + i, y) * 2;
          ctx.beginPath();
          ctx.moveTo(bx, py + TILE);
          ctx.lineTo(bx + 3.2, py + TILE);
          ctx.lineTo(bx + 1.6, py + TILE + h);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Blocks set while the miner hangs from the sky are welded to the block above them: a cold
    // seam on their sky-facing edge is the mark of a ceiling build.
    if (world.orientation(x, y) < 0) {
      ctx.fillStyle = 'rgba(111, 242, 216, 0.55)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, 2);
      ctx.fillStyle = 'rgba(111, 242, 216, 0.2)';
      ctx.fillRect(px + TILE / 2 - 4, py + 4, 8, 3);
    }

    // Bevel only where the block meets sky, so the islands read as carved slabs.
    if (!world.solid(x, y - 1)) {
      ctx.fillStyle = def.light;
      ctx.fillRect(px, py, TILE, id === BLOCK.CAP ? 5 : 3);
    }
    if (!world.solid(x, y + 1)) {
      ctx.fillStyle = def.dark;
      ctx.fillRect(px, py + TILE - 3, TILE, 3);
    }
    if (!world.solid(x - 1, y)) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = def.light;
      ctx.fillRect(px, py, 2, TILE);
      ctx.globalAlpha = 1;
    }
    if (!world.solid(x + 1, y)) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = def.dark;
      ctx.fillRect(px + TILE - 2, py, 2, TILE);
      ctx.globalAlpha = 1;
    }
  }

  /** A bright halo over every shard still buried, drawn after the rock so it shows through it. */
  function drawShardHalo(game) {
    const time = game.run.time;
    for (const shard of game.world.shards) {
      if (shard.found) continue;
      const cx = shard.x * TILE + TILE / 2;
      const cy = shard.y * TILE + TILE / 2;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + shard.x * 0.5);
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 3.1);
      g.addColorStop(0, `rgba(175, 255, 243, ${0.34 + pulse * 0.18})`);
      g.addColorStop(0.42, `rgba(120, 255, 232, ${0.16 + pulse * 0.09})`);
      g.addColorStop(1, 'rgba(95, 242, 214, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - TILE * 3.1, cy - TILE * 3.1, TILE * 6.2, TILE * 6.2);
      // A hot core so a buried shard reads through a whole wall of rock.
      ctx.fillStyle = `rgba(205, 255, 248, ${0.1 + pulse * 0.09})`;
      ctx.fillRect(cx - TILE * 0.9, cy - TILE * 0.9, TILE * 1.8, TILE * 1.8);
    }
  }

  function drawWorld(game) {
    const { world, run } = game;
    const camX = game.cam.x;
    const camY = game.cam.y;
    const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
    const x1 = Math.min(WORLD.width - 1, Math.ceil((camX + VIEW.width) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(camY / TILE) - 1);
    const y1 = Math.min(WORLD.height - 1, Math.ceil((camY + VIEW.height) / TILE) + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === BLOCK.AIR) continue;
        drawBlock(world, x * TILE, y * TILE, id, x, y, run.time);
      }
    }
    drawShardHalo(game);
    drawVeinGlow(game);
  }

  /** Warm light seeping out of the hanging island's crystal seams, laid over the rock so the
   *  upside-down zone reads at a glance instead of looking like the quarry floor. */
  function drawVeinGlow(game) {
    const { world, run } = game;
    const x0 = Math.max(0, Math.floor(game.cam.x / TILE) - 1);
    const x1 = Math.min(WORLD.width - 1, Math.ceil((game.cam.x + VIEW.width) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(game.cam.y / TILE) - 1);
    const y1 = Math.min(WORLD.height - 1, Math.ceil((game.cam.y + VIEW.height) / TILE) + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) !== BLOCK.COPPER || y > world.ceilingFace(x)) continue;
        const cx = x * TILE + TILE / 2;
        const cy = y * TILE + TILE / 2;
        const pulse = 0.5 + 0.5 * Math.sin(run.time * 2.1 + x * 0.7 + y * 0.5);
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.9);
        g.addColorStop(0, `rgba(255, 186, 108, ${0.24 + pulse * 0.14})`);
        g.addColorStop(0.5, `rgba(255, 150, 80, ${0.1 + pulse * 0.06})`);
        g.addColorStop(1, 'rgba(255, 150, 80, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - TILE * 1.9, cy - TILE * 1.9, TILE * 3.8, TILE * 3.8);
      }
    }
  }

  function drawGate(game) {
    const { gate, run } = game;
    const open = gate.open;
    const cx = gate.x * TILE + TILE / 2;
    const base = gate.y * TILE;
    const pulse = 0.5 + 0.5 * Math.sin(run.time * 2.4);

    // The gate's two anchor pillars.
    for (const side of [-1, 1]) {
      const px = cx + side * (GATE_HALF * TILE + 10) - 7;
      ctx.fillStyle = '#1b2536';
      ctx.fillRect(px, base - TILE * 3.2, 14, TILE * 3.2);
      ctx.fillStyle = open ? ACCENT : '#3a4a61';
      ctx.globalAlpha = open ? 0.35 + pulse * 0.4 : 0.4;
      ctx.fillRect(px + 4, base - TILE * 3.2 + 4, 6, TILE * 3.2 - 8);
      ctx.globalAlpha = 1;
    }

    // The field between them: dormant glass, or a lit doorway once every shard is home.
    const fieldX = cx - GATE_HALF * TILE - 3;
    const fieldW = GATE_HALF * TILE * 2 + 6;
    const fieldY = base - TILE * 3;
    if (open) {
      const g = ctx.createLinearGradient(0, fieldY, 0, base);
      g.addColorStop(0, `rgba(120, 255, 236, ${0.26 + pulse * 0.16})`);
      g.addColorStop(0.5, `rgba(190, 255, 244, ${0.6 + pulse * 0.24})`);
      g.addColorStop(1, 'rgba(110, 240, 220, 0.16)');
      ctx.fillStyle = g;
      ctx.fillRect(fieldX, fieldY, fieldW, TILE * 3);
      for (let i = 0; i < 5; i += 1) {
        const yy = fieldY + ((run.time * 40 + i * 17) % (TILE * 3));
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#c8fff6';
        ctx.fillRect(fieldX + 4 + ((i * 37) % 22), base - (yy - fieldY), 2, 6);
        ctx.globalAlpha = 1;
      }
      const beam = ctx.createLinearGradient(0, base - TILE * 9, 0, base);
      beam.addColorStop(0, 'rgba(140, 255, 238, 0)');
      beam.addColorStop(1, `rgba(140, 255, 238, ${0.18 + pulse * 0.1})`);
      ctx.fillStyle = beam;
      ctx.fillRect(cx - 16, base - TILE * 9, 32, TILE * 9);
    } else {
      ctx.strokeStyle = 'rgba(120, 150, 180, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(fieldX, fieldY, fieldW, TILE * 3);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(150, 175, 200, 0.55)';
      ctx.beginPath();
      ctx.arc(cx, fieldY + TILE * 1.5, 7, 0, 6.283);
      ctx.moveTo(cx - 4, fieldY + TILE * 1.5);
      ctx.lineTo(cx + 4, fieldY + TILE * 1.5);
      ctx.stroke();
    }
  }

  function drawDrifters(game) {
    for (const d of game.drifters.list) {
      const x = d.x * TILE;
      const y = d.y * TILE;
      ctx.save();
      ctx.translate(x, y);
      const alpha = 0.2 + 0.1 * Math.sin(game.run.time * 4 + d.phase);
      const hot = game.run.gateOpen || game.run.shards >= 4;
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, TILE * (hot ? 2 : 1.6));
      halo.addColorStop(0, `rgba(255, ${hot ? 96 : 120}, ${hot ? 110 : 150}, ${0.34 + alpha})`);
      halo.addColorStop(1, 'rgba(255, 120, 150, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-TILE * 1.6, -TILE * 1.6, TILE * 3.2, TILE * 3.2);

      ctx.rotate(d.spin);
      ctx.fillStyle = d.hurt > 0 ? '#ffd0d8' : hot ? '#ff4f6d' : '#e95f7c';
      ctx.beginPath();
      const r = TILE * 0.52;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * 6.283;
        const rr = i % 2 === 0 ? r : r * 0.45;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(70, 20, 34, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, TILE * 0.16, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer(game) {
    const body = game.player.body;
    const { run } = game;
    const cx = (body.x + PLAYER.width / 2) * TILE;
    const cy = (body.y + PLAYER.height / 2) * TILE;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const step = body.onGround && Math.abs(body.vx) > 0.2 ? Math.sin(run.time * 14) : 0;

    // The lamp's spill on the rock behind.
    const lampX = cx + body.facing * w * 0.5;
    const lampY = cy - (body.gdir > 0 ? h * 0.3 : -h * 0.3);
    const spill = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, TILE * 4.2);
    spill.addColorStop(0, 'rgba(255, 240, 190, 0.2)');
    spill.addColorStop(1, 'rgba(255, 240, 190, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(lampX - TILE * 4.2, lampY - TILE * 4.2, TILE * 8.4, TILE * 8.4);

    ctx.save();
    ctx.translate(cx, cy);
    if (body.gdir < 0) ctx.rotate(Math.PI);
    if (run.invuln > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(run.time * 30);

    // Boots and legs.
    ctx.fillStyle = '#3b2a1c';
    ctx.fillRect(-w * 0.36, h * 0.28 + step * 2, w * 0.3, h * 0.2);
    ctx.fillRect(w * 0.06, h * 0.28 - step * 2, w * 0.3, h * 0.2);
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(-w * 0.36, h * 0.2 + step * 2, w * 0.3, h * 0.12);
    ctx.fillRect(w * 0.06, h * 0.2 - step * 2, w * 0.3, h * 0.12);

    // Torso and pack; the pack hangs on the back, whichever way he turns.
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(body.facing > 0 ? -w * 0.72 : w * 0.44, -h * 0.12, w * 0.28, h * 0.34);
    ctx.fillStyle = '#ff9e4f';
    roundRect(ctx, -w * 0.44, -h * 0.16, w * 0.88, h * 0.42, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 170, 0.55)';
    ctx.fillRect(-w * 0.36, -h * 0.1, w * 0.72, 3);
    ctx.fillStyle = '#2a1b12';
    ctx.fillRect(-w * 0.16, -h * 0.02, w * 0.32, h * 0.08);

    // Helmet.
    ctx.fillStyle = '#f7d9a8';
    ctx.beginPath();
    ctx.arc(0, -h * 0.33, w * 0.5, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#1d2b3a';
    roundRect(ctx, body.facing > 0 ? -w * 0.08 : -w * 0.44, -h * 0.38, w * 0.52, h * 0.14, 3);
    ctx.fill();
    ctx.fillStyle = '#8cf5e4';
    ctx.fillRect(body.facing > 0 ? w * 0.16 : -w * 0.3, -h * 0.355, w * 0.12, h * 0.05);

    // The lamp itself.
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(body.facing * w * 0.44, -h * 0.24, w * 0.11, 0, 6.283);
    ctx.fill();

    ctx.restore();

    if (run.flipFlash > 0.02) {
      const a = run.flipFlash;
      ctx.strokeStyle = `rgba(150, 255, 240, ${a * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, TILE * (1 + (1 - a) * 2.4), 0, 6.283);
      ctx.stroke();
    }
  }

  function drawHover(game, hover) {
    if (!hover) return;
    const { x, y } = hover;
    if (!game.world.inside(x, y)) return;
    const px = x * TILE;
    const py = y * TILE;
    const reach = game.player.reaches(x, y);
    const solid = game.world.solid(x, y);
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = reach ? (solid ? 'rgba(255,255,255,0.85)' : 'rgba(111,242,216,0.75)') : 'rgba(255,120,120,0.45)';
    ctx.setLineDash(reach ? [] : [5, 4]);
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
    if (reach && !solid && game.run.mode === MODE.PLAY) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = ACCENT;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function panel(x, y, w, h, opts = {}) {
    const { fill = 'rgba(8, 16, 26, 0.74)', stroke = 'rgba(111, 242, 216, 0.22)', radius = 12 } = opts;
    roundRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawHearts(run) {
    for (let i = 0; i < HEARTS; i += 1) {
      const x = 38 + i * 26;
      const y = 34;
      const filled = i < run.hearts;
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-9, -2);
      ctx.lineTo(-5, -7);
      ctx.lineTo(0, -2);
      ctx.lineTo(5, -7);
      ctx.lineTo(9, -2);
      ctx.closePath();
      if (filled) {
        ctx.fillStyle = '#ff7a8a';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,220,225,0.7)';
        ctx.fillRect(-4, -3, 3, 2);
      } else {
        ctx.strokeStyle = 'rgba(255, 130, 145, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
    text(ctx, 'LIFE', 30, 58, { size: 10, color: DIM, font: MONO, spacing: 2 });
  }

  function drawShardCounter(run) {
    const w = 250;
    const x = VIEW.width / 2 - w / 2;
    panel(x, 18, w, 50);
    for (let i = 0; i < 6; i += 1) {
      const px = x + 22 + i * 24;
      const py = 43;
      const got = i < run.shards;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = got ? ACCENT : 'rgba(110, 140, 160, 0.22)';
      if (got) {
        ctx.shadowColor = ACCENT;
        ctx.shadowBlur = 10;
      }
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    }
    text(ctx, `${run.shards}/${6}`, x + w - 26, 44, { size: 20, color: run.shards >= 6 ? ACCENT : '#e9f6ff', align: 'right', font: MONO });
    text(ctx, 'SKY SHARDS', x + 22, 27, { size: 10, color: DIM, font: MONO, spacing: 2 });
  }

  function drawTimer(run) {
    const x = VIEW.width - 34;
    text(ctx, clock(run.time), x, 34, { size: 26, color: '#e9f6ff', align: 'right', font: MONO });
    const best = run.best > 0 ? `BEST ${clock(run.best)}` : 'BEST —';
    text(ctx, best, x, 58, { size: 11, color: DIM, align: 'right', font: MONO, spacing: 1 });
  }

  /** The storm meter: the front's countdown and bar while it gathers, then the storm's own clock
   *  while it rakes the quarry. The storm bonus is the run's score, kept beside the shard goal. */
  function drawStormMeter(game) {
    const s = game.storm;
    const run = game.run;
    const w = 330;
    const h = 40;
    const x = VIEW.width / 2 - w / 2;
    const y = 80;
    const active = s.phase === 'active';
    const warn = s.phase === 'warn';
    const pulse = 0.55 + 0.45 * Math.sin(run.time * (warn ? 10 : 4));
    const stroke = active
      ? 'rgba(255, 150, 96, 0.8)'
      : warn
        ? `rgba(255, 196, 110, ${0.45 + pulse * 0.55})`
        : 'rgba(111, 242, 216, 0.2)';
    panel(x, y, w, h, { fill: 'rgba(8, 16, 26, 0.82)', stroke, radius: 10 });

    const label = active ? 'SHARD STORM' : warn ? 'STORM INCOMING' : 'STORM';
    const tone = active ? '#ffb457' : warn ? '#ffd79a' : '#93a9bb';
    text(ctx, label, x + 13, y + 13, { size: 10, color: tone, font: MONO, spacing: 2, alpha: warn ? pulse : 1 });
    const remain = Math.max(0, s.timer);
    const clockText = active ? clock(remain) : `0:${String(Math.ceil(remain)).padStart(2, '0')}`;
    text(ctx, clockText, x + w - 13, y + 13, {
      size: 12,
      color: active ? '#ffd9a8' : '#cfe6f2',
      align: 'right',
      font: MONO,
    });

    // The bar fills as the front gathers, then drains as the storm passes.
    const barX = x + 13;
    const barY = y + 25;
    const barW = w - 26;
    const fill = active
      ? Math.max(0, Math.min(1, s.timer / s.span))
      : Math.max(0, Math.min(1, 1 - s.timer / s.span));
    ctx.fillStyle = 'rgba(120, 155, 180, 0.2)';
    ctx.fillRect(barX, barY, barW, 6);
    const bar = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    if (active || warn) {
      bar.addColorStop(0, '#ff8a5c');
      bar.addColorStop(1, '#ffd08a');
    } else {
      bar.addColorStop(0, 'rgba(111, 242, 216, 0.45)');
      bar.addColorStop(1, 'rgba(111, 242, 216, 0.85)');
    }
    ctx.fillStyle = bar;
    ctx.fillRect(barX, barY, barW * fill, 6);

    // The storm score, apart from the shard goal so the win condition never blurs.
    const bx = x + w + 10;
    panel(bx, y, 148, h, { fill: 'rgba(8, 16, 26, 0.82)', stroke: 'rgba(111, 242, 216, 0.16)', radius: 10 });
    text(ctx, 'STORM BONUS', bx + 12, y + 13, { size: 9, color: DIM, font: MONO, spacing: 1 });
    text(ctx, `+${run.bonus}`, bx + 12, y + 28, {
      size: 15,
      color: run.bonusFlash > 0 ? '#ffffff' : ACCENT,
      font: MONO,
      alpha: 0.65 + run.bonusFlash * 0.35,
    });
  }

  /** The loud warning a few seconds before a front lands. */
  function drawStormWarning(game) {
    const s = game.storm;
    if (s.phase !== 'warn') return;
    const pulse = 0.5 + 0.5 * Math.sin(game.run.time * 9);
    const y = 172;
    ctx.save();
    ctx.globalAlpha = 0.78 + pulse * 0.22;
    panel(VIEW.width / 2 - 238, y - 28, 476, 54, {
      fill: 'rgba(34, 13, 8, 0.74)',
      stroke: `rgba(255, 180, 87, ${0.4 + pulse * 0.6})`,
      radius: 11,
    });
    text(ctx, 'STORM INCOMING', VIEW.width / 2, y - 6, { size: 22, color: '#ffcf7a', align: 'center', weight: 800, spacing: 5 });
    text(ctx, `${Math.ceil(Math.max(0, s.timer))} SECONDS · SHARDS FALL · DEBRIS HITS`, VIEW.width / 2, y + 15, {
      size: 9.5,
      color: '#ffd7a8',
      align: 'center',
      font: MONO,
      spacing: 1,
    });
    ctx.restore();
  }

  function drawHotbar(run) {
    const size = 52;
    const gap = 8;
    const total = HOTBAR.length * size + (HOTBAR.length - 1) * gap;
    const x0 = VIEW.width / 2 - total / 2;
    const y = VIEW.height - 82;
    HOTBAR.forEach((id, i) => {
      const def = BLOCKS[id];
      const x = x0 + i * (size + gap);
      const active = run.slot === i;
      panel(x, y, size, size, {
        fill: active ? 'rgba(111, 242, 216, 0.16)' : 'rgba(8, 16, 26, 0.8)',
        stroke: active ? ACCENT : 'rgba(130, 165, 190, 0.25)',
        radius: 9,
      });
      ctx.fillStyle = def.base;
      roundRect(ctx, x + 10, y + 10, size - 20, size - 22, 4);
      ctx.fill();
      ctx.fillStyle = def.light;
      ctx.fillRect(x + 10, y + 10, size - 20, 3);
      text(ctx, String(i + 1), x + 8, y + 10, { size: 9, color: DIM, font: MONO });
      text(ctx, String(run.pack[id] ?? 0), x + size - 8, y + size - 10, {
        size: 14,
        color: (run.pack[id] ?? 0) > 0 ? '#e9f6ff' : '#ff8b8b',
        align: 'right',
        font: MONO,
      });
    });
    const label = BLOCKS[HOTBAR[run.slot]].name.toUpperCase();
    ctx.font = `700 11px ${MONO}`;
    const labelW = Math.min(230, ctx.measureText(label).width + 26);
    panel(VIEW.width / 2 - labelW / 2, y - 26, labelW, 21, { fill: 'rgba(4, 10, 18, 0.7)', stroke: null, radius: 6 });
    text(ctx, label, VIEW.width / 2, y - 15, { size: 11, color: '#b7cddd', align: 'center', font: MONO, spacing: 2 });
  }

  function drawGravity(run, body) {
    const up = body.gdir < 0;
    const x = 34;
    const y = VIEW.height - 92;
    panel(x, y, 132, 44, { radius: 10 });
    ctx.fillStyle = up ? ACCENT : WARM;
    ctx.save();
    ctx.translate(x + 24, y + 22);
    ctx.rotate(up ? Math.PI : 0);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -5);
    ctx.lineTo(-2.5, -5);
    ctx.lineTo(-2.5, -9);
    ctx.lineTo(2.5, -9);
    ctx.lineTo(2.5, -5);
    ctx.lineTo(7, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, up ? 'GRAVITY UP' : 'GRAVITY DOWN', x + 44, y + 17, { size: 12, color: up ? ACCENT : WARM, font: MONO, spacing: 1 });
    text(ctx, 'SPACE FLIPS', x + 44, y + 31, { size: 10, color: DIM, font: MONO, spacing: 1 });
  }

  /** The flip charges, right beside the gravity gauge: filled diamonds for charges held, with the
   *  next one brightening as the anchor recharges. */
  function drawCharges(body) {
    const x = 174;
    const y = VIEW.height - 92;
    panel(x, y, 116, 44, { radius: 10 });
    text(ctx, 'FLIP CHARGE', x + 12, y + 13, { size: 9, color: DIM, font: MONO, spacing: 2 });
    for (let i = 0; i < PLAYER.maxCharges; i += 1) {
      const px = x + 17 + i * 18;
      const py = y + 30;
      const full = i < body.charges;
      const filling = i === body.charges ? Math.min(1, body.chargeProgress) : 0;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = full ? ACCENT : `rgba(111, 242, 216, ${0.08 + filling * 0.42})`;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = full ? 'rgba(214, 255, 250, 0.85)' : 'rgba(130, 165, 190, 0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }

  /** The moment a shard comes home: the count flashes big in the middle of the screen. */
  function drawShardFlash(run) {
    if (run.shardFlash <= 0) return;
    const age = 1 - run.shardFlash;
    const scale = 1 + 0.26 * Math.max(0, 1 - age / 0.18);
    const alpha = Math.min(1, run.shardFlash / 0.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(VIEW.width / 2, VIEW.height / 2 - 18);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 96px ${MONO}`;
    ctx.shadowColor = ACCENT;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#edfffb';
    ctx.fillText(`${run.shards}/${SHARD_COUNT}`, 0, 0);
    ctx.shadowBlur = 0;
    ctx.font = `700 14px ${MONO}`;
    ctx.fillStyle = ACCENT;
    ctx.fillText(run.shards >= SHARD_COUNT ? 'THE GATE IS AWAKE' : 'SKY SHARD', 0, 74);
    ctx.restore();
  }

  function drawHint() {
    const w = 288;
    const x = VIEW.width - 34 - w;
    panel(x, VIEW.height - 96, w, 52, { fill: 'rgba(6, 13, 22, 0.72)', radius: 10 });
    text(ctx, 'LMB MINE  ·  RMB BUILD', VIEW.width - 48, VIEW.height - 78, { size: 11, color: '#c2d8e6', align: 'right', font: MONO, spacing: 1 });
    text(ctx, '1-3 SELECT · R RESTART · M SOUND', VIEW.width - 48, VIEW.height - 60, {
      size: 10,
      color: DIM,
      align: 'right',
      font: MONO,
      spacing: 1,
    });
  }

  function drawGateArrow(game) {
    if (!game.run.gateOpen) return;
    const at = game.project(game.gate.x + 0.5, game.gate.y);
    const gx = at.x;
    const gy = at.y;
    const pad = 90;
    if (gx > pad && gx < VIEW.width - pad && gy > pad && gy < VIEW.height - pad) return;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const angle = Math.atan2(gy - cy, gx - cx);
    const x = clamp(gx, pad, VIEW.width - pad);
    const y = clamp(gy, pad, VIEW.height - pad);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = ACCENT;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, 'GATE', x, y + 26, { size: 10, color: ACCENT, align: 'center', font: MONO, spacing: 2 });
  }

  /** A pointer to the nearest shard still buried, so exploring the quarry has a direction. */
  function drawShardCompass(game) {
    if (game.run.mode !== MODE.PLAY) return;
    const near = game.nearestShard();
    if (!near) return;
    const at = game.project(near.shard.x + 0.5, near.shard.y + 0.5);
    const gx = at.x;
    const gy = at.y;
    const pad = 92;
    if (gx > pad && gx < VIEW.width - pad && gy > pad && gy < VIEW.height - pad) return;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const angle = Math.atan2(gy - cy, gx - cx);
    const x = clamp(gx, pad, VIEW.width - pad);
    const y = clamp(gy, pad, VIEW.height - pad);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = ACCENT;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, `${Math.max(1, Math.round(near.distance))}`, x, y + 23, {
      size: 10,
      color: ACCENT,
      align: 'center',
      font: MONO,
      spacing: 1,
    });
  }

  function drawMessage(run) {
    if (run.messageTime <= 0 || !run.message) return;
    const a = Math.min(1, run.messageTime / 0.5);
    const y = VIEW.height - 150;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `700 15px ${SANS}`;
    const w = Math.min(760, ctx.measureText(run.message).width + 44);
    panel(VIEW.width / 2 - w / 2, y - 18, w, 36, { fill: 'rgba(6, 14, 22, 0.82)', radius: 9 });
    text(ctx, run.message, VIEW.width / 2, y + 1, { size: 15, color: '#dff6ff', align: 'center' });
    ctx.restore();
  }

  function titleCard(game) {
    const run = game.run;
    ctx.save();
    const veil = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    veil.addColorStop(0, 'rgba(3, 7, 14, 0.84)');
    veil.addColorStop(0.45, 'rgba(3, 9, 17, 0.6)');
    veil.addColorStop(1, 'rgba(3, 7, 14, 0.9)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const cx = VIEW.width / 2;
    const t = run.time;
    // A slow ring of shards behind the title.
    for (let i = 0; i < 9; i += 1) {
      const a = t * 0.28 + (i / 9) * 6.283;
      const rx = 330 + Math.sin(t * 0.5 + i) * 16;
      const ry = 120 + Math.cos(t * 0.42 + i) * 26;
      const x = cx + Math.cos(a) * rx;
      const y = 330 + Math.sin(a) * ry;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a * 1.6);
      ctx.globalAlpha = 0.16 + 0.1 * Math.sin(t + i);
      ctx.fillStyle = ACCENT;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }

    text(ctx, 'RIFTFALL', cx, 214, { size: 104, color: '#eafcff', align: 'center', weight: 800, spacing: 10 });
    text(ctx, 'QUARRY', cx, 316, { size: 104, color: ACCENT, align: 'center', weight: 800, spacing: 22 });

    ctx.fillStyle = 'rgba(111, 242, 216, 0.35)';
    ctx.fillRect(cx - 210, 378, 420, 1.5);

    text(ctx, 'A VOXEL SANDBOX WITH INVERTED GRAVITY', cx, 408, { size: 15, color: '#b9d3e2', align: 'center', font: MONO, spacing: 4 });
    text(ctx, 'Mine six sky shards from both halves of the quarry, then bring them home.', cx, 446, {
      size: 17,
      color: '#8fa7bd',
      align: 'center',
    });
    text(ctx, 'SHARD STORMS BREAK EVERY MINUTE — CATCH THE FALLING SHARDS, DODGE THE DEBRIS', cx, 472, {
      size: 10,
      color: '#c8a06a',
      align: 'center',
      font: MONO,
      spacing: 1,
    });

    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    text(ctx, 'PRESS ENTER OR CLICK TO DESCEND', cx, 512, { size: 21, color: WARM, align: 'center', alpha: pulse, weight: 800, spacing: 4 });

    panel(cx - 348, 536, 696, 128, { fill: 'rgba(4, 10, 18, 0.62)', stroke: 'rgba(111, 242, 216, 0.14)', radius: 16 });
    const lines = [
      ['A / D', 'walk'],
      ['W', 'jump'],
      ['SPACE', 'flip (1 charge)'],
      ['LMB', 'mine'],
      ['RMB', 'build'],
    ];
    const startX = cx - 256;
    lines.forEach((line, i) => {
      const x = startX + (i % 5) * 128;
      const y = 574;
      text(ctx, line[0], x, y, { size: 12, color: ACCENT, align: 'center', font: MONO, weight: 700, spacing: 1 });
      text(ctx, line[1], x, y + 20, { size: 13, color: '#7d94a8', align: 'center' });
    });
    if (run.best > 0) {
      text(ctx, `BEST RUN ${clock(run.best)}  ·  ${medalFor(run.best)}`, cx, 640, { size: 12, color: '#8fa7bd', align: 'center', font: MONO, spacing: 2 });
    }
    ctx.restore();
  }

  function endCard(game) {
    const run = game.run;
    const won = run.mode === MODE.WON;
    ctx.save();
    ctx.fillStyle = won ? 'rgba(3, 14, 16, 0.66)' : 'rgba(14, 4, 10, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const w = 620;
    const h = 326;
    const x = VIEW.width / 2 - w / 2;
    const y = 196;
    panel(x, y, w, h, { fill: 'rgba(6, 12, 20, 0.92)', stroke: won ? 'rgba(111,242,216,0.5)' : 'rgba(255,120,120,0.4)', radius: 18 });

    text(ctx, won ? 'THE QUARRY IS YOURS' : 'LOST TO THE RIFT', VIEW.width / 2, y + 64, {
      size: 36,
      color: won ? '#dffdf6' : '#ffd9dd',
      align: 'center',
      weight: 800,
      spacing: 3,
    });
    const reason = won
      ? 'Six shards brought home. The gate drinks the light.'
      : run.cause === 'storm'
        ? 'The shard storm battered you out of the sky.'
        : run.cause === 'drifter'
          ? 'The drifters wore your hearts down.'
          : 'You fell out of the quarry and into open sky.';
    text(ctx, reason, VIEW.width / 2, y + 108, { size: 16, color: '#93a9bb', align: 'center' });

    const stats = [
      ['TIME', clock(won ? run.wonTime : run.time)],
      ['SHARDS', `${run.shards}/${6}`],
      ['BLOCKS SET', String(run.placed)],
      ['STORM BONUS', `+${run.bonus}`],
    ];
    stats.forEach((s, i) => {
      const sx = x + 96 + i * 138;
      text(ctx, s[0], sx, y + 172, { size: 10, color: DIM, align: 'center', font: MONO, spacing: 2 });
      text(ctx, s[1], sx, y + 202, { size: 28, color: won ? ACCENT : '#e9f6ff', align: 'center', font: MONO });
    });
    if (won) {
      text(ctx, `${run.medal}${run.newBest ? '  ·  NEW BEST' : ''}`, VIEW.width / 2, y + 240, {
        size: 12,
        color: WARM,
        align: 'center',
        font: MONO,
        spacing: 3,
      });
    }
    const pulse = 0.55 + 0.45 * Math.sin(run.time * 3);
    text(ctx, 'PRESS R OR ENTER TO RUN AGAIN', VIEW.width / 2, y + 282, {
      size: 16,
      color: WARM,
      align: 'center',
      alpha: pulse,
      weight: 800,
      spacing: 2,
    });
    ctx.restore();
  }

  function pausedCard() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 9, 16, 0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 16, { size: 52, color: '#eafcff', align: 'center', weight: 800, spacing: 10 });
    text(ctx, 'ESC TO RESUME  ·  R TO RESTART', VIEW.width / 2, VIEW.height / 2 + 40, {
      size: 14,
      color: DIM,
      align: 'center',
      font: MONO,
      spacing: 2,
    });
    ctx.restore();
  }

  function drawHud(game) {
    const { run, player } = game;
    text(ctx, 'RIFTFALL QUARRY', 30, 15, { size: 10, color: 'rgba(233, 246, 255, 0.5)', font: MONO, spacing: 3 });
    drawHearts(run);
    drawShardCounter(run);
    drawTimer(run);
    drawStormMeter(game);
    drawStormWarning(game);
    drawHotbar(run);
    drawGravity(run, player.body);
    drawCharges(player.body);
    drawHint();
    drawGateArrow(game);
    drawShardCompass(game);
    drawMessage(run);
    drawShardFlash(run);
  }

  function draw(game, opts = {}) {
    const run = game.run;
    const shake = run.shake;
    const sx = shake > 0.05 ? (Math.random() - 0.5) * shake * 2 : 0;
    const sy = shake > 0.05 ? (Math.random() - 0.5) * shake * 2 : 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawSky(run.time);

    // The whole view turns over about the miner when gravity flips: sky, rock and drifters roll
    // together, while the HUD, the cards and the miner stay upright and readable.
    const pivot = game.playerScreen();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(run.flipAngle);
    ctx.translate(-pivot.x, -pivot.y);
    drawStars(game.cam.x, game.cam.y, run.time);
    drawFarRocks(game.cam.x, game.cam.y);

    ctx.save();
    ctx.translate(-Math.round(game.cam.x), -Math.round(game.cam.y));
    drawWorld(game);
    drawGate(game);
    drawDrifters(game);
    ctx.restore();

    // The storm's shade settles over sky and islands alike, but never over the miner or the storm's
    // own shards and debris, so every threat stays readable in the dark.
    drawStormTint(game);

    ctx.save();
    ctx.translate(-Math.round(game.cam.x), -Math.round(game.cam.y));
    if (run.mode !== MODE.TITLE) {
      drawStormShards(game);
      drawStormDebris(game);
      drawPlayer(game);
      drawHover(game, opts.hover);
      game.particles.draw(ctx, 0, 0);
    }
    ctx.restore();
    ctx.restore();

    // Rain is painted after the turn is undone, so it always falls down the screen.
    drawRain(game);

    // A soft vignette keeps the eye on the rift.
    const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();

    if (run.hurtFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 60, 80, ${run.hurtFlash * 0.22})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (run.flipFlash > 0.01) {
      // A bright, brief wash masks the instant the view starts to turn.
      ctx.fillStyle = `rgba(196, 255, 246, ${run.flipFlash * 0.3})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (run.stormFlash > 0.01) {
      // Cold lightning as the front breaks over the rift.
      ctx.fillStyle = `rgba(168, 212, 255, ${run.stormFlash * 0.16})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    if (run.mode === MODE.PLAY || run.mode === MODE.PAUSED) {
      // Scrims top and bottom so the HUD reads over any wall the camera happens to show.
      const topScrim = ctx.createLinearGradient(0, 0, 0, 108);
      topScrim.addColorStop(0, 'rgba(4, 9, 16, 0.62)');
      topScrim.addColorStop(1, 'rgba(4, 9, 16, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, VIEW.width, 108);
      const bottomScrim = ctx.createLinearGradient(0, VIEW.height - 158, 0, VIEW.height);
      bottomScrim.addColorStop(0, 'rgba(4, 9, 16, 0)');
      bottomScrim.addColorStop(1, 'rgba(4, 9, 16, 0.72)');
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, VIEW.height - 158, VIEW.width, 158);
    }

    if (run.mode === MODE.TITLE) titleCard(game);
    else if (run.mode === MODE.PAUSED) pausedCard();
    else if (run.mode === MODE.WON || run.mode === MODE.LOST) endCard(game);
    else drawHud(game);

    if (game.audio.muted) {
      text(ctx, 'SOUND OFF', VIEW.width - 34, 88, { size: 10, color: 'rgba(143,167,189,0.85)', align: 'right', font: MONO, spacing: 2 });
    }
  }

  return { draw, ctx };
}
