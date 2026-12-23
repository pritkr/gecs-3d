/**
 * Real individually extruded beveled architectural lettering & mounted official
 * scalloped crest medallion for Government Engineering College, Sheikhpura.
 *
 * Pre-extracted uppercase vector glyph outlines (A, B, C, D, E, G, H, I, K, L,
 * M, N, O, P, R, S, T, U, V) originate from Space Grotesk (wght=560) in
 * @fontsource-variable/space-grotesk:
 *
 *   Copyright 2020 The Space Grotesk Project Authors
 *   (https://github.com/floriankarsten/space-grotesk)
 *   Licensed under the SIL Open Font License, Version 1.1
 *   (http://scripts.sil.org/OFL)
 *
 * Crest outer scalloped contour (132 samples across 22 lobes) matches
 * public/art/gec-crest.png (cropped from the official college emblem with
 * exterior-connected background removed and anti-aliased navy rim preserved).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface GlyphOutline {
  /** Advance width normalized to uppercase cap height (H = 1.0). */
  readonly w: number;
  /** Outer contours (CCW winding), flat [x0, y0, x1, y1, ...] normalized to cap height. */
  readonly o: readonly (readonly number[])[];
  /** Hole contours (CW winding), flat [x0, y0, x1, y1, ...] normalized to cap height. */
  readonly h: readonly (readonly number[])[];
}

const SPACE_ADVANCE = 0.364;

