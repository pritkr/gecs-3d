import * as THREE from 'three';
import { GeometryBatcher } from './campusGeometry';
import { getHostelTextures } from './hostelTextures';

// Exterior shell dimensions: 19m × 16m centered (x ∈ [-9.5, 9.5], z ∈ [-8.0, 8.0]), front +Z.
// Inner courtyard rectangle strictly clear for sibling builder: x ∈ [-5.0, 5.0], z ∈ [-3.7, 3.7], y ∈ [0, 6.5].
// Central entrance passage strictly clear: x ∈ [-1.35, 1.35], y ∈ [0, 2.65], z ∈ [3.7, 8.0].
const PLINTH_Y = 0.54;
const FLOOR1_Y = 3.22;
const ROOF_Y = 6.00;
const ROOF_SLAB_TOP = 6.08;
const PARAPET_TOP = 6.50;

// Wing bounds (outer wall faces stay comfortably inside ±9.5 × ±8.0; inner edges clear of ±5.0 × ±3.7).
const WING_OUTER_X = 8.80;
const NORTH_OUTER_Z = -7.42;
const SOUTH_OUTER_Z = 6.45;
const COURTYARD_X = 5.03;
const COURTYARD_Z = 3.73;

// Central passage opening (generously wider & taller than required x±1.35, y0..2.65).
const PASSAGE_HALF_W = 1.44;
const PASSAGE_TOP_Y = 2.96;

// Portal projecting out to z = 7.80.
const PORTAL_FRONT_Z = 7.80;
const PORTAL_BACK_Z = 6.45;
const PORTAL_PIER_OUTER_X = 2.08;
const PORTAL_TOP_Y = 4.32;

// Palette refined for matte dusty-peach/cream plaster, muted rose/terracotta stairwell & crisp contrast.
const COL_TAN = 0xe8d0bf;
const COL_TAN_SHADE = 0xc4a796;
const COL_STAIR_ROSE = 0xc28a7e;
const COL_OCHRE = 0xcf9379;
const COL_RED_FASCIA = 0xa35449;
const COL_WHITE = 0xf6efe6;
const COL_CREAM_SHADOW = 0xa89282;
const COL_SOFFIT = 0x766155;
const COL_CHHAJJA = 0xede6dc;
const COL_CHHAJJA_SOFFIT = 0x9b8779;
const COL_PLINTH = 0x7c746c;
const COL_PLINTH_DAMP = 0x56504a;
const COL_PLINTH_CAP = 0xa69d92;
const COL_CONCRETE = 0xaba49b;
const COL_CONCRETE_DARK = 0x867e74;
const COL_RAMP_TOP = 0xbcb5ab;
const COL_ROOF_SLAB = 0x9f978d;
const COL_COPING = 0xe2dbd0;
const COL_COPING_CROWN = 0xebe5dc;
const COL_BLACK_METAL = 0x1a1f25;
const COL_MULLION_PAINTED = 0x2f3840;
const COL_PIPE = 0x8d9398;
const COL_PIPE_FIT = 0x565e64;
const COL_PVC_PIPE = 0xcbd1d4;

interface ExtraTextures {
  deepGlass: THREE.CanvasTexture;
  grilleGlass: THREE.CanvasTexture;
  metallicSign: THREE.CanvasTexture;
  rainStreak: THREE.CanvasTexture;
  risingDamp: THREE.CanvasTexture;
}

let cachedExtraTextures: ExtraTextures | null = null;

function createDeepGlassTexture(withDiamondGrille: boolean): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for girlsHostel glass texture');

  // Crisp reflective sky-tinted architectural glazing matching real videos
  const grad = ctx.createLinearGradient(0, 0, w * 0.35, h);
  grad.addColorStop(0.0, '#2a5a8c');
  grad.addColorStop(0.24, '#4f88bf');
  grad.addColorStop(0.46, '#234c78');
  grad.addColorStop(0.74, '#143154');
  grad.addColorStop(1.0, '#0a1c33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp diagonal sky reflection streaks for glass vs matte plaster contrast
  const ref = ctx.createLinearGradient(0, 0, w, h);
  ref.addColorStop(0.0, 'rgba(210, 232, 255, 0.0)');
  ref.addColorStop(0.22, 'rgba(220, 240, 255, 0.46)');
  ref.addColorStop(0.32, 'rgba(244, 250, 255, 0.24)');
  ref.addColorStop(0.56, 'rgba(162, 208, 248, 0.30)');
  ref.addColorStop(0.72, 'rgba(116, 170, 228, 0.10)');
  ref.addColorStop(1.0, 'rgba(60, 100, 150, 0.0)');
  ctx.fillStyle = ref;
  ctx.fillRect(0, 0, w, h);

  // Crisp horizon glint band & deep lower interior shadow
  ctx.fillStyle = 'rgba(232, 244, 255, 0.22)';
  ctx.fillRect(0, h * 0.43, w, h * 0.075);
  ctx.fillStyle = 'rgba(210, 232, 252, 0.12)';
  ctx.fillRect(0, h * 0.55, w, h * 0.09);
  ctx.fillStyle = 'rgba(5, 12, 24, 0.30)';
  ctx.fillRect(0, h * 0.80, w, h * 0.20);

  if (withDiamondGrille) {
    // Subtle institutional diamond security grille seen on ground floor right window in girls-hostel.png
    ctx.strokeStyle = 'rgba(185, 198, 212, 0.42)';
    ctx.lineWidth = 3;
    const step = 36;
    ctx.beginPath();
    for (let i = -h; i < w + h; i += step) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.65, h);
      ctx.moveTo(i + h * 0.65, 0);
      ctx.lineTo(i, h);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(22, 26, 30, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < w; i += 64) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
    }
    ctx.stroke();
  }

  // Crisp subtle pane border darkening
  ctx.strokeStyle = 'rgba(5, 10, 18, 0.55)';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createMetallicSignTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for girlsHostel sign texture');

  ctx.clearRect(0, 0, w, h);

  // Brushed stainless metallic gradient for raised channel letters on the ochre portal
  const grad = ctx.createLinearGradient(0, 32, 0, h - 32);
  grad.addColorStop(0.0, '#f4f6f8');
  grad.addColorStop(0.28, '#c8ced4');
  grad.addColorStop(0.52, '#7d858d');
  grad.addColorStop(0.76, '#dce1e6');
  grad.addColorStop(1.0, '#8d959d');

  ctx.font = '800 94px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp metallic edge outline so letters pop clearly against warm golden ochre
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#363b40';
  ctx.strokeText('GIRLS HOSTEL', w * 0.5, h * 0.52, w * 0.92);

  ctx.fillStyle = grad;
  ctx.fillText('GIRLS HOSTEL', w * 0.5, h * 0.52, w * 0.92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createRainStreakTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for girlsHostel rain streak texture');

  ctx.clearRect(0, 0, w, h);

  // Top edge lip shadow fading downward
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, 'rgba(42, 34, 28, 0.24)');
  baseGrad.addColorStop(0.28, 'rgba(54, 44, 36, 0.10)');
  baseGrad.addColorStop(0.75, 'rgba(64, 52, 42, 0.03)');
  baseGrad.addColorStop(1.0, 'rgba(64, 52, 42, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle deterministic vertical rainwater drip streaks
  const streaks = [
    [10, 4, 0.72, 0.16],
    [24, 6, 0.94, 0.20],
    [39, 3, 0.56, 0.12],
    [54, 7, 0.86, 0.18],
    [71, 4, 0.68, 0.15],
    [86, 6, 0.96, 0.22],
    [102, 5, 0.64, 0.14],
    [116, 4, 0.80, 0.16],
  ] as const;
  for (const [sx, sw, len, alpha] of streaks) {
    const sg = ctx.createLinearGradient(0, 0, 0, h * len);
    sg.addColorStop(0.0, `rgba(38, 30, 24, ${alpha})`);
    sg.addColorStop(0.45, `rgba(48, 38, 30, ${(alpha * 0.55).toFixed(3)})`);
    sg.addColorStop(1.0, 'rgba(48, 38, 30, 0.0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, 0, sw, h * len);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createRisingDampTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for girlsHostel rising damp texture');

  ctx.clearRect(0, 0, w, h);

  // Base capillary moisture gradient rising from ground splash zone upward
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0.0, 'rgba(34, 30, 26, 0.56)');
  grad.addColorStop(0.28, 'rgba(46, 41, 35, 0.36)');
  grad.addColorStop(0.58, 'rgba(58, 52, 44, 0.16)');
  grad.addColorStop(0.82, 'rgba(66, 60, 50, 0.05)');
  grad.addColorStop(1.0, 'rgba(66, 60, 50, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Deterministic wavy moisture tide-line blobs & subtle mossy/mud splash spots
  const lobes = [
    [16, 26, 0.62, 0.24],
    [48, 34, 0.78, 0.28],
    [82, 22, 0.52, 0.20],
    [118, 38, 0.84, 0.30],
    [156, 28, 0.68, 0.24],
    [194, 32, 0.76, 0.27],
    [228, 24, 0.58, 0.22],
  ] as const;
  for (const [lx, rw, peakH, alpha] of lobes) {
    const cy = h * (1 - peakH * 0.45);
    const rx = rw * 1.15;
    const ry = h * peakH * 0.55;
    const rg = ctx.createRadialGradient(lx, h, 2, lx, cy, Math.max(rx, ry));
    rg.addColorStop(0.0, `rgba(28, 25, 20, ${alpha})`);
    rg.addColorStop(0.55, `rgba(42, 39, 32, ${(alpha * 0.55).toFixed(3)})`);
    rg.addColorStop(1.0, 'rgba(52, 48, 40, 0.0)');
    ctx.fillStyle = rg;
    ctx.fillRect(Math.max(0, lx - rx), 0, rx * 2, h);
  }

  // Faint efflorescence salt haze right along the mid tide-line
  for (const [sx, sy, sr] of [
    [34, 58, 12],
    [98, 52, 16],
    [144, 60, 11],
    [206, 54, 15],
  ] as const) {
    const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
    sg.addColorStop(0.0, 'rgba(218, 212, 198, 0.14)');
    sg.addColorStop(1.0, 'rgba(218, 212, 198, 0.0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function getExtraTextures(): ExtraTextures {
  if (cachedExtraTextures) return cachedExtraTextures;
  cachedExtraTextures = {
    deepGlass: createDeepGlassTexture(false),
    grilleGlass: createDeepGlassTexture(true),
    metallicSign: createMetallicSignTexture(),
    rainStreak: createRainStreakTexture(),
    risingDamp: createRisingDampTexture(),
  };
  return cachedExtraTextures;
}

/** Places a subtle vertical rising-damp capillary moisture skirt just proud of a plinth face. */
function addRisingDampSkirt(
  batch: GeometryBatcher,
  cx: number,
  bottomY: number,
  cz: number,
  w: number,
  h: number,
  rotY: number,
  wallOffset = 0.009,
): void {
  const { p, rot } = makeLocalFrame(cx, bottomY + h * 0.5, cz, rotY);
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  if (uv) {
    const repeatX = Math.max(1, Math.round(w / 2.4));
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, uv.getX(i) * repeatX);
    }
    uv.needsUpdate = true;
  }
  batch.add('risingDamp', geo, { pos: p(0, 0, wallOffset), rot });
}

/** Places a subtle vertical rainwater drip/shadow streak strip just proud of a facade surface. */
function addRainStreakStrip(
  batch: GeometryBatcher,
  cx: number,
  topY: number,
  cz: number,
  w: number,
  h: number,
  rotY: number,
  wallOffset = 0.006,
): void {
  const { p, rot } = makeLocalFrame(cx, topY - h * 0.5, cz, rotY);
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  if (uv) {
    const repeatX = Math.max(1, Math.round(w / 1.4));
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, uv.getX(i) * repeatX);
    }
    uv.needsUpdate = true;
  }
  batch.add('rainStreak', geo, { pos: p(0, 0, wallOffset), rot });
}

