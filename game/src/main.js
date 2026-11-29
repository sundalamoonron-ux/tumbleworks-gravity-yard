// Tumbleworks — Gravity Yard: the world and the game loop. A world owns one
// physics engine, the list of parts, the score, and the demo scenes; the
// loop steps physics, ticks bomb fuses, checks the star challenge, and asks
// the renderer to draw. `?shot=<name>` builds a scripted scene and lets it
// run, which is how the screenshots are taken.
import { WORLD } from './config.js';
import { Physics } from './physics.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { resetPartIds, spawnBall, spawnBox } from './parts.js';
import { buildShot, buildYard, demoBridge, demoCar, demoDominoes, demoStars, demoTower } from './scenes.js';

class World {
  constructor() {
    this.physics = new Physics();
    this.parts = [];
    this.sound = new SoundBank();
    this.score = 0;
    this.challengeStars = [];
    this.challengeActive = false;
    this.dragLine = null;
    this.paused = false;
    this.physics.onBreak = (x, y, kind) => {
      this.renderer.burst(x, y, kind === 'wood' ? '#b07a3e' : '#9aa3b2', 10, 130);
      this.score += 1;
      this.sound.crack();
    };
    this.physics.onImpact = (x, y, speed) => {
      this.sound.thud(Math.min(1, speed / 26));
    };
  }

  get renderer() {
    return this._renderer;
  }
  set renderer(r) {
    this._renderer = r;
  }

  clearParts() {
    this.physics.particles = [];
    this.physics.sticks = [];
    this.parts = [];
    this.challengeStars = [];
    this.challengeActive = false;
    resetPartIds();
    this.updateHud();
  }

  removePart(part) {
    this.physics.removeGroup(part.group);
    this.parts = this.parts.filter((p) => p !== part);
    this.challengeStars = this.challengeStars.filter((s) => s !== part);
    this.updateHud();
  }

  togglePause() {
    this.paused = !this.paused;
    const btn = document.getElementById('btnPlay');
    btn.textContent = this.paused ? 'Play' : 'Pause';
    btn.classList.toggle('active', !this.paused);
  }

  setPaused(paused) {
    if (this.paused !== paused) this.togglePause();
  }

  // Bomb fuses tick down in real time; at zero the bomb goes off.
  tickBombs(dt) {
    for (const part of [...this.parts]) {
      if (part.kind !== 'bomb') continue;
      if (part.fuse < 0) continue;
      part.fuse -= dt;
      if (part.fuse <= 0) {
        const p = part.particles[0];
        this.physics.explode(p.x, p.y, 190, 16);
        this.renderer.burst(p.x, p.y, '#ffb340', 42, 320);
        this.renderer.burst(p.x, p.y, '#ff5d5d', 26, 220);
        this.renderer.shake = 16;
        this.renderer.flash = 0.35;
        this.sound.boom();
        this.score += 5;
        this.removePart(part);
      }
    }
  }

  // Stars are knocked when they have travelled far from their perch or
  // landed on the ground.
  checkStars() {
    let changed = false;
    for (const star of this.challengeStars) {
      if (star.knocked) continue;
      const p = star.particles[0];
      const moved = Math.hypot(p.x - star.homeX, p.y - star.homeY);
      if (moved > 70 || p.y + star.radius >= WORLD.groundY - 2) {
        star.knocked = true;
        this.score += 20;
        this.renderer.popup(p.x, p.y - 30, 'STAR DOWN! +20');
        this.renderer.burst(p.x, p.y, '#ffc93c', 22, 200);
        this.sound.chime();
        changed = true;
      }
    }
    if (changed) {
      this.updateHud();
      const got = this.challengeStars.filter((s) => s.knocked).length;
      if (this.challengeActive && got === this.challengeStars.length && this.challengeStars.length > 0) {
        this.renderer.popup(640, 300, 'ALL STARS DOWN! +100');
        this.score += 100;
        this.challengeActive = false;
        this.updateHud();
      }
    }
  }

  updateHud() {
    const got = this.challengeStars.filter((s) => s.knocked).length;
    const total = this.challengeStars.length;
    // The loop calls this every frame; skip the DOM writes when nothing
    // changed so the HUD costs nothing while the yard sits still.
    const next = [
      total ? `${got}/${total}` : '0/5',
      String(this.parts.length),
      String(this.physics.broken),
      String(this.score),
    ].join('|');
    if (next === this._hudCache) return;
    this._hudCache = next;
    const [stars, parts, broken, score] = next.split('|');
    document.getElementById('statStars').textContent = stars;
    document.getElementById('statParts').textContent = parts;
    document.getElementById('statBroken').textContent = broken;
    document.getElementById('statScore').textContent = score;
  }
}

const world = new World();
const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
world.renderer = renderer;

const toastEl = document.getElementById('toast');
let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
  document.getElementById('status').textContent = msg;
}

const input = new Input(world, canvas, { setTool: (t) => input.setTool(t), toast, onSpawn: () => world.updateHud() });

// --- toolbar wiring ---------------------------------------------------------
document.querySelectorAll('#tools .tool').forEach((b) => {
  b.addEventListener('click', () => input.setTool(b.dataset.tool));
});
document.querySelectorAll('[data-demo]').forEach((b) => {
  b.addEventListener('click', () => {
    world.sound.unlock();
    let msg = '';
    if (b.dataset.demo === 'tower') msg = demoTower(world);
    if (b.dataset.demo === 'car') msg = demoCar(world);
    if (b.dataset.demo === 'domino') msg = demoDominoes(world);
    if (b.dataset.demo === 'bridge') msg = demoBridge(world);
    if (b.dataset.demo === 'stars') msg = demoStars(world);
    world.setPaused(false);
    world.updateHud();
    toast(msg);
  });
});
document.getElementById('btnPlay').addEventListener('click', () => world.togglePause());
document.getElementById('btnClear').addEventListener('click', () => {
  world.clearParts();
  toast('Yard cleared — build something new!');
});
document.getElementById('gravity').addEventListener('input', (e) => {
  world.physics.gravity = Number(e.target.value);
});
document.getElementById('wind').addEventListener('input', (e) => {
  world.physics.wind = Number(e.target.value);
});

// --- boot -------------------------------------------------------------------
function resize() {
  renderer.resize(canvas.parentElement.clientWidth, canvas.parentElement.clientHeight);
}
window.addEventListener('resize', resize);
resize();
buildYard(world);

// A friendly opening scene so the first paint is never an empty yard.
spawnBox(world, 300, WORLD.groundY - 28, 56, 56);
spawnBox(world, 358, WORLD.groundY - 28, 56, 56);
spawnBox(world, 329, WORLD.groundY - 84, 56, 56);
spawnBall(world, 700, 200, 20, '#e14b4b');
spawnBall(world, 760, 140, 16, '#3f8cff');
world.updateHud();

// Scripted screenshot scene: ?shot=tower|car|domino|bridge — the scene
// builds, physics runs, and the page is ready for a screenshot once the
// scene's delay has passed.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  world.clearParts();
  const delay = buildShot(world, shot);
  world.setPaused(false);
  world.updateHud();
  document.title = `Tumbleworks — shot ${shot}`;
  // Expose the delay so a screenshot script can wait exactly this long.
  window.__shotDelayMs = Math.round(delay * 1000);
}

// --- loop -------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!world.paused) {
    input.applyGrab();
    world.physics.step(dt);
    world.tickBombs(dt);
    world.checkStars();
  }
  renderer.draw(world, input.ghostAt(), world.dragLine, dt);
  world.updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
