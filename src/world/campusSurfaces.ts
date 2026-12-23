import * as THREE from 'three';

export interface SurfacePbrMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

export interface TextureFinalizeOptions {
  /** True for albedo / emissive / sign textures (sRGB); false for roughness / normal / data maps. */
  srgb?: boolean;
  repeat?: [number, number];
  wrap?: THREE.Wrapping;
  anisotropy?: number;
}

export function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for campus surface textures');
  }
  return [canvas, ctx];
}

export function finalizeTexture(
  canvas: HTMLCanvasElement,
  opts: TextureFinalizeOptions = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  const wrap = opts.wrap ?? THREE.RepeatWrapping;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  if (opts.repeat) {
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = opts.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

export function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function clampByte(v: number): number {
  const r = Math.round(v);
  return r <= 0 ? 0 : r >= 255 ? 255 : r;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Deterministic integer hash returning [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Tile-seamless periodic value noise over u, v in [0, 1). */
export function periodicValueNoise(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const x = u * periodX;
  const y = v * periodY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((iy % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;

  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);

  return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
}

/** Tile-seamless multi-octave FBM normalized roughly to [-1, 1]. */
export function periodicFbm(
  u: number,
  v: number,
  basePeriodX: number,
  basePeriodY: number,
  octaves: number,
  seed: number,
  persistence = 0.5,
): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let px = basePeriodX;
  let py = basePeriodY;
  for (let o = 0; o < octaves; o++) {
    sum += (periodicValueNoise(u, v, px, py, seed + o * 97) * 2 - 1) * amp;
    norm += amp;
    amp *= persistence;
    px *= 2;
    py *= 2;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * Converts a periodic scalar heightfield (size x size, values ~[0, 1]) into
 * an OpenGL tangent-space normal map canvas (wrapped Sobel gradients).
 */
export function heightFieldToNormalCanvas(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  wrap = true,
): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const sample = (x: number, y: number): number => {
    const sx = wrap ? ((x % w) + w) % w : x < 0 ? 0 : x >= w ? w - 1 : x;
    const sy = wrap ? ((y % h) + h) % h : y < 0 ? 0 : y >= h ? h - 1 : y;
    return height[sy * w + sx] ?? 0.5;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Wrapped 3x3 Sobel kernel for clean anti-aliased micro-normals
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * 0.25 * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * 0.25 * strength;
      const nx = -dx;
      const ny = dy; // OpenGL +Y tangent space
      const nz = 1;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * w + x) * 4;
      data[idx] = clampByte((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = clampByte((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function grayscaleCanvas(values: Float32Array, w: number, h: number): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let i = 0; i < w * h; i++) {
    const b = clampByte((values[i] ?? 0.5) * 255);
    const idx = i * 4;
    data[idx] = b;
    data[idx + 1] = b;
    data[idx + 2] = b;
    data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Fine painted warm ivory sand stucco.
 * Base calibrated around #f7f4ec so multiplied by vertexColor 0xe8e2cf-0xf0ece0
 * in campus.ts it yields clean sunlit #e1d8bf-#e8e2cf matching gecblock.png.
 */
export function buildIvoryStuccoMaps(): SurfacePbrMaps {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Restrained broad paint-roller tone (zero dark grime blotches)
      const roller = periodicFbm(u, v, 3, 3, 3, 17, 0.45);
      // Soft vertical trowel/nap sweep
      const nap = periodicValueNoise(u, v, 24, 6, 41) * 2 - 1;
      // Fine quartz sand-stucco tooth
      const sand = periodicFbm(u, v, 48, 48, 2, 83, 0.52);
      const grit = hash2(x, y, 107) - 0.5;

      const tone = roller * 4.5 + nap * 1.6 + sand * 3.4 + grit * 3.0;
      const warm = roller * 1.2;

      const idx = (y * size + x) * 4;
      // Calibrated slightly below pure white (#eae4d6) to avoid ACES golden-hour blowout
      data[idx] = clampByte(234 + tone + warm * 0.6);
      data[idx + 1] = clampByte(228 + tone + warm * 0.15);
      data[idx + 2] = clampByte(214 + tone - warm * 0.9);
      data[idx + 3] = 255;

      // Dead-matte acrylic emulsion over sand plaster: 0.88 - 0.96
      const pIdx = y * size + x;
      rough[pIdx] = Math.min(
        0.96,
        Math.max(0.88, 0.92 - roller * 0.02 + sand * 0.024 + grit * 0.016),
      );
      // Subtle continuous heightfield for crisp micro-normal tooth
      height[pIdx] = clamp01(0.5 + roller * 0.09 + nap * 0.08 + sand * 0.27 + grit * 0.16);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [1, 1], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 1.15), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
  };
}

/**
 * Muted burnt red painted architectural concrete (strictly NO brick courses or mortar lines).
 * Base calibrated around #f3eae6 so multiplied by vertexColor 0x904d40 in campus.ts
 * it renders as calm dusty terracotta #894639 matching gecblock.png fascia & piers.
 */
export function buildBurntRedConcreteMaps(): SurfacePbrMaps {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle exterior masonry roller application — smooth, calm, non-blotchy
      const coat = periodicFbm(u, v, 3, 3, 3, 211, 0.45);
      // Extremely soft vertical roller stroke
      const roller = periodicValueNoise(u, v, 20, 5, 229) * 2 - 1;
      // Fine cast concrete mineral grain / pinholes (tiny & restrained)
      const grain = periodicFbm(u, v, 40, 40, 2, 257, 0.5);
      const micro = hash2(x, y, 277) - 0.5;
      const pore = hash2(x, y, 307) > 0.992 ? -1 : 0;

      // Subtle sun-chalk lift on highs, slightly richer depth on lows
      const delta = coat * 5.5 + roller * 1.8 + grain * 3.0 + micro * 2.6 + pore * 8.0;

      const idx = (y * size + x) * 4;
      // Calibrated slightly below pure white (#e8ded8) for ACES golden-hour headroom
      data[idx] = clampByte(232 + delta * 1.0);
      data[idx + 1] = clampByte(222 + delta * 0.92);
      data[idx + 2] = clampByte(216 + delta * 0.88);
      data[idx + 3] = 255;

      const pIdx = y * size + x;
      // Dead-matte terracotta painted concrete: 0.88 - 0.96
      rough[pIdx] = Math.min(
        0.96,
        Math.max(
          0.88,
          0.92 - coat * 0.018 + roller * 0.014 + grain * 0.024 + Math.abs(pore) * 0.032,
        ),
      );
      height[pIdx] = clamp01(0.5 + coat * 0.07 + roller * 0.09 + grain * 0.2 + micro * 0.11 + pore * 0.28);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [1, 1], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 0.95), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
  };
}

/**
 * Deep painted concrete for the projecting ADMINISTRATIVE BLOCK canopy & recessed wing bays.
 * Base calibrated around #f6f2f1 for vertexColor 0x801722 / 0x73141f.
 */
export function buildBurgundyConcreteMaps(): SurfacePbrMaps {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const coat = periodicFbm(u, v, 3, 3, 3, 353, 0.44);
      const fine = periodicFbm(u, v, 36, 36, 2, 379, 0.5);
      const micro = hash2(x, y, 397) - 0.5;
      const d = coat * 3.8 + fine * 2.4 + micro * 2.0;

      const idx = (y * size + x) * 4;
      // Balanced slightly below pure white (#eae5e3) for rich burgundy under ACES golden hour
      data[idx] = clampByte(234 + d);
      data[idx + 1] = clampByte(229 + d);
      data[idx + 2] = clampByte(227 + d);
      data[idx + 3] = 255;

      const pIdx = y * size + x;
      // Dead-matte exterior architectural concrete: 0.88 - 0.95
      rough[pIdx] = Math.min(
        0.95,
        Math.max(0.88, 0.915 - coat * 0.02 + fine * 0.02 + micro * 0.012),
      );
      height[pIdx] = clamp01(0.5 + coat * 0.06 + fine * 0.18 + micro * 0.1);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [1, 1], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 0.85), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
  };
}

/**
 * Slightly darker damp concrete / honed grey granite plinth & architectural stairs/ramp stone.
 * Base calibrated around #c6c9cc (slightly darker than before) so multiplied by vertexColor
 * 0x8f8b84 in campus.ts it yields grounded damp cool-grey stone separating cleanly from matte
 * terracotta pavers and worn concrete roads.
 */
export function buildGranitePlinthMaps(): SurfacePbrMaps {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle mineral & dampness drift across concrete/granite slabs (no harsh banding)
      const cloud = periodicFbm(u, v, 4, 4, 3, 419, 0.48);
      const mid = periodicFbm(u, v, 16, 16, 2, 439, 0.5);
      // Multi-mineral crystal flecking: quartz (light), feldspar (mid), biotite (dark)
      const qHash = hash2(x, y, 457);
      const bHash = hash2(x, y, 479);
      const fGrain = periodicValueNoise(u, v, 64, 64, 499) * 2 - 1;

      const quartz = qHash > 0.89 ? (qHash - 0.89) / 0.11 : 0;
      const biotite = bHash > 0.91 ? (bHash - 0.91) / 0.09 : 0;

      // Subtle architectural slab joint (1px soft groove at edges only — 2x2 per tile)
      const gx = x % 128;
      const gy = y % 128;
      const jointX = gx === 0 || gx === 127 ? 1 : 0;
      const jointY = gy === 0 || gy === 127 ? 1 : 0;
      const joint = jointX || jointY ? 1 : 0;

      // Subtle moisture darkening patches + soft capillary rising-damp band near slab base
      const slabBase = smoothstep(0.32, 0.0, 1 - gy / 127);
      const dampNoise = clamp01(0.55 - cloud * 0.5 + mid * 0.25);
      const damp = clamp01(0.32 * dampNoise + slabBase * (0.45 + 0.55 * dampNoise));

      const lum =
        cloud * 6.5 +
        mid * 4.5 +
        fGrain * 5.0 +
        quartz * 22 -
        biotite * 26 -
        joint * 18 -
        damp * 12.0;

      const idx = (y * size + x) * 4;
      // Grounded cool-neutral damp grey granite plinth
      data[idx] = clampByte(192 + lum);
      data[idx + 1] = clampByte(195 + lum);
      data[idx + 2] = clampByte(199 + lum + 1.8);
      data[idx + 3] = 255;

      const pIdx = y * size + x;
      // Matte stone matrix (0.86-0.93) with crisper specular quartz flecks (0.44-0.62),
      // subtle capillary damp roughness contrast, and dead-matte recessed joints (0.94-0.96).
      const matrixRough = clamp01(0.895 - damp * 0.075 + mid * 0.025 + biotite * 0.025);
      const fleckRough = quartz > 0.01 ? lerp(matrixRough, 0.46, smoothstep(0.0, 0.85, quartz)) : matrixRough;
      rough[pIdx] = joint ? 0.95 : Math.min(0.96, Math.max(0.42, fleckRough));
      height[pIdx] = clamp01(0.52 + cloud * 0.06 + mid * 0.12 + fGrain * 0.16 + quartz * 0.15 - biotite * 0.12 - joint * 0.38);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [1, 1], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 1.15), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
  };
}

/**
 * Sun-bleached terrace roof concrete deck.
 * Subtle lime-chalk warmth, fine aggregate tooth, restrained expansion screed seams.
 */
export function buildSunBleachedRoofMaps(): SurfacePbrMaps {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Sun-bleached chalky concrete variation (clean, never muddy dark brown)
      const bleach = periodicFbm(u, v, 3, 3, 3, 523, 0.46);
      const trowel = periodicFbm(u, v, 12, 12, 2, 547, 0.48);
      const agg = periodicFbm(u, v, 48, 48, 2, 569, 0.52);
      const micro = hash2(x, y, 587) - 0.5;

      // Very faint roof screed bay divider (1px, soft)
      const sx = x % 128;
      const sy = y % 128;
      const seam = sx === 0 || sy === 0 ? 1 : 0;

      const delta = bleach * 8.5 + trowel * 5.0 + agg * 4.0 + micro * 3.2 - seam * 11.0;

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(212 + delta + bleach * 2.0);
      data[idx + 1] = clampByte(208 + delta + bleach * 1.0);
      data[idx + 2] = clampByte(198 + delta - bleach * 1.2);
      data[idx + 3] = 255;

      const pIdx = y * size + x;
      // Dead-matte chalky sun-baked concrete: 0.88 - 0.96
      rough[pIdx] = Math.min(
        0.96,
        Math.max(0.88, 0.925 + bleach * 0.024 + agg * 0.02 + seam * 0.03),
      );
      height[pIdx] = clamp01(0.5 + bleach * 0.06 + trowel * 0.12 + agg * 0.25 + micro * 0.12 - seam * 0.28);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [1, 1], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 1.05), {
      srgb: false,
      repeat: [1, 1],
      anisotropy: 8,
    }),
  };
}