/** Transforms local coordinates (lx, ly, lz) onto a facade anchored at (cx, cy, cz) rotated around Y. */
function makeLocalFrame(cx: number, cy: number, cz: number, rotY: number) {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  return {
    rot: [0, rotY, 0] as [number, number, number],
    p: (lx: number, ly: number, lz: number): [number, number, number] => [
      cx + lx * cos + lz * sin,
      cy + ly,
      cz - lx * sin + lz * cos,
    ],
  };
}

/** Recessed glazed casement window pair with painted mullions, deep jamb reveals & chhajja overhang. */
function addBlackWindowPair(
  batch: GeometryBatcher,
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  rotY: number,
  useGrille = false,
): void {
  const { p, rot } = makeLocalFrame(cx, cy, cz, rotY);
  const glassBucket = useGrille ? 'grilleGlass' : 'deepGlass';
  const frameT = 0.062;
  const frameD = 0.104;
  const revealD = 0.136;

  // Deeply recessed glass plane set back cleanly inside painted reveals (no z-fighting)
  batch.add(glassBucket, new THREE.PlaneGeometry(w - frameT * 1.5, h - frameT * 1.5), {
    pos: p(0, 0, 0.016),
    rot,
  });

  // Inner dark glazing gasket bead framing the glass perimeter cleanly inside the reveal
  batch.addBox('blackMetal', w - frameT * 1.4, 0.018, 0.022, ...p(0, h * 0.5 - frameT, 0.026), {
    rot,
    color: COL_BLACK_METAL,
  });
  batch.addBox('blackMetal', w - frameT * 1.4, 0.018, 0.022, ...p(0, -h * 0.5 + frameT, 0.026), {
    rot,
    color: COL_BLACK_METAL,
  });

  // Shaded recessed surround jamb reveals (top, bottom, left, right) for genuine wall depth
  batch.addBox('plaster', w + 0.06, 0.034, revealD, ...p(0, h * 0.5 + 0.015, revealD * 0.5), {
    rot,
    color: COL_CREAM_SHADOW,
    worldUvScale: 0.48,
  });
  batch.addBox('plaster', w + 0.05, 0.024, revealD * 0.90, ...p(0, -h * 0.5 - 0.008, revealD * 0.44), {
    rot,
    color: COL_CHHAJJA_SOFFIT,
    worldUvScale: 0.48,
  });
  for (const sx of [-1, 1]) {
    batch.addBox('plaster', 0.034, h + 0.03, revealD * 0.94, ...p(sx * (w * 0.5 + 0.014), 0, revealD * 0.47), {
      rot,
      color: COL_CREAM_SHADOW,
      worldUvScale: 0.48,
    });
  }

  // Outer painted steel casement frame (top, bottom, left, right)
  batch.addBox('paintedMullion', w, frameT, frameD, ...p(0, h * 0.5 - frameT * 0.5, 0.068), {
    rot,
    color: COL_MULLION_PAINTED,
  });
  batch.addBox('paintedMullion', w, frameT, frameD, ...p(0, -h * 0.5 + frameT * 0.5, 0.068), {
    rot,
    color: COL_MULLION_PAINTED,
  });
  for (const sx of [-1, 1]) {
    batch.addBox('paintedMullion', frameT, h - frameT * 2, frameD, ...p(sx * (w * 0.5 - frameT * 0.5), 0, 0.068), {
      rot,
      color: COL_MULLION_PAINTED,
    });
  }

  // Crisp center vertical mullion + painted secondary glazing bars / sash divisions
  batch.addBox('paintedMullion', 0.060, h - frameT * 2, frameD * 0.96, ...p(0, 0, 0.076), {
    rot,
    color: COL_MULLION_PAINTED,
  });
  batch.addBox('paintedMullion', w - frameT * 2, 0.042, 0.058, ...p(0, 0.14, 0.064), {
    rot,
    color: COL_MULLION_PAINTED,
  });
  batch.addBox('paintedMullion', w - frameT * 2, 0.028, 0.046, ...p(0, -h * 0.18, 0.058), {
    rot,
    color: COL_MULLION_PAINTED,
  });
  // Thin vertical sash bars splitting each casement leaf + subtle latch pulls on meeting rail
  for (const sx of [-1, 1]) {
    batch.addBox('blackMetal', 0.024, h - frameT * 2, 0.042, ...p(sx * (w * 0.25), 0, 0.056), {
      rot,
      color: COL_BLACK_METAL,
    });
    batch.addBox('blackMetal', 0.016, 0.075, 0.028, ...p(sx * 0.042, -0.06, 0.122), {
      rot,
      color: COL_BLACK_METAL,
    });
  }

  // Crisp projecting sill, weather cap, underside throat drip groove & subtle rainwater streak below
  batch.addBox('concrete', w + 0.20, 0.060, 0.195, ...p(0, -h * 0.5 - 0.030, 0.097), {
    rot,
    color: COL_CONCRETE,
    worldUvScale: 0.45,
  });
  batch.addBox('concrete', w + 0.22, 0.020, 0.210, ...p(0, -h * 0.5 - 0.008, 0.104), {
    rot,
    color: COL_COPING_CROWN,
    worldUvScale: 0.48,
  });
  // Recessed throat drip shadow crease directly underneath the projecting sill nose
  batch.addBox('concrete', w + 0.16, 0.018, 0.048, ...p(0, -h * 0.5 - 0.068, 0.155), {
    rot,
    color: COL_PLINTH_DAMP,
    worldUvScale: 0.52,
  });
  batch.addBox('plaster', w + 0.14, 0.028, 0.115, ...p(0, -h * 0.5 - 0.074, 0.056), {
    rot,
    color: COL_CREAM_SHADOW,
    worldUvScale: 0.48,
  });
  addRainStreakStrip(batch, cx, cy - h * 0.5 - 0.088, cz, w + 0.12, 0.24, rotY, 0.012);

  // Authentic cantilevered RCC chhajja sunshade overhang with front fascia lip, soffit shadow & side brackets
  const chhajjaW = w + 0.28;
  const chhajjaD = 0.32;
  const chhajjaY = h * 0.5 + 0.058;
  // Slightly sloped main slab represented with crisp stepped top + thick front weather lip
  batch.addBox('concrete', chhajjaW, 0.056, chhajjaD, ...p(0, chhajjaY, chhajjaD * 0.5), {
    rot,
    color: COL_CHHAJJA,
    worldUvScale: 0.42,
  });
  batch.addBox('concrete', chhajjaW + 0.02, 0.040, 0.048, ...p(0, chhajjaY - 0.014, chhajjaD - 0.018), {
    rot,
    color: COL_COPING,
    worldUvScale: 0.48,
  });
  // Shaded soffit underside plane beneath chhajja
  batch.addBox('plaster', chhajjaW - 0.04, 0.022, chhajjaD - 0.04, ...p(0, chhajjaY - 0.036, chhajjaD * 0.5 - 0.01), {
    rot,
    color: COL_CHHAJJA_SOFFIT,
    worldUvScale: 0.46,
  });
  // Subtle end haunch/corbel brackets tying the chhajja back into the masonry reveal
  for (const sx of [-1, 1]) {
    batch.addBox('concrete', 0.055, 0.082, 0.19, ...p(sx * (w * 0.5 + 0.085), chhajjaY - 0.068, 0.095), {
      rot,
      color: COL_CHHAJJA_SOFFIT,
      worldUvScale: 0.5,
    });
  }
  addRainStreakStrip(batch, cx, cy + chhajjaY - 0.045, cz, chhajjaW - 0.04, 0.14, rotY, 0.014);
}

