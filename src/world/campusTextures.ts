import { createIndianFlagTexture } from './flagCloth';
import * as THREE from 'three';
import {
  buildBlueCurtainGlassMaps,
  buildBurgundyConcreteMaps,
  buildBurntRedConcreteMaps,
  buildDarkWindowMaps,
  buildForecourtMaps,
  buildGranitePlinthMaps,
  buildGrassMaps,
  buildIvoryStuccoMaps,
  buildSunBleachedRoofMaps,
  clamp01,
  clampByte,
  createCanvas,
  disposeTextureMapSet,
  finalizeTexture,
  hash2,
  heightFieldToNormalCanvas,
  periodicFbm,
  periodicValueNoise,
  smoothstep,
} from './campusSurfaces';

export interface CampusTextureSet {
  // Core interface (preserved for full compatibility with campus.ts)
  ivoryConcrete: THREE.CanvasTexture;
  ivoryRoughness: THREE.CanvasTexture;
  terracotta: THREE.CanvasTexture;
  terracottaRoughness: THREE.CanvasTexture;
  concreteGrey: THREE.CanvasTexture;
  forecourt: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  darkWindow: THREE.CanvasTexture;
  darkWindowEmissive: THREE.CanvasTexture;
  blueCurtainGlass: THREE.CanvasTexture;
  solarPanel: THREE.CanvasTexture;
  mainFasciaSign: THREE.CanvasTexture;
  canopySign: THREE.CanvasTexture;
  tiranga: THREE.CanvasTexture;
  fossStandee: THREE.CanvasTexture;
  fossDeskBanner: THREE.CanvasTexture;

  // Extended realistic PBR data maps (NoColorSpace for roughness/normal, SRGBColorSpace for albedo)
  ivoryNormal: THREE.CanvasTexture;
  terracottaNormal: THREE.CanvasTexture;
  concreteGreyRoughness: THREE.CanvasTexture;
  concreteGreyNormal: THREE.CanvasTexture;
  burgundyConcrete: THREE.CanvasTexture;
  burgundyRoughness: THREE.CanvasTexture;
  burgundyNormal: THREE.CanvasTexture;
  roofConcrete: THREE.CanvasTexture;
  roofRoughness: THREE.CanvasTexture;
  roofNormal: THREE.CanvasTexture;
  forecourtRoughness: THREE.CanvasTexture;
  forecourtNormal: THREE.CanvasTexture;
  grassRoughness: THREE.CanvasTexture;
  darkWindowRoughness: THREE.CanvasTexture;
  darkWindowNormal: THREE.CanvasTexture;
  blueCurtainRoughness: THREE.CanvasTexture;
  blueCurtainNormal: THREE.CanvasTexture;
  solarPanelRoughness: THREE.CanvasTexture;
}

/**
 * Soft highlight headroom roll-off to keep sunlit surfaces crisp and warm
 * under ACES golden-hour tone mapping without clipping to flat white.
 */
function softHeadroomByte(value: number, knee = 216, ceiling = 238): number {
  if (value <= knee) return clampByte(value);
  const span = Math.max(1, 255 - knee);
  const t = clamp01((value - knee) / span);
  // Smooth ease-out compression from knee -> ceiling
  const compressed = knee + (ceiling - knee) * (1 - (1 - t) * (1 - t));
  return clampByte(compressed);
}