/**
 * Calm sun-baked sandy-concrete forecourt matching gecblock.png.
 * Seamless periodic noise + ultra-subtle broken expansion joints (no blotches or rigid grid).
 */
export function buildForecourtMaps(): SurfacePbrMaps {
  const size = 512;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Broad natural dust/sun variation (gentle, zero coffee-stain circles)
      const broad = periodicFbm(u, v, 3, 3, 3, 607, 0.45);
      const mid = periodicFbm(u, v, 10, 10, 2, 631, 0.5);
      // Fine compacted sand/aggregate tooth
      const sand = periodicFbm(u, v, 56, 56, 2, 653, 0.52);
      const grit = hash2(x, y, 677) - 0.5;
      // Subtle horizontal broom finish
      const broom = periodicValueNoise(u, v, 16, 128, 701) * 2 - 1;

      // Soft, dusty, barely-there expansion joints so courtyard never looks tiled/checkerboard
      const gx = x % 256;
      const gy = y % 256;
      const distEdge = Math.min(gx, 256 - gx, gy, 256 - gy);
      const jointMask = smoothstep(2.2, 0.0, distEdge) * (0.45 + 0.55 * clamp01(0.5 + mid * 0.6));

      const lum = broad * 7.0 + mid * 4.4 + sand * 4.2 + grit * 3.6 + broom * 1.3 - jointMask * 13.0;

      const idx = (y * size + x) * 4;
      // Calibrated slightly warmer/lower (#ded7cb) to prevent forecourt blowout under golden hour
      data[idx] = clampByte(222 + lum + broad * 1.6);
      data[idx + 1] = clampByte(215 + lum + broad * 0.7);
      data[idx + 2] = clampByte(203 + lum - broad * 1.1);
      data[idx + 3] = 255;

      const pIdx = y * size + x;
      // Dead-matte worn concrete forecourt finish: 0.88 - 0.96
      rough[pIdx] = Math.min(
        0.96,
        Math.max(0.88, 0.92 + broad * 0.022 + sand * 0.024 + jointMask * 0.032),
      );
      height[pIdx] = clamp01(0.5 + broad * 0.05 + mid * 0.09 + sand * 0.25 + broom * 0.07 - jointMask * 0.32);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [2, 2], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [2, 2],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 0.92), {
      srgb: false,
      repeat: [2, 2],
      anisotropy: 8,
    }),
  };
}

