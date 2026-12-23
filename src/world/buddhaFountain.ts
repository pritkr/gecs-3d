import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WATER_Y = 0.30;
const BASIN_FLOOR_Y = 0.10;
const BASIN_OUTER_R = 1.55;
const BASIN_INNER_R = 1.28;
const NOZZLE_COUNT = 8;
const NOZZLE_R = 1.19;
const NOZZLE_Y = 0.325;
const ARC_LAND_R = 0.72;
const ARC_PEAK_Y = 0.66;

// Arc constants resolved once at module load so per-droplet maths in the
// animation tick is pure multiply/add (identical values, same op order).
const ARC_R_DELTA = ARC_LAND_R - NOZZLE_R;
const ARC_Y_DELTA = WATER_Y - NOZZLE_Y;
const ARC_HEIGHT_K = (ARC_PEAK_Y - (NOZZLE_Y + WATER_Y) * 0.5) * 4;

// ---------------------------------------------------------------------------
// Deterministic PRNG & procedural canvas helpers
// ---------------------------------------------------------------------------

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 0x100000000;
}

function valueNoise2(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function periodicFbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(u * freq, v * freq, freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D canvas context');
  return [canvas, ctx];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Procedural PBR texture sets (zero external assets)
// ---------------------------------------------------------------------------

interface StoneMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function createSandstoneMaps(
  baseRgb: readonly [number, number, number],
  veinRgb: readonly [number, number, number],
  roughBase: number,
  roughVar: number,
  seed: number,
  repeat = 2,
): StoneMaps {
  const size = 256;
  const [ac, actx] = createCanvas(size);
  const [rc, rctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const aImg = actx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const ad = aImg.data;
  const rd = rImg.data;
  const bd = bImg.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = periodicFbm(u, v, 6, 4, seed);
      const n2 = periodicFbm(u + n1 * 0.14, v * 2.0, 12, 3, seed + 31);
      const grain = hash2(x, y, seed + 193) * 0.08 - 0.04;
      const band = Math.sin((v * Math.PI * 6) + n1 * 3.8) * 0.5 + 0.5;
      const mix = clamp01(n2 * 0.55 + band * 0.25 + grain);
      const bright = 0.90 + (n1 - 0.5) * 0.18 + grain * 0.7;

      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(clamp01((baseRgb[0] + (veinRgb[0] - baseRgb[0]) * mix * 0.35) * bright) * 255);
      ad[idx + 1] = Math.round(clamp01((baseRgb[1] + (veinRgb[1] - baseRgb[1]) * mix * 0.35) * bright) * 255);
      ad[idx + 2] = Math.round(clamp01((baseRgb[2] + (veinRgb[2] - baseRgb[2]) * mix * 0.35) * bright) * 255);
      ad[idx + 3] = 255;

      const rv = clamp01(roughBase + (n2 - 0.5) * roughVar + grain * 0.5);
      const rByte = Math.round(rv * 255);
      rd[idx] = rByte;
      rd[idx + 1] = rByte;
      rd[idx + 2] = rByte;
      rd[idx + 3] = 255;

      const bv = clamp01(0.5 + (n1 - 0.5) * 0.45 + (n2 - 0.5) * 0.3 + grain * 1.4);
      const bByte = Math.round(bv * 255);
      bd[idx] = bByte;
      bd[idx + 1] = bByte;
      bd[idx + 2] = bByte;
      bd[idx + 3] = 255;
    }
  }

  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    map: configure(ac, true),
    roughnessMap: configure(rc, false),
    bumpMap: configure(bc, false),
  };
}

function createGraniteMaps(
  baseRgb: readonly [number, number, number],
  fleckDarkRgb: readonly [number, number, number],
  fleckLightRgb: readonly [number, number, number],
  roughBase: number,
  roughVar: number,
  seed: number,
  repeat = 4,
): StoneMaps {
  const size = 256;
  const [ac, actx] = createCanvas(size);
  const [rc, rctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const aImg = actx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const ad = aImg.data;
  const rd = rImg.data;
  const bd = bImg.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = periodicFbm(u, v, 5, 3, seed);
      const mid = periodicFbm(u + macro * 0.08, v, 14, 3, seed + 41);
      const crystal = hash2(x, y, seed + 211);
      const speck = hash2(Math.floor(x / 2), Math.floor(y / 2), seed + 307);

      const darkMix = smoothstep(0.60, 0.90, crystal) * 0.55 + (1 - mid) * 0.25;
      const lightMix = smoothstep(0.76, 0.98, speck) * smoothstep(0.50, 0.92, crystal) * 0.45;
      const sheen = 0.92 + (macro - 0.5) * 0.14;

      let r = baseRgb[0] * (1 - darkMix) + fleckDarkRgb[0] * darkMix;
      let g = baseRgb[1] * (1 - darkMix) + fleckDarkRgb[1] * darkMix;
      let b = baseRgb[2] * (1 - darkMix) + fleckDarkRgb[2] * darkMix;
      r = clamp01((r * (1 - lightMix) + fleckLightRgb[0] * lightMix) * sheen);
      g = clamp01((g * (1 - lightMix) + fleckLightRgb[1] * lightMix) * sheen);
      b = clamp01((b * (1 - lightMix) + fleckLightRgb[2] * lightMix) * sheen);

      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(r * 255);
      ad[idx + 1] = Math.round(g * 255);
      ad[idx + 2] = Math.round(b * 255);
      ad[idx + 3] = 255;

      // Polished granite with slight micro-variation around crystal flecks
      const rv = clamp01(roughBase + (mid - 0.5) * roughVar + (darkMix - lightMix) * 0.03);
      const rByte = Math.round(rv * 255);
      rd[idx] = rByte;
      rd[idx + 1] = rByte;
      rd[idx + 2] = rByte;
      rd[idx + 3] = 255;

      const bv = clamp01(0.5 + (mid - 0.5) * 0.22 + (crystal - 0.5) * 0.16);
      const bByte = Math.round(bv * 255);
      bd[idx] = bByte;
      bd[idx + 1] = bByte;
      bd[idx + 2] = bByte;
      bd[idx + 3] = 255;
    }
  }

  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    map: configure(ac, true),
    roughnessMap: configure(rc, false),
    bumpMap: configure(bc, false),
  };
}

function createPlasterMarbleMaps(
  baseRgb: readonly [number, number, number],
  veinRgb: readonly [number, number, number],
  roughBase: number,
  roughVar: number,
  seed: number,
  repeat = 2,
): StoneMaps {
  const size = 256;
  const [ac, actx] = createCanvas(size);
  const [rc, rctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const aImg = actx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const ad = aImg.data;
  const rd = rImg.data;
  const bd = bImg.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Soft diagonal mineral veins + subtle honed plaster clouding
      const warp = periodicFbm(u, v, 4, 4, seed);
      const cloud = periodicFbm(u + warp * 0.10, v - warp * 0.08, 8, 3, seed + 53);
      const veinField = Math.sin((u * 2.2 + v * 1.4 + warp * 1.8) * Math.PI * 2);
      const vein = smoothstep(0.68, 0.96, Math.abs(veinField)) * (0.45 + 0.55 * cloud);
      const pore = hash2(x, y, seed + 257) * 0.05 - 0.025;
      const bright = 0.95 + (cloud - 0.5) * 0.10 + pore * 0.5;

      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(clamp01((baseRgb[0] + (veinRgb[0] - baseRgb[0]) * vein * 0.28) * bright) * 255);
      ad[idx + 1] = Math.round(clamp01((baseRgb[1] + (veinRgb[1] - baseRgb[1]) * vein * 0.28) * bright) * 255);
      ad[idx + 2] = Math.round(clamp01((baseRgb[2] + (veinRgb[2] - baseRgb[2]) * vein * 0.28) * bright) * 255);
      ad[idx + 3] = 255;

      // Honed sheen variation: veins/highlights slightly smoother, micro-pores slightly rougher
      const rv = clamp01(roughBase + (cloud - 0.5) * roughVar - vein * 0.05 + pore * 0.6);
      const rByte = Math.round(rv * 255);
      rd[idx] = rByte;
      rd[idx + 1] = rByte;
      rd[idx + 2] = rByte;
      rd[idx + 3] = 255;

      const bv = clamp01(0.5 + (cloud - 0.5) * 0.28 - vein * 0.14 + pore * 1.2);
      const bByte = Math.round(bv * 255);
      bd[idx] = bByte;
      bd[idx + 1] = bByte;
      bd[idx + 2] = bByte;
      bd[idx + 3] = 255;
    }
  }

  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  return {
    map: configure(ac, true),
    roughnessMap: configure(rc, false),
    bumpMap: configure(bc, false),
  };
}

function createBasinFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const rng = makeRng(44927);

  // Serene slate-teal submerged stone basin floor with darker depth under pedestal
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.12, size * 0.5, size * 0.5, size * 0.52);
  grad.addColorStop(0, '#1e3c42');
  grad.addColorStop(0.58, '#29565e');
  grad.addColorStop(0.86, '#396b72');
  grad.addColorStop(1, '#4f7373');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric stone joint lines
  ctx.strokeStyle = 'rgba(20, 40, 45, 0.30)';
  ctx.lineWidth = 1.4;
  for (const r of [0.30, 0.39, 0.46]) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(size * 0.5 + Math.cos(a) * size * 0.28, size * 0.5 + Math.sin(a) * size * 0.28);
    ctx.lineTo(size * 0.5 + Math.cos(a) * size * 0.5, size * 0.5 + Math.sin(a) * size * 0.5);
    ctx.stroke();
  }

  // Scattered subtle submerged river pebbles / stone speckles
  for (let i = 0; i < 180; i++) {
    const a = rng() * Math.PI * 2;
    const rad = size * (0.29 + rng() * 0.19);
    const px = size * 0.5 + Math.cos(a) * rad;
    const py = size * 0.5 + Math.sin(a) * rad;
    const r = 1.2 + rng() * 2.6;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(130, 170, 172, 0.16)' : 'rgba(16, 36, 40, 0.18)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dx = u - 0.5;
      const dy = v - 0.5;
      const r = Math.hypot(dx, dy);
      const radial = Math.sin(r * Math.PI * 24) * 0.35 + Math.sin(r * Math.PI * 44) * 0.18;
      const organic = periodicFbm(u, v, 8, 3, 773) * 0.9;
      h[y * size + x] = radial + organic;
    }
  }

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const gx = ((h[y * size + xp] ?? 0) - (h[y * size + xm] ?? 0)) * strength;
      const gy = ((h[yp * size + x] ?? 0) - (h[ym * size + x] ?? 0)) * strength;
      const inv = 1 / Math.hypot(gx, gy, 1);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-gx * inv) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-gy * inv) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Geometry utilities (safe non-indexed merging with vertex AO colors)
// ---------------------------------------------------------------------------