const GLYPHS: Readonly<Record<string, GlyphOutline>> = {
  A: { w: 0.904, o: [[0.199,0,0.261,0.231,0.642,0.231,0.704,0,0.874,0,0.596,1,0.308,1,0.029,0]], h: [[0.44,0.897,0.464,0.897,0.603,0.383,0.301,0.383]] },
  B: { w: 0.947, o: [[0.579,0,0.736,0.031,0.797,0.069,0.843,0.122,0.872,0.187,0.882,0.278,0.855,0.393,0.791,0.462,0.721,0.495,0.721,0.519,0.789,0.553,0.851,0.621,0.877,0.734,0.868,0.82,0.839,0.882,0.734,0.969,0.576,1,0.066,1,0.066,0.855,0.201,0.855,0.201,0.145,0.066,0.145,0.066,0]], h: [[0.365,0.428,0.56,0.428,0.626,0.42,0.675,0.393,0.706,0.352,0.717,0.296,0.717,0.282,0.706,0.226,0.675,0.185,0.625,0.158,0.56,0.15,0.365,0.15], [0.365,0.85,0.559,0.85,0.622,0.842,0.671,0.816,0.702,0.775,0.712,0.721,0.712,0.707,0.702,0.654,0.67,0.613,0.621,0.587,0.559,0.578,0.365,0.578]] },
  C: { w: 0.919, o: [[0.636,0.005,0.755,0.08,0.829,0.199,0.854,0.354,0.854,0.374,0.691,0.374,0.691,0.349,0.678,0.261,0.638,0.19,0.571,0.143,0.475,0.128,0.377,0.144,0.303,0.195,0.257,0.275,0.241,0.379,0.241,0.621,0.257,0.726,0.303,0.805,0.377,0.856,0.475,0.872,0.571,0.857,0.638,0.81,0.678,0.739,0.691,0.638,0.854,0.638,0.829,0.801,0.755,0.92,0.636,0.995,0.475,1.02,0.311,0.994,0.184,0.916,0.103,0.79,0.076,0.618,0.076,0.382,0.103,0.21,0.184,0.084,0.311,0.006,0.475,-0.02]], h: [] },
  D: { w: 0.95, o: [[0.47,0,0.647,0.025,0.776,0.101,0.856,0.228,0.882,0.406,0.882,0.594,0.856,0.772,0.776,0.899,0.647,0.975,0.47,1,0.066,1,0.066,0.855,0.201,0.855,0.201,0.145,0.066,0.145,0.066,0]], h: [[0.365,0.85,0.472,0.85,0.581,0.834,0.657,0.787,0.702,0.708,0.717,0.599,0.717,0.401,0.702,0.292,0.657,0.214,0.581,0.166,0.472,0.15,0.365,0.15]] },
  E: { w: 0.796, o: [[0.743,0,0.743,0.15,0.266,0.15,0.266,0.429,0.695,0.429,0.695,0.578,0.266,0.578,0.266,0.85,0.735,0.85,0.735,1,0.101,1,0.101,0]], h: [] },
  G: { w: 0.944, o: [[0.571,-0.001,0.641,0.045,0.677,0.1,0.701,0.1,0.701,0,0.853,0,0.853,0.499,0.431,0.499,0.431,0.359,0.691,0.359,0.691,0.341,0.678,0.255,0.639,0.186,0.573,0.14,0.477,0.125,0.378,0.143,0.303,0.194,0.257,0.275,0.241,0.379,0.241,0.621,0.257,0.726,0.303,0.805,0.377,0.856,0.475,0.872,0.596,0.845,0.667,0.77,0.69,0.664,0.69,0.653,0.853,0.653,0.828,0.808,0.755,0.922,0.636,0.996,0.475,1.02,0.311,0.994,0.184,0.916,0.103,0.79,0.076,0.618,0.076,0.382,0.089,0.262,0.125,0.162,0.183,0.084,0.258,0.026,0.347,-0.008,0.448,-0.02]], h: [] },
  H: { w: 0.937, o: [[0.266,0,0.266,0.427,0.671,0.427,0.671,0,0.836,0,0.836,1,0.671,1,0.671,0.576,0.266,0.576,0.266,1,0.101,1,0.101,0]], h: [] },
  I: { w: 0.367, o: [[0.266,0,0.266,1,0.101,1,0.101,0]], h: [] },
  K: { w: 0.887, o: [[0.266,0,0.266,0.419,0.29,0.419,0.657,0,0.877,0,0.42,0.507,0.862,1,0.648,1,0.29,0.59,0.266,0.59,0.266,1,0.101,1,0.101,0]], h: [] },
  L: { w: 0.776, o: [[0.74,0,0.74,0.15,0.266,0.15,0.266,1,0.101,1,0.101,0]], h: [] },
  M: { w: 1.251, o: [[0.261,0,0.261,0.882,0.285,0.882,0.488,0,0.763,0,0.967,0.882,0.991,0.882,0.991,0,1.15,0,1.15,1,0.842,1,0.638,0.11,0.614,0.11,0.409,1,0.101,1,0.101,0]], h: [] },
  N: { w: 0.954, o: [[0.264,0,0.264,0.89,0.288,0.89,0.538,0,0.853,0,0.853,1,0.69,1,0.69,0.11,0.666,0.11,0.416,1,0.101,1,0.101,0]], h: [] },
  O: { w: 0.963, o: [[0.648,0.006,0.776,0.084,0.858,0.21,0.886,0.382,0.886,0.618,0.858,0.79,0.776,0.916,0.648,0.994,0.481,1.02,0.315,0.994,0.186,0.916,0.104,0.79,0.076,0.618,0.076,0.382,0.104,0.21,0.186,0.084,0.315,0.006,0.481,-0.02]], h: [[0.381,0.144,0.305,0.195,0.257,0.274,0.241,0.377,0.241,0.623,0.257,0.726,0.305,0.805,0.381,0.856,0.481,0.872,0.582,0.856,0.658,0.805,0.705,0.726,0.721,0.623,0.721,0.377,0.705,0.274,0.658,0.195,0.582,0.144,0.481,0.128]] },
  P: { w: 0.861, o: [[0.266,0,0.266,0.378,0.503,0.378,0.588,0.387,0.665,0.415,0.729,0.459,0.779,0.519,0.81,0.593,0.821,0.68,0.821,0.699,0.811,0.786,0.78,0.859,0.731,0.919,0.667,0.963,0.59,0.991,0.503,1,0.101,1,0.101,0]], h: [[0.266,0.85,0.486,0.85,0.556,0.84,0.61,0.809,0.645,0.761,0.656,0.696,0.656,0.682,0.644,0.618,0.61,0.569,0.555,0.538,0.486,0.528,0.266,0.528]] },
  R: { w: 0.903, o: [[0.266,0,0.266,0.389,0.558,0.389,0.621,0.367,0.64,0.307,0.64,0,0.805,0,0.805,0.33,0.797,0.385,0.773,0.427,0.685,0.464,0.685,0.488,0.793,0.568,0.826,0.633,0.838,0.717,0.828,0.81,0.798,0.875,0.752,0.928,0.689,0.967,0.613,0.992,0.525,1,0.101,1,0.101,0]], h: [[0.266,0.85,0.508,0.85,0.578,0.84,0.63,0.81,0.662,0.763,0.673,0.688,0.662,0.626,0.629,0.579,0.577,0.548,0.508,0.538,0.266,0.538]] },
  S: { w: 0.869, o: [[0.549,-0.01,0.64,0.018,0.714,0.064,0.769,0.125,0.804,0.198,0.815,0.283,0.804,0.365,0.772,0.431,0.653,0.523,0.477,0.579,0.429,0.59,0.326,0.622,0.263,0.668,0.241,0.739,0.253,0.796,0.289,0.839,0.347,0.866,0.426,0.875,0.533,0.857,0.604,0.801,0.629,0.7,0.629,0.651,0.791,0.651,0.791,0.7,0.78,0.798,0.744,0.877,0.688,0.939,0.614,0.984,0.526,1.011,0.426,1.02,0.328,1.011,0.243,0.986,0.174,0.944,0.122,0.888,0.09,0.818,0.079,0.735,0.088,0.654,0.118,0.59,0.228,0.5,0.397,0.443,0.444,0.432,0.556,0.399,0.628,0.353,0.652,0.279,0.639,0.217,0.6,0.168,0.535,0.136,0.444,0.125,0.351,0.137,0.28,0.175,0.234,0.238,0.218,0.327,0.218,0.364,0.056,0.364,0.056,0.327,0.068,0.224,0.105,0.138,0.164,0.07,0.242,0.021,0.336,-0.01,0.444,-0.02]], h: [] },
  T: { w: 0.84, o: [[0.502,0,0.502,0.85,0.804,0.85,0.804,1,0.036,1,0.036,0.85,0.338,0.85,0.338,0]], h: [] },
  U: { w: 0.957, o: [[0.589,-0.009,0.684,0.023,0.76,0.076,0.816,0.148,0.851,0.239,0.862,0.345,0.862,1,0.698,1,0.698,0.341,0.683,0.251,0.641,0.183,0.572,0.142,0.479,0.128,0.385,0.142,0.316,0.183,0.274,0.251,0.26,0.341,0.26,1,0.095,1,0.095,0.345,0.106,0.239,0.141,0.148,0.197,0.076,0.273,0.023,0.368,-0.009,0.479,-0.02]], h: [] },
  V: { w: 0.883, o: [[0.584,0,0.854,1,0.684,1,0.451,0.105,0.432,0.105,0.199,1,0.029,1,0.3,0]], h: [] },
};