/**
 * Muted sunlit campus lawn (seamless, zero harsh vertical stripes).
 * Base #c0cca8 calibrated for vertexColor 0x8ea962 -> natural #69863e.
 */
export function buildGrassMaps(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patch = periodicFbm(u, v, 3, 3, 3, 733, 0.5);
      const clump = periodicFbm(u, v, 14, 14, 2, 757, 0.52);
      const blade = periodicValueNoise(u, v, 64, 48, 773) * 2 - 1;
      const dry = clamp01((patch - 0.15) * 1.4);

      const lum = patch * 9 + clump * 7 + blade * 8;
      const idx = (y * size + x) * 4;
      data[idx] = clampByte(192 + lum + dry * 12);
      data[idx + 1] = clampByte(204 + lum + dry * 3);
      data[idx + 2] = clampByte(168 + lum * 0.78 - dry * 10);
      data[idx + 3] = 255;

      rough[y * size + x] = Math.min(0.96, Math.max(0.89, 0.935 + clump * 0.024 + dry * 0.02));
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [2, 2], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [2, 2],
      anisotropy: 8,
    }),
  };
}

/**
 * Recessed dark sliding aluminum window matching gecblock.png wings:
 * - Real subtle sky/cloud reflection gradient with slight pane-to-pane variation
 * - Recessed lintel & inner sash contact shadow for true depth on miniature planes
 * - Crisp off-white powder-coated aluminum outer frame & center meeting rail with bevel highlight
 * - Matching roughness (glossy glass vs matte-satin aluminum) and real frame/mullion normal map
 */
