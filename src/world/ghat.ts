import * as THREE from 'three';
import {
  composeMatrix,
  createAmalakaGeometry,
  createAnimatedFlag,
  createCuspedArchPanel,
  createGhatMaterials,
  createLotusDomeGeometry,
  createNagaraShikharaGeometry,
  makeRng,
  MeshCollector,
  PALETTE,
  updateAnimatedFlag,
  type AnimatedFlag,
  type GhatMaterials,
} from './ghat-kit';
import {
  addBrassLampPost,
  addCarvedPillar,
  addDauraBasket,
  addDeepStambha,
  addDevotee,
  addKalashaPot,
  addMarigoldGarland,
  addSacredTree,
  addSugarcaneBundle,
  buildMooredBoat,
  type BlossomBuckets,
} from './ghat-props';

interface FloatingDiya {
  baseX: number;
  baseZ: number;
  driftAmpX: number;
  driftAmpZ: number;
  speed: number;
  phase: number;
  scale: number;
}

interface IncenseWisp {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  drift: number;
}

interface ExtraGhatMaterials {
  courtyardSlabs: THREE.MeshStandardMaterial;
  waterlineStain: THREE.MeshStandardMaterial;
  diyaPool: THREE.MeshBasicMaterial;
  floatingPool: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
}

interface AccentLightPool {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  opacity: number;
  phase: number;
}

interface ShadowStamp {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  rotY?: number;
  opacity?: number;
}

function makeLocalCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D canvas context');
  return [c, ctx];
}

function configureLocalTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates multi-toned Chunar/Bihar sandstone ashlar slabs with mineral speckles,
 * chisel grain, beveled mortar joints, and barefoot-worn roughness variation.
 */
function createVariedSandstoneMaps(opts: {
  size: number;
  rows: number;
  cols: number;
  palette: readonly string[];
  mortar: string;
  seed: number;
  roughMin: number;
  roughMax: number;
  stagger?: boolean;
  dustJoints?: boolean;
}): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const { size, rows, cols, palette, mortar, seed, roughMin, roughMax } = opts;
  const [c, ctx] = makeLocalCanvas(size, size);
  const [bc, bctx] = makeLocalCanvas(size, size);
  const [rc, rctx] = makeLocalCanvas(size, size);
  const rng = makeRng(seed);

  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#242424';
  bctx.fillRect(0, 0, size, size);
  const mortarRough = Math.round(Math.min(255, roughMax * 255 + 12));
  rctx.fillStyle = `rgb(${mortarRough},${mortarRough},${mortarRough})`;
  rctx.fillRect(0, 0, size, size);

  const rowH = size / rows;
  const jointW = Math.max(2, Math.round(size * 0.008));

  for (let r = 0; r < rows; r++) {
    const stagger = (opts.stagger ?? true) && r % 2 === 1 ? 0.5 : 0;
    // Slight per-row column-width variation for natural hand-dressed flagstone rhythm
    const weights: number[] = [];
    let sumW = 0;
    for (let col = 0; col < cols; col++) {
      const w = 0.78 + rng() * 0.44;
      weights.push(w);
      sumW += w;
    }

    let cursorX = -stagger * (size / cols);
    const totalCols = stagger > 0 ? cols + 1 : cols;
    for (let col = 0; col < totalCols; col++) {
      const wWeight = weights[col % cols]!;
      const colW = (wWeight / sumW) * size;
      const x = cursorX;
      const y = r * rowH;
      cursorX += colW;

      const baseHex = palette[Math.floor(rng() * palette.length)]!;
      const innerX = x + jointW * 0.5;
      const innerY = y + jointW * 0.5;
      const innerW = Math.max(4, colW - jointW);
      const innerH = Math.max(4, rowH - jointW);

      ctx.fillStyle = baseHex;
      ctx.fillRect(innerX, innerY, innerW, innerH);

      // Subtle directional stone patina gradient across each slab
      const grad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY + innerH);
      const warmTop = rng() > 0.4;
      grad.addColorStop(0, warmTop ? 'rgba(255,240,214,0.14)' : 'rgba(68,30,36,0.10)');
      grad.addColorStop(0.55, 'rgba(255,235,205,0.0)');
      grad.addColorStop(1, warmTop ? 'rgba(62,28,34,0.13)' : 'rgba(255,236,204,0.08)');
      ctx.fillStyle = grad;
      ctx.fillRect(innerX, innerY, innerW, innerH);

      // Hand-chiseled top highlight & bottom bevel edge
      ctx.fillStyle = 'rgba(255,242,218,0.18)';
      ctx.fillRect(innerX + 1, innerY + 1, innerW - 2, 2);
      ctx.fillStyle = 'rgba(54,24,32,0.22)';
      ctx.fillRect(innerX + 1, innerY + innerH - 2.5, innerW - 2, 2);

      // Subtle horizontal bedding striations inside slab
      const striaCount = 2 + Math.floor(rng() * 3);
      for (let s = 0; s < striaCount; s++) {
        const sy = innerY + 4 + rng() * (innerH - 8);
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,234,200,0.07)' : 'rgba(66,30,28,0.08)';
        ctx.fillRect(innerX + 2, sy, innerW - 4, 1 + rng() * 2);
      }

      // Bump height & worn-center roughness variation per slab
      const slabBv = Math.round(122 + (rng() - 0.5) * 64);
      bctx.fillStyle = `rgb(${slabBv},${slabBv},${slabBv})`;
      bctx.fillRect(innerX + 1, innerY + 1, innerW - 2, innerH - 2);
      bctx.fillStyle = `rgb(${Math.min(240, slabBv + 26)},${Math.min(240, slabBv + 26)},${Math.min(240, slabBv + 26)})`;
      bctx.fillRect(innerX + 2, innerY + 2, innerW - 4, 2);

      const rv = Math.round((roughMin + rng() * (roughMax - roughMin)) * 255);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(innerX, innerY, innerW, innerH);
      // Slightly smoother foot-worn patch in slab center
      const centerRv = Math.max(0, rv - 24);
      const rg = rctx.createRadialGradient(
        innerX + innerW * 0.5,
        innerY + innerH * 0.5,
        2,
        innerX + innerW * 0.5,
        innerY + innerH * 0.5,
        Math.max(innerW, innerH) * 0.45,
      );
      rg.addColorStop(0, `rgba(${centerRv},${centerRv},${centerRv},0.6)`);
      rg.addColorStop(1, `rgba(${rv},${rv},${rv},0)`);
      rctx.fillStyle = rg;
      rctx.fillRect(innerX, innerY, innerW, innerH);

      // Subtle dust/moss settling along select horizontal joints
      if (opts.dustJoints && rng() > 0.52) {
        ctx.fillStyle = rng() > 0.4 ? 'rgba(92,66,44,0.22)' : 'rgba(68,72,42,0.16)';
        ctx.fillRect(innerX + rng() * innerW * 0.3, innerY - 1, innerW * (0.25 + rng() * 0.4), jointW + 3);
      }
    }
  }

  // Fine sandstone mineral grain across all 3 maps
  const grains = Math.round(size * size * 0.018);
  for (let i = 0; i < grains; i++) {
    const gx = rng() * size;
    const gy = rng() * size;
    const gs = 1 + rng() * 2;
    ctx.fillStyle = rng() > 0.48 ? 'rgba(255,238,210,0.09)' : 'rgba(58,26,30,0.11)';
    ctx.fillRect(gx, gy, gs, gs);
    bctx.fillStyle = rng() > 0.5 ? 'rgba(235,235,235,0.2)' : 'rgba(30,30,30,0.22)';
    bctx.fillRect(gx, gy, gs, gs);
  }

  return {
    map: configureLocalTex(c, 1, 1, true),
    bump: configureLocalTex(bc, 1, 1, false),
    rough: configureLocalTex(rc, 1, 1, false),
  };
}

