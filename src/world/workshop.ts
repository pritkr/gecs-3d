/**
 * workshop.ts — "The Mint Room": a handcrafted miniature cutaway computer workshop.
 *
 * Footprint x[-13,13], z[-10,10], y >= 0. Camera looks from slightly +X, +Y, +Z.
 * No roof; only the back (z=-10) and left (x=-13) walls are enclosed so the
 * interior reads like a collectible diorama. Everything static is baked into
 * material buckets (one merged BufferGeometry per material) and the blinking
 * LEDs / string lights share a single InstancedMesh updated by the returned tick.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  buildWorkshopFurnishings,
  createGangaArtTexture,
  createPegboardTexture,
} from './workshopProps';
import {
  createFightClubPosterTexture,
  createMrRobotPosterTexture,
} from './workshopPosters';

/* ------------------------------------------------------------------ */
/*  Layout constants                                                   */
/* ------------------------------------------------------------------ */

const FLOOR = 0.55; // top surface of the floor boards
const WALL_H = 9.9; // cutaway wall height
const DESK_TOP = 3.15; // walnut desk top surface
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/*  Pure geometry helpers                                              */
/* ------------------------------------------------------------------ */

/** Rounded rectangle THREE.Shape centred on (cx, cy). */
function roundedRectShape(w: number, h: number, r: number, cx = 0, cy = 0): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rr = Math.max(0.001, Math.min(r, hw, hh));
  const s = new THREE.Shape();
  s.moveTo(cx - hw + rr, cy - hh);
  s.lineTo(cx + hw - rr, cy - hh);
  s.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + rr);
  s.lineTo(cx + hw, cy + hh - rr);
  s.quadraticCurveTo(cx + hw, cy + hh, cx + hw - rr, cy + hh);
  s.lineTo(cx - hw + rr, cy + hh);
  s.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - rr);
  s.lineTo(cx - hw, cy - hh + rr);
  s.quadraticCurveTo(cx - hw, cy - hh, cx - hw + rr, cy - hh);
  return s;
}

/** Rounded rectangle hole (THREE.Path) centred on (cx, cy). */
function roundedRectHole(w: number, h: number, r: number, cx = 0, cy = 0): THREE.Path {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rr = Math.max(0.001, Math.min(r, hw, hh));
  const p = new THREE.Path();
  p.moveTo(cx - hw + rr, cy - hh);
  p.lineTo(cx + hw - rr, cy - hh);
  p.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + rr);
  p.lineTo(cx + hw, cy + hh - rr);
  p.quadraticCurveTo(cx + hw, cy + hh, cx + hw - rr, cy + hh);
  p.lineTo(cx - hw + rr, cy + hh);
  p.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - rr);
  p.lineTo(cx - hw, cy - hh + rr);
  p.quadraticCurveTo(cx - hw, cy - hh, cx - hw + rr, cy - hh);
  return p;
}

/** Beveled picture-frame plate with a true recessed screen opening. */
function bezelGeometry(
  outerW: number,
  outerH: number,
  outerR: number,
  holeW: number,
  holeH: number,
  holeR: number,
  holeCY: number,
  depth: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const shape = roundedRectShape(outerW, outerH, outerR);
  shape.holes.push(roundedRectHole(holeW, holeH, holeR, 0, holeCY));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  g.translate(0, 0, -depth * 0.5);
  g.computeVertexNormals();
  return g;
}

/** Tapered wedge: front (z = +d/2) is low, back (z = -d/2) is tall. */
function wedgeGeometry(w: number, d: number, hFront: number, hBack: number, bevel = 0.02): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-d * 0.5, 0);
  s.lineTo(d * 0.5, 0);
  s.lineTo(d * 0.5, hFront);
  s.lineTo(-d * 0.5, hBack);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: w,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.rotateY(Math.PI * 0.5);
  g.translate(-w * 0.5, 0, 0);
  g.computeVertexNormals();
  return g;
}

/** Chunky sculpted keycap: tapered sides, slightly dished top, base at y=0. */
function keycapGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 2, 1, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y > 0) {
      pos.setX(i, pos.getX(i) * 0.8);
      pos.setZ(i, pos.getZ(i) * 0.8);
    }
  }
  g.translate(0, h * 0.5, 0);
  g.computeVertexNormals();
  return g;
}

/** Gently curved CRT glass: PlaneGeometry bowed toward +Z. */
function curvedScreenGeometry(w: number, h: number, bulge: number, segX = 24, segY = 18): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, h, segX, segY);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const hw = w * 0.5;
  const hh = h * 0.5;
  for (let i = 0; i < pos.count; i += 1) {
    const nx = pos.getX(i) / hw;
    const ny = pos.getY(i) / hh;
    const dome = Math.max(0, 1 - nx * nx * 0.72) * Math.max(0, 1 - ny * ny * 0.72);
    pos.setZ(i, bulge * Math.pow(dome, 0.65));
  }
  g.computeVertexNormals();
  return g;
}

/** Flat rounded-rectangle plate in XY (facing +Z) with normalized 0..1 UVs. */
function roundedPlateGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 10);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  }
  uv.needsUpdate = true;
  return g;
}

/** Helical points from a to b (used for tension springs and coiled cords). */
function helixPoints(a: THREE.Vector3, b: THREE.Vector3, radius: number, coils: number, perCoil = 8, taper = 0): number[][] {
  const pts: number[][] = [];
  const axis = new THREE.Vector3().subVectors(b, a);
  const len = axis.length();
  axis.normalize();
  const ref = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(axis, ref).normalize();
  const v = new THREE.Vector3().crossVectors(axis, u).normalize();
  const steps = Math.max(8, Math.round(coils * perCoil));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const env = taper > 0 ? Math.min(1, Math.min(t, 1 - t) * 2.5 / Math.max(0.001, taper) + 0.25) : 1;
    const ang = t * coils * TAU;
    const r = radius * env;
    pts.push([
      a.x + axis.x * len * t + (u.x * Math.cos(ang) + v.x * Math.sin(ang)) * r,
      a.y + axis.y * len * t + (u.y * Math.cos(ang) + v.y * Math.sin(ang)) * r,
      a.z + axis.z * len * t + (u.z * Math.cos(ang) + v.z * Math.sin(ang)) * r,
    ]);
  }
  return pts;
}

/** Deterministic pseudo-random generator for repeatable handcrafted scatter. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/*  Canvas texture helpers                                             */
/* ------------------------------------------------------------------ */

type Ctx = CanvasRenderingContext2D;

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('workshop: 2D canvas context unavailable');
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement, opts: { repeat?: boolean; aniso?: number } = {}): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.aniso ?? 4;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function toLinearTexture(canvas: HTMLCanvasElement, opts: { repeat?: boolean; aniso?: number } = {}): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = opts.aniso ?? 4;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/** Adds wood grain strokes inside a clipped rectangle. */
function woodGrain(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  rand: () => number,
  dark: string,
  light: string,
  count: number,
  horizontal = true,
): void {
  for (let i = 0; i < count; i += 1) {
    const t = rand();
    ctx.strokeStyle = rand() > 0.45 ? dark : light;
    ctx.globalAlpha = 0.08 + rand() * 0.22;
    ctx.lineWidth = 0.6 + rand() * 2.2;
    ctx.beginPath();
    if (horizontal) {
      const y0 = y + t * h;
      ctx.moveTo(x, y0);
      const segs = 4 + Math.floor(rand() * 4);
      for (let s = 1; s <= segs; s += 1) {
        const px = x + (w * s) / segs;
        const py = y + t * h + Math.sin(s * 1.7 + i) * (2 + rand() * 5);
        ctx.lineTo(px, Math.min(y + h, Math.max(y, py)));
      }
    } else {
      const x0 = x + t * w;
      ctx.moveTo(x0, y);
      const segs = 4 + Math.floor(rand() * 4);
      for (let s = 1; s <= segs; s += 1) {
        const py = y + (h * s) / segs;
        const px = x + t * w + Math.sin(s * 1.6 + i) * (2 + rand() * 4);
        ctx.lineTo(Math.min(x + w, Math.max(x, px)), py);
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
/** Honey-oak plank floor. One tile covers 8 x 8 world units. */
function paintFloor(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(1024, 1024);
  const rand = makeRng(1187);
  const rows = 8;
  const rowH = 1024 / rows;
  ctx.fillStyle = '#a56d3c';
  ctx.fillRect(0, 0, 1024, 1024);
  const tones = ['#b67d46', '#9b6434', '#c38c52', '#a8703c', '#8f592d', '#cb965b', '#a26a38', '#b9824b'];
  for (let r = 0; r < rows; r += 1) {
    const y = r * rowH;
    const offset = (r % 2) * 128 + (r % 3) * 42;
    for (let x = -offset; x < 1024; x += 256) {
      const w = 256;
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)] ?? '#a9703f';
      ctx.fillRect(x, y, w, rowH);
      const g = ctx.createLinearGradient(0, y, 0, y + rowH);
      g.addColorStop(0, 'rgba(255,224,175,0.16)');
      g.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(54,24,6,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, rowH);
      woodGrain(ctx, x, y, w, rowH, rand, '#542c12', '#f0c488', 11, true);
      // butt joint
      ctx.fillStyle = 'rgba(42,20,8,0.78)';
      ctx.fillRect(x, y, 3.5, rowH);
      ctx.fillStyle = 'rgba(255,225,180,0.22)';
      ctx.fillRect(x + 3.5, y, 1.5, rowH);
      // nails
      for (const nx of [x + 14, x + w - 16]) {
        for (const ny of [y + 16, y + rowH - 16]) {
          ctx.fillStyle = 'rgba(42,22,10,0.68)';
          ctx.beginPath();
          ctx.arc(nx, ny, 2.6, 0, TAU);
          ctx.fill();
        }
      }
    }
    // long seam
    ctx.fillStyle = 'rgba(38,18,6,0.82)';
    ctx.fillRect(0, y, 1024, 4.5);
    ctx.fillStyle = 'rgba(255,228,184,0.20)';
    ctx.fillRect(0, y + 4.5, 1024, 1.8);
  }
  // broad warm wear patches
  for (let i = 0; i < 9; i += 1) {
    const gx = rand() * 1024;
    const gy = rand() * 1024;
    const rad = 90 + rand() * 170;
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, rad);
    g.addColorStop(0, 'rgba(255,204,142,0.10)');
    g.addColorStop(1, 'rgba(255,204,142,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }
  return canvas;
}

/** Hand-painted teal brick wall. One tile covers 4 x 4 world units. */
function paintBricks(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = makeRng(4401);
  ctx.fillStyle = '#1d5559';
  ctx.fillRect(0, 0, 512, 512);
  const bw = 128;
  const bh = 50;
  const tones = ['#2d7c7c', '#2a7678', '#318384', '#287173', '#36898a', '#2c7a7b', '#277375'];
  for (let row = 0; row < 11; row += 1) {
    const y = row * bh - 6;
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col < 5; col += 1) {
      const x = col * bw + off;
      const tone = tones[Math.floor(rand() * tones.length)] ?? '#2d7c7c';
      ctx.fillStyle = tone;
      roundRectPath(ctx, x + 3, y + 3, bw - 6, bh - 6, 5);
      ctx.fill();
      // top-left highlight, bottom shade
      ctx.fillStyle = 'rgba(190,238,230,0.16)';
      ctx.fillRect(x + 7, y + 4, bw - 14, 2.5);
      ctx.fillStyle = 'rgba(6,30,34,0.24)';
      ctx.fillRect(x + 7, y + bh - 8, bw - 14, 3);
      // painterly blotches
      for (let k = 0; k < 3; k += 1) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,238,205,0.06)' : 'rgba(5,30,35,0.10)';
        ctx.beginPath();
        ctx.ellipse(x + 14 + rand() * (bw - 28), y + 12 + rand() * (bh - 24), 12 + rand() * 24, 5 + rand() * 9, rand(), 0, TAU);
        ctx.fill();
      }
      // chipped corner
      if (rand() > 0.72) {
        ctx.fillStyle = 'rgba(20,66,70,0.5)';
        ctx.fillRect(x + 3 + rand() * (bw - 30), y + 3, 8 + rand() * 14, 5);
      }
    }
  }
  // subtle sun-warmed wash from above
  const wash = ctx.createLinearGradient(0, 0, 0, 512);
  wash.addColorStop(0, 'rgba(255,196,120,0.10)');
  wash.addColorStop(0.5, 'rgba(255,196,120,0.02)');
  wash.addColorStop(1, 'rgba(6,30,36,0.12)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 512, 512);
  return canvas;
}

/** Hand-knotted kilim rug in terracotta, cream, mustard and deep teal. */
function paintRug(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(1024, 704);
  const W = 1024;
  const H = 704;
  ctx.fillStyle = '#b85533';
  ctx.fillRect(0, 0, W, H);
  // outer cream border
  ctx.fillStyle = '#ecdab9';
  ctx.fillRect(22, 22, W - 44, H - 44);
  ctx.fillStyle = '#1f5d61';
  ctx.fillRect(44, 44, W - 88, H - 88);
  ctx.fillStyle = '#e5a23c';
  ctx.fillRect(70, 70, W - 140, H - 140);
  ctx.fillStyle = '#a94a2e';
  ctx.fillRect(88, 88, W - 176, H - 176);
  // zigzag teeth along border
  const teeth = (x0: number, x1: number, yTop: boolean): void => {
    const n = 22;
    for (let i = 0; i < n; i += 1) {
      const x = x0 + ((x1 - x0) * i) / n;
      const w = (x1 - x0) / n;
      ctx.fillStyle = i % 2 === 0 ? '#1f5d61' : '#ecdab9';
      ctx.beginPath();
      ctx.moveTo(x, yTop ? 88 : H - 88);
      ctx.lineTo(x + w * 0.5, yTop ? 118 : H - 118);
      ctx.lineTo(x + w, yTop ? 88 : H - 88);
      ctx.closePath();
      ctx.fill();
    }
  };
  teeth(88, W - 88, true);
  teeth(88, W - 88, false);
  // field
  ctx.fillStyle = '#bc5a36';
  ctx.fillRect(96, 132, W - 192, H - 264);
  // central medallions
  const diamond = (cx: number, cy: number, rx: number, ry: number, fill: string, stroke?: string): void => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 9;
      ctx.stroke();
    }
  };
  diamond(W / 2, H / 2, 250, 176, '#ecdab9', '#1f5d61');
  diamond(W / 2, H / 2, 204, 142, '#1f5d61', '#e5a23c');
  diamond(W / 2, H / 2, 148, 100, '#e5a23c', '#f0dfc0');
  diamond(W / 2, H / 2, 92, 62, '#b85533', '#f0dfc0');
  diamond(W / 2, H / 2, 42, 28, '#f0dfc0');
  // hooked side diamonds
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      const cx = W / 2 + sx * (330 + k * 5);
      const cy = H / 2;
      diamond(cx, cy, 54, 74, k % 2 === 0 ? '#e5a23c' : '#1f5d61', '#ecdab9');
      diamond(W / 2 + sx * 440, cy, 30, 48, '#ecdab9');
      diamond(W / 2 + sx * 440, H / 2, 14, 24, '#1f5d61');
    }
  }
  // corner motifs
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const cx = W / 2 + sx * 380;
      const cy = H / 2 + sy * 196;
      diamond(cx, cy, 60, 46, '#ecdab9', '#1f5d61');
      diamond(cx, cy, 34, 26, '#e5a23c');
      diamond(cx, cy, 14, 10, '#1f5d61');
    }
  }
  // woven grain + fuzz
  const rand = makeRng(772);
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = `rgba(15,10,6,${0.05 + (y % 8 === 0 ? 0.05 : 0)})`;
    ctx.fillRect(0, y, W, 1.4);
  }
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,215,0.09)' : 'rgba(40,20,10,0.10)';
    ctx.fillRect(rand() * W, rand() * H, 2 + rand() * 5, 1.5);
  }
  // soft edge vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 640);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(30,12,6,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  return canvas;
}