function createSolarPanelMaps(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 384;
  const [c, ctx] = createCanvas(w, h);
  const [rc, rctx] = createCanvas(w, h);

  // Brushed anodized aluminum outer frame (calibrated for ACES headroom)
  ctx.fillStyle = '#b9c1c9';
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = 'rgb(104,104,104)'; // ~0.41 satin anodized aluminum frame
  rctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-metal micro-grain along aluminum border
  for (let y = 0; y < h; y += 2) {
    const brush = (hash2(y, 17, 601) - 0.5) * 10;
    const tone = clampByte(186 + brush);
    ctx.fillStyle = `rgb(${tone},${clampByte(tone + 4)},${clampByte(tone + 10)})`;
    ctx.fillRect(0, y, w, 1);
    const rv = clampByte(104 + brush * 0.6);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, w, 1);
  }

  const cols = 6;
  const rows = 4;
  const pad = 10;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const cw = innerW / cols;
  const ch = innerH / rows;

  // Inner anodized frame bevel shadow
  ctx.strokeStyle = 'rgba(28, 38, 52, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad - 1, pad - 1, innerW + 2, innerH + 2);

  // Muted matte backsheet spacing between monocrystalline cells
  ctx.fillStyle = '#bcc3ca';
  ctx.fillRect(pad, pad, innerW, innerH);
  rctx.fillStyle = 'rgb(184,184,184)'; // ~0.72 matte backsheet
  rctx.fillRect(pad, pad, innerW, innerH);

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const n = hash2(col, r, 613);
      const x = pad + col * cw + 2.6;
      const y = pad + r * ch + 2.6;
      const cellW = cw - 5.2;
      const cellH = ch - 5.2;
      const chamfer = 4.5;

      const traceWafer = (target: CanvasRenderingContext2D): void => {
        target.beginPath();
        target.moveTo(x + chamfer, y);
        target.lineTo(x + cellW - chamfer, y);
        target.lineTo(x + cellW, y + chamfer);
        target.lineTo(x + cellW, y + cellH - chamfer);
        target.lineTo(x + cellW - chamfer, y + cellH);
        target.lineTo(x + chamfer, y + cellH);
        target.lineTo(x, y + cellH - chamfer);
        target.lineTo(x, y + chamfer);
        target.closePath();
      };

      const cg = ctx.createLinearGradient(x, y, x + cellW * 0.2, y + cellH);
      cg.addColorStop(0, `rgb(${Math.round(14 + n * 8)},${Math.round(34 + n * 11)},${Math.round(74 + n * 18)})`);
      cg.addColorStop(0.55, `rgb(${Math.round(20 + n * 9)},${Math.round(46 + n * 13)},${Math.round(92 + n * 20)})`);
      cg.addColorStop(1, `rgb(${Math.round(26 + n * 11)},${Math.round(54 + n * 14)},${Math.round(104 + n * 20)})`);
      traceWafer(ctx);
      ctx.fillStyle = cg;
      ctx.fill();

      // Glossy tempered anti-reflective solar glass cell surface (0.075 - 0.115)
      const rv = clampByte(clamp01(0.078 + n * 0.032) * 255);
      traceWafer(rctx);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fill();

      // Fine silver busbars (crisp metallic specular break)
      ctx.fillStyle = 'rgba(196,212,230,0.48)';
      rctx.fillStyle = 'rgb(74,74,74)'; // ~0.29 metallic busbar
      for (const frac of [0.22, 0.5, 0.78]) {
        const bx = x + cellW * frac;
        ctx.fillRect(bx - 0.7, y, 1.4, cellH);
        rctx.fillRect(bx - 0.7, y, 1.4, cellH);
      }

      // Ultra-fine collector finger grid
      ctx.fillStyle = 'rgba(182,204,228,0.12)';
      for (let fy = 5; fy < cellH - 3; fy += 6) {
        ctx.fillRect(x + 1, y + fy, cellW - 2, 1);
      }

      // Subtle dark anti-reflective edge hairline per wafer
      traceWafer(ctx);
      ctx.strokeStyle = 'rgba(8, 16, 30, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Crisp golden-hour sky reflection ribbon across tempered glass (ACES-safe ceiling)
  const sheen = ctx.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0.0, 'rgba(166,204,240,0.18)');
  sheen.addColorStop(0.32, 'rgba(166,204,240,0.04)');
  sheen.addColorStop(0.58, 'rgba(232,206,168,0.12)');
  sheen.addColorStop(0.76, 'rgba(220,208,192,0.03)');
  sheen.addColorStop(1.0, 'rgba(160,196,232,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(pad, pad, innerW, innerH);

  return {
    map: finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 }),
    roughnessMap: finalizeTexture(rc, { srgb: false, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 }),
  };
}

