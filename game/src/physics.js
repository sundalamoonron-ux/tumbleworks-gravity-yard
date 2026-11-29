// Tumbleworks physics: a small verlet engine. Particles carry position and
// previous position (so velocity is implicit); sticks hold pairs of particles
// at a rest length and snap when strained; circles are particles with a
// radius that also collide with each other. Boxes are four particles joined
// by five sticks, planks are two particles and one stick, ropes are chains
// of particles. No library: this file is the whole engine.
import { WORLD, clamp } from './config.js';

// One point of matter. `r` is the collision radius (0 = a bare joint);
// `invMass` 0 makes it immovable. Velocity is never stored: it is the
// difference between this frame's position and the last one.
export class Particle {
  constructor(x, y, radius = 0, invMass = 1) {
    this.x = x;
    this.y = y;
    this.ox = x;
    this.oy = y;
    this.r = radius;
    this.invMass = invMass;
    this.pinned = false;
    this.group = -1; // which part this particle belongs to
    this.rigid = false; // true for a box's corners: same-group corners never collide
    this.rolling = false; // balls and wheels: ground friction barely slows them
    this.dead = false;
  }
  get vx() {
    return this.x - this.ox;
  }
  get vy() {
    return this.y - this.oy;
  }
}

// A distance joint between two particles. `len` is measured at creation;
// `strain()` reports how far the pair has stretched or squashed since.
export class Stick {
  constructor(a, b, kind = 'wood', breakStrain = WORLD.breakStrain) {
    this.a = a;
    this.b = b;
    this.len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.kind = kind; // 'wood' | 'rope' | 'metal' | 'joint'
    this.breakStrain = breakStrain;
    this.dead = false;
  }
  strain() {
    const d = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    return Math.abs(d - this.len) / this.len;
  }
}

// A static line segment the world collides with: ramps, platforms, shelves.
export class Segment {
  constructor(x1, y1, x2, y2) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
  }
}

export class Physics {
  constructor() {
    this.particles = [];
    this.sticks = [];
    this.segments = [];
    this.gravity = WORLD.gravity;
    this.wind = 0;
    this.running = true;
    this.broken = 0; // sticks snapped so far
    this.onBreak = null; // (x, y, kind) => void
    this.onImpact = null; // (x, y, speed) => void, for thuds
  }

  addParticle(p) {
    if (this.particles.length >= WORLD.maxParticles) return null;
    this.particles.push(p);
    return p;
  }

  addStick(s) {
    if (this.sticks.length >= WORLD.maxSticks) return null;
    this.sticks.push(s);
    return s;
  }

  addSegment(x1, y1, x2, y2) {
    const s = new Segment(x1, y1, x2, y2);
    this.segments.push(s);
    return s;
  }

  // Mark every particle and stick of one part dead, then compact the lists.
  removeGroup(groupId) {
    for (const p of this.particles) if (p.group === groupId) p.dead = true;
    for (const s of this.sticks) {
      if (s.a.group === groupId || s.b.group === groupId) s.dead = true;
    }
    this.sweep();
  }

  sweep() {
    this.particles = this.particles.filter((p) => !p.dead);
    this.sticks = this.sticks.filter((s) => !s.dead && !s.a.dead && !s.b.dead);
  }