function prepareForMerge(
  src: THREE.BufferGeometry,
  shade?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number,
  dampness?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number,
): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  // Resolve each attribute once: getAttribute() walks the attribute map.
  const pos = g.getAttribute('position');
  let norm = g.getAttribute('normal');
  if (!norm) {
    g.computeVertexNormals();
    norm = g.getAttribute('normal')!;
  }
  const count = pos.count;

  if (!g.getAttribute('uv')) {
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.9 + 0.5;
      uvs[i * 2 + 1] = pos.getY(i) * 0.9;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const s = shade ? shade(x, y, z, nx, ny, nz) : 1.0;
    const damp = dampness ? clamp01(dampness(x, y, z, nx, ny, nz)) : 0.0;
    // Slight warm tint in dry stone shadows; cool-slate darkening where damp/submerged
    const rTint = 1.0 - damp * 0.08;
    const gTint = (0.96 + 0.04 * s) * (1.0 - damp * 0.03);
    const bTint = (0.91 + 0.09 * s) * (1.0 + damp * 0.04);
    colors[i * 3] = Math.min(1.04, s * rTint);
    colors[i * 3 + 1] = Math.min(1.03, s * gTint);
    colors[i * 3 + 2] = Math.min(1.01, s * bTint);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Keep only matching standard attributes
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeSafe(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('mergeGeometries returned null in buddhaFountain.ts');
  return merged;
}

/**
 * Builds a tapered organic tube along a CatmullRomCurve3 with variable radius
 * and optional elliptical flattening (for arms, legs, fingers, robe folds).
 */
function buildTaperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegs: number,
  radialSegs: number,
  radiusAt: (u: number, theta: number) => number,
  capEnds = true,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringStride = radialSegs + 1;
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const p = curve.getPointAt(u);
    const n = frames.normals[i]!;
    const b = frames.binormals[i]!;

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const r = radiusAt(u, theta);
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      positions.push(
        p.x + r * (ct * n.x + st * b.x),
        p.y + r * (ct * n.y + st * b.y),
        p.z + r * (ct * n.z + st * b.z),
      );
      uvs.push(v, u);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + j + 1;
      const d = i * ringStride + j + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  if (capEnds) {
    const p0 = curve.getPointAt(0);
    const c0 = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(c0, j + 1, j);
    }
    const p1 = curve.getPointAt(1);
    const c1 = positions.length / 3;
    positions.push(p1.x, p1.y, p1.z);
    uvs.push(0.5, 1);
    const lastRow = tubularSegs * ringStride;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(c1, lastRow + j, lastRow + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Sculpted lotus petals & pedestal
// ---------------------------------------------------------------------------

function buildLotusPetal(
  length: number,
  maxWidth: number,
  thickness: number,
  cupDepth: number,
  curveOut: number,
  downward: boolean,
): THREE.BufferGeometry {
  const uSegs = 6; // width
  const vSegs = 7; // length
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = uSegs + 1;
  const dir = downward ? -1 : 1;

  // Front face (outer convex sculpted surface) + back face (inner concave face)
  for (let side = 0; side < 2; side++) {
    const isOuter = side === 0;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      // Classic lotus petal silhouette: rounded belly, pointed acuminate tip
      const widthEnv = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1 - 0.14 * v * v);
      const halfW = maxWidth * 0.5 * widthEnv;
      const y = dir * v * length;
      const flare = Math.sin(v * Math.PI * 0.78) * curveOut + Math.pow(v, 2.8) * (downward ? 0.045 : -0.025);
      const edgeTaper = 1 - Math.pow(v, 1.9) * 0.7;

      for (let iu = 0; iu <= uSegs; iu++) {
        const u = (iu / uSegs) * 2 - 1; // -1..1
        const x = u * halfW;
        const cup = (1 - u * u) * cupDepth * widthEnv;
        const ridge = Math.exp(-u * u * 16) * 0.011 * (1 - v * 0.55);
        const thick = thickness * (0.45 + 0.55 * (1 - u * u)) * edgeTaper;
        const z = flare + cup + (isOuter ? thick * 0.55 + ridge : -thick * 0.45);
        positions.push(x, y, z);
        uvs.push((u + 1) * 0.5, v);
      }
    }
  }

  const perSide = (vSegs + 1) * stride;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      if (downward) {
        // Flip winding when dir = -1 so outer face always points outward
        indices.push(a, d, b, b, d, c);
        indices.push(perSide + a, perSide + b, perSide + d, perSide + b, perSide + c, perSide + d);
      } else {
        indices.push(a, b, d, b, c, d);
        indices.push(perSide + a, perSide + d, perSide + b, perSide + b, perSide + d, perSide + c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildPedestalAndLotus(): {
  pedestalDryGeo: THREE.BufferGeometry;
  pedestalWetGeo: THREE.BufferGeometry;
  brassAccentGeo: THREE.BufferGeometry;
  glowLensesGeo: THREE.BufferGeometry;
} {
  const dryParts: THREE.BufferGeometry[] = [];
  const wetParts: THREE.BufferGeometry[] = [];
  const brassParts: THREE.BufferGeometry[] = [];
  const lensParts: THREE.BufferGeometry[] = [];

  // Molded Indian padma-pitha drum split cleanly at waterline splash zone (y=0.36)
  // so submerged/splash stone has a damp darkened glossy PBR finish with zero Z-fighting.
  const wetProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, BASIN_FLOOR_Y),
    new THREE.Vector2(0.81, BASIN_FLOOR_Y),
    new THREE.Vector2(0.81, 0.145),
    new THREE.Vector2(0.79, 0.165), // stepped submerged foot fillet
    new THREE.Vector2(0.79, 0.225),
    new THREE.Vector2(0.768, 0.245), // recessed waterline step
    new THREE.Vector2(0.772, 0.282), // torus band at waterline
    new THREE.Vector2(0.745, 0.305),
    new THREE.Vector2(0.735, 0.335),
    new THREE.Vector2(0.73, 0.36),
  ];
  const wetDrum = new THREE.LatheGeometry(wetProfile, 48);
  wetParts.push(
    prepareForMerge(
      wetDrum,
      (_x, y, _z, _nx, ny) => {
        const waterlineAO = 0.62 + 0.30 * smoothstep(BASIN_FLOOR_Y, 0.36, y);
        const stepGroove = 1.0 - 0.10 * Math.exp(-Math.pow((y - 0.245) / 0.018, 2));
        const upLight = 0.90 + ny * 0.10;
        return clamp01(waterlineAO * stepGroove * upLight);
      },
      (_x, y) => 1.0 - 0.55 * smoothstep(0.28, 0.36, y),
    ),
  );
  wetDrum.dispose();

  const dryProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.73, 0.36),
    new THREE.Vector2(0.72, 0.382), // lower splash collar fillet
    new THREE.Vector2(0.695, 0.402),
    new THREE.Vector2(0.708, 0.422), // projecting stepped cyma band
    new THREE.Vector2(0.652, 0.448),
    new THREE.Vector2(0.622, 0.468),
    new THREE.Vector2(0.606, 0.488), // recessed kantha waist shadow groove
    new THREE.Vector2(0.606, 0.532),
    new THREE.Vector2(0.630, 0.552), // lower step back out
    new THREE.Vector2(0.665, 0.578),
    new THREE.Vector2(0.684, 0.606), // projecting kumuda torus nose
    new THREE.Vector2(0.682, 0.642),
    new THREE.Vector2(0.655, 0.674),
    new THREE.Vector2(0.645, 0.778),
    new THREE.Vector2(0.632, 0.858),
    new THREE.Vector2(0.646, 0.880), // stepped lotus throne lip
    new THREE.Vector2(0.626, 0.906),
    new THREE.Vector2(0.588, 0.930),
    new THREE.Vector2(0.555, 0.946),
    new THREE.Vector2(0.0, 0.95),
  ];
  const dryDrum = new THREE.LatheGeometry(dryProfile, 48);
  dryParts.push(
    prepareForMerge(
      dryDrum,
      (_x, y, _z, _nx, ny) => {
        const waistAO = 1 - Math.exp(-Math.pow((y - 0.51) / 0.058, 2)) * 0.24;
        const collarAO = 1 - Math.exp(-Math.pow((y - 0.398) / 0.016, 2)) * 0.12;
        const underLipAO = 1 - Math.exp(-Math.pow((y - 0.856) / 0.018, 2)) * 0.12;
        const moldingHighlight = Math.exp(-Math.pow((y - 0.608) / 0.022, 2)) * 0.05;
        const upLight = 0.91 + ny * 0.09;
        return clamp01((waistAO * collarAO * underLipAO + moldingHighlight) * upLight);
      },
      (_x, y) => 0.45 * (1 - smoothstep(0.36, 0.44, y)),
    ),
  );
  dryDrum.dispose();

  // Lower downward-curving ring of 16 carved lotus petals
  const lowerPetalProto = buildLotusPetal(0.205, 0.245, 0.036, 0.032, 0.085, true);
  const count = 16;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const p = lowerPetalProto.clone();
    p.rotateX(0.32);
    p.translate(0, 0.665, 0.635);
    p.rotateY(angle);
    dryParts.push(
      prepareForMerge(p, (x, y, z) => {
        const r = Math.hypot(x, z);
        const rim = smoothstep(0.62, 0.76, r);
        const base = smoothstep(0.50, 0.65, y);
        return 0.78 + 0.14 * rim + 0.08 * base;
      }),
    );
    p.dispose();
  }
  lowerPetalProto.dispose();

  // Upper upward-cupping ring of 16 main lotus petals (offset by half step)
  const upperPetalProto = buildLotusPetal(0.27, 0.265, 0.042, 0.038, 0.095, false);
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    const p = upperPetalProto.clone();
    p.rotateX(0.14);
    p.translate(0, 0.67, 0.63);
    p.rotateY(angle);
    dryParts.push(
      prepareForMerge(p, (x, y, z) => {
        const r = Math.hypot(x, z);
        const tip = smoothstep(0.66, 0.90, y);
        const outer = smoothstep(0.63, 0.76, r);
        return 0.76 + 0.13 * tip + 0.11 * outer;
      }),
    );
    p.dispose();
  }
  upperPetalProto.dispose();

  // Inner smaller petal tier cradling the lotus cushion
  const innerPetalProto = buildLotusPetal(0.155, 0.195, 0.028, 0.024, 0.045, false);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const p = innerPetalProto.clone();
    p.rotateX(-0.08);
    p.translate(0, 0.79, 0.61);
    p.rotateY(angle);
    dryParts.push(
      prepareForMerge(p, (_x, y) => 0.80 + smoothstep(0.79, 0.94, y) * 0.18),
    );
    p.dispose();
  }
  innerPetalProto.dispose();

  // Royal antique brass bead collar dividing lower & upper lotus petals
  const beadGeo = new THREE.SphereGeometry(0.021, 8, 6);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const b = beadGeo.clone();
    b.translate(Math.sin(a) * 0.678, 0.668, Math.cos(a) * 0.678);
    brassParts.push(prepareForMerge(b, () => 0.96));
    b.dispose();
  }
  beadGeo.dispose();

  // Fine antique brass trim rings framing the lotus throne cushion & waist
  const seatRing = new THREE.TorusGeometry(0.618, 0.009, 8, 48);
  seatRing.rotateX(Math.PI / 2);
  seatRing.translate(0, 0.892, 0);
  brassParts.push(prepareForMerge(seatRing, () => 1.0));
  seatRing.dispose();

  const waistRing = new THREE.TorusGeometry(0.616, 0.008, 8, 48);
  waistRing.rotateX(Math.PI / 2);
  waistRing.translate(0, 0.542, 0);
  brassParts.push(prepareForMerge(waistRing, () => 0.92));
  waistRing.dispose();

  // 8 subtle recessed warm-amber underwater sanctuary light lenses around pedestal base
  const lensGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.016, 12);
  const bezelGeo = new THREE.TorusGeometry(0.032, 0.007, 6, 14);
  bezelGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const a = ((i + 0.5) / NOZZLE_COUNT) * Math.PI * 2;
    const lx = Math.sin(a) * 0.825;
    const lz = Math.cos(a) * 0.825;
    const lens = lensGeo.clone();
    lens.translate(lx, BASIN_FLOOR_Y + 0.016, lz);
    lensParts.push(prepareForMerge(lens, () => 1.0));
    lens.dispose();

    const bezel = bezelGeo.clone();
    bezel.translate(lx, BASIN_FLOOR_Y + 0.018, lz);
    brassParts.push(prepareForMerge(bezel, () => 0.95));
    bezel.dispose();
  }
  lensGeo.dispose();
  bezelGeo.dispose();

  return {
    pedestalDryGeo: mergeSafe(dryParts),
    pedestalWetGeo: mergeSafe(wetParts),
    brassAccentGeo: mergeSafe(brassParts),
    glowLensesGeo: mergeSafe(lensParts),
  };
}