/** Framed two-floor bay: recessed ivory panel divided by white horizontal floor band & vertical post. */
function addFramedIvoryBay(
  batch: GeometryBatcher,
  cx: number,
  cz: number,
  bayW: number,
  rotY: number,
  pairs = 2,
  wallOffset = 0,
): void {
  const { p, rot } = makeLocalFrame(cx, 0, cz, rotY);
  const recessZ = wallOffset + 0.018;
  const bandZ = wallOffset + 0.145;
  const groundWinY = PLINTH_Y + 1.32;
  const upperWinY = FLOOR1_Y + 1.48;

  // Recessed ivory backdrop panel spanning both floors cleanly proud of base tan wall
  batch.addBox('plaster', bayW, 2.52, 0.036, ...p(0, PLINTH_Y + 1.28, recessZ), {
    rot,
    color: COL_WHITE,
    worldUvScale: 0.3,
  });
  batch.addBox('plaster', bayW, 2.40, 0.036, ...p(0, FLOOR1_Y + 1.54, recessZ), {
    rot,
    color: COL_WHITE,
    worldUvScale: 0.3,
  });

  // Crisp white horizontal floor-slab spandrel band + subtle drip shadow & rainwater streak below
  batch.addBox('plaster', bayW + 0.06, 0.36, 0.25, ...p(0, FLOOR1_Y, bandZ), {
    rot,
    color: COL_WHITE,
    worldUvScale: 0.36,
  });
  batch.addBox('plaster', bayW + 0.02, 0.045, 0.18, ...p(0, FLOOR1_Y - 0.20, bandZ - 0.02), {
    rot,
    color: COL_CREAM_SHADOW,
    worldUvScale: 0.42,
  });
  addRainStreakStrip(batch, ...p(0, FLOOR1_Y - 0.22, recessZ + 0.020), bayW - 0.04, 0.34, rotY, 0.008);

  // Soft shadow lip & subtle rainwater weathering under top roof frieze
  batch.addBox('plaster', bayW + 0.02, 0.048, 0.14, ...p(0, ROOF_Y - 0.06, recessZ + 0.075), {
    rot,
    color: COL_CREAM_SHADOW,
    worldUvScale: 0.42,
  });
  addRainStreakStrip(batch, ...p(0, ROOF_Y - 0.085, recessZ + 0.020), bayW - 0.04, 0.30, rotY, 0.008);

  // Optional central white vertical pilaster splitting the bay into crisp paired sub-panels
  if (pairs >= 2) {
    batch.addBox('plaster', 0.26, ROOF_Y - PLINTH_Y - 0.06, 0.22, ...p(0, PLINTH_Y + (ROOF_Y - PLINTH_Y - 0.06) * 0.5, wallOffset + 0.11), {
      rot,
      color: COL_WHITE,
      worldUvScale: 0.34,
    });
    const subW = (bayW - 0.26) * 0.5;
    const winW = Math.min(1.06, subW * 0.72);
    for (const sx of [-1, 1]) {
      const wx = sx * (0.13 + subW * 0.5);
      addBlackWindowPair(batch, ...p(wx, groundWinY, recessZ + 0.018), winW, 1.18, rotY, true);
      addBlackWindowPair(batch, ...p(wx, upperWinY, recessZ + 0.018), winW, 1.16, rotY, false);
    }
  } else {
    const winW = Math.min(1.08, bayW * 0.68);
    addBlackWindowPair(batch, ...p(0, groundWinY, recessZ + 0.018), winW, 1.18, rotY, true);
    addBlackWindowPair(batch, ...p(0, upperWinY, recessZ + 0.018), winW, 1.16, rotY, false);
  }
}

/** Slender black painted steel railing following a horizontal or sloped line between two endpoints. */
function addSlopedRailing(
  batch: GeometryBatcher,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  height = 0.88,
  postSpacing = 0.82,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const horizLen = Math.hypot(dx, dz);
  const fullLen = Math.hypot(horizLen, dy);
  if (fullLen < 0.05) return;

  const yaw = Math.atan2(-dz, dx);
  const pitch = Math.atan2(dy, horizLen);
  const midX = (x0 + x1) * 0.5;
  const midY = (y0 + y1) * 0.5;
  const midZ = (z0 + z1) * 0.5;

  // Rail matrix aligned strictly along the slope vector (x-axis along span)
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(dir, up).normalize();
  const trueUp = new THREE.Vector3().crossVectors(side, dir).normalize();
  const basis = new THREE.Matrix4().makeBasis(dir, trueUp, side);

  for (const [ry, thick] of [
    [height, 0.036],
    [height * 0.62, 0.022],
    [height * 0.28, 0.022],
  ] as Array<[number, number]>) {
    const m = basis.clone();
    m.setPosition(midX, midY + ry, midZ);
    const rail = new THREE.BoxGeometry(fullLen + 0.02, thick, thick);
    batch.add('blackMetal', rail, { matrix: m, color: COL_BLACK_METAL });
  }

  // Vertical posts anchored into concrete below
  const count = Math.max(2, Math.round(horizLen / postSpacing));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    const pz = z0 + dz * t;
    const isEnd = i === 0 || i === count;
    const postT = isEnd ? 0.036 : 0.024;
    batch.addBox('blackMetal', postT, height + 0.04, postT, px, py + height * 0.5 - 0.01, pz, {
      rot: [0, yaw, 0],
      color: COL_BLACK_METAL,
    });
  }
  void pitch;
}

/** Exterior rainwater downpipe with collector hopper, wall clamps & splash block. */
function addRainDownpipe(
  batch: GeometryBatcher,
  wallX: number,
  wallZ: number,
  rotY: number,
): void {
  const { p, rot } = makeLocalFrame(wallX, 0, wallZ, rotY);

  // Scupper outlet & hopper just below parapet roof line
  batch.addBox('blackMetal', 0.14, 0.11, 0.028, ...p(0, ROOF_Y + 0.10, 0.014), { rot, color: 0x313438 });
  batch.addBox('props', 0.16, 0.16, 0.14, ...p(0, ROOF_Y - 0.02, 0.085), { rot, color: COL_PIPE_FIT });
  batch.addBox('props', 0.19, 0.028, 0.17, ...p(0, ROOF_Y + 0.06, 0.09), { rot, color: 0x6f777d });

  const pipeTop = ROOF_Y - 0.06;
  const pipeBottom = 0.16;
  const pipeH = pipeTop - pipeBottom;
  batch.addCylinder('props', 0.044, 0.044, pipeH, 8, ...p(0, pipeBottom + pipeH * 0.5, 0.08), {
    color: COL_PIPE,
  });
  for (const clampY of [0.85, 2.35, 3.85, 5.15]) {
    batch.addCylinder('props', 0.056, 0.056, 0.036, 8, ...p(0, clampY, 0.08), { color: COL_PIPE_FIT });
    batch.addBox('props', 0.09, 0.032, 0.06, ...p(0, clampY, 0.032), { rot, color: COL_PIPE_FIT });
  }
  batch.addCylinder('props', 0.046, 0.042, 0.18, 8, ...p(0, 0.11, 0.13), {
    rot: [0.68, rotY, 0],
    color: COL_PIPE_FIT,
  });
  batch.addBox('concrete', 0.24, 0.04, 0.26, ...p(0, 0.02, 0.16), {
    rot,
    color: COL_CONCRETE_DARK,
    worldUvScale: 0.6,
  });
}

/** Rooftop solar panel strip preserving institutional hostel roof detail. */
function addRoofSolarStrip(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  cols: number,
  rows: number,
  rotY = 0,
): void {
  const { p, rot } = makeLocalFrame(cx, baseY, cz, rotY);
  const pw = 0.96;
  const ph = 1.28;
  const gapX = 0.08;
  const gapZ = 0.24;
  const tilt = 0.30;

  for (let r = 0; r < rows; r++) {
    const rz = -((rows - 1) * (ph * Math.cos(tilt) + gapZ)) * 0.5 + r * (ph * Math.cos(tilt) + gapZ);
    const totalW = cols * pw + (cols - 1) * gapX;
    batch.addBox('props', totalW - 0.1, 0.04, 0.04, ...p(0, 0.32, rz), {
      rot,
      color: 0x9aa4ac,
    });
    for (let c = 0; c < cols; c++) {
      const lx = -((cols - 1) * (pw + gapX)) * 0.5 + c * (pw + gapX);
      batch.addBox('props', pw, 0.04, ph, ...p(lx, 0.36, rz), {
        rot: [tilt, rotY, 0],
        color: 0xc5ccd2,
      });
      batch.add('solarPanel', new THREE.PlaneGeometry(pw - 0.05, ph - 0.05), {
        pos: p(lx, 0.36 + Math.cos(tilt) * 0.024, rz + Math.sin(tilt) * 0.024),
        rot: [-Math.PI * 0.5 + tilt, rotY, 0],
      });
      batch.addCylinder('props', 0.02, 0.02, 0.22, 6, ...p(lx, 0.11, rz + 0.38), { color: 0x89949c });
      batch.addCylinder('props', 0.02, 0.02, 0.52, 6, ...p(lx, 0.26, rz - 0.38), { color: 0x89949c });
    }
  }
}