/** 132 evenly-spaced CCW polar radii (normalized to square image width=1) matching public/art/gec-crest.png. */
const CREST_SCALLOP_RADII: readonly number[] = [
  0.4689, 0.4748, 0.4872, 0.4947, 0.4891, 0.4765, 0.4709, 0.4767, 0.4885, 0.4959, 0.4898, 0.4759,
  0.4701, 0.4772, 0.4893, 0.4954, 0.4889, 0.4754, 0.4686, 0.4753, 0.4883, 0.4938, 0.4866, 0.4750,
  0.4688, 0.4736, 0.4867, 0.4939, 0.4861, 0.4737, 0.4691, 0.4747, 0.4866, 0.4932, 0.4866, 0.4747,
  0.4691, 0.4737, 0.4861, 0.4943, 0.4885, 0.4759, 0.4695, 0.4748, 0.4874, 0.4948, 0.4892, 0.4776,
  0.4715, 0.4762, 0.4883, 0.4956, 0.4894, 0.4769, 0.4715, 0.4782, 0.4902, 0.4962, 0.4909, 0.4788,
  0.4717, 0.4781, 0.4911, 0.4961, 0.4891, 0.4776, 0.4717, 0.4782, 0.4913, 0.4966, 0.4888, 0.4758,
  0.4704, 0.4785, 0.4913, 0.4947, 0.4863, 0.4744, 0.4696, 0.4773, 0.4897, 0.4933, 0.4851, 0.4726,
  0.4674, 0.4758, 0.4883, 0.4911, 0.4827, 0.4715, 0.4670, 0.4744, 0.4863, 0.4899, 0.4821, 0.4702,
  0.4648, 0.4720, 0.4850, 0.4903, 0.4830, 0.4705, 0.4643, 0.4703, 0.4825, 0.4888, 0.4836, 0.4727,
  0.4670, 0.4716, 0.4829, 0.4904, 0.4855, 0.4732, 0.4672, 0.4730, 0.4847, 0.4914, 0.4859, 0.4744,
  0.4691, 0.4736, 0.4848, 0.4938, 0.4891, 0.4754, 0.4693, 0.4756, 0.4872, 0.4948, 0.4897, 0.4760,
];