/** Wet Ganga waterline stone: dark capillary umber, olive-algae rim & faint pale silt band. */
function createWaterlineSandstoneMaps(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [c, ctx] = makeLocalCanvas(w, h);
  const [bc, bctx] = makeLocalCanvas(w, h);
  const [rc, rctx] = makeLocalCanvas(w, h);
  const rng = makeRng(55109);

  // Base wet dark terracotta/umber stone
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#78462c');
  baseGrad.addColorStop(0.28, '#5f3522');
  baseGrad.addColorStop(0.58, '#46281c');
  baseGrad.addColorStop(1.0, '#2e1e18');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Smooth glossy waterline lower half, rougher silt upper fringe
  const rg = rctx.createLinearGradient(0, 0, 0, h);
  rg.addColorStop(0.0, 'rgb(185,185,185)');
  rg.addColorStop(0.32, 'rgb(112,112,112)');
  rg.addColorStop(0.6, 'rgb(58,58,58)');
  rg.addColorStop(1.0, 'rgb(36,36,36)');
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, w, h);

  // Slab joints carved into submerged/wet stone
  const cols = 8;
  const rows = 3;
  const cw = w / cols;
  const rh = h / rows;
  ctx.fillStyle = 'rgba(22,16,18,0.52)';
  bctx.fillStyle = '#202020';
  for (let r = 0; r < rows; r++) {
    ctx.fillRect(0, r * rh, w, 3);
    bctx.fillRect(0, r * rh, w, 4);
    const off = (r % 2) * cw * 0.5;
    for (let col = 0; col <= cols; col++) {
      ctx.fillRect(col * cw + off, r * rh, 3, rh);
      bctx.fillRect(col * cw + off, r * rh, 4, rh);
    }
  }

  // Mottled river-algae / mossy olive tide patches clinging along middle band
  for (let i = 0; i < 64; i++) {
    const px = rng() * w;
    const py = h * (0.28 + rng() * 0.56);
    const rx = 14 + rng() * 38;
    const ry = 8 + rng() * 18;
    const ag = ctx.createRadialGradient(px, py, 2, px, py, rx);
    const moss = rng() > 0.35;
    ag.addColorStop(0, moss ? 'rgba(62,74,34,0.48)' : 'rgba(34,26,22,0.52)');
    ag.addColorStop(1, 'rgba(42,50,26,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, (rng() - 0.5) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint chalky mineral / monsoon silt tide line near upper edge
  for (let i = 0; i < 42; i++) {
    const px = rng() * w;
    const py = h * (0.1 + rng() * 0.16);
    const rx = 12 + rng() * 28;
    ctx.fillStyle = `rgba(196, 174, 146, ${0.14 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, 3 + rng() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine dark wet grain
  for (let i = 0; i < 1600; i++) {
    const gx = rng() * w;
    const gy = rng() * h;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(20,16,14,0.2)' : 'rgba(182,138,100,0.08)';
    ctx.fillRect(gx, gy, 2, 2);
    bctx.fillStyle = rng() > 0.5 ? 'rgba(215,215,215,0.2)' : 'rgba(30,30,30,0.2)';
    bctx.fillRect(gx, gy, 2, 2);
  }

  return {
    map: configureLocalTex(c, 1, 1, true),
    bump: configureLocalTex(bc, 1, 1, false),
    rough: configureLocalTex(rc, 1, 1, false),
  };
}

/** Transparent scalloped dampness / algae / silt decal wrapping lower ghat steps & piers. */
function createWaterlineStainDecalTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const [c, ctx] = makeLocalCanvas(w, h);
  const rng = makeRng(66201);
  ctx.clearRect(0, 0, w, h);

  // Scalloped horizontal waterline gradient (dense dark dampness at bottom v=0, clear at top v=1)
  for (let x = 0; x < w; x += 2) {
    const wave =
      Math.sin((x / w) * Math.PI * 6) * 14 +
      Math.sin((x / w) * Math.PI * 14 + 1.2) * 8 +
      Math.cos((x / w) * Math.PI * 26) * 4;
    const crestY = 38 + wave;
    const g = ctx.createLinearGradient(0, h, 0, crestY);
    g.addColorStop(0.0, 'rgba(32, 20, 18, 0.72)');
    g.addColorStop(0.36, 'rgba(48, 42, 24, 0.54)');
    g.addColorStop(0.7, 'rgba(72, 54, 34, 0.24)');
    g.addColorStop(1.0, 'rgba(72, 54, 34, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, crestY, 2, h - crestY);
  }

  // Mottled dark-green algae clinging near lower edge
  for (let i = 0; i < 48; i++) {
    const px = rng() * w;
    const py = h * (0.58 + rng() * 0.36);
    const rx = 10 + rng() * 34;
    const ry = 6 + rng() * 16;
    const ag = ctx.createRadialGradient(px, py, 1, px, py, rx);
    ag.addColorStop(0, 'rgba(42, 54, 24, 0.52)');
    ag.addColorStop(1, 'rgba(42, 54, 24, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle pale mineral silt speckles along the scalloped high-water crest
  for (let i = 0; i < 36; i++) {
    const px = rng() * w;
    const wave = Math.sin((px / w) * Math.PI * 6) * 14 + Math.sin((px / w) * Math.PI * 14 + 1.2) * 8;
    const py = 46 + wave + (rng() - 0.5) * 14;
    ctx.fillStyle = `rgba(210, 190, 162, ${0.14 + rng() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(px, py, 8 + rng() * 18, 2 + rng() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureLocalTex(c, 1, 1, true, false);
}

/** Hammered, warm oil-burnished Indian temple brass or dark patinated bronze maps. */
function createTempleBrassMaps(burnished: boolean): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 256;
  const [c, ctx] = makeLocalCanvas(size, size);
  const [bc, bctx] = makeLocalCanvas(size, size);
  const [rc, rctx] = makeLocalCanvas(size, size);
  const rng = makeRng(burnished ? 77301 : 77399);

  // Base vertical warmth gradient (burnished upper sheen, slightly darker oil-patinated lower base)
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  if (burnished) {
    bg.addColorStop(0.0, '#f0c65d');
    bg.addColorStop(0.45, '#d99c2f');
    bg.addColorStop(0.85, '#b67822');
    bg.addColorStop(1.0, '#8d561b');
  } else {
    bg.addColorStop(0.0, '#8d5a29');
    bg.addColorStop(0.45, '#683f1d');
    bg.addColorStop(1.0, '#3e2514');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const baseR = burnished ? 68 : 112;
  rctx.fillStyle = `rgb(${baseR},${baseR},${baseR})`;
  rctx.fillRect(0, 0, size, size);

  // Subtle hand-hammered dimples & warm rubbed highlights
  const dimples = burnished ? 240 : 180;
  for (let i = 0; i < dimples; i++) {
    const dx = rng() * size;
    const dy = rng() * size;
    const dr = 5 + rng() * 12;

    const dg = bctx.createRadialGradient(dx, dy, 1, dx, dy, dr);
    dg.addColorStop(0, 'rgba(60,60,60,0.45)');
    dg.addColorStop(0.8, 'rgba(180,180,180,0.22)');
    dg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = dg;
    bctx.beginPath();
    bctx.arc(dx, dy, dr, 0, Math.PI * 2);
    bctx.fill();

    const cg = ctx.createRadialGradient(dx - dr * 0.2, dy - dr * 0.2, 1, dx, dy, dr);
    if (burnished) {
      cg.addColorStop(0, rng() > 0.35 ? 'rgba(255,226,138,0.22)' : 'rgba(120,66,18,0.24)');
    } else {
      cg.addColorStop(0, rng() > 0.45 ? 'rgba(184,128,54,0.22)' : 'rgba(38,24,18,0.26)');
    }
    cg.addColorStop(1, 'rgba(128,82,24,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();

    const rv = Math.round(
      burnished ? 44 + rng() * 58 : 78 + rng() * 72,
    );
    const rGrad = rctx.createRadialGradient(dx, dy, 1, dx, dy, dr);
    rGrad.addColorStop(0, `rgba(${rv},${rv},${rv},0.65)`);
    rGrad.addColorStop(1, `rgba(${baseR},${baseR},${baseR},0)`);
    rctx.fillStyle = rGrad;
    rctx.beginPath();
    rctx.arc(dx, dy, dr, 0, Math.PI * 2);
    rctx.fill();
  }

  // Subtle horizontal lathe-turned polish lines
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,232,162,0.06)' : 'rgba(66,34,12,0.07)';
    ctx.fillRect(0, y, size, 1.5);
  }

  // Tiny aged verdigris-brown patina flecks in crevices
  for (let i = 0; i < (burnished ? 28 : 54); i++) {
    const px = rng() * size;
    const py = size * (0.35 + rng() * 0.65);
    ctx.fillStyle = rng() > 0.4 ? 'rgba(72, 46, 22, 0.34)' : 'rgba(54, 82, 66, 0.2)';
    ctx.beginPath();
    ctx.arc(px, py, 1.5 + rng() * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureLocalTex(c, 1, 1, true),
    bump: configureLocalTex(bc, 1, 1, false),
    rough: configureLocalTex(rc, 1, 1, false),
  };
}

/** Soft multi-falloff warm golden-amber diya light pool (strictly zero alpha at border). */
function createDiyaPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeLocalCanvas(size, size);
  const cx = size * 0.5;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, 'rgba(255, 220, 128, 0.92)');
  g.addColorStop(0.18, 'rgba(255, 168, 56, 0.62)');
  g.addColorStop(0.45, 'rgba(235, 108, 24, 0.24)');
  g.addColorStop(0.76, 'rgba(180, 62, 16, 0.06)');
  g.addColorStop(1.0, 'rgba(140, 42, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return configureLocalTex(c, 1, 1, true, true);
}

/** Soft warm-plum grounded contact shadow matching the sunset ghat shadow palette. */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeLocalCanvas(size, size);
  const cx = size * 0.5;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, 'rgba(34, 14, 28, 0.68)');
  g.addColorStop(0.42, 'rgba(40, 18, 32, 0.40)');
  g.addColorStop(0.76, 'rgba(48, 22, 34, 0.12)');
  g.addColorStop(1.0, 'rgba(48, 22, 34, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return configureLocalTex(c, 1, 1, true, true);
}

/**
 * Enhances the ghat's fresh material instances in-place (zero extra draw calls
 * for sandstone & brass, leaving Ratoiya and shared helpers untouched).
 */
function enhanceGhatMaterials(mats: GhatMaterials): ExtraGhatMaterials {
  const mainMaps = createVariedSandstoneMaps({
    size: 256,
    rows: 6,
    cols: 4,
    palette: ['#de9046', '#cf7d38', '#e49e52', '#c37033', '#d78840', '#b86832'],
    mortar: '#643225',
    seed: 1011,
    roughMin: 0.72,
    roughMax: 0.92,
    dustJoints: true,
  });
  mats.sandstoneMain.color.setHex(0xffffff);
  mats.sandstoneMain.map = mainMaps.map;
  mats.sandstoneMain.bumpMap = mainMaps.bump;
  mats.sandstoneMain.bumpScale = 0.048;
  mats.sandstoneMain.roughnessMap = mainMaps.rough;
  mats.sandstoneMain.roughness = 1.0;
  mats.sandstoneMain.metalness = 0.03;
  mats.sandstoneMain.needsUpdate = true;

  const trimMaps = createVariedSandstoneMaps({
    size: 256,
    rows: 5,
    cols: 4,
    palette: ['#ea9c4b', '#e09142', '#f0a95a', '#d4823b', '#e59a4a'],
    mortar: '#7a402b',
    seed: 2027,
    roughMin: 0.68,
    roughMax: 0.88,
  });
  mats.sandstoneTrim.color.setHex(0xffffff);
  mats.sandstoneTrim.map = trimMaps.map;
  mats.sandstoneTrim.bumpMap = trimMaps.bump;
  mats.sandstoneTrim.bumpScale = 0.038;
  mats.sandstoneTrim.roughnessMap = trimMaps.rough;
  mats.sandstoneTrim.roughness = 1.0;
  mats.sandstoneTrim.metalness = 0.04;
  mats.sandstoneTrim.needsUpdate = true;

  const carvedMaps = createVariedSandstoneMaps({
    size: 256,
    rows: 8,
    cols: 4,
    palette: ['#d8823c', '#c77030', '#df8d44', '#b55e2c', '#cc7334'],
    mortar: '#542628',
    seed: 3037,
    roughMin: 0.72,
    roughMax: 0.93,
    dustJoints: true,
  });
  mats.sandstoneCarved.color.setHex(0xffffff);
  mats.sandstoneCarved.map = carvedMaps.map;
  mats.sandstoneCarved.bumpMap = carvedMaps.bump;
  mats.sandstoneCarved.bumpScale = 0.06;
  mats.sandstoneCarved.roughnessMap = carvedMaps.rough;
  mats.sandstoneCarved.roughness = 1.0;
  mats.sandstoneCarved.metalness = 0.04;
  mats.sandstoneCarved.needsUpdate = true;

  const darkMaps = createVariedSandstoneMaps({
    size: 256,
    rows: 5,
    cols: 4,
    palette: ['#9e4c2e', '#883e26', '#ad5736', '#7b3623', '#96452a'],
    mortar: '#3b1920',
    seed: 4049,
    roughMin: 0.76,
    roughMax: 0.96,
    dustJoints: true,
  });
  mats.sandstoneDark.color.setHex(0xffffff);
  mats.sandstoneDark.map = darkMaps.map;
  mats.sandstoneDark.bumpMap = darkMaps.bump;
  mats.sandstoneDark.bumpScale = 0.052;
  mats.sandstoneDark.roughnessMap = darkMaps.rough;
  mats.sandstoneDark.roughness = 1.0;
  mats.sandstoneDark.metalness = 0.04;
  mats.sandstoneDark.needsUpdate = true;

  const wetMaps = createWaterlineSandstoneMaps();
  mats.sandstoneWet.color.setHex(0xffffff);
  mats.sandstoneWet.map = wetMaps.map;
  mats.sandstoneWet.bumpMap = wetMaps.bump;
  mats.sandstoneWet.bumpScale = 0.045;
  mats.sandstoneWet.roughnessMap = wetMaps.rough;
  mats.sandstoneWet.roughness = 1.0;
  mats.sandstoneWet.metalness = 0.16;
  mats.sandstoneWet.needsUpdate = true;

  // Upgrade brass & dark temple bronze with hammered dimples & warm oil patina
  const brassMaps = createTempleBrassMaps(true);
  mats.brass.color.setHex(0xffffff);
  mats.brass.map = brassMaps.map;
  mats.brass.bumpMap = brassMaps.bump;
  mats.brass.bumpScale = 0.025;
  mats.brass.roughnessMap = brassMaps.rough;
  mats.brass.roughness = 1.0;
  mats.brass.metalness = 0.88;
  mats.brass.needsUpdate = true;

  const bronzeMaps = createTempleBrassMaps(false);
  mats.bronzeDark.color.setHex(0xffffff);
  mats.bronzeDark.map = bronzeMaps.map;
  mats.bronzeDark.bumpMap = bronzeMaps.bump;
  mats.bronzeDark.bumpScale = 0.028;
  mats.bronzeDark.roughnessMap = bronzeMaps.rough;
  mats.bronzeDark.roughness = 1.0;
  mats.bronzeDark.metalness = 0.78;
  mats.bronzeDark.needsUpdate = true;

  // Dedicated high-res varied flagstone paving for the wide courtyard apron
  const courtyardMaps = createVariedSandstoneMaps({
    size: 512,
    rows: 8,
    cols: 6,
    palette: [
      '#e19a50',
      '#d58940',
      '#e8a75e',
      '#c87b3b',
      '#dca058',
      '#be7236',
      '#d1925a',
      '#e39e5c',
    ],
    mortar: '#6b3b28',
    seed: 88211,
    roughMin: 0.68,
    roughMax: 0.94,
    dustJoints: true,
  });
  const courtyardSlabs = new THREE.MeshStandardMaterial({
    map: courtyardMaps.map,
    bumpMap: courtyardMaps.bump,
    bumpScale: 0.05,
    roughnessMap: courtyardMaps.rough,
    roughness: 1.0,
    metalness: 0.03,
  });

  const waterlineStain = new THREE.MeshStandardMaterial({
    map: createWaterlineStainDecalTexture(),
    roughness: 0.34,
    metalness: 0.1,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });

  const diyaPoolTex = createDiyaPoolTexture();
  const diyaPool = new THREE.MeshBasicMaterial({
    map: diyaPoolTex,
    color: 0xffb347,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const floatingPool = new THREE.MeshBasicMaterial({
    map: diyaPoolTex,
    color: 0xffad38,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });

  return { courtyardSlabs, waterlineStain, diyaPool, floatingPool, contactShadow };
}

/** Adds a BoxGeometry whose UVs are scaled to world meters so wide slabs never stretch. */
function addTiledBox(
  mc: MeshCollector,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  tileW = 3.2,
  tileH = 2.0,
  tileD = 3.2,
  options?: { castShadow?: boolean; receiveShadow?: boolean },
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes['uv'] as THREE.BufferAttribute;
  const norm = geo.attributes['normal'] as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    let su = w / tileW;
    let sv = h / tileH;
    if (ay > 0.5) {
      su = w / tileW;
      sv = d / tileD;
    } else if (ax > 0.5) {
      su = d / tileD;
      sv = h / tileH;
    }
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
  mc.add(geo, material, composeMatrix(x, y, z), options);
}

/**
 * Adds a Nagara temple finial (beki neck, ribbed amalaka, chandrika cap, brass kalasha, mast & flag).
 * Returns the AnimatedFlag positioned cleanly so its top never exceeds yLimit.
 */
function addShikharaCrown(
  parent: THREE.Group,
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  yBase: number,
  z: number,
  scale: number,
  flagLen: number,
  flagH: number,
  phase: number,
  mastExtra = 0.85,
): AnimatedFlag {
  // Beki (recessed circular neck)
  const bekiH = 0.34 * scale;
  mc.addCyl(0.5 * scale, 0.56 * scale, bekiH, 16, x, yBase + bekiH * 0.5, z, mats.sandstoneDark);
  // Ribbed fluted Amalaka disc
  const amH = 0.68 * scale;
  const amY = yBase + bekiH + amH * 0.38;
  mc.add(
    createAmalakaGeometry(1.04 * scale, amH, 20, 44),
    mats.sandstoneTrim,
    composeMatrix(x, amY, z),
  );
  // Chandrika lotus cap
  const chY = amY + amH * 0.44;
  mc.addCyl(0.32 * scale, 0.64 * scale, 0.24 * scale, 16, x, chY + 0.1 * scale, z, mats.sandstoneCarved);
  // Gleaming brass Kalasha pot
  const kalY = chY + 0.2 * scale;
  mc.addLathe(
    [
      [0.01, 0],
      [0.34, 0.04],
      [0.42, 0.2],
      [0.24, 0.42],
      [0.14, 0.56],
      [0.22, 0.68],
      [0.09, 0.86],
      [0.03, 1.0],
    ],
    14,
    x,
    kalY,
    z,
    mats.brass,
    scale * 0.9,
  );
  // Vertical brass flagstaff (ayudha mast)
  const mastBot = kalY + 0.85 * scale;
  const mastH = mastExtra * scale;
  mc.addCyl(0.025 * scale, 0.042 * scale, mastH, 8, x, mastBot + mastH * 0.5, z, mats.bronzeDark);
  mc.add(
    new THREE.SphereGeometry(0.07 * scale, 8, 6),
    mats.brass,
    composeMatrix(x, mastBot + mastH + 0.04 * scale, z),
  );

  // Animated billowing saffron flag (dhwaja)
  const flag = createAnimatedFlag(flagLen, flagH, mats.saffronCloth, phase, 0.12 * scale + 0.05);
  flag.mesh.name = `ghat-flag-${phase.toFixed(1)}`;
  flag.mesh.position.set(x, mastBot + mastH - flagH * 0.48, z);
  parent.add(flag.mesh);
  return flag;
}

/**
 * Builds the grand central Bihar Nagara Temple (Jagati plinth, pancha-ratha sanctum,
 * curvilinear shikhara with urushringa spirelets, mandapa pillared hall, Phamsana roof).
 * Peak height (including flag tip) strictly <= 14.0.
 */
function buildMainTemple(
  parent: THREE.Group,
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  flags: AnimatedFlag[],
): void {
  const tx = -1.1;
  const tz = -4.25;

  // --- Jagati (stepped raised platform) ---
  mc.addBox(9.2, 0.28, 7.6, tx, 0.14, tz, mats.sandstoneDark, 0.05);
  mc.addBox(8.7, 0.44, 7.1, tx, 0.5, tz, mats.sandstoneCarved, 0.04);
  // Painted teal/ivory Bihar frieze inset band wrapping platform
  mc.addBox(8.78, 0.22, 7.18, tx, 0.52, tz, mats.friezeBand, 0);
  mc.addBox(8.98, 0.22, 7.38, tx, 0.84, tz, mats.sandstoneTrim, 0.045);

  // Row of glowing diyas along the front & east plinth ledge
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 1.5) continue;
    buckets.diyas.push({ x: tx + i * 1.15, y: 0.96, z: tz + 3.55, scale: 0.88, phase: i * 1.2 + 0.4 });
  }
  for (let j = -2; j <= 2; j++) {
    buckets.diyas.push({ x: tx + 4.35, y: 0.96, z: tz + j * 1.35, scale: 0.82, phase: j * 1.4 + 2.2 });
    buckets.diyas.push({ x: tx - 4.35, y: 0.96, z: tz + j * 1.35, scale: 0.82, phase: j * 1.4 + 4.1 });
  }

  // --- Garbhagriha (Pancha-ratha Sanctum Cube) y=0.95..4.15 ---
  const baseY = 0.95;
  const sH = 3.2;
  // Stepped Adhisthana molding base
  mc.addBox(4.95, 0.36, 4.95, tx, baseY + 0.18, tz, mats.sandstoneDark, 0.04);
  mc.addBox(4.65, 0.26, 4.65, tx, baseY + 0.48, tz, mats.sandstoneTrim, 0.035);
  // Core sanctum block
  mc.addBox(4.2, sH - 0.62, 4.2, tx, baseY + 0.6 + (sH - 0.62) * 0.5, tz, mats.sandstoneMain, 0.03);
  // Pancharatha vertical buttress projections on all 4 sides
  mc.addBox(2.05, sH - 0.4, 4.68, tx, baseY + 0.5 + (sH - 0.4) * 0.5, tz, mats.sandstoneCarved, 0.03);
  mc.addBox(4.68, sH - 0.4, 2.05, tx, baseY + 0.5 + (sH - 0.4) * 0.5, tz, mats.sandstoneCarved, 0.03);
  // Corner Karna pilasters with teal painted collars
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mc.addBox(0.56, sH - 0.55, 0.56, tx + sx * 2.12, baseY + 0.5 + (sH - 0.55) * 0.5, tz + sz * 2.12, mats.sandstoneTrim, 0.025);
      mc.addBox(0.62, 0.16, 0.62, tx + sx * 2.12, baseY + 2.58, tz + sz * 2.12, mats.tealPaint, 0.02);
    }
  }
  // Recessed Devakoshta wall niches on E, W, N faces with glowing tiny diyas
  const nicheSpecs: Array<[number, number, number]> = [
    [tx + 2.34, tz, Math.PI * 0.5],
    [tx - 2.34, tz, -Math.PI * 0.5],
    [tx, tz - 2.34, Math.PI],
  ];
  for (const [nx, nz, nRot] of nicheSpecs) {
    mc.add(
      createCuspedArchPanel(1.5, 1.85, 0.86, 1.42, 0.22, 5),
      mats.ivoryPlaster,
      composeMatrix(nx, baseY + 0.72, nz, 0, nRot, 0),
    );
    // Warm recessed vermilion/plum backplate
    mc.addBox(0.86, 1.38, 0.08, nx - Math.sin(nRot) * 0.06, baseY + 1.42, nz - Math.cos(nRot) * 0.06, mats.plumRecess, 0, nRot);
    // Glowing sanctum mini-lamp inside each niche
    mc.add(
      new THREE.CylinderGeometry(0.11, 0.08, 0.28, 6),
      mats.sanctumGlow,
      composeMatrix(nx + Math.sin(nRot) * 0.05, baseY + 1.05, nz + Math.cos(nRot) * 0.05),
      { castShadow: false, receiveShadow: false },
    );
  }
  // Carved Kapota overhanging cornice & dentil band
  mc.addBox(5.15, 0.22, 5.15, tx, baseY + sH - 0.22, tz, mats.sandstoneDark, 0.04);
  mc.addBox(4.85, 0.16, 4.85, tx, baseY + sH - 0.02, tz, mats.vermilion, 0.02);

  // --- Front Sanctum Glowing Doorway facing +Z ---
  mc.add(
    createCuspedArchPanel(1.96, 2.35, 1.18, 1.82, 0.34, 5),
    mats.ivoryPlaster,
    composeMatrix(tx, baseY + 0.42, tz + 2.35),
  );
  // Warm sunset sanctum radiant backdrop
  mc.addBox(1.16, 1.78, 0.12, tx, baseY + 1.31, tz + 2.24, mats.sanctumGlow, 0, 0, 0, 0, {
    castShadow: false,
    receiveShadow: false,
  });
  // Hanging brass temple bell inside doorway
  mc.addCyl(0.02, 0.02, 0.36, 5, tx, baseY + 2.02, tz + 2.36, mats.bronzeDark);
  mc.addLathe(
    [
      [0.01, 0],
      [0.14, 0.02],
      [0.1, 0.1],
      [0.06, 0.22],
      [0.02, 0.26],
    ],
    10,
    tx,
    baseY + 1.62,
    tz + 2.36,
    mats.brass,
  );

  // --- Main Curvilinear Nagara Shikhara y=4.15..10.8 ---
  const shBaseY = baseY + sH;
  const shHeight = 6.65;
  mc.add(
    createNagaraShikharaGeometry(2.22, 0.62, shHeight, 24, 1.62),
    mats.sandstoneMain,
    composeMatrix(tx, shBaseY, tz),
  );
  // Corner carved bhumi-amalaka notched rings ascending the shikhara
  for (let b = 1; b <= 4; b++) {
    const t = b * 0.2;
    const hw = THREE.MathUtils.lerp(2.22, 0.62, Math.pow(t, 1.62));
    const by = shBaseY + t * shHeight;
    // Teal/vermilion accent stone band around mid-tower
    if (b === 2) {
      mc.addBox(hw * 1.98, 0.14, hw * 1.98, tx, by, tz, mats.vermilion, 0.02);
    } else if (b === 4) {
      mc.addBox(hw * 1.96, 0.12, hw * 1.96, tx, by, tz, mats.tealPaint, 0.02);
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mc.add(
          createAmalakaGeometry(0.24 * (1 - t * 0.35), 0.16, 12, 20),
          mats.sandstoneTrim,
          composeMatrix(tx + sx * hw * 0.78, by, tz + sz * hw * 0.78),
        );
      }
    }
  }
  // Four miniature Urushringa secondary spirelets nestled against the lower waist
  const uruOffsets: Array<[number, number]> = [
    [1.68, 0],
    [-1.68, 0],
    [0, -1.68],
    [0, 1.68],
  ];
  for (const [ox, oz] of uruOffsets) {
    mc.add(
      createNagaraShikharaGeometry(0.68, 0.18, 2.35, 10, 1.5),
      mats.sandstoneCarved,
      composeMatrix(tx + ox, shBaseY + 0.05, tz + oz),
    );
    mc.add(
      createAmalakaGeometry(0.24, 0.16, 12, 18),
      mats.sandstoneTrim,
      composeMatrix(tx + ox, shBaseY + 2.48, tz + oz),
    );
    mc.add(
      new THREE.ConeGeometry(0.11, 0.3, 8),
      mats.brass,
      composeMatrix(tx + ox, shBaseY + 2.7, tz + oz),
    );
  }

  // Crown & animated saffron flag (max height ~13.86 <= 14.0!)
  flags.push(addShikharaCrown(parent, mc, mats, tx, shBaseY + shHeight, tz, 1.0, 1.75, 0.84, 0.0, 0.92));

  // --- Mandapa (Front Pillared Entrance Hall) z=-1.75..+1.05 ---
  const mZ = tz + 3.65; // -0.6
  const mTopY = baseY + 2.65;
  // Floor extension slab joining sanctum to front stairs
  mc.addBox(4.8, 0.95, 3.2, tx, 0.475, mZ - 0.15, mats.sandstoneCarved, 0.04);
  mc.addBox(4.92, 0.18, 3.32, tx, 0.88, mZ - 0.15, mats.sandstoneTrim, 0.03);

  // 4 ornate carved mandapa pillars
  const pXs = [tx - 1.85, tx + 1.85];
  const pZs = [mZ - 1.05, mZ + 1.15];
  for (const px of pXs) {
    for (const pz of pZs) {
      addCarvedPillar(mc, mats, px, baseY, pz, 2.55, 0.44);
    }
  }
  // Cusped multi-foil arches bridging the front & side mandapa bays
  mc.add(
    createCuspedArchPanel(3.65, 1.15, 2.85, 0.98, 0.34, 7),
    mats.sandstoneTrim,
    composeMatrix(tx, mTopY - 0.92, mZ + 1.15),
  );
  for (const sx of [-1, 1]) {
    mc.add(
      createCuspedArchPanel(2.2, 1.15, 1.56, 0.98, 0.3, 5),
      mats.sandstoneTrim,
      composeMatrix(tx + sx * 1.85, mTopY - 0.92, mZ + 0.05, 0, Math.PI * 0.5, 0),
    );
  }
  // Deep overhanging mandapa chhajja eaves + frieze band
  mc.addBox(4.65, 0.24, 3.35, tx, mTopY + 0.28, mZ + 0.05, mats.friezeBand, 0);
  mc.addBox(5.15, 0.16, 3.85, tx, mTopY + 0.44, mZ + 0.05, mats.sandstoneDark, 0.035);

  // 7-tier Phamsana stepped pyramidal mandapa roof
  let py = mTopY + 0.52;
  for (let tier = 0; tier < 7; tier++) {
    const f = tier / 6;
    const tw = THREE.MathUtils.lerp(4.45, 0.95, f);
    const td = THREE.MathUtils.lerp(3.15, 0.85, f);
    const th = 0.28 - f * 0.04;
    mc.addBox(
      tw,
      th,
      td,
      tx,
      py + th * 0.5,
      mZ + 0.05,
      tier % 2 === 0 ? mats.sandstoneMain : mats.sandstoneTrim,
      0.03,
    );
    py += th;
  }
  // Smaller mandapa crown & flag
  flags.push(addShikharaCrown(parent, mc, mats, tx, py, mZ + 0.05, 0.48, 0.95, 0.48, 1.7, 0.72));

  // Hanging marigold garlands draping the front & side mandapa arches
  addMarigoldGarland(
    mc,
    mats,
    buckets,
    new THREE.Vector3(tx - 1.68, mTopY - 0.15, mZ + 1.38),
    new THREE.Vector3(tx + 1.68, mTopY - 0.15, mZ + 1.38),
    0.42,
    21,
    true,
  );
  for (const sx of [-1, 1]) {
    addMarigoldGarland(
      mc,
      mats,
      buckets,
      new THREE.Vector3(tx + sx * 2.08, mTopY - 0.15, mZ - 0.9),
      new THREE.Vector3(tx + sx * 2.08, mTopY - 0.15, mZ + 1.05),
      0.32,
      13,
      false,
    );
  }

  // --- Grand Front Temple Staircase descending z=0.95..2.75 ---
  const stepCount = 5;
  for (let i = 0; i < stepCount; i++) {
    const sy = 0.95 - (i + 1) * (0.95 / stepCount);
    const sz = 0.95 + i * 0.34;
    mc.addBox(3.4, sy + 0.18, 0.38, tx, sy - 0.09 + 0.18, sz, i % 2 === 0 ? mats.sandstoneMain : mats.sandstoneTrim, 0.025);
    // Tiny diyas tucked onto stair edges
    if (i % 2 === 0) {
      buckets.diyas.push({ x: tx - 1.48, y: sy + 0.185, z: sz + 0.08, scale: 0.75, phase: i * 1.1 });
      buckets.diyas.push({ x: tx + 1.48, y: sy + 0.185, z: sz + 0.08, scale: 0.75, phase: i * 1.1 + 1.8 });
    }
  }
  // Stepped balustrades flanking the temple stairs
  for (const sx of [-1, 1]) {
    mc.addBox(0.38, 1.02, 2.05, tx + sx * 1.88, 0.51, 1.65, mats.sandstoneDark, 0.035);
    mc.addBox(0.46, 0.14, 2.15, tx + sx * 1.88, 1.04, 1.65, mats.sandstoneTrim, 0.025);
    // Twin brass Deep Stambhas greeting pilgrims at the foot of the stairs
    addDeepStambha(mc, mats, buckets, tx + sx * 2.55, 0, 2.55, 0.95);
    // Brass Kalash pots on balustrades
    addKalashaPot(mc, mats, tx + sx * 1.88, 1.1, 2.42, 0.78, true);
  }
}

