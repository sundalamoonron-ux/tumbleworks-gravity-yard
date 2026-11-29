// Tumbleworks parts: every thing a player can build is made here from the
// physics engine's particles and sticks, and registered in one list the
// renderer draws and the eraser deletes. A part is { id, kind, group,
// particles, sticks, ... } where `group` is the shared group id of its
// particles. Factories return null when the world is full, so a build that
// cannot fit never leaves half a part behind.
import { Particle, Stick } from './physics.js';
import { WORLD, mulberry32 } from './config.js';

let nextGroup = 1;
let nextId = 1;

export function resetPartIds() {
  nextGroup = 1;
  nextId = 1;
}

function newGroup() {
  return nextGroup++;
}

// Give the part its group id, file it in the world's part list, hand it back.
function register(world, kind, particles, sticks, extra = {}) {
  const group = newGroup();
  for (const p of particles) p.group = group;
  const part = { id: nextId++, kind, group, particles, sticks, ...extra };
  world.parts.push(part);
  return part;
}

// True when the engine still has room for `n` more particles; composite
// builders check this first so a failed build adds nothing at all.
function hasRoom(world, n) {
  return world.physics.particles.length + n <= WORLD.maxParticles;
}

// --- simple parts -----------------------------------------------------------

const BALL_COLORS = ['#e14b4b', '#3f8cff', '#ffbf3d', '#5fd35f', '#b678e8', '#ff8a3d'];
const BOX_COLORS = ['#b07a3e', '#7d8aa0', '#c98a4b', '#6da055'];

function pickColor(colors, color) {
  return color ?? colors[Math.floor(Math.random() * colors.length)];
}

export function spawnBall(world, x, y, r = 18, color = null, invMass = 1) {
  const p = world.physics.addParticle(new Particle(x, y, r, invMass));
  if (!p) return null;
  p.rolling = true;
  return register(world, 'ball', [p], [], { radius: r, color: pickColor(BALL_COLORS, color), spin: 0 });
}

export function spawnBox(world, x, y, w = 56, h = 56, color = null) {
  if (!hasRoom(world, 4)) return null;
  const hw = w / 2;
  const hh = h / 2;
  const corners = [
    new Particle(x - hw, y - hh, 6, 1),
    new Particle(x + hw, y - hh, 6, 1),
    new Particle(x + hw, y + hh, 6, 1),
    new Particle(x - hw, y + hh, 6, 1),
  ];
  for (const c of corners) {
    c.rigid = true;
    world.physics.addParticle(c);
  }
  const sticks = [
    new Stick(corners[0], corners[1], 'wood'),
    new Stick(corners[1], corners[2], 'wood'),
    new Stick(corners[2], corners[3], 'wood'),
    new Stick(corners[3], corners[0], 'wood'),
    new Stick(corners[0], corners[2], 'wood', 0.35), // diagonal brace
  ];
  for (const s of sticks) world.physics.addStick(s);
  return register(world, 'box', corners, sticks, { w, h, color: pickColor(BOX_COLORS, color) });
}

export function spawnPlank(world, x1, y1, x2, y2, thick = 10) {
  if (!hasRoom(world, 2)) return null;
  const a = world.physics.addParticle(new Particle(x1, y1, 4, 1));
  const b = world.physics.addParticle(new Particle(x2, y2, 4, 1));
  const s = world.physics.addStick(new Stick(a, b, 'wood'));
  return register(world, 'plank', [a, b], [s], { thick });
}

export function spawnWheel(world, x, y, r = 24) {
  const p = world.physics.addParticle(new Particle(x, y, r, 1));
  if (!p) return null;
  p.rolling = true;
  return register(world, 'wheel', [p], [], { radius: r, angle: 0 });
}

export function spawnRope(world, x1, y1, x2, y2, pinStart = false) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(2, Math.min(24, Math.round(len / 16)));
  if (!hasRoom(world, n + 1)) return null;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = world.physics.addParticle(
      new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, 1),
    );
    pts.push(p);
  }
  if (pinStart) pts[0].pinned = true;
  const sticks = [];
  for (let i = 0; i < n; i++) {
    const s = world.physics.addStick(new Stick(pts[i], pts[i + 1], 'rope', 0));
    sticks.push(s);
  }
  return register(world, 'rope', pts, sticks, {});
}

export function spawnBomb(world, x, y) {
  const p = world.physics.addParticle(new Particle(x, y, 16, 1));
  if (!p) return null;
  return register(world, 'bomb', [p], [], { radius: 16, fuse: -1 });
}

// A gold star target for the Topple challenge: knocked when it has moved
// far from where it was built, or fallen to the ground.
export function spawnStar(world, x, y) {
  const p = world.physics.addParticle(new Particle(x, y, 20, 1));
  if (!p) return null;
  return register(world, 'star', [p], [], {
    radius: 20,
    homeX: x,
    homeY: y,
    knocked: false,
  });
}

// --- composite parts --------------------------------------------------------