export function buildDarkWindowMaps(): SurfacePbrMaps & { emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 256;
  const [c, ctx] = createCanvas(w, h);
  const [ec, ectx] = createCanvas(w, h);
  const rough = new Float32Array(w * h);
  const height = new Float32Array(w * h);

  const outerPad = 14;
  const innerPad = 20;
  const mullionHalf = 6;
  const midX = w * 0.5;

  // Base dark interior behind glass
  ctx.fillStyle = '#0e1318';
  ctx.fillRect(0, 0, w, h);

  // Two individual sliding glass sashes with subtle optical variation (matching gecblock.png!)
  const panes: Array<{ x0: number; x1: number; skyBoost: number; cloudOffset: number; tint: string }> = [
    { x0: innerPad, x1: midX - mullionHalf, skyBoost: 0.72, cloudOffset: 0.08, tint: 'rgba(195,220,245,0.22)' },
    { x0: midX + mullionHalf, x1: w - innerPad, skyBoost: 1.0, cloudOffset: -0.1, tint: 'rgba(170,204,238,0.16)' },
  ];

  const y0 = innerPad;
  const y1 = h - innerPad;
  const paneH = y1 - y0;

  for (const pane of panes) {
    const pw = pane.x1 - pane.x0;
    // Vertical sky-reflection to deep-interior gradient
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    const b = pane.skyBoost;
    g.addColorStop(0.0, `rgb(${Math.round(28 * b)}, ${Math.round(48 * b)}, ${Math.round(72 * b)})`);
    g.addColorStop(0.32, `rgb(${Math.round(42 * b)}, ${Math.round(70 * b)}, ${Math.round(102 * b)})`);
    g.addColorStop(0.58, `rgb(${Math.round(24 * b)}, ${Math.round(35 * b)}, ${Math.round(48 * b)})`);
    g.addColorStop(0.76, '#121820');
    g.addColorStop(1.0, '#0c1015');
    ctx.fillStyle = g;
    ctx.fillRect(pane.x0, y0, pw, paneH);

    // Subtle soft cloud reflection band inside upper-middle pane
    ctx.save();
    ctx.beginPath();
    ctx.rect(pane.x0, y0, pw, paneH);
    ctx.clip();
    const img = ctx.getImageData(pane.x0, y0, pw, paneH);
    const pData = img.data;
    for (let py = 0; py < paneH; py++) {
      const vn = py / paneH;
      const cloudBand = Math.exp(-Math.pow((vn - (0.38 + pane.cloudOffset)) / 0.16, 2));
      for (let px = 0; px < pw; px++) {
        const un = px / pw;
        const n = periodicFbm(un * 0.8 + pane.cloudOffset + 0.5, vn * 1.1, 3, 2, 3, 811, 0.52);
        const wisp = clamp01((n + 0.25) * 0.72) * cloudBand * pane.skyBoost;
        // Subtle crisp angled specular glass glint
        const sheen = smoothstep(0.65, 0.05, Math.abs(un - (0.28 + vn * 0.35))) * 0.08 * (1 - vn * 0.65);
        const mix = clamp01(wisp * 0.34 + sheen);
        const idx = (py * pw + px) * 4;
        pData[idx] = clampByte((pData[idx] ?? 0) + mix * 185);
        pData[idx + 1] = clampByte((pData[idx + 1] ?? 0) + mix * 204);
        pData[idx + 2] = clampByte((pData[idx + 2] ?? 0) + mix * 224);
      }
    }
    ctx.putImageData(img, pane.x0, y0);
    ctx.restore();

    // Subtle vertical interior drape hint near lower inner edge (very restrained)
    const drape = ctx.createLinearGradient(pane.x0, 0, pane.x0 + 18, 0);
    drape.addColorStop(0, 'rgba(8,10,12,0.34)');
    drape.addColorStop(1, 'rgba(8,10,12,0)');
    ctx.fillStyle = drape;
    ctx.fillRect(pane.x0, y0, 18, paneH);

    // Subtle diagonal glass highlight whisper
    const refl = ctx.createLinearGradient(pane.x0, y0, pane.x1, y0 + paneH * 0.7);
    refl.addColorStop(0, pane.tint);
    refl.addColorStop(0.45, 'rgba(220,235,250,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(pane.x0, y0, pw, paneH);
  }

  // Right sliding sash subtle inner recessed track shadow overlapping left track
  ctx.fillStyle = 'rgba(235, 240, 245, 0.14)';
  ctx.fillRect(midX + mullionHalf + 2, y0 + 2, 10, paneH - 4);

  // Subtle recessed overhang AO shadow across top of glass & inner frame edges
  const topAo = ctx.createLinearGradient(0, innerPad, 0, innerPad + 36);
  topAo.addColorStop(0, 'rgba(6, 10, 16, 0.58)');
  topAo.addColorStop(0.45, 'rgba(6, 10, 16, 0.18)');
  topAo.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = topAo;
  ctx.fillRect(innerPad, innerPad, w - innerPad * 2, 36);

  const leftAo = ctx.createLinearGradient(innerPad, 0, innerPad + 14, 0);
  leftAo.addColorStop(0, 'rgba(6, 10, 16, 0.42)');
  leftAo.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = leftAo;
  ctx.fillRect(innerPad, innerPad, 14, paneH);

  // Outer recessed masonry reveal rim (darker warm-grey concrete lip)
  ctx.fillStyle = '#c4bfb2';
  ctx.fillRect(0, 0, w, outerPad);
  ctx.fillRect(0, h - outerPad, w, outerPad);
  ctx.fillRect(0, 0, outerPad, h);
  ctx.fillRect(w - outerPad, 0, outerPad, h);
  // Dark shadow line inside reveal under top lintel
  ctx.fillStyle = 'rgba(30, 26, 22, 0.34)';
  ctx.fillRect(0, 0, w, 5);
  ctx.fillRect(0, 0, 4, h);

  // Crisp off-white powder-coated aluminum outer sash frame
  ctx.fillStyle = '#edeae0';
  ctx.fillRect(outerPad, outerPad, w - outerPad * 2, innerPad - outerPad);
  ctx.fillRect(outerPad, h - innerPad, w - outerPad * 2, innerPad - outerPad);
  ctx.fillRect(outerPad, outerPad, innerPad - outerPad, h - outerPad * 2);
  ctx.fillRect(w - innerPad, outerPad, innerPad - outerPad, h - outerPad * 2);

  // Crisp aluminum inner bevel highlights (catches afternoon sun!)
  ctx.fillStyle = '#faf8f2';
  ctx.fillRect(outerPad, h - innerPad, w - outerPad * 2, 2); // bottom sill top lip
  ctx.fillRect(w - innerPad, outerPad, 2, h - outerPad * 2); // right jamb facing SW light
  ctx.fillStyle = 'rgba(28, 34, 42, 0.32)';
  ctx.fillRect(outerPad, innerPad - 1, w - outerPad * 2, 2); // under top sash

  // Center sliding vertical meeting-rail mullion
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(midX - mullionHalf, innerPad, mullionHalf * 2, paneH);
  // Crisp highlight on sunlit edge + contact shadow on adjacent edge
  ctx.fillStyle = '#faf8f2';
  ctx.fillRect(midX - mullionHalf, innerPad, 2, paneH);
  ctx.fillStyle = 'rgba(18, 24, 32, 0.36)';
  ctx.fillRect(midX + mullionHalf - 2, innerPad, 2, paneH);
  ctx.fillStyle = 'rgba(18, 24, 32, 0.24)';
  ctx.fillRect(midX + mullionHalf, innerPad, 4, paneH);
  // Subtle dark glazing gasket hairline inside both panes
  ctx.strokeStyle = 'rgba(14, 18, 24, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(panes[0]!.x0 + 1, y0 + 1, panes[0]!.x1 - panes[0]!.x0 - 2, paneH - 2);
  ctx.strokeRect(panes[1]!.x0 + 1, y0 + 1, panes[1]!.x1 - panes[1]!.x0 - 2, paneH - 2);

  // Build matching roughness (glossy glass vs powder-coated aluminum vs reveal) and recessed heightfield
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const inOuterReveal =
        x < outerPad || x >= w - outerPad || y < outerPad || y >= h - outerPad;
      const inFrame =
        !inOuterReveal &&
        (x < innerPad || x >= w - innerPad || y < innerPad || y >= h - innerPad);
      const inMullion =
        !inOuterReveal && !inFrame && Math.abs(x - midX) <= mullionHalf;

      if (inOuterReveal) {
        // Dead-matte masonry reveal
        rough[idx] = 0.91 + hash2(x, y, 823) * 0.03;
        height[idx] = 0.92;
      } else if (inFrame) {
        // Satin powder-coated aluminum outer frame
        rough[idx] = 0.30 + hash2(x, y, 827) * 0.03;
        height[idx] = 0.62;
      } else if (inMullion) {
        rough[idx] = 0.28 + hash2(x, y, 827) * 0.03;
        const edge = 1 - Math.abs(x - midX) / mullionHalf;
        height[idx] = 0.45 + edge * 0.14;
      } else {
        // Crisp mirror-glossy tinted window glass
        rough[idx] = 0.045 + hash2(x, y, 829) * 0.025;
        height[idx] = 0.14;
      }
    }
  }

  // Subtle restrained warm interior emissive on lower interior panes only
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);
  for (const pane of panes) {
    const eg = ectx.createLinearGradient(0, y0, 0, y1);
    eg.addColorStop(0.0, 'rgba(255, 198, 128, 0.02)');
    eg.addColorStop(0.55, 'rgba(255, 194, 120, 0.08)');
    eg.addColorStop(1.0, 'rgba(255, 186, 108, 0.14)');
    ectx.fillStyle = eg;
    ectx.fillRect(pane.x0 + 2, y0 + 2, pane.x1 - pane.x0 - 4, paneH - 4);
  }

  return {
    map: finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 }),
    emissiveMap: finalizeTexture(ec, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, w, h), {
      srgb: false,
      wrap: THREE.ClampToEdgeWrapping,
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, w, h, 1.5, false), {
      srgb: false,
      wrap: THREE.ClampToEdgeWrapping,
      anisotropy: 8,
    }),
  };
}