/**
 * Builds the secondary left Nagara shrine and connects it to the central temple
 * via a graceful 3-bay scalloped arch colonnade (dalan).
 */
function buildFlankingShrineAndArcade(
  parent: THREE.Group,
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  flags: AnimatedFlag[],
): void {
  const sx = -8.65;
  const sz = -4.55;

  // Raised shrine plinth
  mc.addBox(4.8, 0.3, 4.6, sx, 0.15, sz, mats.sandstoneDark, 0.045);
  mc.addBox(4.45, 0.42, 4.25, sx, 0.51, sz, mats.sandstoneCarved, 0.035);
  mc.addBox(4.52, 0.16, 4.32, sx, 0.56, sz, mats.friezeBand, 0);

  // Small front staircase
  for (let i = 0; i < 3; i++) {
    const sy = 0.72 - (i + 1) * 0.24;
    mc.addBox(1.85, sy + 0.22, 0.32, sx, (sy + 0.22) * 0.5, sz + 2.32 + i * 0.3, mats.sandstoneTrim, 0.02);
  }

  // Sanctum cube
  const by = 0.72;
  mc.addBox(3.1, 2.35, 3.1, sx, by + 1.175, sz, mats.sandstoneMain, 0.03);
  mc.addBox(1.4, 2.38, 3.36, sx, by + 1.19, sz, mats.sandstoneCarved, 0.025);
  mc.addBox(3.36, 2.38, 1.4, sx, by + 1.19, sz, mats.sandstoneCarved, 0.025);
  mc.addBox(3.65, 0.18, 3.65, sx, by + 2.38, sz, mats.sandstoneDark, 0.03);

  // Glowing front arched doorway
  mc.add(
    createCuspedArchPanel(1.5, 1.72, 0.88, 1.32, 0.26, 5),
    mats.ivoryPlaster,
    composeMatrix(sx, by + 0.18, sz + 1.72),
  );
  mc.addBox(0.86, 1.28, 0.1, sx, by + 0.82, sz + 1.62, mats.sanctumGlow, 0, 0, 0, 0, {
    castShadow: false,
    receiveShadow: false,
  });

  // Curvilinear shikhara y=3.1..7.15
  mc.add(
    createNagaraShikharaGeometry(1.52, 0.44, 4.05, 16, 1.58),
    mats.sandstoneCarved,
    composeMatrix(sx, by + 2.46, sz),
  );
  mc.addBox(2.25, 0.12, 2.25, sx, by + 4.2, sz, mats.tealPaint, 0.02);
  flags.push(addShikharaCrown(parent, mc, mats, sx, by + 6.51, sz, 0.68, 1.22, 0.58, 2.9, 0.82));

  // Garland on shrine doorway
  addMarigoldGarland(
    mc,
    mats,
    buckets,
    new THREE.Vector3(sx - 0.72, by + 1.65, sz + 1.92),
    new THREE.Vector3(sx + 0.72, by + 1.65, sz + 1.92),
    0.26,
    11,
    false,
  );

  // --- Connecting Arched Colonnade (Dalan) between Shrine & Central Temple ---
  // Spans x = -6.8 .. -5.2 at z = -4.9 (plus back wall alcove)
  mc.addBox(2.1, 0.52, 2.2, -6.1, 0.26, -5.2, mats.sandstoneDark, 0.03);
  mc.addBox(2.1, 2.65, 0.35, -6.1, 1.84, -6.05, mats.sandstoneMain, 0.02);
  mc.add(
    createCuspedArchPanel(2.05, 2.45, 1.25, 1.82, 0.32, 5),
    mats.sandstoneTrim,
    composeMatrix(-6.1, 0.52, -4.45),
  );
  mc.addBox(2.35, 0.24, 2.3, -6.1, 3.08, -5.2, mats.sandstoneDark, 0.03);
  mc.addBox(2.38, 0.14, 2.32, -6.1, 3.24, -5.2, mats.tealPaint, 0.02);
  // Warm diya inside arcade niche
  buckets.diyas.push({ x: -6.1, y: 0.55, z: -5.3, scale: 0.95, phase: 3.3 });
}

