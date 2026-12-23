import * as THREE from 'three';
import type { GeometryBatcher } from './campusGeometry';
import type { HostelId } from './hostelTextures';

/** Shared vertical and horizontal datum matching hostel.ts. */
export interface BoysFacadeDims {
  groundY: number;
  plinthY: number;
  floorH: number;
  floors: number;
  roofY: number;
  parapetTop: number;
  outerW: number;
  outerD: number;
  wingThick: number;
}

const TAN_TOWER_HEX = 0xd6be96;
const TAN_BAND_HEX = 0xcfb288;
const OCHRE_PORTAL_HEX = 0xdcc59e;
const IVORY_HEX = 0xf1e6cf;
const COPING_CAP_HEX = 0xe8dec8;
const COPING_SHADOW_HEX = 0x8c7f6c;
const BRICK_RED_HEX = 0xc45c4a;
const BRICK_RED_DARK_HEX = 0x8d3b2e;
const PLINTH_HEX = 0x595249;
const PLINTH_DAMP_HEX = 0x423d37;
const PLINTH_LEDGE_HEX = 0x787065;
const STEP_HEX = 0x7e776c;
const DARK_STEEL_HEX = 0x2a333a;
const DARK_FRAME_HEX = 0x1f2428;
const LETTER_BRONZE_HEX = 0x2d241e;
const LETTER_SHADOW_HEX = 0x6f5d42;
const DOOR_WOOD_HEX = 0x6a3f2a;