/**
 * Fallback upper fascia texture matched to rendered muted burnt red concrete (#894639).
 * Fake concentric-circle emblem intentionally removed; campusSignage.ts provides raised 3D letters and crest.
 */
function createMainFasciaSignTexture(): THREE.CanvasTexture {
  const w = 1536;
  const h = 192;
  const [c, ctx] = createCanvas(w, h);

  // Seamless muted burnt red painted concrete backing matching terracotta (#f3eae6 * 0x904d40)
  ctx.fillStyle = '#894639';
  ctx.fillRect(0, 0, w, h);

  // Faint concrete micro-grain so flat fascia matches surrounding painted concrete
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y += 2) {
    const v = y / h;
    for (let x = 0; x < w; x += 2) {
      const n = periodicFbm(x / w, v, 8, 2, 2, 1021, 0.5) * 3.2;
      const g = (hash2(x, y, 1039) - 0.5) * 2.2 + n;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const idx = ((y + dy) * w + (x + dx)) * 4;
          d[idx] = Math.min(255, Math.max(0, Math.round(137 + g)));
          d[idx + 1] = Math.min(255, Math.max(0, Math.round(70 + g * 0.72)));
          d[idx + 2] = Math.min(255, Math.max(0, Math.round(57 + g * 0.65)));
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Clean restrained off-white typography (ACES golden-hour headroom, no fake emblem rings)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 60px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 12, 8, 0.44)';
  ctx.fillText('GOVERNMENT ENGINEERING COLLEGE', w * 0.5 + 1.5, h * 0.39 + 2);
  ctx.fillStyle = '#e8e1d2';
  ctx.fillText('GOVERNMENT ENGINEERING COLLEGE', w * 0.5, h * 0.39);

  ctx.font = '700 42px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(28, 12, 8, 0.44)';
  ctx.fillText('SHEIKHPURA', w * 0.5 + 1.5, h * 0.74 + 1.5);
  ctx.fillStyle = '#e8e1d2';
  ctx.fillText('SHEIKHPURA', w * 0.5, h * 0.74);

  return finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}

/**
 * Fallback projecting canopy sign matched to deep burgundy concrete (#7b1520).
 * campusSignage.ts replaces this plane with raised 3D architectural letters.
 */
function createCanopySignTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 192;
  const [c, ctx] = createCanvas(w, h);

  ctx.fillStyle = '#7b1520';
  ctx.fillRect(0, 0, w, h);

  // Seamless micro-grain concrete tooth matching burgundy canopy
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y += 2) {
    const v = y / h;
    for (let x = 0; x < w; x += 2) {
      const n = periodicFbm(x / w, v, 8, 2, 2, 1063, 0.5) * 3.0;
      const g = (hash2(x, y, 1087) - 0.5) * 2.4 + n;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const idx = ((y + dy) * w + (x + dx)) * 4;
          d[idx] = clampByte(123 + g);
          d[idx + 1] = clampByte(21 + g * 0.45);
          d[idx + 2] = clampByte(32 + g * 0.5);
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 64px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(24, 4, 8, 0.44)';
  ctx.fillText('ADMINISTRATIVE BLOCK', w * 0.5 + 1.5, h * 0.52 + 2);
  ctx.fillStyle = '#eae2d4';
  ctx.fillText('ADMINISTRATIVE BLOCK', w * 0.5, h * 0.52);

  return finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}

/** Tasteful compact FOSS Club standee (no fictitious event labels). */
function createFossStandeeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const [c, ctx] = createCanvas(w, h);

  ctx.fillStyle = '#153b42';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#7b1520';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillStyle = '#894639';
  ctx.fillRect(0, h - 24, w, 24);
  ctx.strokeStyle = '#e5dcc8';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 28, w - 24, h - 62);

  ctx.fillStyle = '#e5dcc8';
  ctx.beginPath();
  ctx.arc(w * 0.5, 132, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#153b42';
  ctx.beginPath();
  ctx.arc(w * 0.5, 132, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e89b3c';
  ctx.font = '800 46px "Courier New", monospace';
  ctx.fillText('>_', w * 0.5, 136);

  ctx.fillStyle = '#eae2d2';
  ctx.font = '900 54px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('FOSS', w * 0.5, 256);
  ctx.fillText('CLUB', w * 0.5, 314);
  ctx.fillStyle = '#e0b26a';
  ctx.font = '700 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('GEC SHEIKHPURA', w * 0.5, 384);
  ctx.fillStyle = '#cedad9';
  ctx.font = '600 19px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('OPEN SOURCE', w * 0.5, 424);

  return finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}

function createFossDeskBannerTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const [c, ctx] = createCanvas(w, h);
  ctx.fillStyle = '#163d44';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#e5dcc8';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eae2d2';
  ctx.font = '900 54px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('>_ FOSS CLUB', w * 0.5, h * 0.44);
  ctx.fillStyle = '#e2b064';
  ctx.font = '700 24px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('GEC SHEIKHPURA', w * 0.5, h * 0.74);
  return finalizeTexture(c, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}

function getCanvasContext2d(
  tex: THREE.CanvasTexture,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const img = tex.image;
  if (!img || typeof img.getContext !== 'function') return null;
  const ctx = img.getContext('2d');
  if (!ctx) return null;
  return { canvas: img, ctx, w: img.width, h: img.height };
}

/**
 * Adds subtle vertical damp mottling near the base plinth (canvas bottom, UV v=0 with flipY=true)
 * and faint horizontally-seamless rain streak weathering to concrete/plaster maps.
 */
function applyVerticalWeatheringPass(
  map: THREE.CanvasTexture,
  roughnessMap: THREE.CanvasTexture,
  opts: { seed: number; baseDamp: number; streakStrength: number; warmTint: number },
): void {
  const albedo = getCanvasContext2d(map);
  const rough = getCanvasContext2d(roughnessMap);
  if (!albedo || !rough || albedo.w !== rough.w || albedo.h !== rough.h) return;

  const { w, h } = albedo;
  const aImg = albedo.ctx.getImageData(0, 0, w, h);
  const rImg = rough.ctx.getImageData(0, 0, w, h);
  const ad = aImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    // Stronger damp rising band near lower 28% (plinth contact zone) + faint top soffit wash
    const baseBand = smoothstep(0.68, 1.0, v);
    const topBand = smoothstep(0.18, 0.0, v) * 0.35;

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;

      // Tile-seamless vertical streaks, organic mottling, and fine mineral micro-grain
      const streakWide = periodicValueNoise(u, v, 14, 2, opts.seed) * 2 - 1;
      const streakFine = periodicValueNoise(u, v, 36, 3, opts.seed + 31) * 2 - 1;
      const mottle = periodicFbm(u, v, 5, 4, 3, opts.seed + 67, 0.52);
      const microGrain = periodicValueNoise(u, v, 96, 96, opts.seed + 109) * 2 - 1;

      const dampRise = clamp01(baseBand * (0.55 + mottle * 0.55 + streakWide * 0.25));
      const rainStreak = clamp01((streakWide * 0.5 + streakFine * 0.35 + 0.12) * (0.35 + topBand + baseBand * 0.65));

      const darken = dampRise * opts.baseDamp * 18 + rainStreak * opts.streakStrength * 9 - microGrain * 2.2;
      const tint = dampRise * opts.warmTint;

      ad[idx] = softHeadroomByte((ad[idx] ?? 0) - darken * (1 - tint * 0.18));
      ad[idx + 1] = softHeadroomByte((ad[idx + 1] ?? 0) - darken * (1 - tint * 0.04));
      ad[idx + 2] = softHeadroomByte((ad[idx + 2] ?? 0) - darken * (1 + tint * 0.14));

      // Keep plaster/brick/concrete firmly dead-matte [0.88, 0.97] under golden-hour grazing light
      const baseR = (rd[idx] ?? 235) / 255;
      const rDelta = -rainStreak * 0.012 + mottle * 0.016 + microGrain * 0.012 - dampRise * 0.008;
      const nextR = clampByte(Math.min(0.97, Math.max(0.88, baseR + rDelta)) * 255);
      rd[idx] = nextR;
      rd[idx + 1] = nextR;
      rd[idx + 2] = nextR;
    }
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  map.needsUpdate = true;
  roughnessMap.needsUpdate = true;
}