/**
 * Builds the ornate Chhath Ghat entrance Gateway Toran on the right-rear approach (x=+6.5, z=-6.9).
 */
function buildGatewayToran(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
): void {
  const gx = 6.5;
  const gz = -6.85;
  // Twin heavy stepped sandstone piers
  for (const side of [-1, 1]) {
    const px = gx + side * 2.05;
    mc.addBox(1.35, 0.34, 1.35, px, 0.17, gz, mats.sandstoneDark, 0.04);
    mc.addBox(1.12, 3.15, 1.12, px, 1.9, gz, mats.sandstoneMain, 0.035);
    mc.addBox(1.22, 0.2, 1.22, px, 1.1, gz, mats.tealPaint, 0.02);
    mc.addBox(1.28, 0.22, 1.28, px, 3.48, gz, mats.sandstoneTrim, 0.03);
    // Corner lotus mini-dome turrets atop each pier
    mc.addCyl(0.42, 0.46, 0.36, 12, px, 3.92, gz, mats.ivoryPlaster);
    mc.add(createLotusDomeGeometry(0.46, 0.85, 12), mats.sandstoneCarved, composeMatrix(px, 4.08, gz));
    mc.add(new THREE.ConeGeometry(0.09, 0.32, 8), mats.brass, composeMatrix(px, 5.05, gz));
    // Glowing diya tucked inside each pier ledge
    buckets.diyas.push({ x: px, y: 1.22, z: gz + 0.62, scale: 0.82, phase: px * 0.7 });
  }
  // Scalloped central gateway arch spanning piers
  mc.add(
    createCuspedArchPanel(3.45, 2.35, 2.65, 1.88, 0.68, 7),
    mats.sandstoneTrim,
    composeMatrix(gx, 1.35, gz),
  );
  // Decorative teal frieze lintel & overhanging eaves
  mc.addBox(5.6, 0.32, 1.48, gx, 3.82, gz, mats.friezeBand, 0);
  mc.addBox(5.95, 0.18, 1.82, gx, 4.02, gz, mats.sandstoneDark, 0.04);
  // Central decorative crest dome
  mc.add(createLotusDomeGeometry(0.68, 1.15, 16), mats.ivoryPlaster, composeMatrix(gx, 4.1, gz));
  mc.add(new THREE.SphereGeometry(0.14, 10, 8), mats.brass, composeMatrix(gx, 5.32, gz));
  // Lush draped marigold toran garland across the gateway opening
  addMarigoldGarland(
    mc,
    mats,
    buckets,
    new THREE.Vector3(gx - 1.55, 3.25, gz + 0.44),
    new THREE.Vector3(gx + 1.55, 3.25, gz + 0.44),
    0.45,
    19,
    true,
  );
}

/**
 * Builds the airy riverfront Chhatri Baradari Pavilion on the right promenade (x=+6.8, z=+2.1).
 */