/** Ribbed overhead Sintex-style rooftop water tank bank on framed pier & steel cradle deck. */
function addRoofWaterTanks(batch: GeometryBatcher, cx: number, baseY: number, cz: number): void {
  const deckW = 2.48;
  const deckD = 1.08;
  const deckY = baseY + 0.46;

  // Footing pads seated flush on roof slab
  for (const dx of [-1.04, 0, 1.04]) {
    for (const dz of [-0.40, 0.40]) {
      batch.addBox('concrete', 0.24, 0.06, 0.24, cx + dx, baseY + 0.03, cz + dz, {
        color: COL_CONCRETE_DARK,
        worldUvScale: 0.55,
      });
    }
  }

  // Structural masonry/concrete end piers & central intermediate pier
  for (const dx of [-1.04, 0, 1.04]) {
    const pierW = dx === 0 ? 0.14 : 0.18;
    batch.addBox('concrete', pierW, 0.36, 0.88, cx + dx, baseY + 0.24, cz, {
      color: COL_CONCRETE_DARK,
      worldUvScale: 0.58,
    });
  }

  // Painted steel angle-iron longitudinal & cross framing beams supporting tank deck
  for (const dz of [-0.46, 0.46]) {
    batch.addBox('paintedMullion', deckW + 0.04, 0.055, 0.055, cx, deckY - 0.05, cz + dz, {
      color: COL_MULLION_PAINTED,
    });
  }
  for (const dx of [-1.04, -0.52, 0, 0.52, 1.04]) {
    batch.addBox('paintedMullion', 0.045, 0.05, deckD - 0.04, cx + dx, deckY - 0.05, cz, {
      color: COL_MULLION_PAINTED,
    });
  }

  // Elevated concrete cradle deck with slight projecting edge lip
  batch.addBox('concrete', deckW, 0.085, deckD, cx, deckY + 0.02, cz, {
    color: COL_CONCRETE,
    worldUvScale: 0.48,
  });
  batch.addBox('concrete', deckW + 0.06, 0.028, deckD + 0.06, cx, deckY + 0.072, cz, {
    color: COL_COPING,
    worldUvScale: 0.52,
  });

  const tankBaseY = deckY + 0.086;
  const tankH = 0.84;
  const tankCy = tankBaseY + tankH * 0.5;
  const tankXOffsets: Array<[number, number]> = [
    [-0.72, 0x262c31],
    [0.0, 0x262c31],
    [0.72, 0xe2dcd0],
  ];

  // Ribbed overhead tanks with multiple hoop reinforcement bands, stepped shoulder & manhole lids
  for (const [dx, col] of tankXOffsets) {
    batch.addCylinder('props', 0.30, 0.30, tankH, 14, cx + dx, tankCy, cz, { color: col });
    for (const ry of [tankBaseY + 0.14, tankBaseY + 0.42, tankBaseY + 0.68]) {
      batch.addCylinder('props', 0.318, 0.318, 0.042, 14, cx + dx, ry, cz, { color: 0x1c2126 });
    }
    // Slight conical shoulder collar + flanged lid + cross handle
    batch.addCylinder('props', 0.19, 0.28, 0.06, 12, cx + dx, tankBaseY + tankH + 0.03, cz, { color: col });
    batch.addCylinder('props', 0.17, 0.19, 0.065, 10, cx + dx, tankBaseY + tankH + 0.09, cz, { color: 0x1b2024 });
    batch.addBox('props', 0.18, 0.022, 0.028, cx + dx, tankBaseY + tankH + 0.132, cz, { color: 0x3b434a });

    // Individual PVC outlet stub from tank base down to front manifold header
    batch.addCylinder('props', 0.024, 0.024, 0.18, 8, cx + dx, tankBaseY + 0.08, cz + 0.36, {
      color: COL_PVC_PIPE,
    });
    batch.addCylinder('props', 0.034, 0.034, 0.032, 8, cx + dx, tankBaseY + 0.02, cz + 0.36, {
      color: COL_PIPE_FIT,
    });
  }

  // Horizontal PVC manifold header & vertical distribution riser into roof slab
  batch.addCylinder('props', 0.028, 0.028, 1.62, 8, cx, baseY + 0.38, cz + 0.42, {
    rot: [0, 0, Math.PI * 0.5],
    color: COL_PVC_PIPE,
  });
  for (const dx of [-0.72, 0.0, 0.72]) {
    batch.addCylinder('props', 0.024, 0.024, 0.16, 8, cx + dx, baseY + 0.42, cz + 0.39, {
      rot: [Math.PI * 0.5, 0, 0],
      color: COL_PVC_PIPE,
    });
  }
  batch.addCylinder('props', 0.032, 0.032, 0.42, 8, cx + 0.92, baseY + 0.21, cz + 0.42, {
    color: COL_PVC_PIPE,
  });
  batch.addCylinder('props', 0.044, 0.044, 0.036, 8, cx + 0.92, baseY + 0.02, cz + 0.42, {
    color: COL_PIPE_FIT,
  });
}

/**
 * Builds the official exterior shell of the GEC Sheikhpura Girls Hostel
 * matched to girls-hostel.png and girls-badminton.png.
 *
 * Footprint: 19m × 16m centered (x ∈ [-9.5, 9.5], z ∈ [-8.0, 8.0]), front +Z.
 * Leaves the central courtyard (x ∈ [-5.0, 5.0], z ∈ [-3.7, 3.7], y ∈ [0, 6.5])
 * and central entrance passage (x ∈ [-1.35, 1.35], y ∈ [0, 2.65], z ∈ [3.7, 8.0])
 * completely hollow and unobstructed.
 */
