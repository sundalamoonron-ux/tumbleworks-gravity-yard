// Tumbleworks — pointer input: the tools, the drag-to-build gestures and
// the grab hand. The toolbar buttons pick a tool; the canvas does the
// rest. Two gestures exist: click tools drop one part where the pointer
// is, drag tools (plank, rope) stretch from press to release, and grab
// and erase act on whatever part is under the pointer.
import { WORLD, clamp } from './config.js';
import {
  spawnBall,
  spawnBomb,
  spawnBox,
  spawnPlank,
  spawnRope,
  spawnStar,
  spawnWheel,
} from './parts.js';

// The tools, in toolbar order. Drag tools build on release; the rest act
// on press.
const DRAG_TOOLS = ['plank', 'rope'];
const CLICK_TOOLS = ['box', 'ball', 'wheel', 'bomb', 'star'];

export class Input {
  constructor(world, canvas, opts) {
    this.world = world;
    this.canvas = canvas;
    this.opts = opts || {};
    this.tool = 'plank';
    this.pointer = null; // last pointer position, in world coords
    this.dragStart = null; // press point of a drag tool, in world coords
    this.grabbed = null; // particle the grab hand is holding
    this.grabLast = null; // pointer position on the previous frame
    this.muted = false;

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', () => this.cancelDrag());
    canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
      this.world.dragLine = null;
    });
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  // The toolbar calls this; it also keeps the buttons' active state in
  // sync so the highlighted tool always matches the real one.
  setTool(tool) {
    this.tool = tool;
    this.cancelDrag();
    document.querySelectorAll('#tools .tool').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
  }

  // The preview the renderer draws under the cursor: a faint outline of
  // the part a click tool would drop. Drag tools and grab/erase show
  // nothing — the drag line is the preview there.
  ghostAt() {
    if (!this.pointer || !CLICK_TOOLS.includes(this.tool)) return null;
    const { x, y } = this.pointer;
    if (this.tool === 'ball') return { kind: 'ball', x, y, r: 18 };
    if (this.tool === 'wheel') return { kind: 'wheel', x, y, r: 24 };
    if (this.tool === 'box') return { kind: 'box', x, y, w: 56, h: 56 };
    if (this.tool === 'bomb') return { kind: 'bomb', x, y, r: 16 };
    if (this.tool === 'star') return { kind: 'star', x, y, r: 20 };
    return null;
  }

  // The grab hand runs every frame: the held particle follows the
  // pointer and inherits the pointer's velocity, so a flick throws.
  applyGrab() {
    if (!this.grabbed || !this.pointer) return;
    const p = this.grabbed;
    if (p.dead) {
      this.grabbed = null;
      return;
    }
    const dx = this.pointer.x - this.grabLast.x;
    const dy = this.pointer.y - this.grabLast.y;
    p.x = this.pointer.x;
    p.y = this.pointer.y;
    p.ox = p.x - dx;
    p.oy = p.y - dy;
    this.grabLast = { x: this.pointer.x, y: this.pointer.y };
  }

  // Canvas pixel -> world coordinates, undoing the renderer's letterbox
  // fit. The same WORLD size drives both sides, so they can never drift.
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const s = Math.min(rect.width / WORLD.width, rect.height / WORLD.height);
    const ox = (rect.width - WORLD.width * s) / 2;
    const oy = (rect.height - WORLD.height * s) / 2;
    return {
      x: clamp((clientX - rect.left - ox) / s, 8, WORLD.width - 8),
      y: clamp((clientY - rect.top - oy) / s, 8, WORLD.groundY - 8),
    };
  }

  onDown(e) {
    this.world.sound.unlock();
    this.canvas.setPointerCapture(e.pointerId);
    const at = this.toWorld(e.clientX, e.clientY);
    this.pointer = at;
    if (DRAG_TOOLS.includes(this.tool)) {
      this.dragStart = at;
      this.world.dragLine = { x1: at.x, y1: at.y, x2: at.x, y2: at.y };
      return;
    }
    if (this.tool === 'grab') {
      const hit = this.nearestParticle(at, 34);
      if (hit) {
        this.grabbed = hit;
        this.grabLast = { x: at.x, y: at.y };
      }
      return;
    }
    if (this.tool === 'erase') {
      this.eraseAt(at);
      return;
    }
    this.spawnAt(this.tool, at);
  }

  onMove(e) {
    const at = this.toWorld(e.clientX, e.clientY);
    this.pointer = at;
    if (this.dragStart) {
      this.world.dragLine = { x1: this.dragStart.x, y1: this.dragStart.y, x2: at.x, y2: at.y };
    }
  }

  onUp() {
    if (!this.dragStart) return;
    const a = this.dragStart;
    const b = this.pointer || a;
    this.dragStart = null;
    this.world.dragLine = null;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 14) return; // a tap, not a drag — build nothing
    let part = null;
    if (this.tool === 'plank') part = spawnPlank(this.world, a.x, a.y, b.x, b.y, 10);
    if (this.tool === 'rope') part = spawnRope(this.world, a.x, a.y, b.x, b.y, false);
    if (part) this.afterSpawn();
  }

  cancelDrag() {
    this.dragStart = null;
    this.grabbed = null;
    this.world.dragLine = null;
  }

  // Drop one part of `tool` at `at`.
  spawnAt(tool, at) {
    let part = null;
    if (tool === 'box') part = spawnBox(this.world, at.x, at.y, 56, 56);
    if (tool === 'ball') part = spawnBall(this.world, at.x, at.y, 18);
    if (tool === 'wheel') part = spawnWheel(this.world, at.x, at.y, 24);
    if (tool === 'bomb') {
      part = spawnBomb(this.world, at.x, at.y);
      if (part) part.fuse = 3; // placed bombs are lit: three seconds
    }
    if (tool === 'star') {
      part = spawnStar(this.world, at.x, at.y);
      if (part) {
        this.world.challengeStars.push(part);
        this.world.challengeActive = true;
      }
    }
    if (part) this.afterSpawn();
  }

  // Delete the part whose closest particle is near `at`.
  eraseAt(at) {
    const part = this.nearestPart(at, 30);
    if (!part) return;
    this.world.removePart(part);
    if (this.opts.toast) this.opts.toast('Part removed.');
    if (this.opts.onSpawn) this.opts.onSpawn();
  }

  afterSpawn() {
    if (this.opts.onSpawn) this.opts.onSpawn();
  }

  // Closest particle to `at` within `maxDist` px, or null.
  nearestParticle(at, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const part of this.world.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - at.x, p.y - at.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
    }
    return best;
  }

  nearestPart(at, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const part of this.world.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - at.x, p.y - at.y);
        if (d < bestD) {
          bestD = d;
          best = part;
        }
      }
    }
    return best;
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const key = e.key.toLowerCase();
    const tools = { 1: 'plank', 2: 'box', 3: 'ball', 4: 'wheel', 5: 'rope', 6: 'bomb', 7: 'star' };
    if (tools[key]) {
      this.setTool(tools[key]);
      return;
    }
    if (key === 'g') this.setTool('grab');
    if (key === 'e') this.setTool('erase');
    if (key === 'm') {
      // M toggles the sound. The bank was given a setMuted for this.
      this.muted = !this.muted;
      this.world.sound.setMuted(this.muted);
      if (this.opts.toast) this.opts.toast(this.muted ? 'Sound off.' : 'Sound on.');
    }
  }
}