/**
 * Sharpens Kota stone / corridor tile variation with subtle grey-green and blue-grey
 * mineral flecking and crisp low-contrast 2x2 slab grout joints.
 */
function enhanceKotaStonePass(
  map: THREE.CanvasTexture,
  roughnessMap: THREE.CanvasTexture,
  normalMap: THREE.CanvasTexture,
): void {
  const albedo = getCanvasContext2d(map);
  const rough = getCanvasContext2d(roughnessMap);
  const norm = getCanvasContext2d(normalMap);
  if (!albedo || !rough || !norm || albedo.w !== rough.w || albedo.h !== rough.h) return;

  const { w, h } = albedo;
  const aImg = albedo.ctx.getImageData(0, 0, w, h);
  const rImg = rough.ctx.getImageData(0, 0, w, h);
  const ad = aImg.data;
  const rd = rImg.data;
  const height = new Float32Array(w * h);

  const slabSize = 128;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const gy = y % slabSize;
    const tileY = Math.floor(y / slabSize);
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const gx = x % slabSize;
      const tileX = Math.floor(x / slabSize);
      const pIdx = y * w + x;
      const idx = pIdx * 4;

      // Subtle slab-to-slab tonal & mineral shift (grey-green vs blue-grey Kota character)
      const slabHash = hash2(tileX, tileY, 907);
      const slabTone = (slabHash - 0.5) * 6.5;
      const kotaCool = periodicFbm(u, v, 6, 6, 2, 919, 0.5);
      const greenShift = kotaCool > 0 ? kotaCool * 3.8 : 0;
      const blueShift = kotaCool < 0 ? -kotaCool * 4.2 : 0;

      // Fine mineral flecking
      const fleckH = hash2(x, y, 941);
      const fleckDark = fleckH > 0.94 ? (fleckH - 0.94) / 0.06 : 0;
      const fleckLight = fleckH < 0.05 ? (0.05 - fleckH) / 0.05 : 0;
      const mineralDelta = fleckLight * 9 - fleckDark * 11;

      // Crisp low-contrast grout joint at 128px slab boundaries
      const distEdge = Math.min(gx, slabSize - gx, gy, slabSize - gy);
      const groutMask = smoothstep(1.6, 0.0, distEdge);
      const bevelMask = smoothstep(3.2, 1.0, distEdge) * (1 - groutMask);

      const lumShift = slabTone + mineralDelta + bevelMask * 3.0 - groutMask * 12.5;
      ad[idx] = softHeadroomByte((ad[idx] ?? 208) + lumShift - greenShift * 0.65 - blueShift * 0.35, 206, 232);
      ad[idx + 1] = softHeadroomByte((ad[idx + 1] ?? 210) + lumShift + greenShift * 0.55 + blueShift * 0.15, 206, 232);
      ad[idx + 2] = softHeadroomByte((ad[idx + 2] ?? 213) + lumShift - greenShift * 0.2 + blueShift * 0.85, 206, 232);

      const baseR = (rd[idx] ?? 200) / 255;
      const nextR = clampByte(
        Math.min(0.97, Math.max(0.46, baseR + groutMask * 0.12 - fleckLight * 0.05 + fleckDark * 0.04)) * 255,
      );
      rd[idx] = nextR;
      rd[idx + 1] = nextR;
      rd[idx + 2] = nextR;

      height[pIdx] = clamp01(0.54 + kotaCool * 0.04 + fleckLight * 0.06 - fleckDark * 0.06 + bevelMask * 0.05 - groutMask * 0.42);
    }
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  const nextNormal = heightFieldToNormalCanvas(height, w, h, 1.05, true);
  norm.ctx.drawImage(nextNormal, 0, 0);

  map.needsUpdate = true;
  roughnessMap.needsUpdate = true;
  normalMap.needsUpdate = true;
}

