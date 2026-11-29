// Tumbleworks scenes: the demo buttons and the scripted `?shot=` scenes the
// screenshots are taken from. Every scene is built from the same part
// factories a player uses, so a screenshot shows real play, not a diorama.
import { WORLD, mulberry32 } from './config.js';
import { Stick } from './physics.js';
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
  return 'Domino run set — the blue ball is already rolling!';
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
    if (star) world.challengeStars.push(star);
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

// --- scripted screenshot scenes (?shot=...) ---------------------------------

const SHOTS = {
  // Cover: a tall tower mid-collapse, wrecking ball buried in it, stars
  // flying, toolbar and score bar framing the scene.
  tower(world) {
    buildTower(world, 640, 11);
    const ball = spawnBall(world, 420, 260, 34, '#2b2f38', 0.4); // heavy wrecking ball
    if (ball) {
      ball.particles[0].ox -= 20; // hurl it at the tower
      ball.particles[0].oy -= 3;
    }
    spawnBall(world, 900, 180, 20, '#ffbf3d');
    spawnBall(world, 980, 120, 16, '#5fd35f');
    spawnWheel(world, 760, 200, 26);
    spawnBox(world, 180, WORLD.groundY - 100, 56, 56);
    spawnBox(world, 180, WORLD.groundY - 44, 56, 56);
    return 2.6; // seconds of physics before the screenshot
  },
  // A car caught mid-flight off the launch ramp, crates exploding below.
  car(world) {
    // Launched from the ramp's lip already airborne, flying right.
    const car = spawnCar(world, 820, 430, 1);
    if (car) {
      for (const p of car.particles) {
        p.ox -= 6; // rolling right, fast
        p.oy -= 4; // and still rising
      }
    }
    // A gold star waits on the ramp top, where the next jump lands.
    spawnStar(world, 1215, WORLD.groundY - 200);
    spawnBox(world, 420, WORLD.groundY - 28, 56, 56);
    spawnBox(world, 478, WORLD.groundY - 28, 56, 56);
    spawnBox(world, 449, WORLD.groundY - 84, 56, 56);
    spawnBall(world, 700, 240, 18, '#e14b4b');
    spawnBall(world, 760, 160, 16, '#3f8cff');
    spawnWheel(world, 300, 300, 24);
    return 0.7;
  },
  // A domino run halfway toppled, the trigger ball mid-roll.
  domino(world) {
    buildDominoes(world, 330, 14, 3);
    // Tip the first few dominoes over by hand so the fall reads.
    const boxes = world.parts.filter((p) => p.kind === 'box');
    boxes.slice(0, 5).forEach((box, i) => {
      for (const pt of box.particles) {
        pt.ox -= 2.5 + i * 0.4;
      }
    });
    spawnStar(world, 1180, WORLD.groundY - 200);
    return 1.6;
  },
  // A plank bridge with its bomb going off: planks flying, car falling.
  bridge(world) {
    buildBridge(world, 420, 860, 5);
    const bomb = world.parts.find((p) => p.kind === 'bomb');
    if (bomb) bomb.fuse = 0.25; // blows almost at once
    return 1.4;
  },
};

export function buildShot(world, name) {
  const fn = SHOTS[name];
  if (!fn) return 0;
  return fn(world);
}