export function buildGirlsHostel(parent: THREE.Group): void {
  const tex = getHostelTextures();
  const extra = getExtraTextures();
  const batch = new GeometryBatcher();

  const root = new THREE.Group();
  root.name = 'gec-girls-hostel-exterior';
  parent.add(root);

  const materials = {
    plaster: new THREE.MeshStandardMaterial({
      map: tex.ivoryConcrete,
      roughnessMap: tex.ivoryRoughness,
      roughness: 0.97,
      metalness: 0.0,
      vertexColors: true,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      map: tex.terracotta,
      roughnessMap: tex.terracottaRoughness,
      roughness: 0.96,
      metalness: 0.0,
      vertexColors: true,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: tex.concreteGrey,
      roughness: 0.98,
      metalness: 0.0,
      vertexColors: true,
    }),
    risingDamp: new THREE.MeshStandardMaterial({
      map: extra.risingDamp,
      transparent: true,
      opacity: 0.90,
      roughness: 0.84,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    rainStreak: new THREE.MeshBasicMaterial({
      map: extra.rainStreak,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    paintedMullion: new THREE.MeshStandardMaterial({
      roughness: 0.44,
      metalness: 0.38,
      vertexColors: true,
    }),
    blackMetal: new THREE.MeshStandardMaterial({
      roughness: 0.32,
      metalness: 0.62,
      vertexColors: true,
    }),
    deepGlass: new THREE.MeshStandardMaterial({
      map: extra.deepGlass,
      roughness: 0.04,
      metalness: 0.62,
    }),
    grilleGlass: new THREE.MeshStandardMaterial({
      map: extra.grilleGlass,
      roughness: 0.07,
      metalness: 0.56,
    }),
    metallicSign: new THREE.MeshStandardMaterial({
      map: extra.metallicSign,
      alphaTest: 0.35,
      roughness: 0.20,
      metalness: 0.88,
      side: THREE.FrontSide,
    }),
    signShadow: new THREE.MeshStandardMaterial({
      map: extra.metallicSign,
      color: 0x2d2415,
      alphaTest: 0.38,
      roughness: 0.96,
      metalness: 0.0,
    }),
    solarPanel: new THREE.MeshStandardMaterial({
      map: tex.solarPanel,
      roughness: 0.18,
      metalness: 0.56,
    }),
    props: new THREE.MeshStandardMaterial({
      roughness: 0.56,
      metalness: 0.22,
      vertexColors: true,
    }),
  };

  // ---- Helper for standard wing two-tier weathered plinth + tan masonry + roof terrace slab ----
  const PLINTH_DAMP_H = 0.18;
  const addWingShell = (x0: number, x1: number, z0: number, z1: number): void => {
    const sx = x1 - x0;
    const sz = z1 - z0;
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    // Lower damp/weathered splash plinth band
    batch.addBox('concrete', sx, PLINTH_DAMP_H, sz, cx, PLINTH_DAMP_H * 0.5, cz, {
      color: COL_PLINTH_DAMP,
      worldUvScale: 0.32,
    });
    // Upper plinth masonry body
    const upperPlinthH = PLINTH_Y - PLINTH_DAMP_H;
    batch.addBox('concrete', sx, upperPlinthH, sz, cx, PLINTH_DAMP_H + upperPlinthH * 0.5, cz, {
      color: COL_PLINTH,
      worldUvScale: 0.28,
    });
    const wallH = ROOF_Y - PLINTH_Y;
    batch.addBox('plaster', sx, wallH, sz, cx, PLINTH_Y + wallH * 0.5, cz, {
      color: COL_TAN,
      worldUvScale: 0.22,
    });
    // Slightly inset weathered grey concrete terrace slab (no z-fighting with wing top or parapets)
    batch.addBox('concrete', sx - 0.14, ROOF_SLAB_TOP - ROOF_Y, sz - 0.14, cx, (ROOF_Y + ROOF_SLAB_TOP) * 0.5, cz, {
      color: COL_ROOF_SLAB,
      worldUvScale: 0.22,
    });
  };

  const addParapet = (x0: number, x1: number, z0: number, z1: number, overhang = 0.065): void => {
    const sx = x1 - x0;
    const sz = z1 - z0;
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const copingH = 0.075;
    const crownH = 0.024;
    const bodyH = PARAPET_TOP - copingH - ROOF_Y;
    batch.addBox('plaster', sx, bodyH, sz, cx, ROOF_Y + bodyH * 0.5, cz, {
      color: COL_TAN,
      worldUvScale: 0.26,
    });
    // Crisp projecting balcony/parapet coping slab + raised weather crown + stepped underside drip shadow
    batch.addBox('concrete', sx + overhang * 2, copingH, sz + overhang * 2, cx, PARAPET_TOP - copingH * 0.5, cz, {
      color: COL_COPING,
      worldUvScale: 0.42,
    });
    batch.addBox('concrete', sx + overhang * 0.6, crownH, sz + overhang * 0.6, cx, PARAPET_TOP + crownH * 0.5, cz, {
      color: COL_COPING_CROWN,
      worldUvScale: 0.46,
    });
    if (overhang > 0) {
      // Recessed cornice drip groove band creating crisp horizontal shadow right beneath coping edge
      batch.addBox('concrete', sx + overhang * 1.4, 0.018, sz + overhang * 1.4, cx, PARAPET_TOP - copingH - 0.008, cz, {
        color: COL_PLINTH_DAMP,
        worldUvScale: 0.50,
      });
    }
    batch.addBox('plaster', sx + overhang * 0.7, 0.032, sz + overhang * 0.7, cx, PARAPET_TOP - copingH - 0.024, cz, {
      color: COL_TAN_SHADE,
      worldUvScale: 0.46,
    });
  };

  // ---- 1. Hollow Courtyard O-Plan Exterior Wings (y = 0..6.5) ----
  // North wing (-Z): full width behind courtyard
  addWingShell(-WING_OUTER_X, WING_OUTER_X, NORTH_OUTER_Z, -COURTYARD_Z);
  // West wing (-X) & East wing (+X): butt cleanly at ±COURTYARD_Z (zero coplanar outer/inner corner overlap)
  addWingShell(-WING_OUTER_X, -COURTYARD_X, -COURTYARD_Z, COURTYARD_Z);
  addWingShell(COURTYARD_X, WING_OUTER_X, -COURTYARD_Z, COURTYARD_Z);

  // South wing (+Z): split cleanly on ground floor for real open central passage (x±1.44, y0..2.96, z3.73..6.45)
  const southD = SOUTH_OUTER_Z - COURTYARD_Z;
  const southCz = (SOUTH_OUTER_Z + COURTYARD_Z) * 0.5;
  for (const [x0, x1] of [
    [-WING_OUTER_X, -PASSAGE_HALF_W],
    [PASSAGE_HALF_W, WING_OUTER_X],
  ] as Array<[number, number]>) {
    const sx = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    batch.addBox('concrete', sx, PLINTH_DAMP_H, southD, cx, PLINTH_DAMP_H * 0.5, southCz, {
      color: COL_PLINTH_DAMP,
      worldUvScale: 0.32,
    });
    const upperPlinthH = PLINTH_Y - PLINTH_DAMP_H;
    batch.addBox('concrete', sx, upperPlinthH, southD, cx, PLINTH_DAMP_H + upperPlinthH * 0.5, southCz, {
      color: COL_PLINTH,
      worldUvScale: 0.28,
    });
    const lowH = PASSAGE_TOP_Y - PLINTH_Y;
    batch.addBox('plaster', sx, lowH, southD, cx, PLINTH_Y + lowH * 0.5, southCz, {
      color: COL_TAN,
      worldUvScale: 0.22,
    });
  }
  // Upper continuous south wing slab bridging above passage (y = 2.96..6.00)
  const bridgeH = ROOF_Y - PASSAGE_TOP_Y;
  batch.addBox('plaster', WING_OUTER_X * 2, bridgeH, southD, 0, PASSAGE_TOP_Y + bridgeH * 0.5, southCz, {
    color: COL_TAN,
    worldUvScale: 0.22,
  });
  batch.addBox(
    'concrete',
    WING_OUTER_X * 2 - 0.14,
    ROOF_SLAB_TOP - ROOF_Y,
    southD - 0.14,
    0,
    (ROOF_Y + ROOF_SLAB_TOP) * 0.5,
    southCz,
    {
      color: COL_ROOF_SLAB,
      worldUvScale: 0.22,
    },
  );
  // Subtle recessed passage ceiling liner (y = 2.942, clear of y = 2.65!) and white inner cheek trims
  batch.addBox('plaster', PASSAGE_HALF_W * 2 - 0.04, 0.025, southD - 0.06, 0, PASSAGE_TOP_Y - 0.012, southCz, {
    color: COL_SOFFIT,
    worldUvScale: 0.4,
  });
  for (const sx of [-1, 1]) {
    batch.addBox('plaster', 0.04, PASSAGE_TOP_Y - 0.04, southD - 0.08, sx * (PASSAGE_HALF_W - 0.02), PASSAGE_TOP_Y * 0.5, southCz, {
      color: 0xe6dfd0,
      worldUvScale: 0.34,
    });
  }

  // ---- 2. Outer & Courtyard Roof Parapets (y = 6.00..6.50, clear of inner courtyard rectangle) ----
  // Outer parapets
  addParapet(-WING_OUTER_X, WING_OUTER_X, NORTH_OUTER_Z, NORTH_OUTER_Z + 0.24);
  addParapet(-WING_OUTER_X, WING_OUTER_X, SOUTH_OUTER_Z - 0.24, SOUTH_OUTER_Z);
  addParapet(-WING_OUTER_X, -WING_OUTER_X + 0.24, NORTH_OUTER_Z + 0.24, SOUTH_OUTER_Z - 0.24);
  addParapet(WING_OUTER_X - 0.24, WING_OUTER_X, NORTH_OUTER_Z + 0.24, SOUTH_OUTER_Z - 0.24);
  // Inner courtyard rim parapets (zero inner overhang so x ∈ [-5.0, 5.0], z ∈ [-3.7, 3.7] stays strictly clear)
  addParapet(-COURTYARD_X - 0.22, COURTYARD_X + 0.22, -COURTYARD_Z - 0.22, -COURTYARD_Z, 0.0);
  addParapet(-COURTYARD_X - 0.22, COURTYARD_X + 0.22, COURTYARD_Z, COURTYARD_Z + 0.22, 0.0);
  addParapet(-COURTYARD_X - 0.22, -COURTYARD_X, -COURTYARD_Z, COURTYARD_Z, 0.0);
  addParapet(COURTYARD_X, COURTYARD_X + 0.22, -COURTYARD_Z, COURTYARD_Z, 0.0);

  // Grounded plinth water-table cap & underside drip shadow wrapping outer building facades
  for (const [cx, cz, sx, sz] of [
    [0, NORTH_OUTER_Z - 0.025, WING_OUTER_X * 2 + 0.12, 0.06],
    [-WING_OUTER_X - 0.025, -0.5, 0.06, SOUTH_OUTER_Z - NORTH_OUTER_Z + 0.12],
    [WING_OUTER_X + 0.025, -0.5, 0.06, SOUTH_OUTER_Z - NORTH_OUTER_Z + 0.12],
    [6.18, SOUTH_OUTER_Z + 0.025, 5.18, 0.06],
    [-5.22, SOUTH_OUTER_Z + 0.025, 2.48, 0.06],
  ] as Array<[number, number, number, number]>) {
    batch.addBox('concrete', sx, 0.062, sz, cx, PLINTH_Y + 0.012, cz, {
      color: COL_PLINTH_CAP,
      worldUvScale: 0.45,
    });
    batch.addBox('concrete', sx * 0.996, 0.026, sz * 0.92, cx, PLINTH_Y - 0.032, cz, {
      color: COL_PLINTH_DAMP,
      worldUvScale: 0.48,
    });
  }

  // Rising-damp capillary moisture skirt wrapping outer plinth faces & portal base
  addRisingDampSkirt(batch, 0, 0, NORTH_OUTER_Z, WING_OUTER_X * 2 - 0.08, PLINTH_Y, Math.PI, 0.009);
  addRisingDampSkirt(batch, -WING_OUTER_X, 0, -1.5, 11.4, PLINTH_Y, -Math.PI * 0.5, 0.009);
  addRisingDampSkirt(batch, WING_OUTER_X, 0, -0.5, 13.7, PLINTH_Y, Math.PI * 0.5, 0.009);
  addRisingDampSkirt(batch, 6.18, 0, SOUTH_OUTER_Z, 5.05, PLINTH_Y, 0, 0.009);
  addRisingDampSkirt(batch, -5.22, 0, SOUTH_OUTER_Z, 2.40, PLINTH_Y, 0, 0.009);
  // Subtle outer rainwater drip streaks beneath parapet coping overhang
  addRainStreakStrip(batch, 0, PARAPET_TOP - 0.108, NORTH_OUTER_Z, WING_OUTER_X * 2 - 0.2, 0.36, Math.PI, 0.010);
  addRainStreakStrip(batch, -WING_OUTER_X, PARAPET_TOP - 0.108, -1.5, 11.2, 0.36, -Math.PI * 0.5, 0.010);
  addRainStreakStrip(batch, WING_OUTER_X, PARAPET_TOP - 0.108, -0.5, 13.4, 0.36, Math.PI * 0.5, 0.010);
  addRainStreakStrip(batch, 6.18, PARAPET_TOP - 0.108, SOUTH_OUTER_Z, 4.9, 0.34, 0, 0.010);
  addRainStreakStrip(batch, -5.22, PARAPET_TOP - 0.108, SOUTH_OUTER_Z, 2.3, 0.34, 0, 0.010);

  // ---- 3. Front-Left Muted-Rose Stair Tower with Tall White-Framed Vertical Glass (girls-hostel.png!) ----
  const tX0 = -9.32;
  const tX1 = -6.48;
  const tZ0 = 4.22;
  const tZ1 = 7.05;
  const tW = tX1 - tX0;
  const tD = tZ1 - tZ0;
  const tCx = (tX0 + tX1) * 0.5;
  const tCz = (tZ0 + tZ1) * 0.5;
  const tTop = 7.26;

  batch.addBox('concrete', tW, PLINTH_DAMP_H, tD, tCx, PLINTH_DAMP_H * 0.5, tCz, {
    color: COL_PLINTH_DAMP,
    worldUvScale: 0.32,
  });
  batch.addBox('concrete', tW, PLINTH_Y - PLINTH_DAMP_H, tD, tCx, PLINTH_DAMP_H + (PLINTH_Y - PLINTH_DAMP_H) * 0.5, tCz, {
    color: COL_PLINTH,
    worldUvScale: 0.28,
  });
  batch.addBox('concrete', tW + 0.08, 0.06, tD + 0.08, tCx, PLINTH_Y + 0.01, tCz, {
    color: COL_PLINTH_CAP,
    worldUvScale: 0.45,
  });
  batch.addBox('terracotta', tW, tTop - PLINTH_Y, tD, tCx, PLINTH_Y + (tTop - PLINTH_Y) * 0.5, tCz, {
    color: COL_STAIR_ROSE,
    worldUvScale: 0.26,
  });
  // Slight projecting tower roof coping, stepped drip bead, shadow lip & rainwater streak
  batch.addBox('concrete', tW + 0.16, 0.14, tD + 0.16, tCx, tTop + 0.07, tCz, {
    color: COL_COPING,
    worldUvScale: 0.4,
  });
  batch.addBox('concrete', tW + 0.08, 0.026, tD + 0.08, tCx, tTop + 0.152, tCz, {
    color: COL_COPING_CROWN,
    worldUvScale: 0.44,
  });
  batch.addBox('concrete', tW + 0.10, 0.018, tD + 0.10, tCx, tTop - 0.008, tCz, {
    color: COL_PLINTH_DAMP,
    worldUvScale: 0.48,
  });
  batch.addBox('terracotta', tW + 0.05, 0.045, tD + 0.05, tCx, tTop - 0.032, tCz, {
    color: COL_TAN_SHADE,
    worldUvScale: 0.42,
  });
  addRainStreakStrip(batch, tCx, tTop - 0.054, tZ1, tW - 0.08, 0.44, 0, 0.010);
  addRainStreakStrip(batch, tX0, tTop - 0.054, tCz, tD - 0.08, 0.44, -Math.PI * 0.5, 0.010);
  addRisingDampSkirt(batch, tCx, 0, tZ1, tW - 0.04, PLINTH_Y, 0, 0.009);
  addRisingDampSkirt(batch, tX0, 0, tCz, tD - 0.04, PLINTH_Y, -Math.PI * 0.5, 0.009);

  // Iconic tall 3-pane vertical glass window in projecting crisp white surround on left (-X) face
  const vgZ = 5.66;
  const vgW = 1.06;
  const vgH = 5.62;
  const vgCy = 3.55;
  const vgFaceX = tX0 - 0.01;
  // White surround box frame (top, bottom, left, right jambs)
  batch.addBox('plaster', 0.18, 0.14, vgW + 0.28, vgFaceX - 0.08, vgCy + vgH * 0.5 + 0.07, vgZ, {
    color: COL_WHITE,
    worldUvScale: 0.4,
  });
  batch.addBox('plaster', 0.18, 0.14, vgW + 0.28, vgFaceX - 0.08, vgCy - vgH * 0.5 - 0.07, vgZ, {
    color: COL_WHITE,
    worldUvScale: 0.4,
  });
  for (const sz of [-1, 1]) {
    batch.addBox('plaster', 0.18, vgH, 0.14, vgFaceX - 0.08, vgCy, vgZ + sz * (vgW * 0.5 + 0.07), {
      color: COL_WHITE,
      worldUvScale: 0.4,
    });
  }
  // Tall deep blue glazing cleanly recessed inside surround with crisp painted mullions & side beads proud of glass
  batch.add('deepGlass', new THREE.PlaneGeometry(vgW, vgH), {
    pos: [vgFaceX - 0.024, vgCy, vgZ],
    rot: [0, -Math.PI * 0.5, 0],
  });
  for (const my of [vgCy - vgH / 6, vgCy + vgH / 6]) {
    batch.addBox('paintedMullion', 0.082, 0.068, vgW - 0.006, vgFaceX - 0.076, my, vgZ, {
      color: COL_MULLION_PAINTED,
    });
  }
  batch.addBox('paintedMullion', 0.064, vgH - 0.01, 0.050, vgFaceX - 0.068, vgCy, vgZ, {
    color: COL_MULLION_PAINTED,
  });
  // Recessed dark side glazing frames & projecting bottom sill with drip lip
  for (const sz of [-1, 1]) {
    batch.addBox('blackMetal', 0.052, vgH - 0.01, 0.032, vgFaceX - 0.052, vgCy, vgZ + sz * (vgW * 0.5 - 0.016), {
      color: COL_BLACK_METAL,
    });
  }
  batch.addBox('concrete', 0.24, 0.054, vgW + 0.36, vgFaceX - 0.11, vgCy - vgH * 0.5 - 0.167, vgZ, {
    color: COL_CONCRETE,
    worldUvScale: 0.44,
  });
  batch.addBox('concrete', 0.18, 0.020, vgW + 0.30, vgFaceX - 0.08, vgCy - vgH * 0.5 - 0.204, vgZ, {
    color: COL_PLINTH_DAMP,
    worldUvScale: 0.48,
  });
  // Subtle chhajja weather hood above stair-tower vertical glass surround + underside soffit drip shadow
  batch.addBox('concrete', 0.28, 0.062, vgW + 0.42, vgFaceX - 0.13, vgCy + vgH * 0.5 + 0.17, vgZ, {
    color: COL_CHHAJJA,
    worldUvScale: 0.42,
  });
  batch.addBox('concrete', 0.22, 0.020, vgW + 0.36, vgFaceX - 0.10, vgCy + vgH * 0.5 + 0.13, vgZ, {
    color: COL_CHHAJJA_SOFFIT,
    worldUvScale: 0.48,
  });
  addRainStreakStrip(batch, vgFaceX, vgCy - vgH * 0.5 - 0.21, vgZ, vgW + 0.22, 0.26, -Math.PI * 0.5, 0.020);

  // Front stair-tower corner reveal pilaster + subtle vertical accent trim facing +Z
  batch.addBox('terracotta', 0.26, tTop - PLINTH_Y, 0.08, tX0 + 0.13, PLINTH_Y + (tTop - PLINTH_Y) * 0.5, tZ1 + 0.03, {
    color: COL_TAN_SHADE,
    worldUvScale: 0.3,
  });

  // ---- 4. Front Facade (+Z): Left Recessed Connector, Wide Red Fascia + Blue Upper Glazing, Right Ivory Bay ----
  // Left recessed white bay between stair tower (-6.48) and central glazing (-3.85)
  addFramedIvoryBay(batch, -5.22, SOUTH_OUTER_Z, 2.26, 0, 1);

  // Tan vertical piers framing central wide red fascia zone
  for (const px of [-3.92, 3.92]) {
    batch.addBox('plaster', 0.38, ROOF_Y - PLINTH_Y + 0.46, 0.28, px, PLINTH_Y + (ROOF_Y - PLINTH_Y + 0.46) * 0.5, SOUTH_OUTER_Z + 0.11, {
      color: COL_TAN,
      worldUvScale: 0.28,
    });
  }

  // Right wing iconic ivory-white recessed panel bay with white cross grid & black window pairs
  addFramedIvoryBay(batch, 6.18, SOUTH_OUTER_Z, 3.92, 0, 2);
  // Outer front-right tan corner pilaster framing the ivory bay cleanly
  batch.addBox('plaster', 0.66, PARAPET_TOP - PLINTH_Y, 0.26, 8.47, PLINTH_Y + (PARAPET_TOP - PLINTH_Y) * 0.5, SOUTH_OUTER_Z + 0.10, {
    color: COL_TAN,
    worldUvScale: 0.26,
  });

  // Central horizontal white spandrel beam below upper blue glazing (y = 2.98..3.46)
  batch.addBox('plaster', 7.56, 0.48, 0.34, 0, 3.22, SOUTH_OUTER_Z + 0.15, {
    color: COL_WHITE,
    worldUvScale: 0.35,
  });
  batch.addBox('plaster', 7.50, 0.04, 0.26, 0, 2.96, SOUTH_OUTER_Z + 0.12, {
    color: COL_CREAM_SHADOW,
    worldUvScale: 0.4,
  });

  // Upper central deep blue glazing curtain wall (y = 3.46..5.16) separated by bold white posts
  const glassW = 7.26;
  const glassH = 1.72;
  const glassCy = 4.31;
  batch.add('deepGlass', new THREE.PlaneGeometry(glassW, glassH), {
    pos: [0, glassCy, SOUTH_OUTER_Z + 0.045],
  });
  // Four tall vertical bays separated by crisp white square posts
  for (const postX of [-3.62, -1.81, 0, 1.81, 3.62]) {
    batch.addBox('plaster', 0.24, glassH + 0.04, 0.28, postX, glassCy, SOUTH_OUTER_Z + 0.16, {
      color: COL_WHITE,
      worldUvScale: 0.38,
    });
  }
  // Subtle dark aluminum transom bar & side vertical frames across upper blue glazing
  batch.addBox('blackMetal', glassW, 0.055, 0.06, 0, glassCy + 0.22, SOUTH_OUTER_Z + 0.085, {
    color: COL_BLACK_METAL,
  });
  batch.addBox('blackMetal', glassW, 0.055, 0.08, 0, 3.48, SOUTH_OUTER_Z + 0.09, {
    color: COL_BLACK_METAL,
  });

  // Wide projecting DEEP MUTED-ROSE FASCIA crowning central upper glazing (y = 5.16..6.48, proud to z = 7.13)
  const fasciaW = 7.82;
  const fasciaH = 1.32;
  const fasciaD = 0.68;
  const fasciaCz = SOUTH_OUTER_Z + fasciaD * 0.5;
  batch.addBox('terracotta', fasciaW, fasciaH, fasciaD, 0, 5.16 + fasciaH * 0.5, fasciaCz, {
    color: COL_RED_FASCIA,
    worldUvScale: 0.30,
  });
  // Crisp white coping cap on top of wide red fascia + dark throat drip groove, soffit underside & subtle drip streak
  batch.addBox('plaster', fasciaW + 0.14, 0.12, fasciaD + 0.12, 0, 6.54, fasciaCz + 0.01, {
    color: COL_WHITE,
    worldUvScale: 0.38,
  });
  batch.addBox('concrete', fasciaW + 0.06, 0.022, fasciaD + 0.05, 0, 6.469, fasciaCz + 0.005, {
    color: COL_PLINTH_DAMP,
    worldUvScale: 0.46,
  });
  batch.addBox('plaster', fasciaW - 0.06, 0.036, fasciaD - 0.06, 0, 5.142, fasciaCz - 0.01, {
    color: COL_SOFFIT,
    worldUvScale: 0.42,
  });
  addRainStreakStrip(batch, 0, 6.46, SOUTH_OUTER_Z + fasciaD, fasciaW - 0.12, 0.32, 0, 0.010);

  // Ground floor dark blue-tinted lobby windows flanking the open central passage (z = 6.48, outside ±1.44)
  for (const sx of [-1, 1]) {
    addBlackWindowPair(batch, sx * 2.86, 1.72, SOUTH_OUTER_Z + 0.02, 1.78, 2.22, 0, false);
  }

  // ---- 5. Projecting Ochre Rectangular Entrance Portal (z = 6.45..7.80) + Metallic GIRLS HOSTEL ----
  const pierW = PORTAL_PIER_OUTER_X - PASSAGE_HALF_W; // 0.64m
  const pierD = 0.86;
  const pierCz = PORTAL_FRONT_Z - pierD * 0.5;
  for (const sx of [-1, 1]) {
    const px = sx * (PASSAGE_HALF_W + pierW * 0.5);
    batch.addBox('concrete', pierW, PLINTH_DAMP_H, pierD, px, PLINTH_DAMP_H * 0.5, pierCz, {
      color: COL_PLINTH_DAMP,
      worldUvScale: 0.32,
    });
    batch.addBox('concrete', pierW, PLINTH_Y - PLINTH_DAMP_H, pierD, px, PLINTH_DAMP_H + (PLINTH_Y - PLINTH_DAMP_H) * 0.5, pierCz, {
      color: COL_PLINTH,
      worldUvScale: 0.28,
    });
    batch.addBox('concrete', pierW + 0.06, 0.055, pierD + 0.06, px, PLINTH_Y + 0.01, pierCz, {
      color: COL_PLINTH_CAP,
      worldUvScale: 0.45,
    });
    batch.addBox('terracotta', pierW, PORTAL_TOP_Y - PLINTH_Y, pierD, px, PLINTH_Y + (PORTAL_TOP_Y - PLINTH_Y) * 0.5, pierCz, {
      color: COL_OCHRE,
      worldUvScale: 0.26,
    });
  }
  // Projecting rectangular ochre header beam spanning portal piers (underside y = 2.98, well above 2.65!)
  const portalW = PORTAL_PIER_OUTER_X * 2;
  const headerH = PORTAL_TOP_Y - 2.98;
  batch.addBox('terracotta', portalW, headerH, pierD, 0, 2.98 + headerH * 0.5, pierCz, {
    color: COL_OCHRE,
    worldUvScale: 0.26,
  });
  // Thin crisp white coping lip atop the ochre rectangular portal + drip groove & subtle rainwater drip streak
  batch.addBox('plaster', portalW + 0.12, 0.08, pierD + 0.10, 0, PORTAL_TOP_Y + 0.04, pierCz, {
    color: COL_WHITE,
    worldUvScale: 0.4,
  });
  batch.addBox('concrete', portalW + 0.04, 0.018, pierD + 0.04, 0, PORTAL_TOP_Y - 0.008, pierCz, {
    color: COL_PLINTH_DAMP,
    worldUvScale: 0.46,
  });
  addRainStreakStrip(batch, 0, PORTAL_TOP_Y - 0.016, PORTAL_FRONT_Z, portalW - 0.12, 0.28, 0, 0.008);
  // Side ochre wing beam joining left of portal cleanly along spandrel line (clear of blue upper glazing)
  batch.addBox('plaster', 4.44, 0.48, 0.44, -4.28, 3.22, PORTAL_BACK_Z + 0.34, {
    color: COL_OCHRE,
    worldUvScale: 0.28,
  });

  // Flat canopy roof slab bridging from front of white spandrel to portal header (clear above passage y = 2.98)
  const canopyStartZ = SOUTH_OUTER_Z + 0.31;
  const canopyD = PORTAL_FRONT_Z - pierD - canopyStartZ;
  const canopyCz = canopyStartZ + canopyD * 0.5;
  batch.addBox('plaster', portalW - 0.04, 0.40, canopyD + 0.02, 0, 3.18, canopyCz, {
    color: COL_WHITE,
    worldUvScale: 0.34,
  });
  // Clean shaded soffit ceiling spanning under entire portal + canopy (y = 2.966, clear above y = 2.65!)
  batch.addBox('plaster', PASSAGE_HALF_W * 2 - 0.02, 0.028, PORTAL_FRONT_Z - PORTAL_BACK_Z - 0.06, 0, 2.966, (PORTAL_FRONT_Z + PORTAL_BACK_Z) * 0.5, {
    color: COL_SOFFIT,
    worldUvScale: 0.4,
  });

  // Metallic raised "GIRLS HOSTEL" letters mounted on front ochre portal header (z = 7.80)
  batch.add('signShadow', new THREE.PlaneGeometry(3.05, 0.56), {
    pos: [0.02, 3.66, PORTAL_FRONT_Z + 0.016],
  });
  batch.add('metallicSign', new THREE.PlaneGeometry(3.05, 0.56), {
    pos: [0, 3.68, PORTAL_FRONT_Z + 0.036],
  });

  // ---- 5b. Solid Gray Stone Central Staircase, Paved Landing & Corridor (no lawn through portal!) ----
  const entryLandingY = 0.45;
  const entryW = PASSAGE_HALF_W * 2; // 2.88m spans cleanly under inner liner cheeks
  const entrySteps = 5;
  const entryStepD = 0.20;
  const entryFrontZ = 7.94;
  const entryTopZ = entryFrontZ - entrySteps * entryStepD; // 6.94m (meets inner portal pier line)

  // Solid gray stone central steps rising from y = 0.00 -> 0.45 (BoxGeometry guarantees upward +Y normals)
  for (let s = 0; s < entrySteps; s++) {
    const h = ((s + 1) / entrySteps) * entryLandingY;
    const zBack = entryFrontZ - s * entryStepD;
    const cz = zBack - entryStepD * 0.5;
    batch.addBox('concrete', entryW - 0.004, h, entryStepD, 0, h * 0.5, cz, {
      color: s % 2 === 0 ? COL_CONCRETE : COL_CONCRETE_DARK,
      worldUvScale: 0.42,
    });
    // Subtle lighter stone tread nosing cap for crisp step readability (no z-fighting with riser)
    batch.addBox('concrete', entryW - 0.04, 0.018, 0.045, 0, h + 0.009, zBack - 0.0225, {
      color: COL_COPING,
      worldUvScale: 0.5,
    });
  }

  // Solid paved portal landing + corridor slab extending cleanly back to courtyard edge (z = 3.73..6.94)
  // Stays strictly outside courtyard (z ≥ 3.73) with no crossing rail; solid to y = 0 hides lawn completely.
  const corridorLen = entryTopZ - COURTYARD_Z;
  const corridorCz = COURTYARD_Z + corridorLen * 0.5;
  batch.addBox('concrete', entryW - 0.004, entryLandingY, corridorLen, 0, entryLandingY * 0.5, corridorCz, {
    color: COL_RAMP_TOP,
    worldUvScale: 0.34,
  });
  // Slight raised threshold strip facing the courtyard edge for clean masonry termination
  batch.addBox('concrete', entryW - 0.04, 0.022, 0.14, 0, entryLandingY + 0.011, COURTYARD_Z + 0.07, {
    color: COL_CONCRETE_DARK,
    worldUvScale: 0.45,
  });

  // ---- 6. Gray Steps, Right Accessible Ramp & Black Railings (strictly clear of x±1.35!) ----
  // Right raised veranda terrace behind/beside portal pier (x = 2.08..3.85, z = 6.45..7.18, y = 0..0.54)
  batch.addBox('concrete', 1.78, PLINTH_Y, 0.74, 2.97, PLINTH_Y * 0.5, 6.82, {
    color: COL_CONCRETE,
    worldUvScale: 0.34,
  });
  // Gray concrete steps (4 crisp treads) leading up to right landing (x = 2.08..3.16, z = 7.18..7.94)
  const stepCount = 4;
  for (let s = 0; s < stepCount; s++) {
    const sh = PLINTH_Y / stepCount;
    const h = (s + 1) * sh;
    const depth = 0.74 / stepCount;
    const cz = 7.92 - (s + 0.5) * depth;
    batch.addBox('concrete', 1.08, h, depth + 0.01, 2.62, h * 0.5, cz, {
      color: s % 2 === 0 ? COL_CONCRETE : COL_CONCRETE_DARK,
      worldUvScale: 0.42,
    });
  }
  // Low concrete landing curb apron under steps/ramp edge (stays inside z ≤ 7.96)
  batch.addBox('concrete', 6.50, 0.055, 1.46, 5.33, 0.0275, 7.20, {
    color: COL_RAMP_TOP,
    worldUvScale: 0.28,
  });

  // Sloped concrete accessible ramp sweeping down from right landing (x = 3.16, y = 0.54) to (x = 8.42, y = 0.09)
  const rampShape = new THREE.Shape();
  rampShape.moveTo(3.16, 0.056);
  rampShape.lineTo(8.42, 0.056);
  rampShape.lineTo(8.42, 0.095);
  rampShape.lineTo(3.16, PLINTH_Y);
  rampShape.closePath();
  const rampGeom = new THREE.ExtrudeGeometry(rampShape, {
    depth: 1.05,
    bevelEnabled: false,
  });
  // Span z ∈ [6.75, 7.80]
  rampGeom.translate(0, 0, 6.75);
  batch.add('concrete', rampGeom, { color: COL_RAMP_TOP, worldUvScale: 0.34 });

  // Solid concrete side cheek wall along the front face of the ramp for authentic mass
  const curbShape = new THREE.Shape();
  curbShape.moveTo(3.16, 0.056);
  curbShape.lineTo(8.42, 0.056);
  curbShape.lineTo(8.42, 0.14);
  curbShape.lineTo(3.16, PLINTH_Y + 0.07);
  curbShape.closePath();
  const curbGeom = new THREE.ExtrudeGeometry(curbShape, {
    depth: 0.11,
    bevelEnabled: false,
  });
  curbGeom.translate(0, 0, 7.805);
  batch.add('concrete', curbGeom, { color: COL_CONCRETE_DARK, worldUvScale: 0.38 });

  // Left-side compact gray steps leading from forecourt to left veranda edge (strictly outside x < -2.08!)
  for (let s = 0; s < 3; s++) {
    const sh = PLINTH_Y / 3;
    const h = (s + 1) * sh;
    const depth = 0.23;
    const cz = 7.64 - s * depth;
    batch.addBox('concrete', 1.24, h, depth + 0.01, -2.72, h * 0.5, cz, {
      color: s % 2 === 0 ? COL_CONCRETE : COL_CONCRETE_DARK,
      worldUvScale: 0.42,
    });
  }
  batch.addBox('concrete', 1.76, PLINTH_Y, 0.56, -2.96, PLINTH_Y * 0.5, 6.73, {
    color: COL_CONCRETE,
    worldUvScale: 0.34,
  });

  // Slender black steel handrails (ramp front & rear, right steps, left steps, upper landing)
  addSlopedRailing(batch, 3.16, PLINTH_Y + 0.07, 7.855, 8.42, 0.14, 7.855, 0.88, 0.86);
  addSlopedRailing(batch, 3.16, PLINTH_Y, 6.80, 8.42, 0.09, 6.80, 0.88, 0.86);
  addSlopedRailing(batch, 2.12, 0.055, 7.90, 2.12, PLINTH_Y, 7.16, 0.88, 0.45);
  addSlopedRailing(batch, 3.14, 0.055, 7.90, 3.14, PLINTH_Y, 7.16, 0.88, 0.45);
  addSlopedRailing(batch, 2.12, PLINTH_Y, 7.16, 3.16, PLINTH_Y, 7.16, 0.86, 0.52);
  addSlopedRailing(batch, -2.14, 0.055, 7.68, -2.14, PLINTH_Y, 7.00, 0.86, 0.42);
  addSlopedRailing(batch, -3.32, 0.055, 7.68, -3.32, PLINTH_Y, 7.00, 0.86, 0.42);

  // ---- 7. Side & Rear Exterior Facades (Consistent Tan + White Recessed Panels + Black Window Pairs) ----
  // North (-Z) rear facade (3 crisp wide ivory recessed bays separated by golden-tan piers)
  for (const bx of [-5.2, 0, 5.2]) {
    addFramedIvoryBay(batch, bx, NORTH_OUTER_Z, 3.65, Math.PI, 2);
  }
  // West (-X) side facade (south portion occupied by tall corner stair tower, so 2 crisp bays north of tower)
  for (const bz of [-4.45, 0.55]) {
    addFramedIvoryBay(batch, -WING_OUTER_X, bz, 3.45, -Math.PI * 0.5, 2);
  }
  // East (+X) side facade (3 balanced bays spanning full depth)
  for (const bz of [-4.3, 0, 4.3]) {
    addFramedIvoryBay(batch, WING_OUTER_X, bz, 3.15, Math.PI * 0.5, 2);
  }

  // ---- 8. Exterior Rainwater Downpipes (clear of windows, pilasters, portal & stair tower) ----
  addRainDownpipe(batch, WING_OUTER_X, 6.18, Math.PI * 0.5);
  addRainDownpipe(batch, -8.22, NORTH_OUTER_Z, Math.PI);
  addRainDownpipe(batch, 8.22, NORTH_OUTER_Z, Math.PI);
  addRainDownpipe(batch, -WING_OUTER_X, -2.05, -Math.PI * 0.5);
  addRainDownpipe(batch, WING_OUTER_X, 2.15, Math.PI * 0.5);

  // ---- 9. Preserved Roof Detail (Solar Strips, Secondary Stairhead Mumty, Overhead Water Tanks, Vents) ----
  // Prominent north (-Z) solar ribbon (clear of north-east water tank bank at x ∈ [2.96, 5.24])
  addRoofSolarStrip(batch, -2.20, ROOF_SLAB_TOP, -5.58, 8, 1, 0);
  // South-east roof solar strip (clear of red fascia cap & front-left stair tower)
  addRoofSolarStrip(batch, 6.08, ROOF_SLAB_TOP, 5.10, 4, 1, 0);
  // East (+X) & West (-X) wing solar strips
  addRoofSolarStrip(batch, 6.92, ROOF_SLAB_TOP, -0.35, 5, 1, Math.PI * 0.5);
  addRoofSolarStrip(batch, -6.92, ROOF_SLAB_TOP, -0.85, 4, 1, Math.PI * 0.5);

  // Rear-east stairhead mumty (mirrors real hostel rooftop utility mass)
  const mX = 6.90;
  const mZ = -5.55;
  batch.addBox('plaster', 2.45, 1.88, 2.25, mX, ROOF_SLAB_TOP + 0.94, mZ, {
    color: COL_TAN,
    worldUvScale: 0.28,
  });
  batch.addBox('concrete', 2.58, 0.14, 2.38, mX, ROOF_SLAB_TOP + 1.95, mZ, {
    color: COL_ROOF_SLAB,
    worldUvScale: 0.36,
  });
  // Recessed metal stairhead door facing south toward inner roof walkway
  batch.addBox('blackMetal', 0.72, 1.40, 0.045, mX, ROOF_SLAB_TOP + 0.70, mZ + 1.14, {
    color: 0x334047,
  });
  batch.addBox('plaster', 0.88, 0.07, 0.12, mX, ROOF_SLAB_TOP + 1.44, mZ + 1.16, {
    color: COL_WHITE,
    worldUvScale: 0.42,
  });

  // Overhead ribbed Sintex water tank bank on north-east roof wing
  addRoofWaterTanks(batch, 4.10, ROOF_SLAB_TOP, -5.58);

  // Subtle rooftop plumbing vent pipes (clear of solar strips & tank bank)
  for (const [vx, vz] of [
    [-7.45, -5.55],
    [6.15, 2.95],
  ] as Array<[number, number]>) {
    batch.addCylinder('props', 0.055, 0.055, 0.54, 8, vx, ROOF_SLAB_TOP + 0.27, vz, {
      color: 0xbac2c6,
    });
  }

  // Rising-damp skirt along front portal piers
  for (const sx of [-1, 1]) {
    const px = sx * (PASSAGE_HALF_W + pierW * 0.5);
    addRisingDampSkirt(batch, px, 0, PORTAL_FRONT_Z, pierW - 0.02, PLINTH_Y, 0, 0.009);
  }

  // ---- 10. Emit Merged Static Meshes ----
  const emit = (
    bucket: string,
    mat: THREE.Material,
    name: string,
    castShadow = true,
    receiveShadow = true,
  ): void => {
    const mesh = batch.buildMesh(bucket, mat, { name, castShadow, receiveShadow });
    if (mesh) root.add(mesh);
  };

  emit('plaster', materials.plaster, 'girls-hostel-plaster');
  emit('terracotta', materials.terracotta, 'girls-hostel-terracotta');
  emit('concrete', materials.concrete, 'girls-hostel-concrete');
  emit('risingDamp', materials.risingDamp, 'girls-hostel-rising-damp', false, false);
  emit('rainStreak', materials.rainStreak, 'girls-hostel-rain-streaks', false, false);
  emit('paintedMullion', materials.paintedMullion, 'girls-hostel-painted-mullions');
  emit('blackMetal', materials.blackMetal, 'girls-hostel-metal');
  emit('deepGlass', materials.deepGlass, 'girls-hostel-deep-glass', false, true);
  emit('grilleGlass', materials.grilleGlass, 'girls-hostel-grille-glass', false, true);
  emit('signShadow', materials.signShadow, 'girls-hostel-sign-shadow', false, false);
  emit('metallicSign', materials.metallicSign, 'girls-hostel-sign', false, true);
  emit('solarPanel', materials.solarPanel, 'girls-hostel-solar');
  emit('props', materials.props, 'girls-hostel-props');
}