/**
 * Enhances forecourt / interlocking terracotta courtyard pavers with subtle
 * running-bond tonal variation, fine grit speckling, and soft sandy joints.
 */
function enhanceInterlockingPaverPass(
  map: THREE.CanvasTexture,
  roughnessMap: THREE.CanvasTexture,
  normalMap: THREE.CanvasTexture,
): void {
  const albedo = getCanvasContext2d(map);
  const rough = getCanvasContext2d(roughnessMap);
  const norm = getCanvasContext2d(normalMap);
  if (!albedo || !rough || !norm || albedo.w !== rough.w || albedo.h !== rough.h) return;

  const { w, h } = albedo;
  const aImg = albedo.ctx.getImageData(0, 0, w, h);
  const rImg = rough.ctx.getImageData(0, 0, w, h);
  const ad = aImg.data;
  const rd = rImg.data;
  const height = new Float32Array(w * h);

  const cols = 8;
  const rows = 16;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const row = Math.floor(y / cellH);
    const localY = y - row * cellH;
    const rowShift = (row % 2) * (cellW * 0.5);

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const sx = (x + rowShift) % w;
      const col = Math.floor(sx / cellW);
      const localX = sx - col * cellW;
      const pIdx = y * w + x;
      const idx = pIdx * 4;

      // Subtle per-paver tonal variation (warm sand vs faint dusty terracotta)
      const pHash = hash2(col, row, 1103);
      const pWarm = hash2(col, row, 1129) - 0.5;
      const pTone = (pHash - 0.5) * 11.5;

      // Subtle fine aggregate grit across the pavers
      const grit = (hash2(x, y, 1151) - 0.5) * 6.5;
      const micro = periodicFbm(u, v, 48, 48, 2, 1171, 0.52) * 3.8;

      // Soft low-contrast interlocking sandy joint line
      const distX = Math.min(localX, cellW - localX);
      const distY = Math.min(localY, cellH - localY);
      const distEdge = Math.min(distX, distY);
      const jointMask = smoothstep(1.9, 0.0, distEdge) * (0.62 + 0.38 * clamp01(0.5 + micro * 0.08));
      const bevel = smoothstep(3.6, 1.5, distEdge) * (1 - jointMask);

      const dLum = pTone + grit + micro + bevel * 2.2 - jointMask * 14.5;
      ad[idx] = softHeadroomByte((ad[idx] ?? 222) + dLum + pWarm * 6.5, 208, 234);
      ad[idx + 1] = softHeadroomByte((ad[idx + 1] ?? 215) + dLum + pWarm * 1.6, 208, 234);
      ad[idx + 2] = softHeadroomByte((ad[idx + 2] ?? 203) + dLum - pWarm * 3.2, 208, 234);

      const baseR = (rd[idx] ?? 235) / 255;
      // Dead-matte sun-baked concrete pavers [0.89, 0.97]
      const nextR = clampByte(
        Math.min(0.97, Math.max(0.89, baseR + (pHash - 0.5) * 0.022 + jointMask * 0.05 + Math.abs(grit) * 0.0025)) * 255,
      );
      rd[idx] = nextR;
      rd[idx + 1] = nextR;
      rd[idx + 2] = nextR;

      height[pIdx] = clamp01(0.54 + (pHash - 0.5) * 0.05 + micro * 0.03 + grit * 0.008 + bevel * 0.06 - jointMask * 0.36);
    }
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  const nextNormal = heightFieldToNormalCanvas(height, w, h, 0.85, true);
  norm.ctx.drawImage(nextNormal, 0, 0);

  map.needsUpdate = true;
  roughnessMap.needsUpdate = true;
  normalMap.needsUpdate = true;
}

