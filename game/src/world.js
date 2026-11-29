// The quarry as a block grid: seeded generation of the hanging island, the quarry island and the
// stepping stones in the rift between them, plus reading, digging and setting cells. Nothing here
// knows about the player; it only answers "what is at x,y" and remembers what was mined.
import { BLOCK, BLOCKS, CEILING, FLOOR, SHARD_COUNT, WORLD } from './config.js';
import { clamp, createRandom } from './random.js';

export function createWorld(seed) {
  const random = createRandom(seed);
  const width = WORLD.width;
  const height = WORLD.height;
  const cells = new Uint8Array(width * height);
  // How each block was set: 0 upright, -1 welded to the sky because the miner hung upside down
  // when it went down. It is the mark of a ceiling build and survives until the cell is mined.
  const orient = new Int8Array(width * height);
  const mid = Math.floor(width / 2);
  let shardList = [];
  const phase = [random() * 6.283, random() * 6.283, random() * 6.283, random() * 6.283];

  const index = (x, y) => y * width + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : BLOCK.AIR);
  const set = (x, y, id, dir = 0) => {
    if (!inside(x, y)) return;
    cells[index(x, y)] = id;
    orient[index(x, y)] = id === BLOCK.AIR ? 0 : dir < 0 ? -1 : 0;
  };
  const orientation = (x, y) => (inside(x, y) ? orient[index(x, y)] : 0);
  const solid = (x, y) => (inside(x, y) ? BLOCKS[cells[index(x, y)]].solid : false);
  const empty = (x, y) => inside(x, y) && cells[index(x, y)] === BLOCK.AIR;

  /** The underside of the hanging island at column x (its lowest solid row, flat at the middle). */
  function ceilingFace(x) {
    if (Math.abs(x - mid) <= 4) return CEILING.face;
    const n = Math.sin(x * 0.13 + phase[0]) * 2.5 + Math.sin(x * 0.37 + phase[1]) * 1.3;
    return clamp(Math.round(CEILING.face - n), CEILING.face - 4, CEILING.face + 4);
  }

  /** The top face of the quarry island at column x (flat at the middle, where the gate stands). */
  function floorFace(x) {
    if (Math.abs(x - mid) <= 4) return FLOOR.face;
    const n = Math.sin(x * 0.11 + phase[2]) * 2.2 + Math.sin(x * 0.41 + phase[3]) * 0.9;
    return clamp(Math.round(FLOOR.face + n), FLOOR.face - 4, FLOOR.face + 4);
  }

  function generate() {
    cells.fill(BLOCK.AIR);
    orient.fill(0);

    for (let x = 0; x < width; x += 1) {
      const cFace = ceilingFace(x);
      const fFace = floorFace(x);
      for (let y = CEILING.top; y <= cFace; y += 1) set(x, y, BLOCK.SLATE);
      set(x, CEILING.top, BLOCK.ANCHOR);
      set(x, cFace, BLOCK.CAP);

      for (let y = fFace; y <= FLOOR.bottom; y += 1) set(x, y, BLOCK.SLATE);
      set(x, FLOOR.bottom, BLOCK.ANCHOR);
      set(x, fFace, BLOCK.CAP);
    }

    // Hollows inside both islands: the pockets where the good ore hides.
    for (let cave = 0; cave < 11; cave += 1) {
      const upper = cave % 2 === 0;
      const cx = 5 + Math.floor(random() * (width - 10));
      const cFace = ceilingFace(cx);
      const fFace = floorFace(cx);
      const cy = upper
        ? CEILING.top + 4 + Math.floor(random() * Math.max(1, cFace - CEILING.top - 6))
        : fFace + 5 + Math.floor(random() * Math.max(1, FLOOR.bottom - fFace - 8));
      const rx = 2 + Math.floor(random() * 3);
      const ry = 1;
      for (let dy = -ry; dy <= ry; dy += 1) {
        for (let dx = -rx; dx <= rx; dx += 1) {
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue;
          const x = cx + dx;
          const y = cy + dy;
          // A hollow stays sealed inside the rock: never breach a face, or the sky shows through.
          const sealed = upper ? y > CEILING.top + 2 && y < cFace - 2 : y > fFace + 2 && y < FLOOR.bottom - 1;
          if (!sealed || x < 4 || x > width - 5) continue;
          set(x, y, BLOCK.HOLLOW);
        }
      }
    }

    // Stepping stones adrift in the rift: each is landable from below and from above.
    for (let stone = 0; stone < 7; stone += 1) {
      const cx = 5 + Math.floor(random() * (width - 16));
      const cy = 24 + Math.floor(random() * 16);
      const len = 3 + Math.floor(random() * 4);
      for (let dx = 0; dx < len; dx += 1) {
        set(cx + dx, cy, BLOCK.SLATE);
        set(cx + dx, cy + 1, BLOCK.SLATE);
        set(cx + dx, cy - 1, BLOCK.CAP);
      }
    }

    // Copper runs in short veins through both islands.
    for (let vein = 0; vein < 24; vein += 1) {
      const upper = random() < 0.45;
      const x = 3 + Math.floor(random() * (width - 6));
      const cFace = ceilingFace(x);
      const fFace = floorFace(x);
      for (let n = 0; n < 3 + Math.floor(random() * 4); n += 1) {
        const px = x + Math.floor(random() * 3) - 1;
        const py = upper
          ? CEILING.top + 3 + Math.floor(random() * Math.max(1, cFace - CEILING.top - 4))
          : fFace + 3 + Math.floor(random() * Math.max(1, FLOOR.bottom - fFace - 5));
        if (get(px, py) === BLOCK.SLATE) set(px, py, BLOCK.COPPER);
      }
    }

    // The shards: half buried deep in the quarry, half in the hanging island's belly.
    const shards = [];
    for (let i = 0; i < SHARD_COUNT; i += 1) {
      const upper = i >= SHARD_COUNT / 2;
      let buried = false;
      for (let attempt = 0; attempt < 120 && !buried; attempt += 1) {
        const x = 5 + Math.floor(random() * (width - 10));
        const cFace = ceilingFace(x);
        const fFace = floorFace(x);
        const y = upper
          ? CEILING.top + 4 + Math.floor(random() * Math.max(1, cFace - CEILING.top - 5))
          : fFace + 5 + Math.floor(random() * Math.max(1, FLOOR.bottom - fFace - 7));
        if (get(x, y) !== BLOCK.SLATE) continue;
        set(x, y, BLOCK.SHARD);
        shards.push({ x, y, found: false });
        buried = true;
      }
    }
    // If a seed left a slot empty (all attempts hit caves), sweep for any slate far from the gate.
    for (let i = shards.length; i < SHARD_COUNT; i += 1) {
      for (let y = CEILING.top + 3; y < FLOOR.bottom; y += 1) {
        for (let x = 3; x < width - 3; x += 3) {
          if (get(x, y) === BLOCK.SLATE && Math.abs(x - mid) > 6) {
            set(x, y, BLOCK.SHARD);
            shards.push({ x, y, found: false });
            y = FLOOR.bottom;
            break;
          }
        }
      }
    }

    return { shards };
  }

  /** Mine the cell. Returns { id, drop } for what was taken, or null when nothing can be mined. */
  function dig(x, y) {
    if (!inside(x, y)) return null;
    const id = get(x, y);
    const def = BLOCKS[id];
    if (!def.solid || !def.mineable) return null;
    set(x, y, BLOCK.AIR);
    return { id, drop: def.drop };
  }

  /** Put a block into an empty cell. Returns false when the cell is taken or outside the world. */
  function place(x, y, id, dir = 0) {
    if (!inside(x, y)) return false;
    const was = get(x, y);
    if (was !== BLOCK.AIR && was !== BLOCK.HOLLOW) return false;
    if (!BLOCKS[id] || !BLOCKS[id].solid) return false;
    set(x, y, id, dir);
    return true;
  }

  const center = { x: mid, y: FLOOR.face };

  shardList = generate().shards;

  return {
    cells,
    width,
    height,
    mid,
    center,
    shards: shardList,
    get,
    set,
    solid,
    empty,
    orientation,
    dig,
    place,
    ceilingFace,
    floorFace,
    generate,
    index,
    inside,
    /** Re-grow the quarry for a new seed (the shard list is rebuilt too). */
    reset() {
      shardList = generate().shards;
      this.shards = shardList;
    },
  };
}