function buildRiverPavilion(
  parent: THREE.Group,
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  flags: AnimatedFlag[],
): void {
  const px = 6.85;
  const pz = 2.0;

  // Raised chamfered sandstone platform with teal trim
  mc.addBox(5.45, 0.24, 5.45, px, 0.12, pz, mats.sandstoneDark, 0.05);
  mc.addBox(5.1, 0.22, 5.1, px, 0.35, pz, mats.sandstoneCarved, 0.04);
  mc.addBox(5.18, 0.1, 5.18, px, 0.38, pz, mats.tealPaint, 0);
  // Ceremonial vermilion/ivory woven rug on pavilion floor
  mc.addBox(3.6, 0.04, 3.6, px, 0.48, pz, mats.maroon, 0.01);
  mc.addBox(3.1, 0.045, 3.1, px, 0.485, pz, mats.vermilion, 0.01);

  // Small entry steps facing the river (+Z) & courtyard (-X)
  mc.addBox(1.85, 0.22, 0.42, px, 0.11, pz + 2.86, mats.sandstoneTrim, 0.025);
  mc.addBox(0.42, 0.22, 1.85, px - 2.86, 0.11, pz, mats.sandstoneTrim, 0.025);

  // 8 carved perimeter pillars (4 corners + 4 mid-span)
  const py = 0.46;
  const ph = 2.85;
  const half = 2.15;
  const pillarCoords: Array<[number, number]> = [
    [-half, -half],
    [0, -half],
    [half, -half],
    [half, 0],
    [half, half],
    [0, half],
    [-half, half],
    [-half, 0],
  ];
  for (const [ox, oz] of pillarCoords) {
    addCarvedPillar(mc, mats, px + ox, py, pz + oz, ph, 0.34);
  }

  // Scalloped arches between every pair of pillars + hanging marigold garlands
  const archTopY = py + ph - 0.88;
  for (const side of [-1, 1]) {
    // Front & back bays (along X)
    for (const segX of [-half * 0.5, half * 0.5]) {
      mc.add(
        createCuspedArchPanel(half, 0.92, 1.56, 0.78, 0.24, 5),
        mats.ivoryPlaster,
        composeMatrix(px + segX, archTopY, pz + side * half),
      );
      addMarigoldGarland(
        mc,
        mats,
        buckets,
        new THREE.Vector3(px + segX - half * 0.44, py + ph - 0.28, pz + side * (half + 0.18)),
        new THREE.Vector3(px + segX + half * 0.44, py + ph - 0.28, pz + side * (half + 0.18)),
        0.26,
        11,
        false,
      );
    }
    // Left & right bays (along Z)
    for (const segZ of [-half * 0.5, half * 0.5]) {
      mc.add(
        createCuspedArchPanel(half, 0.92, 1.56, 0.78, 0.24, 5),
        mats.ivoryPlaster,
        composeMatrix(px + side * half, archTopY, pz + segZ, 0, Math.PI * 0.5, 0),
      );
      addMarigoldGarland(
        mc,
        mats,
        buckets,
        new THREE.Vector3(px + side * (half + 0.18), py + ph - 0.28, pz + segZ - half * 0.44),
        new THREE.Vector3(px + side * (half + 0.18), py + ph - 0.28, pz + segZ + half * 0.44),
        0.26,
        11,
        false,
      );
    }
  }

  // Deep overhanging slanted sandstone Chhajja eaves
  const roofY = py + ph;
  mc.addBox(5.15, 0.28, 5.15, px, roofY + 0.14, pz, mats.friezeBand, 0);
  mc.addBox(5.85, 0.14, 5.85, px, roofY + 0.34, pz, mats.sandstoneDark, 0.04);
  mc.addBox(4.85, 0.32, 4.85, px, roofY + 0.54, pz, mats.sandstoneTrim, 0.04);

  // Corner miniature roof lotus finials
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mc.add(
        createLotusDomeGeometry(0.42, 0.72, 12),
        mats.sandstoneCarved,
        composeMatrix(px + sx * 2.05, roofY + 0.68, pz + sz * 2.05),
      );
      mc.add(new THREE.SphereGeometry(0.08, 7, 5), mats.brass, composeMatrix(px + sx * 2.05, roofY + 1.46, pz + sz * 2.05));
    }
  }

  // Octagonal drum + fluted lotus onion dome
  mc.addCyl(1.78, 1.88, 0.48, 8, px, roofY + 0.92, pz, mats.tealPaint);
  mc.addCyl(1.86, 1.86, 0.12, 8, px, roofY + 1.18, pz, mats.vermilion);
  mc.add(createLotusDomeGeometry(1.78, 2.25, 18), mats.ivoryPlaster, composeMatrix(px, roofY + 1.2, pz));
  // Inverted brass lotus cap, Kalasha & waving pennant
  mc.addCyl(0.24, 0.52, 0.18, 12, px, roofY + 3.45, pz, mats.brass);
  addKalashaPot(mc, mats, px, roofY + 3.52, pz, 0.95, false);
  const mastTop = roofY + 4.48;
  mc.addCyl(0.025, 0.036, 0.58, 6, px, roofY + 4.19, pz, mats.bronzeDark);
  const pavFlag = createAnimatedFlag(0.95, 0.44, mats.vermilion, 4.1, 0.1);
  pavFlag.mesh.position.set(px, mastTop - 0.18, pz);
  parent.add(pavFlag.mesh);
  flags.push(pavFlag);

  // Hanging warm emissive brass temple lantern suspended inside the pavilion center
  mc.addCyl(0.022, 0.022, 0.85, 5, px, roofY - 0.35, pz, mats.bronzeDark);
  mc.addCyl(0.22, 0.17, 0.44, 8, px, roofY - 0.92, pz, mats.lanternGlow, 0, 0, 0, {
    castShadow: false,
    receiveShadow: false,
  });
  mc.addCyl(0.32, 0.06, 0.14, 8, px, roofY - 0.68, pz, mats.brass);
  mc.addCyl(0.12, 0.24, 0.08, 8, px, roofY - 1.16, pz, mats.brass);

  // Pavilion interior offerings: bamboo daura basket & brass kalash
  addDauraBasket(mc, mats, buckets, px - 0.55, 0.5, pz + 0.55, 0.92, true);
  addKalashaPot(mc, mats, px + 0.72, 0.5, pz - 0.45, 0.95, true);
  // Corner rim diyas on pavilion plinth
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      buckets.diyas.push({ x: px + sx * 2.42, y: 0.47, z: pz + sz * 2.42, scale: 0.9, phase: sx * 2.1 + sz * 1.4 });
    }
  }
}

/**
 * Builds the sandstone ghat courtyard paving, varied flagstone inlays, back scalloped
 * parapet wall, lotus rangoli mandala, stepped riverfront stairs with coping slab
 * variation, and layered waterline staining descending to water (z=8..10.35).
 */
function buildTerrainAndSteps(
  mc: MeshCollector,
  mats: GhatMaterials,
  extra: ExtraGhatMaterials,
  buckets: BlossomBuckets,
): void {
  const slabRng = makeRng(441188);

  // Subtle chamfered courtyard base slab at y=0 (never z-fights ground plane)
  addTiledBox(mc, 26.0, 0.28, 18.0, 0, -0.14, -1.0, mats.sandstoneDark, 3.6, 1.2, 3.6);
  // Tactile multi-toned sandstone flagstone courtyard bays (world-scaled UVs!)
  addTiledBox(mc, 25.2, 0.028, 17.4, 0, 0.014, -1.0, extra.courtyardSlabs, 4.2, 1.0, 4.35, {
    castShadow: false,
    receiveShadow: true,
  });

  // Low-relief varied individual sandstone courtyard flagstones in open side zones
  // (folded into existing sandstone buckets = 0 extra draw calls!)
  const slabMats = [mats.sandstoneMain, mats.sandstoneTrim, mats.sandstoneCarved, mats.sandstoneDark];
  const addAccentSlab = (
    sx: number,
    sz: number,
    sw: number,
    sd: number,
    matIdx: number,
  ): void => {
    const sh = 0.01 + slabRng() * 0.008;
    addTiledBox(mc, sw, sh, sd, sx, 0.028 + sh * 0.5, sz, slabMats[matIdx % slabMats.length]!, 2.4, 1.0, 2.4, {
      castShadow: false,
      receiveShadow: true,
    });
  };
  // East courtyard apron slabs around pavilion approach
  const courtyardPatches: Array<[number, number, number, number]> = [
    [-10.6, 3.6, 1.8, 1.15],
    [-8.6, 4.3, 1.45, 0.95],
    [-7.1, 2.4, 1.9, 1.1],
    [-5.8, 5.4, 1.55, 1.05],
    [-9.8, 1.4, 1.65, 1.1],
    [-6.6, -0.8, 1.5, 1.0],
    [-4.8, 3.8, 1.25, 0.9],
    [-8.0, 6.2, 1.6, 0.85],
    [2.4, 5.6, 1.7, 1.0],
    [3.15, 3.2, 1.2, 0.9],
    [4.4, 6.0, 1.55, 0.88],
    [2.8, 1.1, 1.5, 1.05],
    [9.9, 6.1, 1.7, 0.92],
    [10.8, 2.2, 1.35, 1.15],
    [10.3, -1.8, 1.6, 1.2],
    [7.2, -3.2, 1.8, 1.05],
    [4.8, -2.5, 1.45, 0.95],
    [9.6, -4.4, 1.35, 1.0],
  ];
  for (let i = 0; i < courtyardPatches.length; i++) {
    const [cx, cz, cw, cd] = courtyardPatches[i]!;
    addAccentSlab(cx, cz, cw, cd, i + Math.floor(slabRng() * 2));
  }

  // Ceremonial central runner pavement from temple stairs straight to the Ganga steps
  addTiledBox(mc, 5.2, 0.04, 5.2, -1.1, 0.02, 5.2, mats.sandstoneTrim, 2.6, 1.0, 2.6, {
    castShadow: false,
    receiveShadow: true,
  });
  // Individual border coping stones framing the ceremonial ivory rangoli apron
  for (let bx = -1; bx <= 1; bx++) {
    const offX = bx * 1.62;
    addTiledBox(
      mc,
      1.52,
      0.016,
      0.32,
      -1.1 + offX,
      0.042,
      2.72,
      bx === 0 ? mats.sandstoneCarved : mats.sandstoneDark,
      2.0,
      1.0,
      1.0,
      { castShadow: false, receiveShadow: true },
    );
    addTiledBox(
      mc,
      1.52,
      0.016,
      0.32,
      -1.1 + offX,
      0.042,
      7.48,
      bx === 0 ? mats.sandstoneDark : mats.sandstoneCarved,
      2.0,
      1.0,
      1.0,
      { castShadow: false, receiveShadow: true },
    );
  }
  mc.addBox(4.3, 0.044, 4.5, -1.1, 0.022, 5.1, mats.ivoryPlaster, 0, 0, 0, 0, {
    castShadow: false,
    receiveShadow: true,
  });
  // Painted lotus Rangoli / Alpana mandala centered on the ceremonial apron
  mc.addCyl(1.75, 1.75, 0.022, 32, -1.1, 0.045, 5.1, mats.rangoliFloor, 0, 0, 0, {
    castShadow: false,
    receiveShadow: true,
  });
  // Ring of 8 glowing diyas encircling the lotus rangoli
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    buckets.diyas.push({
      x: -1.1 + Math.cos(a) * 1.92,
      y: 0.046,
      z: 5.1 + Math.sin(a) * 1.92,
      scale: 0.85,
      phase: a * 1.9,
    });
  }

  // Side accent walkways framing courtyard (world-scaled ashlar courses)
  addTiledBox(mc, 25.6, 0.048, 0.42, 0, 0.024, 7.62, mats.sandstoneDark, 3.0, 1.0, 1.0);
  mc.addBox(25.6, 0.024, 0.14, 0, 0.046, 7.36, mats.friezeBand, 0);

  // --- Sandstone Stepped Ghats descending cleanly to water (z=8..10.35, y=0..-0.74) ---
  // Water is at y = -0.55 from z = 8 onwards.
  const steps: Array<{ z: number; topY: number; depth: number; mat: THREE.Material }> = [
    { z: 8.0, topY: 0.0, depth: 0.44, mat: mats.sandstoneTrim },
    { z: 8.42, topY: -0.14, depth: 0.44, mat: mats.sandstoneMain },
    { z: 8.84, topY: -0.28, depth: 0.44, mat: mats.sandstoneCarved },
    { z: 9.26, topY: -0.42, depth: 0.44, mat: mats.sandstoneDark },
    // Waterline step (dark wet algae patina right at y=-0.55!)
    { z: 9.68, topY: -0.56, depth: 0.46, mat: mats.sandstoneWet },
    { z: 10.14, topY: -0.74, depth: 0.5, mat: mats.sandstoneWet },
  ];
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i]!;
    const h = st.topY + 1.15;
    addTiledBox(mc, 25.9, h, st.depth, 0, st.topY - h * 0.5, st.z, st.mat, 3.4, 0.72, 1.1);

    // Individual varied sandstone coping slabs along the 3 riverfront bays (dry steps 0..3)
    if (i <= 3) {
      const baySpans: Array<[number, number]> = [
        [-11.55, -4.75],
        [-3.55, 3.55],
        [4.75, 11.55],
      ];
      for (const [bStart, bEnd] of baySpans) {
        let cx = bStart;
        while (cx < bEnd - 0.15) {
          const sw = Math.min(bEnd - cx, 1.25 + slabRng() * 1.15);
          const midX = cx + sw * 0.5;
          const jZ = (slabRng() - 0.5) * 0.016;
          // Alternate subtly between buff, warm, carved, and weathered sandstone tones
          const pick = Math.floor(slabRng() * (i >= 2 ? 4 : 3));
          const slabMat =
            i === 3 && slabRng() > 0.45 ? mats.sandstoneDark : slabMats[pick]!;
          addTiledBox(
            mc,
            sw - 0.025,
            0.056,
            st.depth + 0.045,
            midX,
            st.topY - 0.02,
            st.z + 0.02 + jZ,
            slabMat,
            2.6,
            0.5,
            0.9,
          );
          cx += sw;
        }
      }
    }
  }

  // Layered waterline staining decals along lower step risers, treads & wet splash edge
  const addStainPlane = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    tileX: number,
  ): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes['uv'] as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) {
      uv.setX(k, uv.getX(k) * tileX);
    }
    uv.needsUpdate = true;
    mc.add(geo, extra.waterlineStain, composeMatrix(x, y, z, rx, ry, 0), {
      castShadow: false,
      receiveShadow: true,
    });
  };

  // Vertical damp/algae/silt tide bands clinging to step risers above water
  addStainPlane(25.8, 0.24, 0, -0.56, 9.68 + 0.236, 0, 0, 3.2);
  addStainPlane(25.8, 0.19, 0, -0.455, 9.26 + 0.232, 0, 0, 3.4);
  addStainPlane(25.8, 0.16, 0, -0.32, 8.84 + 0.23, 0, 0, 3.0);
  // Horizontal damp tread aprons tapering inland from Ganga waterline (v=0 river +Z -> v=1 dry -Z)
  addStainPlane(25.8, 0.44, 0, -0.41, 9.26 + 0.015, -Math.PI * 0.5, 0, 3.2);
  addStainPlane(25.8, 0.34, 0, -0.27, 8.84 + 0.06, -Math.PI * 0.5, 0, 2.8);
  // Soft splash-damp patches near central bathing steps where pilgrims step up wet
  addStainPlane(6.8, 0.42, -0.6, 0.052, 7.62, -Math.PI * 0.5, 0, 1.3);
  addStainPlane(4.2, 0.36, 5.4, 0.052, 7.62, -Math.PI * 0.5, 0, 0.9);

  // Carved Cheek Piers (dhala) dividing the riverfront into 3 ceremonial bays
  const pierXs = [-12.15, -4.15, 4.15, 12.15];
  for (const px of pierXs) {
    addTiledBox(mc, 1.1, 0.62, 1.35, px, 0.31, 7.65, mats.sandstoneDark, 1.6, 0.9, 1.6);
    addTiledBox(mc, 0.95, 0.14, 1.2, px, 0.66, 7.65, mats.sandstoneTrim, 1.6, 0.8, 1.6);
    // Sloping stone ramp descending past the steps into water
    mc.addBox(0.88, 0.95, 2.55, px, -0.25, 9.05, mats.sandstoneDark, 0.03, 0, 0.28);
    mc.addBox(0.82, 0.45, 0.55, px, -0.45, 10.15, mats.sandstoneWet, 0.03);
    // Waterline algae & silt stain wrapping pier ramp flanks & river nose
    addStainPlane(1.75, 0.52, px - 0.455, -0.34, 9.45, 0, -Math.PI * 0.5, 0.65);
    addStainPlane(1.75, 0.52, px + 0.455, -0.34, 9.45, 0, Math.PI * 0.5, 0.65);
    addStainPlane(0.86, 0.42, px, -0.38, 10.43, 0, 0, 0.45);
    // Ornate heritage brass lamp post seated atop every pier!
    addBrassLampPost(mc, mats, px, 0.72, 7.6, 3.1, 0.96);
  }

  // Back scalloped parapet wall framing the rear edge (z=-9.15)
  addTiledBox(mc, 25.6, 0.35, 0.75, 0, 0.175, -9.15, mats.sandstoneDark, 3.2, 1.0, 1.4);
  addTiledBox(mc, 25.4, 1.25, 0.52, 0, 0.95, -9.15, mats.sandstoneCarved, 3.2, 1.2, 1.2);
  addTiledBox(mc, 25.6, 0.18, 0.68, 0, 1.62, -9.15, mats.sandstoneTrim, 3.0, 0.8, 1.2);
  // Teal frieze accent along parapet
  mc.addBox(25.48, 0.16, 0.58, 0, 1.38, -9.15, mats.friezeBand, 0);
  // Repeating merlon finials & warm wall-niche diyas along back wall
  for (let x = -11.5; x <= 11.5; x += 2.3) {
    mc.addBox(0.55, 0.32, 0.55, x, 1.84, -9.15, mats.sandstoneDark, 0.04);
    mc.add(new THREE.SphereGeometry(0.14, 8, 6), mats.brass, composeMatrix(x, 2.08, -9.15));
    // Skip niche diyas directly behind the main temple
    if (Math.abs(x + 1.1) > 4.2) {
      mc.addBox(0.68, 0.65, 0.16, x + 1.15, 0.85, -8.88, mats.plumRecess, 0);
      buckets.diyas.push({ x: x + 1.15, y: 0.54, z: -8.78, scale: 0.82, phase: x * 0.9 });
    }
  }

  // Low decorative wing walls enclosing left & right rear edges
  for (const sx of [-1, 1]) {
    addTiledBox(mc, 0.58, 1.08, 15.8, sx * 12.6, 0.54, -1.2, mats.sandstoneCarved, 1.2, 1.1, 3.2);
    addTiledBox(mc, 0.7, 0.14, 15.9, sx * 12.6, 1.12, -1.2, mats.sandstoneTrim, 1.2, 0.8, 3.0);
    for (let z = -7.0; z <= 5.5; z += 3.1) {
      buckets.diyas.push({ x: sx * 12.56, y: 1.2, z, scale: 0.85, phase: z * 0.8 + sx });
    }
  }

  // Riverfront ceremonial bamboo/brass Toran arch poles framing the central steps + side festoons
  const poleXs = [-4.15, 4.15];
  for (const px of poleXs) {
    mc.addCyl(0.06, 0.075, 4.05, 8, px, 2.02, 7.05, mats.bamboo);
    mc.addCyl(0.095, 0.095, 0.12, 8, px, 1.1, 7.05, mats.vermilion);
    mc.addCyl(0.095, 0.095, 0.12, 8, px, 2.6, 7.05, mats.tealPaint);
    mc.add(new THREE.SphereGeometry(0.11, 8, 6), mats.brass, composeMatrix(px, 4.12, 7.05));
  }
  // Grand overhead marigold arch garland spanning central steps
  addMarigoldGarland(
    mc,
    mats,
    buckets,
    new THREE.Vector3(-4.15, 3.85, 7.05),
    new THREE.Vector3(4.15, 3.85, 7.05),
    0.78,
    35,
    true,
  );
  // Swooping side garlands linking central toran poles out to flanking pier posts
  addMarigoldGarland(
    mc,
    mats,
    buckets,
    new THREE.Vector3(-12.15, 3.35, 7.6),
    new THREE.Vector3(-4.15, 3.7, 7.05),
    0.65,
    29,
    false,
  );
  addMarigoldGarland(
    mc,
    mats,
    buckets,
    new THREE.Vector3(4.15, 3.7, 7.05),
    new THREE.Vector3(12.15, 3.35, 7.6),
    0.65,
    29,
    false,
  );
}