// ---------------------------------------------------------------------------
// Sculpted Buddha murti (Sarnath/Gupta classical serene proportions)
// ---------------------------------------------------------------------------

function buildHeadAndFeatures(): {
  headStone: THREE.BufferGeometry;
  hairCap: THREE.BufferGeometry;
  curlMatrices: THREE.Matrix4[];
} {
  const stoneParts: THREE.BufferGeometry[] = [];

  // Head center & serene oval sculpting
  const cx = 0;
  const cy = 2.155;
  const cz = 0.032;
  const latSegs = 40;
  const lonSegs = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let ilat = 0; ilat <= latSegs; ilat++) {
    const v = ilat / latSegs;
    const phi = v * Math.PI; // 0 = crown (+Y), PI = chin/neck (-Y)
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let ilon = 0; ilon <= lonSegs; ilon++) {
      const u = ilon / lonSegs;
      const theta = u * Math.PI * 2; // 0 = +Z (front face)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Base anatomical oval cranium
      let rx = 0.146;
      let ry = 0.184;
      let rz = 0.160;

      // Gently broader upper cranium, calmer oval jaw tapering to rounded chin
      const upper = smoothstep(0.0, 0.7, cosP);
      const lower = smoothstep(0.0, -0.85, cosP);
      rx *= 1 + 0.045 * upper - 0.19 * lower;
      rz *= 1 + 0.03 * upper - 0.12 * lower;
      if (cosP < 0 && cosT < 0) {
        // Trim back of jaw neatly toward neck
        rz *= 1 - 0.10 * lower;
      }

      // Convert base direction into local head coordinates before facial relief
      let px = rx * sinP * sinT;
      let py = ry * cosP;
      let pz = rz * sinP * cosT;

      // Soft ambient occlusion weight
      let ao = 0.99;

      // Only sculpt facial features on the front hemisphere (+Z)
      const frontMask = smoothstep(0.15, 0.65, cosT);
      if (frontMask > 0.001) {
        const ax = Math.abs(px);

        // Forehead smoothness & gentle fullness
        const forehead = Math.exp(-Math.pow((py - 0.078) / 0.048, 2) - Math.pow(px / 0.105, 2));
        pz += 0.008 * forehead * frontMask;

        // Subtle arched brow ridges (sweeping calm curves)
        const browY = 0.050 + 0.013 * Math.sin(Math.min(1, ax / 0.088) * Math.PI);
        const brow =
          Math.exp(-Math.pow((py - browY) / 0.014, 2)) *
          Math.exp(-Math.pow((ax - 0.046) / 0.038, 2));
        pz += 0.012 * brow * frontMask;
        ao += 0.02 * brow * frontMask;

        // Shallow serene eye sockets beneath brows
        const socket =
          Math.exp(-Math.pow((py - 0.019) / 0.022, 2)) *
          Math.exp(-Math.pow((ax - 0.049) / 0.029, 2));
        pz -= 0.015 * socket * frontMask;
        ao -= 0.10 * socket * frontMask;

        // Closed downward-gazing almond upper eyelids (bulging softly over socket)
        const lidCurveY = 0.020 - 0.007 * Math.pow((ax - 0.049) / 0.025, 2);
        const upperLid =
          Math.exp(-Math.pow((py - (lidCurveY + 0.006)) / 0.011, 2)) *
          Math.exp(-Math.pow((ax - 0.049) / 0.024, 2));
        const lidCrease =
          Math.exp(-Math.pow((py - (lidCurveY - 0.0045)) / 0.0036, 2)) *
          Math.exp(-Math.pow((ax - 0.049) / 0.022, 2));
        pz += (0.011 * upperLid - 0.005 * lidCrease) * frontMask;
        ao -= 0.13 * lidCrease * frontMask;

        // Classic straight refined nose descending smoothly from between brows
        const noseV = clamp01((0.050 - py) / 0.086); // 0 at bridge, 1 at tip
        const noseInRange = smoothstep(-0.042, -0.026, py) * smoothstep(0.068, 0.038, py);
        const noseWidth = 0.013 + 0.009 * Math.pow(noseV, 1.6);
        const noseProfile = Math.sin(Math.min(1, noseV * 0.92 + 0.06) * Math.PI * 0.62);
        const noseBridge = Math.exp(-Math.pow(ax / noseWidth, 2)) * noseInRange;
        pz += (0.014 + 0.024 * noseProfile) * noseBridge * frontMask;

        // Soft nostril wings (alae)
        const ala =
          Math.exp(-Math.pow((py + 0.028) / 0.011, 2)) *
          Math.exp(-Math.pow((ax - 0.021) / 0.010, 2));
        const nostrilAO =
          Math.exp(-Math.pow((py + 0.036) / 0.005, 2)) *
          Math.exp(-Math.pow((ax - 0.015) / 0.007, 2));
        pz += (0.010 * ala - 0.005 * nostrilAO) * frontMask;
        ao -= 0.14 * nostrilAO * frontMask;

        // Calm gentle cheeks
        const cheek =
          Math.exp(-Math.pow((py + 0.024) / 0.042, 2)) *
          Math.exp(-Math.pow((ax - 0.066) / 0.034, 2));
        pz += 0.013 * cheek * frontMask;

        // Subtle philtrum groove above lips
        const philtrum =
          Math.exp(-Math.pow((py + 0.051) / 0.012, 2)) *
          Math.exp(-Math.pow(ax / 0.009, 2));
        pz -= 0.004 * philtrum * frontMask;

        // Serene softly smiling lips
        const smileLift = 0.0045 * Math.pow(ax / 0.036, 2);
        const lipSpan = Math.exp(-Math.pow(ax / 0.035, 2));
        const cupid = 0.0022 * Math.exp(-Math.pow(ax / 0.009, 2));
        const upperLipY = -0.067 + smileLift + cupid;
        const lowerLipY = -0.083 + smileLift * 0.7;
        const mouthPartY = -0.0755 + smileLift;

        const upperLip = Math.exp(-Math.pow((py - upperLipY) / 0.0085, 2)) * lipSpan;
        const lowerLip = Math.exp(-Math.pow((py - lowerLipY) / 0.0095, 2)) * lipSpan * 0.92;
        const mouthPart = Math.exp(-Math.pow((py - mouthPartY) / 0.0034, 2)) * lipSpan;
        const mouthCorner =
          Math.exp(-Math.pow((py + 0.070) / 0.007, 2)) *
          Math.exp(-Math.pow((ax - 0.034) / 0.008, 2));
        pz += (0.0115 * upperLip + 0.0125 * lowerLip - 0.0055 * mouthPart - 0.004 * mouthCorner) * frontMask;
        ao -= (0.14 * mouthPart + 0.09 * mouthCorner) * frontMask;

        // Soft chin tuck and serene rounded chin
        const chinDip = Math.exp(-Math.pow((py + 0.104) / 0.012, 2)) * Math.exp(-Math.pow(ax / 0.035, 2));
        const chin = Math.exp(-Math.pow((py + 0.132) / 0.024, 2)) * Math.exp(-Math.pow(ax / 0.038, 2));
        pz += (0.011 * chin - 0.006 * chinDip) * frontMask;
        ao -= 0.07 * chinDip * frontMask;
      }

      // Soften chin bottom transition into neck
      if (py < -0.115 && cosT < 0.25) {
        ao -= 0.10 * smoothstep(-0.115, -0.16, py);
      }

      positions.push(cx + px, cy + py, cz + pz);
      uvs.push(u, v);
      const s = clamp01(ao);
      colors.push(s, s * (0.96 + 0.04 * s), s * (0.91 + 0.09 * s));
    }
  }

  const stride = lonSegs + 1;
  for (let ilat = 0; ilat < latSegs; ilat++) {
    for (let ilon = 0; ilon < lonSegs; ilon++) {
      const a = ilat * stride + ilon;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  headGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  headGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  headGeo.setIndex(indices);
  headGeo.computeVertexNormals();
  stoneParts.push(prepareForMerge(headGeo, (_x, _y, _z, _nx, ny) => 0.90 + 0.11 * smoothstep(-0.8, 0.7, ny)));
  // Re-apply our sculpted AO color into the non-indexed head copy
  {
    const srcColor = headGeo.getAttribute('color');
    const dst = stoneParts[stoneParts.length - 1]!;
    const idxAttr = headGeo.getIndex()!;
    const dstColor = dst.getAttribute('color');
    for (let i = 0; i < idxAttr.count; i++) {
      const vi = idxAttr.getX(i);
      const ao = srcColor.getX(vi);
      const old = dstColor.getX(i);
      const combined = clamp01(ao * (0.94 + 0.08 * old));
      dstColor.setXYZ(i, combined, combined * (0.96 + 0.04 * combined), combined * (0.91 + 0.09 * combined));
    }
  }
  headGeo.dispose();

  // Peaceful subtle urna medallion centered between brows
  const urna = new THREE.SphereGeometry(0.0085, 10, 8);
  urna.scale(1, 1, 0.45);
  urna.translate(cx, cy + 0.072, cz + 0.156);
  stoneParts.push(prepareForMerge(urna, () => 1.02));
  urna.dispose();

  // Neck with classic three auspicious trivalī creases
  const neckProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const y = 1.81 + t * 0.21;
    let r = 0.128 - 0.036 * Math.sin(t * Math.PI * 0.62);
    // Gentle flaring base meeting shoulders
    r += 0.034 * Math.pow(1 - t, 2.2);
    // Three auspicious subtle horizontal trivalī grooves
    for (const ty of [0.36, 0.54, 0.72]) {
      r -= 0.0042 * Math.exp(-Math.pow((t - ty) / 0.045, 2));
    }
    neckProfile.push(new THREE.Vector2(r, y));
  }
  const neck = new THREE.LatheGeometry(neckProfile, 28);
  neck.scale(1.02, 1, 0.92);
  neck.translate(0, 0, 0.018);
  stoneParts.push(
    prepareForMerge(neck, (_x, y, z) => {
      const t = (y - 1.81) / 0.21;
      let trivaliAO = 1.0;
      for (const ty of [0.36, 0.54, 0.72]) {
        trivaliAO -= 0.08 * Math.exp(-Math.pow((t - ty) / 0.045, 2));
      }
      // Subtle chin shadow beneath jaw
      const underChin = z > 0.04 ? 1 - 0.14 * smoothstep(0.65, 0.98, t) : 1.0;
      return clamp01(0.95 * trivaliAO * underChin);
    }),
  );
  neck.dispose();

  // Sculpted elongated earlobes (left & right mirrored)
  for (const side of [-1, 1]) {
    // Upper outer ear shell / helix curve
    const earCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.138, 2.212, 0.025),
      new THREE.Vector3(side * 0.168, 2.220, -0.002),
      new THREE.Vector3(side * 0.175, 2.150, -0.008),
      new THREE.Vector3(side * 0.166, 2.055, 0.002),
      new THREE.Vector3(side * 0.158, 1.972, 0.012),
      new THREE.Vector3(side * 0.148, 1.930, 0.018),
    ]);
    const earShell = buildTaperedTube(
      earCurve,
      20,
      10,
      (u, theta) => {
        const lobeFlare = smoothstep(0.55, 0.88, u) * 0.007;
        const tipTaper = 1 - Math.pow(smoothstep(0.86, 1.0, u), 1.6) * 0.42;
        const base = (0.017 + lobeFlare) * tipTaper;
        // Flatten ears gently front-to-back
        return base * (0.72 + 0.34 * Math.abs(Math.sin(theta)));
      },
      true,
    );
    stoneParts.push(
      prepareForMerge(earShell, (x, y) => {
        const innerAO = smoothstep(0.136, 0.172, Math.abs(x));
        const bottom = smoothstep(1.93, 2.18, y);
        return 0.78 + 0.14 * innerAO + 0.08 * bottom;
      }),
    );
    earShell.dispose();

    // Subtle rounded pendulous earlobe base (classic elongated Buddha lobe)
    const lobeDrop = new THREE.SphereGeometry(0.019, 10, 8);
    lobeDrop.scale(0.68, 1.85, 0.92);
    lobeDrop.translate(side * 0.156, 1.975, 0.013);
    stoneParts.push(prepareForMerge(lobeDrop, () => 0.92));
    lobeDrop.dispose();

    // Inner concha backing plate connecting ear smoothly to side of head
    const concha = new THREE.SphereGeometry(0.036, 10, 10);
    concha.scale(0.42, 1.45, 0.72);
    concha.translate(side * 0.142, 2.150, 0.004);
    stoneParts.push(prepareForMerge(concha, () => 0.80));
    concha.dispose();
  }

  // Hair cap + ushnisha (sculpted dark-warm stone crown) + instanced snail-shell curls
  const hairParts: THREE.BufferGeometry[] = [];
  const capGeo = new THREE.SphereGeometry(0.157, 30, 22, 0, Math.PI * 2, 0, Math.PI * 0.62);
  capGeo.scale(1.0, 1.15, 1.08);
  // Subtle rounded brow-arc hairline shift back at the forehead
  {
    const pos = capGeo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      if (z > 0.02) {
        // Gentle forehead hairline raised slightly in front
        const lift = smoothstep(0.02, 0.15, z) * 0.048 * Math.exp(-Math.pow(x / 0.125, 2));
        y += lift;
      } else {
        // Wrap gently down toward the nape at back of head
        const drop = smoothstep(0.02, -0.14, z) * 0.068;
        y -= drop;
      }
      pos.setXYZ(i, x, y, z);
    }
    capGeo.computeVertexNormals();
  }
  capGeo.translate(cx, cy + 0.026, cz - 0.012);
  hairParts.push(prepareForMerge(capGeo, (_x, y) => 0.78 + 0.16 * smoothstep(2.14, 2.38, y)));
  capGeo.dispose();

  // Ushnisha dome (smooth cranial protuberance)
  const ushnisha = new THREE.SphereGeometry(0.089, 24, 18);
  ushnisha.scale(1.0, 0.90, 1.02);
  ushnisha.translate(cx, 2.395, cz - 0.010);
  hairParts.push(prepareForMerge(ushnisha, (_x, y) => 0.80 + 0.18 * smoothstep(2.33, 2.48, y)));
  ushnisha.dispose();

  // Distribute tightly curled snail-shell beads over hair cap + ushnisha
  const curlMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  // Main scalp curls (~165)
  const scalpTotal = 260;
  for (let i = 0; i < scalpTotal; i++) {
    const t = (i + 0.5) / scalpTotal;
    const ny = 1 - 1.62 * t; // from top +1 down to -0.62
    if (ny < -0.52) continue;
    const rHoriz = Math.sqrt(Math.max(0, 1 - ny * ny));
    const phi = i * goldenAngle;
    const nx = Math.cos(phi) * rHoriz;
    const nz = Math.sin(phi) * rHoriz;

    // Exclude the calm forehead and face region cleanly (symmetrical curved hairline)
    const hairlineY = nz > 0 ? 0.36 + 0.22 * nz : -0.34 * (-nz);
    if (ny < hairlineY) continue;
    // Also skip the very top where the ushnisha sits
    if (ny > 0.885) continue;

    // Project onto cap surface
    const lx = nx * 0.160;
    let ly = ny * 0.184;
    const lz = nz * 0.172;
    if (lz > 0.02) {
      ly += smoothstep(0.02, 0.15, lz) * 0.044 * Math.exp(-Math.pow(lx / 0.125, 2));
    } else {
      ly -= smoothstep(0.02, -0.14, lz) * 0.062;
    }

    const px = cx + lx;
    const py = cy + 0.026 + ly;
    const pz = cz - 0.012 + lz;

    // Keep curls clearly clear of upper ear roots
    if (Math.abs(px) > 0.132 && py < 2.21 && pz > -0.02 && pz < 0.05) continue;

    normal.set(nx, ny, nz).normalize();
    dummy.position.set(px, py, pz);
    dummy.quaternion.setFromUnitVectors(upVec, normal);
    const sc = 0.94 + (i % 5) * 0.025;
    dummy.scale.set(sc, sc * 0.92, sc);
    dummy.updateMatrix();
    curlMatrices.push(dummy.matrix.clone());
  }

  // Ushnisha curls (~48 slightly finer curls crowning the top)
  const ushTotal = 72;
  for (let i = 0; i < ushTotal; i++) {
    const t = (i + 0.5) / ushTotal;
    const ny = 1 - 1.32 * t;
    if (ny < -0.22) continue;
    const rHoriz = Math.sqrt(Math.max(0, 1 - ny * ny));
    const phi = i * goldenAngle + 0.6;
    const nx = Math.cos(phi) * rHoriz;
    const nz = Math.sin(phi) * rHoriz;

    const px = cx + nx * 0.089;
    const py = 2.395 + ny * 0.080;
    const pz = cz - 0.010 + nz * 0.091;

    normal.set(nx, ny, nz).normalize();
    dummy.position.set(px, py, pz);
    dummy.quaternion.setFromUnitVectors(upVec, normal);
    const sc = 0.78 + (i % 4) * 0.022;
    dummy.scale.set(sc, sc * 0.95, sc);
    dummy.updateMatrix();
    curlMatrices.push(dummy.matrix.clone());
  }

  return {
    headStone: mergeSafe(stoneParts),
    hairCap: mergeSafe(hairParts),
    curlMatrices,
  };
}

