import * as THREE from 'three';
import { clamp, createRng, islandSignedDistance } from './terrainMath.ts';

// Procedural textures for the handcrafted Bihar diorama.
// Kept compact (256px) and strictly seamlessly tiled so startup is instant and memory stays tiny.

export interface TerrainTextureSet {
  groundGrain: THREE.CanvasTexture;
  roadAlbedo: THREE.CanvasTexture;
  paddyStripes: THREE.CanvasTexture;
  sandstone: THREE.CanvasTexture;
  shoreSdf: THREE.DataTexture;
  shoreBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for terrain texture');
  }
  return [canvas, ctx];
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor = true,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Fast deterministic integer hash returning [0, 1) with exact periodic wrap.
function periodicHash(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep01(t: number): number {
  return t * t * (3 - 2 * t);
}

function periodicValueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep01(x - ix);
  const fy = smoothstep01(y - iy);

  const a = periodicHash(ix, iy, period, seed);
  const b = periodicHash(ix + 1, iy, period, seed);
  const c = periodicHash(ix, iy + 1, period, seed);
  const d = periodicHash(ix + 1, iy + 1, period, seed);

  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function periodicFbm(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicValueNoise(u, v, p, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// Invokes draw(ox, oy) for every toroidal copy overlapping [0, size] x [0, size].
function stampWrapped(
  size: number,
  x: number,
  y: number,
  radius: number,
  draw: (ox: number, oy: number) => void,
): void {
  const dxs = x < radius ? [0, size] : x > size - radius ? [-size, 0] : [0];
  const dys = y < radius ? [0, size] : y > size - radius ? [-size, 0] : [0];
  for (let i = 0; i < dxs.length; i++) {
    const ox = dxs[i]!;
    for (let j = 0; j < dys.length; j++) {
      draw(ox, dys[j]!);
    }
  }
}

// Seamless high-value alluvial soil grain multiplied onto terrain vertex colors.
// Combines Bihar alluvial loam, dry buff dirt, moist dark earth pockets, patchy meadow turf,
// and fine matte mineral sand/gravel cues while preserving bright neutral mean luminance.
function buildGroundGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(104729);

  // Pixel-level seamlessly tiled multi-octave alluvial base with matte roughness attenuation.
  const img = ctx.createImageData(size, size);
  const pixels = img.data;
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const macroSoil = periodicFbm(u, v, 4, 4, 17);
      const moisture = periodicFbm(u, v, 6, 3, 211);
      const turfPatch = periodicFbm(u, v, 5, 3, 509);
      const grit = periodicValueNoise(u, v, 64, 977);
      const micro = periodicHash(px, py, size, 1301);

      // Start from neutral-warm Bihar alluvial silt/clay (high value for vertexColor multiply)
      let r = 236;
      let g = 230;
      let b = 216;

      // Dry buff alluvial dust pockets
      const dryMask = clamp((macroSoil - 0.52) * 2.2, 0, 1);
      r = lerp(r, 246, dryMask * 0.45);
      g = lerp(g, 236, dryMask * 0.42);
      b = lerp(b, 212, dryMask * 0.46);

      // Moist dark earth micro-depressions (lower luminance, cooler earthy undertone)
      const moistMask = clamp((0.46 - moisture) * 2.4, 0, 1);
      r = lerp(r, 192, moistMask * 0.52);
      g = lerp(g, 184, moistMask * 0.5);
      b = lerp(b, 168, moistMask * 0.46);

      // Patchy meadow turf tint (subtle sage-olive variation)
      const turfMask = clamp((turfPatch - 0.54) * 2.1, 0, 1) * (1 - dryMask * 0.55);
      r = lerp(r, 212, turfMask * 0.34);
      g = lerp(g, 224, turfMask * 0.34);
      b = lerp(b, 194, turfMask * 0.34);

      // Matte roughness-like micro-cavity variation (softened, never specular white)
      const matteShift = (grit - 0.5) * 18 + (micro - 0.5) * 12;
      r += matteShift;
      g += matteShift * 0.96;
      b += matteShift * 0.88;

      const idx = (py * size + px) * 4;
      pixels[idx] = clampByte(r);
      pixels[idx + 1] = clampByte(g);
      pixels[idx + 2] = clampByte(b);
      pixels[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Soft wrapped soil/turf mottling washes (dry buff, moist humus, subtle meadow patches)
  for (let i = 0; i < 360; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 6 + rng() * 18;
    const ry = 4 + rng() * 14;
    const ang = rng() * Math.PI;
    const shade = rng();
    ctx.fillStyle =
      shade < 0.32
        ? 'rgba(182, 168, 138, 0.14)' // dry buff silt
        : shade < 0.6
          ? 'rgba(146, 136, 118, 0.13)' // moist dark earth
          : shade < 0.84
            ? 'rgba(176, 192, 152, 0.13)' // patchy meadow turf
            : 'rgba(246, 239, 222, 0.12)'; // sun-bleached loam
    const pad = Math.max(rx, ry) + 1;
    stampWrapped(size, x, y, pad, (ox, oy) => {
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, rx, ry, ang, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Fine mineral sand, laterite grit & tiny alluvial pebbles (with soft matte contact shadow)
  for (let i = 0; i < 1400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const p = rng();
    const s = 0.6 + rng() * 1.45;
    if (p < 0.22) {
      // Tiny dark gravel grain with subtle occlusion shadow
      ctx.fillStyle = 'rgba(116, 102, 84, 0.24)';
      stampWrapped(size, x, y, s + 1.5, (ox, oy) => {
        ctx.beginPath();
        ctx.arc(x + ox + 0.35, y + oy + 0.4, s * 0.9, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(164, 148, 126, 0.26)';
    } else if (p < 0.56) {
      // Warm alluvial silt / ochre speck
      ctx.fillStyle = 'rgba(196, 174, 138, 0.22)';
    } else if (p < 0.82) {
      // Muted quartz sand grain (kept matte, not glossy white)
      ctx.fillStyle = 'rgba(242, 235, 218, 0.22)';
    } else {
      // Moist dark humus fleck
      ctx.fillStyle = 'rgba(130, 120, 102, 0.2)';
    }
    stampWrapped(size, x, y, s + 1, (ox, oy) => {
      ctx.fillRect(x + ox, y + oy, s, s);
    });
  }

  // Fine tactile dry grass strokes & organic root fibers
  for (let i = 0; i < 1500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 1.4 + rng() * 3.8;
    const ang = rng() * Math.PI * 2;
    const tone = rng();
    ctx.strokeStyle =
      tone < 0.4
        ? 'rgba(138, 134, 106, 0.16)'
        : tone < 0.75
          ? 'rgba(166, 174, 134, 0.15)'
          : 'rgba(238, 229, 206, 0.14)';
    ctx.lineWidth = 0.75;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    stampWrapped(size, x, y, len + 1, (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + ox + dx, y + oy + dy);
      ctx.stroke();
    });
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 14, 10, true);
}

// Seamless dusty warm ochre packed-earth road texture with moist ruts, dry buff silt,
// fine mineral sand, and matte gravel/terracotta aggregate.
function buildRoadTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(48271);

  const img = ctx.createImageData(size, size);
  const pixels = img.data;
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const macro = periodicFbm(u, v, 4, 4, 71);
      const damp = periodicFbm(u, v, 6, 3, 313);
      // Subtle periodic wheel/drag compaction bands along the tile axis
      const rutWave = Math.sin(v * Math.PI * 4) * 0.5 + 0.5;
      const streak = periodicValueNoise(u, v * 0.5, 16, 419);
      const micro = periodicHash(px, py, size, 887);

      // Base warm packed alluvial ochre
      let r = 207;
      let g = 158;
      let b = 106;

      // Sunlit dry buff dust drifts
      const dustMask = clamp((macro - 0.5) * 2.1, 0, 1);
      r = lerp(r, 232, dustMask * 0.42);
      g = lerp(g, 192, dustMask * 0.42);
      b = lerp(b, 138, dustMask * 0.42);

      // Compacted moist dark earth bands
      const darkMask = clamp((0.46 - damp) * 2.2, 0, 1);
      r = lerp(r, 158, darkMask * 0.46);
      g = lerp(g, 112, darkMask * 0.46);
      b = lerp(b, 72, darkMask * 0.46);

      // Subtle rut shading & dusty streak contrast (matte roughness feel)
      const bandShift = (rutWave - 0.5) * 10 + (streak - 0.5) * 12 + (micro - 0.5) * 10;
      r += bandShift;
      g += bandShift * 0.85;
      b += bandShift * 0.68;

      const idx = (py * size + px) * 4;
      pixels[idx] = clampByte(r);
      pixels[idx + 1] = clampByte(g);
      pixels[idx + 2] = clampByte(b);
      pixels[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Soft wrapped dusty drifts and darker clay-packed patches
  for (let i = 0; i < 340; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 6 + rng() * 20;
    const ry = 3.5 + rng() * 11;
    const ang = (rng() - 0.5) * 0.65;
    const tone = rng();
    ctx.fillStyle =
      tone < 0.42
        ? 'rgba(232, 196, 144, 0.2)' // dry buff silt
        : tone < 0.78
          ? 'rgba(166, 116, 72, 0.17)' // compacted earth
          : 'rgba(132, 88, 54, 0.15)'; // moist dark rut earth
    stampWrapped(size, x, y, Math.max(rx, ry) + 1, (ox, oy) => {
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, rx, ry, ang, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Tiny matte terracotta grit, mineral sand, and river gravel pebbles
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const p = rng();
    if (p < 0.08) {
      // Small rounded gravel pebble with soft contact shadow
      const rad = 1.0 + rng() * 1.4;
      ctx.fillStyle = 'rgba(104, 68, 42, 0.3)';
      stampWrapped(size, x, y, rad + 1.5, (ox, oy) => {
        ctx.beginPath();
        ctx.arc(x + ox + 0.4, y + oy + 0.45, rad, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle =
        rng() > 0.5 ? 'rgba(182, 142, 106, 0.42)' : 'rgba(146, 104, 72, 0.4)';
      stampWrapped(size, x, y, rad + 1, (ox, oy) => {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, rad * 0.88, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      const s = 0.7 + rng() * 1.6;
      ctx.fillStyle =
        p < 0.38
          ? 'rgba(142, 92, 56, 0.28)' // dark crushed terracotta/iron grit
          : p < 0.74
            ? 'rgba(238, 208, 160, 0.24)' // fine buff quartz sand
            : 'rgba(176, 126, 80, 0.24)'; // warm laterite silt
      stampWrapped(size, x, y, s + 1, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, s, s);
      });
    }
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 6, 4, true);
}

// Seamless parallel rice-row striations with moist soil troughs and matte straw grain.
function buildPaddyTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(7717);

  const img = ctx.createImageData(size, size);
  const pixels = img.data;
  const rows = 24;
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      // Gentle periodic hand-planted furrow wave
      const warp = (periodicValueNoise(u, v, 8, 61) - 0.5) * 0.16;
      const furrowPhase = (v * rows + warp) * Math.PI * 2;
      const ridge = Math.sin(furrowPhase) * 0.5 + 0.5;
      const soilPatch = periodicFbm(u, v, 6, 3, 271);
      const micro = periodicHash(px, py, size, 911);

      // Blend moist dark alluvial soil furrow with golden harvest straw ridge
      let r = lerp(146, 232, ridge);
      let g = lerp(128, 204, ridge);
      let b = lerp(60, 102, ridge);

      // Subtle dry buff vs damp earth variation across field
      const damp = clamp((0.5 - soilPatch) * 2.0, 0, 1);
      r = lerp(r, r * 0.88, damp * 0.45);
      g = lerp(g, g * 0.88, damp * 0.45);
      b = lerp(b, b * 0.84, damp * 0.45);

      const grain = (micro - 0.5) * 14;
      const idx = (py * size + px) * 4;
      pixels[idx] = clampByte(r + grain);
      pixels[idx + 1] = clampByte(g + grain * 0.9);
      pixels[idx + 2] = clampByte(b + grain * 0.6);
      pixels[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle moist soil clod shadows inside furrow troughs
  const step = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.72) * step;
    ctx.fillStyle = 'rgba(104, 92, 42, 0.16)';
    ctx.fillRect(0, y, size, 1.5);
  }

  // Wrapped organic sun-dappled crop clumps & straw fibers
  for (let i = 0; i < 720; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 1.4 + rng() * 3.6;
    ctx.fillStyle =
      rng() > 0.46 ? 'rgba(242, 220, 126, 0.2)' : 'rgba(124, 118, 46, 0.18)';
    stampWrapped(size, x, y, rad + 1, (ox, oy) => {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 1, 1, true);
}

// Seamless warm sandstone / terracotta ashlar block grain for the central chowk shrine and curbs.
function buildSandstoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(99371);

  // Recessed matte mortar bed
  ctx.fillStyle = '#9c6244';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Exact half-bond offset (colW * 0.5) guarantees pixel-perfect horizontal seam wrapping
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const wrappedCol = ((c % cols) + cols) % cols;
      const x = c * colW + offset;
      const tone = 0.86 + periodicHash(wrappedCol, r, 16, 401) * 0.24;
      const warmth = periodicHash(wrappedCol, r, 16, 709) - 0.5;
      const rr = clampByte(198 * tone + warmth * 14);
      const gg = clampByte(124 * tone + warmth * 6);
      const bb = clampByte(82 * tone - warmth * 6);
      ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
      ctx.fillRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);

      // Subtle dry buff top highlight & damp dark bottom lip for matte chiseled relief
      ctx.fillStyle = 'rgba(238, 198, 152, 0.14)';
      ctx.fillRect(x + 2, y + 2, colW - 4, 2.2);
      ctx.fillStyle = 'rgba(84, 48, 32, 0.18)';
      ctx.fillRect(x + 2, y + rowH - 3.8, colW - 4, 2.2);
    }
  }

  // Wrapped mineral sandstone speckles, dust aging & dark weathered pits
  for (let i = 0; i < 950; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 0.9 + rng() * 1.8;
    const p = rng();
    ctx.fillStyle =
      p < 0.42
        ? 'rgba(236, 198, 156, 0.15)'
        : p < 0.78
          ? 'rgba(90, 50, 34, 0.16)'
          : 'rgba(138, 86, 56, 0.18)';
    stampWrapped(size, x, y, s + 1, (ox, oy) => {
      ctx.fillRect(x + ox, y + oy, s, s);
    });
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 1, true);
}

// Baked 2D signed distance texture for the island shoreline so the river water shader
// gets pixel-accurate shallow turquoise shoals and animated lapping foam in 1 draw call.
function buildShoreSdfTexture(): {
  texture: THREE.DataTexture;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
} {
  const res = 256;
  const bounds = { minX: -58, maxX: 58, minZ: -48, maxZ: 42 };
  const data = new Uint8Array(res * res * 4);

  const rangeMin = -6.0;
  const rangeMax = 14.0;

  for (let iz = 0; iz < res; iz++) {
    const v = iz / (res - 1);
    const z = bounds.minZ + v * (bounds.maxZ - bounds.minZ);
    for (let ix = 0; ix < res; ix++) {
      const u = ix / (res - 1);
      const x = bounds.minX + u * (bounds.maxX - bounds.minX);
      const sd = islandSignedDistance(x, z);
      const norm = clamp((sd - rangeMin) / (rangeMax - rangeMin), 0, 1);
      const byte = Math.round(norm * 255);
      // Slight ghat quiet mask in green channel so foam sits subtly along straight steps
      const ghatEdge =
        x >= 5.8 && x <= 32.2 && z >= 22.5 && z <= 27.5 ? 255 : 0;

      const idx = (iz * res + ix) * 4;
      data[idx] = byte;
      data[idx + 1] = ghatEdge;
      data[idx + 2] = 0;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  return { texture: tex, bounds };
}

export function createTerrainTextures(): TerrainTextureSet {
  const { texture: shoreSdf, bounds: shoreBounds } = buildShoreSdfTexture();
  return {
    groundGrain: buildGroundGrainTexture(),
    roadAlbedo: buildRoadTexture(),
    paddyStripes: buildPaddyTexture(),
    sandstone: buildSandstoneTexture(),
    shoreSdf,
    shoreBounds,
  };
}