/**
 * Hero 3-bay recessed sky-blue reflective curtain-wall glazing above the canopy (exact match to gecblock.png).
 * Aspect ratio 512x364 matches PlaneGeometry(3.46, 2.46) ≈ 1.4065.
 * Features:
 * - True cerulean-to-sky-blue reflection gradient
 * - Natural billowing FBM cumulus cloud reflections across lower half
 * - Per-pane subtle angular tilt shift & tint variation (real curtain-wall optics)
 * - Recessed soffit AO shadow, anodized aluminum transoms with sunlit bevel highlights, crisp ivory piers
 * - Mirror-glossy glass roughness vs anodized metal vs matte ivory piers + pillowed glass normal map
 */
export function buildBlueCurtainGlassMaps(): SurfacePbrMaps {
  const w = 512;
  const h = 364;
  const [c, ctx] = createCanvas(w, h);
  const rough = new Float32Array(w * h);
  const height = new Float32Array(w * h);

  // Outer perimeter frame & 2 structural ivory piers dividing 3 tall bays
  const border = 6;
  const pierHalf = 9;
  const pier1X = w / 3;
  const pier2X = (w * 2) / 3;
  const transomY = h * 0.505;
  const transomHalf = 4;

  const bays: Array<{ x0: number; x1: number; tiltU: number; tiltV: number; depthMul: number }> = [
    { x0: border, x1: Math.round(pier1X - pierHalf), tiltU: -0.06, tiltV: 0.02, depthMul: 0.94 },
    { x0: Math.round(pier1X + pierHalf), x1: Math.round(pier2X - pierHalf), tiltU: 0.04, tiltV: -0.025, depthMul: 1.0 },
    { x0: Math.round(pier2X + pierHalf), x1: w - border, tiltU: 0.11, tiltV: 0.03, depthMul: 0.88 },
  ];
  const rows: Array<{ y0: number; y1: number; rowTiltV: number; brightBoost: number }> = [
    { y0: border, y1: Math.round(transomY - transomHalf), rowTiltV: 0.0, brightBoost: 0.96 },
    { y0: Math.round(transomY + transomHalf), y1: h - border, rowTiltV: 0.04, brightBoost: 1.08 },
  ];

  // Fill dark aluminum backing cavity
  ctx.fillStyle = '#182838';
  ctx.fillRect(0, 0, w, h);

  const img = ctx.createImageData(w, h);
  const data = img.data;

  // Render pixel-accurate sky + cumulus clouds inside each individual glass pane
  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx]!;
    for (let bIdx = 0; bIdx < bays.length; bIdx++) {
      const bay = bays[bIdx]!;
      // Slight pane-to-pane mounting angle difference gives authentic curtain-wall reflections
      const paneSeed = 907 + rIdx * 31 + bIdx * 17;
      const paneShiftU = bay.tiltU + (hash2(bIdx, rIdx, paneSeed) - 0.5) * 0.035;
      const paneShiftV = bay.tiltV + row.rowTiltV + (hash2(rIdx, bIdx, paneSeed + 7) - 0.5) * 0.025;
      const paneTint = 0.95 + hash2(bIdx, rIdx, paneSeed + 19) * 0.10;
      const pw = bay.x1 - bay.x0;
      const ph = row.y1 - row.y0;

      for (let y = row.y0; y < row.y1; y++) {
        // Global vertical coordinate across the full glazing height (0 = top, 1 = bottom)
        const gv = clamp01(y / h + paneShiftV);
        const lv = (y - row.y0) / ph;
        for (let x = bay.x0; x < bay.x1; x++) {
          const gu = x / w + paneShiftU;
          const lu = (x - bay.x0) / pw;

          // Authentic clear Bihar afternoon sky reflection gradient (deep cobalt -> bright cerulean)
          const t1 = smoothstep(0.0, 0.52, gv);
          const t2 = smoothstep(0.42, 0.98, gv);
          let sr = lerp(18, 44, t1);
          let sg = lerp(46, 98, t1);
          let sb = lerp(88, 158, t1);
          sr = lerp(sr, 92, t2);
          sg = lerp(sg, 148, t2);
          sb = lerp(sb, 206, t2);

          // Crisp sunlit cumulus clouds concentrated in lower half (just like gecblock.png!)
          const cloudEnvelope = smoothstep(0.32, 0.72, gv) * (1 - smoothstep(0.88, 1.0, gv) * 0.35);
          const upperWisp = smoothstep(0.08, 0.35, gv) * (1 - smoothstep(0.35, 0.58, gv)) * 0.28;
          const nBase = periodicFbm(gu * 1.15 + 0.3, gv * 1.45, 3, 2, 4, 941, 0.52);
          const nDetail = periodicFbm(gu * 2.6, gv * 3.1, 4, 3, 2, 977, 0.5);
          const cloudMask = clamp01((nBase * 0.78 + nDetail * 0.28 + 0.16) * 1.55);
          const cloud = clamp01(cloudMask * (cloudEnvelope * 0.92 + upperWisp));

          // Soft sunlit cloud tops (warm cream-white) over cool pale-blue cloud bellies
          const cloudTop = clamp01(0.65 - nDetail * 0.45);
          const cr = lerp(186, 244, cloudTop);
          const cg = lerp(212, 248, cloudTop);
          const cb = lerp(238, 255, cloudTop);

          sr = lerp(sr, cr, cloud * 0.78);
          sg = lerp(sg, cg, cloud * 0.78);
          sb = lerp(sb, cb, cloud * 0.78);

          // Subtle diagonal warm-sky Fresnel sheen from SW sun
          const sheen = Math.exp(-Math.pow((gu - (0.18 + gv * 0.48)) / 0.24, 2)) * (1 - gv * 0.45) * 0.12;
          sr += sheen * 255 * 0.92;
          sg += sheen * 255 * 0.88;
          sb += sheen * 255 * 0.76;

          // Subtle interior architectural darkening on upper-right corner (real depth behind tinted glass)
          const interior = (1 - cloud) * (1 - gv * 0.5) * 0.14;
          const mul = bay.depthMul * row.brightBoost * paneTint * (1 - interior);
          sr *= mul;
          sg *= mul;
          sb *= mul;

          // Soft recessed contact AO shadow under top soffit, transom, and beside ivory piers
          const aoTop = rIdx === 0 ? 1 - smoothstep(26, 0, y - row.y0) * 0.42 : 1 - smoothstep(9, 0, y - row.y0) * 0.30;
          const aoLeft = 1 - smoothstep(12, 0, x - bay.x0) * 0.28;
          const aoRight = 1 - smoothstep(12, 0, bay.x1 - x) * 0.20;
          const ao = aoTop * aoLeft * aoRight;

          const idx = (y * w + x) * 4;
          data[idx] = clampByte(sr * ao);
          data[idx + 1] = clampByte(sg * ao);
          data[idx + 2] = clampByte(sb * ao);
          data[idx + 3] = 255;

          const pIdx = y * w + x;
          // Mirror-glossy low-roughness tempered curtain glass: 0.035 - 0.07
          rough[pIdx] = 0.038 + cloud * 0.016 + hash2(x, y, 991) * 0.014;
          // Extremely subtle pillowed tempered-glass bowing for realistic reflections
          const bow = Math.sin(lu * Math.PI) * Math.sin(lv * Math.PI);
          height[pIdx] = 0.16 + bow * 0.06;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Dark anodized aluminum horizontal transoms (with crisp sunlit top bevel highlight)
  ctx.fillStyle = '#1b2b3b';
  ctx.fillRect(0, transomY - transomHalf, w, transomHalf * 2);
  ctx.fillStyle = 'rgba(205, 224, 242, 0.55)';
  ctx.fillRect(0, transomY - transomHalf, w, 1.5);
  ctx.fillStyle = 'rgba(10, 16, 24, 0.55)';
  ctx.fillRect(0, transomY + transomHalf - 1.5, w, 1.5);

  // Dark anodized aluminum outer perimeter glazing frame
  ctx.fillStyle = '#1d2d3d';
  ctx.fillRect(0, 0, w, border);
  ctx.fillRect(0, h - border, w, border);
  ctx.fillRect(0, 0, border, h);
  ctx.fillRect(w - border, 0, border, h);
  // Subtle bright aluminum edge highlight along bottom sill & inner frame
  ctx.fillStyle = 'rgba(218, 232, 244, 0.48)';
  ctx.fillRect(border, h - border, w - border * 2, 1.5);

  // Two crisp warm-ivory vertical structural piers dividing the 3 tall bays (exact gecblock.png!)
  for (const px of [pier1X, pier2X]) {
    const x0 = Math.round(px - pierHalf);
    const pw = pierHalf * 2;
    ctx.fillStyle = '#dfd7c5';
    ctx.fillRect(x0, 0, pw, h);
    // Subtle plaster shading & sunlit left edge highlight (balanced for ACES golden hour)
    ctx.fillStyle = '#ede7d8';
    ctx.fillRect(x0, 0, 2, h);
    ctx.fillStyle = 'rgba(120, 108, 86, 0.30)';
    ctx.fillRect(x0 + pw - 2, 0, 2, h);
    // Subtle dark aluminum glazing bead flanking each pier
    ctx.fillStyle = '#1e2f40';
    ctx.fillRect(x0 - 2, 0, 2, h);
    ctx.fillRect(x0 + pw, 0, 2, h);
  }

  // Assign roughness & height values for structural piers, transoms, and perimeter frame
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pIdx = y * w + x;
      const inPier = Math.abs(x - pier1X) <= pierHalf || Math.abs(x - pier2X) <= pierHalf;
      const inBorder = x < border || x >= w - border || y < border || y >= h - border;
      const inTransom = Math.abs(y - transomY) <= transomHalf;
      const inBead =
        !inPier &&
        (Math.abs(Math.abs(x - pier1X) - pierHalf) <= 2 ||
          Math.abs(Math.abs(x - pier2X) - pierHalf) <= 2);

      if (inPier) {
        // Dead-matte stucco piers
        rough[pIdx] = 0.90 + hash2(x, y, 997) * 0.03;
        height[pIdx] = 0.90;
      } else if (inBorder || inTransom || inBead) {
        // Crisp satin-anodized dark aluminum mullions
        rough[pIdx] = 0.27 + hash2(x, y, 997) * 0.03;
        height[pIdx] = 0.56;
      }
    }
  }

  return {
    map: finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, w, h), {
      srgb: false,
      wrap: THREE.ClampToEdgeWrapping,
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, w, h, 1.45, false), {
      srgb: false,
      wrap: THREE.ClampToEdgeWrapping,
      anisotropy: 8,
    }),
  };
}