  // Radial blast: shove particles away from the centre, snap sticks whose
  // middle falls inside the radius. The upward bias makes blasts lift
  // things instead of just shoving them sideways.
  explode(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.pinned || p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      p.ox -= (dx / d) * kick;
      p.oy -= (dy / d) * kick - kick * 0.45;
    }
    for (const s of this.sticks) {
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.8) {
        s.dead = true;
        this.broken++;
        if (this.onBreak) this.onBreak(mx, my, s.kind);
      }
    }
    this.sweep();
  }

  step(dt) {
    const sub = WORLD.substeps;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      this.integrate(h);
      for (let j = 0; j < WORLD.constraintPasses; j++) this.relaxSticks();
      this.collide();
    }
    // Snap sticks that were strained past their limit this frame.
    for (const s of this.sticks) {
      if (s.breakStrain > 0 && s.strain() > s.breakStrain) {
        s.dead = true;
        this.broken++;
        if (this.onBreak) {
          this.onBreak((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, s.kind);
        }
      }
    }
    if (this.sticks.some((s) => s.dead)) this.sweep();
  }

  // Verlet integration: the new position is the old one plus the last step's
  // displacement (damped by air drag) plus gravity and wind for this step.
  // Gravity and wind are scaled by h*h because verlet works in positions.
  integrate(h) {
    const g = this.gravity * h * h;
    const w = this.wind * h * h;
    for (const p of this.particles) {
      if (p.pinned || p.invMass === 0) continue;
      const nx = p.x + (p.x - p.ox) * WORLD.airDrag + w;
      const ny = p.y + (p.y - p.oy) * WORLD.airDrag + g;
      p.ox = p.x;
      p.oy = p.y;
      p.x = nx;
      p.y = ny;
    }
  }

  // Pull every stick back toward its rest length, split by inverse mass so
  // a heavy end moves less than a light one. Ropes only pull, never push:
  // a slack rope goes limp instead of holding its shape.
  relaxSticks() {
    for (const s of this.sticks) {
      const a = s.a;
      const b = s.b;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - s.len) / d;
      const w1 = a.invMass;
      const w2 = b.invMass;
      const sum = w1 + w2;
      if (sum === 0) continue;
      if (s.kind === 'rope' && d < s.len) continue;
      dx *= diff;
      dy *= diff;
      a.x += dx * (w1 / sum);
      a.y += dy * (w1 / sum);
      b.x -= dx * (w2 / sum);
      b.y -= dy * (w2 / sum);
    }
  }

  collide() {
    const ps = this.particles;
    // Bounds: floor, ceiling, walls. The impact speed is read BEFORE the
    // position is clamped, so the bounce and the thud use the true speed
    // the particle arrived with, not the shortened one after clamping.
    for (const p of ps) {
      const r = p.r;
      const grip = p.rolling ? 0.995 : WORLD.groundFriction;
      if (p.y + r > WORLD.groundY) {
        const impact = p.vy;
        p.y = WORLD.groundY - r;
        p.oy = p.y + impact * WORLD.boxBounce;
        p.ox = p.x - p.vx * grip;
        if (impact > 9 && this.onImpact) this.onImpact(p.x, WORLD.groundY, impact);
      }
      if (p.y - r < 0) {
        const impact = p.vy;
        p.y = r;
        p.oy = p.y + impact * WORLD.bounce;
      }
      if (p.x - r < WORLD.wallLeft) {
        p.x = WORLD.wallLeft + r;
        p.ox = p.x - p.vx * (p.rolling ? 0.995 : WORLD.wallFriction);
      }
      if (p.x + r > WORLD.wallRight) {
        p.x = WORLD.wallRight - r;
        p.ox = p.x - p.vx * (p.rolling ? 0.995 : WORLD.wallFriction);
      }
    }
    // Static segments (ramps and platforms): push the particle out along
    // the segment normal, kill the velocity into the segment, keep the slide.
    for (const seg of this.segments) {
      const sx = seg.x2 - seg.x1;
      const sy = seg.y2 - seg.y1;
      const len2 = sx * sx + sy * sy || 1;
      for (const p of ps) {
        let t = ((p.x - seg.x1) * sx + (p.y - seg.y1) * sy) / len2;
        t = clamp(t, 0, 1);
        const cx = seg.x1 + sx * t;
        const cy = seg.y1 + sy * t;
        let dx = p.x - cx;
        let dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        const min = p.r + 2;
        if (d < min && d > 0.0001) {
          dx /= d;
          dy /= d;
          const push = min - d;
          p.x += dx * push;
          p.y += dy * push;
          const vn = (p.x - p.ox) * dx + (p.y - p.oy) * dy;
          if (vn < 0) {
            p.ox += dx * vn * (1 + WORLD.boxBounce);
            p.oy += dy * vn * (1 + WORLD.boxBounce);
          }
        }
      }
    }
    // Circle vs circle (balls, wheels, joints with radius). Same rigid box:
    // its corners never collide with each other.
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.r <= 0) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.r <= 0) continue;
        if (a.group >= 0 && a.group === b.group && a.rigid && b.rigid) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (min - d) / 2;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        a.x -= nx * overlap * (w1 / sum) * 2;
        a.y -= ny * overlap * (w1 / sum) * 2;
        b.x += nx * overlap * (w2 / sum) * 2;
        b.y += ny * overlap * (w2 / sum) * 2;
      }
    }
  }
}