const _color = new THREE.Color();
const _worldScale = new THREE.Vector3();

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Creates a subtle horizontally brushed anodized aluminum albedo + roughness texture pair. */
function createBrushedAluminumTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d');

  if (ctx && rctx) {
    // Soft ivory-neutral base multiplied by per-face vertex colors (avoids clipping bloom)
    ctx.fillStyle = '#eeece8';
    ctx.fillRect(0, 0, w, h);
    // Satin brushed aluminum roughness (~0.34 - 0.45)
    rctx.fillStyle = 'rgb(106,106,106)';
    rctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y++) {
      const band = hash1(y * 1.73) - 0.5;
      const tone = Math.round(237 + band * 16);
      ctx.fillStyle = `rgb(${tone},${tone},${Math.max(0, tone - 2)})`;
      ctx.fillRect(0, y, w, 1);

      const rt = Math.round(102 + (hash1(y * 3.19 + 11) - 0.5) * 28);
      rctx.fillStyle = `rgb(${rt},${rt},${rt})`;
      rctx.fillRect(0, y, w, 1);
    }

    // Fine directional horizontal hairline scratches
    for (let i = 0; i < 180; i++) {
      const x = hash1(i * 5.7) * w;
      const y = Math.floor(hash1(i * 9.3 + 2) * h);
      const len = 18 + hash1(i * 13.1 + 7) * 90;
      const bright = hash1(i * 17.9) > 0.45;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.20)' : 'rgba(176,179,184,0.18)';
      ctx.fillRect(x, y, len, 1);
      rctx.fillStyle = bright ? 'rgba(78,78,78,0.32)' : 'rgba(136,136,136,0.26)';
      rctx.fillRect(x, y, len, 1);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

/**
 * Draws an immediate authentic procedural fallback emblem onto a 512x512 canvas,
 * then asynchronously upgrades it with /art/gec-crest.png in browsers.
 */
function createCrestTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    // Solid navy background matching official scalloped rim (prevents edge bleed)
    ctx.fillStyle = '#15417d';
    ctx.fillRect(0, 0, size, size);

    // Inner maroon ring
    ctx.fillStyle = '#7b191d';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.405, 0, Math.PI * 2);
    ctx.fill();

    // Sky-blue center disc
    ctx.fillStyle = '#a8dcf2';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.305, 0, Math.PI * 2);
    ctx.fill();

    // Simple water + hill silhouette hint
    ctx.fillStyle = '#4cb3d8';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.305, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.fill();

    ctx.fillStyle = '#6da658';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.25, cy + size * 0.04);
    ctx.lineTo(cx, cy - size * 0.12);
    ctx.lineTo(cx + size * 0.25, cy + size * 0.04);
    ctx.closePath();
    ctx.fill();

    // Open cream book with maroon binding
    ctx.fillStyle = '#7b191d';
    ctx.fillRect(cx - size * 0.175, cy - size * 0.02, size * 0.35, size * 0.23);
    ctx.fillStyle = '#f8e9c9';
    ctx.fillRect(cx - size * 0.16, cy - size * 0.01, size * 0.155, size * 0.205);
    ctx.fillRect(cx + size * 0.005, cy - size * 0.01, size * 0.155, size * 0.205);

    // Subtle ivory ring text tick marks
    ctx.fillStyle = '#f5f0e6';
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * 0.72 + (i / 25) * Math.PI * 1.56;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * size * 0.355, cy + Math.sin(a) * size * 0.355, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;

  if (typeof Image !== 'undefined' && typeof window !== 'undefined') {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const c2 = c.getContext('2d');
      if (!c2) return;
      c2.clearRect(0, 0, size, size);
      c2.imageSmoothingEnabled = true;
      c2.imageSmoothingQuality = 'high';
      c2.fillStyle = '#15417d';
      c2.fillRect(0, 0, size, size);
      c2.drawImage(img, 0, 0, size, size);
      tex.needsUpdate = true;
    };
    img.src = '/art/gec-crest.png';
  }

  return tex;
}

function makeScallopedShape(diameter: number, scaleFactor = 1.0): THREE.Shape {
  const shape = new THREE.Shape();
  const count = CREST_SCALLOP_RADII.length;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const r = (CREST_SCALLOP_RADII[i] ?? 0.48) * diameter * scaleFactor;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function polygonToPoints(
  coords: readonly number[],
  scaleX: number,
  scaleY: number,
  ox: number,
  oy: number,
): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < coords.length; i += 2) {
    const px = coords[i] ?? 0;
    const py = coords[i + 1] ?? 0;
    pts.push(new THREE.Vector2(ox + px * scaleX, oy + py * scaleY));
  }
  return pts;
}