function buildTorsoAndRobe(raised: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Custom anatomical lofted torso wearing smooth draped sanghati robe (y=1.06 -> 1.85)
  const ySegs = 28;
  const tSegs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= ySegs; iy++) {
    const v = iy / ySegs;
    const y = 1.06 + v * 0.79; // 1.06 -> 1.85

    // Classical Gupta broad shoulders, slender poised waist, serene full hips
    let rx = 0.245;
    let rz = 0.165;
    let zOff = 0.0;

    if (v < 0.34) {
      // Hips narrowing smoothly to waist
      const t = v / 0.34;
      rx = 0.255 - 0.068 * smoothstep(0, 1, t);
      rz = 0.172 - 0.036 * smoothstep(0, 1, t);
      zOff = 0.018 * (1 - t);
    } else if (v < 0.76) {
      // Waist expanding calmly into chest & ribcage
      const t = (v - 0.34) / 0.42;
      rx = 0.187 + 0.098 * smoothstep(0, 1, t);
      rz = 0.136 + 0.040 * smoothstep(0, 1, t);
      zOff = 0.014 * Math.sin(t * Math.PI);
    } else {
      // Broad sloping shoulders tapering gracefully into neck base
      const t = (v - 0.76) / 0.24;
      rx = 0.285 - 0.160 * Math.pow(t, 1.35);
      rz = 0.176 - 0.062 * Math.pow(t, 1.25);
      zOff = 0.012 * t;
    }

    for (let it = 0; it <= tSegs; it++) {
      const u = it / tSegs;
      const theta = u * Math.PI * 2;
      const st = Math.sin(theta);
      const ct = Math.cos(theta);

      // Gentle pectoral fullness on front, subtle scapula/spine softness on back
      let modR = 0;
      if (ct > 0) {
        const chestBand = Math.exp(-Math.pow((v - 0.67) / 0.14, 2));
        const pec = Math.exp(-Math.pow((Math.abs(st) - 0.42) / 0.34, 2));
        modR += 0.013 * chestBand * pec * ct;
      } else {
        const spine = Math.exp(-Math.pow(st / 0.22, 2)) * (1 - Math.abs(v - 0.55));
        modR -= 0.008 * spine * (-ct);
      }

      // Classical U-shaped Sarnath/Mathura sanghati robe folds draped across torso
      const uDip = ct > 0 ? 0.135 * (1 - st * st) * ct : 0.055 * (1 - st * st) * (-ct);
      const foldPhase = (v + uDip) * Math.PI * 11.5;
      const foldMask = smoothstep(0.06, 0.20, v) * smoothstep(0.95, 0.76, v);
      const foldWave = Math.sin(foldPhase) * 0.0052 * foldMask;
      // Diagonal monastic shawl fold crossing left chest slightly stronger
      const diagPhase = (v - st * 0.28) * Math.PI * 6.5;
      const diagWave = Math.sin(diagPhase) * 0.0028 * smoothstep(0.32, 0.78, v);

      const totalMod = modR + foldWave + diagWave;
      const px = (rx + totalMod) * st;
      const pz = zOff + (rz + totalMod) * ct;

      positions.push(px, y, pz);
      uvs.push(u * 2, v * 2);

      // Subtle stone AO inside robe pleat valleys and under-chest
      const foldAO = clamp01(0.96 + Math.sin(foldPhase) * 0.055 * foldMask + diagWave * 4.5);
      const baseAO = 0.86 + 0.14 * smoothstep(0.0, 0.30, v);
      const ao = clamp01(foldAO * baseAO);
      colors.push(ao, ao * (0.96 + 0.04 * ao), ao * (0.91 + 0.09 * ao));
    }
  }

  const stride = tSegs + 1;
  for (let iy = 0; iy < ySegs; iy++) {
    for (let it = 0; it < tSegs; it++) {
      const a = iy * stride + it;
      const b = (iy + 1) * stride + it;
      const c = (iy + 1) * stride + it + 1;
      const d = iy * stride + it + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const torsoGeo = new THREE.BufferGeometry();
  torsoGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  torsoGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  torsoGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  torsoGeo.setIndex(indices);
  torsoGeo.computeVertexNormals();
  const torsoMerged = prepareForMerge(torsoGeo);
  // Restore sculpted fold AO into non-indexed copy
  {
    const srcC = torsoGeo.getAttribute('color');
    const idxA = torsoGeo.getIndex()!;
    const dstC = torsoMerged.getAttribute('color');
    for (let i = 0; i < idxA.count; i++) {
      const vi = idxA.getX(i);
      dstC.setXYZ(i, srcC.getX(vi), srcC.getY(vi), srcC.getZ(vi));
    }
  }
  parts.push(torsoMerged);
  torsoGeo.dispose();

  // Raised serene robe neckline collar draping over both shoulders
  const collarPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const ct = Math.cos(a);
    const st = Math.sin(a);
    const dipFront = ct > 0 ? 0.055 * Math.pow(ct, 1.4) : 0.015 * Math.pow(-ct, 1.3);
    collarPts.push(new THREE.Vector3(st * 0.140, 1.815 - dipFront, 0.016 + ct * 0.120));
  }
  const collarCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const collarGeo = buildTaperedTube(collarCurve, 32, 8, () => 0.015, false);
  parts.push(prepareForMerge(collarGeo, (_x, y) => 0.88 + smoothstep(1.75, 1.82, y) * 0.11));
  collarGeo.dispose();

  // Subtle flowing diagonal sanghati edge crossing chest from left shoulder toward waist
  const sashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.19, 1.73, 0.04),
    new THREE.Vector3(-0.13, 1.60, 0.165),
    new THREE.Vector3(-0.01, 1.49, 0.180),
    new THREE.Vector3(0.11, 1.44, 0.155),
    new THREE.Vector3(0.20, 1.42, 0.075),
  ]);
  const sash = buildTaperedTube(sashCurve, 22, 7, (u) => 0.012 + 0.004 * Math.sin(u * Math.PI), true);
  parts.push(prepareForMerge(sash, () => 0.98));
  sash.dispose();

  // Left & Right arms flowing smoothly into draped sleeves & forearms
  for (const side of [-1, 1]) {
    const lifting = raised && side < 0;
    const armCurve = new THREE.CatmullRomCurve3(lifting ? [
      new THREE.Vector3(-.205, 1.668, -.005),
      new THREE.Vector3(-.292, 1.535, .036),
      new THREE.Vector3(-.338, 1.374, .078),
      new THREE.Vector3(-.410, 1.398, .178),
      new THREE.Vector3(-.482, 1.488, .240),
    ] : raised ? [
      new THREE.Vector3(side * 0.205, 1.668, -0.005),
      new THREE.Vector3(side * 0.290, 1.548, 0.002),
      new THREE.Vector3(side * 0.326, 1.380, 0.025),
      new THREE.Vector3(side * 0.312, 1.260, 0.095),
      new THREE.Vector3(side * 0.228, 1.210, 0.200),
      new THREE.Vector3(side * 0.115, 1.190, 0.255),
    ] : [
      new THREE.Vector3(side * 0.235, 1.69, -0.005),
      new THREE.Vector3(side * 0.305, 1.56, 0.002),
      new THREE.Vector3(side * 0.335, 1.38, 0.025),
      new THREE.Vector3(side * 0.318, 1.26, 0.095),
      new THREE.Vector3(side * 0.230, 1.21, 0.200),
      new THREE.Vector3(side * 0.115, 1.19, 0.255),
    ]);
    const armGeo = buildTaperedTube(
      armCurve,
      26,
      14,
      (u, theta) => {
        if (raised) {
          // Smooth monotonic shoulder-to-forearm taper without a bulbous shoulder cap
          const baseR =
            0.072 * (1 - smoothstep(0.28, 0.78, u)) +
            0.056 * smoothstep(0.28, 0.78, u) * (1 - 0.30 * smoothstep(0.84, 1.0, u));
          const capSoften = 1 - 0.08 * Math.exp(-Math.pow(u / 0.09, 2));
          const sleeveFold = Math.sin(u * Math.PI * 13) * 0.0038 * smoothstep(0.22, 0.78, u);
          const underDrape =
            Math.max(0, -Math.sin(theta)) * 0.017 * smoothstep(0.26, 0.70, u) * (1 - smoothstep(0.75, 0.96, u));
          return Math.max(0.036, baseR * capSoften + sleeveFold + underDrape);
        }
        const shoulder = 0.088 * (1 - smoothstep(0.0, 0.35, u));
        const upperArm = 0.073 * smoothstep(0.0, 0.28, u) * (1 - smoothstep(0.55, 1.0, u));
        const forearm = 0.058 * smoothstep(0.42, 0.85, u) * (1 - 0.32 * smoothstep(0.84, 1.0, u));
        const sleeveFold = Math.sin(u * Math.PI * 13) * 0.004 * smoothstep(0.22, 0.78, u);
        // Subtle robe drape hanging lightly beneath elbow & forearm
        const underDrape =
          Math.max(0, -Math.sin(theta)) * 0.018 * smoothstep(0.28, 0.70, u) * (1 - smoothstep(0.75, 0.96, u));
        return Math.max(0.036, shoulder + upperArm + forearm * 0.88 + sleeveFold + underDrape);
      },
      true,
    );
    parts.push(
      prepareForMerge(armGeo, (x, y) => {
        const outer = smoothstep(0.15, 0.36, Math.abs(x));
        const top = smoothstep(1.16, 1.72, y);
        return 0.84 + 0.09 * outer + 0.08 * top;
      }),
    );
    armGeo.dispose();

    if (lifting) {
      const palm = new THREE.SphereGeometry(1, 18, 12);
      palm.scale(.055, .079, .029).rotateZ(.25).translate(-.494, 1.536, .242);
      parts.push(prepareForMerge(palm, () => .96));
      palm.dispose();
      for (let i = 0; i < 5; i++) {
        const finger = new THREE.CapsuleGeometry(.011, [.048,.072,.08,.07,.044][i]!, 4, 7);
        finger.rotateZ(i === 4 ? -.48 : .29 - i*.035);
        finger.translate(-.551 + i*.023, i===4 ? 1.562 : 1.614 + .009*i, .246);
        parts.push(prepareForMerge(finger, () => .98));
        finger.dispose();
      }
      continue;
    }
    // Sculpted draped robe cuff right before the wrist
    const cuffCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.158, 1.244, 0.236),
      new THREE.Vector3(side * 0.154, 1.216, 0.285),
      new THREE.Vector3(side * 0.146, 1.158, 0.275),
      new THREE.Vector3(side * 0.142, 1.162, 0.215),
    ], true);
    const cuff = buildTaperedTube(cuffCurve, 18, 6, () => 0.014, false);
    parts.push(prepareForMerge(cuff, () => 0.93));
    cuff.dispose();
  }

  return mergeSafe(parts);
}

