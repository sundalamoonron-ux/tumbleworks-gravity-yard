// Tumbleworks — the one place every number lives. The engine, the part
// factories and the renderer all read from here, so tuning the feel of
// the yard means changing one constant, not hunting through four files.
// The yard is a fixed 1280x800 world; the renderer letterboxes it into
// whatever stage the page gives it.
export const WORLD = {
  width: 1280,
  height: 800,
  groundY: 700,
  wallLeft: 0,
  wallRight: 1280,
  // Verlet gravity, in px per second squared. 1500 drops a ball 300px in
  // about two thirds of a second — weighty, but still playful.
  gravity: 1500,
  // Per-substep velocity kept while a particle flies. 0.995 is barely
  // there; the air only ever so slightly slows things down.
  airDrag: 0.995,
  // How many verlet substeps each frame is split into, and how many
  // times the sticks are relaxed inside each substep.
  substeps: 3,
  constraintPasses: 3,
  // A wooden stick snaps when it has stretched or squashed by a quarter
  // of its rest length. Ropes and metal pass 0 and never snap.
  breakStrain: 0.25,
  // Ground and wall friction: the fraction of sideways speed a sliding
  // particle keeps per substep. Balls and wheels ignore this (they roll).
  groundFriction: 0.82,
  wallFriction: 0.9,
  // Bounce kept after a hit: the ground is soft, the ceiling a little
  // springier.
  boxBounce: 0.25,
  bounce: 0.35,
  // Hard caps so a wild build can never freeze the page.
  maxParticles: 700,
  maxSticks: 700,
  // The toolbar sliders start here: gravity at WORLD.gravity, wind at 0.
  // Dragging them writes straight into the live Physics instance.
};

// The yard's look: a bright day sky, green hills, brown dirt, warm wood.
export const PALETTE = {
  skyTop: '#6fbdf0',
  skyMid: '#a5d8f5',
  skyBottom: '#e9f7ff',
  hillFar: '#a3cf95',
  hillNear: '#7fb069',
  ground: '#8a6b48',
  groundTop: '#7fb069',
  woodDark: '#7a5a30',
  wood: '#b07a3e',
  woodLight: '#d9a05f',
  rope: '#e8dcc0',
  pin: '#ff5d5d',
  bomb: '#2b2f38',
  gold: '#ffc93c',
  goldDark: '#c9920e',
  ghost: '#ffffff',
};

// Keep `v` inside [lo, hi].
export function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

// mulberry32: a tiny seeded RNG. Same seed, same scene — that is what
// makes the demo towers and domino runs look identical every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
