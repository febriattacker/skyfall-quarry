// Every tuning number of Riftfall Quarry in one place: the drawing surface, the size of the world,
// the block kinds and their palette, the sky, the player's body and the drifters. Tiles are the
// unit of length and seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface in pixels; the canvas is scaled to the window by CSS. */
export const VIEW = { width: 1280, height: 720 };
/** One block on screen, in pixels. */
export const TILE = 28;

/** The world in blocks: a hanging island at the top, a quarry island at the bottom, sky between. */
export const WORLD = { width: 84, height: 58 };
/** The ceiling island is solid from CEILING.top down to its uneven underside. */
export const CEILING = { top: 8, face: 21 };
/** The quarry island is solid from its uneven top face down to FLOOR.bottom. */
export const FLOOR = { face: 42, bottom: 52 };
/** The gate sits on the quarry's flat middle; its mouth is this wide either side of the centre. */
export const GATE_HALF = 1;
/** How many shards a world hides: half in each island. */
export const SHARD_COUNT = 6;
/** The player's hearts. */
export const HEARTS = 3;
/** Win medals, in seconds: a quick descent is a Rift Ace, a steady one a Deep Diver, the rest a
 *  Quarry Hand. The best run keeps its medal, so a clean line is worth chasing again. */
export const PAR = { riftAce: 150, deepDiver: 240 };

export const BLOCK = { AIR: 0, CAP: 1, SLATE: 2, COPPER: 3, SHARD: 4, ANCHOR: 5, HOLLOW: 6 };

/** Each block kind: its name, the three tones its faces are drawn from, whether it is solid and
 *  what mining it leaves in the pack. */
export const BLOCKS = [
  { name: 'Sky', color: null, base: '#000000', light: '#000000', dark: '#000000', solid: false, mineable: false, drop: 0 },
  { name: 'Frost Cap', color: '#c3dbe8', base: '#bfdae9', light: '#eef9ff', dark: '#7e9db4', solid: true, mineable: true, drop: BLOCK.CAP },
  { name: 'Slate', color: '#445c74', base: '#445c74', light: '#7593ae', dark: '#243244', solid: true, mineable: true, drop: BLOCK.SLATE },
  { name: 'Copper Vein', color: '#c97a3d', base: '#6f4733', light: '#e0904e', dark: '#2e1c22', solid: true, mineable: true, drop: BLOCK.COPPER },
  { name: 'Sky Shard', color: '#5ff2d6', base: '#2e6f74', light: '#a6fff0', dark: '#123a44', solid: true, mineable: true, drop: 0 },
  { name: 'Anchor Stone', color: '#161b26', base: '#161b26', light: '#2b3549', dark: '#090c14', solid: true, mineable: false, drop: 0 },
  { name: 'Hollow', color: '#0b1420', base: '#0b1420', light: '#16233a', dark: '#05080e', solid: false, mineable: false, drop: 0 },
];

/** The three blocks the pack can set down, in hotbar order (keys 1 to 3). */
export const HOTBAR = [BLOCK.CAP, BLOCK.SLATE, BLOCK.COPPER];
/** How many of a kind the pack holds at the start, so the first bridge is always possible. */
export const START_PACK = { [BLOCK.CAP]: 18, [BLOCK.SLATE]: 24, [BLOCK.COPPER]: 6 };

/** The player: a small miner with its own gravity generator. */
export const PLAYER = {
  width: 0.88,
  height: 1.9,
  speed: 7.6,
  jump: 11.6,
  gravity: 31,
  maxFall: 34,
  reach: 5.8,
  buildReach: 6.4,
  flipCooldown: 0.06,
  /** A flip pressed this soon after leaving the ground is still allowed, so a mistaken flip can be
   *  taken back before the miner is really airborne. */
  flipGrace: 0.15,
  coyote: 0.1,
  /** Flip charges: the miner starts with this many, and the generator holds at most maxCharges. */
  charges: 3,
  maxCharges: 4,
  /** Charges regained per second: a slow trickle anywhere, fast while standing still on solid rock. */
  chargeRegen: 0.3,
  chargeStill: 1.1,
  invuln: 1.15,
  knockback: 7,
};

/** How many drifters patrol the rift, and how big they are. */
export const DRIFTERS = 4;
export const DRIFTER = { size: 1, speed: 2.1, damage: 1 };
/** Each shard the miner carries makes the drifters faster and more likely to hunt instead of
 *  patrol; five shards has them leaning on the miner almost fully. */
export const HUNT = { speedPerShard: 0.14, pullPerShard: 0.22, gateRush: 1.2 };

/** The storm: the rift's weather. The first front breaks about 45 s into a run, then every 60 to 75
 *  seconds of calm, and rakes the quarry for 15 to 20 seconds. Sky shards hail from the hanging
 *  island for bonus points; debris falls with them and costs a heart on contact. */
export const STORM = {
  /** Seconds of calm before the first storm, and the calm between storms. */
  firstAt: 45,
  gapMin: 60,
  gapMax: 75,
  /** How long the HUD warns before the front breaks. */
  warn: 5,
  /** How long a storm lasts. */
  durationMin: 15,
  durationMax: 20,
  /** Seconds between storm shards and between debris, before their jitter. */
  shardEvery: 0.55,
  debrisEvery: 1.6,
  /** What one storm shard is worth. Bonus only: the six buried shards still win the run. */
  shardBonus: 150,
  /** How fast a shard and a rock fall, in tiles per second. */
  shardSpeed: [5.5, 8],
  debrisSpeed: [9, 13],
  /** Seconds a storm shard lies on the rock before it fades. */
  shardLife: 9,
};

/** The sky is a glowing rift: dark at the far edges, cold teal where the two islands meet. */
export const SKY = {
  top: '#0b1226',
  upper: '#1a3350',
  rift: '#347c88',
  lower: '#15384e',
  bottom: '#070c15',
};

export const BEST_KEY = 'skyfall-quarry-best';

/** How long the whole view takes to turn over when gravity flips, in seconds. */
export const FLIP = { turnTime: 0.42 };