function measureLineWidth(text: string, capHeight: number, condense: number, tracking: number): number {
  let cursor = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? '';
    if (ch === ' ') {
      cursor += SPACE_ADVANCE * condense * capHeight;
    } else {
      const g = GLYPHS[ch];
      cursor += (g ? g.w : 0.6) * condense * capHeight;
    }
    if (i < text.length - 1) {
      cursor += tracking * capHeight;
    }
  }
  return cursor;
}

function buildGlyphShapes(
  text: string,
  capHeight: number,
  condense: number,
  tracking: number,
): { shapes: THREE.Shape[]; width: number } {
  const totalWidth = measureLineWidth(text, capHeight, condense, tracking);
  const shapes: THREE.Shape[] = [];
  const scaleX = capHeight * condense;
  const scaleY = capHeight;
  let x = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? '';
    if (ch === ' ') {
      x += SPACE_ADVANCE * condense * capHeight + tracking * capHeight;
      continue;
    }
    const g = GLYPHS[ch];
    if (!g) {
      x += 0.6 * condense * capHeight + tracking * capHeight;
      continue;
    }

    const firstOuter = g.o[0];
    if (firstOuter && firstOuter.length >= 6) {
      const shape = new THREE.Shape(polygonToPoints(firstOuter, scaleX, scaleY, x, 0));
      for (const holeCoords of g.h) {
        if (holeCoords.length >= 6) {
          shape.holes.push(new THREE.Path(polygonToPoints(holeCoords, scaleX, scaleY, x, 0)));
        }
      }
      shapes.push(shape);
    }

    x += g.w * condense * capHeight + tracking * capHeight;
  }

  return { shapes, width: totalWidth };
}