function buildDhyanaMudraHands(raised: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Left hand nestled palm-up in center lap (y = 1.178, z = 0.268), fingers pointing +X
  const addHand = (isRight: boolean) => {
    const sign = isRight ? 1 : -1;
    const baseY = isRight ? 1.196 : 1.174;
    const baseZ = isRight ? 0.272 : 0.266;

    // Rounded cupped palm
    const palm = new THREE.SphereGeometry(0.056, 14, 10);
    palm.scale(1.15, 0.32, 0.82);
    palm.translate(-sign * 0.052, baseY, baseZ);
    parts.push(prepareForMerge(palm, (_x, y) => 0.86 + smoothstep(1.16, 1.22, y) * 0.14));
    palm.dispose();

    // Four relaxed gently curved fingers resting horizontally across the lap
    const fLengths = [0.068, 0.074, 0.070, 0.056];
    const fZOffsets = [0.025, 0.009, -0.008, -0.023];
    for (let f = 0; f < 4; f++) {
      const len = fLengths[f]!;
      const zOff = fZOffsets[f]!;
      const startX = -sign * 0.010;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(startX, baseY - 0.002, baseZ + zOff),
        new THREE.Vector3(startX + sign * len * 0.52, baseY - 0.006, baseZ + zOff),
        new THREE.Vector3(startX + sign * len, baseY + 0.004, baseZ + zOff * 0.92),
      ]);
      const finger = buildTaperedTube(
        curve,
        10,
        7,
        (u) => 0.0095 * (1 - 0.28 * u),
        true,
      );
      parts.push(prepareForMerge(finger, () => 0.95));
      finger.dispose();
    }

    // Thumb gently arching upward to kiss opposite thumb tip (sacred meditation oval)
    const thumbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-sign * 0.060, baseY + 0.004, baseZ + 0.032),
      new THREE.Vector3(-sign * 0.036, baseY + 0.026, baseZ + 0.034),
      new THREE.Vector3(-sign * 0.006, 1.236, 0.296),
    ]);
    const thumb = buildTaperedTube(
      thumbCurve,
      10,
      7,
      (u) => 0.0115 * (1 - 0.25 * u),
      true,
    );
    parts.push(prepareForMerge(thumb, () => 0.99));
    thumb.dispose();
  };

  addHand(false);
  if (!raised) addHand(true);

  return mergeSafe(parts);
}

function buildCrossedLegsAndBaseDrape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Seated draped hip/pelvis mass resting squarely on the lotus cushion
  const baseSeat = new THREE.SphereGeometry(0.42, 26, 14);
  baseSeat.scale(1.16, 0.34, 0.80);
  baseSeat.translate(0, 1.01, 0.04);
  parts.push(
    prepareForMerge(baseSeat, (_x, y, z) => {
      const top = smoothstep(0.90, 1.12, y);
      const front = smoothstep(-0.2, 0.3, z);
      return 0.79 + 0.14 * top + 0.05 * front;
    }),
  );
  baseSeat.dispose();

  // Left & Right thighs sweeping smoothly outward to knees (Padmasana / Lotus Pose)
  for (const side of [-1, 1]) {
    const thighCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 1.09, -0.02),
      new THREE.Vector3(side * 0.32, 1.055, 0.04),
      new THREE.Vector3(side * 0.435, 1.025, 0.135),
      new THREE.Vector3(side * 0.415, 1.012, 0.205),
    ]);
    const thigh = buildTaperedTube(
      thighCurve,
      18,
      14,
      (u, theta) => {
        const base = 0.125 - 0.018 * u;
        const flat = 1 - 0.14 * Math.abs(Math.sin(theta));
        const fold = Math.sin(u * Math.PI * 8) * 0.003;
        return base * flat + fold;
      },
      true,
    );
    parts.push(
      prepareForMerge(thigh, (_x, y, z) => 0.83 + 0.12 * smoothstep(0.92, 1.14, y) + 0.05 * smoothstep(0, 0.25, z)),
    );
    thigh.dispose();

    // Crossed shin folding inward across front (right slightly higher & in front)
    const isRight = side === 1;
    const shinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.410, 1.018, 0.195),
      new THREE.Vector3(side * 0.220, isRight ? 1.052 : 1.028, isRight ? 0.268 : 0.225),
      new THREE.Vector3(side * 0.010, isRight ? 1.088 : 1.055, isRight ? 0.255 : 0.208),
      new THREE.Vector3(-side * 0.155, isRight ? 1.115 : 1.086, isRight ? 0.200 : 0.175),
    ]);
    const shin = buildTaperedTube(
      shinCurve,
      20,
      12,
      (u, theta) => {
        const r = 0.094 - 0.032 * smoothstep(0.2, 1.0, u);
        return r * (0.94 + 0.08 * Math.cos(theta));
      },
      true,
    );
    parts.push(
      prepareForMerge(shin, (_x, y, z) => 0.84 + 0.12 * smoothstep(0.92, 1.15, y) + 0.04 * smoothstep(0.1, 0.3, z)),
    );
    shin.dispose();

    // Upturned serene foot resting softly atop opposite thigh
    const foot = new THREE.SphereGeometry(0.058, 12, 9);
    foot.scale(1.38, 0.44, 0.72);
    foot.rotateZ(side * 0.24);
    foot.rotateY(-side * 0.28);
    foot.translate(-side * 0.185, isRight ? 1.132 : 1.106, isRight ? 0.185 : 0.165);
    parts.push(prepareForMerge(foot, () => 0.94));
    foot.dispose();
  }

  // Graceful pleated front robe fan cascading slightly over the lotus seat edge
  const drapeSegU = 18;
  const drapeSegV = 8;
  const dPos: number[] = [];
  const dUv: number[] = [];
  const dIdx: number[] = [];
  for (let iv = 0; iv <= drapeSegV; iv++) {
    const v = iv / drapeSegV;
    const width = 0.22 + 0.26 * Math.sin(v * Math.PI * 0.65);
    const y = 1.01 - v * 0.185;
    const zBase = 0.295 + 0.115 * Math.pow(v, 0.68) + 0.035 * Math.sin(v * Math.PI);
    for (let iu = 0; iu <= drapeSegU; iu++) {
      const u = iu / drapeSegU;
      const sx = (u * 2 - 1) * width;
      // Soft pleated ripples radiating outward across the robe fall
      const pleat = Math.sin(u * Math.PI * 9) * 0.011 * smoothstep(0.1, 0.8, v);
      const curveBack = Math.pow(u * 2 - 1, 2) * -0.055;
      dPos.push(sx, y + Math.cos(u * Math.PI * 9) * 0.004 * v, zBase + pleat + curveBack);
      dUv.push(u, v);
    }
  }
  const ds = drapeSegU + 1;
  for (let iv = 0; iv < drapeSegV; iv++) {
    for (let iu = 0; iu < drapeSegU; iu++) {
      const a = iv * ds + iu;
      const b = a + ds;
      const c = b + 1;
      const d = a + 1;
      dIdx.push(a, b, d, b, c, d);
    }
  }
  const drapeGeo = new THREE.BufferGeometry();
  drapeGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
  drapeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUv, 2));
  drapeGeo.setIndex(dIdx);
  drapeGeo.computeVertexNormals();
  parts.push(
    prepareForMerge(drapeGeo, (x, y) => {
      const pleatAO = 0.90 + 0.09 * Math.sin((x + 0.5) * 28);
      return clamp01(pleatAO * (0.86 + 0.14 * smoothstep(0.82, 1.01, y)));
    }),
  );
  drapeGeo.dispose();

  return mergeSafe(parts);
}