/**
 * Semi-polished blue-grey / grey-green Kota stone corridor flooring.
 * Subtle sheen (roughness 0.34 - 0.44), natural limestone slab-to-slab tonal variation,
 * faint fossiliferous mineral flecks, and recessed matte grout joints.
 */
export function buildKotaStoneFloorMaps(): SurfacePbrMaps {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rough = new Float32Array(size * size);
  const height = new Float32Array(size * size);

  const slabSize = 64; // 4x4 slabs per tile
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const sy = Math.floor(y / slabSize);
    const ly = y % slabSize;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const sx = Math.floor(x / slabSize);
      const lx = x % slabSize;

      // Subtle per-slab tonal & green-blue hue drift characteristic of Kota stone
      const slabHash = hash2(sx, sy, 1013);
      const slabTint = (slabHash - 0.5) * 14.0;
      const greenBias = (hash2(sx, sy, 1031) - 0.5) * 5.0;

      // Fine limestone clouding & subtle honed micro-grain
      const cloud = periodicFbm(u, v, 4, 4, 3, 1049, 0.48);
      const vein = periodicFbm(u * 2, v * 2, 6, 6, 2, 1069, 0.5);
      const fleck = hash2(x, y, 1091) - 0.5;
      const mineral = hash2(x, y, 1103) > 0.96 ? 1 : 0;

      // Recessed matte grout joint between honed Kota stone slabs
      const distEdge = Math.min(lx, slabSize - 1 - lx, ly, slabSize - 1 - ly);
      const joint = distEdge < 1 ? 1 : distEdge < 2 ? 0.35 : 0;

      const delta = slabTint + cloud * 7.5 + vein * 4.0 + fleck * 2.4 + mineral * 7.0 - joint * 26.0;

      const idx = (y * size + x) * 4;
      // Calibrated blue-grey / grey-green Kota limestone (#6e7a78 range)
      data[idx] = clampByte(110 + delta - greenBias * 0.4);
      data[idx + 1] = clampByte(122 + delta + greenBias * 0.8);
      data[idx + 2] = clampByte(120 + delta + greenBias * 0.3 + (slabHash - 0.5) * 4.0);
      data[idx + 3] = 255;

      const pIdx = y * size + x;
      // Semi-polished honed body (0.28 - 0.39) for crisp specular contrast vs dead-matte grout (0.92)
      const slabRough = Math.min(
        0.39,
        Math.max(0.28, 0.335 + (slabHash - 0.5) * 0.048 - cloud * 0.025 + vein * 0.018),
      );
      rough[pIdx] = lerp(slabRough, 0.92, joint);
      height[pIdx] = clamp01(0.58 + cloud * 0.045 + vein * 0.06 + fleck * 0.045 - joint * 0.45);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(c, { srgb: true, repeat: [2, 2], anisotropy: 8 }),
    roughnessMap: finalizeTexture(grayscaleCanvas(rough, size, size), {
      srgb: false,
      repeat: [2, 2],
      anisotropy: 8,
    }),
    normalMap: finalizeTexture(heightFieldToNormalCanvas(height, size, size, 0.95), {
      srgb: false,
      repeat: [2, 2],
      anisotropy: 8,
    }),
  };
}

/**
 * Safely disposes every unique THREE.Texture found on a texture set object.
 */
export function disposeTextureMapSet(set: object): void {
  const seen = new Set<THREE.Texture>();
  for (const value of Object.values(set as Record<string, unknown>)) {
    if (value instanceof THREE.Texture && !seen.has(value)) {
      seen.add(value);
      value.dispose();
    }
  }
}