/** Ensures non-indexed canonical attributes and assigns architectural aluminum face/bevel/return shading. */
function finalizeExtrudedLetterGeometry(
  raw: THREE.BufferGeometry,
  tx: number,
  ty: number,
  tz: number,
  capHeight: number,
  isCanopy: boolean,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  g.translate(tx, ty, tz);
  g.computeVertexNormals();

  const pos = g.getAttribute('position');
  const norm = g.getAttribute('normal');
  const count = pos.count;

  // Box-projected planar UVs scaled consistently across every letter face for crisp horizontal brushed grain
  const uv = new Float32Array(count * 2);
  const uvScale = 1.6 / Math.max(0.1, capHeight);
  const colors = new Float32Array(count * 3);

  const faceHex = isCanopy ? 0xf2ede4 : 0xeee8dd;
  const bevelTopHex = 0xf8f4ec;
  const bevelBotHex = 0x9ea7b2;
  const sideHex = isCanopy ? 0x565c66 : 0x5e646e;
  const backHex = 0x3e434b;

  for (let i = 0; i < count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    if (Math.abs(nz) >= 0.5) {
      uv[i * 2] = px * uvScale;
      uv[i * 2 + 1] = py * uvScale;
    } else {
      uv[i * 2] = (px + pz * 3.0) * uvScale;
      uv[i * 2 + 1] = py * uvScale;
    }

    if (nz > 0.85) {
      _color.setHex(faceHex);
    } else if (nz > 0.18) {
      // Top/left chamfer catches crisp sky/sun rim; bottom/right reads cool satin aluminum
      const rimBias = ny * 0.65 - nx * 0.35;
      _color.setHex(rimBias >= 0 ? bevelTopHex : bevelBotHex);
    } else if (nz < -0.5) {
      _color.setHex(backHex);
    } else {
      // Subtle vertical shading across extruded metallic side returns for dimensional depth
      _color.setHex(sideHex);
      if (ny > 0.35) _color.offsetHSL(0, 0, 0.06);
      else if (ny < -0.35) _color.offsetHSL(0, 0, -0.05);
    }

    colors[i * 3] = _color.r;
    colors[i * 3 + 1] = _color.g;
    colors[i * 3 + 2] = _color.b;
  }

  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

function finalizeShadowGeometry(
  raw: THREE.BufferGeometry,
  tx: number,
  ty: number,
  tz: number,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  g.translate(tx, ty, tz);
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  const count = g.getAttribute('position').count;
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

function buildLineBatch(
  text: string,
  opts: {
    xLeft: number;
    yBase: number;
    zBack: number;
    capHeight: number;
    condense: number;
    tracking: number;
    extrudeDepth: number;
    bevelThickness: number;
    bevelSize: number;
    shadowOffsetX: number;
    shadowOffsetY: number;
    shadowZ: number;
    isCanopy: boolean;
  },
  letterGeos: THREE.BufferGeometry[],
  shadowGeos: THREE.BufferGeometry[],
): number {
  const { shapes, width } = buildGlyphShapes(text, opts.capHeight, opts.condense, opts.tracking);

  const extrudeOpts: THREE.ExtrudeGeometryOptions = {
    depth: opts.extrudeDepth,
    bevelEnabled: true,
    bevelThickness: opts.bevelThickness,
    bevelSize: opts.bevelSize,
    bevelOffset: 0,
    bevelSegments: 2,
    curveSegments: 1,
  };

  for (const shape of shapes) {
    // Shift extruded letter forward by +bevelThickness so rear face sits cleanly at opts.zBack
    const ext = new THREE.ExtrudeGeometry(shape, extrudeOpts);
    letterGeos.push(
      finalizeExtrudedLetterGeometry(
        ext,
        opts.xLeft,
        opts.yBase,
        opts.zBack + opts.bevelThickness,
        opts.capHeight,
        opts.isCanopy,
      ),
    );

    const flat = new THREE.ShapeGeometry(shape, 1);
    shadowGeos.push(
      finalizeShadowGeometry(
        flat,
        opts.xLeft + opts.shadowOffsetX,
        opts.yBase + opts.shadowOffsetY,
        opts.shadowZ,
      ),
    );
  }

  return width;
}

/**
 * Computes isotropic local scale compensating for parent anisotropic scale (e.g.
 * college.ts scales the admin block by [1.60, 1.25, 1.20]) so the circular crest
 * and extruded letters render with exact 1:1 natural proportions in world space.
 */
function computeCompensationScale(parent: THREE.Object3D): [number, number, number] {
  parent.updateWorldMatrix(true, false);
  parent.getWorldScale(_worldScale);
  const sx = Math.max(0.01, Math.abs(_worldScale.x));
  const sy = Math.max(0.01, Math.abs(_worldScale.y));
  const sz = Math.max(0.01, Math.abs(_worldScale.z));
  // Anchor uniform world scale to parent vertical scale so signage fills the fascia cleanly
  const u = sy;
  return [u / sx, u / sy, u / sz];
}

export interface CampusSignagePlacement {
  /** Local center Y and front-face Z of the upper terracotta fascia beam. */
  fasciaCenterY: number;
  fasciaFrontZ: number;
  /** Local center Y and front-face Z of the projecting burgundy canopy beam. */
  canopyCenterY: number;
  canopyFrontZ: number;
}

/**
 * Mounts real extruded beveled brushed-aluminum ivory architectural lettering and
 * the opaque dimensional scalloped GEC Sheikhpura crest medallion directly onto the
 * terracotta fascia and burgundy canopy (zero rectangular pasted background planes).
 *
 * Total draw calls added:
 *  1. Merged brushed-aluminum beveled letters on main fascia
 *  2. Merged brushed-aluminum beveled letters on canopy
 *  3. Merged contact shadow silhouettes on main fascia (incl. crest)
 *  4. Merged contact shadow silhouettes on canopy
 *  5. Extruded beveled scalloped navy crest medallion backing
 *  6. Opaque exact-silhouette crest front artwork cap (mapped to /art/gec-crest.png)
 */
export function buildCampusSignage(
  root: THREE.Group,
  parent: THREE.Object3D,
  placement: CampusSignagePlacement,
): void {
  const [compX, compY, compZ] = computeCompensationScale(parent);
  const aluminum = createBrushedAluminumTextures();
  const crestTex = createCrestTexture();

  const letterMaterial = new THREE.MeshStandardMaterial({
    map: aluminum.map,
    roughnessMap: aluminum.roughnessMap,
    roughness: 0.88,
    metalness: 0.42,
    envMapIntensity: 0.86,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x140504,
    transparent: true,
    opacity: 0.50,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const crestRimMaterial = new THREE.MeshStandardMaterial({
    color: 0x184788,
    roughness: 0.34,
    metalness: 0.46,
    envMapIntensity: 0.90,
  });

  const crestBezelMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8d3c9,
    map: aluminum.map,
    roughnessMap: aluminum.roughnessMap,
    roughness: 0.80,
    metalness: 0.52,
    envMapIntensity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const crestFaceMaterial = new THREE.MeshStandardMaterial({
    map: crestTex,
    roughness: 0.48,
    metalness: 0.06,
    envMapIntensity: 0.62,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // =========================================================================
  // 1. UPPER TERRACOTTA FASCIA: Crest + GOVERNMENT ENGINEERING COLLEGE / SHEIKHPURA
  // =========================================================================
  const fasciaGroup = new THREE.Group();
  fasciaGroup.name = 'campus-fascia-signage';
  fasciaGroup.position.set(0, placement.fasciaCenterY, placement.fasciaFrontZ);
  fasciaGroup.scale.set(compX, compY, compZ);
  root.add(fasciaGroup);

  const l1Text = 'GOVERNMENT ENGINEERING COLLEGE SHEIKHPURA';
  const l1CapH = 0.42;
  const l1Condense = 0.72;
  const l1Track = 0.042;
  const crestDiameter = 0.86;
  const crestGap = 0.24;

  const rawL1Width = measureLineWidth(l1Text, l1CapH, l1Condense, l1Track);
  const maxRowWidth = 12.6;
  const rawRowWidth = crestDiameter + crestGap + rawL1Width;
  const rowScale = rawRowWidth > maxRowWidth ? maxRowWidth / rawRowWidth : 1;
  const effCapH = l1CapH * rowScale;
  const effCondense = l1Condense * rowScale;
  const effTrack = l1Track * rowScale;
  const l1Width = measureLineWidth(l1Text, effCapH, effCondense, effTrack);
  const topRowWidth = crestDiameter + crestGap + l1Width;
  const topRowLeft = -topRowWidth * 0.5;
  const l1Left = topRowLeft + crestDiameter + crestGap;

  const fasciaLetters: THREE.BufferGeometry[] = [];
  const fasciaShadows: THREE.BufferGeometry[] = [];

  // Single full-width line vertically centered inside the burgundy fascia (y ∈ [-0.72, +0.72])
  buildLineBatch(
    l1Text,
    {
      xLeft: l1Left,
      yBase: -effCapH * 0.5,
      zBack: 0.022,
      capHeight: effCapH,
      condense: effCondense,
      tracking: effTrack,
      extrudeDepth: 0.064,
      bevelThickness: 0.011,
      bevelSize: 0.0085,
      shadowOffsetX: 0.012,
      shadowOffsetY: -0.026,
      shadowZ: 0.012,
      isCanopy: false,
    },
    fasciaLetters,
    fasciaShadows,
  );

  // Opaque dimensional scalloped crest medallion mounted directly left of the single line
  const crestX = topRowLeft + crestDiameter * 0.5;
  const crestY = 0;

  const crestShadowShape = makeScallopedShape(crestDiameter, 1.015);
  const crestShadowGeo = finalizeShadowGeometry(
    new THREE.ShapeGeometry(crestShadowShape, 1),
    crestX + 0.014,
    crestY - 0.028,
    0.012,
  );
  fasciaShadows.push(crestShadowGeo);

  const crestBodyShape = makeScallopedShape(crestDiameter, 0.996);
  const crestBodyGeo = new THREE.ExtrudeGeometry(crestBodyShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelOffset: 0,
    bevelSegments: 2,
    curveSegments: 1,
  });
  crestBodyGeo.translate(crestX, crestY, 0.018 + 0.010);
  const crestBodyMesh = new THREE.Mesh(crestBodyGeo, crestRimMaterial);
  crestBodyMesh.name = 'campus-crest-medallion';
  crestBodyMesh.castShadow = true;
  crestBodyMesh.receiveShadow = true;
  fasciaGroup.add(crestBodyMesh);

  // Crisp perimeter bezel framing the scalloped medallion edge (zero overlap with crest artwork)
  const crestBezelShape = makeScallopedShape(crestDiameter, 1.016);
  const crestBezelHole = new THREE.Path(makeScallopedShape(crestDiameter, 0.992).getPoints(CREST_SCALLOP_RADII.length));
  crestBezelShape.holes.push(crestBezelHole);
  const crestBezelGeo = new THREE.ExtrudeGeometry(crestBezelShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelOffset: 0,
    bevelSegments: 1,
    curveSegments: 1,
  });
  crestBezelGeo.translate(crestX, crestY, 0.085);
  const crestBezelMesh = new THREE.Mesh(crestBezelGeo, crestBezelMaterial);
  crestBezelMesh.name = 'campus-crest-bezel';
  crestBezelMesh.castShadow = false;
  crestBezelMesh.receiveShadow = true;
  fasciaGroup.add(crestBezelMesh);

  // Front artwork face clipped cleanly to the exact scalloped silhouette (zero white box, zero alphaTest fringe)
  const crestCapShape = makeScallopedShape(crestDiameter, 0.990);
  const crestCapGeo = new THREE.ShapeGeometry(crestCapShape, 1);
  const capPos = crestCapGeo.getAttribute('position');
  const capUv = new Float32Array(capPos.count * 2);
  for (let i = 0; i < capPos.count; i++) {
    capUv[i * 2] = capPos.getX(i) / crestDiameter + 0.5;
    capUv[i * 2 + 1] = capPos.getY(i) / crestDiameter + 0.5;
  }
  crestCapGeo.setAttribute('uv', new THREE.BufferAttribute(capUv, 2));
  crestCapGeo.translate(crestX, crestY, 0.100);
  const crestCapMesh = new THREE.Mesh(crestCapGeo, crestFaceMaterial);
  crestCapMesh.name = 'campus-crest-artwork';
  crestCapMesh.castShadow = false;
  crestCapMesh.receiveShadow = true;
  fasciaGroup.add(crestCapMesh);

  const fasciaLetterMesh = new THREE.Mesh(mergeGeometries(fasciaLetters, false), letterMaterial);
  for (const g of fasciaLetters) g.dispose();
  fasciaLetterMesh.name = 'campus-fascia-letters';
  fasciaLetterMesh.castShadow = true;
  fasciaLetterMesh.receiveShadow = true;
  fasciaLetterMesh.renderOrder = 2;
  fasciaGroup.add(fasciaLetterMesh);

  const fasciaShadowMesh = new THREE.Mesh(mergeGeometries(fasciaShadows, false), shadowMaterial);
  for (const g of fasciaShadows) g.dispose();
  fasciaShadowMesh.name = 'campus-fascia-shadows';
  fasciaShadowMesh.castShadow = false;
  fasciaShadowMesh.receiveShadow = false;
  fasciaShadowMesh.renderOrder = 1;
  fasciaGroup.add(fasciaShadowMesh);

  // =========================================================================
  // 2. PROJECTING BURGUNDY CANOPY: ADMINISTRATIVE BLOCK
  // =========================================================================
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'campus-canopy-signage';
  canopyGroup.position.set(0, placement.canopyCenterY, placement.canopyFrontZ);
  canopyGroup.scale.set(compX, compY, compZ);
  root.add(canopyGroup);

  const canText = 'ADMINISTRATIVE BLOCK';
  const canCapH = 0.31;
  const canCondense = 0.78;
  const canTrack = 0.062;
  const canWidth = measureLineWidth(canText, canCapH, canCondense, canTrack);

  const canopyLetters: THREE.BufferGeometry[] = [];
  const canopyShadows: THREE.BufferGeometry[] = [];

  buildLineBatch(
    canText,
    {
      xLeft: -canWidth * 0.5,
      yBase: -canCapH * 0.5,
      zBack: 0.022,
      capHeight: canCapH,
      condense: canCondense,
      tracking: canTrack,
      extrudeDepth: 0.056,
      bevelThickness: 0.009,
      bevelSize: 0.0065,
      shadowOffsetX: 0.010,
      shadowOffsetY: -0.022,
      shadowZ: 0.012,
      isCanopy: true,
    },
    canopyLetters,
    canopyShadows,
  );

  const canopyLetterMesh = new THREE.Mesh(mergeGeometries(canopyLetters, false), letterMaterial);
  for (const g of canopyLetters) g.dispose();
  canopyLetterMesh.name = 'campus-canopy-letters';
  canopyLetterMesh.castShadow = true;
  canopyLetterMesh.receiveShadow = true;
  canopyLetterMesh.renderOrder = 2;
  canopyGroup.add(canopyLetterMesh);

  const canopyShadowMesh = new THREE.Mesh(mergeGeometries(canopyShadows, false), shadowMaterial);
  for (const g of canopyShadows) g.dispose();
  canopyShadowMesh.name = 'campus-canopy-shadows';
  canopyShadowMesh.castShadow = false;
  canopyShadowMesh.receiveShadow = false;
  canopyShadowMesh.renderOrder = 1;
  canopyGroup.add(canopyShadowMesh);
}