export function spawnCar(world, x, y, scale = 1) {
  // Two wheels joined to a wooden chassis by suspension sticks.
  if (!hasRoom(world, 6)) return null;
  const wheelR = 22 * scale;
  const axle = 62 * scale;
  const chassisW = 96 * scale;
  const chassisH = 30 * scale;
  // Build the particles first, add each one exactly once: adding a wheel
  // twice would integrate it twice a step and make it outrun the chassis.
  const w1 = new Particle(x - axle / 2, y, wheelR, 1);
  const w2 = new Particle(x + axle / 2, y, wheelR, 1);
  w1.rolling = true;
  w2.rolling = true;
  const c = [
    new Particle(x - chassisW / 2, y - wheelR - 8, 5, 1),
    new Particle(x + chassisW / 2, y - wheelR - 8, 5, 1),
    new Particle(x + chassisW / 2, y - wheelR - 8 - chassisH, 5, 1),
    new Particle(x - chassisW / 2, y - wheelR - 8 - chassisH, 5, 1),
  ];
  for (const p of [w1, w2, ...c]) world.physics.addParticle(p);
  const sticks = [
    new Stick(c[0], c[1], 'wood'),
    new Stick(c[1], c[2], 'wood'),
    new Stick(c[2], c[3], 'wood'),
    new Stick(c[3], c[0], 'wood'),
    new Stick(c[0], c[2], 'wood', 0.4),
    // Suspension: unbreakable, so a hard landing bends the car, never snaps it.
    new Stick(w1, c[0], 'metal', 0),
    new Stick(w1, c[3], 'metal', 0),
    new Stick(w2, c[1], 'metal', 0),
    new Stick(w2, c[2], 'metal', 0),
  ];
  for (const s of sticks) world.physics.addStick(s);
  return register(world, 'car', [w1, w2, ...c], sticks, {
    wheels: [w1, w2],
    wheelR,
    angle1: 0,
    angle2: 0,
    drive: 0,
  });
}

// A tower of alternating boxes and planks, built with a seeded RNG so the
// same demo looks the same every run.
export function buildTower(world, baseX, seed = 7) {
  const rnd = mulberry32(seed);
  const ground = WORLD.groundY;
  let y = ground;
  const parts = [];
  const floors = 6;
  for (let f = 0; f < floors; f++) {
    const w = 150 - f * 12;
    const x = baseX + (rnd() - 0.5) * 14;
    // Two upright boxes, one plank across, repeat.
    const b1 = spawnBox(world, x - w / 2 + 24, y - 28, 48, 56);
    const b2 = spawnBox(world, x + w / 2 - 24, y - 28, 48, 56);
    const plank = spawnPlank(world, x - w / 2, y - 60, x + w / 2, y - 60, 12);
    if (b1) parts.push(b1);
    if (b2) parts.push(b2);
    if (plank) parts.push(plank);
    y -= 62;
  }
  const star = spawnStar(world, baseX, y - 24);
  if (star) parts.push(star);
  return parts;
}

export function buildDominoes(world, x0, count = 14, seed = 3) {
  const rnd = mulberry32(seed);
  const parts = [];
  let x = x0;
  for (let i = 0; i < count; i++) {
    const h = 54 + rnd() * 18;
    const box = spawnBox(world, x, WORLD.groundY - h / 2, 16, h, '#c94f4f');
    if (box) parts.push(box);
    // Tight spacing: a falling domino must LAND ON the next one and
    // keep pushing it, not just tap it. This engine's particle
    // collisions pass little energy in a brief tap, so a loose line
    // stalls after two or three — a tight line chains all the way.
    x += 20 + rnd() * 3;
  }
  // Tip the first domino so the run starts on its own: a ball rolling
  // along the ground pushes a tall box at its base, which tips it
  // backward onto the ball instead of forward into the run. The top
  // corners get a rightward shove, the base stays put, and the box
  // falls forward into the next domino. (There is deliberately no gap
  // in the line: a ground-level ball cannot restart the chain after
  // one, so a gap would stall the run halfway.)
  const first = parts[0];
  if (first) {
    first.particles[0].ox -= 6;
    first.particles[1].ox -= 6;
  }
  // No trigger ball: a ball rolling in along the ground wedges under
  // the first domino as it tips and stalls the run. The tipped first
  // domino IS the trigger.
  return parts;
}

export function buildBridge(world, x0, x1, seed = 5) {
  const rnd = mulberry32(seed);
  const parts = [];
  const y = WORLD.groundY - 190;
  // Two towers hold the bridge up; planks span between them.
  const t1 = spawnBox(world, x0, WORLD.groundY - 90, 60, 180, '#7d8aa0');
  const t2 = spawnBox(world, x1, WORLD.groundY - 90, 60, 180, '#7d8aa0');
  if (t1) parts.push(t1);
  if (t2) parts.push(t2);
  const span = x1 - x0;
  const n = 7;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (span * i) / n;
    const plank = spawnPlank(world, x, y + (rnd() - 0.5) * 4, x + span / n, y + (rnd() - 0.5) * 4, 10);
    if (plank) {
      parts.push(plank);
      if (prev) {
        // Link planks end to end so the bridge hangs as one chain.
        const link = new Stick(prev.particles[1], plank.particles[0], 'rope', 0);
        world.physics.addStick(link);
        plank.sticks.push(link);
      }
      prev = plank;
    }
  }
  // A bomb under the middle, fuse already lit by the demo.
  const bomb = spawnBomb(world, (x0 + x1) / 2, y + 46);
  if (bomb) {
    bomb.fuse = 1.6;
    parts.push(bomb);
  }
  // A car waits on the left tower, about to cross.
  const car = spawnCar(world, x0 - 10, y - 46, 0.85);
  if (car) parts.push(car);
  return parts;
}
