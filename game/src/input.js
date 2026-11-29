// Tumbleworks input: mouse and keyboard. The toolbar buttons own the tool
// state; this file translates pointer gestures into world edits — spawn a
// part, drag a plank or a rope into shape, grab and throw a part, pin a
// joint, plant a bomb, erase a part.
import { WORLD } from './config.js';
import {
  spawnBall,
  spawnBomb,
  spawnBox,
  spawnPlank,
  spawnRope,
  spawnWheel,
} from './parts.js';

const TOOLS = ['grab', 'ball', 'box', 'plank', 'wheel', 'rope', 'pin', 'bomb', 'erase'];

export class Input {
  constructor(world, canvas, ui) {
    this.world = world;
    this.canvas = canvas;
    this.ui = ui; // { setTool, toast, onSpawn }
    this.tool = 'grab';
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null; // {x, y} in world coords, for plank / rope
    this.grabbed = null; // particle currently held by the grab tool
    this.grabSpring = null; // {p, tx, ty}
    this.bombs = [];
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setTool(tool) {
    if (!TOOLS.includes(tool)) return;
    this.tool = tool;
    this.cancelDrag();
    document.querySelectorAll('#tools .tool').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
    this.canvas.style.cursor = tool === 'grab' ? 'grab' : 'crosshair';
  }

  // Canvas pixels -> world coordinates (the canvas is letterboxed).
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const s = Math.min(rect.width / WORLD.width, rect.height / WORLD.height);
    const ox = (rect.width - WORLD.width * s) / 2;
    const oy = (rect.height - WORLD.height * s) / 2;
    return {
      x: (clientX - rect.left - ox) / s,
      y: (clientY - rect.top - oy) / s,
    };
  }

  nearestParticle(x, y, maxDist = 34) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.world.physics.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  partAt(x, y) {
    const p = this.nearestParticle(x, y, 46);
    if (!p) return null;
    return this.world.parts.find((part) => part.group === p.group) ?? null;
  }

  onDown(e) {
    const pos = this.toWorld(e.clientX, e.clientY);
    this.mouse = { x: pos.x, y: pos.y, down: true };
    this.world.sound.unlock();
    const w = this.world;
    switch (this.tool) {
      case 'grab': {
        const p = this.nearestParticle(pos.x, pos.y, 60);
        if (p) {
          this.grabbed = p;
          this.grabSpring = { p, tx: pos.x, ty: pos.y };
        }
        break;
      }
      case 'ball':
        spawnBall(w, pos.x, pos.y);
        w.sound.pop();
        break;
      case 'box':
        spawnBox(w, pos.x, pos.y);
        w.sound.pop();
        break;
      case 'wheel':
        spawnWheel(w, pos.x, pos.y);
        w.sound.pop();
        break;
      case 'bomb': {
        const bomb = spawnBomb(w, pos.x, pos.y);
        if (bomb) {
          bomb.fuse = 2.2;
          w.sound.pop();
          this.ui.toast('Bomb planted — 2 seconds to boom!');
        }
        break;
      }
      case 'pin': {
        const p = this.nearestParticle(pos.x, pos.y, 40);
        if (p) {
          p.pinned = !p.pinned;
          this.ui.toast(p.pinned ? 'Joint pinned to the sky.' : 'Joint unpinned.');
        }
        break;
      }
      case 'erase': {
        const part = this.partAt(pos.x, pos.y);
        if (part) {
          w.removePart(part);
          w.sound.crack();
        }
        break;
      }
      case 'plank':
      case 'rope':
        this.dragStart = pos;
        break;
      default:
        break;
    }
  }

  onMove(e) {
    const pos = this.toWorld(e.clientX, e.clientY);
    this.mouse.x = pos.x;
    this.mouse.y = pos.y;
    if (this.grabSpring) {
      this.grabSpring.tx = pos.x;
      this.grabSpring.ty = pos.y;
    }
    if (this.dragStart && (this.tool === 'plank' || this.tool === 'rope')) {
      this.world.dragLine = { x1: this.dragStart.x, y1: this.dragStart.y, x2: pos.x, y2: pos.y };
    }
  }

  onUp(e) {
    const pos = this.toWorld(e.clientX, e.clientY);
    if (this.dragStart && (this.tool === 'plank' || this.tool === 'rope')) {
      const { x: x1, y: y1 } = this.dragStart;
      const len = Math.hypot(pos.x - x1, pos.y - y1);
      if (len > 24) {
        if (this.tool === 'plank') spawnPlank(this.world, x1, y1, pos.x, pos.y, 10);
        else spawnRope(this.world, x1, y1, pos.x, pos.y, false);
        this.world.sound.pop();
      }
    }
    this.dragStart = null;
    this.world.dragLine = null;
    this.grabbed = null;
    this.grabSpring = null;
    this.mouse.down = false;
  }

  cancelDrag() {
    this.dragStart = null;
    this.world.dragLine = null;
    this.grabbed = null;
    this.grabSpring = null;
  }

  // Called every physics frame: the grab tool pulls its particle toward the
  // cursor on a spring, so throws feel weighty instead of teleporting.
  applyGrab() {
    const g = this.grabSpring;
    if (!g || g.p.invMass === 0) return;
    const k = 0.12;
    g.p.x += (g.tx - g.p.x) * k;
    g.p.y += (g.ty - g.p.y) * k;
    // Keep a little velocity so a fling actually throws.
    g.p.ox = g.p.x - (g.tx - g.p.x) * 0.12;
    g.p.oy = g.p.y - (g.ty - g.p.y) * 0.12;
  }

  ghostAt() {
    if (!this.mouse.down && (this.tool === 'ball' || this.tool === 'box' || this.tool === 'wheel' || this.tool === 'bomb')) {
      const { x, y } = this.mouse;
      if (x < 0 || y < 0 || x > WORLD.width || y > WORLD.height) return null;
      if (this.tool === 'ball') return { kind: 'ball', x, y, r: 18 };
      if (this.tool === 'wheel') return { kind: 'wheel', x, y, r: 24 };
      if (this.tool === 'box') return { kind: 'box', x, y, w: 56, h: 56 };
      if (this.tool === 'bomb') return { kind: 'bomb', x, y, r: 16 };
    }
    return null;
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    const toolIndex = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].indexOf(k);
    if (toolIndex >= 0) {
      this.setTool(TOOLS[toolIndex]);
      return;
    }
    if (k === ' ') {
      e.preventDefault();
      this.world.togglePause();
    } else if (k === 'c') {
      this.world.clearParts();
      this.ui.toast('Yard cleared — build something new!');
    } else if (k === 'g') {
      this.world.physics.gravity *= -1;
      this.ui.toast(this.world.physics.gravity < 0 ? 'Gravity flipped — up is down!' : 'Gravity back to normal.');
    }
  }
}