/** Rich walnut grain used for the desk / credenza tops. */
function paintWalnut(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = makeRng(9001);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#6d4227');
  g.addColorStop(0.3, '#7b4b2c');
  g.addColorStop(0.55, '#643a22');
  g.addColorStop(0.8, '#784729');
  g.addColorStop(1, '#693e25');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // Adjacent fibers follow the same figure along the long edge.
  for (let i = 0; i < 108; i += 1) {
    const y0 = i * 4.8 + rand() * 2;
    const amp = 5 + 3 * Math.sin(y0 * 0.035);
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(40,20,9,0.35)' : 'rgba(226,170,110,0.22)';
    ctx.lineWidth = 0.45 + rand() * 1.15;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = y0 + Math.sin(x * 0.012 + y0 * 0.018) * amp + Math.sin(x * 0.031 + y0 * 0.026) * amp * 0.35;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  woodGrain(ctx, 0, 0, 512, 512, rand, '#2e170b', '#dba36b', 70, true);
  // knot
  const kx = 388;
  const ky = 172;
  for (let r = 22; r > 2; r -= 3.5) {
    ctx.strokeStyle = `rgba(38,18,8,${0.24 + (22 - r) * 0.015})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(kx, ky, r * 0.95, r * 0.54, 0.08, 0, TAU);
    ctx.stroke();
  }
  return canvas;
}

/** The hero CRT display: a chunky mint pixel penguin + terminal boot text. */
function paintCrtScreen(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(640, 448);
  const W = 640;
  const H = 448;
  // phosphor backdrop
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.46, 40, W * 0.5, H * 0.5, 430);
  bg.addColorStop(0, '#0c2a20');
  bg.addColorStop(0.55, '#071b15');
  bg.addColorStop(1, '#030b08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // faint pixel grid
  ctx.fillStyle = 'rgba(110,240,185,0.045)';
  for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 1);
  for (let x = 0; x < W; x += 8) ctx.fillRect(x, 0, 1, H);

  // top bar
  ctx.fillStyle = '#173f31';
  ctx.fillRect(18, 14, W - 36, 34);
  ctx.fillStyle = '#7df4c0';
  ctx.font = '700 20px "Courier New", Courier, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('MINT SHELL  v0.9.2', 32, 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('64K RAM  OK', W - 30, 32);
  ctx.fillStyle = '#f08a3c';
  ctx.fillRect(468, 25, 10, 10);
  ctx.fillStyle = '#7df4c0';
  ctx.fillRect(484, 25, 10, 10);

  // sparkle pixels around the penguin
  const sparkles: Array<[number, number, number, string]> = [
    [24, 96, 10, '#ffd27a'], [338, 86, 8, '#7df4c0'], [352, 260, 10, '#f08a3c'],
    [22, 274, 8, '#7df4c0'], [326, 378, 8, '#ffd27a'], [44, 374, 6, '#f08a3c'],
    [300, 150, 6, '#f7a8c4'], [62, 198, 6, '#7df4c0'],
  ];
  for (const [sx, sy, ss, col] of sparkles) {
    ctx.fillStyle = col;
    ctx.fillRect(sx - ss, sy, ss * 2, ss);
    ctx.fillRect(sx, sy - ss, ss, ss * 2);
  }

  // pixel penguin
  const grid = [
    '..........DDDDDD..........',
    '........DDKKKKKKDD........',
    '.......DKKKKKKKKKKD.......',
    '......DKKKWWKKWWKKKD......',
    '......DKKWWWWWWWWKKD......',
    '......DKKWWWWWWWWKKD......',
    '......DKKWWWWWWWWKKD......',
    '......DKKWWWWWWWWKKD......',
    '......DKKWWBBBBWWKKD......',
    '.......DKBBBBBBBBKD.......',
    '......DKKKBBBBBBKKKD......',
    '.....DMKKKKBBBBKKKKMD.....',
    '....DMMKKWWWHHWWWKKMMD....',
    '...DMMKKWWWHHHHWWWKKMMD...',
    '..DMMKKWWWHHHHHHWWWKKMMD..',
    '..DMKKKWWWHHHHHHWWWKKKMD..',
    '..DMKKKWWWHHHHHHWWWKKKMD..',
    '...DMKKWWWHHHHHHWWWKKMD...',
    '....DKKKWWWHHHHWWWKKKD....',
    '.....DKKKWWWWWWWWKKKD.....',
    '....FFFFFFDKKKKDFFFFFF....',
    '...FFFFFFFFDDDDFFFFFFFF...',
    '....FFFFFF......FFFFFF....',
  ];
  const pal: Record<string, string> = {
    D: '#1d7c5c',
    K: '#0a241c',
    M: '#35b988',
    W: '#7ff5c2',
    H: '#d3fff0',
    B: '#ffd27a',
    F: '#f5b84d',
  };
  const cell = 12;
  const gx = 32;
  const gy = 94;
  // soft phosphor bloom
  ctx.save();
  ctx.shadowColor = 'rgba(110,245,190,0.75)';
  ctx.shadowBlur = 16;
  for (let r = 0; r < grid.length; r += 1) {
    const row = grid[r] ?? '';
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c] ?? '.';
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(gx + c * cell, gy + r * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.restore();
  // crisp pixel eyes + glints
  ctx.fillStyle = '#061712';
  ctx.fillRect(gx + 9.7 * cell, gy + 5.1 * cell, 1.7 * cell, 1.9 * cell);
  ctx.fillRect(gx + 14.6 * cell, gy + 5.1 * cell, 1.7 * cell, 1.9 * cell);
  ctx.fillStyle = '#effff9';
  ctx.fillRect(gx + 10.1 * cell, gy + 5.4 * cell, 0.6 * cell, 0.6 * cell);
  ctx.fillRect(gx + 15.0 * cell, gy + 5.4 * cell, 0.6 * cell, 0.6 * cell);
  // belly shine pixels
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(gx + 11 * cell, gy + 13 * cell, cell, cell);
  ctx.fillRect(gx + 12 * cell, gy + 13 * cell, cell, cell);

  // caption under penguin
  ctx.textAlign = 'center';
  ctx.fillStyle = '#173f31';
  ctx.fillRect(62, 386, 258, 30);
  ctx.fillStyle = '#7df4c0';
  ctx.font = '700 19px "Courier New", Courier, monospace';
  ctx.fillText('TUX  ·  LOCAL  ·  OPEN', 191, 402);

  // right-hand terminal pane
  const px = 362;
  ctx.fillStyle = '#0b2019';
  ctx.fillRect(px, 68, 258, 348);
  ctx.strokeStyle = '#1d5a46';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, 69, 256, 346);
  ctx.fillStyle = '#163a2f';
  ctx.fillRect(px, 68, 258, 28);
  ctx.fillStyle = '#a9ffe0';
  ctx.font = '700 16px "Courier New", Courier, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('tty1 — mint@workshop', px + 10, 83);
  const lines: Array<[string, string]> = [
    ['$ ./mint --boot', '#ffd27a'],
    ['[ ok ] 64K memory', '#7df4c0'],
    ['[ ok ] phosphor', '#7df4c0'],
    ['[ ok ] floppy A:', '#7df4c0'],
    ['[ ok ] floppy B:', '#7df4c0'],
    ['[ ok ] penguin.sys', '#7df4c0'],
    ['[ .. ] coffee', '#ff9a5a'],
    ['> welcome, wanderer', '#c9fff0'],
  ];
  ctx.font = '700 18px "Courier New", Courier, monospace';
  let ly = 120;
  for (const [text, col] of lines) {
    ctx.fillStyle = col;
    ctx.fillText(text, px + 12, ly);
    ly += 28;
  }
  // blinking block cursor (static in texture)
  ctx.fillStyle = '#7df4c0';
  ctx.fillRect(px + 12, ly - 4, 12, 20);

  // bottom hint strip
  ctx.fillStyle = '#102c23';
  ctx.fillRect(18, 420, W - 36, 20);
  ctx.fillStyle = '#57b696';
  ctx.font = '700 13px "Courier New", Courier, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('F1 HELP', 28, 431);
  ctx.fillText('F2 FILES', 118, 431);
  ctx.fillText('ESC MENU', 214, 431);
  ctx.textAlign = 'right';
  ctx.fillText('MINTVISION 60Hz', W - 28, 431);

  // scanlines + glass vignette
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
  const vg = ctx.createRadialGradient(W / 2, H / 2, 190, W / 2, H / 2, 430);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.78, 'rgba(0,0,0,0.16)');
  vg.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  // A soft window glint follows the convex upper rim.
  ctx.strokeStyle = 'rgba(220,255,247,0.13)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 68);
  ctx.quadraticCurveTo(32, 19, 158, 22);
  ctx.stroke();
  // glass reflection streak
  const rg = ctx.createLinearGradient(40, 20, 260, 240);
  rg.addColorStop(0, 'rgba(200,255,235,0.10)');
  rg.addColorStop(0.5, 'rgba(200,255,235,0.02)');
  rg.addColorStop(1, 'rgba(200,255,235,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.ellipse(190, 130, 150, 70, -0.5, 0, TAU);
  ctx.fill();
  return canvas;
}

/** Sunset view through the big workshop window. */
function paintWindowView(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(640, 480);
  const W = 640;
  const H = 480;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#4d447f');
  sky.addColorStop(0.24, '#8f4f85');
  sky.addColorStop(0.46, '#e06a68');
  sky.addColorStop(0.66, '#ff9a57');
  sky.addColorStop(0.84, '#ffc66c');
  sky.addColorStop(1, '#ffe09a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // sun halo + disc
  const sx = 250;
  const sy = 322;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 250);
  halo.addColorStop(0, 'rgba(255,246,205,0.95)');
  halo.addColorStop(0.25, 'rgba(255,210,120,0.62)');
  halo.addColorStop(0.6, 'rgba(255,150,95,0.22)');
  halo.addColorStop(1, 'rgba(255,150,95,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff2bc';
  ctx.beginPath();
  ctx.arc(sx, sy, 62, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffe08e';
  ctx.beginPath();
  ctx.arc(sx + 8, sy - 6, 48, 0, TAU);
  ctx.fill();
  // cloud bands
  const clouds: Array<[number, number, number, number, string, number]> = [
    [120, 118, 150, 22, 'rgba(255,168,142,0.55)', 0.3],
    [420, 86, 180, 24, 'rgba(255,186,150,0.45)', -0.2],
    [520, 170, 130, 18, 'rgba(255,208,165,0.55)', 0.2],
    [90, 214, 110, 14, 'rgba(255,214,170,0.55)', 0.1],
    [340, 164, 160, 16, 'rgba(255,196,160,0.45)', -0.1],
    [490, 250, 95, 12, 'rgba(255,232,190,0.6)', 0.05],
    [172, 286, 82, 10, 'rgba(255,238,205,0.6)', 0.0],
  ];
  for (const [cx, cy, rw, rh, col, rot] of clouds) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rw * 0.35, -rh * 0.7, rw * 0.5, rh * 0.9, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-rw * 0.4, rh * 0.4, rw * 0.55, rh * 0.7, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // birds
  ctx.strokeStyle = 'rgba(60,34,64,0.8)';
  ctx.lineWidth = 3;
  for (const [bx, by, bs] of [[430, 150, 14], [462, 132, 10], [388, 116, 8], [150, 90, 9], [175, 80, 7]] as const) {
    ctx.beginPath();
    ctx.moveTo(bx - bs, by);
    ctx.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.7, bx, by);
    ctx.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.7, bx + bs, by);
    ctx.stroke();
  }
  // far hills
  ctx.fillStyle = '#8b4a78';
  ctx.beginPath();
  ctx.moveTo(0, 372);
  for (let x = 0; x <= W; x += 32) {
    ctx.lineTo(x, 372 - Math.sin(x * 0.011 + 1) * 28 - Math.sin(x * 0.03) * 8);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3d6c';
  ctx.beginPath();
  ctx.moveTo(0, 398);
  for (let x = 0; x <= W; x += 28) {
    ctx.lineTo(x, 398 - Math.sin(x * 0.016 + 3) * 22 - Math.sin(x * 0.041 + 1) * 6);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // water / river shimmer
  ctx.fillStyle = '#3d6e78';
  ctx.fillRect(0, 420, W, 60);
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = `rgba(255,214,140,${0.5 - i * 0.025})`;
    ctx.fillRect(sx - 70 - i * 5 + (i % 3) * 12, 424 + i * 3, 140 + i * 10 - (i % 3) * 24, 2.6);
  }
  // distant town silhouettes
  const rand = makeRng(5521);
  ctx.fillStyle = '#3b2c4c';
  let hx = 0;
  while (hx < W) {
    const hw = 18 + rand() * 34;
    const hh = 12 + rand() * 34;
    const base = 424;
    ctx.fillRect(hx, base - hh, hw, hh + 10);
    if (rand() > 0.55) {
      ctx.beginPath();
      ctx.moveTo(hx - 4, base - hh);
      ctx.lineTo(hx + hw * 0.5, base - hh - 14 - rand() * 10);
      ctx.lineTo(hx + hw + 4, base - hh);
      ctx.closePath();
      ctx.fill();
    }
    if (rand() > 0.35) {
      // warm lit windows
      ctx.fillStyle = '#ffd27a';
      for (let k = 0; k < 3; k += 1) {
        if (rand() > 0.4) ctx.fillRect(hx + 4 + rand() * (hw - 10), base - hh + 5 + rand() * Math.max(4, hh - 12), 4, 5);
      }
      ctx.fillStyle = '#3b2c4c';
    }
    hx += hw + rand() * 8;
  }
  // foreground leafy silhouettes at corners
  ctx.fillStyle = '#243c42';
  for (const [fx, fy, fr] of [[0, 430, 60], [40, 470, 54], [W, 440, 64], [W - 46, 476, 50], [300, 486, 40]] as const) {
    ctx.beginPath();
    ctx.ellipse(fx, fy, fr, fr * 0.8, 0, 0, TAU);
    ctx.fill();
  }
  return canvas;
}

/** Framed retro screen-print poster for the left wall. */
function paintPoster(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(512, 640);
  const W = 512;
  const H = 640;
  ctx.fillStyle = '#f2e3c4';
  ctx.fillRect(0, 0, W, H);
  // sun disc
  ctx.fillStyle = '#e9662a';
  ctx.beginPath();
  ctx.arc(W / 2, 300, 182, 0, TAU);
  ctx.fill();
  // stripe bands across sun
  ctx.fillStyle = '#2a7a7b';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(0, 330 + i * 26, W, 10 + i * 2);
  ctx.fillStyle = '#f2e3c4';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(0, 340 + i * 26, W, 3);
  // hills
  ctx.fillStyle = '#1e4e52';
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.quadraticCurveTo(120, 420, 240, 500);
  ctx.quadraticCurveTo(370, 408, 512, 494);
  ctx.lineTo(512, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();
  // little pixel penguin sitting on the hill
  const px = 356;
  const py = 492;
  ctx.fillStyle = '#0b1d1b';
  ctx.fillRect(px - 34, py - 68, 68, 78);
  ctx.fillRect(px - 22, py - 90, 44, 26);
  ctx.fillStyle = '#7ff5c2';
  ctx.fillRect(px - 20, py - 52, 40, 46);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(px - 8, py - 76, 16, 12);
  ctx.fillRect(px - 24, py + 8, 18, 8);
  ctx.fillRect(px + 6, py + 8, 18, 8);
  ctx.fillStyle = '#0b1d1b';
  ctx.fillRect(px - 12, py - 80, 6, 8);
  ctx.fillRect(px + 6, py - 80, 6, 8);
  // title type
  ctx.fillStyle = '#16393a';
  ctx.textAlign = 'center';
  ctx.font = '900 78px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText('OPEN', W / 2, 94);
  ctx.fillStyle = '#f2e3c4';
  ctx.fillText('WORKSHOP', W / 2, 164);
  ctx.font = '700 22px "Courier New", Courier, monospace';
  ctx.fillStyle = '#f2e3c4';
  ctx.fillText('BUILD  ·  SHARE  ·  TINKER', W / 2, 206);
  ctx.font = '700 20px "Courier New", Courier, monospace';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('EVERY SATURDAY  ·  BRING YOUR OWN SOLDER', W / 2, 598);
  // border
  ctx.strokeStyle = '#16393a';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  // paper grain
  const rand = makeRng(333);
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(60,35,15,0.06)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(rand() * W, rand() * H, 2 + rand() * 4, 2);
  }
  return canvas;
}

/** Soft radial glow used additively in front of the CRT glass. */
function paintGlow(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(130,255,205,0.85)');
  g.addColorStop(0.35, 'rgba(100,245,190,0.42)');
  g.addColorStop(0.7, 'rgba(70,210,165,0.14)');
  g.addColorStop(1, 'rgba(60,200,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}
/* ------------------------------------------------------------------ */
/*  Typography atlases: labels, stickers and keycap legends            */
/* ------------------------------------------------------------------ */

type RectPx = readonly [number, number, number, number];

const LABEL_RECTS = {
  badge: [0, 0, 256, 96],
  model: [256, 0, 256, 96],
  audio: [512, 0, 256, 96],
  serial: [768, 0, 256, 96],
  osc: [0, 128, 256, 128],
  reel: [256, 128, 256, 128],
  valve: [512, 128, 256, 128],
  mint9000: [768, 128, 256, 128],
  plaque: [0, 288, 512, 144],
  fragile: [512, 288, 256, 144],
  sys: [768, 288, 256, 144],
  boot: [0, 448, 256, 144],
  mintos: [256, 448, 256, 144],
  cassette: [512, 448, 256, 144],
  cert: [768, 448, 256, 144],
  schematic: [0, 608, 384, 256],
  note: [384, 608, 256, 256],
  terminalstrip: [640, 608, 384, 128],
  repair: [640, 736, 256, 128],
  postcard: [0, 864, 256, 160],
  wipe: [256, 864, 256, 160],
} as const satisfies Record<string, RectPx>;

type LabelId = keyof typeof LABEL_RECTS;
const LABEL_SIZE = 1024;

function paintLabelAtlas(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(LABEL_SIZE, LABEL_SIZE);
  ctx.textBaseline = 'middle';
  const at = (id: LabelId, draw: (x: number, y: number, w: number, h: number) => void): void => {
    const [x, y, w, h] = LABEL_RECTS[id];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    draw(x, y, w, h);
    ctx.restore();
  };
  const sans = '"Trebuchet MS", "Avenir Next", Arial, sans-serif';
  const mono = '"Courier New", Courier, monospace';
  const serif = 'Georgia, "Times New Roman", serif';
  const center = (text: string, cx: number, cy: number, font: string, fill: string): void => {
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy);
  };
  const border = (w: number, h: number, color: string, inset = 4, lw = 2): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  };
  const barcode = (x0: number, y0: number, w: number, h: number, seed: number): void => {
    const rand = makeRng(seed);
    let x = x0;
    while (x < x0 + w) {
      const bw = 1 + Math.floor(rand() * 3);
      ctx.fillStyle = '#242a28';
      ctx.fillRect(x, y0, bw, h);
      x += bw + 1 + Math.floor(rand() * 3);
    }
  };

  at('badge', (x, y, w, h) => {
    ctx.fillStyle = '#12211e';
    ctx.fillRect(x, y, w, h);
    border(w, h, '#3f8f78', 5, 2);
    ctx.fillStyle = '#7bf0bd';
    ctx.beginPath();
    ctx.arc(34, h / 2, 12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2e5c9';
    ctx.font = `700 39px ${sans}`;
    ctx.textAlign = 'left';
    ctx.fillText('mintvision', 56, h / 2 + 2);
    ctx.fillStyle = '#f08a3c';
    ctx.font = `700 30px ${mono}`;
    ctx.fillText('9', w - 40, h / 2 + 3);
  });
  at('model', (x, y, w, h) => {
    ctx.fillStyle = '#e9dabb';
    ctx.fillRect(x, y, w, h);
    border(w, h, '#8a6a45', 5, 2.5);
    center('MINT 9000', w / 2, 42, `700 40px ${sans}`, '#4a3221');
    center('PERSONAL  SYSTEM', w / 2, 74, `700 14px ${mono}`, '#9a5a30');
  });
  at('audio', (x, y, w, h) => {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#2b3232');
    g.addColorStop(1, '#171d1e');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#c8cdca';
    ctx.fillRect(x + 8, y + 8, w - 16, 2);
    ctx.fillRect(x + 8, y + h - 10, w - 16, 2);
    center('SAXENA AUDIO', w / 2, 42, `700 36px ${sans}`, '#f0e0c2');
    center('HIGH FIDELITY  ·  STEREO', w / 2, 72, `700 14px ${mono}`, '#e58b45');
  });
  at('serial', (x, y, w, h) => {
    ctx.fillStyle = '#c8cbc5';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#727a76';
    ctx.fillRect(x, y, w, 4);
    ctx.fillRect(x, y + h - 4, w, 4);
    ctx.fillStyle = '#2a302e';
    ctx.font = `700 16px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('MODEL 9000 · SER. 64K-1987', 14, 32);
    barcode(14, 48, w - 28, 26, 77);
    ctx.font = `700 11px ${mono}`;
    ctx.fillText('MADE FOR CURIOSITY', 14, 86);
  });
  at('osc', (x, y, w, h) => {
    ctx.fillStyle = '#232f34';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#78f2c0';
    ctx.font = `700 62px ${mono}`;
    ctx.textAlign = 'center';
    ctx.fillText('OSC-7', w / 2, 54);
    center('SIGNAL MONITOR · TRIG', w / 2, 100, `700 15px ${mono}`, '#d9c9a8');
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 3 === 0 ? '#78f2c0' : '#446268';
      ctx.fillRect(24 + i * 18, 14, 2, 10);
    }
  });
  at('reel', (x, y, w, h) => {
    ctx.fillStyle = '#e8d7b5';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d45f28';
    ctx.fillRect(x, y + h - 18, w, 18);
    center('REEL·MATIC', w / 2, 48, `700 42px ${serif}`, '#4a2c1c');
    center('TWO TRACK  ·  TAPE DECK', w / 2, 86, `700 15px ${mono}`, '#7a4a2a');
  });
  at('valve', (x, y, w, h) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#ef7e3a');
    g.addColorStop(1, '#cf5222');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    center('VALVE AMP', w / 2, 50, `700 46px ${sans}`, '#fff0d8');
    center('6L6 · CLASS A · 5W', w / 2, 94, `700 17px ${mono}`, '#ffe2b8');
  });
  at('mint9000', (x, y, w, h) => {
    ctx.fillStyle = '#c69864';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(70,40,20,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    center('MINT 9', w / 2, 50, `700 58px ${sans}`, '#2f2015');
    center('64K · DUAL FLOPPY', w / 2, 94, `700 16px ${mono}`, '#4a2e1b');
  });
  at('plaque', (x, y, w, h) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#d9b05a');
    g.addColorStop(0.45, '#c3953f');
    g.addColorStop(1, '#a97c31');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(60,36,10,0.75)';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    for (const [sx, sy] of [[25, 25], [w - 25, 25], [25, h - 25], [w - 25, h - 25]] as const) {
      ctx.fillStyle = '#7a5a25';
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.55)';
      ctx.beginPath();
      ctx.arc(sx - 1.5, sy - 1.5, 2, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(255,236,190,0.55)';
    ctx.shadowOffsetY = 1.5;
    center("THE WORKSHOP", w / 2, 62, `700 56px ${serif}`, '#3a2610');
    ctx.restore();
    center('EST. 2026  ·  OPEN SOURCE  ·  BUILT WITH MINT', w / 2, 108, `700 17px ${mono}`, '#4a3216');
  });
  at('fragile', (x, y, w, h) => {
    ctx.fillStyle = '#bf8f5e';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7e5632';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    center('FRAGILE', w / 2, 58, `700 54px ${sans}`, '#8f2f1c');
    center('HANDLE WITH CARE', w / 2, 98, `700 18px ${mono}`, '#4a2c14');
    // up arrows
    ctx.fillStyle = '#8f2f1c';
    for (const ax of [44, w - 44]) {
      ctx.beginPath();
      ctx.moveTo(ax, 108);
      ctx.lineTo(ax + 12, 124);
      ctx.lineTo(ax + 4, 124);
      ctx.lineTo(ax + 4, 134);
      ctx.lineTo(ax - 4, 134);
      ctx.lineTo(ax - 4, 124);
      ctx.lineTo(ax - 12, 124);
      ctx.closePath();
      ctx.fill();
    }
  });
  at('sys', (x, y, w, h) => {
    ctx.fillStyle = '#e86c2b';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f6ecd6';
    ctx.fillRect(10, 10, w - 20, 32);
    ctx.fillStyle = '#6d3413';
    ctx.font = `700 16px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('MINT OS · DISK 2', 20, 27);
    ctx.fillStyle = '#fff0d8';
    ctx.font = `italic 700 54px ${serif}`;
    ctx.fillText('SYS 3.1', 24, 92);
    ctx.strokeStyle = 'rgba(255,240,220,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(24, 112 + i * 9);
      ctx.lineTo(w - 30, 112 + i * 9);
      ctx.stroke();
    }
  });
  at('boot', (x, y, w, h) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#8df3c4');
    g.addColorStop(1, '#5cd6a1');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#174a38';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    center('BOOT DISK', w / 2, 56, `700 48px ${sans}`, '#10382b');
    center('MINT OS  ·  64K', w / 2, 98, `700 18px ${mono}`, '#1c5742');
    center('KEEP AWAY FROM MAGNETS', w / 2, 124, `700 11px ${mono}`, '#2b6a52');
  });
  at('mintos', (x, y, w, h) => {
    ctx.fillStyle = '#f2e7d0';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#2f8080';
    ctx.fillRect(x, y, w, 22);
    ctx.fillStyle = '#f2e7d0';
    ctx.font = `700 14px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('64K · PERSONAL SOFTWARE', 12, 12);
    ctx.fillStyle = '#3a2a1f';
    ctx.font = `italic 700 50px ${serif}`;
    ctx.fillText('MINT OS', 18, 66);
    ctx.strokeStyle = '#c59a64';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(20, 98 + i * 12);
      ctx.lineTo(w - 26, 98 + i * 12);
      ctx.stroke();
    }
  });
  at('cassette', (x, y, w, h) => {
    ctx.fillStyle = '#f5ecd8';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#e36a2b';
    ctx.fillRect(x, y, w, 16);
    ctx.fillStyle = '#27767a';
    ctx.fillRect(x, y + h - 14, w, 14);
    ctx.fillStyle = '#2c241d';
    ctx.font = `italic 700 44px ${serif}`;
    ctx.textAlign = 'left';
    ctx.fillText('Mixtape 01', 18, 56);
    ctx.font = `700 15px ${mono}`;
    ctx.fillText('SIDE A · 45 MIN · TAKE A BREAK', 18, 90);
    ctx.strokeStyle = '#2c241d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 110);
    ctx.lineTo(w - 30, 110);
    ctx.moveTo(18, 122);
    ctx.lineTo(w - 80, 122);
    ctx.stroke();
  });
  at('cert', (x, y, w, h) => {
    ctx.fillStyle = '#f4ead4';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2a7477';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(15, 15, w - 30, h - 30);
    center('CERTIFICATE', w / 2, 38, `700 27px ${serif}`, '#1f595c');
    center('OPEN SOURCE', w / 2, 68, `700 25px ${sans}`, '#2c241d');
    center('CHAMPION', w / 2, 96, `700 25px ${sans}`, '#2c241d');
    ctx.fillStyle = '#e47a3a';
    ctx.beginPath();
    ctx.arc(w - 56, 108, 17, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f4ead4';
    ctx.beginPath();
    ctx.arc(w - 56, 108, 8, 0, TAU);
    ctx.fill();
  });
  at('schematic', (x, y, w, h) => {
    ctx.fillStyle = '#123c48';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(150,215,215,0.18)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= w; gx += 24) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy <= h; gy += 24) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#d8efe2';
    ctx.fillStyle = '#d8efe2';
    ctx.lineWidth = 3;
    const box = (bx: number, by: number, bw: number, bh: number, label: string): void => {
      ctx.fillStyle = '#123c48';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#d8efe2';
      ctx.font = `700 16px ${mono}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1);
    };
    box(24, 36, 92, 52, 'CRT');
    box(152, 36, 92, 52, 'CPU');
    box(270, 30, 86, 64, 'PSU');
    box(60, 140, 112, 48, 'KEYBD');
    box(206, 140, 100, 48, 'FLOPPY');
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(116, 62);
    ctx.lineTo(152, 62);
    ctx.moveTo(244, 62);
    ctx.lineTo(270, 62);
    ctx.moveTo(172, 88);
    ctx.lineTo(172, 118);
    ctx.lineTo(116, 118);
    ctx.lineTo(116, 140);
    ctx.moveTo(190, 118);
    ctx.lineTo(256, 118);
    ctx.lineTo(256, 140);
    ctx.stroke();
    ctx.fillStyle = '#78f2c0';
    ctx.font = `700 13px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('RGB+SYNC', 28, 26);
    ctx.fillText('+5V / +12V', 274, 18);
    ctx.fillStyle = '#ffd27a';
    ctx.fillText('CLK · DATA', 178, 30);
    ctx.strokeStyle = '#78f2c0';
    ctx.strokeRect(20, 212, 344, 30);
    ctx.fillStyle = '#d8efe2';
    ctx.font = `700 15px ${mono}`;
    ctx.fillText('MINT-9000  ·  REV C', 30, 228);
  });
  at('note', (x, y, w, h) => {
    ctx.fillStyle = '#f3d568';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#e7c24f';
    ctx.fillRect(x, y, w, 16);
    ctx.fillStyle = '#2e2a22';
    ctx.font = `italic 700 34px ${serif}`;
    ctx.textAlign = 'left';
    ctx.fillText('to do:', 24, 62);
    ctx.strokeStyle = '#51452d';
    ctx.lineWidth = 3;
    const lines = [110, 150, 190, 230];
    for (let i = 0; i < lines.length; i += 1) {
      const ly = lines[i] ?? 110;
      ctx.beginPath();
      ctx.moveTo(24, ly);
      ctx.lineTo(w - 44 - i * 16, ly);
      ctx.stroke();
    }
    ctx.fillStyle = '#e06428';
    ctx.beginPath();
    ctx.arc(30, 110, 6, 0, TAU);
    ctx.fill();
    // little orange heart
    ctx.save();
    ctx.translate(w - 48, h - 42);
    ctx.fillStyle = '#e06428';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-26, -6, -18, -24, 0, -10);
    ctx.bezierCurveTo(18, -24, 26, -6, 0, 12);
    ctx.fill();
    ctx.restore();
  });
  at('terminalstrip', (x, y, w, h) => {
    ctx.fillStyle = '#11231f';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2c6e58';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#7bf0bd';
    ctx.font = `700 52px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('MINT·NET', 22, 52);
    ctx.fillStyle = '#e8b05a';
    ctx.font = `700 17px ${mono}`;
    ctx.fillText('LOCAL AREA NETWORK · 1987', 24, 98);
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i === 1 ? '#e9702e' : '#2f7c60';
      ctx.fillRect(w - 34 - i * 18, 30, 10, 10);
    }
  });
  at('repair', (x, y, w, h) => {
    ctx.fillStyle = '#f0e2c6';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d85f28';
    ctx.fillRect(x, y, w, 30);
    ctx.fillStyle = '#fff0d8';
    ctx.font = `700 18px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('REPAIR TICKET', 14, 15);
    ctx.fillStyle = '#3c2d22';
    ctx.font = `700 28px ${mono}`;
    ctx.fillText('#009 · CRT', 14, 60);
    ctx.font = `700 16px ${mono}`;
    ctx.fillText('caps: bulge!', 14, 92);
    ctx.fillText('mint glow: A+', 14, 114);
  });
  at('postcard', (x, y, w, h) => {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#4d467f');
    g.addColorStop(0.5, '#e06a68');
    g.addColorStop(1, '#ffc66c');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffdf9a';
    ctx.beginPath();
    ctx.arc(162, 112, 34, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2c4a52';
    ctx.beginPath();
    ctx.moveTo(0, 138);
    ctx.quadraticCurveTo(60, 104, 120, 132);
    ctx.quadraticCurveTo(190, 112, 256, 136);
    ctx.lineTo(256, 160);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff1d6';
    ctx.font = `italic 700 26px ${serif}`;
    ctx.textAlign = 'center';
    ctx.fillText('greetings from', 80, 46);
    ctx.font = `700 21px ${mono}`;
    ctx.fillText('THE WORKSHOP', 84, 76);
  });
  at('wipe', (x, y, w, h) => {
    ctx.fillStyle = '#eadcc0';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#2e7a7c';
    ctx.fillRect(x, y, w, 34);
    ctx.fillStyle = '#f4ead4';
    ctx.font = `700 20px ${mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('CLEAN TERMINAL WIPE', 14, 17);
    ctx.fillStyle = '#4a3a2c';
    ctx.font = `italic 700 30px ${serif}`;
    ctx.fillText('do not use on glass', 20, 74);
    ctx.fillText('(please) — remember', 40, 112);
    ctx.strokeStyle = '#4a3a2c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(20, 132 + i * 12);
      ctx.lineTo(w - 24, 132 + i * 12);
      ctx.stroke();
    }
  });
  return canvas;
}

/* ----------------------------- stickers --------------------------- */

const STICKER_SIZE = 1024;
const STICKER_CELL = 256;
const STICKER_IDS = [
  'foss',
  'penguin',
  'mint',
  'opensource',
  'localhost',
  '404',
  'gnu',
  'nocloud',
  'sudo',
  'offline',
  'terminal',
  'eightbit',
  'code',
  'kernel',
  'pixelclub',
  'rewind',
] as const;
type StickerId = (typeof STICKER_IDS)[number];

function paintStickerAtlas(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(STICKER_SIZE, STICKER_SIZE);
  const mono = '"Courier New", Courier, monospace';
  const sans = '"Trebuchet MS", "Avenir Next", Arial, sans-serif';
  const center = (text: string, cx: number, cy: number, font: string, fill: string): void => {
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy);
  };
  const outsideStroke = (draw: () => void, color: string, lw: number): void => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = lw + 8;
    draw();
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    draw();
    ctx.stroke();
    ctx.restore();
  };

  STICKER_IDS.forEach((id, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    ctx.save();
    ctx.translate(col * STICKER_CELL + 128, row * STICKER_CELL + 128);
    switch (id) {
      case 'foss': {
        ctx.fillStyle = '#f1e2c2';
        ctx.beginPath();
        ctx.arc(0, 0, 112, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 16;
        ctx.strokeStyle = '#e9672a';
        ctx.stroke();
        center('FOSS', 0, 2, `800 78px ${sans}`, '#16393a');
        center('★ ★ ★', 0, 58, `700 24px ${mono}`, '#2c7d7c');
        break;
      }
      case 'penguin': {
        ctx.fillStyle = '#ffffff';
        roundRectPath(ctx, -112, -112, 224, 224, 38);
        ctx.fill();
        ctx.fillStyle = '#79efc0';
        roundRectPath(ctx, -104, -104, 208, 208, 32);
        ctx.fill();
        // pixel penguin
        ctx.fillStyle = '#0f3b2c';
        ctx.fillRect(-36, -66, 72, 96);
        ctx.fillRect(-26, -88, 52, 28);
        ctx.fillRect(-46, -24, 18, 62);
        ctx.fillRect(28, -24, 18, 62);
        ctx.fillStyle = '#f2fff8';
        ctx.fillRect(-20, -58, 40, 58);
        ctx.fillRect(-52, -72, 18, 26);
        ctx.fillRect(34, -72, 18, 26);
        ctx.fillStyle = '#0f3b2c';
        ctx.fillRect(-12, -62, 8, 12);
        ctx.fillRect(4, -62, 8, 12);
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(-10, -44, 20, 12);
        ctx.fillRect(-30, 38, 24, 12);
        ctx.fillRect(6, 38, 24, 12);
        center('PENGUIN CLUB', 0, 82, `700 22px ${mono}`, '#0f3b2c');
        break;
      }
      case 'mint': {
        ctx.fillStyle = '#0f3d2e';
        roundRectPath(ctx, -120, -92, 240, 184, 34);
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#79efc0';
        ctx.stroke();
        center('MINT', 0, -10, `800 88px ${sans}`, '#8dffce');
        center('OPEN SOURCE OS', 0, 52, `700 21px ${mono}`, '#f1e2c2');
        break;
      }
      case 'opensource': {
        ctx.fillStyle = '#f08a3c';
        roundRectPath(ctx, -116, -104, 232, 208, 30);
        ctx.fill();
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#1a4a4c';
        ctx.stroke();
        center('OPEN', 0, -36, `800 64px ${sans}`, '#143b3d');
        center('SOURCE', 0, 26, `800 50px ${sans}`, '#fff0d8');
        center('{ BUILD · SHARE }', 0, 76, `700 21px ${mono}`, '#143b3d');
        break;
      }
      case 'localhost': {
        ctx.fillStyle = '#e9e0cb';
        ctx.beginPath();
        ctx.arc(0, 0, 114, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#1c2426';
        ctx.stroke();
        center('LOCALHOST', 0, -22, `700 42px ${mono}`, '#1c2426');
        center('127.0.0.1', 0, 24, `700 38px ${mono}`, '#e05f26');
        center(':8080', 0, 66, `700 22px ${mono}`, '#247274');
        break;
      }
      case '404': {
        ctx.fillStyle = '#f4e5c8';
        roundRectPath(ctx, -108, -88, 216, 176, 34);
        ctx.fill();
        ctx.lineWidth = 12;
        ctx.strokeStyle = '#d9582a';
        ctx.stroke();
        center('404', 0, -8, `800 96px ${sans}`, '#d9582a');
        center('NOT FOUND · STILL HOME', 0, 56, `700 14px ${mono}`, '#1d3e40');
        break;
      }
      case 'gnu': {
        ctx.fillStyle = '#edb649';
        ctx.beginPath();
        ctx.arc(0, 0, 112, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 12;
        ctx.strokeStyle = '#2b2117';
        ctx.stroke();
        center('GNU', 0, -18, `800 86px ${sans}`, '#2b2117');
        center('/ LINUX', 0, 44, `700 34px ${mono}`, '#2b2117');
        center('& EVERYTHING FREE', 0, 82, `700 15px ${mono}`, '#5c3c16');
        break;
      }
      case 'nocloud': {
        ctx.fillStyle = '#2a6f75';
        roundRectPath(ctx, -118, -98, 236, 196, 30);
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#f2e3c8';
        ctx.stroke();
        // little cloud with slash
        ctx.strokeStyle = '#f2e3c8';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(-16, -52, 15, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(2, -66, 18, Math.PI, TAU);
        ctx.arc(22, -52, 14, Math.PI * 1.3, Math.PI * 0.5);
        ctx.closePath();
        ctx.stroke();
        ctx.strokeStyle = '#ef7434';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-34, -36);
        ctx.lineTo(36, -82);
        ctx.stroke();
        center('NO CLOUD', 0, 10, `800 46px ${sans}`, '#fff0d8');
        center('JUST LOCAL', 0, 52, `700 24px ${mono}`, '#ffd27a');
        break;
      }
      case 'sudo': {
        ctx.fillStyle = '#121a1c';
        roundRectPath(ctx, -118, -86, 236, 172, 24);
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#79efc0';
        ctx.stroke();
        center('$ sudo', 0, -18, `700 66px ${mono}`, '#ef7d38');
        center('make install', 0, 42, `700 32px ${mono}`, '#8dffce');
        break;
      }
      case 'offline': {
        ctx.fillStyle = '#f1e0bf';
        roundRectPath(ctx, -114, -108, 228, 216, 28);
        ctx.fill();
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#e4672b';
        ctx.stroke();
        ctx.strokeStyle = '#1e595c';
        ctx.lineWidth = 9;
        for (let r = 1; r <= 3; r += 1) {
          ctx.beginPath();
          ctx.arc(0, -52, r * 24, Math.PI * 1.25, Math.PI * 1.75);
          ctx.stroke();
        }
        ctx.fillStyle = '#1e595c';
        ctx.beginPath();
        ctx.arc(0, -46, 8, 0, TAU);
        ctx.fill();
        center('OFFLINE CLUB', 0, 42, `800 34px ${sans}`, '#1e3f42');
        center('EST. 2026', 0, 78, `700 20px ${mono}`, '#c45525');
        break;
      }
      case 'terminal': {
        ctx.fillStyle = '#0e1716';
        roundRectPath(ctx, -104, -104, 208, 208, 30);
        ctx.fill();
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#79efc0';
        ctx.stroke();
        center('>_', 0, -6, `700 100px ${mono}`, '#8dffce');
        center('MINT SH', 0, 66, `700 22px ${mono}`, '#ffd27a');
        break;
      }
      case 'eightbit': {
        ctx.fillStyle = '#e3642b';
        ctx.beginPath();
        ctx.arc(0, 0, 112, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 12;
        ctx.strokeStyle = '#f4e6ca';
        ctx.stroke();
        center('8-BIT', 0, -16, `800 78px ${sans}`, '#fff0d8');
        center('OR BUST', 0, 44, `700 30px ${mono}`, '#ffe2b8');
        break;
      }
      case 'code': {
        ctx.fillStyle = '#31624c';
        roundRectPath(ctx, -110, -96, 220, 192, 28);
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#f4e6ca';
        ctx.stroke();
        center('{ }', 0, -24, `700 82px ${mono}`, '#f4e6ca');
        center('</>', 0, 40, `700 48px ${mono}`, '#ffb057');
        center('VIEW SOURCE', 0, 80, `700 20px ${mono}`, '#8dffce');
        break;
      }
      case 'kernel': {
        ctx.fillStyle = '#efe0c2';
        roundRectPath(ctx, -116, -82, 232, 164, 26);
        ctx.fill();
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#183a3c';
        ctx.stroke();
        center('KERNEL', 0, -18, `800 55px ${sans}`, '#183a3c');
        center('6.9', 0, 28, `800 46px ${mono}`, '#e3642b');
        center('HACK THE PLANET', 0, 62, `700 14px ${mono}`, '#34565a');
        break;
      }
      case 'pixelclub': {
        ctx.fillStyle = '#f4e4c6';
        roundRectPath(ctx, -112, -112, 224, 224, 36);
        ctx.fill();
        ctx.lineWidth = 12;
        ctx.strokeStyle = '#e4672b';
        ctx.stroke();
        // pixel heart
        const px = 16;
        const heart = ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000'];
        for (let r = 0; r < heart.length; r += 1) {
          const rowStr = heart[r] ?? '';
          for (let c = 0; c < rowStr.length; c += 1) {
            if (rowStr[c] === '1') {
              ctx.fillStyle = '#e4672b';
              ctx.fillRect(-64 + c * px, -88 + r * px, px + 0.5, px + 0.5);
            }
          }
        }
        center('PIXEL CLUB', 0, 54, `800 35px ${sans}`, '#1b484a');
        center('MAKE THINGS', 0, 86, `700 19px ${mono}`, '#c45525');
        break;
      }
      case 'rewind': {
        ctx.fillStyle = '#5a3524';
        roundRectPath(ctx, -118, -92, 236, 184, 22);
        ctx.fill();
        ctx.fillStyle = '#e5682c';
        ctx.fillRect(-118, 58, 236, 10);
        ctx.fillRect(-118, 74, 236, 6);
        center('BE KIND', 0, -34, `800 50px ${sans}`, '#f7e7c8');
        center('REWIND', 0, 14, `800 50px ${sans}`, '#ffcf7a');
        ctx.fillStyle = '#f7e7c8';
        ctx.beginPath();
        ctx.moveTo(-84, 48);
        ctx.lineTo(-84, 28);
        ctx.lineTo(-62, 38);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-62, 48);
        ctx.lineTo(-62, 28);
        ctx.lineTo(-40, 38);
        ctx.closePath();
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  });
  void outsideStroke;
  return canvas;
}

/* --------------------------- keycap atlas -------------------------- */

type KeyStyle = 'cream' | 'tan' | 'brown' | 'orange';
interface KeyDef {
  w: number;
  label?: string;
  style?: KeyStyle;
  gap?: boolean;
}

const KEY_ROWS: readonly (readonly KeyDef[])[] = [
  [
    { w: 1.5, label: 'ESC', style: 'orange' },
    { w: 0.5, gap: true },
    { w: 1, label: 'F1', style: 'brown' },
    { w: 1, label: 'F2', style: 'brown' },
    { w: 1, label: 'F3', style: 'brown' },
    { w: 1, label: 'F4', style: 'brown' },
    { w: 0.5, gap: true },
    { w: 1, label: 'F5', style: 'brown' },
    { w: 1, label: 'F6', style: 'brown' },
    { w: 1, label: 'F7', style: 'brown' },
    { w: 1, label: 'F8', style: 'brown' },
    { w: 0.5, gap: true },
    { w: 1, label: 'PRT', style: 'brown' },
    { w: 1, label: 'DEL', style: 'brown' },
    { w: 1, label: 'PWR', style: 'brown' },
  ],
  [
    { w: 1, label: '~' },
    { w: 1, label: '1' },
    { w: 1, label: '2' },
    { w: 1, label: '3' },
    { w: 1, label: '4' },
    { w: 1, label: '5' },
    { w: 1, label: '6' },
    { w: 1, label: '7' },
    { w: 1, label: '8' },
    { w: 1, label: '9' },
    { w: 1, label: '0' },
    { w: 1, label: '-' },
    { w: 1, label: '=' },
    { w: 1, label: 'BKSP', style: 'tan' },
  ],
  [
    { w: 1.25, label: 'TAB', style: 'tan' },
    { w: 1, label: 'Q' },
    { w: 1, label: 'W' },
    { w: 1, label: 'E' },
    { w: 1, label: 'R' },
    { w: 1, label: 'T' },
    { w: 1, label: 'Y' },
    { w: 1, label: 'U' },
    { w: 1, label: 'I' },
    { w: 1, label: 'O' },
    { w: 1, label: 'P' },
    { w: 1, label: '[' },
    { w: 1, label: ']' },
    { w: 0.75, label: '\\', style: 'tan' },
  ],
  [
    { w: 1.75, label: 'CAPS', style: 'tan' },
    { w: 1, label: 'A' },
    { w: 1, label: 'S' },
    { w: 1, label: 'D' },
    { w: 1, label: 'F' },
    { w: 1, label: 'G' },
    { w: 1, label: 'H' },
    { w: 1, label: 'J' },
    { w: 1, label: 'K' },
    { w: 1, label: 'L' },
    { w: 1, label: ';' },
    { w: 1, label: "'" },
    { w: 1.25, label: 'ENTER', style: 'tan' },
  ],
  [
    { w: 2, label: 'SHIFT', style: 'tan' },
    { w: 1, label: 'Z' },
    { w: 1, label: 'X' },
    { w: 1, label: 'C' },
    { w: 1, label: 'V' },
    { w: 1, label: 'B' },
    { w: 1, label: 'N' },
    { w: 1, label: 'M' },
    { w: 1, label: ',' },
    { w: 1, label: '.' },
    { w: 1, label: '/' },
    { w: 2, label: 'SHIFT', style: 'tan' },
  ],
  [
    { w: 1.25, label: 'CTRL', style: 'tan' },
    { w: 1.25, label: 'ALT', style: 'tan' },
    { w: 6.5, label: '', style: 'tan' },
    { w: 1.25, label: 'ALT', style: 'tan' },
    { w: 1.25, label: 'FN', style: 'tan' },
    { w: 1.25, label: 'MENU', style: 'tan' },
    { w: 1.25, label: 'CTRL', style: 'tan' },
  ],
];

const KEY_STYLE_BG: Record<KeyStyle, string> = {
  cream: '#eadfca',
  tan: '#cdbb9d',
  brown: '#5f5348',
  orange: '#e8682a',
};
const KEY_STYLE_FG: Record<KeyStyle, string> = {
  cream: '#3d2f24',
  tan: '#33281f',
  brown: '#f2e4cc',
  orange: '#fff2de',
};

/** 1024x512 atlas, 16 cols x 8 rows of 64px cells. Rows match KEY_ROWS. */
function paintKeyAtlas(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(1024, 512);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  KEY_ROWS.forEach((row, r) => {
    row.forEach((key, c) => {
      if (key.gap) return;
      const x = c * 64;
      const y = r * 64;
      const style = key.style ?? 'cream';
      const bg = KEY_STYLE_BG[style];
      const fg = KEY_STYLE_FG[style];
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, 64, 64);
      // top-left sheen + bottom-right shade to echo the sculpted cap
      const g = ctx.createLinearGradient(x, y, x + 64, y + 64);
      g.addColorStop(0, 'rgba(255,250,235,0.24)');
      g.addColorStop(0.45, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(30,18,8,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 64, 64);
      ctx.strokeStyle = 'rgba(40,26,14,0.20)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, 60, 60);
      const label = key.label ?? '';
      if (label.length === 0) return;
      let fontPx = 42;
      if (label.length === 2) fontPx = 34;
      else if (label.length === 3) fontPx = 25;
      else if (label.length >= 4) fontPx = 19;
      if (label === 'ESC') fontPx = 36;
      ctx.font = `800 ${fontPx}px "Trebuchet MS", "Avenir Next", Arial, sans-serif`;
      ctx.fillStyle = 'rgba(255,246,230,0.35)';
      if (style === 'cream' || style === 'tan') {
        ctx.fillText(label, x + 32, y + 34.5);
        ctx.fillStyle = fg;
        ctx.fillText(label, x + 32, y + 33);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillText(label, x + 32, y + 34.5);
        ctx.fillStyle = fg;
        ctx.fillText(label, x + 32, y + 33);
      }
    });
  });
  return canvas;
}
/* ================================================================== */
/*  BUILD                                                              */
/* ================================================================== */

export function buildWorkshop(parent: THREE.Group): void | ((timeSeconds: number) => void) {
  /* ------------------------------ textures ------------------------- */

  const texFloor = toTexture(paintFloor(), { repeat: true, aniso: 8 });
  texFloor.repeat.set(26 / 8, 20 / 8);
  const texBricks = toTexture(paintBricks(), { repeat: true, aniso: 8 });
  const texWalnut = toTexture(paintWalnut(), { aniso: 8 });
  const texRug = toTexture(paintRug(), { aniso: 8 });
  const texScreen = toTexture(paintCrtScreen(), { aniso: 8 });
  const texWindow = toTexture(paintWindowView(), { aniso: 4 });
  const texPoster = toTexture(paintPoster(), { aniso: 4 });
  const texLabels = toTexture(paintLabelAtlas(), { aniso: 8 });
  const texStickers = toTexture(paintStickerAtlas(), { aniso: 8 });
  const texKeys = toTexture(paintKeyAtlas(), { aniso: 8 });
  texKeys.magFilter = THREE.LinearFilter;
  texKeys.minFilter = THREE.LinearMipmapLinearFilter;
  const texGlow = toTexture(paintGlow());
  const texGangaArt = createGangaArtTexture();
  const texPegboard = createPegboardTexture();
  const texFightClubPoster = createFightClubPosterTexture();
  const texMrRobotPoster = createMrRobotPosterTexture();

  /* -------------------- procedural PBR maps ------------------------ */
  const paintFloorRoughness = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(512, 512);
    const rand = makeRng(2187);
    ctx.fillStyle = 'rgb(162,162,162)'; // ~0.64 satin honey-oak
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const offset = (r % 2) * 64 + (r % 3) * 21;
      for (let x = -offset; x < 512; x += 128) {
        const v = 148 + Math.floor(rand() * 34); // 0.58 - 0.71 per plank
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 128, rowH);
        // grain roughness streaks
        for (let k = 0; k < 12; k += 1) {
          const gv = v + Math.floor((rand() - 0.5) * 32);
          ctx.fillStyle = `rgba(${gv},${gv},${gv},0.45)`;
          ctx.fillRect(x, y + rand() * rowH, 128, 1 + rand() * 2.5);
        }
        // matte butt joint
        ctx.fillStyle = 'rgb(240,240,240)';
        ctx.fillRect(x, y, 2, rowH);
      }
      // matte long seam
      ctx.fillStyle = 'rgb(242,242,242)';
      ctx.fillRect(0, y, 512, 2.5);
    }
    return canvas;
  };

  const paintFloorBump = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(512, 512);
    const rand = makeRng(3187);
    ctx.fillStyle = 'rgb(185,185,185)';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const offset = (r % 2) * 64 + (r % 3) * 21;
      for (let x = -offset; x < 512; x += 128) {
        const v = 172 + Math.floor(rand() * 28);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 128, rowH);
        for (let k = 0; k < 10; k += 1) {
          const gv = 152 + Math.floor(rand() * 44);
          ctx.fillStyle = `rgba(${gv},${gv},${gv},0.35)`;
          ctx.fillRect(x, y + rand() * rowH, 128, 1 + rand() * 1.6);
        }
        ctx.fillStyle = 'rgb(45,45,45)';
        ctx.fillRect(x, y, 2.2, rowH);
      }
      ctx.fillStyle = 'rgb(38,38,38)';
      ctx.fillRect(0, y, 512, 2.6);
    }
    return canvas;
  };

  const paintBricksRoughness = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(512, 512);
    const rand = makeRng(4409);
    // Dead-matte weathered mortar & brick range: 0.88 - 0.97
    ctx.fillStyle = 'rgb(246,246,246)';
    ctx.fillRect(0, 0, 512, 512);
    const bw = 128;
    const bh = 50;
    for (let row = 0; row < 11; row += 1) {
      const y = row * bh - 6;
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 5; col += 1) {
        const x = col * bw + off;
        const v = 224 + Math.floor(rand() * 20); // 0.88 - 0.957
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        roundRectPath(ctx, x + 3, y + 3, bw - 6, bh - 6, 5);
        ctx.fill();
        for (let k = 0; k < 4; k += 1) {
          const bv = 220 + Math.floor(rand() * 28);
          ctx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
          ctx.beginPath();
          ctx.ellipse(x + 16 + rand() * (bw - 32), y + 12 + rand() * (bh - 24), 10 + rand() * 20, 4 + rand() * 8, rand(), 0, TAU);
          ctx.fill();
        }
      }
    }
    return canvas;
  };

  const paintBricksBump = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(512, 512);
    const rand = makeRng(4421);
    ctx.fillStyle = 'rgb(42,42,42)'; // recessed mortar
    ctx.fillRect(0, 0, 512, 512);
    const bw = 128;
    const bh = 50;
    for (let row = 0; row < 11; row += 1) {
      const y = row * bh - 6;
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 5; col += 1) {
        const x = col * bw + off;
        const v = 186 + Math.floor(rand() * 44);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        roundRectPath(ctx, x + 3.5, y + 3.5, bw - 7, bh - 7, 5);
        ctx.fill();
        // masonry speckle
        for (let k = 0; k < 12; k += 1) {
          const sv = 140 + Math.floor(rand() * 90);
          ctx.fillStyle = `rgba(${sv},${sv},${sv},0.28)`;
          ctx.fillRect(x + 8 + rand() * (bw - 16), y + 6 + rand() * (bh - 12), 4 + rand() * 10, 2 + rand() * 5);
        }
      }
    }
    return canvas;
  };

  const paintWalnutRoughness = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(512, 512);
    const rand = makeRng(9011);
    ctx.fillStyle = 'rgb(108,108,108)'; // ~0.42 satin oiled walnut
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 140; i += 1) {
      const y = i * 3.7 + rand() * 2;
      const v = 86 + Math.floor(rand() * 48); // 0.34 - 0.52
      ctx.fillStyle = `rgba(${v},${v},${v},0.48)`;
      ctx.fillRect(0, y, 512, 1.2 + rand() * 2.2);
    }
    return canvas;
  };

  const paintWalnutBump = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(512, 512);
    const rand = makeRng(9029);
    ctx.fillStyle = 'rgb(148,148,148)';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 160; i += 1) {
      const y = i * 3.2 + rand() * 2;
      const v = 110 + Math.floor(rand() * 76);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.42)`;
      ctx.lineWidth = 0.6 + rand() * 1.4;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 24) {
        const yy = y + Math.sin(x * 0.015 + y * 0.02) * 3.5;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    return canvas;
  };

  const paintBrushedMetalBump = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(256, 256);
    const rand = makeRng(7331);
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 380; i += 1) {
      const v = 92 + Math.floor(rand() * 76);
      ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      const y = rand() * 256;
      ctx.fillRect(0, y, 256, 0.7 + rand() * 1.2);
    }
    return canvas;
  };

  const paintPlinthRoughness = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(256, 256);
    const rand = makeRng(6123);
    // Slightly damp mineral plinth base (0.58 - 0.80) vs dead-matte walls (0.88 - 0.96)
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgb(206,206,206)'); // drier top
    g.addColorStop(0.55, 'rgb(176,176,176)');
    g.addColorStop(1, 'rgb(142,142,142)'); // damper ground-hugging lower band
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i += 1) {
      const v = 132 + Math.floor(rand() * 78);
      ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
      ctx.beginPath();
      ctx.ellipse(rand() * 256, rand() * 256, 8 + rand() * 22, 4 + rand() * 12, rand(), 0, TAU);
      ctx.fill();
    }
    return canvas;
  };

  const paintRugBump = (): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = 'rgb(112,112,112)';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgb(196,196,196)' : 'rgb(74,74,74)';
      ctx.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = 'rgba(220,220,220,0.28)';
      ctx.fillRect(x, 0, 2, 256);
    }
    return canvas;
  };

  const texFloorRough = toLinearTexture(paintFloorRoughness(), { repeat: true, aniso: 8 });
  texFloorRough.repeat.set(26 / 8, 20 / 8);
  const texFloorBump = toLinearTexture(paintFloorBump(), { repeat: true, aniso: 8 });
  texFloorBump.repeat.set(26 / 8, 20 / 8);
  const texBricksRough = toLinearTexture(paintBricksRoughness(), { repeat: true, aniso: 8 });
  const texBricksBump = toLinearTexture(paintBricksBump(), { repeat: true, aniso: 8 });
  const texWalnutRough = toLinearTexture(paintWalnutRoughness(), { aniso: 8 });
  const texWalnutBump = toLinearTexture(paintWalnutBump(), { aniso: 8 });
  const texBrushedBump = toLinearTexture(paintBrushedMetalBump(), { repeat: true, aniso: 4 });
  texBrushedBump.repeat.set(2, 2);
  const texPlinthRough = toLinearTexture(paintPlinthRoughness(), { repeat: true, aniso: 4 });
  texPlinthRough.repeat.set(4, 1);
  const texRugBump = toLinearTexture(paintRugBump(), { repeat: true, aniso: 4 });
  texRugBump.repeat.set(6, 4.5);

  /* ------------------------------ materials ------------------------ */

  type MatSpec = [color: number, roughness?: number, metalness?: number];
  const std = (color: number, roughness = 0.86, metalness = 0): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const basic = (color: number): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ color, toneMapped: false });

  const solidSpecs = {
    // architecture & wood (dead-matte plaster/walls 0.88-0.96, metalness 0.0)
    tealDeep: [0x1b5458, 0.94, 0.0],
    cream: [0xefe2c8, 0.9, 0.0],
    creamShade: [0xd4c09c, 0.92, 0.0],
    woodDark: [0x3f2416, 0.62, 0.0],
    woodMid: [0x6b4128, 0.56, 0.0],
    woodLight: [0x8c5c38, 0.52, 0.0],
    // metals (crisp metallic anisotropy look: metalness 0.68-0.88, roughness 0.26-0.44)
    brass: [0xd3a24a, 0.28, 0.84],
    brassDark: [0x88622b, 0.4, 0.74],
    copper: [0xc17c4e, 0.3, 0.82],
    steel: [0xafb6b5, 0.26, 0.88],
    steelDark: [0x626c70, 0.38, 0.76],
    chrome: [0xe0e3de, 0.14, 0.94],
    // plastics, painted enamel, cast iron & gear
    ivory: [0xe9dbba, 0.56],
    ivoryBright: [0xf5ecd8, 0.48],
    ivoryShade: [0xcbb994, 0.64],
    orange: [0xe6662a, 0.34, 0.06],
    orangeDeep: [0xb6491c, 0.38, 0.06],
    orangeLight: [0xf28b42, 0.36, 0.05],
    charcoal: [0x232a2c, 0.58, 0.18],
    slate: [0x354044, 0.66, 0.06],
    gunmetal: [0x4d595d, 0.44, 0.68],
    black: [0x121618, 0.78, 0.04],
    mint: [0x77eebd, 0.36, 0.05],
    tealPaint: [0x2e7e7e, 0.42, 0.06],
    // books, paper, soft goods
    terracotta: [0xc2643b, 0.88],
    terraDark: [0x8c4427, 0.92],
    leafDark: [0x2c5a40, 0.72],
    leafMid: [0x4a8550, 0.68],
    leafLight: [0x80b25f, 0.64],
    leafOlive: [0x6e904b, 0.68],
    stem: [0x4c6a3b, 0.8],
    fabricCream: [0xe7d7b5, 0.97],
    fabricRust: [0xb64f2f, 0.96],
    fabricTeal: [0x225d61, 0.96],
    fabricMustard: [0xd39b3d, 0.95],
    paperCream: [0xf2e5ca, 0.9],
    cardboard: [0xb88a5b, 0.94],
    cardboardDark: [0x906944, 0.94],
    tape: [0xd9bf8f, 0.86],
    bookRed: [0x993c2d, 0.78],
    bookMustard: [0xd39a3b, 0.78],
    bookNavy: [0x2f4a68, 0.78],
    bookForest: [0x3a6852, 0.78],
    bookTeal: [0x2c7b7f, 0.76],
    bookCream: [0xe2d1ae, 0.82],
    bookPlum: [0x5c3a56, 0.8],
    cork: [0xb98d5c, 0.94],
    corkDark: [0x8d6a44, 0.95],
    basket: [0xb38a55, 0.94],
    basketDark: [0x7d5a35, 0.95],
    // keycaps
    keyCream: [0xeadfca, 0.5],
    keyTan: [0xcdbb9d, 0.52],
    keyBrown: [0x5f5348, 0.56],
    keyOrange: [0xe8682a, 0.4],
    // critters & accents
    catOrange: [0xd98646, 0.88],
    catDark: [0xa95c30, 0.9],
    catCream: [0xf3e4ca, 0.9],
    catPink: [0xd98b86, 0.8],
    duckYellow: [0xf5c644, 0.45],
    rubberGreen: [0x4d9a58, 0.84],
    // emissive solids (unlit)
    glowMint: [0x8bffd2, 0.3],
    glowAmber: [0xffb35a, 0.3],
    glowWarm: [0xffd58e, 0.3],
    glowRed: [0xff6848, 0.3],
  } as const satisfies Record<string, MatSpec>;

  const materials: Record<string, THREE.Material> = {};
  const BRUSHED_METALS = new Set(['brass', 'brassDark', 'copper', 'steel', 'steelDark', 'gunmetal']);
  const CLEARCOAT_ENAMELS = new Set(['orange', 'orangeDeep', 'orangeLight']);
  for (const [key, spec] of Object.entries(solidSpecs)) {
    const [color, roughness, metalness] = spec as MatSpec;
    if (key.startsWith('glow')) {
      materials[key] = basic(color);
    } else if (BRUSHED_METALS.has(key)) {
      materials[key] = new THREE.MeshPhysicalMaterial({
        color,
        roughness: roughness ?? 0.32,
        metalness: metalness ?? 0.82,
        bumpMap: texBrushedBump ?? null,
        bumpScale: 0.008,
        anisotropy: 0.42,
        anisotropyRotation: 0.12,
        envMapIntensity: 1.25,
      });
    } else if (CLEARCOAT_ENAMELS.has(key)) {
      materials[key] = new THREE.MeshPhysicalMaterial({
        color,
        roughness: roughness ?? 0.36,
        metalness: metalness ?? 0.06,
        clearcoat: 0.65,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.1,
      });
    } else {
      materials[key] = std(color, roughness ?? 0.86, metalness ?? 0);
    }
  }
  materials['plinthStoneMat'] = new THREE.MeshStandardMaterial({
    color: 0x354044,
    roughness: 1.0,
    roughnessMap: texPlinthRough ?? null,
    metalness: 0.04,
    envMapIntensity: 0.9,
  });
  materials['floorMat'] = new THREE.MeshStandardMaterial({
    map: texFloor,
    roughness: 1.0,
    roughnessMap: texFloorRough ?? null,
    bumpMap: texFloorBump ?? null,
    bumpScale: 0.024,
    metalness: 0.02,
  });
  materials['brickMat'] = new THREE.MeshStandardMaterial({
    map: texBricks,
    roughness: 1.0,
    roughnessMap: texBricksRough ?? null,
    bumpMap: texBricksBump ?? null,
    bumpScale: 0.036,
    metalness: 0.0,
  });
  materials['walnutTopMat'] = new THREE.MeshPhysicalMaterial({
    map: texWalnut,
    roughness: 1.0,
    roughnessMap: texWalnutRough ?? null,
    bumpMap: texWalnutBump ?? null,
    bumpScale: 0.012,
    metalness: 0.02,
    clearcoat: 0.28,
    clearcoatRoughness: 0.34,
    envMapIntensity: 1.05,
  });
  materials['rugMat'] = new THREE.MeshStandardMaterial({
    map: texRug,
    roughness: 0.96,
    metalness: 0.0,
    bumpMap: texRugBump ?? null,
    bumpScale: 0.018,
  });
  materials['windowGlassMat'] = new THREE.MeshPhysicalMaterial({
    color: 0xffe8c8,
    roughness: 0.06,
    metalness: 0.0,
    ior: 1.5,
    reflectivity: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    envMapIntensity: 1.65,
  });
  materials['crtGlassMat'] = new THREE.MeshPhysicalMaterial({
    color: 0xdffef2,
    roughness: 0.08,
    metalness: 0.0,
    ior: 1.52,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    envMapIntensity: 1.45,
  });
  materials['screenMat'] = new THREE.MeshBasicMaterial({ map: texScreen, toneMapped: false });
  materials['windowMat'] = new THREE.MeshBasicMaterial({ map: texWindow, toneMapped: false });
  materials['posterMat'] = new THREE.MeshStandardMaterial({
    map: texPoster,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials['gangaArtMat'] = new THREE.MeshStandardMaterial({
    map: texGangaArt,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials['fightClubPosterMat'] = new THREE.MeshStandardMaterial({
    map: texFightClubPoster,
    roughness: 0.72,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials['mrRobotPosterMat'] = new THREE.MeshStandardMaterial({
    map: texMrRobotPoster,
    roughness: 0.68,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials['pegboardMat'] = new THREE.MeshStandardMaterial({
    map: texPegboard,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials['labelMat'] = new THREE.MeshStandardMaterial({ map: texLabels, roughness: 0.52, metalness: 0.06 });
  materials['stickerMat'] = new THREE.MeshStandardMaterial({
    map: texStickers,
    roughness: 0.55,
    metalness: 0.02,
    alphaTest: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  materials['keyMat'] = new THREE.MeshStandardMaterial({ map: texKeys, roughness: 0.5 });
  materials['glowMat'] = new THREE.MeshBasicMaterial({
    map: texGlow,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  type MatName = keyof typeof materials;
  const M = materials as Record<MatName, THREE.Material>;

  /* --------------------------- bucket builder ---------------------- */

  interface Part {
    geo: THREE.BufferGeometry;
    matrix: THREE.Matrix4;
  }
  interface Bucket {
    mat: THREE.Material;
    parts: Part[];
    cast: boolean;
    receive: boolean;
  }
  const buckets = new Map<MatName, Bucket>();
  const NO_CAST = new Set<MatName>([
    'floorMat', 'brickMat', 'walnutTopMat', 'rugMat', 'screenMat', 'windowMat',
    'windowGlassMat', 'crtGlassMat',
    'posterMat', 'gangaArtMat', 'fightClubPosterMat', 'mrRobotPosterMat',
    'pegboardMat', 'labelMat', 'stickerMat', 'keyMat', 'glowMat',
    'glowMint', 'glowAmber', 'glowWarm', 'glowRed',
  ]);
  const NO_RECEIVE = new Set<MatName>([
    'screenMat', 'windowMat', 'windowGlassMat', 'crtGlassMat',
    'glowMat', 'glowMint', 'glowAmber', 'glowWarm', 'glowRed',
  ]);

  function bucketFor(mat: MatName): Bucket {
    let b = buckets.get(mat);
    if (!b) {
      b = { mat: M[mat]!, parts: [], cast: !NO_CAST.has(mat), receive: !NO_RECEIVE.has(mat) };
      buckets.set(mat, b);
    }
    return b;
  }

  let baseMatrix = new THREE.Matrix4();
  const baseStack: THREE.Matrix4[] = [];
  const _pos = new THREE.Vector3();
  const _scl = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _eul = new THREE.Euler();
  const _m1 = new THREE.Matrix4();

  function localMatrix(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
    _pos.set(x, y, z);
    _eul.set(rx, ry, rz);
    _quat.setFromEuler(_eul);
    _scl.set(sx, sy, sz);
    return new THREE.Matrix4().compose(_pos, _quat, _scl);
  }

  /** Add a geometry under `mat`, transformed relative to the current base. */
  function push(
    mat: MatName,
    geo: THREE.BufferGeometry,
    x = 0, y = 0, z = 0,
    rx = 0, ry = 0, rz = 0,
    sx = 1, sy = sx, sz = sx,
  ): void {
    const local = localMatrix(x, y, z, rx, ry, rz, sx, sy, sz);
    _m1.multiplyMatrices(baseMatrix, local);
    bucketFor(mat).parts.push({ geo, matrix: _m1.clone() });
  }

  function withBase(
    x: number, y: number, z: number, rx: number, ry: number, rz: number,
    fn: () => void,
  ): void {
    baseStack.push(baseMatrix.clone());
    baseMatrix.multiply(localMatrix(x, y, z, rx, ry, rz));
    fn();
    const prev = baseStack.pop();
    if (prev) baseMatrix.copy(prev);
  }

  /** Run fn with local -Y aimed at `target` (lamp head, spouts, hanging things). */
  function withAimed(pos: readonly [number, number, number], target: readonly [number, number, number], fn: () => void): void {
    baseStack.push(baseMatrix.clone());
    const from = new THREE.Vector3(pos[0], pos[1], pos[2]);
    const to = new THREE.Vector3(target[0], target[1], target[2]);
    const dir = to.sub(from).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    _m1.compose(from, q, new THREE.Vector3(1, 1, 1));
    baseMatrix.multiply(_m1);
    fn();
    const prev = baseStack.pop();
    if (prev) baseMatrix.copy(prev);
  }

  /* primitive shorthands (positions are centres of primitives) */
  const box = (mat: MatName, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    push(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
  };
  const rbox = (mat: MatName, w: number, h: number, d: number, r: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const rr = Math.max(0.002, Math.min(r, w * 0.49, h * 0.49, d * 0.49));
    push(mat, new RoundedBoxGeometry(w, h, d, 2, rr), x, y, z, rx, ry, rz);
  };
  const cyl = (mat: MatName, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 14, rx = 0, ry = 0, rz = 0): void => {
    push(mat, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, rx, ry, rz);
  };
  const cone = (mat: MatName, r: number, h: number, x: number, y: number, z: number, seg = 12, rx = 0, ry = 0, rz = 0): void => {
    push(mat, new THREE.ConeGeometry(r, h, seg), x, y, z, rx, ry, rz);
  };
  const sph = (mat: MatName, r: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, ws = 14, hs = 10): void => {
    push(mat, new THREE.SphereGeometry(r, ws, hs), x, y, z, 0, 0, 0, sx, sy, sz);
  };
  const tor = (mat: MatName, R: number, r: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, arc = TAU): void => {
    push(mat, new THREE.TorusGeometry(R, r, 9, 26, arc), x, y, z, rx, ry, rz);
  };
  const lathe = (mat: MatName, profile: ReadonlyArray<readonly [number, number]>, x: number, y: number, z: number, seg = 20): void => {
    const pts = profile.map(([px, py]) => new THREE.Vector2(Math.max(0.0001, px), py));
    push(mat, new THREE.LatheGeometry(pts, seg), x, y, z);
  };
  const tubeGeo = (pts: ReadonlyArray<readonly [number, number, number]>, radius: number, segs = 36, closed = false, radial = 6): THREE.TubeGeometry => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz)), closed, 'catmullrom', 0.5);
    return new THREE.TubeGeometry(curve, segs, radius, radial, closed);
  };
  const tube = (mat: MatName, pts: ReadonlyArray<readonly [number, number, number]>, radius: number, segs = 36, closed = false): void => {
    push(mat, tubeGeo(pts, radius, segs, closed));
  };
  const cylBetween = (mat: MatName, a: readonly [number, number, number], b: readonly [number, number, number], radius: number, seg = 10): void => {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    _m1.compose(mid, q, new THREE.Vector3(1, 1, 1));
    const world = new THREE.Matrix4().multiplyMatrices(baseMatrix, _m1);
    bucketFor(mat).parts.push({ geo: new THREE.CylinderGeometry(radius, radius, len, seg), matrix: world });
  };

  /** Planar label/badge pulled from the label atlas. */
  function label(id: LabelId, w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    const g = new THREE.PlaneGeometry(w, h);
    remapUV(g, LABEL_RECTS[id], 1.5, LABEL_SIZE, LABEL_SIZE);
    push('labelMat', g, x, y, z, rx, ry, rz);
  }
  /** Sticker cut from the sticker atlas (alpha-tested, square cell). */
  function sticker(id: StickerId, size: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    const idx = STICKER_IDS.indexOf(id);
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const g = new THREE.PlaneGeometry(size, size);
    remapUV(g, [col * STICKER_CELL, row * STICKER_CELL, STICKER_CELL, STICKER_CELL], 3, STICKER_SIZE, STICKER_SIZE);
    push('stickerMat', g, x, y, z, rx, ry, rz);
  }

  /* ------------------------------ LEDs ----------------------------- */

  interface LedDef {
    x: number; y: number; z: number;
    r: number; g: number; b: number;
    mode: 0 | 1 | 2 | 3; // steady, blink, breath, busy-chase
    speed: number;
    phase: number;
    sx: number; sy: number; sz: number;
  }
  const leds: LedDef[] = [];
  const _col = new THREE.Color();
  function addLed(
    x: number, y: number, z: number,
    color: number,
    sx = 0.055, sy = 0.055, sz = 0.04,
    mode: 0 | 1 | 2 | 3 = 1, speed = 3, phase = 0,
  ): void {
    _col.set(color);
    leds.push({ x, y, z, r: _col.r, g: _col.g, b: _col.b, mode, speed, phase, sx, sy, sz });
  }

  /* ------------------------- shared helpers ------------------------ */

  function remapUV(geo: THREE.BufferGeometry, rect: RectPx, pad: number, atlasW: number, atlasH: number): void {
    const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
    if (!uv) return;
    const [rx, ry, rw, rh] = rect;
    const u0 = (rx + pad) / atlasW;
    const u1 = (rx + rw - pad) / atlasW;
    const vTop = 1 - (ry + pad) / atlasH;
    const vBottom = 1 - (ry + rh - pad) / atlasH;
    for (let i = 0; i < uv.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, u0 + u * (u1 - u0), vBottom + v * (vTop - vBottom));
    }
    uv.needsUpdate = true;
  }
  /* ================================================================ */
  /*  1. PLINTH, FLOOR, RUG                                            */
  /* ================================================================ */

  // layered cutaway base: damp mineral stone footing, walnut skirt, brass reveal line
  box('plinthStoneMat', 26, 0.28, 20, 0, 0.14, 0);
  box('charcoal', 25.92, 0.06, 19.92, 0, 0.03, 0);
  box('brass', 26.05, 0.035, 20.05, 0, 0.292, 0);
  box('woodDark', 26.04, 0.24, 20.04, 0, 0.425, 0);
  box('brassDark', 26.07, 0.03, 20.07, 0, 0.552, 0);
  // stone strata chips along the cut faces for a handcrafted cross-section
  const strataRand = makeRng(514);
  for (let i = 0; i < 26; i += 1) {
    const sx = -12.3 + i * 0.98 + (strataRand() - 0.5) * 0.3;
    const sw = 0.3 + strataRand() * 0.5;
    box(i % 2 === 0 ? 'gunmetal' : 'plinthStoneMat', sw, 0.05 + strataRand() * 0.07, 0.032, sx, 0.08 + strataRand() * 0.13, 10.018);
    box(i % 2 === 0 ? 'plinthStoneMat' : 'gunmetal', 0.032, 0.05 + strataRand() * 0.07, sw, 13.018, 0.08 + strataRand() * 0.13, -9.3 + i * 0.73);
  }
  // brass corner guards
  for (const cx of [-12.86, 12.86]) {
    for (const cz of [-9.86, 9.86]) {
      box('brass', 0.2, 0.3, 0.2, cx, 0.41, cz);
      sph('brassDark', 0.045, cx, 0.41, cz + (cz > 0 ? 0.1 : -0.1), 1, 1, 0.4);
    }
  }
  // front plaque + base stickers
  label('plaque', 2.3, 0.52, -6.4, 0.335, 10.032);
  sticker('mint', 0.42, 1.4, 0.34, 10.032, 0, 0, 0.03);
  sticker('opensource', 0.44, 2.0, 0.33, 10.032, 0, 0, -0.04);
  sticker('404', 0.38, 4.9, 0.26, 10.032, 0, 0, 0.05);
  sticker('terminal', 0.42, 13.032, 0.34, 1.8, 0, Math.PI / 2, 0);
  sticker('penguin', 0.42, 13.032, 0.33, 2.45, 0, Math.PI / 2, 0.03);

  // floor boards
  const floorGeo = new THREE.PlaneGeometry(26, 20);
  push('floorMat', floorGeo, 0, FLOOR + 0.003, 0, -Math.PI / 2, 0, 0);

  // kilim rug with fringe
  rbox('creamShade', 9.86, 0.035, 7.26, 0.02, 0.5, FLOOR + 0.016, -0.9);
  push('rugMat', roundedPlateGeometry(9.72, 7.1, 0.32), 0.5, FLOOR + 0.039, -0.9, -Math.PI / 2, 0, 0);
  for (let i = 0; i < 48; i += 1) {
    const fz = -4.42 + i * 0.15;
    box('cream', 0.16, 0.014, 0.045, 0.5 - 4.93, FLOOR + 0.016, fz, 0, (i % 3 - 1) * 0.12, 0);
    box('cream', 0.16, 0.014, 0.045, 0.5 + 4.93, FLOOR + 0.016, fz, 0, (1 - i % 3) * 0.12, 0);
  }

  /* ================================================================ */
  /*  2. TEAL CUTAWAY WALLS, SUNSET WINDOW                             */
  /* ================================================================ */

  const wallMidY = (FLOOR + WALL_H) * 0.5;
  const wallHt = WALL_H - FLOOR;

  // wall bodies
  box('tealDeep', 26, wallHt, 0.5, 0, wallMidY, -9.75);
  box('tealDeep', 0.5, wallHt, 20, -12.75, wallMidY, 0);
  // cream cutaway caps (top + open ends) + clean steel drip/parapet edge trims
  box('cream', 26.08, 0.14, 0.64, 0, WALL_H + 0.03, -9.75);
  box('cream', 0.64, 0.14, 20.08, -12.75, WALL_H + 0.03, 0);
  box('steelDark', 26.12, 0.038, 0.06, 0, WALL_H - 0.055, -9.42);
  box('steelDark', 0.06, 0.038, 20.12, -12.42, WALL_H - 0.055, 0);
  box('brassDark', 26.14, 0.025, 0.7, 0, WALL_H + 0.112, -9.75);
  box('brassDark', 0.7, 0.025, 20.14, -12.75, WALL_H + 0.112, 0);
  box('cream', 0.16, wallHt + 0.02, 0.66, 13.0, wallMidY, -9.75);
  box('cream', 0.66, wallHt + 0.02, 0.16, -12.75, wallMidY, 10.0);
  // inset teal reveal on the caps
  box('tealPaint', 0.03, 0.05, 0.5, 13.095, WALL_H - 0.35, -9.75);
  box('tealPaint', 0.5, 0.05, 0.03, -12.75, WALL_H - 0.35, 10.095);
  // baseboards
  box('cream', 25.2, 0.46, 0.11, 0.15, FLOOR + 0.23, -9.44);
  box('woodDark', 25.22, 0.07, 0.15, 0.15, FLOOR + 0.485, -9.42);
  box('cream', 0.11, 0.46, 7.7, -12.44, FLOOR + 0.23, 6.15);
  box('woodDark', 0.15, 0.07, 7.72, -12.42, FLOOR + 0.485, 6.15);

  // painted brick faces (single merged draw)
  {
    const bw = 26;
    const bh = wallHt;
    const back = new THREE.PlaneGeometry(bw, bh);
    const uvB = back.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvB.count; i += 1) {
      uvB.setXY(i, (uvB.getX(i) * bw) / 4, ((uvB.getY(i) * bh) + FLOOR) / 4);
    }
    push('brickMat', back, 0, wallMidY, -9.494);

    const lw = 20;
    const left = new THREE.PlaneGeometry(lw, bh);
    const uvL = left.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvL.count; i += 1) {
      uvL.setXY(i, (uvL.getX(i) * lw + 10) / 4, ((uvL.getY(i) * bh) + FLOOR) / 4);
    }
    push('brickMat', left, -12.494, wallMidY, 0, 0, Math.PI / 2, 0);
  }

  /* ---------------------------- window ----------------------------- */

  const WIN_X = -8.25;
  const WIN_Y = 7.12;
  const WIN_W = 4.3;
  const WIN_H = 3.4;
  // Recessed sunset backdrop inside deepened reveal
  push('windowMat', new THREE.PlaneGeometry(WIN_W, WIN_H), WIN_X, WIN_Y, -9.476);
  // Clearcoated physical glazing catching golden-hour sky reflections cleanly
  push('windowGlassMat', new THREE.PlaneGeometry(WIN_W - 0.02, WIN_H - 0.02), WIN_X, WIN_Y, -9.375);

  // frame: header, jambs, sill, apron, deepened reveal cheeks, mullions
  box('cream', 5.05, 0.23, 0.44, WIN_X, WIN_Y + WIN_H / 2 + 0.105, -9.31);
  box('steelDark', 5.14, 0.04, 0.07, WIN_X, WIN_Y + WIN_H / 2 + 0.235, -9.09);
  box('cream', 0.23, WIN_H + 0.02, 0.44, WIN_X - WIN_W / 2 - 0.105, WIN_Y, -9.31);
  box('cream', 0.23, WIN_H + 0.02, 0.44, WIN_X + WIN_W / 2 + 0.105, WIN_Y, -9.31);
  box('woodLight', 5.35, 0.15, 0.64, WIN_X, WIN_Y - WIN_H / 2 - 0.075, -9.2);
  box('woodDark', 5.42, 0.06, 0.7, WIN_X, WIN_Y - WIN_H / 2 - 0.17, -9.19);
  box('cream', 4.95, 0.17, 0.16, WIN_X, WIN_Y - WIN_H / 2 - 0.28, -9.42);
  // inner bead (deepened stepped reveal)
  box('creamShade', WIN_W + 0.04, 0.07, 0.24, WIN_X, WIN_Y + WIN_H / 2 - 0.005, -9.34);
  box('creamShade', 0.07, WIN_H, 0.24, WIN_X - WIN_W / 2 + 0.005, WIN_Y, -9.34);
  box('creamShade', 0.07, WIN_H, 0.24, WIN_X + WIN_W / 2 - 0.005, WIN_Y, -9.34);
  // subtle steel drip/corner brackets on outer header
  for (const bx of [WIN_X - WIN_W / 2 - 0.16, WIN_X + WIN_W / 2 + 0.16]) {
    box('steelDark', 0.12, 0.08, 0.04, bx, WIN_Y + WIN_H / 2 + 0.14, -9.085);
  }
  // mullions
  box('cream', 0.1, WIN_H, 0.2, WIN_X, WIN_Y, -9.34);
  box('cream', WIN_W, 0.1, 0.2, WIN_X, WIN_Y + 0.28, -9.34);
  box('creamShade', 0.05, WIN_H, 0.05, WIN_X + 0.065, WIN_Y, -9.26);
  box('creamShade', WIN_W, 0.05, 0.05, WIN_X, WIN_Y + 0.345, -9.26);
  // latch
  sph('brass', 0.07, WIN_X, WIN_Y + 0.28, -9.25);
  box('brassDark', 0.05, 0.19, 0.04, WIN_X, WIN_Y + 0.2, -9.25);

  // curtain rod + finials
  cyl('brass', 0.055, 0.055, 6.35, WIN_X, WIN_Y + WIN_H / 2 + 0.42, -9.17, 10, 0, 0, Math.PI / 2);
  for (const ex of [WIN_X - 3.2, WIN_X + 3.2]) {
    sph('brass', 0.12, ex, WIN_Y + WIN_H / 2 + 0.42, -9.17);
    box('brassDark', 0.08, 0.08, 0.26, ex - Math.sign(ex - WIN_X) * 0.35, WIN_Y + WIN_H / 2 + 0.42, -9.3);
    // curtain rings
    for (let k = 0; k < 4; k += 1) {
      const rx = WIN_X + (ex - WIN_X) * 0.86 - Math.sign(ex - WIN_X) * k * 0.135;
      tor('brassDark', 0.085, 0.022, rx, WIN_Y + WIN_H / 2 + 0.4, -9.17, 0, 0, 0);
    }
  }
  // folded linen curtain panels on both sides
  for (const side of [-1, 1] as const) {
    const baseX = WIN_X + side * (WIN_W / 2 + 0.26);
    for (let k = 0; k < 4; k += 1) {
      const fx = baseX + (k - 1.5) * 0.125;
      const len = 3.72 - (k % 2) * 0.12;
      cyl('fabricCream', 0.1, 0.135, len, fx, WIN_Y + WIN_H / 2 + 0.36 - len / 2, -9.2 + (k % 2) * 0.05, 10);
    }
    // tie-back in burnt orange
    rbox('fabricRust', 0.62, 0.13, 0.28, 0.06, baseX, 6.9, -9.2);
    sph('brass', 0.06, baseX + side * 0.3, 6.9, -9.05);
  }

  // sill garden: three tiny pots with a cactus, herbs and a trailing pothos
  const sillY = WIN_Y - WIN_H / 2 - 0.075 + 0.075; // top of sill
  // cactus
  lathe('terracotta', [[0.0, 0], [0.16, 0], [0.2, 0.05], [0.22, 0.3], [0.25, 0.32], [0.25, 0.36], [0.2, 0.36], [0.19, 0.32]], -9.72, sillY, -9.2, 14);
  sph('leafMid', 0.17, -9.72, sillY + 0.5, -9.2, 0.95, 1.35, 0.95, 10, 8);
  sph('leafMid', 0.1, -9.87, sillY + 0.48, -9.23, 0.8, 1.1, 0.8, 8, 6);
  sph('leafLight', 0.035, -9.72, sillY + 0.75, -9.2);
  sph('orangeLight', 0.05, -9.73, sillY + 0.78, -9.16);
  // herb pot (ivory)
  lathe('ivoryBright', [[0.0, 0], [0.15, 0], [0.21, 0.25], [0.23, 0.27], [0.23, 0.3], [0.18, 0.3], [0.17, 0.26]], -9.08, sillY, -9.15, 14);
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * TAU;
    const lx = Math.cos(a) * 0.12;
    const lz = Math.sin(a) * 0.1;
    push('leafOlive', new THREE.SphereGeometry(0.13, 8, 6), -9.08 + lx, sillY + 0.47 + (k % 3) * 0.05, -9.15 + lz, a * 0.5, a, 0.7, 0.55, 1.3, 0.32);
  }
  // trailing pothos in teal pot
  lathe('tealPaint', [[0.0, 0], [0.18, 0], [0.24, 0.3], [0.26, 0.32], [0.24, 0.36], [0.2, 0.36], [0.2, 0.3]], -6.42, sillY, -9.16, 14);
  sph('leafMid', 0.24, -6.42, sillY + 0.42, -9.16, 1.2, 0.55, 0.9, 10, 7);
  const vineA: Array<[number, number, number]> = [[-6.42, sillY + 0.42, -9.1], [-6.2, sillY + 0.35, -9.02], [-6.12, sillY + 0.05, -9.0], [-6.25, sillY - 0.4, -8.98], [-6.05, sillY - 0.85, -8.96], [-6.2, sillY - 1.2, -8.95]];
  tube('stem', vineA, 0.025, 24);
  const vineLeafSpots: Array<[number, number, number]> = [[-6.18, 0.32, 0.3], [-6.13, 0.02, -0.5], [-6.24, -0.38, 0.4], [-6.07, -0.8, -0.3], [-6.2, -1.16, 0.2], [-6.38, -0.55, 0.9], [-6.0, -0.1, 0.7]];
  for (const [vx, vy, rot] of vineLeafSpots) {
    push('leafLight', new THREE.SphereGeometry(0.17, 8, 6), vx, sillY + vy, -8.96, 0.3, rot, 0.5, 0.85, 0.25, 1.25);
  }
  /* ================================================================ */
  /*  3. WALNUT DESK + UNDERSIDE                                       */
  /* ================================================================ */

  const DESK_X = 0.4;
  const DESK_Z = -3.6;
  rbox('woodMid', 10.0, 0.3, 4.8, 0.1, DESK_X, DESK_TOP - 0.15, DESK_Z);
  push('walnutTopMat', new THREE.PlaneGeometry(9.84, 4.64), DESK_X, DESK_TOP + 0.004, DESK_Z, -Math.PI / 2, 0, 0);
  // brass inlay along the front edge
  box('brass', 9.3, 0.03, 0.035, DESK_X, DESK_TOP - 0.13, -1.197);
  // scalloped apron rail with a lighter bead
  box('woodDark', 7.5, 0.36, 0.15, -0.6, 2.76, -1.44);
  box('woodLight', 7.3, 0.05, 0.03, -0.6, 2.56, -1.355);
  box('woodDark', 0.15, 0.36, 4.1, -4.24, 2.76, DESK_Z);
  box('woodDark', 7.5, 0.36, 0.13, -0.6, 2.76, -5.76);
  // warm LED strip tucked under the front apron
  box('glowWarm', 4.6, 0.045, 0.06, 0.7, 2.555, -1.58);
  for (const lx of [-1.4, 0.7, 2.8]) box('charcoal', 0.14, 0.07, 0.08, lx, 2.58, -1.58);

  // turned left legs with brass ferrules
  const legProfile: ReadonlyArray<readonly [number, number]> = [
    [0.14, 0.0], [0.15, 0.08], [0.11, 0.16], [0.17, 0.3], [0.2, 0.46], [0.13, 0.62],
    [0.115, 0.95], [0.155, 1.5], [0.17, 2.2], [0.21, 2.55], [0.23, 2.72], [0.23, 2.9],
  ];
  for (const [lx, lz] of [[-4.15, -5.62], [-4.15, -1.62], [-2.35, -5.7]] as const) {
    lathe('woodDark', legProfile, lx, FLOOR, lz, 14);
    cyl('brass', 0.152, 0.142, 0.12, lx, FLOOR + 0.07, lz, 14);
  }

  // right-hand drawer pedestal
  box('woodDark', 2.05, 0.17, 4.28, 4.1, FLOOR + 0.085, -3.6);
  for (const [fx, fz] of [[3.2, -5.55], [5.0, -5.55], [3.2, -1.65], [5.0, -1.65]] as const) {
    cyl('brassDark', 0.13, 0.11, 0.12, fx, FLOOR + 0.06, fz, 12);
  }
  rbox('woodMid', 1.94, 2.12, 4.12, 0.04, 4.1, 1.79, -3.6);
  // decorative inset side panel facing +X
  rbox('woodDark', 0.06, 1.62, 3.3, 0.02, 5.075, 1.78, -3.6);
  rbox('woodLight', 0.03, 1.28, 2.96, 0.02, 5.1, 1.78, -3.6);
  sticker('nocloud', 0.72, 5.125, 2.05, -4.55, 0, Math.PI / 2, 0.04);
  sticker('code', 0.55, 5.125, 1.18, -2.3, 0, Math.PI / 2, -0.05);

  // three drawers with brass cup pulls and card holders
  const drawerYs = [1.14, 1.8, 2.44];
  drawerYs.forEach((dy, di) => {
    const dh = di === 2 ? 0.58 : 0.6;
    rbox('woodMid', 1.68, dh, 0.09, 0.04, 4.1, dy, -1.5);
    box('woodLight', 1.44, dh - 0.18, 0.03, 4.1, dy, -1.445);
    box('woodDark', 1.2, dh - 0.34, 0.03, 4.1, dy, -1.425);
    // brass card holder with paper slip
    box('brass', 0.52, 0.19, 0.035, 4.1, dy + 0.15, -1.4);
    box('paperCream', 0.4, 0.1, 0.02, 4.1, dy + 0.15, -1.378);
    box('charcoal', 0.22, 0.022, 0.012, 4.08, dy + 0.155, -1.366);
    box('charcoal', 0.15, 0.022, 0.012, 4.12, dy + 0.11, -1.366);
    // pull: two posts + brass bar
    for (const px of [3.82, 4.38]) {
      sph('brass', 0.06, px, dy - 0.12, -1.4);
      cyl('brass', 0.025, 0.025, 0.12, px, dy - 0.12, -1.36, 8, Math.PI / 2, 0, 0);
    }
    cyl('brass', 0.04, 0.04, 0.68, 4.1, dy - 0.12, -1.33, 10, 0, 0, Math.PI / 2);
  });

  /* ---------------------- underside: tower, stack, basket ---------- */

  // little beige tower on the floor under the desk
  withBase(-2.72, FLOOR, -4.82, 0, 0.1, 0, () => {
    for (const [fx, fz] of [[-0.48, 0.65], [0.48, 0.65], [-0.48, -0.65], [0.48, -0.65]] as const) {
      cyl('black', 0.12, 0.12, 0.08, fx, 0.04, fz, 10);
    }
    rbox('ivory', 1.3, 2.06, 1.72, 0.08, 0, 1.11, 0);
    rbox('ivoryBright', 1.14, 1.88, 0.05, 0.04, 0, 1.11, 0.855);
    // 5.25 bays
    for (const by of [1.66, 1.4] as const) {
      box('charcoal', 0.9, 0.2, 0.05, -0.08, by, 0.86);
      box('black', 0.68, 0.04, 0.03, -0.08, by + 0.02, 0.875);
      box('ivoryShade', 0.1, 0.13, 0.05, 0.25, by, 0.878);
    }
    // 3.5 bay
    box('charcoal', 0.76, 0.15, 0.05, -0.08, 1.16, 0.86);
    box('black', 0.5, 0.03, 0.03, -0.1, 1.17, 0.875);
    box('orange', 0.09, 0.045, 0.035, 0.22, 1.12, 0.88);
    box('glowMint', 0.07, 0.05, 0.03, -0.36, 1.16, 0.885);
    label('badge', 0.62, 0.23, -0.16, 1.94, 0.882);
    // power button + vents
    cyl('orange', 0.1, 0.1, 0.08, 0.32, 0.86, 0.89, 14, Math.PI / 2, 0, 0);
    cyl('ivoryShade', 0.13, 0.13, 0.04, 0.32, 0.86, 0.865, 14, Math.PI / 2, 0, 0);
    for (let k = 0; k < 5; k += 1) box('charcoal', 0.72, 0.032, 0.02, -0.08, 0.34 + k * 0.075, 0.884);
    // side vents (+X)
    for (let k = 0; k < 6; k += 1) box('ivoryShade', 0.03, 0.035, 0.9, 0.655, 1.35 + k * 0.085, 0);
  });

  // flat book stack under the desk
  const flatBook = (mat: MatName, w: number, h: number, d: number, x: number, y: number, z: number, yaw: number, accent: MatName): void => {
    withBase(x, y, z, 0, yaw, 0, () => {
      box(mat, w, h, d, 0, h / 2, 0);
      box(accent, w - 0.06, h - 0.05, d - 0.12, 0.02, h / 2, 0.02);
      box('paperCream', w - 0.08, h - 0.11, d - 0.09, 0.035, h / 2, 0);
      box(mat, w, h * 0.2, 0.05, 0, h / 2, -d / 2 + 0.02);
      box(mat, w, h * 0.2, 0.05, 0, h / 2, d / 2 - 0.02);
    });
  };
  flatBook('bookNavy', 1.35, 0.24, 1.0, 0.1, FLOOR, -4.55, 0.12, 'bookCream');
  flatBook('bookRed', 1.25, 0.22, 0.94, 0.15, FLOOR + 0.24, -4.53, -0.08, 'bookCream');
  flatBook('bookMustard', 1.18, 0.2, 0.88, 0.08, FLOOR + 0.46, -4.56, 0.2, 'bookCream');
  flatBook('bookTeal', 1.05, 0.18, 0.8, 0.12, FLOOR + 0.66, -4.54, -0.02, 'bookCream');

  // wicker basket with rolled cables under the desk
  withBase(2.1, FLOOR, -4.72, 0, 0.2, 0, () => {
    lathe('basket', [[0.0, 0], [0.5, 0], [0.56, 0.08], [0.62, 0.8], [0.64, 0.86], [0.6, 0.9], [0.55, 0.86], [0.5, 0.1], [0.0, 0.1]], 0, 0, 0, 18);
    tor('basketDark', 0.62, 0.06, 0, 0.88, 0, Math.PI / 2, 0, 0);
    tor('basketDark', 0.59, 0.035, 0, 0.45, 0, Math.PI / 2, 0, 0);
    // vertical weave ribs
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * TAU;
      box('basketDark', 0.055, 0.72, 0.045, Math.cos(a) * 0.585, 0.48, Math.sin(a) * 0.585, 0, -a, 0.04);
    }
    // rolled cables poking out
    const rolls: Array<[MatName, number, number, number]> = [['orange', -0.2, 0.62, 0.12], ['cream', 0.12, 0.68, -0.14], ['charcoal', 0.26, 0.58, 0.2]];
    for (const [mat, rx, ry, rz] of rolls) {
      tor(mat, 0.24, 0.075, rx, ry + 0.36, rz, Math.PI / 2 + 0.25, 0, rz);
    }
  });

  // power strip with glowing orange switch on the floor
  withBase(1.25, FLOOR, -2.55, 0, 0.28, 0, () => {
    rbox('cream', 1.5, 0.17, 0.44, 0.06, 0, 0.085, 0);
    for (let k = 0; k < 4; k += 1) {
      const sx = -0.5 + k * 0.3;
      cyl('charcoal', 0.085, 0.085, 0.02, sx, 0.172, -0.04, 12);
      box('black', 0.025, 0.02, 0.06, sx - 0.02, 0.175, -0.04);
      box('black', 0.025, 0.02, 0.06, sx + 0.02, 0.175, -0.04);
    }
    box('orange', 0.16, 0.06, 0.24, 0.68, 0.175, 0);
    box('glowAmber', 0.05, 0.03, 0.05, 0.74, 0.21, -0.13);
  });
  tube('charcoal', [[1.25, FLOOR + 0.08, -2.85], [1.8, FLOOR + 0.05, -3.3], [2.2, FLOOR + 0.05, -4.2], [2.2, FLOOR + 0.3, -5.2], [2.6, FLOOR + 0.5, -5.8]], 0.045, 30);
  tube('charcoal', [[-2.4, FLOOR + 1.4, -5.6], [-1.4, FLOOR + 0.2, -5.5], [-0.3, FLOOR + 0.06, -5.1], [0.9, FLOOR + 0.08, -4.55], [1.6, FLOOR + 0.1, -3.0]], 0.05, 34);

  /* ================================================================ */
  /*  4. HERO CRT — "MINTVISION 9"                                     */
  /* ================================================================ */

  // CRT local space: origin on the desk surface, +Z faces the camera.
  const CRTC = { x: 0.45, y: DESK_TOP, z: -3.0, yaw: 0.085 } as const;
  const crtMatrix = localMatrix(CRTC.x, CRTC.y, CRTC.z, 0, CRTC.yaw, 0);
  const addCrtLed = (
    lx: number, ly: number, lz: number,
    color: number,
    sx = 0.06, sy = 0.048, sz = 0.032,
    mode: 0 | 1 | 2 | 3 = 1, speed = 3, phase = 0,
  ): void => {
    const wp = new THREE.Vector3(lx, ly, lz).applyMatrix4(crtMatrix);
    addLed(wp.x, wp.y, wp.z, color, sx, sy, sz, mode, speed, phase);
  };
  addCrtLed(0.48, 0.68, 0.052, 0x8bffd2, 0.068, 0.05, 0.025, 1, 5.2, 0.4);
  addCrtLed(1.42, 0.87, 0.042, 0xffb35a, 0.062, 0.048, 0.024, 2, 2.1, 0.0);
  addCrtLed(-0.98, 0.72, 0.078, 0xff6848, 0.065, 0.036, 0.02, 3, 4.0, 1.2);

  withBase(CRTC.x, CRTC.y, CRTC.z, 0, CRTC.yaw, 0, () => {
    /* --- horizontal desktop "brain" unit --- */
    for (const [fx, fz] of [[-1.9, -0.25], [1.9, -0.25], [-1.9, -2.45], [1.9, -2.45]] as const) {
      cyl('black', 0.13, 0.15, 0.09, fx, 0.045, fz, 12);
    }
    rbox('ivory', 4.62, 0.93, 2.66, 0.13, 0, 0.54, -1.35);
    rbox('ivoryBright', 4.34, 0.78, 0.07, 0.05, 0, 0.55, -0.035);
    // front fascia shadow line
    box('ivoryShade', 4.2, 0.035, 0.03, 0, 0.945, -0.01);

    // 5.25" drive bay #1 with latch
    box('charcoal', 0.94, 0.27, 0.06, -1.38, 0.69, 0.01);
    box('black', 0.72, 0.05, 0.03, -1.4, 0.705, 0.03);
    box('ivoryShade', 0.12, 0.16, 0.06, -0.98, 0.69, 0.03);
    box('orange', 0.07, 0.035, 0.03, -0.98, 0.72, 0.06);
    // 5.25" bay #2
    box('charcoal', 0.94, 0.27, 0.06, -0.38, 0.69, 0.01);
    box('black', 0.72, 0.05, 0.03, -0.4, 0.705, 0.03);
    box('ivoryShade', 0.12, 0.16, 0.06, 0.02, 0.69, 0.03);
    // 3.5" floppy bay
    box('charcoal', 0.72, 0.17, 0.06, 0.72, 0.72, 0.01);
    box('black', 0.52, 0.035, 0.03, 0.7, 0.735, 0.032);
    box('orange', 0.1, 0.05, 0.035, 1.0, 0.66, 0.035);
    box('glowMint', 0.06, 0.045, 0.03, 0.48, 0.68, 0.036);
    // turbo / reset buttons + power switch
    for (const bx of [1.32, 1.52] as const) {
      rbox('creamShade', 0.14, 0.11, 0.06, 0.025, bx, 0.7, 0.025);
      box('charcoal', 0.07, 0.02, 0.012, bx, 0.7, 0.058);
    }
    box('glowAmber', 0.055, 0.045, 0.03, 1.42, 0.87, 0.022);
    box('charcoal', 0.24, 0.3, 0.045, 1.88, 0.69, 0.015);
    box('orange', 0.12, 0.2, 0.1, 1.88, 0.7, 0.055, 0.35, 0, 0);
    // nameplate + lower vent slots
    label('model', 1.12, 0.38, -1.32, 0.31, 0.022);
    for (let k = 0; k < 4; k += 1) box('charcoal', 1.0, 0.035, 0.025, 0.92, 0.3 + k * 0.075, 0.014);
    // little feet shadow strip
    box('black', 3.6, 0.035, 1.9, 0, 0.095, -1.35);

    /* --- tilt / swivel neck --- */
    box('charcoal', 2.0, 0.2, 1.5, 0, 1.06, -1.75);
    cyl('ivoryShade', 0.92, 1.12, 0.36, 0, 1.19, -1.72, 20);
    tor('charcoal', 0.98, 0.075, 0, 1.115, -1.72, Math.PI / 2, 0, 0);

    /* --- main shell + rear hump --- */
    rbox('ivory', 5.32, 4.02, 2.3, 0.42, 0, 3.22, -1.55);
    rbox('ivoryShade', 4.5, 3.46, 1.3, 0.4, 0, 3.2, -2.25);
    // rear hump top & side vents
    for (let k = 0; k < 6; k += 1) box('charcoal', 0.1, 0.03, 0.8, 0.55 + k * 0.22, 4.925, -2.27);
    for (let k = 0; k < 5; k += 1) box('charcoal', 0.025, 0.08, 0.8, 2.255, 2.78 + k * 0.16, -2.3);
    // carry handle recess on top rear
    rbox('ivoryShade', 1.9, 0.08, 0.34, 0.05, 0, 5.235, -2.35);
    box('charcoal', 1.5, 0.035, 0.14, 0, 5.275, -2.35);
    // main shell top vent grille (right side)
    rbox('ivoryShade', 1.86, 0.055, 1.3, 0.03, 1.45, 5.235, -1.5);
    for (let k = 0; k < 8; k += 1) box('charcoal', 0.1, 0.03, 1.04, 0.72 + k * 0.21, 5.268, -1.5);

    /* --- chunky beveled bezel with real screen aperture --- */
    const bezel = bezelGeometry(5.36, 4.06, 0.44, 3.92, 2.72, 0.26, 0.2, 0.36, 0.1);
    push('ivoryBright', bezel, 0, 3.22, -0.26);
    // recessed gasket + inner lip
    push('black', new THREE.PlaneGeometry(4.12, 2.92), 0, 3.42, -0.455);
    box('ivoryShade', 3.7, 0.06, 0.1, 0, 2.13, -0.36);
    // glowing curved screen + clearcoated physical glass overlay
    push('screenMat', curvedScreenGeometry(3.94, 2.74, 0.1, 22, 16), 0, 3.42, -0.44);
    push('crtGlassMat', curvedScreenGeometry(3.94, 2.74, 0.1, 22, 16), 0, 3.42, -0.428);
    // gloss highlight strip on the upper-left glass corner
    box('ivoryBright', 0.5, 0.035, 0.02, -1.3, 4.64, -0.235, 0, 0, -0.5);

    /* --- chin details: badge, power, knobs, stickers --- */
    label('badge', 1.02, 0.38, 0, 1.74, 0.024);
    // power button + LED
    cyl('ivoryShade', 0.13, 0.13, 0.05, -1.92, 1.67, 0.025, 14, Math.PI / 2, 0, 0);
    cyl('charcoal', 0.09, 0.09, 0.06, -1.92, 1.67, 0.045, 14, Math.PI / 2, 0, 0);
    box('glowMint', 0.075, 0.075, 0.03, -1.68, 1.67, 0.02);
    // three chunky tuning knobs
    for (const [kx, kr] of [[1.45, 0.115], [1.77, 0.095], [2.06, 0.095]] as const) {
      cyl('charcoal', kr, kr, 0.11, kx, 1.68, 0.045, 14, Math.PI / 2, 0, 0);
      box('cream', 0.03, kr * 0.85, 0.025, kx, 1.68 + kr * 0.42, 0.104);
    }
    for (const bx of [1.12, 0.93] as const) {
      rbox('creamShade', 0.13, 0.1, 0.06, 0.025, bx, 1.68, 0.03);
    }
    // stickers on the bezel chin
    sticker('foss', 0.36, -1.12, 1.68, 0.03, 0, 0, -0.04);
    sticker('sudo', 0.34, 0.68, 1.68, 0.03, 0, 0, 0.05);

    /* --- right-hand side (+X) trim, vents, knobs & stickers --- */
    rbox('ivoryShade', 0.07, 2.5, 1.72, 0.03, 2.665, 3.24, -1.5);
    for (let k = 0; k < 6; k += 1) box('charcoal', 0.025, 0.08, 1.08, 2.705, 2.08 + k * 0.105, -1.45);
    for (const ky of [4.0, 3.66] as const) {
      cyl('charcoal', 0.13, 0.13, 0.11, 2.72, ky, -2.15, 14, 0, 0, Math.PI / 2);
      box('cream', 0.02, 0.11, 0.035, 2.78, ky + 0.03, -2.15);
      cyl('brass', 0.05, 0.05, 0.03, 2.785, ky, -2.15, 10, 0, 0, Math.PI / 2);
    }
    sticker('localhost', 0.72, 2.705, 3.95, -1.05, 0, Math.PI / 2, 0.02);
    sticker('terminal', 0.56, 2.705, 3.08, -0.9, 0, Math.PI / 2, -0.04);
    sticker('eightbit', 0.52, 2.705, 2.78, -2.05, 0, Math.PI / 2, 0.06);

    /* --- left-hand side (-X) vents --- */
    rbox('ivoryShade', 0.07, 2.5, 1.72, 0.03, -2.665, 3.24, -1.5);
    for (let k = 0; k < 9; k += 1) box('charcoal', 0.025, 0.08, 1.12, -2.705, 2.05 + k * 0.13, -1.45);

    /* --- residents of the monitor top --- */
    // trailing pothos in a terracotta pot, top-left
    lathe('terracotta', [[0.0, 0], [0.2, 0], [0.25, 0.05], [0.3, 0.36], [0.33, 0.4], [0.29, 0.43], [0.25, 0.4], [0.23, 0.12]], -1.78, 5.28, -1.55, 16);
    box('terraDark', 0.5, 0.03, 0.5, -1.78, 5.29, -1.55);
    const leafA = [
      [-1.78, 5.72, -1.55, 0.24, 0.22], [-2.02, 5.68, -1.35, 0.22, 0.4], [-1.56, 5.68, -1.32, 0.2, -0.5],
      [-1.95, 5.62, -1.78, 0.22, 0.9], [-1.6, 5.6, -1.8, 0.2, 2.2], [-1.78, 5.9, -1.65, 0.2, 1.1],
    ];
    for (const [lx, ly, lz, lr, rot] of leafA) {
      push('leafMid', new THREE.SphereGeometry(lr, 8, 6), lx, ly, lz, 0.5, rot, 0.25, 1.25, 0.28, 0.85);
    }
    push('leafLight', new THREE.SphereGeometry(0.16, 8, 6), -2.2, 5.55, -1.18, 0.4, 0.4, 0.3, 1.3, 0.26, 0.8);
    push('leafMid', new THREE.SphereGeometry(0.15, 8, 6), -2.2, 5.2, -0.95, 0.9, 0.4, 0.3, 1.2, 0.26, 0.8);
    tube('stem', [[-2.02, 5.64, -1.4], [-2.22, 5.6, -1.16], [-2.24, 5.32, -0.96], [-2.18, 5.1, -0.86]], 0.03, 16);

    // rubber duck, top-right
    withBase(1.62, 5.28, -1.72, 0, -0.3, 0, () => {
      sph('duckYellow', 0.23, 0, 0.18, -0.05, 1.08, 0.86, 1.22);
      sph('duckYellow', 0.155, 0.01, 0.42, 0.12);
      sph('orange', 0.085, 0.01, 0.39, 0.27, 1.25, 0.45, 0.85);
      sph('black', 0.028, -0.095, 0.47, 0.2);
      sph('black', 0.028, 0.115, 0.47, 0.2);
      push('duckYellow', new THREE.ConeGeometry(0.1, 0.22, 8), 0, 0.28, -0.26, -0.9, 0, 0);
      sph('orange', 0.07, -0.16, 0.05, 0.05, 1, 0.7, 1);
      sph('orange', 0.07, 0.16, 0.05, 0.05, 1, 0.7, 1);
    });

    // pair of floppy disks with labels, top center-right
    withBase(0.34, 5.24, -1.58, 0, 0.22, 0, () => {
      rbox('bookTeal', 0.62, 0.045, 0.62, 0.02, 0, 0.022, 0);
      box('steel', 0.26, 0.02, 0.3, 0.08, 0.05, -0.22);
      label('mintos', 0.4, 0.24, -0.02, 0.05, 0.1, -Math.PI / 2, 0, 0);
    });
    withBase(0.46, 5.275, -1.5, 0, -0.12, 0, () => {
      rbox('orange', 0.62, 0.045, 0.62, 0.02, 0, 0.022, 0);
      box('steel', 0.26, 0.02, 0.3, 0.08, 0.05, -0.22);
      label('boot', 0.4, 0.24, -0.02, 0.052, 0.1, -Math.PI / 2, 0, 0);
    });
  });

  // power cable dropping from the CRT down behind the desk
  tube('charcoal', [[2.05, 3.55, -5.72], [2.45, 3.42, -6.04], [2.82, 2.7, -6.05], [3.05, 1.5, -5.95], [2.95, FLOOR + 0.05, -5.35], [2.2, FLOOR + 0.05, -4.8]], 0.07, 34);
  // composite video cable to the stacked gear
  tube('steelDark', [[2.55, 3.28, -5.0], [3.6, 3.2, -5.9], [4.8, 3.0, -6.25], [5.9, 2.9, -6.15], [6.15, 2.8, -6.0]], 0.045, 24);
  /* ================================================================ */
  /*  5. DESK MAT, CHUNKY KEYBOARD (ORANGE ESC) & SCULPTED MOUSE       */
  /* ================================================================ */

  const MAT_TOP = DESK_TOP + 0.038;
  rbox('fabricTeal', 5.52, 0.036, 1.56, 0.018, 0.74, DESK_TOP + 0.018, -1.72);
  // stitched border
  box('fabricMustard', 5.1, 0.008, 0.028, 0.74, MAT_TOP + 0.001, -2.42);
  box('fabricMustard', 5.1, 0.008, 0.028, 0.74, MAT_TOP + 0.001, -1.02);
  box('fabricMustard', 0.028, 0.008, 1.38, -1.78, MAT_TOP + 0.001, -1.72);
  box('fabricMustard', 0.028, 0.008, 1.38, 3.26, MAT_TOP + 0.001, -1.72);
  // little woven maker tag on the left edge
  rbox('orange', 0.1, 0.02, 0.34, 0.02, -2.0, MAT_TOP + 0.006, -1.3);
  rbox('cream', 0.06, 0.018, 0.26, 0.015, -2.0, MAT_TOP + 0.012, -1.3);

  // keyboard body
  withBase(0.32, MAT_TOP, -1.8, 0, -0.04, 0, () => {
    // rubber feet
    for (const [fx, fz] of [[-1.55, -0.42], [1.55, -0.42], [-1.55, 0.42], [1.55, 0.42]] as const) {
      cyl('charcoal', 0.08, 0.09, 0.05, fx, 0.025, fz, 10);
    }
    push('ivory', wedgeGeometry(3.74, 1.16, 0.2, 0.4, 0.045), 0, 0.015, 0);
    // recessed key well + rear hinge lip
    const SLOPE = Math.atan2(0.2, 1.16);
    withBase(0, 0.265, 0, SLOPE, 0, 0, () => {
      rbox('ivoryShade', 3.6, 0.04, 1.11, 0.02, 0, 0.004, 0);
      const u = 0.25;
      const kd = 0.14;
      KEY_ROWS.forEach((row, r) => {
        let cursor = 0;
        const cz = -0.39 + r * 0.165;
        row.forEach((key, c) => {
          if (key.gap) {
            cursor += key.w;
            return;
          }
          const style: KeyStyle = key.style ?? 'cream';
          const cx = -1.75 + (cursor + key.w / 2) * u;
          cursor += key.w;
          const kw = key.w * u - 0.028;
          const kh = r === 0 ? 0.105 : style === 'orange' ? 0.155 : 0.132;
          const bodyMat: MatName = style === 'cream' ? 'keyCream' : style === 'tan' ? 'keyTan' : style === 'brown' ? 'keyBrown' : 'keyOrange';
          push(bodyMat, keycapGeometry(kw, kh, kd), cx, 0.014, cz);
          // legend cap plane from the key atlas
          const lg = new THREE.PlaneGeometry(kw * 0.79, kd * 0.79);
          remapUV(lg, [c * 64, r * 64, 64, 64], 0.75, 1024, 512);
          push('keyMat', lg, cx, 0.014 + kh + 0.004, cz, -Math.PI / 2, 0, 0);
        });
      });
    });
    // front lip badge
    label('badge', 0.62, 0.21, 0, 0.1, 0.585);
    box('ivoryShade', 3.5, 0.03, 0.03, 0, 0.2, 0.565);
    // status LEDs on the rear right shoulder
    box('glowMint', 0.07, 0.03, 0.03, 1.38, 0.432, -0.58);
    box('glowAmber', 0.07, 0.03, 0.03, 1.22, 0.432, -0.58);
  });

  // coiled keyboard cord
  {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, 3.52, -2.38),
      new THREE.Vector3(-1.0, 3.38, -2.58),
      new THREE.Vector3(-0.92, 3.26, -2.82),
      new THREE.Vector3(-0.72, 3.4, -3.08),
    ]);
    const total = 110;
    const frames = curve.computeFrenetFrames(total, false);
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= total; i += 1) {
      const t = i / total;
      const p = curve.getPointAt(t);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      if (!N || !B) continue;
      const ang = t * TAU * 15;
      const rad = 0.062;
      pts.push([
        p.x + (N.x * Math.cos(ang) + B.x * Math.sin(ang)) * rad,
        p.y + (N.y * Math.cos(ang) + B.y * Math.sin(ang)) * rad,
        p.z + (N.z * Math.cos(ang) + B.z * Math.sin(ang)) * rad,
      ]);
    }
    tube('charcoal', pts, 0.026, 260);
    // strain relief collar where it enters the CRT base
    cyl('charcoal', 0.085, 0.085, 0.12, -0.7, 3.48, -3.03, 10, 1.2, 0, 0);
  }

  // sculpted retro mouse with orange scroll wheel, on the mat
  withBase(3.36, MAT_TOP, -1.72, 0, 0.24, 0, () => {
    sph('ivoryBright', 0.5, 0, 0.2, 0, 0.66, 0.46, 0.96, 20, 14);
    // subtle seam across the top
    tube('charcoal', [[0, 0.345, 0.44], [0, 0.405, 0.3], [0, 0.437, 0.12], [0, 0.43, -0.03]], 0.012, 20);
    // scroll wheel
    box('charcoal', 0.1, 0.05, 0.26, 0, 0.43, 0.115);
    cyl('orange', 0.105, 0.105, 0.085, 0, 0.452, 0.12, 16, 0, 0, Math.PI / 2);
    cyl('charcoal', 0.035, 0.035, 0.092, 0, 0.452, 0.12, 10, 0, 0, Math.PI / 2);
    // thumb buttons
    rbox('orange', 0.07, 0.075, 0.22, 0.03, 0.3, 0.25, 0.06);
    rbox('orangeDeep', 0.07, 0.06, 0.14, 0.025, 0.302, 0.255, 0.22);
    // rubberized base lip
    tor('ivoryShade', 0.3, 0.035, 0, 0.045, 0, Math.PI / 2, 0, 0, TAU);
    // tiny brand plate
    label('badge', 0.26, 0.1, 0.0, 0.3, -0.3, 0.9, 0, 0);
  });
  // mouse cord
  tube('charcoal', [[3.35, MAT_TOP + 0.2, -1.33], [3.15, MAT_TOP + 0.08, -1.78], [2.62, MAT_TOP + 0.04, -2.28], [2.12, MAT_TOP + 0.12, -2.68], [2.0, MAT_TOP + 0.36, -2.95], [2.02, MAT_TOP + 0.46, -3.08]], 0.034, 32);

  /* ================================================================ */
  /*  6. ARTICULATED ORANGE ARCHITECT LAMP                             */
  /* ================================================================ */

  const lampBase = new THREE.Vector3(-3.82, DESK_TOP, -3.2);
  // weighted base
  lathe('orangeDeep', [[0.0, 0], [0.46, 0], [0.52, 0.035], [0.5, 0.1], [0.36, 0.14], [0.16, 0.15], [0.12, 0.22], [0.11, 0.3]], lampBase.x, lampBase.y, lampBase.z, 24);
  tor('brass', 0.42, 0.035, lampBase.x, lampBase.y + 0.1, lampBase.z, Math.PI / 2, 0, 0);
  cyl('charcoal', 0.17, 0.17, 0.06, lampBase.x, lampBase.y + 0.31, lampBase.z, 14);
  sph('brass', 0.075, lampBase.x, lampBase.y + 0.36, lampBase.z);

  const jointA = new THREE.Vector3(-3.82, lampBase.y + 0.42, -3.18);
  const jointB = new THREE.Vector3(-4.46, 6.5, -3.28);
  const jointC = new THREE.Vector3(-2.72, 8.16, -2.86);

  const spring = (mat: MatName, from: THREE.Vector3, to: THREE.Vector3, radius: number, coils: number): void => {
    const pts = helixPoints(from, to, radius, coils, 8).map((p) => [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0] as [number, number, number]);
    push(mat, tubeGeo(pts, 0.022, coils * 8, false, 5));
  };

  // lower arm: twin orange tubes + brass spring on the front side
  for (const off of [-0.085, 0.085]) {
    const a = jointA.clone().add(new THREE.Vector3(-0.04, -0.02, off));
    const b = jointB.clone().add(new THREE.Vector3(0.06, 0.06, off));
    cylBetween('orange', [a.x, a.y, a.z], [b.x, b.y, b.z], 0.058, 10);
  }
  spring('brass', jointA.clone().lerp(jointB, 0.22).add(new THREE.Vector3(0.02, 0.08, 0.115)), jointA.clone().lerp(jointB, 0.8).add(new THREE.Vector3(-0.06, 0.06, 0.115)), 0.052, 17);

  // upper arm: twin orange tubes + spring
  for (const off of [-0.075, 0.075]) {
    const a = jointB.clone().add(new THREE.Vector3(0.06, -0.04, off));
    const b = jointC.clone().add(new THREE.Vector3(-0.06, 0.04, off));
    cylBetween('orange', [a.x, a.y, a.z], [b.x, b.y, b.z], 0.052, 10);
  }
  spring('brass', jointB.clone().lerp(jointC, 0.16).add(new THREE.Vector3(0.06, 0.05, 0.105)), jointB.clone().lerp(jointC, 0.78).add(new THREE.Vector3(0.05, -0.06, 0.105)), 0.045, 14);

  // elbow + head joints (orange discs, brass hubs, dark tension knobs)
  const jointDisc = (p: THREE.Vector3, R: number, depth: number): void => {
    cyl('orange', R, R, depth, p.x, p.y, p.z, 18, Math.PI / 2, 0, 0);
    cyl('brass', R * 0.55, R * 0.55, depth + 0.06, p.x, p.y, p.z, 14, Math.PI / 2, 0, 0);
    cyl('charcoal', R * 0.3, R * 0.3, depth + 0.14, p.x, p.y, p.z, 10, Math.PI / 2, 0, 0);
    // knurled star knob on the +Z face
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * TAU;
      box('charcoal', R * 0.24, R * 0.24, 0.035, p.x + Math.cos(a) * R * 0.58, p.y + Math.sin(a) * R * 0.58, p.z + depth / 2 + 0.045, 0, 0, a);
    }
  };
  jointDisc(jointA, 0.18, 0.3);
  jointDisc(jointB, 0.21, 0.34);
  jointDisc(jointC, 0.165, 0.28);

  // cord hugging the arms
  tube('charcoal', [
    [jointB.x + 0.02, jointB.y + 0.14, jointB.z + 0.13],
    [jointB.x + 0.5, (jointB.y + jointC.y) / 2 + 0.05, jointB.z + 0.14],
    [jointC.x - 0.32, jointC.y - 0.26, jointC.z + 0.12],
    [jointC.x - 0.06, jointC.y + 0.1, jointC.z + 0.08],
  ], 0.036, 28);
  tube('charcoal', [
    [jointA.x - 0.05, jointA.y - 0.08, jointA.z + 0.15],
    [jointA.x - 0.3, (jointA.y + jointB.y) / 2 - 0.1, jointA.z + 0.17],
    [jointB.x + 0.1, jointB.y - 0.25, jointB.z + 0.17],
    [jointB.x + 0.04, jointB.y + 0.02, jointB.z + 0.14],
  ], 0.036, 28);
  tube('charcoal', [[lampBase.x + 0.15, lampBase.y + 0.16, lampBase.z - 0.1], [lampBase.x + 0.42, lampBase.y + 0.1, lampBase.z - 0.2], [lampBase.x + 0.56, lampBase.y + 0.04, lampBase.z - 0.48], [lampBase.x + 0.4, lampBase.y + 0.03, lampBase.z - 0.86]], 0.04, 22);

  // lamp head, aimed down at the desk
  withAimed([jointC.x, jointC.y, jointC.z], [-1.85, DESK_TOP + 0.35, -2.1], () => {
    cyl('orangeDeep', 0.14, 0.2, 0.22, 0, 0.0, 0, 16);
    // outer enamel shade
    push('orange', new THREE.CylinderGeometry(0.19, 0.64, 0.64, 24, 1, false), 0, -0.38, 0);
    // rolled rim
    tor('orangeDeep', 0.63, 0.048, 0, -0.7, 0, Math.PI / 2, 0, 0);
    // crown vent cap
    cyl('orangeDeep', 0.24, 0.2, 0.1, 0, -0.06, 0, 18);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU;
      box('charcoal', 0.13, 0.03, 0.05, Math.cos(a) * 0.2, -0.055, Math.sin(a) * 0.2, 0, -a, 0);
    }
    // glowing interior diffuser + bulb peeking out
    push('glowWarm', new THREE.CylinderGeometry(0.15, 0.56, 0.5, 20, 1, false), 0, -0.44, 0);
    sph('glowWarm', 0.19, 0, -0.61, 0, 1, 0.9, 1, 14, 10);
    tor('brass', 0.22, 0.025, 0, -0.22, 0, Math.PI / 2, 0, 0);
    // shade highlight stripe
    box('orangeLight', 0.1, 0.56, 0.035, 0.33, -0.38, 0.36, 0.42, 0.72, 0.3);
  });

  /* ================================================================ */
  /*  7. DESK ACCESSORIES                                              */
  /* ================================================================ */

  // enamel mug with coffee
  withBase(-3.96, DESK_TOP, -1.82, 0, 0.3, 0, () => {
    lathe('orange', [[0.0, 0], [0.2, 0], [0.235, 0.035], [0.25, 0.44], [0.24, 0.48], [0.205, 0.46], [0.2, 0.08], [0.0, 0.08]], 0, 0, 0, 20);
    cyl('woodDark', 0.2, 0.2, 0.02, 0, 0.42, 0, 18);
    tor('cream', 0.24, 0.025, 0, 0.3, 0, Math.PI / 2, 0, 0);
    tor('orangeDeep', 0.14, 0.042, 0.3, 0.25, 0, 0, 0, 0.05);
    // steam wisp
    tube('cream', [[0.02, 0.52, 0.02], [0.08, 0.68, -0.03], [-0.04, 0.82, 0.03], [0.04, 0.96, 0]], 0.022, 16);
  });

  // pen cup
  withBase(-3.2, DESK_TOP, -2.0, 0, 0.2, 0, () => {
    lathe('bookTeal', [[0.0, 0], [0.2, 0], [0.22, 0.04], [0.23, 0.52], [0.2, 0.52], [0.19, 0.06], [0.0, 0.06]], 0, 0, 0, 18);
    tor('cream', 0.225, 0.028, 0, 0.42, 0, Math.PI / 2, 0, 0);
    const pens: Array<[number, number, MatName, number]> = [[0.06, 0.31, 'orange', 0.86], [-0.08, 0.27, 'charcoal', 0.94], [0.02, -0.33, 'brass', 0.8], [-0.05, -0.27, 'mint', 0.9], [0.09, -0.31, 'bookRed', 0.84]];
    for (const [px, pz, pm, len] of pens) {
      const c = Math.cos(pz * 0.9);
      const s = Math.sin(pz * 0.9);
      cyl(pm, 0.035, 0.035, len, px, 0.44 + len * 0.3, pz, 8, pz * 0.9, 0, px * 1.2);
      cone('cream', 0.04, 0.12, px + (c - 1) * 0 + px * 0.55, 0.44 + len * 0.8 + 0.04, pz + s * 0.12, 8, pz * 0.9, 0, px * 1.2);
    }
  });

  // orange notebook with elastic band + pen
  withBase(-2.52, DESK_TOP, -1.82, 0, 0.16, 0, () => {
    rbox('orangeDeep', 0.98, 0.03, 1.22, 0.015, 0, 0.015, 0);
    box('paperCream', 0.92, 0.1, 1.17, 0.02, 0.08, 0);
    rbox('orange', 0.98, 0.035, 1.22, 0.015, 0, 0.147, 0);
    box('charcoal', 0.05, 0.13, 1.225, 0.24, 0.08, 0);
    sticker('terminal', 0.3, -0.18, 0.168, 0.2, -Math.PI / 2, 0, 0.1);
    // pen resting diagonally on the cover
    withBase(0.05, 0.19, 0.1, 0, 0.5, 0, () => {
      cyl('charcoal', 0.045, 0.045, 0.82, 0, 0, 0, 10, 0, 0, Math.PI / 2);
      cone('brass', 0.05, 0.14, 0.48, 0, 0, 10, 0, 0, -Math.PI / 2);
      box('brass', 0.2, 0.025, 0.05, -0.28, 0.05, -0.02);
      cyl('orange', 0.048, 0.048, 0.08, -0.36, 0, 0, 10, 0, 0, Math.PI / 2);
    });
  });

  // desk stack of books with a cassette on top
  flatBook('bookMustard', 1.18, 0.21, 0.88, 4.42, DESK_TOP, -3.62, 0.1, 'bookCream');
  flatBook('bookNavy', 1.08, 0.19, 0.82, 4.38, DESK_TOP + 0.21, -3.58, -0.08, 'bookCream');
  flatBook('bookRed', 0.98, 0.18, 0.74, 4.44, DESK_TOP + 0.4, -3.62, 0.18, 'bookCream');
  withBase(4.44, DESK_TOP + 0.58, -3.6, 0, -0.22, 0, () => {
    rbox('orange', 0.62, 0.085, 0.4, 0.035, 0, 0.045, 0);
    box('charcoal', 0.5, 0.02, 0.3, 0, 0.09, 0);
    for (const rx of [-0.15, 0.15]) {
      cyl('cream', 0.07, 0.07, 0.025, rx, 0.1, 0, 12);
      cyl('charcoal', 0.025, 0.025, 0.035, rx, 0.105, 0, 8);
    }
    label('cassette', 0.5, 0.28, 0, 0.094, 0.02, -Math.PI / 2, 0, 0);
  });

  // loose cassette + floppy by the mouse
  withBase(3.78, MAT_TOP, -4.55, 0, 0.3, 0, () => {
    rbox('bookTeal', 0.64, 0.08, 0.42, 0.03, 0, 0.04, 0);
    for (const rx of [-0.16, 0.16]) {
      cyl('cream', 0.07, 0.07, 0.025, rx, 0.085, 0, 12);
      cyl('charcoal', 0.03, 0.03, 0.03, rx, 0.09, 0, 8);
    }
    label('cassette', 0.52, 0.29, 0, 0.084, 0.01, -Math.PI / 2, 0, 0);
  });
  withBase(3.55, MAT_TOP, -5.15, 0, -0.16, 0, () => {
    rbox('charcoal', 0.62, 0.05, 0.62, 0.02, 0, 0.025, 0);
    box('steel', 0.28, 0.015, 0.3, 0.08, 0.055, -0.22);
    label('mintos', 0.42, 0.26, -0.02, 0.055, 0.1, -Math.PI / 2, 0, 0);
  });
  withBase(3.62, MAT_TOP + 0.05, -5.06, 0, 0.2, 0, () => {
    rbox('bookMustard', 0.62, 0.05, 0.62, 0.02, 0, 0.025, 0);
    box('steel', 0.28, 0.015, 0.3, 0.08, 0.055, -0.22);
    label('sys', 0.42, 0.26, -0.02, 0.055, 0.1, -Math.PI / 2, 0, 0);
  });

  // desk plant with trailing vines spilling over the right edge
  withBase(4.68, DESK_TOP, -4.82, 0, 0.2, 0, () => {
    lathe('ivoryBright', [[0.0, 0], [0.3, 0], [0.34, 0.05], [0.42, 0.6], [0.44, 0.66], [0.4, 0.7], [0.34, 0.66], [0.3, 0.14], [0.0, 0.14]], 0, 0, 0, 20);
    lathe('tealPaint', [[0.3, 0.0], [0.345, 0.0], [0.345, 0.16], [0.3, 0.16]], 0, 0, 0, 20);
    cyl('woodDark', 0.34, 0.34, 0.05, 0, 0.63, 0, 18);
    const leaves: Array<[number, number, number, number, number, number, number, MatName]> = [
      [0.0, 1.35, 0.0, 0.42, 0.5, 0.3, 0.7, 'leafMid'],
      [-0.38, 1.2, 0.2, 0.36, 0.9, 0.3, 0.75, 'leafDark'],
      [0.4, 1.18, 0.25, 0.38, 0.2, 0.35, 0.78, 'leafLight'],
      [0.25, 1.12, -0.38, 0.36, -0.8, 0.3, 0.68, 'leafMid'],
      [-0.3, 1.02, -0.35, 0.34, -2.3, 0.25, 0.7, 'leafMid'],
      [0.55, 0.98, -0.1, 0.35, 1.3, 0.4, 0.8, 'leafDark'],
      [-0.58, 0.96, -0.06, 0.32, 2.2, 0.35, 0.8, 'leafLight'],
      [0.05, 1.02, 0.45, 0.34, 0.05, 0.5, 0.64, 'leafOlive'],
      [-0.16, 1.62, -0.05, 0.34, 0.6, 0.25, 0.58, 'leafLight'],
    ];
    for (const [lx, ly, lz, lr, yaw, rx, flat, mat] of leaves) {
      push(mat, new THREE.SphereGeometry(lr, 9, 6), lx, ly, lz, rx, yaw, 0.12, 1.15, flat, 0.82);
    }
    for (const [sx, sz] of [[0.05, 0.02], [-0.08, 0.06], [0.04, -0.1], [-0.06, -0.06]] as const) {
      tube('stem', [[sx * 0.5, 0.66, sz * 0.5], [sx * 1.8, 0.95, sz * 1.8], [sx * 2.8, 1.3 + (sz + 0.2) * 0.5, sz * 2.8]], 0.028, 10);
    }
    // trailing vine A over the front-right corner
    tube('stem', [[0.34, 0.66, 0.22], [0.48, 0.55, 0.5], [0.42, 0.2, 0.85], [0.3, 0.02, 1.25], [0.22, -0.1, 1.65], [0.32, -0.45, 1.95], [0.18, -0.95, 2.02], [0.28, -1.35, 1.9]], 0.035, 34);
    const vineLeaves: Array<[number, number, number, number, number]> = [
      [0.5, 0.5, 0.55, 0.24, 0.4], [0.36, 0.22, 0.92, 0.25, -0.5], [0.26, 0.02, 1.32, 0.24, 0.2], [0.32, -0.16, 1.68, 0.25, 0.9],
      [0.18, -0.5, 1.98, 0.24, -0.2], [0.34, -1.0, 2.04, 0.24, 0.7], [0.16, -1.38, 1.88, 0.22, -0.4],
    ];
    for (const [lx, ly, lz, lr, rot] of vineLeaves) {
      push('leafMid', new THREE.SphereGeometry(lr, 8, 6), lx, ly, lz, 0.45, rot, 0.2, 1.2, 0.22, 0.82);
    }
    // trailing vine B down the right side of the desk top
    tube('stem', [[0.36, 0.66, -0.05], [0.66, 0.48, 0.1], [0.86, 0.2, 0.38], [0.94, -0.02, 0.85], [0.88, -0.2, 1.3], [0.95, -0.62, 1.55]], 0.033, 28);
    for (const [lx, ly, lz, lr, rot] of [[0.66, 0.5, 0.14, 0.23, 0.8], [0.86, 0.2, 0.46, 0.24, -0.2], [0.92, -0.04, 0.9, 0.24, 0.5], [0.88, -0.24, 1.32, 0.23, -0.5], [0.94, -0.66, 1.55, 0.21, 0.3]] as Array<[number, number, number, number, number]>) {
      push('leafLight', new THREE.SphereGeometry(lr, 8, 6), lx, ly, lz, 0.45, rot, 0.2, 1.2, 0.22, 0.82);
    }
  });

  /* ================================================================ */
  /*  8. RICH WORKSHOP FURNISHINGS (shelves, rack, art, chai, chair)  */
  /* ================================================================ */

  buildWorkshopFurnishings({
    FLOOR,
    WALL_H,
    DESK_TOP,
    box,
    rbox,
    cyl,
    cone,
    sph,
    tor,
    lathe,
    tube,
    cylBetween,
    push,
    withBase,
    addLed,
    localToWorld: (bx, by, bz, yaw, lx, ly, lz) =>
      new THREE.Vector3(lx, ly, lz).applyMatrix4(localMatrix(bx, by, bz, 0, yaw, 0)),
  });

  /* ================================================================ */
  /*  9. FLUSH BUCKETS, LEDS & WARM PRACTICAL LIGHTS                  */
  /* ================================================================ */

  const root = new THREE.Group();
  root.name = 'workshop-diorama';

  // Subtle translucent glow card in front of the CRT phosphor & under the desk lamp shade
  push('glowMat', new THREE.PlaneGeometry(5.8, 4.4), CRTC.x + 0.05, DESK_TOP + 3.4, CRTC.z + 0.35, 0, CRTC.yaw, 0);
  push('glowMat', new THREE.PlaneGeometry(4.2, 4.2), -2.05, DESK_TOP + 0.08, -2.1, -Math.PI / 2, 0, 0);

  const ensureStandardAttrs = (source: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry => {
    const g = source.index ? source.toNonIndexed() : source.clone();
    g.applyMatrix4(matrix);
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const posAttr = g.getAttribute('position');
    if (!g.getAttribute('uv') && posAttr) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }
    // Strip unexpected extra attributes so mergeGeometries always succeeds
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    return g;
  };

  for (const [matName, bucket] of buckets) {
    if (bucket.parts.length === 0) continue;

    const prepared: THREE.BufferGeometry[] = [];
    for (const part of bucket.parts) {
      prepared.push(ensureStandardAttrs(part.geo, part.matrix));
      part.geo.dispose();
    }

    const merged = prepared.length === 1 ? prepared[0]! : mergeGeometries(prepared, false);
    if (prepared.length > 1) {
      for (const g of prepared) g.dispose();
    }
    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const mesh = new THREE.Mesh(merged, bucket.mat);
    mesh.name = `workshop_${matName}`;
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    if (matName === 'glowMat') {
      mesh.renderOrder = 4;
    } else if (matName === 'windowGlassMat' || matName === 'crtGlassMat') {
      mesh.renderOrder = 3;
    }
    root.add(mesh);
  }

  // Animated status LEDs (steady / blink / breathe / busy-chase)
  let ledMesh: THREE.InstancedMesh | null = null;
  const ledBaseColor = new THREE.Color();
  const ledCurColor = new THREE.Color();
  const ledMatrix = new THREE.Matrix4();
  const ledQuat = new THREE.Quaternion();
  const ledScale = new THREE.Vector3();
  const ledPos = new THREE.Vector3();

  if (leds.length > 0) {
    const ledGeo = new THREE.BoxGeometry(1, 1, 1);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    ledMesh = new THREE.InstancedMesh(ledGeo, ledMat, leds.length);
    ledMesh.name = 'workshop_leds';
    ledMesh.castShadow = false;
    ledMesh.receiveShadow = false;
    ledMesh.frustumCulled = false;

    for (let i = 0; i < leds.length; i += 1) {
      const def = leds[i]!;
      ledPos.set(def.x, def.y, def.z);
      ledScale.set(def.sx, def.sy, def.sz);
      ledMatrix.compose(ledPos, ledQuat, ledScale);
      ledMesh.setMatrixAt(i, ledMatrix);
      ledBaseColor.setRGB(def.r, def.g, def.b);
      ledMesh.setColorAt(i, ledBaseColor);
    }
    ledMesh.instanceMatrix.needsUpdate = true;
    if (ledMesh.instanceColor) ledMesh.instanceColor.needsUpdate = true;
    root.add(ledMesh);
  }

  // Cozy unshadowed practical lights: warm desk lamp pool + soft CRT mint spill
  const deskLampLight = new THREE.PointLight(0xffcb82, 14, 14, 2);
  deskLampLight.position.set(-2.1, DESK_TOP + 2.3, -2.15);
  const crtSpillLight = new THREE.PointLight(0x82f5c8, 6.5, 10, 2);
  crtSpillLight.position.set(CRTC.x + 0.1, DESK_TOP + 3.1, CRTC.z + 1.3);
  const windowBounce = new THREE.PointLight(0xffe1aa, 6, 16, 2);
  windowBounce.position.set(WIN_X + 0.4, WIN_Y - 0.6, -7.8);
  const galleryLight = new THREE.PointLight(0xffd292, 6.5, 11, 2);
  galleryLight.position.set(7.15, 8.2, -8.35);
  const rackGlow = new THREE.PointLight(0x7beac2, 4.0, 9, 2);
  rackGlow.position.set(9.1, FLOOR + 3.8, -2.9);
  root.add(deskLampLight, crtSpillLight, windowBounce, galleryLight, rackGlow);

  parent.add(root);

  const glowMat = M['glowMat'] as THREE.MeshBasicMaterial;
  const screenMat = M['screenMat'] as THREE.MeshBasicMaterial;
  const baseGlowOpacity = glowMat.opacity;

  const update = (timeSeconds: number): void => {
    const pulse = Math.sin(timeSeconds * 1.9) * 0.08 + Math.sin(timeSeconds * 7.3 + 0.6) * 0.03;
    deskLampLight.intensity = 14 + pulse * 6;
    crtSpillLight.intensity = 6.5 + Math.sin(timeSeconds * 4.2 + 1.1) * 0.55;
    glowMat.opacity = THREE.MathUtils.clamp(baseGlowOpacity + Math.sin(timeSeconds * 2.6) * 0.025, 0.12, 0.28);
    // Keep reference to screenMat subtle warmth stable
    screenMat.opacity = 1;

    if (ledMesh && ledMesh.instanceColor) {
      for (let i = 0; i < leds.length; i += 1) {
        const def = leds[i]!;
        let k = 1;
        if (def.mode === 1) {
          k = Math.sin(timeSeconds * def.speed + def.phase) > 0 ? 1.0 : 0.2;
        } else if (def.mode === 2) {
          k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(timeSeconds * def.speed + def.phase));
        } else if (def.mode === 3) {
          k = ((Math.floor(timeSeconds * def.speed + def.phase) + i) % 3 === 0) ? 1.0 : 0.22;
        }
        ledCurColor.setRGB(def.r * k, def.g * k, def.b * k);
        ledMesh.setColorAt(i, ledCurColor);
      }
      ledMesh.instanceColor.needsUpdate = true;
    }
  };

  update(0);
  return update;
}