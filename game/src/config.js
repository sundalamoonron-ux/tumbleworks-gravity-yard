// Tumbleworks — Gravity Yard: every tunable number lives here, so the
// physics, the scenes and the renderer all read the same world.
export const WORLD = {
  width: 1280,
  height: 800,
  // The canvas is laid out for a 1280x800 window; the stage scales it.
  groundY: 724,
  wallLeft: 8,
  wallRight: 1272,
  gravity: 900, // px / s^2, also the slider's default
  airDrag: 0.999,
  groundFriction: 0.82,
  wallFriction: 0.6,
  bounce: 0.32, // restitution for balls and wheels
  boxBounce: 0.08,
  substeps: 3, // physics substeps per 60 Hz frame
  constraintPasses: 3, // stick relaxation passes per substep
  breakStrain: 0.18, // a stick snaps past 18% stretch or squash
  maxParticles: 900,
  maxSticks: 1600,
};

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyBottom: '#ffe9b8',
  hillFar: '#8fb573',
  hillNear: '#6da055',
  ground: '#8a6a45',
  groundTop: '#5da24a',
  wood: '#b07a3e',
  woodDark: '#8a5a28',
  woodLight: '#d29a5b',
  metal: '#7d8aa0',
  metalDark: '#55627a',
  rubber: '#e14b4b',
  rubberDark: '#a52f2f',
  rope: '#d8c08a',
  gold: '#ffc93c',
  goldDark: '#d99a12',
  bomb: '#2b2f38',
  pin: '#e8e8e8',
  ghost: 'rgba(255,255,255,0.45)',
};

// mulberry32: a tiny seeded RNG so every demo scene builds the same way
// every time, which keeps the screenshots reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
