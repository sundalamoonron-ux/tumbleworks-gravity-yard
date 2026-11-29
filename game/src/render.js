// Tumbleworks renderer: draws the whole yard on one canvas — sky, hills,
// ground, ramps, every part with its own material look, ropes, sparks and
// blast flashes. Nothing here simulates; it only reads the world.
import { WORLD, PALETTE, clamp } from './config.js';

// A rectangle with rounded corners, as a path on the current context.
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A five-pointed star path centred on (x, y), rotated by `rot`.
function drawStarShape(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shake = 0;
    this.flash = 0;
    this.bursts = []; // {x, y, vx, vy, life, max, color, size}
    this.popups = []; // {x, y, text, life}
    this.time = 0;
  }

  resize(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  // A spray of square sparks that fly out, fall and fade.
  burst(x, y, color, n = 14, speed = 160) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.bursts.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life: 0.5 + Math.random() * 0.4,
        max: 0.9,
        color,
        size: 2 + Math.random() * 4,
      });
    }
  }

  // A floating score label that rises and fades.
  popup(x, y, text) {
    this.popups.push({ x, y, text, life: 1.4 });
  }

  draw(world, ghost, drag, dt) {
    const ctx = this.ctx;
    const W = this.viewW || WORLD.width;
    const H = this.viewH || WORLD.height;
    this.time += dt;
    // Fit the 1280x800 world into the stage, letterboxed and centred.
    const s = Math.min(W / WORLD.width, H / WORLD.height);
    const ox = (W - WORLD.width * s) / 2;
    const oy = (H - WORLD.height * s) / 2;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    // Fill the letterbox first, so a stage wider than the world shows sky
    // and ground at its edges instead of black bars.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, PALETTE.skyTop);
    bg.addColorStop(0.55, PALETTE.skyMid);
    bg.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, oy + WORLD.groundY * s, W, H);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, oy + WORLD.groundY * s, W, 10 * s);
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    this.drawSky(ctx);
    this.drawSegments(ctx, world);
    this.drawGround(ctx);
    for (const part of world.parts) this.drawPart(ctx, part);
    this.drawBursts(ctx, dt);
    this.drawPopups(ctx, dt);
    if (ghost) this.drawGhost(ctx, ghost);
    if (drag) this.drawDrag(ctx, drag);
    ctx.restore();
    if (this.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 200, ${clamp(this.flash, 0, 0.35)})`;
      ctx.fillRect(0, 0, W, H);
      this.flash *= 0.72;
    }
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.width, WORLD.groundY + 2);
    // Sun with a sleepy face, clouds drifting slowly.
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(1120, 96, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i++) {
      const cx = ((this.time * 12 + i * 480) % 1500) - 120;
      const cy = 70 + i * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 64, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 6, 44, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rolling hills behind the yard.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.groundY);
    ctx.quadraticCurveTo(320, 560, 640, WORLD.groundY);
    ctx.quadraticCurveTo(960, 600, 1280, WORLD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, WORLD.groundY);
    ctx.quadraticCurveTo(420, 640, 840, WORLD.groundY);
    ctx.quadraticCurveTo(1100, 660, 1280, WORLD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx) {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, WORLD.groundY, WORLD.width, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 20; x < WORLD.width; x += 46) {
      ctx.fillRect(x, WORLD.groundY + 22, 26, 4);
      ctx.fillRect(x + 12, WORLD.groundY + 44, 18, 4);
    }
  }

  // Static segments: a dark beam with a grassy top edge.
  drawSegments(ctx, world) {
    ctx.lineCap = 'round';
    for (const seg of world.physics.segments) {
      ctx.strokeStyle = '#5d4a33';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.strokeStyle = '#7fb069';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1 - 4);
      ctx.lineTo(seg.x2, seg.y2 - 4);
      ctx.stroke();
    }
  }

  drawPart(ctx, part) {
    switch (part.kind) {
      case 'ball': this.drawBall(ctx, part); break;
      case 'box': this.drawBox(ctx, part); break;
      case 'plank': this.drawPlank(ctx, part); break;
      case 'wheel': this.drawWheel(ctx, part); break;
      case 'rope': this.drawRope(ctx, part); break;
      case 'bomb': this.drawBomb(ctx, part); break;
      case 'star': this.drawStarPart(ctx, part); break;
      case 'car': this.drawCar(ctx, part); break;
      default: break;
    }
  }

  drawBall(ctx, part) {
    const p = part.particles[0];
    const r = part.radius;
    this.groundShadow(ctx, p.x, p.y, r);
    const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, part.color);
    g.addColorStop(1, shade(part.color, -40));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Spin marker so rolling reads in a still frame.
    part.spin += p.vx * 0.02;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(part.spin) * (r - 3), p.y + Math.sin(part.spin) * (r - 3));
    ctx.stroke();
  }

  drawBox(ctx, part) {
    const [a, b, c, d] = part.particles;
    this.groundShadow(ctx, (a.x + c.x) / 2, (a.y + c.y) / 2, part.w / 2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = part.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Crate cross + nails, drawn along the box's own edges.
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }

  drawPlank(ctx, part) {
    const [a, b] = part.particles;
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = part.thick + 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.wood;
    ctx.lineWidth = part.thick;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Wood grain along the plank.
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.strokeStyle = PALETTE.woodLight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx - Math.cos(ang) * 20, my - Math.sin(ang) * 20);
    ctx.lineTo(mx + Math.cos(ang) * 20, my + Math.sin(ang) * 20);
    ctx.stroke();
    // Bolt heads at the joints.
    ctx.fillStyle = '#3a2c18';
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawWheel(ctx, part) {
    const p = part.particles[0];
    const r = part.radius;
    this.groundShadow(ctx, p.x, p.y, r);
    part.angle = (part.angle || 0) + p.vx * 0.03;
    ctx.fillStyle = '#2b2f38';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b2f38';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = part.angle + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * r * 0.9, p.y + Math.sin(a) * r * 0.9);
      ctx.stroke();
    }
  }

  drawRope(ctx, part) {
    const pts = part.particles;
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    for (const p of pts) {
      if (p.pinned) {
        ctx.fillStyle = PALETTE.pin;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  drawBomb(ctx, part) {
    const p = part.particles[0];
    this.groundShadow(ctx, p.x, p.y, part.radius);
    const blink = part.fuse > 0 && part.fuse < 0.8 && Math.floor(this.time * 12) % 2 === 0;
    ctx.fillStyle = blink ? '#ff5d5d' : PALETTE.bomb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x - 4, p.y - 5, 7, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    // Fuse spark, jittering at the end of the fuse.
    if (part.fuse > 0) {
      const fx = p.x + 10;
      const fy = p.y - 14;
      ctx.strokeStyle = '#ffb340';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x + 6, p.y - 12);
      ctx.quadraticCurveTo(p.x + 12, p.y - 20, fx, fy);
      ctx.stroke();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.arc(fx + (Math.random() - 0.5) * 4, fy + (Math.random() - 0.5) * 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStarPart(ctx, part) {
    const p = part.particles[0];
    this.groundShadow(ctx, p.x, p.y, part.radius);
    const pulse = 1 + Math.sin(this.time * 3 + part.id) * 0.08;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(this.time * 1.5 + part.id) * 0.25);
    ctx.scale(pulse, pulse);
    drawStarShape(ctx, 0, 0, part.radius, 0);
    ctx.fillStyle = part.knocked ? '#9aa3b2' : PALETTE.gold;
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  drawCar(ctx, part) {
    // Chassis quad, then wheels on top.
    const c = part.particles.slice(2);
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    ctx.lineTo(c[1].x, c[1].y);
    ctx.lineTo(c[2].x, c[2].y);
    ctx.lineTo(c[3].x, c[3].y);
    ctx.closePath();
    ctx.fillStyle = '#3f8cff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cabin window: a small light quad on the chassis, rotated with it.
    const cx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4;
    const cy = (c[0].y + c[1].y + c[2].y + c[3].y) / 4;
    const ang = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x);
    ctx.save();
    ctx.translate(cx, cy - 4);
    ctx.rotate(ang);
    ctx.fillStyle = '#bfe6f7';
    roundRect(ctx, -14, -9, 28, 14, 3);
    ctx.fill();
    ctx.restore();
    const [w1, w2] = part.wheels;
    for (const [w, key] of [[w1, 'angle1'], [w2, 'angle2']]) {
      part[key] = (part[key] || 0) + w.vx * 0.04;
      ctx.fillStyle = '#2b2f38';
      ctx.beginPath();
      ctx.arc(w.x, w.y, part.wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.arc(w.x, w.y, part.wheelR * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b2f38';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const a = part[key] + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x + Math.cos(a) * part.wheelR * 0.85, w.y + Math.sin(a) * part.wheelR * 0.85);
        ctx.stroke();
      }
    }
  }

  // A soft ellipse on the ground under a part, fading with height so jumps
  // and falls read as height.
  groundShadow(ctx, x, y, r) {
    const h = WORLD.groundY - y;
    if (h <= 0 || h > 320) return;
    const alpha = 0.22 * (1 - h / 320);
    ctx.fillStyle = `rgba(0,0,0,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, WORLD.groundY + 6, r * 1.1, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBursts(ctx, dt) {
    for (const b of this.bursts) {
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 500 * dt;
      if (b.life <= 0) continue;
      ctx.globalAlpha = clamp(b.life / b.max, 0, 1);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
    }
    ctx.globalAlpha = 1;
    this.bursts = this.bursts.filter((b) => b.life > 0);
  }

  drawPopups(ctx, dt) {
    ctx.font = '900 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    for (const p of this.popups) {
      p.life -= dt;
      p.y -= 26 * dt;
      if (p.life <= 0) continue;
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  // The translucent preview of the part under the cursor (ball, box,
  // wheel, bomb, star) before it is placed.
  drawGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PALETTE.ghost;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    if (ghost.kind === 'ball' || ghost.kind === 'wheel') {
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (ghost.kind === 'box') {
      roundRect(ctx, ghost.x - ghost.w / 2, ghost.y - ghost.h / 2, ghost.w, ghost.h, 4);
      ctx.fill();
      ctx.stroke();
    } else if (ghost.kind === 'bomb' || ghost.kind === 'star') {
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // The dashed line from the drag start to the cursor for plank / rope.
  drawDrag(ctx, drag) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(drag.x1, drag.y1);
    ctx.lineTo(drag.x2, drag.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(drag.x1, drag.y1, 4, 0, Math.PI * 2);
    ctx.arc(drag.x2, drag.y2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Darken a #rrggbb colour by `amt` (negative) or lighten it (positive).
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