/**
 * Places Chhath Puja devotees, bamboo dauras, tied sugarcane mandaps, and rows of glowing step diyas.
 */
function populateChhathLife(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
): void {
  const rng = makeRng(202611);

  // --- Hundreds of glowing clay diyas lining EVERY sandstone ghat step ---
  const stepLines: Array<[number, number, number]> = [
    [8.12, 0.01, 0.85],
    [8.54, -0.13, 0.92],
    [8.96, -0.27, 1.05],
    [9.38, -0.41, 1.15],
  ];
  for (let row = 0; row < stepLines.length; row++) {
    const [sz, sy, spacing] = stepLines[row]!;
    for (let x = -11.4; x <= 11.4; x += spacing) {
      // Leave clean gaps at cheek piers
      if (Math.abs(Math.abs(x) - 4.15) < 0.72) continue;
      const jitterX = (rng() - 0.5) * 0.14;
      const jitterZ = (rng() - 0.5) * 0.06;
      buckets.diyas.push({
        x: x + jitterX,
        y: sy,
        z: sz + jitterZ,
        scale: 0.76 + rng() * 0.28,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  // --- Tied Sugarcane (Ganna) ceremonial mandap bundles ---
  const caneSpots: Array<[number, number, number, number]> = [
    [-2.75, 0.02, 7.35, 3.05],
    [1.15, 0.02, 7.3, 2.9],
    [-7.35, 0.02, 7.35, 2.75],
    [8.15, 0.02, 7.2, 2.85],
    [-9.9, 0.02, 4.9, 2.55],
  ];
  for (let i = 0; i < caneSpots.length; i++) {
    const [cx, cy, cz, ch] = caneSpots[i]!;
    addSugarcaneBundle(mc, mats, cx, cy, cz, ch, 5, i * 0.6);
  }

  // --- Woven bamboo Daura offering baskets & Brass Kalash pots ---
  addDauraBasket(mc, mats, buckets, -1.95, 0.02, 7.15, 1.05, true);
  addDauraBasket(mc, mats, buckets, -0.35, 0.02, 7.2, 0.92, true);
  addDauraBasket(mc, mats, buckets, -6.5, 0.02, 6.85, 0.95, true);
  addDauraBasket(mc, mats, buckets, 7.45, 0.02, 6.7, 1.0, true);
  addDauraBasket(mc, mats, buckets, 2.15, 0.02, 3.85, 0.88, true);
  addDauraBasket(mc, mats, buckets, -4.45, 0.02, 3.15, 0.9, true);

  addKalashaPot(mc, mats, -3.2, 0.02, 6.95, 0.92, true);
  addKalashaPot(mc, mats, 1.75, 0.02, 6.95, 0.88, true);
  addKalashaPot(mc, mats, -5.8, 0.02, 6.95, 0.85, false);

  // --- Handcrafted Devotees in vivid Bihar festival saris (facing river +Z for Sandhya Arghya!) ---
  // Standing ankle/calf-deep along the lowest steps offering raised bamboo soops
  addDevotee(mc, mats, buckets, -2.55, -0.42, 9.28, 0.08, mats.vermilion, mats.turmericYellow, 'soop', 0.98);
  addDevotee(mc, mats, buckets, -1.05, -0.56, 9.52, -0.05, mats.raniMagenta, mats.ivoryCloth, 'soop', 1.02);
  addDevotee(mc, mats, buckets, 0.45, -0.42, 9.3, 0.04, mats.marigoldOrange, mats.maroon, 'soop', 0.96);
  addDevotee(mc, mats, buckets, 2.05, -0.56, 9.5, -0.1, mats.tealPaint, mats.turmericYellow, 'soop', 0.98);
  addDevotee(mc, mats, buckets, -6.9, -0.42, 9.28, 0.14, mats.roseCoral, mats.crimson, 'soop', 0.95);
  addDevotee(mc, mats, buckets, -8.35, -0.42, 9.24, 0.06, mats.turmericYellow, mats.vermilion, 'namaskar', 0.96);
  addDevotee(mc, mats, buckets, 7.25, -0.42, 9.22, -0.12, mats.plumSari, mats.marigoldOrange, 'soop', 0.96);
  addDevotee(mc, mats, buckets, 8.75, -0.42, 9.28, -0.06, mats.crimson, mats.ivoryCloth, 'namaskar', 0.94);

  // Mid-courtyard & stair storytelling vignettes
  addDevotee(mc, mats, buckets, -1.1, 0.02, 2.95, 0.12, mats.saffronCloth, mats.tealPaint, 'kurta', 1.04); // Carrying daura overhead!
  addDevotee(mc, mats, buckets, -2.1, 0.02, 3.65, 0.35, mats.tealBright, mats.vermilion, 'daura', 0.94);
  addDevotee(mc, mats, buckets, -2.95, 0.02, 5.15, 1.35, mats.raniMagenta, mats.turmericYellow, 'kneel', 0.95); // Lighting rangoli diyas
  addDevotee(mc, mats, buckets, 0.85, 0.02, 5.2, -1.2, mats.vermilion, mats.ivoryCloth, 'kneel', 0.92);
  addDevotee(mc, mats, buckets, 2.65, 0.02, 4.45, -0.35, mats.maroon, mats.marigoldOrange, 'namaskar', 0.96);
  addDevotee(mc, mats, buckets, 5.95, 0.5, 2.35, 0.85, mats.roseCoral, mats.tealPaint, 'namaskar', 0.94); // Inside pavilion
  addDevotee(mc, mats, buckets, 7.55, 0.5, 1.65, -0.45, mats.ivoryCloth, mats.vermilion, 'kneel', 0.92);
  addDevotee(mc, mats, buckets, 4.85, -0.14, 8.42, 0.35, mats.turmericYellow, mats.raniMagenta, 'namaskar', 0.94); // Watching moored boat

  // Twin sacred Peepal trees framing rear corners on octagonal chabutra planters
  addSacredTree(mc, mats, buckets, -10.75, 0, -7.25, 0.94);
  addSacredTree(mc, mats, buckets, 10.55, 0, -7.15, 0.98);
}

/**
 * Builds instanced layers for diyas, animated flickering flames, warm diya light pools,
 * grounded plum contact shadows, floating Ganga river diyas + shimmer reflections,
 * marigold blossoms, mango leaves, and subtle rising incense wisps.
 */
function buildInstancedLayers(
  parent: THREE.Group,
  mats: GhatMaterials,
  extra: ExtraGhatMaterials,
  buckets: BlossomBuckets,
): {
  update: (time: number) => void;
} {
  const rng = makeRng(987654);

  // --- 1. Static Clay Diya Bowls ---
  const diyaCount = buckets.diyas.length;
  const diyaBowlGeo = new THREE.CylinderGeometry(0.088, 0.052, 0.052, 9);
  const diyaBowls = new THREE.InstancedMesh(diyaBowlGeo, mats.clay, diyaCount);
  diyaBowls.name = 'ghat-diya-bowls';
  diyaBowls.castShadow = false;
  diyaBowls.receiveShadow = true;

  const flameOuterGeo = new THREE.ConeGeometry(0.044, 0.165, 6);
  flameOuterGeo.translate(0, 0.07, 0);
  const flameOuter = new THREE.InstancedMesh(flameOuterGeo, mats.flameOuter, diyaCount);
  flameOuter.name = 'ghat-diya-flames-outer';
  flameOuter.castShadow = false;
  flameOuter.receiveShadow = false;

  const flameCoreGeo = new THREE.ConeGeometry(0.025, 0.11, 5);
  flameCoreGeo.translate(0, 0.052, 0);
  const flameCore = new THREE.InstancedMesh(flameCoreGeo, mats.flameCore, diyaCount);
  flameCore.name = 'ghat-diya-flames-core';
  flameCore.castShadow = false;
  flameCore.receiveShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < diyaCount; i++) {
    const d = buckets.diyas[i]!;
    dummy.position.set(d.x, d.y + 0.026 * d.scale, d.z);
    dummy.rotation.set(0, d.phase, 0);
    dummy.scale.setScalar(d.scale);
    dummy.updateMatrix();
    diyaBowls.setMatrixAt(i, dummy.matrix);

    dummy.position.set(d.x, d.y + 0.045 * d.scale, d.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    flameOuter.setMatrixAt(i, dummy.matrix);
    flameCore.setMatrixAt(i, dummy.matrix);
  }
  diyaBowls.instanceMatrix.needsUpdate = true;
  flameOuter.instanceMatrix.needsUpdate = true;
  flameCore.instanceMatrix.needsUpdate = true;
  parent.add(diyaBowls, flameOuter, flameCore);

  // --- 1b. Warm Amber Diya & Sanctum Light Pools (1 draw call, AdditiveBlending) ---
  const accentPools: AccentLightPool[] = [
    // Main temple doorway & mandapa floor spill
    { x: -1.1, y: 0.975, z: -0.5, rx: 3.1, rz: 2.8, opacity: 0.72, phase: 0.5 },
    { x: -1.1, y: 0.055, z: 2.85, rx: 2.5, rz: 1.75, opacity: 0.44, phase: 1.4 },
    // Flanking left shrine glowing doorway spill
    { x: -8.65, y: 0.745, z: -2.4, rx: 1.8, rz: 1.5, opacity: 0.56, phase: 2.3 },
    // Chhatri pavilion hanging brass lantern pool illuminating vermilion rug
    { x: 6.85, y: 0.515, z: 2.0, rx: 2.9, rz: 2.9, opacity: 0.68, phase: 3.1 },
    // Soft warm glow beneath each pier heritage brass lamp post
    { x: -12.15, y: 0.052, z: 6.85, rx: 1.8, rz: 1.5, opacity: 0.36, phase: 0.9 },
    { x: -4.15, y: 0.052, z: 6.85, rx: 1.9, rz: 1.6, opacity: 0.38, phase: 2.0 },
    { x: 4.15, y: 0.052, z: 6.85, rx: 1.9, rz: 1.6, opacity: 0.38, phase: 3.4 },
    { x: 12.15, y: 0.052, z: 6.85, rx: 1.8, rz: 1.5, opacity: 0.36, phase: 4.5 },
  ];

  const decalGeo = new THREE.PlaneGeometry(1, 1);
  decalGeo.rotateX(-Math.PI * 0.5);

  const totalPoolCount = diyaCount + accentPools.length;
  const diyaPools = new THREE.InstancedMesh(decalGeo, extra.diyaPool, totalPoolCount);
  diyaPools.name = 'ghat-diya-pools';
  diyaPools.renderOrder = 1;
  diyaPools.castShadow = false;
  diyaPools.receiveShadow = false;
  diyaPools.frustumCulled = false;

  const poolColor = new THREE.Color();
  const diyaPoolRadii: Array<{ rx: number; rz: number; baseGain: number }> = [];
  for (let i = 0; i < diyaCount; i++) {
    const d = buckets.diyas[i]!;
    // Keep pools tighter along narrow step treads & wall ledges so glow hugs stone cleanly
    const onStep = d.z > 7.9;
    const onLedge = d.y > 0.42;
    const rx = onStep ? 0.68 * d.scale : onLedge ? 0.56 * d.scale : 0.96 * d.scale;
    const rz = onStep ? 0.42 * d.scale : onLedge ? 0.42 * d.scale : 0.94 * d.scale;
    const baseGain = onStep ? 0.46 : onLedge ? 0.56 : 0.72;
    diyaPoolRadii.push({ rx, rz, baseGain });

    dummy.position.set(d.x, d.y + 0.006, d.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(rx, 1, rz);
    dummy.updateMatrix();
    diyaPools.setMatrixAt(i, dummy.matrix);
    poolColor.setRGB(baseGain, baseGain * 0.72, baseGain * 0.34);
    diyaPools.setColorAt(i, poolColor);
  }
  for (let j = 0; j < accentPools.length; j++) {
    const ap = accentPools[j]!;
    const idx = diyaCount + j;
    dummy.position.set(ap.x, ap.y, ap.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(ap.rx, 1, ap.rz);
    dummy.updateMatrix();
    diyaPools.setMatrixAt(idx, dummy.matrix);
    poolColor.setRGB(ap.opacity, ap.opacity * 0.74, ap.opacity * 0.36);
    diyaPools.setColorAt(idx, poolColor);
  }
  diyaPools.instanceMatrix.needsUpdate = true;
  if (diyaPools.instanceColor) diyaPools.instanceColor.needsUpdate = true;
  parent.add(diyaPools);

  // --- 1c. Grounded Warm-Plum Contact Shadows (1 draw call, NormalBlending) ---
  const shadowStamps: ShadowStamp[] = [
    // Devotees standing/kneeling across steps & courtyard
    { x: -2.55, y: -0.415, z: 9.28, rx: 0.62, rz: 0.4, opacity: 0.55 },
    { x: -1.05, y: -0.555, z: 9.52, rx: 0.64, rz: 0.42, opacity: 0.5 },
    { x: 0.45, y: -0.415, z: 9.3, rx: 0.62, rz: 0.4, opacity: 0.55 },
    { x: 2.05, y: -0.555, z: 9.5, rx: 0.64, rz: 0.42, opacity: 0.5 },
    { x: -6.9, y: -0.415, z: 9.28, rx: 0.6, rz: 0.38, opacity: 0.55 },
    { x: -8.35, y: -0.415, z: 9.24, rx: 0.6, rz: 0.38, opacity: 0.55 },
    { x: 7.25, y: -0.415, z: 9.22, rx: 0.6, rz: 0.38, opacity: 0.55 },
    { x: 8.75, y: -0.415, z: 9.28, rx: 0.6, rz: 0.38, opacity: 0.55 },
    { x: -1.1, y: 0.048, z: 2.95, rx: 0.72, rz: 0.58, opacity: 0.65 },
    { x: -2.1, y: 0.048, z: 3.65, rx: 0.68, rz: 0.56, opacity: 0.65 },
    { x: -2.95, y: 0.048, z: 5.15, rx: 0.76, rz: 0.66, opacity: 0.62 },
    { x: 0.85, y: 0.048, z: 5.2, rx: 0.74, rz: 0.64, opacity: 0.62 },
    { x: 2.65, y: 0.036, z: 4.45, rx: 0.66, rz: 0.54, opacity: 0.62 },
    { x: 5.95, y: 0.512, z: 2.35, rx: 0.64, rz: 0.54, opacity: 0.56 },
    { x: 7.55, y: 0.512, z: 1.65, rx: 0.72, rz: 0.62, opacity: 0.56 },
    { x: 4.85, y: -0.134, z: 8.42, rx: 0.6, rz: 0.38, opacity: 0.58 },
    // Daura baskets & brass kalasha pots
    { x: -1.95, y: 0.036, z: 7.15, rx: 0.88, rz: 0.82, opacity: 0.66 },
    { x: -0.35, y: 0.036, z: 7.2, rx: 0.82, rz: 0.76, opacity: 0.66 },
    { x: -6.5, y: 0.036, z: 6.85, rx: 0.86, rz: 0.8, opacity: 0.64 },
    { x: 7.45, y: 0.036, z: 6.7, rx: 0.88, rz: 0.82, opacity: 0.64 },
    { x: 2.15, y: 0.036, z: 3.85, rx: 0.78, rz: 0.74, opacity: 0.62 },
    { x: -4.45, y: 0.036, z: 3.15, rx: 0.8, rz: 0.76, opacity: 0.62 },
    { x: -3.2, y: 0.036, z: 6.95, rx: 0.52, rz: 0.5, opacity: 0.62 },
    { x: 1.75, y: 0.036, z: 6.95, rx: 0.5, rz: 0.48, opacity: 0.62 },
    { x: -5.8, y: 0.036, z: 6.95, rx: 0.48, rz: 0.46, opacity: 0.62 },
    // Twin deep stambhas, sugarcane mandaps, pier lamps & sacred tree planters
    { x: -3.65, y: 0.036, z: 2.55, rx: 0.92, rz: 0.88, opacity: 0.68 },
    { x: 1.45, y: 0.036, z: 2.55, rx: 0.92, rz: 0.88, opacity: 0.68 },
    { x: -2.75, y: 0.036, z: 7.35, rx: 0.75, rz: 0.72, opacity: 0.58 },
    { x: 1.15, y: 0.036, z: 7.3, rx: 0.72, rz: 0.7, opacity: 0.58 },
    { x: -7.35, y: 0.036, z: 7.35, rx: 0.72, rz: 0.68, opacity: 0.58 },
    { x: 8.15, y: 0.036, z: 7.2, rx: 0.72, rz: 0.68, opacity: 0.58 },
    { x: -9.9, y: 0.036, z: 4.9, rx: 0.72, rz: 0.68, opacity: 0.58 },
    { x: -10.75, y: 0.034, z: -7.25, rx: 3.1, rz: 2.9, opacity: 0.62 },
    { x: 10.55, y: 0.034, z: -7.15, rx: 3.2, rz: 3.0, opacity: 0.62 },
    // Soft grounded boat shadow sitting cleanly on Ganga water (y=-0.55)
    { x: 5.4, y: -0.542, z: 11.7, rx: 5.9, rz: 2.25, rotY: -0.22, opacity: 0.62 },
  ];

  const totalShadowCount = diyaCount + shadowStamps.length;
  const contactShadows = new THREE.InstancedMesh(decalGeo, extra.contactShadow, totalShadowCount);
  contactShadows.name = 'ghat-contact-shadows';
  contactShadows.renderOrder = 1;
  contactShadows.castShadow = false;
  contactShadows.receiveShadow = false;
  // Keep NormalBlending instances untinted (no setColorAt) so shadows stay soft warm-plum instead of darkening
  for (let i = 0; i < diyaCount; i++) {
    const d = buckets.diyas[i]!;
    dummy.position.set(d.x, d.y + 0.002, d.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.26 * d.scale, 1, 0.24 * d.scale);
    dummy.updateMatrix();
    contactShadows.setMatrixAt(i, dummy.matrix);
  }
  for (let j = 0; j < shadowStamps.length; j++) {
    const s = shadowStamps[j]!;
    const idx = diyaCount + j;
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.rotY ?? 0, 0);
    const scaleBias = s.opacity !== undefined ? 0.85 + s.opacity * 0.24 : 1.0;
    dummy.scale.set(s.rx * scaleBias, 1, s.rz * scaleBias);
    dummy.updateMatrix();
    contactShadows.setMatrixAt(idx, dummy.matrix);
  }
  contactShadows.instanceMatrix.needsUpdate = true;
  parent.add(contactShadows);

  // --- 2. Floating River Diyas + Shimmering Water Light Pools (y=-0.55) ---
  const floaters: FloatingDiya[] = [];
  for (let i = 0; i < 24; i++) {
    const fx = -11.2 + (i / 23) * 21.6 + (rng() - 0.5) * 0.9;
    // Keep clear of boat hull footprint around x=[2.5..8.5], z=[10.5..12.8]
    let fz = 10.7 + rng() * 2.7;
    if (fx > 2.2 && fx < 8.6 && fz > 10.5 && fz < 13.15) {
      fz = 13.2 + rng() * 0.35;
    }
    floaters.push({
      baseX: fx,
      baseZ: fz,
      driftAmpX: 0.16 + rng() * 0.22,
      driftAmpZ: 0.08 + rng() * 0.14,
      speed: 0.55 + rng() * 0.65,
      phase: rng() * Math.PI * 2,
      scale: 0.95 + rng() * 0.35,
    });
  }
  const fCount = floaters.length;
  const leafBaseGeo = new THREE.CylinderGeometry(0.18, 0.15, 0.024, 7);
  const fLeaf = new THREE.InstancedMesh(leafBaseGeo, mats.leafDark, fCount);
  fLeaf.name = 'ghat-floating-leaves';
  const fBowl = new THREE.InstancedMesh(diyaBowlGeo, mats.clay, fCount);
  fBowl.name = 'ghat-floating-bowls';
  const fFlame = new THREE.InstancedMesh(flameCoreGeo, mats.flameCore, fCount);
  fFlame.name = 'ghat-floating-flames';
  const fPool = new THREE.InstancedMesh(decalGeo, extra.floatingPool, fCount);
  fPool.name = 'ghat-floating-diya-pools';
  fPool.renderOrder = 1;
  fPool.frustumCulled = false;
  fLeaf.castShadow = false;
  fBowl.castShadow = false;
  fFlame.castShadow = false;
  fPool.castShadow = false;
  parent.add(fLeaf, fBowl, fFlame, fPool);

  // --- 3. Instanced Marigold Garland Blossoms & Mango Leaves ---
  const blossomGeo = new THREE.IcosahedronGeometry(0.082, 0);
  const addBlossoms = (list: THREE.Vector3[], mat: THREE.Material, name: string) => {
    if (list.length === 0) return;
    const im = new THREE.InstancedMesh(blossomGeo, mat, list.length);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = true;
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      const s = 0.88 + ((i * 37) % 10) * 0.032;
      dummy.position.copy(p);
      dummy.rotation.set(i * 0.4, i * 0.9, i * 0.25);
      dummy.scale.set(s, s * 0.92, s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    parent.add(im);
  };
  addBlossoms(buckets.orange, mats.marigoldOrange, 'ghat-marigold-orange');
  addBlossoms(buckets.yellow, mats.turmericYellow, 'ghat-marigold-yellow');
  addBlossoms(buckets.vermilion, mats.vermilion, 'ghat-marigold-vermilion');

  if (buckets.leaves.length > 0) {
    const leafGeo = new THREE.ConeGeometry(0.052, 0.22, 4);
    leafGeo.scale(1, 1, 0.22);
    const leafIm = new THREE.InstancedMesh(leafGeo, mats.leafDark, buckets.leaves.length);
    leafIm.name = 'ghat-mango-leaves';
    leafIm.castShadow = false;
    leafIm.receiveShadow = false;
    for (let i = 0; i < buckets.leaves.length; i++) {
      const l = buckets.leaves[i]!;
      dummy.position.copy(l.pos);
      dummy.rotation.set(0.15, l.rotY, Math.PI + l.rotZ);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      leafIm.setMatrixAt(i, dummy.matrix);
    }
    leafIm.instanceMatrix.needsUpdate = true;
    parent.add(leafIm);
  }

  // --- 4. Subtle Rising Incense / Dhuna Wisps above temple & pavilion puja ---
  const wisps: IncenseWisp[] = [];
  for (let i = 0; i < 8; i++) {
    const isMain = i < 5;
    wisps.push({
      x: isMain ? -1.1 : 6.85,
      y: isMain ? 1.55 : 0.72,
      z: isMain ? 0.65 : 2.15,
      phase: (i / 4) * Math.PI * 0.5,
      speed: 0.22 + (i % 3) * 0.05,
      drift: isMain ? 0.22 : 0.14,
    });
  }
  const wispGeo = new THREE.TorusGeometry(0.14, 0.045, 5, 10);
  wispGeo.rotateX(Math.PI * 0.5);
  const wispIm = new THREE.InstancedMesh(wispGeo, mats.incenseGlow, wisps.length);
  wispIm.name = 'ghat-incense-wisps';
  wispIm.castShadow = false;
  wispIm.receiveShadow = false;
  parent.add(wispIm);

  // Zero-allocation animation updater
  const _mat = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scl = new THREE.Vector3();
  const _col = new THREE.Color();

  const update = (time: number): void => {
    // Organic flickering for all static diyas & synced warm amber light pools
    for (let i = 0; i < diyaCount; i++) {
      const d = buckets.diyas[i]!;
      const flick =
        1.0 +
        Math.sin(time * 7.8 + d.phase * 4.3) * 0.14 +
        Math.sin(time * 13.4 + d.phase * 7.1) * 0.07;
      const swayX = Math.sin(time * 4.2 + d.phase * 3.1) * 0.12;
      const swayZ = Math.cos(time * 3.6 + d.phase * 2.4) * 0.1;

      _pos.set(d.x, d.y + 0.045 * d.scale, d.z);
      _euler.set(swayX, d.phase, swayZ);
      _quat.setFromEuler(_euler);
      _scl.set(d.scale * (0.94 + flick * 0.08), d.scale * flick, d.scale * (0.94 + flick * 0.08));
      _mat.compose(_pos, _quat, _scl);
      flameOuter.setMatrixAt(i, _mat);

      _scl.set(d.scale * 0.96, d.scale * (0.9 + flick * 0.18), d.scale * 0.96);
      _mat.compose(_pos, _quat, _scl);
      flameCore.setMatrixAt(i, _mat);

      // Sync light pool breathing & intensity subtly to flame flicker
      const pr = diyaPoolRadii[i]!;
      const pGain = pr.baseGain * (0.86 + flick * 0.18);
      _col.setRGB(pGain, pGain * 0.72, pGain * 0.33);
      diyaPools.setColorAt(i, _col);
    }
    flameOuter.instanceMatrix.needsUpdate = true;
    flameCore.instanceMatrix.needsUpdate = true;

    // Subtle slow breathing on accent sanctum & pavilion lantern pools
    for (let j = 0; j < accentPools.length; j++) {
      const ap = accentPools[j]!;
      const pulse = 0.92 + Math.sin(time * 2.6 + ap.phase) * 0.08;
      const g = ap.opacity * pulse;
      _col.setRGB(g, g * 0.74, g * 0.36);
      diyaPools.setColorAt(diyaCount + j, _col);
    }
    if (diyaPools.instanceColor) diyaPools.instanceColor.needsUpdate = true;

    // Drifting, bobbing floating river diyas + elongated shimmer pools on Ganga water (y=-0.55)
    for (let i = 0; i < fCount; i++) {
      const f = floaters[i]!;
      const wx = f.baseX + Math.sin(time * f.speed + f.phase) * f.driftAmpX;
      const wz = f.baseZ + Math.cos(time * f.speed * 0.72 + f.phase) * f.driftAmpZ;
      const wy = -0.535 + Math.sin(time * 2.2 + f.phase) * 0.018;
      const tiltX = Math.sin(time * 1.9 + f.phase) * 0.08;
      const tiltZ = Math.cos(time * 1.6 + f.phase * 1.3) * 0.08;

      _pos.set(wx, wy, wz);
      _euler.set(tiltX, f.phase + time * 0.15, tiltZ);
      _quat.setFromEuler(_euler);
      _scl.setScalar(f.scale);
      _mat.compose(_pos, _quat, _scl);
      fLeaf.setMatrixAt(i, _mat);

      _pos.y = wy + 0.03 * f.scale;
      _mat.compose(_pos, _quat, _scl);
      fBowl.setMatrixAt(i, _mat);

      const ff = 1.0 + Math.sin(time * 8.6 + f.phase * 5.1) * 0.16;
      _pos.y = wy + 0.052 * f.scale;
      _scl.set(f.scale * 0.95, f.scale * ff, f.scale * 0.95);
      _mat.compose(_pos, _quat, _scl);
      fFlame.setMatrixAt(i, _mat);

      // Elongated shimmering amber reflection pool directly on water surface
      _pos.set(wx, -0.538, wz + 0.08);
      _euler.set(0, 0, 0);
      _quat.setFromEuler(_euler);
      const shimmer = 0.88 + ff * 0.14;
      _scl.set(0.95 * f.scale * shimmer, 1, 1.38 * f.scale * shimmer);
      _mat.compose(_pos, _quat, _scl);
      fPool.setMatrixAt(i, _mat);
      _col.setRGB(0.88 * shimmer, 0.62 * shimmer, 0.28 * shimmer);
      fPool.setColorAt(i, _col);
    }
    fLeaf.instanceMatrix.needsUpdate = true;
    fBowl.instanceMatrix.needsUpdate = true;
    fFlame.instanceMatrix.needsUpdate = true;
    fPool.instanceMatrix.needsUpdate = true;
    if (fPool.instanceColor) fPool.instanceColor.needsUpdate = true;

    // Gentle rising incense wisps
    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i]!;
      const cycle = (time * w.speed + w.phase) % 1;
      const wy = w.y + cycle * 2.1;
      const wx = w.x + Math.sin(cycle * Math.PI * 2 + w.phase) * w.drift;
      const wz = w.z + Math.cos(cycle * Math.PI * 1.5 + w.phase) * w.drift * 0.6;
      const sc = Math.sin(cycle * Math.PI) * (0.65 + cycle * 1.35);
      _pos.set(wx, wy, wz);
      _euler.set(cycle * 0.5, time * 0.4 + w.phase, cycle * 0.4);
      _quat.setFromEuler(_euler);
      _scl.setScalar(Math.max(0.001, sc));
      _mat.compose(_pos, _quat, _scl);
      wispIm.setMatrixAt(i, _mat);
    }
    wispIm.instanceMatrix.needsUpdate = true;
  };

  // Run initial frame so instanced matrices are crisp at t=0
  update(0);
  return { update };
}

/**
 * Builds the handcrafted miniature Bihar Chhath Puja riverfront diorama inside `parent`.
 * Coordinates: x in [-13, 13], z in [-10, 10], ground y=0 until z=8, water y=-0.55 from z=8 onwards.
 * Moored wooden boat extends over water up to z~13.7; temple flag peak <= y=14.
 * Uses emissive materials only (no lights) and batches geometry into <100 draw calls.
 */
export function buildGhat(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'ghat-diorama';
  parent.add(root);

  const mats = createGhatMaterials();
  const extraMats = enhanceGhatMaterials(mats);
  const mc = new MeshCollector();
  const flags: AnimatedFlag[] = [];
  const buckets: BlossomBuckets = {
    orange: [],
    yellow: [],
    vermilion: [],
    leaves: [],
    diyas: [],
  };

  // 1. Stepped sandstone terrain, courtyard slabs, waterline stains, rangoli, piers & parapet
  buildTerrainAndSteps(mc, mats, extraMats, buckets);

  // 2. Hero Central Nagara Temple with curvilinear shikhara, urushringas, mandapa & Phamsana roof
  buildMainTemple(root, mc, mats, buckets, flags);

  // 3. Flanking twin Nagara shrine & scalloped arched colonnade (dalan)
  buildFlankingShrineAndArcade(root, mc, mats, buckets, flags);

  // 4. Right-rear Chhath Ghat Gateway Toran archway
  buildGatewayToran(mc, mats, buckets);

  // 5. Right riverfront octagonal-style Chhatri Baradari Pavilion
  buildRiverPavilion(root, mc, mats, buckets, flags);

  // 6. Devotees in colorful saris, bamboo daura baskets, sugarcane mandaps, lamps, step diyas & sacred trees
  populateChhathLife(mc, mats, buckets);

  // 7. Moored wooden Ganga boat (nauka) extending over river water + static bollard & rope
  const boatGroup = buildMooredBoat(root, mc, mats, buckets);
  const boatBaseY = boatGroup.position.y;
  const boatBaseRotY = boatGroup.rotation.y;

  // Flush all static geometry merged by material (~28-32 draw calls!)
  mc.flush(root, 'ghat-static');

  // 8. Instanced diyas, light pools, contact shadows, flames, floating diyas, blossoms & incense
  const instanced = buildInstancedLayers(root, mats, extraMats, buckets);

  // Keep palette color constants explicitly referenced cleanly (no unused warnings)
  void PALETTE.flameCore;

  // Animation callback (zero heap allocations per frame)
  const animate = (timeSeconds: number): void => {
    for (let i = 0; i < flags.length; i++) {
      updateAnimatedFlag(flags[i]!, timeSeconds);
    }
    // Gentle river bobbing & roll for the moored Ganga boat
    boatGroup.position.y = boatBaseY + Math.sin(timeSeconds * 1.45) * 0.032;
    boatGroup.rotation.z = Math.sin(timeSeconds * 1.15 + 0.5) * 0.028;
    boatGroup.rotation.x = Math.cos(timeSeconds * 0.92 + 1.1) * 0.018;
    boatGroup.rotation.y = boatBaseRotY + Math.sin(timeSeconds * 0.65) * 0.014;

    instanced.update(timeSeconds);
  };

  animate(0);
  return animate;
}
