// Tumbleworks scenes: the demo buttons and the scripted `?shot=` scenes the
// screenshots are taken from. Every scene is built from the same part
// factories a player uses, so a screenshot shows real play, not a diorama.
import { WORLD, mulberry32 } from './config.js';
import { Particle, Stick } from './physics.js';
import {
  buildBridge,
  buildDominoes,
  buildTower,
  spawnBall,
  spawnBomb,
  spawnBox,
  spawnCar,
  spawnPlank,
  spawnRope,
  spawnStar,
  spawnWheel,
} from './parts.js';

// The yard's permanent furniture: a launch ramp on the right, a shelf on
// the left, a low platform in the middle. Static segments, so parts rest on
// them and roll down them.
export function buildYard(world) {
  const p = world.physics;
  p.addSegment(980, WORLD.groundY, 1180, WORLD.groundY - 170); // launch ramp
  p.addSegment(60, 470, 260, 470); // high shelf, left
  p.addSegment(560, 560, 760, 560); // mid platform
  p.addSegment(1180, WORLD.groundY - 170, 1272, WORLD.groundY - 170); // ramp top
}

// --- demo buttons -----------------------------------------------------------

export function demoTower(world) {
  world.clearParts();
  buildTower(world, 620, 7);
  // A wrecking ball on a rope, already swinging in.
  const ball = spawnBall(world, 470, 330, 30, '#2b2f38');
  const rope = spawnRope(world, 300, 120, 470, 330, true);
  if (ball && rope) {
    // Tie the rope's free end to the ball.
    const link = new Stick(rope.particles[rope.particles.length - 1], ball.particles[0], 'rope', 0);
    world.physics.addStick(link);
    rope.sticks.push(link);
  }
  return 'Tower built — the wrecking ball is swinging in!';
}

export function demoCar(world) {
  world.clearParts();
  const car = spawnCar(world, 880, WORLD.groundY - 46, 1);
  if (car) {
    // A run-up push on the WHOLE car, wheels and chassis alike, so no
    // suspension stick is strained by the launch.
    for (const p of car.particles) p.ox -= 6;
  }
  // A second car waits on the ramp top.
  spawnCar(world, 1150, WORLD.groundY - 216, 0.8);
  // A stack of crates to smash through at the bottom.
  for (let i = 0; i < 3; i++) {
    spawnBox(world, 420 + i * 58, WORLD.groundY - 28 - i * 4, 56, 56);
  }
  spawnBox(world, 449, WORLD.groundY - 84, 56, 56);
  return 'Cars away — watch them fly off the ramp!';
}

export function demoDominoes(world) {
  world.clearParts();
  buildDominoes(world, 330, 14, 3);
  return 'Domino run set — the first one is already falling!';
}

export function demoBridge(world) {
  world.clearParts();
  buildBridge(world, 420, 860, 5);
  return 'Bridge built — the bomb under it is lit!';
}

export function demoStars(world) {
  world.clearParts();
  // Five gold stars on perches of different heights: the challenge.
  const spots = [
    [300, 440],
    [560, 530],
    [760, 530],
    [980, 420],
    [1150, 300],
  ];
  for (const [x, y] of spots) {
    spawnPlank(world, x - 46, y + 26, x + 46, y + 26, 10);
    const star = spawnStar(world, x, y);
    if (star) {
      // A star is a single ball: it can only rest on a particle, not on
      // the middle of a plank (a plank collides only at its joints), so
      // without help it falls straight through its perch and the
      // challenge completes itself. One invisible, immovable pin under
      // each star holds it up until a real hit knocks it off. (Two pins
      // were tried first: the pair overcorrects in the verlet solver
      // and ejects the star. One pin is stable.)
      const pin = world.physics.addParticle(new Particle(x, y + 24, 6, 0));
      if (pin) {
        pin.pinned = true;
        pin.group = star.group;
        star.particles.push(pin);
      }
      world.challengeStars.push(star);
    }
  }
  // A crate pyramid to climb, and balls to throw.
  spawnBox(world, 150, WORLD.groundY - 28, 56, 56);
  spawnBox(world, 150, WORLD.groundY - 84, 56, 56);
  spawnBox(world, 206, WORLD.groundY - 28, 56, 56);
  spawnBall(world, 120, 300, 20, '#e14b4b');
  spawnBall(world, 180, 220, 16, '#3f8cff');
  world.challengeActive = true;
  return 'Challenge: knock all 5 gold stars down!';
}

// --- scripted screenshot scenes -------------------------------------------
// `?shot=<name>` builds one scene and lets it run; the delay is how many
// seconds the physics needs before the picture is at its best. Each shot
// reuses a demo builder, so a screenshot always shows real play.
const SHOTS = {
  // The wrecking ball swings in and meets the tower.
  tower: { run: (w) => demoTower(w), delay: 2.2 },
  // Both cars launch off the ramp and into the crates.
  car: { run: (w) => demoCar(w), delay: 2.0 },
  // The trigger ball is rolling in; the dominoes are halfway down.
  domino: { run: (w) => demoDominoes(w), delay: 2.6 },
  // The bridge bomb's fuse is 1.6s; this catches the collapse just
  // after the blast.
  bridge: { run: (w) => demoBridge(w), delay: 2.3 },
};

// Build the named screenshot scene and return its delay in seconds. An
// unknown name falls back to the tower so `?shot=` typos still show a
// scene instead of an empty yard.
export function buildShot(world, name) {
  const shot = SHOTS[name] || SHOTS.tower;
  shot.run(world);
  return shot.delay;
}