/**
 * Adds subtle seamless micro-grain tooth and dead-matte ACES highlight headroom
 * to the sun-bleached roof concrete deck.
 */
function enhanceMatteRoofPass(
  map: THREE.CanvasTexture,
  roughnessMap: THREE.CanvasTexture,
): void {
  const albedo = getCanvasContext2d(map);
  const rough = getCanvasContext2d(roughnessMap);
  if (!albedo || !rough || albedo.w !== rough.w || albedo.h !== rough.h) return;

  const { w, h } = albedo;
  const aImg = albedo.ctx.getImageData(0, 0, w, h);
  const rImg = rough.ctx.getImageData(0, 0, w, h);
  const ad = aImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      const grain = periodicValueNoise(u, v, 80, 80, 1409) * 2 - 1;
      const delta = grain * 2.8;

      ad[idx] = softHeadroomByte((ad[idx] ?? 210) + delta, 200, 228);
      ad[idx + 1] = softHeadroomByte((ad[idx + 1] ?? 206) + delta, 200, 228);
      ad[idx + 2] = softHeadroomByte((ad[idx + 2] ?? 196) + delta, 200, 228);

      const baseR = (rd[idx] ?? 236) / 255;
      const nextR = clampByte(Math.min(0.97, Math.max(0.89, baseR + grain * 0.015)) * 255);
      rd[idx] = nextR;
      rd[idx + 1] = nextR;
      rd[idx + 2] = nextR;
    }
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  map.needsUpdate = true;
  roughnessMap.needsUpdate = true;
}

/**
 * Tunes glazing reflections for golden-hour ACES tone mapping:
 * soft highlight roll-off on cloud reflections while keeping glass crisp
 * and low-roughness against satin mullions and dead-matte masonry.
 */
function enhanceGlazingPass(
  map: THREE.CanvasTexture,
  roughnessMap: THREE.CanvasTexture,
): void {
  const albedo = getCanvasContext2d(map);
  const rough = getCanvasContext2d(roughnessMap);
  if (!albedo || !rough || albedo.w !== rough.w || albedo.h !== rough.h) return;

  const { w, h } = albedo;
  const aImg = albedo.ctx.getImageData(0, 0, w, h);
  const rImg = rough.ctx.getImageData(0, 0, w, h);
  const ad = aImg.data;
  const rd = rImg.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const warmHorizon = smoothstep(0.45, 0.96, v);
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const rVal = (rd[idx] ?? 128) / 255;

      // Only tint/polish clear glass pixels (low roughness < 0.14)
      if (rVal < 0.14) {
        const rr = ad[idx] ?? 0;
        const gg = ad[idx + 1] ?? 0;
        const bb = ad[idx + 2] ?? 0;
        const glow = warmHorizon * 9;
        ad[idx] = softHeadroomByte(rr + glow * 1.15, 204, 236);
        ad[idx + 1] = softHeadroomByte(gg + glow * 0.65, 204, 236);
        ad[idx + 2] = softHeadroomByte(bb + glow * 0.1, 208, 240);

        const nextR = clampByte(Math.min(0.08, Math.max(0.032, rVal * 0.92)) * 255);
        rd[idx] = nextR;
        rd[idx + 1] = nextR;
        rd[idx + 2] = nextR;
      } else {
        // Keep mullions satin and masonry reveals/piers dead-matte without clipping
        ad[idx] = softHeadroomByte(ad[idx] ?? 0, 212, 238);
        ad[idx + 1] = softHeadroomByte(ad[idx + 1] ?? 0, 212, 238);
        ad[idx + 2] = softHeadroomByte(ad[idx + 2] ?? 0, 212, 238);
      }
    }
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  map.needsUpdate = true;
  roughnessMap.needsUpdate = true;
}

function enforceAnisotropy(set: CampusTextureSet, anisotropy = 8): CampusTextureSet {
  for (const value of Object.values(set) as unknown[]) {
    if (value instanceof THREE.Texture) {
      value.anisotropy = Math.max(value.anisotropy, anisotropy);
      value.needsUpdate = true;
    }
  }
  return set;
}