// ---------------------------------------------------------------------------
// Circular masonry fountain basin, stone rim & bronze spouts
// ---------------------------------------------------------------------------

function buildMasonryBasin(): {
  plinthGeo: THREE.BufferGeometry;
  claddingGeo: THREE.BufferGeometry;
  wetRimGeo: THREE.BufferGeometry;
  basinTrimGeo: THREE.BufferGeometry;
  nozzlesGeo: THREE.BufferGeometry;
} {
  // 1. Stepped matte stone ground plinth (r=1.48..1.55, y=0.0..0.10) with toe-kick reveal
  const plinthProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(BASIN_OUTER_R, 0.0),
    new THREE.Vector2(BASIN_OUTER_R, 0.032), // lower base step
    new THREE.Vector2(1.532, 0.044), // recessed shadow chamfer
    new THREE.Vector2(1.532, 0.068), // middle plinth fillet
    new THREE.Vector2(1.505, 0.086),
    new THREE.Vector2(1.488, 0.092), // upper reveal under granite cladding
    new THREE.Vector2(1.48, 0.10),
    new THREE.Vector2(0.0, 0.10),
  ];
  const plinthWall = new THREE.LatheGeometry(plinthProfile, 64);
  const plinthGeo = mergeSafe([
    prepareForMerge(
      plinthWall,
      (x, y, z) => {
        const r = Math.hypot(x, z);
        const ang = Math.atan2(z, x);
        const streak = 0.94 + 0.06 * Math.sin(ang * 9.0 + Math.cos(ang * 5.0) * 1.6);
        const groundAO = r > 1.42 ? 0.66 + 0.30 * smoothstep(0.0, 0.10, y) : 1.0;
        const stepReveal = 1.0 - 0.10 * Math.exp(-Math.pow((y - 0.040) / 0.010, 2));
        return clamp01(groundAO * stepReveal * (r > 1.42 ? streak : 1.0));
      },
      (x, y, z) => {
        const r = Math.hypot(x, z);
        return r > 1.42 ? (1.0 - smoothstep(0.0, 0.095, y)) * 0.85 : 0.0;
      },
    ),
  ]);
  plinthWall.dispose();

  // 2. Polished dark-brown granite outer cladding wall (y=0.10..0.285) with damp base & overhang drip shadow
  const claddingProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.468, 0.10),
    new THREE.Vector2(1.48, 0.10),
    new THREE.Vector2(1.477, 0.195),
    new THREE.Vector2(1.472, 0.255),
    new THREE.Vector2(1.465, 0.275), // subtle drip throat under coping
    new THREE.Vector2(1.47, 0.285),
    new THREE.Vector2(1.458, 0.285),
  ];
  const claddingWall = new THREE.LatheGeometry(claddingProfile, 64);
  const claddingGeo = mergeSafe([
    prepareForMerge(
      claddingWall,
      (x, y, z) => {
        const ang = Math.atan2(z, x);
        const streak = 0.93 + 0.07 * Math.sin(ang * 13.0 + Math.sin(ang * 7.0) * 1.4);
        const baseAO = 0.72 + 0.28 * smoothstep(0.10, 0.185, y);
        const underOverhang = 1.0 - 0.22 * smoothstep(0.225, 0.285, y);
        return clamp01(baseAO * underOverhang * streak);
      },
      (_x, y) => {
        const baseDamp = 0.72 * (1.0 - smoothstep(0.10, 0.18, y));
        const dripDamp = 0.48 * smoothstep(0.23, 0.285, y);
        return Math.max(baseDamp, dripDamp);
      },
    ),
  ]);
  claddingWall.dispose();

  // 3. Wet-sheen bullnose coping rim & inner basin wall around the waterline
  const rimParts: THREE.BufferGeometry[] = [];
  const rimProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.465, 0.282),
    new THREE.Vector2(1.488, 0.292), // outer drip-edge undercut
    new THREE.Vector2(1.518, 0.306), // bullnose coping overhang
    new THREE.Vector2(1.532, 0.334),
    new THREE.Vector2(1.514, 0.362),
    new THREE.Vector2(1.462, 0.372), // top of stone rim
    new THREE.Vector2(1.315, 0.372),
    new THREE.Vector2(1.285, 0.358), // inner bevel
    new THREE.Vector2(1.280, 0.336), // splash lip ledge
    new THREE.Vector2(BASIN_INNER_R, WATER_Y + 0.015),
    new THREE.Vector2(BASIN_INNER_R, BASIN_FLOOR_Y),
    new THREE.Vector2(0.0, BASIN_FLOOR_Y),
  ];
  const rimWall = new THREE.LatheGeometry(rimProfile, 64);
  rimParts.push(
    prepareForMerge(
      rimWall,
      (x, y, z, _nx, ny) => {
        const r = Math.hypot(x, z);
        const ang = Math.atan2(z, x);
        const stain = 0.92 + 0.08 * Math.sin(ang * 11.0 + Math.cos(ang * 4.0) * 1.8);
        // Damp darker inner wall at and below the waterline meniscus
        const innerWet = r < 1.318 && y < 0.358 ? 0.62 + 0.32 * smoothstep(0.18, 0.358, y) : 1.0;
        const meniscusDark = r < 1.30 && Math.abs(y - WATER_Y) < 0.032
          ? 1.0 - 0.14 * Math.exp(-Math.pow((y - WATER_Y) / 0.022, 2))
          : 1.0;
        // Darkened outer underside of bullnose coping rim
        const outerUnder = r > 1.46 && y < 0.318 ? 0.72 + 0.28 * smoothstep(0.282, 0.318, y) : 1.0;
        const copingHighlight = y > 0.358 && ny > 0.5 ? 1.04 : 1.0;
        return clamp01(innerWet * meniscusDark * outerUnder * copingHighlight * stain);
      },
      (x, y, z) => {
        const r = Math.hypot(x, z);
        const innerDamp = r < 1.32 ? 1.0 - 0.55 * smoothstep(0.30, 0.37, y) : 0.0;
        const outerLipDamp = r > 1.46 ? 0.75 * (1.0 - smoothstep(0.282, 0.335, y)) : 0.0;
        return Math.max(innerDamp, outerLipDamp);
      },
    ),
  );
  rimWall.dispose();

  // Subtle radial masonry joint grooves inlaid around outer coping (16 stone segments)
  const capProto = new THREE.BoxGeometry(0.014, 0.010, 0.190);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const g = capProto.clone();
    g.translate(0, 0.369, 1.388);
    g.rotateY(a);
    rimParts.push(prepareForMerge(g, () => 0.72));
    g.dispose();
  }
  capProto.dispose();

  // Fine recessed antique brass rim trims framing coping & granite cladding
  const trimParts: THREE.BufferGeometry[] = [];
  const innerBrassTrim = new THREE.TorusGeometry(1.312, 0.0085, 8, 64);
  innerBrassTrim.rotateX(Math.PI / 2);
  innerBrassTrim.translate(0, 0.373, 0);
  trimParts.push(prepareForMerge(innerBrassTrim, () => 1.0));
  innerBrassTrim.dispose();

  const lowerBrassTrim = new THREE.TorusGeometry(1.473, 0.0075, 8, 64);
  lowerBrassTrim.rotateX(Math.PI / 2);
  lowerBrassTrim.translate(0, 0.285, 0);
  trimParts.push(prepareForMerge(lowerBrassTrim, () => 0.94));
  lowerBrassTrim.dispose();

  const plinthBrassTrim = new THREE.TorusGeometry(1.482, 0.0065, 8, 64);
  plinthBrassTrim.rotateX(Math.PI / 2);
  plinthBrassTrim.translate(0, 0.104, 0);
  trimParts.push(prepareForMerge(plinthBrassTrim, () => 0.86));
  plinthBrassTrim.dispose();

  // 8 discreet patinated bronze fountain spouts tucked neatly along inner stone rim
  const nozzleParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const a = ((i + 0.5) / NOZZLE_COUNT) * Math.PI * 2;
    const base = new THREE.CylinderGeometry(0.022, 0.028, 0.052, 10);
    base.rotateX(-Math.PI * 0.34);
    base.translate(0, NOZZLE_Y - 0.008, NOZZLE_R + 0.015);
    base.rotateY(a);
    nozzleParts.push(prepareForMerge(base, () => 0.90));
    base.dispose();

    const lip = new THREE.TorusGeometry(0.015, 0.005, 6, 12);
    lip.rotateX(Math.PI * 0.16);
    lip.translate(0, NOZZLE_Y + 0.006, NOZZLE_R - 0.006);
    lip.rotateY(a);
    nozzleParts.push(prepareForMerge(lip, () => 1.0));
    lip.dispose();
  }

  return {
    plinthGeo,
    claddingGeo,
    wetRimGeo: mergeSafe(rimParts),
    basinTrimGeo: mergeSafe(trimParts),
    nozzlesGeo: mergeSafe(nozzleParts),
  };
}

// ---------------------------------------------------------------------------
// Animated clear water arcs, fine droplets & concentric ripple rings
// ---------------------------------------------------------------------------

/**
 * Same arc as {@link arcPoint}, but takes the angle's sin/cos directly so a
 * hot loop can precompute them once instead of paying two trig calls per point.
 */
function arcPointSC(sinA: number, cosA: number, s: number, target: THREE.Vector3): THREE.Vector3 {
  const r = NOZZLE_R + ARC_R_DELTA * s;
  // Parabolic ballistic arc starting at NOZZLE_Y, peaking at ARC_PEAK_Y, landing at WATER_Y
  const yLin = NOZZLE_Y + ARC_Y_DELTA * s;
  const h = ARC_HEIGHT_K * s * (1 - s);
  target.set(sinA * r, yLin + h, cosA * r);
  return target;
}

function arcPoint(angle: number, s: number, target: THREE.Vector3): THREE.Vector3 {
  return arcPointSC(Math.sin(angle), Math.cos(angle), s, target);
}

function buildWaterArcsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tmp = new THREE.Vector3();

  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const angle = ((i + 0.5) / NOZZLE_COUNT) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 14; k++) {
      pts.push(arcPoint(angle, k / 14, tmp).clone());
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    // Stream starts crisp and tight at nozzle, fanning slightly softer near splash impact
    const tube = buildTaperedTube(
      curve,
      20,
      8,
      (u) => 0.0095 + 0.0065 * Math.pow(u, 1.35),
      false,
    );
    const nonIdx = tube.index ? tube.toNonIndexed() : tube.clone();
    const count = nonIdx.getAttribute('position').count;
    const phaseArr = new Float32Array(count);
    phaseArr.fill(i / NOZZLE_COUNT);
    nonIdx.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));
    parts.push(nonIdx);
    tube.dispose();
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge water arcs');
  return merged;
}

function buildRippleRingsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const addDisc = (cx: number, cz: number, maxR: number, baseR: number, speed: number, phase: number, isCentral: boolean) => {
    const plane = new THREE.PlaneGeometry(maxR * 2, maxR * 2, 1, 1);
    plane.rotateX(-Math.PI / 2);
    plane.translate(cx, WATER_Y + (isCentral ? 0.006 : 0.010), cz);
    const nonIdx = plane.index ? plane.toNonIndexed() : plane.clone();
    const n = nonIdx.getAttribute('position').count;

    const aCenter = new Float32Array(n * 2);
    const aParams = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      aCenter[i * 2] = cx;
      aCenter[i * 2 + 1] = cz;
      aParams[i * 4] = maxR;
      aParams[i * 4 + 1] = baseR;
      aParams[i * 4 + 2] = speed;
      aParams[i * 4 + 3] = phase;
    }
    nonIdx.setAttribute('aCenter', new THREE.BufferAttribute(aCenter, 2));
    nonIdx.setAttribute('aParams', new THREE.BufferAttribute(aParams, 4));
    parts.push(nonIdx);
    plane.dispose();
  };

  // Concentric ripples at each of the 8 arc landing spots
  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const a = ((i + 0.5) / NOZZLE_COUNT) * Math.PI * 2;
    const cx = Math.sin(a) * ARC_LAND_R;
    const cz = Math.cos(a) * ARC_LAND_R;
    addDisc(cx, cz, 0.24, 0.015, 0.55, i * 0.125, false);
    addDisc(cx, cz, 0.24, 0.015, 0.55, i * 0.125 + 0.5, false);
  }

  // Serene larger concentric ripple rings expanding gently around the lotus pedestal
  for (let k = 0; k < 3; k++) {
    addDisc(0, 0, 1.26, 0.68, 0.20, k / 3, true);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge ripple rings');
  return merged;
}

// ---------------------------------------------------------------------------
// Public builder
// ---------------------------------------------------------------------------

// Shared stonework. The v01 entrance statue has a raised right palm;
// the original miniature retains its two-handed meditation pose.
function sculpture(
  root: THREE.Group,
  buddhaMat: THREE.MeshStandardMaterial,
  hairMat: THREE.MeshStandardMaterial,
  raised: boolean,
): THREE.Group {
  // 3. Seated meditating Buddha murti (faces +Z)
  const murtiGroup = new THREE.Group();
  murtiGroup.name = 'buddha-murti';
  root.add(murtiGroup);

  const legsMesh = new THREE.Mesh(buildCrossedLegsAndBaseDrape(), buddhaMat);
  // The v01 silhouette is roughly 230 px knee-to-knee by 215 px tall.
  // Broaden the drape, not the face or the miniature's fountain pose.
  if (raised) legsMesh.scale.set(1.64, 1, 1.13);
  legsMesh.castShadow = true;
  legsMesh.receiveShadow = true;
  murtiGroup.add(legsMesh);

  const torsoMesh = new THREE.Mesh(buildTorsoAndRobe(raised), buddhaMat);
  if (raised) torsoMesh.scale.x = 1.12;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  murtiGroup.add(torsoMesh);

  const handsMesh = new THREE.Mesh(buildDhyanaMudraHands(raised), buddhaMat);
  if (raised) handsMesh.scale.set(1.12, 1, 1.13);
  handsMesh.castShadow = true;
  handsMesh.receiveShadow = true;
  murtiGroup.add(handsMesh);

  // Seat the head slightly lower for the entrance statue to naturalize the neck proportion
  const headDrop = raised ? -0.048 : 0;

  const { headStone, hairCap, curlMatrices } = buildHeadAndFeatures();
  const headMesh = new THREE.Mesh(headStone, buddhaMat);
  headMesh.position.y = headDrop;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  murtiGroup.add(headMesh);

  const hairCapMesh = new THREE.Mesh(hairCap, hairMat);
  hairCapMesh.position.y = headDrop;
  hairCapMesh.castShadow = true;
  hairCapMesh.receiveShadow = true;
  murtiGroup.add(hairCapMesh);

  // Single instanced draw call for sculpted snail-shell curls across scalp & ushnisha
  const curlProto = new THREE.SphereGeometry(0.0155, 6, 4);
  curlProto.scale(1.0, 0.78, 1.0);
  const curlBaseMat = raised ? hairMat : new THREE.MeshPhysicalMaterial({
    color: 0x6b5334,
    roughness: 0.48,
    metalness: 0.68,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
  });
  const curlsMesh = new THREE.InstancedMesh(curlProto, curlBaseMat, curlMatrices.length);
  curlsMesh.name = 'buddha-hair-curls';
  curlsMesh.position.y = headDrop;
  curlsMesh.castShadow = true;
  curlsMesh.receiveShadow = true;
  for (let i = 0; i < curlMatrices.length; i++) {
    curlsMesh.setMatrixAt(i, curlMatrices[i]!);
  }
  curlsMesh.instanceMatrix.needsUpdate = true;
  murtiGroup.add(curlsMesh);

  return murtiGroup;
}

export function buildEntranceStatue(): THREE.Group {
  const root = new THREE.Group();
  const hasDom = typeof document !== "undefined";
  const marbleMaps = hasDom
    ? createPlasterMarbleMaps(
        [0.95, 0.93, 0.89],
        [0.80, 0.76, 0.70],
        0.50,
        0.14,
        5107,
        2,
      )
    : null;
  const hairMaps = hasDom
    ? createPlasterMarbleMaps(
        [0.90, 0.87, 0.82],
        [0.72, 0.68, 0.62],
        0.64,
        0.12,
        6211,
        3,
      )
    : null;
  const marble = new THREE.MeshPhysicalMaterial({
    color: hasDom ? 0xffffff : 0xf2eee6,
    map: marbleMaps?.map ?? null,
    roughnessMap: marbleMaps?.roughnessMap ?? null,
    bumpMap: marbleMaps?.bumpMap ?? null,
    bumpScale: 0.0045,
    roughness: hasDom ? 1.0 : 0.56,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    sheen: 0.26,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xfff6e6),
    envMapIntensity: 1.08,
    vertexColors: true,
  });
  const hair = new THREE.MeshPhysicalMaterial({
    color: hasDom ? 0xffffff : 0xe4ddd2,
    map: hairMaps?.map ?? null,
    roughnessMap: hairMaps?.roughnessMap ?? null,
    bumpMap: hairMaps?.bumpMap ?? null,
    bumpScale: 0.007,
    roughness: hasDom ? 1.0 : 0.68,
    metalness: 0.02,
    clearcoat: 0.12,
    clearcoatRoughness: 0.50,
    sheen: 0.18,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xf2e8d8),
    envMapIntensity: 0.96,
  });
  const statue = sculpture(root, marble, hair, true);
  const bounds = new THREE.Box3().setFromObject(statue);
  statue.position.y = -bounds.min.y;
  root.scale.setScalar(1.28 / (bounds.max.y - bounds.min.y));
  return root;
}

/**
 * Builds a respectfully sculpted seated meditating Buddha murti resting on a
 * double lotus pedestal inside a circular shallow masonry fountain with
 * animated water arcs, fine droplets, concentric ripple rings, and gently
 * reflective water.
 *
 * Ground at y=0, centered at origin, outer radius 1.55, height ~2.50, facing +Z.
 */