/** Creates a reflective institutional blue glazing texture with subtle diagonal sky sheen. */
export function createBoysBlueGlassTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for boys hostel blue glass');
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#2a5d9e');
  grad.addColorStop(0.26, '#14305c');
  grad.addColorStop(0.60, '#0a1933');
  grad.addColorStop(1.0, '#050d1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft diagonal cloud/sky reflection streaks matching official photos
  const streak = (x0: number, width: number, skew: number, alpha: number): void => {
    ctx.fillStyle = `rgba(218, 238, 255, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + width, 0);
    ctx.lineTo(x0 + width - skew, h);
    ctx.lineTo(x0 - skew, h);
    ctx.closePath();
    ctx.fill();
  };
  streak(48, 56, 44, 0.34);
  streak(128, 22, 34, 0.19);
  streak(196, 44, 40, 0.26);

  // Subtle horizontal cloud band highlight near top
  const band = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.34);
  band.addColorStop(0.0, 'rgba(226, 242, 255, 0.0)');
  band.addColorStop(0.5, 'rgba(226, 242, 255, 0.30)');
  band.addColorStop(1.0, 'rgba(226, 242, 255, 0.0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, h * 0.08, w, h * 0.26);

  // Slight dark interior perimeter vignette
  ctx.strokeStyle = 'rgba(5, 12, 24, 0.58)';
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

/**
 * Geometric uppercase stroke glyphs for raised individual 3D portal letters.
 * Each rect is normalized [x0, y0, x1, y1] within [0..advance] x [0..1].
 * Built as solid extruded boxes to guarantee clean outward normals and zero winding bugs.
 */
interface StrokeGlyph {
  w: number;
  rects: ReadonlyArray<readonly [number, number, number, number]>;
}

const T = 0.20;
const GLYPH_MAP: Readonly<Record<string, StrokeGlyph>> = {
  B: {
    w: 0.72,
    rects: [
      [0, 0, T, 1],
      [0, 0.80, 0.56, 1],
      [0, 0.41, 0.58, 0.60],
      [0, 0, 0.58, T],
      [0.48, 0.56, 0.68, 0.86],
      [0.50, 0.14, 0.70, 0.45],
    ],
  },
  O: {
    w: 0.76,
    rects: [
      [0, 0.10, T, 0.90],
      [0.56, 0.10, 0.76, 0.90],
      [0.10, 0.80, 0.66, 1],
      [0.10, 0, 0.66, T],
    ],
  },
  Y: {
    w: 0.72,
    rects: [
      [0.26, 0, 0.46, 0.48],
      [0, 0.62, 0.20, 1],
      [0.52, 0.62, 0.72, 1],
      [0.12, 0.44, 0.36, 0.68],
      [0.36, 0.44, 0.60, 0.68],
    ],
  },
  S: {
    w: 0.68,
    rects: [
      [0.06, 0.80, 0.66, 1],
      [0, 0.50, T, 0.92],
      [0.06, 0.41, 0.62, 0.60],
      [0.48, 0.08, 0.68, 0.50],
      [0.02, 0, 0.62, T],
    ],
  },
  H: {
    w: 0.74,
    rects: [
      [0, 0, T, 1],
      [0.54, 0, 0.74, 1],
      [T, 0.40, 0.54, 0.60],
    ],
  },
  T: {
    w: 0.68,
    rects: [
      [0, 0.80, 0.68, 1],
      [0.24, 0, 0.44, 0.82],
    ],
  },
  E: {
    w: 0.66,
    rects: [
      [0, 0, T, 1],
      [T, 0.80, 0.64, 1],
      [T, 0.41, 0.56, 0.60],
      [T, 0, 0.66, T],
    ],
  },
  L: {
    w: 0.62,
    rects: [
      [0, 0, T, 1],
      [T, 0, 0.62, T],
    ],
  },
  '1': {
    w: 0.46,
    rects: [
      [0.16, 0, 0.36, 1],
      [0.04, 0.74, 0.22, 0.92],
      [0.04, 0, 0.46, 0.16],
    ],
  },
  '2': {
    w: 0.68,
    rects: [
      [0.04, 0.80, 0.64, 1],
      [0.48, 0.46, 0.68, 0.86],
      [0.08, 0.40, 0.60, 0.58],
      [0, 0.08, T, 0.46],
      [0, 0, 0.68, T],
    ],
  },
};

function addRaisedPortalLetters(
  batch: GeometryBatcher,
  text: string,
  cx: number,
  cy: number,
  frontZ: number,
  capH: number,
): void {
  const track = 0.20 * capH;
  const spaceW = 0.42 * capH;
  let totalW = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === ' ') {
      totalW += spaceW;
    } else {
      totalW += (GLYPH_MAP[ch]?.w ?? 0.6) * capH;
    }
    if (i < text.length - 1) totalW += track;
  }

  let cursorX = cx - totalW * 0.5;
  const baseY = cy - capH * 0.5;
  const depth = 0.042;
  const isDigit = (c: string): boolean => c === '1' || c === '2';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === ' ') {
      cursorX += spaceW + track;
      continue;
    }
    const g = GLYPH_MAP[ch];
    if (!g) {
      cursorX += 0.6 * capH + track;
      continue;
    }
    const col = isDigit(ch) ? BRICK_RED_HEX : LETTER_BRONZE_HEX;
    for (const [x0, y0, x1, y1] of g.rects) {
      const rw = (x1 - x0) * capH;
      const rh = (y1 - y0) * capH;
      const rx = cursorX + (x0 + x1) * 0.5 * capH;
      const ry = baseY + (y0 + y1) * 0.5 * capH;
      // Subtle cast-shadow backing plate slightly down/right behind each stroke
      batch.addBox('darkMetal', rw + 0.008, rh + 0.008, 0.012, rx + 0.010, ry - 0.010, frontZ + 0.007, {
        color: LETTER_SHADOW_HEX,
      });
      // Solid raised individual glyph stroke
      batch.addBox('darkMetal', rw, rh, depth, rx, ry, frontZ + depth * 0.5 + 0.006, {
        color: col,
      });
    }
    cursorX += g.w * capH + track;
  }
}

/**
 * Places a dark punched rectangular window set inside crisp masonry reveals
 * with an RCC sunshade chhajja hood and rain-drip concrete sill.
 * `dirZ` is +1 for +Z front walls and -1 for -Z rear walls.
 */
function addDarkPunchedWindow(
  batch: GeometryBatcher,
  cx: number,
  cy: number,
  wallZ: number,
  w: number,
  h: number,
  dirZ: 1 | -1 = 1,
): void {
  const halfW = w * 0.5;
  const halfH = h * 0.5;

  // Recessed dark glazing plane tucked back inside thick masonry cavity
  batch.addBox('darkWindow', w, h, 0.016, cx, cy, wallZ + dirZ * 0.008, {
    color: 0xffffff,
  });

  // Satin dark aluminum perimeter frame + center vertical mullion + mid glazing bar
  // (stepped in Z to eliminate any intersection Z-fighting)
  const ft = 0.026;
  const innerH = h - ft * 2;
  batch.addBox('darkMetal', w, ft, 0.028, cx, cy + halfH - ft * 0.5, wallZ + dirZ * 0.024, { color: DARK_FRAME_HEX });
  batch.addBox('darkMetal', w, ft, 0.028, cx, cy - halfH + ft * 0.5, wallZ + dirZ * 0.024, { color: DARK_FRAME_HEX });
  batch.addBox('darkMetal', ft, innerH, 0.024, cx - halfW + ft * 0.5, cy, wallZ + dirZ * 0.022, { color: DARK_FRAME_HEX });
  batch.addBox('darkMetal', ft, innerH, 0.024, cx + halfW - ft * 0.5, cy, wallZ + dirZ * 0.022, { color: DARK_FRAME_HEX });
  batch.addBox('darkMetal', 0.018, innerH, 0.020, cx, cy, wallZ + dirZ * 0.020, { color: 0x31383f });
  batch.addBox('darkMetal', w - ft * 2, 0.012, 0.014, cx, cy + h * 0.14, wallZ + dirZ * 0.018, { color: 0x2b3238 });

  // Crisp recessed plaster reveal cheeks projecting proud for authentic thick brick masonry depth
  const cheekW = 0.030;
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', cheekW, h, 0.072, cx + sx * (halfW + cheekW * 0.5), cy, wallZ + dirZ * 0.036, {
      color: 0xc2b6a2,
      worldUvScale: 0.48,
    });
  }

  // Deep lintel head shadow immediately beneath the chhajja soffit (no Y overlap)
  batch.addBox('ivoryConcrete', w + cheekW * 2, 0.022, 0.074, cx, cy + halfH + 0.011, wallZ + dirZ * 0.037, {
    color: 0x7c7264,
    worldUvScale: 0.48,
  });

  // Projecting Bihar PWD RCC sunshade chhajja: shaded soffit, horizontal fascia slab & non-intersecting sloped cap
  const chhajjaW = w + 0.092;
  const chhajjaD = 0.140;
  // Crisp dark shaded soffit groove tucked flush between lintel top (+0.022) and fascia bottom (+0.034)
  batch.addBox('concreteGrey', chhajjaW - 0.016, 0.012, chhajjaD - 0.022, cx, cy + halfH + 0.028, wallZ + dirZ * ((chhajjaD - 0.022) * 0.5 + 0.002), {
    color: 0x676055,
    worldUvScale: 0.48,
  });
  // Flat RCC sunshade slab & drip nose (+0.034 .. +0.060)
  batch.addBox('concreteGrey', chhajjaW, 0.026, chhajjaD, cx, cy + halfH + 0.047, wallZ + dirZ * (chhajjaD * 0.5 + 0.002), {
    color: COPING_CAP_HEX,
    worldUvScale: 0.44,
  });
  // Rain-shedding sloped top cap seated cleanly above the flat fascia (+0.060+ with zero intersection)
  const capD = chhajjaD - 0.018;
  const capSlope = 0.12;
  const capDrop = capD * 0.5 * Math.sin(capSlope);
  batch.addBox('concreteGrey', chhajjaW - 0.010, 0.014, capD, cx, cy + halfH + 0.067 + capDrop, wallZ + dirZ * (capD * 0.5 + 0.002), {
    rot: [dirZ * capSlope, 0, 0],
    color: 0xc8bfb0,
    worldUvScale: 0.46,
  });

  // Projecting concrete window sill with sloped top, front rain-drip nosing & underside throat shadow
  const sillW = w + 0.084;
  const sillD = 0.096;
  const sillTopY = cy - halfH;
  batch.addBox('concreteGrey', sillW, 0.026, sillD, cx, sillTopY - 0.013, wallZ + dirZ * (sillD * 0.5 + 0.002), {
    color: 0xb6ada0,
    worldUvScale: 0.48,
  });
  // Subtle outward-sloped rain-shedding top surface cap
  batch.addBox('concreteGrey', sillW - 0.008, 0.008, sillD - 0.010, cx, sillTopY - 0.002, wallZ + dirZ * (sillD * 0.5 + 0.002), {
    rot: [dirZ * 0.08, 0, 0],
    color: 0xc9c0b2,
    worldUvScale: 0.46,
  });
  // Crisp front drip-lip nosing hanging down along the outer underside edge of the sill
  batch.addBox('concreteGrey', sillW, 0.014, 0.018, cx, sillTopY - 0.033, wallZ + dirZ * (sillD - 0.007), {
    color: 0x999083,
    worldUvScale: 0.48,
  });
  // Recessed dark throat shadow groove directly behind the drip lip
  batch.addBox('concreteGrey', sillW - 0.018, 0.014, 0.058, cx, sillTopY - 0.033, wallZ + dirZ * 0.030, {
    color: 0x5c554b,
    worldUvScale: 0.48,
  });
  // Soft vertical wall shadow band beneath the sill overhang
  batch.addBox('ivoryConcrete', sillW - 0.016, 0.020, 0.012, cx, sillTopY - 0.050, wallZ + dirZ * 0.006, {
    color: 0x7e7567,
    worldUvScale: 0.48,
  });
}

/** Places a dark weathered concrete plinth strip with two-tier damp ground contact band and top drip ledge. */
function addWeatheredPlinth(
  batch: GeometryBatcher,
  w: number,
  h: number,
  d: number,
  cx: number,
  groundY: number,
  cz: number,
): void {
  const cy = groundY + h * 0.5;
  batch.addBox('concreteGrey', w, h, d, cx, cy, cz, {
    color: PLINTH_HEX,
    worldUvScale: 0.30,
  });
  // Darkest wet splash / ground contact fillet right where plinth meets concrete apron
  const wetH = Math.min(h * 0.18, 0.058);
  batch.addBox('concreteGrey', w + 0.028, wetH, d + 0.028, cx, groundY + wetH * 0.5, cz, {
    color: 0x2f2b26,
    worldUvScale: 0.42,
  });
  // Mid-height capillary rising-damp concrete transition band
  const dampH = Math.min(h * 0.34, 0.118);
  batch.addBox('concreteGrey', w + 0.018, dampH, d + 0.018, cx, groundY + wetH + dampH * 0.5, cz, {
    color: PLINTH_DAMP_HEX,
    worldUvScale: 0.35,
  });
  // Crisp underside shadow throat tucked directly below the beveled drip-cap ledge
  batch.addBox('concreteGrey', w + 0.020, 0.018, d + 0.020, cx, groundY + h - 0.051, cz, {
    color: 0x3b3630,
    worldUvScale: 0.42,
  });
  // Crisp beveled drip-cap ledge separating plinth from dry matte plaster above
  batch.addBox('concreteGrey', w + 0.048, 0.042, d + 0.048, cx, groundY + h - 0.021, cz, {
    color: PLINTH_LEDGE_HEX,
    worldUvScale: 0.40,
  });
}

/** Places a sloped right-side entrance ramp with crisp dark steel railing matching official photos. */
function addRightRailedRamp(
  batch: GeometryBatcher,
  startX: number,
  endX: number,
  groundY: number,
  topY: number,
  zCenter: number,
  rampDepth: number,
): void {
  const dx = endX - startX; // negative (ramps UP going left toward portal)
  const run = Math.abs(dx);
  const rise = topY - groundY;
  const midX = (startX + endX) * 0.5;
  const segs = 10;
  // Solid abutted stepped wedge slabs (exact segment widths avoid coplanar side Z-fighting)
  const segW = run / segs;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const h = rise * t1;
    const sx = startX - (t0 + t1) * 0.5 * run;
    batch.addBox('concreteGrey', segW, h, rampDepth, sx, groundY + h * 0.5, zCenter, {
      color: STEP_HEX,
      worldUvScale: 0.4,
    });
  }
  // Smooth sloped top surface slab slightly wider than core to prevent side Z-fighting
  const slopeLen = Math.hypot(run, rise);
  const slopeAngle = Math.atan2(rise, run);
  batch.addBox('concreteGrey', slopeLen, 0.055, rampDepth + 0.032, midX, groundY + rise * 0.5 + 0.008, zCenter, {
    rot: [0, 0, -slopeAngle],
    color: 0xb0a99d,
    worldUvScale: 0.35,
  });

  // Painted dark-steel ramp handrail along the front edge
  const railZ = zCenter + rampDepth * 0.5 - 0.05;
  const railH = 0.66;
  const posts = 4;
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const px = startX - t * run;
    const py = groundY + t * rise;
    batch.addBox('darkMetal', 0.032, railH, 0.032, px, py + railH * 0.5, railZ, {
      color: DARK_STEEL_HEX,
    });
  }
  // Top & mid inclined rails
  batch.addBox('darkMetal', slopeLen + 0.06, 0.034, 0.034, midX, groundY + rise * 0.5 + railH, railZ, {
    rot: [0, 0, -slopeAngle],
    color: DARK_STEEL_HEX,
  });
  batch.addBox('darkMetal', slopeLen + 0.04, 0.020, 0.020, midX, groundY + rise * 0.5 + railH * 0.52, railZ, {
    rot: [0, 0, -slopeAngle],
    color: DARK_STEEL_HEX,
  });
}

/**
 * Faithfully builds the iconic +Z front facade & open rectangular portal gate
 * of Boys Hostel 1 and Boys Hostel 2 directly from the official campus photos.
 */
export function buildBoysFrontFacade(
  batch: GeometryBatcher,
  id: Extract<HostelId, 'boys1' | 'boys2'>,
  dims: BoysFacadeDims,
): void {
  const { groundY, plinthY, floorH, roofY, parapetTop, outerW, outerD } = dims;
  const hw = outerW * 0.5; // 8.20
  const hd = outerD * 0.5; // 6.50
  const plinthH = plinthY - groundY; // 0.36
  const plinthCy = groundY + plinthH * 0.5;

  // ---- 1. Two Outer Warm-Tan Stair Towers with Tall Narrow Blue Window Strips ----
  const towerW = 2.76;
  const towerInnerX = hw - 2.62; // 5.58
  const towerOuterX = towerInnerX + towerW; // 8.34
  const towerCxAbs = (towerInnerX + towerOuterX) * 0.5; // 6.96
  const towerFrontZ = hd + 0.88; // 7.38
  const towerBackZ = hd - 2.38; // 4.12
  const towerD = towerFrontZ - towerBackZ; // 3.26
  const towerCz = (towerFrontZ + towerBackZ) * 0.5;
  const towerTopY = parapetTop + 0.62; // 9.60 (commands skyline above wing parapet)
  const towerBodyH = towerTopY - plinthY;

  for (const sx of [-1, 1]) {
    const cx = sx * towerCxAbs;
    // Dark weathered damp plinth skirt with drip cap ledge
    addWeatheredPlinth(batch, towerW + 0.06, plinthH, towerD + 0.06, cx, groundY, towerCz);
    // Main tan stair tower mass
    batch.addBox('ivoryConcrete', towerW, towerBodyH, towerD, cx, plinthY + towerBodyH * 0.5, towerCz, {
      color: TAN_TOWER_HEX,
      worldUvScale: 0.24,
    });
    // Crisp roof parapet coping cap, upper bevel lip & flush underside rain-drip shadow line
    batch.addBox('ivoryConcrete', towerW + 0.14, 0.14, towerD + 0.14, cx, towerTopY + 0.045, towerCz, {
      color: COPING_CAP_HEX,
      worldUvScale: 0.35,
    });
    batch.addBox('ivoryConcrete', towerW + 0.10, 0.026, towerD + 0.10, cx, towerTopY + 0.128, towerCz, {
      color: 0xd4c9b2,
      worldUvScale: 0.40,
    });
    batch.addBox('ivoryConcrete', towerW + 0.06, 0.030, towerD + 0.06, cx, towerTopY - 0.040, towerCz, {
      color: COPING_SHADOW_HEX,
      worldUvScale: 0.42,
    });

    // Tall narrow reflective blue window strip centered on +Z face
    const stripW = 0.68;
    const stripBot = plinthY + 0.08; // 0.50
    const stripTop = 9.04;
    const stripH = stripTop - stripBot; // 8.54
    const stripCy = (stripBot + stripTop) * 0.5;

    // Crisp off-white vertical frame surround (trimmed to exact stripH to eliminate corner coplanar overlap)
    const frameThick = 0.085;
    for (const fx of [-1, 1]) {
      batch.addBox('ivoryConcrete', frameThick, stripH, 0.055, cx + fx * (stripW * 0.5 + frameThick * 0.5), stripCy, towerFrontZ + 0.022, {
        color: IVORY_HEX,
        worldUvScale: 0.45,
      });
    }
    batch.addBox('ivoryConcrete', stripW + frameThick * 2, frameThick, 0.058, cx, stripTop + frameThick * 0.5, towerFrontZ + 0.024, {
      color: IVORY_HEX,
      worldUvScale: 0.45,
    });
    batch.addBox('concreteGrey', stripW + frameThick * 2 + 0.04, 0.06, 0.075, cx, stripBot - 0.03, towerFrontZ + 0.032, {
      color: 0xb6aea2,
      worldUvScale: 0.45,
    });

    // Five stacked panes separated by crisp ivory horizontal transoms
    const panes = 5;
    const transomH = 0.068;
    const paneH = (stripH - transomH * (panes - 1)) / panes;
    for (let pIdx = 0; pIdx < panes; pIdx++) {
      const py = stripBot + pIdx * (paneH + transomH) + paneH * 0.5;
      // boys-hostel2.png shows the top pane on the right tower as a recessed dark opening
      const isDarkTopVent = id === 'boys2' && sx === 1 && pIdx === panes - 1;
      if (isDarkTopVent) {
        batch.addBox('darkWindow', stripW, paneH, 0.020, cx, py, towerFrontZ + 0.008, {
          color: 0x1c1e21,
        });
        batch.addBox('ivoryConcrete', stripW, 0.04, 0.048, cx, py + paneH * 0.5 - 0.02, towerFrontZ + 0.020, {
          color: 0xa09582,
        });
      } else {
        batch.add('blueGlass', new THREE.PlaneGeometry(stripW, paneH), {
          pos: [cx, py, towerFrontZ + 0.014],
        });
      }
      if (pIdx < panes - 1) {
        batch.addBox('ivoryConcrete', stripW, transomH, 0.048, cx, py + paneH * 0.5 + transomH * 0.5, towerFrontZ + 0.022, {
          color: IVORY_HEX,
          worldUvScale: 0.45,
        });
      }
    }

    // Small brown timber side door on the inner return wall of each tower (matches both photos!)
    const innerWallX = sx * towerInnerX;
    const doorDir = -sx; // faces inward toward center bay
    const doorZ = towerFrontZ - 0.44;
    batch.addBox('terracotta', 0.036, 1.38, 0.48, innerWallX + doorDir * 0.014, plinthY + 0.69, doorZ, {
      color: DOOR_WOOD_HEX,
      worldUvScale: 0.45,
    });
    batch.addBox('ivoryConcrete', 0.055, 0.05, 0.56, innerWallX + doorDir * 0.022, plinthY + 1.40, doorZ, {
      color: 0xa8926d,
    });
    // Subtle recessed architectural shadow groove near top of inner return wall
    batch.addBox('ivoryConcrete', 0.04, 0.30, 0.72, innerWallX + doorDir * 0.012, 8.20, towerFrontZ - 0.46, {
      color: 0xa9936d,
    });
  }

  // ---- 2. Symmetric Four-Storey Ivory Recessed Bays with Tan Pilasters & Upper Tan Band ----
  const frameHalfW = 2.42;
  // Vertical warm-tan pilasters linking plinth cleanly up into the horizontal band
  const bandBot = 5.78;
  const bandTop = 6.56;
  const pilasterH = bandBot - plinthY;
  const pilasterCy = plinthY + pilasterH * 0.5;
  for (const sx of [-1, 1]) {
    const bayOuterX = sx * towerInnerX; // ±5.58
    const bayInnerX = sx * frameHalfW; // ±2.42
    const bayCx = (bayOuterX + bayInnerX) * 0.5; // ±4.00
    const bayW = Math.abs(bayOuterX - bayInnerX); // 3.16

    // Crisp ivory front backing panel covering the full 4-storey recessed wing zone (clean over base wing)
    const bayFaceZ = hd + 0.012;
    addWeatheredPlinth(batch, bayW, plinthH, 0.10, bayCx, groundY, bayFaceZ + 0.02);
    batch.addBox('ivoryConcrete', bayW, roofY - plinthY, 0.04, bayCx, plinthY + (roofY - plinthY) * 0.5, bayFaceZ, {
      color: IVORY_HEX,
      worldUvScale: 0.28,
    });

    // Horizontal subtle cream floor stringcourse lines at Floor 1 & Floor 2 slabs
    for (const fl of [1, 2]) {
      const sy = plinthY + fl * floorH;
      batch.addBox('ivoryConcrete', bayW, 0.06, 0.055, bayCx, sy, bayFaceZ + 0.018, {
        color: 0xddd6c5,
        worldUvScale: 0.4,
      });
    }

    // Iconic thick warm-tan horizontal frieze band below top-storey (Floor 3) windows
    batch.addBox('ivoryConcrete', bayW, bandTop - bandBot, 0.095, bayCx, (bandBot + bandTop) * 0.5, bayFaceZ + 0.042, {
      color: TAN_BAND_HEX,
      worldUvScale: 0.3,
    });
    // Crisp shadow drip molding underneath frieze band & subtle ivory sill cap above
    batch.addBox('ivoryConcrete', bayW, 0.028, 0.105, bayCx, bandBot - 0.014, bayFaceZ + 0.046, {
      color: 0x9a8560,
      worldUvScale: 0.42,
    });
    batch.addBox('ivoryConcrete', bayW, 0.032, 0.105, bayCx, bandTop + 0.016, bayFaceZ + 0.046, {
      color: IVORY_HEX,
      worldUvScale: 0.4,
    });

    // Outer thin pilaster against stair tower (recessed 0.007 behind frieze band to avoid Z-fighting)
    batch.addBox('ivoryConcrete', 0.16, pilasterH, 0.088, sx * (towerInnerX - 0.08), pilasterCy, bayFaceZ + 0.038, {
      color: TAN_BAND_HEX,
      worldUvScale: 0.32,
    });
    // Bold central pilaster splitting the bay into two paired-window sub-bays
    batch.addBox('ivoryConcrete', 0.34, pilasterH, 0.088, sx * 3.94, pilasterCy, bayFaceZ + 0.038, {
      color: TAN_BAND_HEX,
      worldUvScale: 0.32,
    });
    // Inner thin pilaster against brick-red frame
    batch.addBox('ivoryConcrete', 0.16, pilasterH, 0.088, sx * (frameHalfW + 0.08), pilasterCy, bayFaceZ + 0.038, {
      color: TAN_BAND_HEX,
      worldUvScale: 0.32,
    });

    // Crisp projecting ivory top cornice / soffit fascia along top of 4th storey
    batch.addBox('ivoryConcrete', bayW, 0.24, 0.24, bayCx, roofY + 0.08, bayFaceZ + 0.10, {
      color: 0xf2e9d6,
      worldUvScale: 0.38,
    });
    batch.addBox('ivoryConcrete', bayW, 0.045, 0.16, bayCx, roofY - 0.0625, bayFaceZ + 0.065, {
      color: 0xb1a898,
      worldUvScale: 0.42,
    });
    // Ivory parapet wall & crisp projecting roof coping cap with underside rain-drip shadow
    const parapetH = parapetTop - (roofY + 0.20);
    batch.addBox('ivoryConcrete', bayW, parapetH, 0.18, bayCx, roofY + 0.20 + parapetH * 0.5, bayFaceZ + 0.04, {
      color: IVORY_HEX,
      worldUvScale: 0.34,
    });
    batch.addBox('ivoryConcrete', bayW, 0.072, 0.26, bayCx, parapetTop + 0.036, bayFaceZ + 0.055, {
      color: COPING_CAP_HEX,
      worldUvScale: 0.38,
    });
    batch.addBox('ivoryConcrete', bayW, 0.026, 0.20, bayCx, parapetTop - 0.013, bayFaceZ + 0.045, {
      color: COPING_SHADOW_HEX,
      worldUvScale: 0.42,
    });

    // Four symmetric dark punched windows per floor (2 in inner sub-bay, 2 in outer sub-bay)
    const winXs = [sx * 2.90, sx * 3.46, sx * 4.46, sx * 5.06];
    for (let fl = 0; fl < 4; fl++) {
      const fy = plinthY + fl * floorH;
      const isTopFloor = fl === 3;
      const wy = isTopFloor ? 7.28 : fl === 2 ? 5.26 : fy + 0.96;
      const wh = isTopFloor ? 0.76 : fl === 2 ? 0.84 : 0.88;
      const ww = 0.42;
      for (const wx of winXs) {
        addDarkPunchedWindow(batch, wx, wy, bayFaceZ + 0.02, ww, wh);
      }
    }
  }

  // ---- 3. Central Blue Curtain Glazing Behind Portal & Under Brick-Red Frame ----
  const glazeW = frameHalfW * 2 - 0.04; // 4.80
  const glazeBot = plinthY;
  const glazeTop = 4.34;
  const glazeH = glazeTop - glazeBot;
  const glazeZ = hd + 0.06;
  batch.add('blueGlass', new THREE.PlaneGeometry(glazeW, glazeH), {
    pos: [0, glazeBot + glazeH * 0.5, glazeZ],
  });
  // Clean silver/dark curtain-wall mullions & transoms (offset slightly to eliminate intersection Z-fighting)
  for (const mx of [-2.36, -1.62, -0.82, 0.0, 0.82, 1.62, 2.36]) {
    batch.addBox('darkMetal', 0.045, glazeH, 0.048, mx, glazeBot + glazeH * 0.5, glazeZ + 0.018, {
      color: 0x3b444d,
    });
  }
  for (const my of [plinthY + 0.04, 2.36, 3.06, 3.68, glazeTop - 0.04]) {
    batch.addBox('darkMetal', glazeW, 0.045, 0.042, 0, my, glazeZ + 0.014, {
      color: 0x3b444d,
    });
  }

  // ---- 4. Large Projecting Brick-Red Square Frame & Recessed Two-Level Ivory Loggias ----
  const redW = frameHalfW * 2; // 4.84
  const redBot = 4.28;
  const redTop = 9.18;
  const redH = redTop - redBot; // 4.90 (bold near-square frame!)
  const redFrontZ = hd + 0.78; // 7.28
  const redBackZ = hd - 0.04; // 6.46
  const redDepth = redFrontZ - redBackZ; // 0.82
  const redCz = (redFrontZ + redBackZ) * 0.5;

  const legW = 0.78;
  const sillH = 0.86;
  const headH = 0.76;
  const openW = redW - legW * 2; // 3.28
  const openBot = redBot + sillH; // 5.14
  const openTop = redTop - headH; // 8.42
  const openH = openTop - openBot; // 3.28

  // Left & right thick brick-red frame jambs
  for (const sx of [-1, 1]) {
    batch.addBox('terracotta', legW, redH, redDepth, sx * (frameHalfW - legW * 0.5), (redBot + redTop) * 0.5, redCz, {
      color: BRICK_RED_HEX,
      worldUvScale: 0.28,
    });
  }
  // Bottom horizontal brick-red frame sill (exact openW avoids coplanar overlap with jambs)
  batch.addBox('terracotta', openW, sillH, redDepth, 0, redBot + sillH * 0.5, redCz, {
    color: BRICK_RED_HEX,
    worldUvScale: 0.28,
  });
  // Top horizontal brick-red frame header (exact openW avoids coplanar overlap with jambs)
  batch.addBox('terracotta', openW, headH, redDepth, 0, redTop - headH * 0.5, redCz, {
    color: BRICK_RED_HEX,
    worldUvScale: 0.28,
  });
  // Crisp projecting coping cap, upper bevel & underside soffit shadow on brick-red frame
  batch.addBox('terracotta', redW + 0.12, 0.10, redDepth + 0.10, 0, redTop + 0.050, redCz + 0.02, {
    color: BRICK_RED_DARK_HEX,
    worldUvScale: 0.35,
  });
  batch.addBox('terracotta', redW + 0.08, 0.028, redDepth + 0.06, 0, redTop + 0.114, redCz + 0.015, {
    color: 0xa84b3c,
    worldUvScale: 0.40,
  });
  batch.addBox('terracotta', redW + 0.04, 0.04, redDepth + 0.04, 0, redBot - 0.02, redCz, {
    color: 0x763226,
    worldUvScale: 0.4,
  });

  // Recessed ivory/white inner double-level colonnade box lining (clear in front of solid wing face at hd!)
  const loggiaBackZ = hd + 0.045;
  const loggiaDepth = redFrontZ - loggiaBackZ;
  const loggiaCz = (loggiaBackZ + redFrontZ) * 0.5;
  const innerClearW = openW - 0.16;
  // Deep shadowed recessed corridor wall proud of wing face behind the columns
  batch.addBox('darkWindow', innerClearW, openH + 0.02, 0.04, 0, (openBot + openTop) * 0.5, loggiaBackZ, {
    color: 0x121518,
  });
  // Vertical corner ambient-occlusion shadow strips where corridor wall meets ivory cheek returns
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.14, openH - 0.08, 0.06, sx * (innerClearW * 0.5 - 0.07), (openBot + openTop) * 0.5, loggiaBackZ + 0.032, {
      color: 0x3b3833,
      worldUvScale: 0.42,
    });
  }
  // White inner cheek returns, floor slab & ceiling soffit (trimmed to exact inner width to avoid overlap)
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.08, openH, loggiaDepth, sx * (openW * 0.5 - 0.04), (openBot + openTop) * 0.5, loggiaCz, {
      color: IVORY_HEX,
      worldUvScale: 0.35,
    });
  }
  batch.addBox('ivoryConcrete', innerClearW, 0.12, loggiaDepth, 0, openBot + 0.06, loggiaCz, {
    color: 0xcbc3b4,
    worldUvScale: 0.35,
  });
  batch.addBox('ivoryConcrete', innerClearW, 0.10, loggiaDepth, 0, openTop - 0.05, loggiaCz, {
    color: 0xbcb3a3,
    worldUvScale: 0.35,
  });
  // Deep upper ceiling soffit shadow band directly beneath the loggia roof overhang
  batch.addBox('ivoryConcrete', innerClearW, 0.026, loggiaDepth - 0.10, 0, openTop - 0.113, loggiaCz - 0.04, {
    color: 0x5c564e,
    worldUvScale: 0.42,
  });
  // Middle horizontal ivory floor slab dividing lower (Fl 2) and upper (Fl 3) loggias
  const midSlabY = 6.66;
  const midSlabH = 0.42;
  batch.addBox('ivoryConcrete', innerClearW, midSlabH, loggiaDepth - 0.12, 0, midSlabY, loggiaCz + 0.04, {
    color: IVORY_HEX,
    worldUvScale: 0.34,
  });
  // Deep underside soffit shadow directly beneath the mid-loggia slab
  batch.addBox('ivoryConcrete', innerClearW, 0.026, loggiaDepth - 0.16, 0, midSlabY - midSlabH * 0.5 - 0.013, loggiaCz + 0.01, {
    color: 0x625b52,
    worldUvScale: 0.42,
  });
  // Subtle recessed corridor doorway/window shadow bays on both loggia levels
  for (const levelFloorY of [openBot + 0.12, midSlabY + midSlabH * 0.5]) {
    // Low skirting shadow strip grounding back corridor wall
    batch.addBox('ivoryConcrete', innerClearW, 0.09, 0.024, 0, levelFloorY + 0.045, loggiaBackZ + 0.032, {
      color: 0x262422,
      worldUvScale: 0.45,
    });
    for (const bx of [-0.95, 0.95]) {
      batch.addBox('darkMetal', 0.46, 0.92, 0.018, bx, levelFloorY + 0.50, loggiaBackZ + 0.028, {
        color: 0x0b0e12,
      });
    }
  }
  // Two crisp vertical ivory square columns splitting both loggias into 3 open bays
  for (const cx of [-0.56, 0.56]) {
    batch.addBox('ivoryConcrete', 0.24, openH - 0.22, 0.26, cx, (openBot + openTop) * 0.5, redFrontZ - 0.24, {
      color: IVORY_HEX,
      worldUvScale: 0.38,
    });
  }
  // Upper loggia satin painted dark-steel railing anchored cleanly between columns (exact clear spans)
  const upperRailY = midSlabY + midSlabH * 0.5;
  const upperRailH = 0.54;
  const railZ = redFrontZ - 0.26;
  for (const [rx, rw] of [
    [-1.12, 0.88],
    [0.0, 0.88],
    [1.12, 0.88],
  ] as Array<[number, number]>) {
    // Low masonry toe-curb with crisp cap bevel anchoring the steel railing stanchions
    batch.addBox('ivoryConcrete', rw, 0.045, 0.09, rx, upperRailY + 0.022, railZ, {
      color: 0xd4cbb8,
      worldUvScale: 0.42,
    });
    batch.addBox('concreteGrey', rw + 0.012, 0.014, 0.104, rx, upperRailY + 0.052, railZ, {
      color: 0xb0a798,
      worldUvScale: 0.44,
    });
    const railBaseY = upperRailY + 0.059;
    const balSpan = upperRailH - 0.068;
    const balCy = railBaseY + balSpan * 0.5;
    // Satin painted tubular top handrail: broader grip cap over recessed neck collar
    batch.addBox('darkMetal', rw, 0.022, 0.048, rx, upperRailY + upperRailH + 0.008, railZ, { color: DARK_STEEL_HEX });
    batch.addBox('darkMetal', rw - 0.012, 0.014, 0.030, rx, upperRailY + upperRailH - 0.010, railZ, { color: 0x1d242a });
    // Bottom & mid painted tie rails (stepped depths prevent coplanar overlap with balusters)
    batch.addBox('darkMetal', rw, 0.020, 0.028, rx, railBaseY + 0.055, railZ, { color: DARK_STEEL_HEX });
    batch.addBox('darkMetal', rw, 0.022, 0.026, rx, railBaseY + balSpan * 0.54, railZ, { color: DARK_STEEL_HEX });
    // Anchored end stanchions with steel baseplate flanges + mid stanchion + slender vertical balusters
    const nBal = 5;
    for (let b = 0; b < nBal; b++) {
      const bx = rx - rw * 0.42 + (b / (nBal - 1)) * rw * 0.84;
      const isEnd = b === 0 || b === nBal - 1;
      const isMid = b === Math.floor(nBal * 0.5);
      const thick = isEnd ? 0.028 : isMid ? 0.022 : 0.014;
      batch.addBox('darkMetal', thick, balSpan, thick, bx, balCy, railZ, {
        color: DARK_STEEL_HEX,
      });
      if (isEnd || isMid) {
        batch.addBox('darkMetal', thick + 0.024, 0.012, thick + 0.024, bx, railBaseY + 0.006, railZ, {
          color: 0x20272d,
        });
      }
    }
  }

  // ---- 5. Warm-Ochre Rectangular Open Portal Gate at z=7.80 + Raised Individual Letters ----
  const portOuterW = 3.32;
  const portPierW = 0.42;
  const portOpenW = portOuterW - portPierW * 2; // 2.48
  const portFrontZ = 7.80;
  const portDepth = 1.00;
  const portBackZ = portFrontZ - portDepth; // 6.80
  const portCz = (portFrontZ + portBackZ) * 0.5;
  const portOpenTop = 2.30;
  const portTopY = 3.06;
  const portHeadH = portTopY - portOpenTop; // 0.76

  // Left & right solid warm-ochre piers grounded on dark weathered damp plinth bases
  for (const sx of [-1, 1]) {
    const px = sx * (portOuterW * 0.5 - portPierW * 0.5);
    addWeatheredPlinth(batch, portPierW + 0.04, plinthH, portDepth + 0.04, px, groundY, portCz);
    batch.addBox('ivoryConcrete', portPierW, portOpenTop - plinthY, portDepth, px, plinthY + (portOpenTop - plinthY) * 0.5, portCz, {
      color: OCHRE_PORTAL_HEX,
      worldUvScale: 0.3,
    });
  }
  // Top warm-ochre lintel fascia spanning across portal opening
  batch.addBox('ivoryConcrete', portOuterW, portHeadH, portDepth, 0, portOpenTop + portHeadH * 0.5, portCz, {
    color: OCHRE_PORTAL_HEX,
    worldUvScale: 0.3,
  });
  // Crisp coping trim cap on portal top, drip shadow molding & soffit underside
  batch.addBox('ivoryConcrete', portOuterW + 0.08, 0.064, portDepth + 0.06, 0, portTopY + 0.032, portCz + 0.01, {
    color: COPING_CAP_HEX,
    worldUvScale: 0.4,
  });
  batch.addBox('ivoryConcrete', portOuterW + 0.04, 0.022, portDepth + 0.024, 0, portTopY - 0.012, portCz + 0.006, {
    color: COPING_SHADOW_HEX,
    worldUvScale: 0.42,
  });
  batch.addBox('ivoryConcrete', portOpenW, 0.025, portDepth - 0.06, 0, portOpenTop + 0.012, portCz, {
    color: 0x8e7c5d,
    worldUvScale: 0.42,
  });
  // Recessed porch landing slab trimmed strictly behind top step and inside pier plinths (zero Z-fighting)
  const stepsCount = 3;
  const stepTreadD = 0.20;
  const landFrontZ = portFrontZ - stepsCount * stepTreadD;
  const landD = landFrontZ - hd;
  batch.addBox('concreteGrey', portOpenW - 0.04, plinthH, landD, 0, plinthCy, hd + landD * 0.5, {
    color: 0xa6a095,
    worldUvScale: 0.38,
  });
  // Recessed double-leaf teak hostel entrance doors with glazed vision lites, transom & brass pull bars
  batch.addBox('darkMetal', 2.16, 1.88, 0.08, 0, plinthY + 0.94, glazeZ + 0.042, { color: 0x22272c });
  // Upper glazed transom window above door header
  batch.addBox('darkWindow', 2.02, 0.34, 0.045, 0, plinthY + 1.67, glazeZ + 0.062, { color: 0x162433 });
  batch.addBox('darkMetal', 2.14, 0.05, 0.085, 0, plinthY + 1.48, glazeZ + 0.065, { color: 0x2a3036 });
  for (const fx of [-1.04, 0.0, 1.04]) {
    batch.addBox('darkMetal', 0.048, 1.88, 0.088, fx, plinthY + 0.94, glazeZ + 0.065, { color: 0x262c32 });
  }
  // Twin solid teak door leaves with recessed lower panels, glass vision slits, kickplates & brass pulls
  for (const ds of [-1, 1]) {
    const lx = ds * 0.50;
    batch.addBox('ivoryConcrete', 0.94, 1.42, 0.058, lx, plinthY + 0.72, glazeZ + 0.064, {
      color: 0x6b472d,
      worldUvScale: 0.45,
    });
    // Dark stainless/brass kickplate
    batch.addBox('darkMetal', 0.88, 0.16, 0.068, lx, plinthY + 0.10, glazeZ + 0.066, { color: 0x3b352d });
    // Upper vertical glazed vision panel per door leaf
    batch.addBox('darkWindow', 0.28, 0.54, 0.072, lx, plinthY + 1.02, glazeZ + 0.068, { color: 0x15202c });
    // Brass push-pull vertical bar handle near center meeting stile (reuses metallic darkMetal bucket)
    batch.addBox('darkMetal', 0.032, 0.30, 0.048, ds * 0.11, plinthY + 0.82, glazeZ + 0.106, { color: 0xc9a04e });
  }
  // Subtle overhead warm porch ceiling light inside open portal
  batch.addBox('warmGlow', 0.92, 0.035, 0.24, 0, portOpenTop - 0.018, portCz);

  // Raised individual numbered 3D letters on the ochre portal lintel
  const label = id === 'boys1' ? 'BOYS HOSTEL 1' : 'BOYS HOSTEL 2';
  addRaisedPortalLetters(batch, label, 0, portOpenTop + portHeadH * 0.52, portFrontZ, 0.205);

  // ---- 6. Center Entrance Steps, Step Handrails & Right-Side Railed Ramp ----
  const stepH = plinthH / stepsCount;
  for (let s = 0; s < stepsCount; s++) {
    const sh = stepH * (s + 1);
    const sz = portFrontZ - (s + 0.5) * stepTreadD;
    // Exact abutted riser core (no Z overlap between steps, recessed 0.02 inside pier plinth edges)
    batch.addBox('concreteGrey', portOpenW - 0.04, sh, stepTreadD, 0, groundY + sh * 0.5, sz, {
      color: s % 2 === 0 ? STEP_HEX : 0x8d867c,
      worldUvScale: 0.4,
    });
    // Crisp stone tread nosing cap slightly proud of the riser face
    batch.addBox('concreteGrey', portOpenW - 0.04, 0.024, stepTreadD + 0.014, 0, groundY + sh - 0.012, sz + 0.007, {
      color: 0xa29b8f,
      worldUvScale: 0.42,
    });
  }
  // Low-profile steel grab handrails flanking inner portal step edges
  const stepRun = (stepsCount - 1) * 0.20;
  const stepSlopeLen = Math.hypot(stepRun, plinthH);
  const stepSlopeAng = Math.atan2(plinthH, stepRun);
  for (const sx of [-1, 1]) {
    const hx = sx * (portOpenW * 0.5 - 0.08);
    batch.addBox('darkMetal', 0.026, 0.56, 0.026, hx, groundY + 0.28, portFrontZ - 0.10, {
      color: DARK_STEEL_HEX,
    });
    batch.addBox('darkMetal', 0.026, 0.56, 0.026, hx, plinthY + 0.28, portFrontZ - 0.10 - stepRun, {
      color: DARK_STEEL_HEX,
    });
    batch.addBox('darkMetal', 0.030, 0.030, stepSlopeLen + 0.06, hx, groundY + plinthH * 0.5 + 0.56, portFrontZ - 0.10 - stepRun * 0.5, {
      rot: [stepSlopeAng, 0, 0],
      color: DARK_STEEL_HEX,
    });
  }
  // Right-side gently sloped railed concrete ramp along front plinth (+X side of portal)
  addRightRailedRamp(batch, 3.88, portOuterW * 0.5 - 0.02, groundY, plinthY, hd + 0.56, 0.58);
}

/**
 * Builds the -Z rear facade of Boys Hostel 1 & 2 facing the academic block,
 * matching shkDrone11.png: tan/ivory horizontal bands, central brick-red squared
 * surround, tall brick-red corner accent strip & small dark punched windows.
 */
export function buildBoysBackFacade(
  batch: GeometryBatcher,
  dims: BoysFacadeDims,
): void {
  const { groundY, plinthY, floorH, roofY, parapetTop, outerW, outerD } = dims;
  const plinthH = plinthY - groundY;
  const hw = outerW * 0.5; // 8.20
  const hd = outerD * 0.5; // 6.50
  const wallZ = -hd; // -6.50 (outward normal -Z)

  // Wing span between rear projecting corner bays (corner bays run ±[5.86, 8.31])
  const baySpanHalf = hw - 2.34; // 5.86
  const frameHalfW = 2.02;

  // ---- 1. Central Brick-Red Squared Surround Framing Rear Stair/Lobby Bay ----
  const redW = frameHalfW * 2; // 4.04
  const redBot = plinthY + 0.08;
  const redTop = parapetTop - 0.02;
  const redH = redTop - redBot;
  const redDepth = 0.24;
  const redCz = wallZ - redDepth * 0.5 + 0.02;
  const legW = 0.48;
  const topH = 0.52;
  const botH = 0.34;
  const openW = redW - legW * 2;
  const openBot = redBot + botH;
  const openTop = redTop - topH;
  const openH = openTop - openBot;

  // Crisp brick-red squared frame legs, sill, header & cap
  for (const sx of [-1, 1]) {
    batch.addBox('terracotta', legW, redH, redDepth, sx * (frameHalfW - legW * 0.5), (redBot + redTop) * 0.5, redCz, {
      color: BRICK_RED_HEX,
      worldUvScale: 0.3,
    });
  }
  batch.addBox('terracotta', openW, botH, redDepth, 0, redBot + botH * 0.5, redCz, {
    color: BRICK_RED_HEX,
    worldUvScale: 0.3,
  });
  batch.addBox('terracotta', openW, topH, redDepth, 0, redTop - topH * 0.5, redCz, {
    color: BRICK_RED_HEX,
    worldUvScale: 0.3,
  });
  batch.addBox('terracotta', redW + 0.08, 0.072, redDepth + 0.08, 0, redTop + 0.036, redCz - 0.01, {
    color: BRICK_RED_DARK_HEX,
    worldUvScale: 0.36,
  });
  batch.addBox('terracotta', redW + 0.04, 0.024, redDepth + 0.04, 0, redTop + 0.084, redCz - 0.01, {
    color: 0xa84b3c,
    worldUvScale: 0.40,
  });
  batch.addBox('terracotta', redW + 0.03, 0.024, redDepth + 0.03, 0, redTop - 0.012, redCz - 0.005, {
    color: 0x763226,
    worldUvScale: 0.40,
  });

  // Recessed cream/tan interior bay inside the central red frame + weathered damp plinth base
  addWeatheredPlinth(batch, redW, plinthH, 0.14, 0, groundY, wallZ - 0.04);
  batch.addBox('ivoryConcrete', openW + 0.04, openH + 0.04, 0.06, 0, (openBot + openTop) * 0.5, wallZ - 0.02, {
    color: IVORY_HEX,
    worldUvScale: 0.3,
  });
  // Horizontal tan bands & recessed punched windows with chhajjas across all 4 levels in central bay
  for (let fl = 0; fl < 4; fl++) {
    const fy = plinthY + fl * floorH;
    const wy = fl === 3 ? 7.26 : fy + 0.96;
    const wh = fl === 3 ? 0.66 : 0.78;
    if (fl === 1 || fl === 2) {
      batch.addBox('ivoryConcrete', openW, 0.44, 0.09, 0, fy + 0.06, wallZ - 0.045, {
        color: TAN_BAND_HEX,
        worldUvScale: 0.34,
      });
    }
    for (const wx of [-0.88, 0.0, 0.88]) {
      addDarkPunchedWindow(batch, wx, wy, wallZ - 0.05, 0.44, wh, -1);
    }
  }

  // ---- 2. Flanking Rear Bays: Tan/Ivory Bands, Slender Pilasters & Recessed Punched Windows ----
  for (const sx of [-1, 1]) {
    const bayW = baySpanHalf - frameHalfW; // 3.84
    const bayCx = sx * (frameHalfW + bayW * 0.5);

    // Dark weathered damp plinth skirt along rear bay base
    addWeatheredPlinth(batch, bayW, plinthH, 0.10, bayCx, groundY, wallZ - 0.025);
    // Ivory base face flush on rear wall
    batch.addBox('ivoryConcrete', bayW, roofY - plinthY, 0.05, bayCx, plinthY + (roofY - plinthY) * 0.5, wallZ - 0.02, {
      color: IVORY_HEX,
      worldUvScale: 0.28,
    });

    // Horizontal tan-white alternating floor bands (prominent in shkDrone11.png!)
    for (const [bBot, bTop] of [
      [plinthY + floorH - 0.16, plinthY + floorH + 0.24],
      [plinthY + floorH * 2 - 0.16, plinthY + floorH * 2 + 0.24],
      [5.80, 6.56],
    ] as Array<[number, number]>) {
      batch.addBox('ivoryConcrete', bayW + 0.02, bTop - bBot, 0.09, bayCx, (bBot + bTop) * 0.5, wallZ - 0.045, {
        color: TAN_BAND_HEX,
        worldUvScale: 0.32,
      });
    }

    // Slender vertical tan pilasters (offset slightly behind horizontal bands to avoid Z-fighting)
    for (const px of [sx * (frameHalfW + 0.10), sx * 3.94, sx * (baySpanHalf - 0.12)]) {
      batch.addBox('ivoryConcrete', 0.22, 5.80 - plinthY, 0.082, px, plinthY + (5.80 - plinthY) * 0.5, wallZ - 0.041, {
        color: TAN_BAND_HEX,
        worldUvScale: 0.34,
      });
    }

    // Crisp ivory parapet cornice band, parapet wall & projecting coping cap
    batch.addBox('ivoryConcrete', bayW + 0.04, 0.22, 0.18, bayCx, roofY + 0.08, wallZ - 0.06, {
      color: 0xf2e9d6,
      worldUvScale: 0.38,
    });
    batch.addBox('ivoryConcrete', bayW + 0.02, 0.036, 0.13, bayCx, roofY - 0.048, wallZ - 0.052, {
      color: COPING_SHADOW_HEX,
      worldUvScale: 0.42,
    });
    const rearParapetH = parapetTop - (roofY + 0.19);
    batch.addBox('ivoryConcrete', bayW, rearParapetH, 0.16, bayCx, roofY + 0.19 + rearParapetH * 0.5, wallZ - 0.045, {
      color: IVORY_HEX,
      worldUvScale: 0.34,
    });
    batch.addBox('ivoryConcrete', bayW + 0.02, 0.070, 0.24, bayCx, parapetTop + 0.035, wallZ - 0.055, {
      color: COPING_CAP_HEX,
      worldUvScale: 0.38,
    });
    batch.addBox('ivoryConcrete', bayW + 0.01, 0.024, 0.18, bayCx, parapetTop - 0.012, wallZ - 0.045, {
      color: COPING_SHADOW_HEX,
      worldUvScale: 0.42,
    });

    // Recessed punched windows with RCC chhajjas across all 4 storeys
    const winXs = [sx * 2.86, sx * 3.44, sx * 4.48, sx * 5.10];
    for (let fl = 0; fl < 4; fl++) {
      const fy = plinthY + fl * floorH;
      const wy = fl === 3 ? 7.26 : fl === 2 ? 5.26 : fy + 0.96;
      const wh = fl === 3 ? 0.66 : 0.78;
      for (const wx of winXs) {
        addDarkPunchedWindow(batch, wx, wy, wallZ - 0.045, 0.40, wh, -1);
      }
    }
  }
}