export function createCampusTextures(): CampusTextureSet {
  const ivory = buildIvoryStuccoMaps();
  const terracotta = buildBurntRedConcreteMaps();
  const burgundy = buildBurgundyConcreteMaps();
  const granite = buildGranitePlinthMaps();
  const roof = buildSunBleachedRoofMaps();
  const forecourt = buildForecourtMaps();
  const grass = buildGrassMaps();
  const darkWindow = buildDarkWindowMaps();
  const blueCurtain = buildBlueCurtainGlassMaps();
  const solar = createSolarPanelMaps();

  // Subtle vertical damp mottling / rain streak weathering near base plinths
  applyVerticalWeatheringPass(ivory.map, ivory.roughnessMap, {
    seed: 1217,
    baseDamp: 0.42,
    streakStrength: 0.28,
    warmTint: 0.45,
  });
  applyVerticalWeatheringPass(terracotta.map, terracotta.roughnessMap, {
    seed: 1279,
    baseDamp: 0.48,
    streakStrength: 0.32,
    warmTint: 0.35,
  });
  applyVerticalWeatheringPass(burgundy.map, burgundy.roughnessMap, {
    seed: 1327,
    baseDamp: 0.36,
    streakStrength: 0.24,
    warmTint: 0.25,
  });

  // Dead-matte micro-grain & ACES highlight headroom on roof deck
  enhanceMatteRoofPass(roof.map, roof.roughnessMap);

  // Sharpen Kota stone / corridor tile mineral flecking and low-contrast grout joints
  enhanceKotaStonePass(granite.map, granite.roughnessMap, granite.normalMap);

  // Enhance interlocking courtyard paver tonal variation and subtle grit
  enhanceInterlockingPaverPass(forecourt.map, forecourt.roughnessMap, forecourt.normalMap);

  // Crisp golden-hour sky/horizon reflections on architectural glazing
  enhanceGlazingPass(darkWindow.map, darkWindow.roughnessMap);
  enhanceGlazingPass(blueCurtain.map, blueCurtain.roughnessMap);

  const set: CampusTextureSet = {
    ivoryConcrete: ivory.map,
    ivoryRoughness: ivory.roughnessMap,
    ivoryNormal: ivory.normalMap,
    terracotta: terracotta.map,
    terracottaRoughness: terracotta.roughnessMap,
    terracottaNormal: terracotta.normalMap,
    concreteGrey: granite.map,
    concreteGreyRoughness: granite.roughnessMap,
    concreteGreyNormal: granite.normalMap,
    burgundyConcrete: burgundy.map,
    burgundyRoughness: burgundy.roughnessMap,
    burgundyNormal: burgundy.normalMap,
    roofConcrete: roof.map,
    roofRoughness: roof.roughnessMap,
    roofNormal: roof.normalMap,
    forecourt: forecourt.map,
    forecourtRoughness: forecourt.roughnessMap,
    forecourtNormal: forecourt.normalMap,
    grass: grass.map,
    grassRoughness: grass.roughnessMap,
    darkWindow: darkWindow.map,
    darkWindowEmissive: darkWindow.emissiveMap,
    darkWindowRoughness: darkWindow.roughnessMap,
    darkWindowNormal: darkWindow.normalMap,
    blueCurtainGlass: blueCurtain.map,
    blueCurtainRoughness: blueCurtain.roughnessMap,
    blueCurtainNormal: blueCurtain.normalMap,
    solarPanel: solar.map,
    solarPanelRoughness: solar.roughnessMap,
    mainFasciaSign: createMainFasciaSignTexture(),
    canopySign: createCanopySignTexture(),
    tiranga: createIndianFlagTexture(),
    fossStandee: createFossStandeeTexture(),
    fossDeskBanner: createFossDeskBannerTexture(),
  };

  return enforceAnisotropy(set, 8);
}

export function disposeCampusTextures(textures: CampusTextureSet): void {
  disposeTextureMapSet(textures);
}