export function buildBuddhaFountain(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'buddha-fountain';
  parent.add(root);

  // Rich antique gilded-bronze patina maps for the Buddha murti (effective roughness 0.34..0.50)
  const buddhaMaps = createSandstoneMaps([0.78, 0.60, 0.32], [0.40, 0.29, 0.16], 0.42, 0.16, 1047, 2);
  // Dead-matte carved sandstone for dry pedestal & plinth (effective roughness 0.88..0.94, metalness 0)
  const pedestalMaps = createSandstoneMaps([0.72, 0.64, 0.54], [0.48, 0.41, 0.33], 0.91, 0.06, 2083, 3);
  // Polished dark-espresso granite cladding (roughness 0.18..0.28 + clearcoat grazing)
  const graniteMaps = createGraniteMaps(
    [0.24, 0.17, 0.13],
    [0.09, 0.06, 0.05],
    [0.46, 0.37, 0.30],
    0.23,
    0.07,
    3191,
    4,
  );
  // Wet darkened waterline & splash sandstone (effective roughness 0.13..0.24 + glossy clearcoat)
  const wetRimMaps = createSandstoneMaps([0.39, 0.34, 0.28], [0.21, 0.18, 0.14], 0.18, 0.07, 4099, 3);
  const basinFloorTex = createBasinFloorTexture();
  const waterNormalTex = createWaterNormalTexture();

  const buddhaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: buddhaMaps.map,
    roughnessMap: buddhaMaps.roughnessMap,
    bumpMap: buddhaMaps.bumpMap,
    bumpScale: 0.006,
    roughness: 1.0,
    metalness: 0.74,
    clearcoat: 0.26,
    clearcoatRoughness: 0.32,
    sheen: 0.28,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xffd27a),
    envMapIntensity: 1.15,
    vertexColors: true,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b5334,
    map: buddhaMaps.map,
    roughnessMap: buddhaMaps.roughnessMap,
    bumpMap: buddhaMaps.bumpMap,
    bumpScale: 0.009,
    roughness: 1.0,
    metalness: 0.68,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
    vertexColors: true,
  });

  const stoneBaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: pedestalMaps.map,
    roughnessMap: pedestalMaps.roughnessMap,
    bumpMap: pedestalMaps.bumpMap,
    bumpScale: 0.013,
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.12,
    sheenRoughness: 0.86,
    sheenColor: new THREE.Color(0xe6d8c3),
    vertexColors: true,
  });

  const graniteCladdingMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: graniteMaps.map,
    roughnessMap: graniteMaps.roughnessMap,
    bumpMap: graniteMaps.bumpMap,
    bumpScale: 0.004,
    roughness: 1.0,
    metalness: 0.04,
    clearcoat: 0.70,
    clearcoatRoughness: 0.15,
    reflectivity: 0.70,
    vertexColors: true,
  });

  const wetRimMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: wetRimMaps.map,
    roughnessMap: wetRimMaps.roughnessMap,
    bumpMap: wetRimMaps.bumpMap,
    bumpScale: 0.009,
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.82,
    clearcoatRoughness: 0.12,
    reflectivity: 0.68,
    vertexColors: true,
  });

  const antiqueBrassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb88b43,
    roughness: 0.30,
    metalness: 0.86,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    vertexColors: true,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x42382e,
    roughness: 0.32,
    metalness: 0.80,
    vertexColors: true,
  });

  const glowLensMat = new THREE.MeshStandardMaterial({
    color: 0xffd799,
    emissive: 0xffa847,
    emissiveIntensity: 0.90,
    roughness: 0.18,
    metalness: 0.0,
  });

  const floorMat = new THREE.MeshPhysicalMaterial({
    map: basinFloorTex,
    roughness: 0.26,
    metalness: 0.05,
    clearcoat: 0.50,
    clearcoatRoughness: 0.20,
  });

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f8794,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 0.96,
    clearcoatRoughness: 0.05,
    reflectivity: 0.90,
    envMapIntensity: 1.25,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.18, 0.18),
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Circular shallow masonry basin: matte plinth, polished granite cladding, wet rim & floor
  const { plinthGeo, claddingGeo, wetRimGeo, basinTrimGeo, nozzlesGeo } = buildMasonryBasin();
  const plinthMesh = new THREE.Mesh(plinthGeo, stoneBaseMat);
  plinthMesh.name = 'fountain-stone-plinth';
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  const claddingMesh = new THREE.Mesh(claddingGeo, graniteCladdingMat);
  claddingMesh.name = 'fountain-granite-cladding';
  claddingMesh.castShadow = true;
  claddingMesh.receiveShadow = true;
  root.add(claddingMesh);

  const wetRimMesh = new THREE.Mesh(wetRimGeo, wetRimMat);
  wetRimMesh.name = 'fountain-masonry-basin';
  wetRimMesh.castShadow = true;
  wetRimMesh.receiveShadow = true;
  root.add(wetRimMesh);

  const basinTrimMesh = new THREE.Mesh(basinTrimGeo, antiqueBrassMat);
  basinTrimMesh.name = 'fountain-brass-trim';
  basinTrimMesh.castShadow = false;
  basinTrimMesh.receiveShadow = true;
  root.add(basinTrimMesh);

  const floorGeo = new THREE.CircleGeometry(BASIN_INNER_R + 0.01, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = BASIN_FLOOR_Y + 0.008;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  const nozzlesMesh = new THREE.Mesh(nozzlesGeo, bronzeMat);
  nozzlesMesh.name = 'fountain-nozzles';
  nozzlesMesh.castShadow = true;
  nozzlesMesh.receiveShadow = true;
  root.add(nozzlesMesh);

  // 2. Central double lotus pedestal (wet waterline base + dry matte carved upper + brass & glow accents)
  const { pedestalDryGeo, pedestalWetGeo, brassAccentGeo, glowLensesGeo } = buildPedestalAndLotus();
  const pedestalDryMesh = new THREE.Mesh(pedestalDryGeo, stoneBaseMat);
  pedestalDryMesh.name = 'lotus-pedestal';
  pedestalDryMesh.castShadow = true;
  pedestalDryMesh.receiveShadow = true;
  root.add(pedestalDryMesh);

  const pedestalWetMesh = new THREE.Mesh(pedestalWetGeo, wetRimMat);
  pedestalWetMesh.name = 'lotus-pedestal-wet-base';
  pedestalWetMesh.castShadow = true;
  pedestalWetMesh.receiveShadow = true;
  root.add(pedestalWetMesh);

  const brassAccentMesh = new THREE.Mesh(brassAccentGeo, antiqueBrassMat);
  brassAccentMesh.name = 'lotus-pedestal-brass';
  brassAccentMesh.castShadow = false;
  brassAccentMesh.receiveShadow = true;
  root.add(brassAccentMesh);

  const glowLensesMesh = new THREE.Mesh(glowLensesGeo, glowLensMat);
  glowLensesMesh.name = 'fountain-underwater-lights';
  root.add(glowLensesMesh);

  sculpture(root, buddhaMat, hairMat, false);

  // 4. Gently reflective shallow emerald-turquoise water surface
  const waterGeo = new THREE.RingGeometry(0.68, BASIN_INNER_R + 0.004, 64, 4);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'fountain-water-surface';
  waterMesh.position.y = WATER_Y;
  waterMesh.renderOrder = 1;
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // 5. Animated clear water arcs (1 draw call shader)
  const arcUniforms = { uTime: { value: 0 } };
  const arcMat = new THREE.ShaderMaterial({
    uniforms: arcUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 viewDir = normalize(-mvPos.xyz);
        vFresnel = pow(1.0 - abs(dot(n, viewDir)), 1.6);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      varying float vFresnel;
      void main() {
        float flow1 = sin((vUv.y * 14.0 - uTime * 7.8 + vPhase * 12.0)) * 0.5 + 0.5;
        float flow2 = sin((vUv.y * 29.0 - uTime * 11.4 + vPhase * 19.0 + vUv.x * 6.283)) * 0.5 + 0.5;
        float streak = mix(0.42, 1.0, flow1 * 0.65 + flow2 * 0.35);
        float tipFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        vec3 col = mix(vec3(0.68, 0.90, 0.94), vec3(1.0, 0.96, 0.88), vFresnel * 0.68 + flow2 * 0.32);
        float alpha = (0.34 + 0.40 * vFresnel) * streak * tipFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const arcsMesh = new THREE.Mesh(buildWaterArcsGeometry(), arcMat);
  arcsMesh.name = 'fountain-water-arcs';
  arcsMesh.renderOrder = 3;
  root.add(arcsMesh);

  // 6. Fine water droplets riding the 8 arcs + gentle splash spray crowns (1 draw call)
  const streamDropletsPerArc = 12;
  const splashDropletsPerArc = 9;
  const totalDroplets = NOZZLE_COUNT * (streamDropletsPerArc + splashDropletsPerArc);
  const dropletGeo = new THREE.OctahedronGeometry(0.011, 0);
  const dropletMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef8ff,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 0.90,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const dropletsMesh = new THREE.InstancedMesh(dropletGeo, dropletMat, totalDroplets);
  dropletsMesh.name = 'fountain-droplets';
  dropletsMesh.renderOrder = 3;
  dropletsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(dropletsMesh);

  interface DropletSeedBase {
    arcIndex: number;
    angle: number;
    phase: number;
    speed: number;
    radialJitter: number;
    sideJitter: number;
    scale: number;
    isSplash: boolean;
  }
  interface DropletSeed extends DropletSeedBase {
    // Per-droplet constants baked at build time so the animation tick never
    // recomputes trig for them (2-3 trig calls saved per droplet per frame).
    sinAngle: number;
    cosAngle: number;
    landX: number;
    landZ: number;
    bobSin: number;
    bobCos: number;
  }
  const dropletSeeds: DropletSeed[] = [];
  const dRng = makeRng(98173);
  const addDropletSeed = (seed: DropletSeedBase): void => {
    const index = dropletSeeds.length;
    const arcAngle = ((seed.arcIndex + 0.5) / NOZZLE_COUNT) * Math.PI * 2;
    dropletSeeds.push({
      ...seed,
      sinAngle: Math.sin(seed.angle),
      cosAngle: Math.cos(seed.angle),
      landX: Math.sin(arcAngle) * ARC_LAND_R,
      landZ: Math.cos(arcAngle) * ARC_LAND_R,
      // sin(t * 6 + index) == sin(t * 6) * cos(index) + cos(t * 6) * sin(index)
      bobSin: Math.sin(index),
      bobCos: Math.cos(index),
    });
  };
  for (let i = 0; i < NOZZLE_COUNT; i++) {
    const angle = ((i + 0.5) / NOZZLE_COUNT) * Math.PI * 2;
    for (let k = 0; k < streamDropletsPerArc; k++) {
      addDropletSeed({
        arcIndex: i,
        angle,
        phase: k / streamDropletsPerArc + dRng() * 0.08,
        speed: 0.92 + dRng() * 0.24,
        radialJitter: (dRng() - 0.5) * 0.024,
        sideJitter: (dRng() - 0.5) * 0.022,
        scale: 0.65 + dRng() * 0.55,
        isSplash: false,
      });
    }
    for (let k = 0; k < splashDropletsPerArc; k++) {
      addDropletSeed({
        arcIndex: i,
        angle: dRng() * Math.PI * 2,
        phase: dRng(),
        speed: 1.25 + dRng() * 0.55,
        radialJitter: 0.03 + dRng() * 0.08,
        sideJitter: 0.04 + dRng() * 0.075, // used as splash peak height
        scale: 0.48 + dRng() * 0.48,
        isSplash: true,
      });
    }
  }

  // 7. Concentric ripple rings expanding across water surface (1 draw call shader)
  const rippleUniforms = { uTime: { value: 0 } };
  const rippleMat = new THREE.ShaderMaterial({
    uniforms: rippleUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aCenter;
      attribute vec4 aParams;
      varying vec3 vWorldLocal;
      varying vec2 vCenter;
      varying vec4 vParams;
      void main() {
        vWorldLocal = position;
        vCenter = aCenter;
        vParams = aParams;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldLocal;
      varying vec2 vCenter;
      varying vec4 vParams;
      void main() {
        float maxR = vParams.x;
        float baseR = vParams.y;
        float speed = vParams.z;
        float phase = vParams.w;
        float d = length(vWorldLocal.xz - vCenter);
        float p = fract(uTime * speed + phase);
        float ringR = mix(baseR, maxR, p);
        float width = mix(0.011, 0.022, p);
        float ring = exp(-pow((d - ringR) / width, 2.0));
        float fade = sin(p * 3.14159265) * (1.0 - p * 0.55);
        float clipOuter = smoothstep(maxR, maxR - 0.02, d);
        float alpha = ring * fade * clipOuter * 0.52;
        if (alpha < 0.01) discard;
        float shimmer = 0.5 + 0.5 * sin(atan(vWorldLocal.z - vCenter.y, vWorldLocal.x - vCenter.x) * 6.0 + uTime * 2.1 + phase * 6.283);
        vec3 rippleCol = mix(vec3(0.76, 0.95, 0.98), vec3(1.0, 0.92, 0.74), shimmer * 0.42);
        gl_FragColor = vec4(rippleCol, alpha);
      }
    `,
  });
  const ripplesMesh = new THREE.Mesh(buildRippleRingsGeometry(), rippleMat);
  ripplesMesh.name = 'fountain-ripple-rings';
  ripplesMesh.renderOrder = 2;
  root.add(ripplesMesh);

  // Reusable scratch objects for zero-GC animation updates
  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const dropletInstanceMatrix = dropletsMesh.instanceMatrix;

  const update = (t: number): void => {
    // Gently shimmer normal map across shallow water
    waterNormalTex.offset.set(t * 0.018, Math.sin(t * 0.35) * 0.012);
    waterMat.normalScale.set(
      0.16 + Math.sin(t * 1.4) * 0.025,
      0.16 + Math.cos(t * 1.1) * 0.025,
    );

    arcUniforms.uTime.value = t;
    rippleUniforms.uTime.value = t;

    // Shared per-frame terms for the droplet bob: sin(t * 6 + index) expanded
    // against each seed's baked sin/cos(index), so no trig is paid per droplet.
    const bobSinT = Math.sin(t * 6);
    const bobCosT = Math.cos(t * 6);

    // Update fine water droplets along the arcs and splash crowns
    for (let i = 0; i < dropletSeeds.length; i++) {
      const s = dropletSeeds[i]!;
      if (!s.isSplash) {
        const u = (t * s.speed + s.phase) % 1;
        const sinA = s.sinAngle;
        const cosA = s.cosAngle;
        arcPointSC(sinA, cosA, u, tmpPos);
        arcPointSC(sinA, cosA, Math.min(1, u + 0.02), tmpNext);
        tmpDir.subVectors(tmpNext, tmpPos);
        if (tmpDir.lengthSq() > 1e-6) {
          tmpDir.normalize();
          tmpQuat.setFromUnitVectors(yAxis, tmpDir);
        } else {
          tmpQuat.identity();
        }
        // Radial jitter along the arc, side jitter along the arc's tangent.
        const jitterSpread = 0.25 + u * 0.95;
        tmpPos.x += (sinA * s.radialJitter + cosA * s.sideJitter) * jitterSpread;
        tmpPos.z += (cosA * s.radialJitter - sinA * s.sideJitter) * jitterSpread;
        tmpPos.y += (bobSinT * s.bobCos + bobCosT * s.bobSin) * 0.006;
        const sc = s.scale * (0.7 + 0.45 * Math.sin(u * Math.PI));
        tmpScale.set(sc * 0.65, sc * 1.85, sc * 0.65);
      } else {
        const p = (t * s.speed + s.phase) % 1;
        const dist = p * s.radialJitter;
        tmpPos.set(
          s.landX + s.cosAngle * dist,
          WATER_Y + 4 * p * (1 - p) * s.sideJitter,
          s.landZ + s.sinAngle * dist,
        );
        tmpQuat.identity();
        const sc = s.scale * Math.sin(p * Math.PI);
        tmpScale.set(sc, sc * 1.15, sc);
      }

      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      dropletsMesh.setMatrixAt(i, tmpMat);
    }
    dropletInstanceMatrix.needsUpdate = true;
  };

  // Initialize first frame at t=0
  update(0);
  return update;
}
