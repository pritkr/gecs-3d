import * as THREE from 'three';
import {
  createRng,
  distToSegment,
  fbm2D,
  lerp,
  smoothstep,
} from './terrainMath.ts';
import { mergeColoredGeometries, tintGeometry } from './terrainFeatures.ts';

// ---------------------------------------------------------------------------
// Satellite- & drone-matched site layout for Government Engineering College,
// Sheikhpura (gecsat.png / earth2.png / realdrone1.png / igdroneview.png).
// ---------------------------------------------------------------------------

export interface PlacedFootprint {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly yaw: number;
}

export const COLLEGE_PLACEMENTS = {
  admin:   { name: 'admin',   x: -34, z: -1,    w: 26 * 1.60, d: 20 * 1.20, yaw: -1.12 },
  boys1:   { name: 'boys1',   x: -2,  z: 30,    w: 19, d: 16, yaw: 0.26 },
  boys2:   { name: 'boys2',   x: 20,  z: 24,    w: 19, d: 16, yaw: 0.26 },
  girls:   { name: 'girls',   x: 44,  z: -10,   w: 19, d: 16, yaw: -Math.PI / 2 },
  faculty: { name: 'faculty', x: 7,   z: -29.2, w: 12, d: 14, yaw: 0 },
  field:   { name: 'field',   x: -7,  z: -1,    w: 16, d: 28, yaw: 0.36 },
  lab:     { name: 'lab',     x: -16, z: -25,   w: 18, d: 10, yaw: 0.40 },
  pond:    { name: 'pond',    x: 17,  z: -9,    w: 23, d: 22, yaw: 0 },
  gate:    { name: 'gate',    x: -55, z: 10,    w: 12, d: 4,  yaw: -1.12 },
  housing: { name: 'housing', x: 43,    z: 17,    w: 9,  d: 19, yaw: 0.45 },
  hall:    { name: 'hall',    x: -23,   z: 31,    w: 10, d: 15, yaw: 0.26 },
  tapri:   { name: 'tapri',   x: -88.9,  z: 18.9,  w: 6,  d: 4,  yaw: 0.443 },
  sikandar: { name: 'sikandar', x: -94.59, z: 21.59, w: 6, d: 4, yaw: 0.443 },
} as const satisfies Record<string, PlacedFootprint>;

const ALL_FOOTPRINTS: readonly PlacedFootprint[] = Object.values(COLLEGE_PLACEMENTS);

// Clockwise compound perimeter wall vertices starting at Gate north pier
// and ending at Gate south pier (leaving the exact 12-unit gate opening clear).
export const PERIMETER_WALL: readonly (readonly [number, number])[] = [
  [-57.6, 4.6],   // Gate north pier
  [-59.5, -13.5], // West wall past Admin NW corner
  [-45.5, -31.5], // NW bend behind Admin & Lab
  [-22.0, -39.5], // North-west wall behind Lab
  [-3.5, -41.5],  // North jog inner corner
  [-1.5, -47.5],  // North jog outer corner behind Faculty
  [18.5, -46.5],  // North wall behind Faculty
  [49.5, -34.5],  // NE bend behind Pond & Girls Hostel
  [60.5, -14.0],  // East wall outside Girls Hostel
  [58.5, 9.0],    // East-southeast edge beside Housing
  [54.5, 27.5],   // SE corner outside Housing
  [27.5, 43.0],   // South-east behind Boys Hostel 2
  [-1.0, 48.0],   // South apex behind Boys Hostel 1
  [-33.5, 43.5],  // South-west corner behind Hall
  [-52.4, 15.4],  // Gate south pier
] as const;

// ---------------------------------------------------------------------------
// Polygon & OBB clearance math
// ---------------------------------------------------------------------------
function pointInPoly(
  px: number,
  pz: number,
  poly: readonly (readonly [number, number])[],
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i]!;
    const pj = poly[j]!;
    if (
      (pi[1] > pz) !== (pj[1] > pz) &&
      px < ((pj[0] - pi[0]) * (pz - pi[1])) / (pj[1] - pi[1]) + pi[0]
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function distToPolyEdge(
  px: number,
  pz: number,
  poly: readonly (readonly [number, number])[],
): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const d = distToSegment(px, pz, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
}

function distToFootprint(px: number, pz: number, fp: PlacedFootprint): number {
  const c = Math.cos(fp.yaw);
  const s = Math.sin(fp.yaw);
  const dx = px - fp.x;
  const dz = pz - fp.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const ox = Math.max(Math.abs(lx) - fp.w * 0.5, 0);
  const oz = Math.max(Math.abs(lz) - fp.d * 0.5, 0);
  if (ox === 0 && oz === 0) {
    return -Math.min(fp.w * 0.5 - Math.abs(lx), fp.d * 0.5 - Math.abs(lz));
  }
  return Math.hypot(ox, oz);
}

function minFootprintDist(px: number, pz: number): number {
  let best = Infinity;
  for (let i = 0; i < ALL_FOOTPRINTS.length; i++) {
    const d = distToFootprint(px, pz, ALL_FOOTPRINTS[i]!);
    if (d < best) best = d;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Campus Road Network (verified clear of all 12 building footprints)
// ---------------------------------------------------------------------------
interface RoadSegment {
  readonly pts: readonly (readonly [number, number])[];
  readonly halfWidth: number;
  readonly isPath?: boolean;
}

function frontPoint(fp: PlacedFootprint, x: number, z: number): [number, number] {
  const c = Math.cos(fp.yaw);
  const s = Math.sin(fp.yaw);
  return [fp.x + x * c + z * s, fp.z - x * s + z * c];
}

const boys1 = COLLEGE_PLACEMENTS.boys1;
const boys2 = COLLEGE_PLACEMENTS.boys2;
const girls = COLLEGE_PLACEMENTS.girls;
const faculty = COLLEGE_PLACEMENTS.faculty;

const ROAD_NETWORK: readonly RoadSegment[] = [
  // Main approach road coming from west-southwest with a gentle bend past the shops through the Gate to Admin forecourt
  {
    pts: [
      [-185, 72],
      [-120, 41],
      [-94, 28.8],
      [-82, 23.0],
      [-71, 17.5],
      [-64, 14.3],
      [-55, 10.0],
      [-48.6, 7.0],
    ],
    halfWidth: 2.95,
  },
  // South-west & central diagonal main avenue passing cleanly north of Hall, Boys1 & Boys2
  {
    pts: [
      [-48.6, 7.0],
      [-45.0, 18.8],
      [-37.2, 26.2],
      [-31.6, 23.6],
      [-21.5, 19.8],
      [-9.5, 18.2],
      [6.8, 14.2],
      [27.8, 8.8],
      [31.2, 6.2],
    ],
    halfWidth: 1.75,
  },
  // Central N-S lane curving smoothly between Field (west) and Pond (east)
  {
    pts: [
      [0.4, -20.5],
      [1.8, -11.5],
      [2.8, -3.5],
      [4.0, 2.2],
      [7.8, 5.8],
      [28.2, 5.8],
      [31.2, 6.2],
    ],
    halfWidth: 1.15,
  },
  // North service loop behind Lab & Faculty curving straight down east of Pond
  {
    pts: [
      [-29.5, -33.2],
      [-10.5, -37.2],
      [1.2, -40.5],
      [18.8, -40.4],
      [31.4, -33.2],
      [31.2, -14.0],
      [31.2, 6.2],
    ],
    halfWidth: 1.65,
  },
  // East service lane running between Pond/Boys2 and Housing
  {
    pts: [
      [31.2, 6.2],
      [31.8, 15.0],
      [33.8, 29.0],
    ],
    halfWidth: 1.45,
  },
  // Courtyard link strictly centered inside the 3.8-unit gap between Boys1 & Boys2
  {
    pts: [
      [6.8, 14.2],
      [10.8, 30.8],
    ],
    halfWidth: 0.95,
    isPath: true,
  },
  // Walkway tucked cleanly between Faculty south edge (-22.2) and Pond north edge (-20.0)
  {
    pts: [
      [-0.5, -21.1],
      [1, -20.8],
      [14, -20.8],
      [17, -21.1],
      [29.55, -21.1],
    ],
    halfWidth: 0.52,
    isPath: true,
  },
  // Girls hostel entrance path heading straight west from portal (local z=7.8) flush to the east service lane (x=31.2).
  {
    pts: [
      frontPoint(girls, 0, 7.8),
      [32.85, -10],
    ],
    halfWidth: 1.32,
    isPath: true,
  },
  // Short perpendicular paved approaches connecting boys hostel gates (local x=0, z=8) to southern walkway.
  {
    pts: [frontPoint(boys1, 0, 7.5), frontPoint(boys1, 0, 8), frontPoint(boys1, 0, 12.79)],
    halfWidth: 1.32,
    isPath: true,
  },
  {
    pts: [frontPoint(boys2, 0, 7.5), frontPoint(boys2, 0, 8), frontPoint(boys2, 0, 14.88)],
    halfWidth: 1.32,
    isPath: true,
  },
  {
    pts: [frontPoint(faculty, 0, 6.9), frontPoint(faculty, 0, 7.88)],
    halfWidth: 1.25,
    isPath: true,
  },
  // Subtle north connection from central lane up past Lab & Faculty west edge
  {
    pts: [
      [-0.2, -21.5],
      [-2.2, -31.8],
      [-1.0, -38.8],
    ],
    halfWidth: 1.0,
    isPath: true,
  },
  // Gentle rear perimeter path south of Hall, Boys1 & Boys2
  {
    pts: [
      [-29.0, 41.8],
      [-3.5, 43.2],
      [26.0, 38.0],
      [33.0, 30.5],
    ],
    halfWidth: 1.0,
    isPath: true,
  },
];

// Subtle outer dirt farm tracks visible radiating outside the campus wall
const OUTER_FARM_PATHS: readonly RoadSegment[] = [
  {
    pts: [
      [-78, 21.1],
      [-80, -4],
      [-80, -44],
      [-58, -76],
    ],
    halfWidth: 1.25,
    isPath: true,
  },
  {
    pts: [
      [-75, 19.62],
      [-76, 42],
      [-45, 72],
      [-8, 92],
    ],
    halfWidth: 1.15,
    isPath: true,
  },
  {
    pts: [
      [58, -28],
      [88, -36],
      [124, -22],
      [165, -30],
    ],
    halfWidth: 1.2,
    isPath: true,
  },
];

function minRoadDist(px: number, pz: number, includePaths = true): number {
  let best = Infinity;
  for (let i = 0; i < ROAD_NETWORK.length; i++) {
    const seg = ROAD_NETWORK[i]!;
    if (!includePaths && seg.isPath) continue;
    for (let k = 0; k < seg.pts.length - 1; k++) {
      const a = seg.pts[k]!;
      const b = seg.pts[k + 1]!;
      const d = distToSegment(px, pz, a[0], a[1], b[0], b[1]) - seg.halfWidth;
      if (d < best) best = d;
    }
  }
  return best;
}

function minOuterPathDist(px: number, pz: number): number {
  let best = Infinity;
  for (let i = 0; i < OUTER_FARM_PATHS.length; i++) {
    const seg = OUTER_FARM_PATHS[i]!;
    for (let k = 0; k < seg.pts.length - 1; k++) {
      const a = seg.pts[k]!;
      const b = seg.pts[k + 1]!;
      const d = distToSegment(px, pz, a[0], a[1], b[0], b[1]) - seg.halfWidth;
      if (d < best) best = d;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Realistic Procedural PBR Surface Maps (Bihar alluvial soil, turf, asphalt, pavers)
// ---------------------------------------------------------------------------
interface SurfaceMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture | null;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function roughnessByte(r: number): number {
  return Math.round(clamp01(r) * 255);
}

function makePaddySurfaceMaps(): SurfaceMaps {
  const size = 256;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = size;
  cMap.height = cRough.height = cBump.height = size;

  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  const bctx = cBump.getContext('2d');
  if (ctx && rctx && bctx) {
    const rng = createRng(314159);
    ctx.fillStyle = '#e7ead9';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = `rgb(${roughnessByte(0.93)}, ${roughnessByte(0.93)}, ${roughnessByte(0.93)})`;
    rctx.fillRect(0, 0, size, size);
    bctx.fillStyle = 'rgb(128, 128, 128)';
    bctx.fillRect(0, 0, size, size);

    // Rice-row striations & narrow irrigation furrow micro-channels
    for (let y = 0; y < size; y += 8) {
      const furrow = y % 16 === 0;
      ctx.fillStyle = furrow ? 'rgba(84, 108, 56, 0.13)' : 'rgba(244, 246, 224, 0.10)';
      ctx.fillRect(0, y, size, 4);
      const rb = roughnessByte(furrow ? 0.89 : 0.95);
      rctx.fillStyle = `rgb(${rb}, ${rb}, ${rb})`;
      rctx.fillRect(0, y, size, 3);
      bctx.fillStyle = furrow ? 'rgb(96, 96, 96)' : 'rgb(154, 154, 154)';
      bctx.fillRect(0, y, size, 3);
    }

    // Gentle sunlit leaf patches & dry alluvial silt blotches
    for (let i = 0; i < 210; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 8 + rng() * 18;
      const ry = 5 + rng() * 12;
      const rot = rng() * Math.PI;
      const roll = rng();
      ctx.fillStyle = roll > 0.62
        ? 'rgba(232, 238, 206, 0.10)'
        : roll > 0.25
          ? 'rgba(92, 114, 62, 0.10)'
          : 'rgba(156, 136, 102, 0.12)';
      drawWrappedEllipse(ctx, x, y, rx, ry, rot, size, size);
      const rb = roughnessByte(roll < 0.25 ? 0.96 : 0.91);
      rctx.fillStyle = `rgba(${rb}, ${rb}, ${rb}, 0.45)`;
      drawWrappedEllipse(rctx, x, y, rx * 0.9, ry * 0.9, rot, size, size);
    }

    // Subtle damp irrigation pockets / low-clay wet sheen streaks (0.40-0.52 roughness)
    for (let i = 0; i < 16; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 10 + rng() * 24;
      const ry = 2.5 + rng() * 5.5;
      const rot = (rng() - 0.5) * 0.18;
      ctx.fillStyle = 'rgba(72, 82, 54, 0.14)';
      drawWrappedEllipse(ctx, x, y, rx, ry, rot, size, size);
      const rb = roughnessByte(0.40 + rng() * 0.12);
      rctx.fillStyle = `rgba(${rb}, ${rb}, ${rb}, 0.78)`;
      drawWrappedEllipse(rctx, x, y, rx, ry, rot, size, size);
      bctx.fillStyle = 'rgba(72, 72, 72, 0.55)';
      drawWrappedEllipse(bctx, x, y, rx, ry, rot, size, size);
    }

    // Fine alluvial silt/stubble micro-grain
    for (let i = 0; i < 700; i++) {
      const gx = rng() * size;
      const gy = rng() * size;
      const dark = rng() > 0.48;
      ctx.fillStyle = dark ? 'rgba(98, 86, 62, 0.10)' : 'rgba(232, 224, 198, 0.10)';
      ctx.fillRect(gx, gy, 1.4, 1.4);
      bctx.fillStyle = dark ? 'rgb(108, 108, 108)' : 'rgb(148, 148, 148)';
      bctx.fillRect(gx, gy, 1.4, 1.4);
    }
  }

  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 18, 18),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 18, 18),
    bumpMap: finalizeTexture(cBump, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 18, 18),
  };
}

// Gangetic alluvial dirt track surface (packed ochre-buff silt, subtle wheel ruts & kankar pebbles)
function makeAlluvialTrackMaps(): SurfaceMaps {
  const size = 256;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = size;
  cMap.height = cRough.height = cBump.height = size;

  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  const bctx = cBump.getContext('2d');
  if (ctx && rctx && bctx) {
    const rng = createRng(271828);
    ctx.fillStyle = '#ddd1b8';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = `rgb(${roughnessByte(0.94)}, ${roughnessByte(0.94)}, ${roughnessByte(0.94)})`;
    rctx.fillRect(0, 0, size, size);
    bctx.fillStyle = 'rgb(130, 130, 130)';
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 150; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 10 + rng() * 26;
      const ry = 6 + rng() * 16;
      const rot = rng() * Math.PI;
      const light = rng() > 0.46;
      ctx.fillStyle = light ? 'rgba(232, 222, 198, 0.16)' : 'rgba(138, 118, 86, 0.15)';
      drawWrappedEllipse(ctx, x, y, rx, ry, rot, size, size);
      const rb = roughnessByte(light ? 0.96 : 0.89);
      rctx.fillStyle = `rgba(${rb}, ${rb}, ${rb}, 0.55)`;
      drawWrappedEllipse(ctx, x, y, rx, ry, rot, size, size);
      bctx.fillStyle = light ? 'rgba(150, 150, 150, 0.25)' : 'rgba(104, 104, 104, 0.25)';
      drawWrappedEllipse(bctx, x, y, rx, ry, rot, size, size);
    }
    // Occasional slightly damp compacted clay pocket (0.42-0.52 roughness)
    for (let i = 0; i < 8; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 9 + rng() * 16;
      const ry = 5 + rng() * 10;
      const rot = rng() * Math.PI;
      ctx.fillStyle = 'rgba(102, 86, 62, 0.18)';
      drawWrappedEllipse(ctx, x, y, rx, ry, rot, size, size);
      const rb = roughnessByte(0.42 + rng() * 0.10);
      rctx.fillStyle = `rgba(${rb}, ${rb}, ${rb}, 0.72)`;
      drawWrappedEllipse(rctx, x, y, rx, ry, rot, size, size);
    }
    // Fine silt & crushed kankar grit
    for (let i = 0; i < 900; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const dark = rng() > 0.48;
      ctx.fillStyle = dark ? 'rgba(116, 98, 70, 0.18)' : 'rgba(246, 238, 222, 0.16)';
      const s = 1 + rng() * 1.4;
      ctx.fillRect(x, y, s, s);
      bctx.fillStyle = dark ? 'rgb(96, 96, 96)' : 'rgb(168, 168, 168)';
      bctx.fillRect(x, y, s, s);
    }
  }

  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 5, 5),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 5, 5),
    bumpMap: finalizeTexture(cBump, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 5, 5),
  };
}

// ---------------------------------------------------------------------------
// Architectural Concrete, Verge Shoulder & Baked Soft Contact AO Textures
// ---------------------------------------------------------------------------
function drawWrappedEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  w: number,
  h: number,
): void {
  for (let ox = -w; ox <= w; ox += w) {
    if (x + ox + Math.max(rx, ry) < 0 || x + ox - Math.max(rx, ry) > w) continue;
    for (let oy = -h; oy <= h; oy += h) {
      if (y + oy + Math.max(rx, ry) < 0 || y + oy - Math.max(rx, ry) > h) continue;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWobbledJointLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rng: () => number,
  wobblePx: number,
  strokeStyle: string,
  lineWidth: number,
  steps = 18,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const phase1 = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI);
    const wave =
      (Math.sin(t * Math.PI * 3 + phase1) * 0.65 +
        Math.sin(t * Math.PI * 7 + phase2) * 0.35) *
      wobblePx *
      (0.35 + 0.65 * envelope);
    const px = x0 + dx * t + nx * wave;
    const py = y0 + dy * t + ny * wave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// Arc-length mapped surface maps:
// - Main roads: weathered sun-faded Bihar bituminous asphalt with alluvial silt shoulders,
//   subtle polished wheel tracks, hairline sealed cracks, and damp gutter edges (0.38-0.50).
// - Walkways: muted Bihar brick & interlocking concrete pavers with recessed lime-sand joints.
function makeConcreteRoadMaps(isWalkway: boolean): SurfaceMaps {
  const w = isWalkway ? 256 : 512;
  const h = isWalkway ? 128 : 256;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = w;
  cMap.height = cRough.height = cBump.height = h;
  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  const bctx = cBump.getContext('2d');

  if (ctx && rctx && bctx) {
    const rng = createRng(isWalkway ? 482711 : 903117);

    if (isWalkway) {
      // Sandy mortar base
      ctx.fillStyle = '#aba08b';
      ctx.fillRect(0, 0, w, h);
      rctx.fillStyle = `rgb(${roughnessByte(0.95)}, ${roughnessByte(0.95)}, ${roughnessByte(0.95)})`;
      rctx.fillRect(0, 0, w, h);
      bctx.fillStyle = 'rgb(76, 76, 76)';
      bctx.fillRect(0, 0, w, h);

      // Running-bond muted Bihar brick & buff interlocking concrete pavers
      const rowH = 16;
      const brickW = 32;
      const rows = Math.ceil(h / rowH);
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * (brickW * 0.5);
        for (let x = -brickW; x < w + brickW; x += brickW) {
          const bx = x + offset;
          const isTerracotta = rng() < 0.62;
          const v = (rng() - 0.5) * 20;
          const br = Math.round((isTerracotta ? 168 : 186) + v);
          const bg = Math.round((isTerracotta ? 128 : 172) + v * 0.85);
          const bb = Math.round((isTerracotta ? 106 : 148) + v * 0.72);
          ctx.fillStyle = `rgb(${br}, ${bg}, ${bb})`;
          ctx.fillRect(bx + 1.5, y + 1.5, brickW - 3, rowH - 3);

          // Top chamfer highlight on paver
          ctx.fillStyle = 'rgba(255, 248, 232, 0.14)';
          ctx.fillRect(bx + 2, y + 2, brickW - 4, 2);

          const rb = roughnessByte(0.89 + rng() * 0.06);
          rctx.fillStyle = `rgb(${rb}, ${rb}, ${rb})`;
          rctx.fillRect(bx + 1.5, y + 1.5, brickW - 3, rowH - 3);

          const bh = Math.round(166 + (rng() - 0.5) * 26);
          bctx.fillStyle = `rgb(${bh}, ${bh}, ${bh})`;
          bctx.fillRect(bx + 1.5, y + 1.5, brickW - 3, rowH - 3);
        }
      }

      // Worn sandy center walking wash
      const centerWash = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.75);
      centerWash.addColorStop(0, 'rgba(182, 168, 138, 0)');
      centerWash.addColorStop(0.5, 'rgba(198, 186, 160, 0.20)');
      centerWash.addColorStop(1, 'rgba(182, 168, 138, 0)');
      ctx.fillStyle = centerWash;
      ctx.fillRect(0, h * 0.25, w, h * 0.5);

      // Subtle damp shaded moss/silt lip edges (0.40-0.52 roughness)
      for (const isTop of [true, false]) {
        const g = ctx.createLinearGradient(0, isTop ? 0 : h, 0, isTop ? h * 0.24 : h * 0.76);
        g.addColorStop(0, 'rgba(72, 66, 48, 0.34)');
        g.addColorStop(0.45, 'rgba(116, 108, 84, 0.14)');
        g.addColorStop(1, 'rgba(116, 108, 84, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, isTop ? 0 : h * 0.76, w, h * 0.24);

        const dampByte = roughnessByte(0.43);
        const rg = rctx.createLinearGradient(0, isTop ? 0 : h, 0, isTop ? h * 0.18 : h * 0.82);
        rg.addColorStop(0, `rgba(${dampByte}, ${dampByte}, ${dampByte}, 0.88)`);
        rg.addColorStop(1, `rgba(${dampByte}, ${dampByte}, ${dampByte}, 0)`);
        rctx.fillStyle = rg;
        rctx.fillRect(0, isTop ? 0 : h * 0.82, w, h * 0.18);
      }

      // Fine mineral wear speckle
      for (let i = 0; i < 420; i++) {
        const dark = rng() > 0.48;
        ctx.fillStyle = dark ? 'rgba(92, 76, 62, 0.16)' : 'rgba(246, 238, 224, 0.14)';
        ctx.fillRect(rng() * w, rng() * h, 1.3, 1.3);
      }
    } else {
      // Weathered sun-bleached Bihar bituminous asphalt base
      ctx.fillStyle = '#8b857b';
      ctx.fillRect(0, 0, w, h);
      rctx.fillStyle = `rgb(${roughnessByte(0.92)}, ${roughnessByte(0.92)}, ${roughnessByte(0.92)})`;
      rctx.fillRect(0, 0, w, h);
      bctx.fillStyle = 'rgb(128, 128, 128)';
      bctx.fillRect(0, 0, w, h);

      // Subtle patch-repair tonal blocks (realistic Bihar campus tar patching)
      const slabs = [122, 154, 112, 124];
      const jointXs: number[] = [];
      let cursor = 0;
      for (let i = 0; i < slabs.length; i++) {
        const sw = slabs[i]!;
        jointXs.push(cursor);
        const tone = (rng() - 0.5) * 16;
        const warm = (rng() - 0.5) * 7;
        const r = Math.round(138 + tone + warm * 0.45);
        const g = Math.round(132 + tone + warm * 0.15);
        const b = Math.round(122 + tone - warm * 0.35);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(cursor, 0, sw, h);
        const rb = roughnessByte(0.90 + rng() * 0.05);
        rctx.fillStyle = `rgb(${rb}, ${rb}, ${rb})`;
        rctx.fillRect(cursor, 0, sw, h);
        cursor += sw;
      }

      // Soft weathered oxidation & aggregate mottling (seamless across X)
      for (let i = 0; i < 160; i++) {
        const light = rng() > 0.46;
        const x = rng() * w;
        const y = rng() * h;
        const rx = 12 + rng() * 30;
        const ry = 6 + rng() * 14;
        const rot = (rng() - 0.5) * 0.45;
        ctx.fillStyle = light
          ? 'rgba(202, 194, 178, 0.12)'
          : 'rgba(72, 69, 64, 0.14)';
        drawWrappedEllipse(ctx, x, y, rx, ry, rot, w, h);
        const rb = roughnessByte(light ? 0.95 : 0.88);
        rctx.fillStyle = `rgba(${rb}, ${rb}, ${rb}, 0.40)`;
        drawWrappedEllipse(rctx, x, y, rx, ry, rot, w, h);
      }

      // Dual dusty compacted wheel-tracks (slightly darker & marginally smoother)
      for (const centerFrac of [0.30, 0.70]) {
        const cy = h * centerFrac;
        const grad = ctx.createLinearGradient(0, cy - h * 0.13, 0, cy + h * 0.13);
        grad.addColorStop(0, 'rgba(62, 60, 56, 0)');
        grad.addColorStop(0.5, 'rgba(58, 56, 52, 0.22)');
        grad.addColorStop(1, 'rgba(62, 60, 56, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, cy - h * 0.13, w, h * 0.26);

        const rb = roughnessByte(0.84);
        const rGrad = rctx.createLinearGradient(0, cy - h * 0.11, 0, cy + h * 0.11);
        rGrad.addColorStop(0, `rgba(${rb}, ${rb}, ${rb}, 0)`);
        rGrad.addColorStop(0.5, `rgba(${rb}, ${rb}, ${rb}, 0.58)`);
        rGrad.addColorStop(1, `rgba(${rb}, ${rb}, ${rb}, 0)`);
        rctx.fillStyle = rGrad;
        rctx.fillRect(0, cy - h * 0.11, w, h * 0.22);
      }

      // Pale Bihar alluvial silt-dust creeping along shoulders + damp gutter edge streaks (0.38-0.50)
      for (const isTop of [true, false]) {
        const dustG = ctx.createLinearGradient(0, isTop ? 0 : h, 0, isTop ? h * 0.26 : h * 0.74);
        dustG.addColorStop(0, 'rgba(138, 124, 98, 0.42)');
        dustG.addColorStop(0.32, 'rgba(168, 154, 126, 0.26)');
        dustG.addColorStop(1, 'rgba(168, 154, 126, 0)');
        ctx.fillStyle = dustG;
        ctx.fillRect(0, isTop ? 0 : h * 0.74, w, h * 0.26);

        // Damp wet margin right next to concrete kerb/drain lip
        const wetG = rctx.createLinearGradient(0, isTop ? 0 : h, 0, isTop ? h * 0.16 : h * 0.84);
        const wb = roughnessByte(0.41);
        wetG.addColorStop(0, `rgba(${wb}, ${wb}, ${wb}, 0.90)`);
        wetG.addColorStop(0.55, `rgba(${wb}, ${wb}, ${wb}, 0.42)`);
        wetG.addColorStop(1, `rgba(${wb}, ${wb}, ${wb}, 0)`);
        rctx.fillStyle = wetG;
        rctx.fillRect(0, isTop ? 0 : h * 0.84, w, h * 0.16);

        // Occasional wet seepage patches hugging the kerb edge
        for (let k = 0; k < 5; k++) {
          const px = rng() * w;
          const py = isTop ? rng() * 14 : h - rng() * 14;
          const rx = 18 + rng() * 34;
          const ry = 5 + rng() * 8;
          ctx.fillStyle = 'rgba(56, 52, 46, 0.24)';
          drawWrappedEllipse(ctx, px, py, rx, ry, 0, w, h);
          const pb = roughnessByte(0.38 + rng() * 0.10);
          rctx.fillStyle = `rgba(${pb}, ${pb}, ${pb}, 0.92)`;
          drawWrappedEllipse(rctx, px, py, rx, ry, 0, w, h);
        }
      }

      // Faint longitudinal crown seam & subtle weathered edge markings
      const seamY = h * 0.5;
      drawWobbledJointLine(ctx, 0, seamY, w, seamY, rng, 1.0, 'rgba(66, 62, 56, 0.24)', 1.3, 32);
      drawWobbledJointLine(bctx, 0, seamY, w, seamY, rng, 1.0, 'rgb(88, 88, 88)', 1.5, 32);
      drawWobbledJointLine(ctx, 0, seamY + 1.3, w, seamY + 1.3, rng, 1.0, 'rgba(218, 210, 194, 0.16)', 0.9, 32);

      // Transverse paving cold-joints & hairline tar-sealed cracks
      for (let i = 0; i < jointXs.length; i++) {
        const jx = jointXs[i]!;
        const skew = (rng() - 0.5) * 4.2;
        const xTop = jx + (i === 0 ? 0 : skew);
        const xBot = jx - (i === 0 ? 0 : skew);
        drawWobbledJointLine(ctx, xTop, 0, xBot, h, rng, 0.9, 'rgba(58, 55, 50, 0.20)', 5.0);
        drawWobbledJointLine(ctx, xTop, 0, xBot, h, rng, 0.85, 'rgba(46, 44, 40, 0.34)', 1.5 + rng() * 0.4);
        drawWobbledJointLine(bctx, xTop, 0, xBot, h, rng, 0.85, 'rgb(74, 74, 74)', 1.8);

        if (rng() < 0.7) {
          const edgeSide = rng() < 0.5 ? 0 : 1;
          const startY = edgeSide === 0 ? 8 + rng() * 28 : h - 8 - rng() * 28;
          const crackLen = 18 + rng() * 32;
          const dir = rng() < 0.5 ? 1 : -1;
          const x0 = lerp(xTop, xBot, startY / h);
          const x1 = x0 + dir * crackLen;
          const y1 = startY + (rng() - 0.5) * 18;
          drawWobbledJointLine(ctx, x0, startY, x1, y1, rng, 1.5, 'rgba(44, 42, 38, 0.32)', 1.1, 7);
          drawWobbledJointLine(bctx, x0, startY, x1, y1, rng, 1.5, 'rgb(64, 64, 64)', 1.3, 7);
        }
      }

      // Crushed basalt/limestone aggregate (`gitti`) micro-grain
      for (let i = 0; i < 2400; i++) {
        const ax = rng() * w;
        const ay = rng() * h;
        const roll = rng();
        ctx.fillStyle = roll > 0.60
          ? 'rgba(222, 214, 198, 0.18)'
          : roll > 0.25
            ? 'rgba(66, 63, 58, 0.22)'
            : 'rgba(156, 144, 120, 0.18)';
        const s = 1 + rng() * 1.25;
        ctx.fillRect(ax, ay, s, s);
        bctx.fillStyle = roll > 0.5 ? 'rgb(164, 164, 164)' : 'rgb(94, 94, 94)';
        bctx.fillRect(ax, ay, s, s);
      }
    }
  }

  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bumpMap: finalizeTexture(cBump, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

// Planar interlocking concrete paver apron for the rounded Gate forecourt plaza
function makeForecourtConcreteMaps(): SurfaceMaps {
  const size = 512;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = size;
  cMap.height = cRough.height = cBump.height = size;
  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  const bctx = cBump.getContext('2d');

  if (ctx && rctx && bctx) {
    const rng = createRng(624831);
    // Sandy alluvial joint fill
    ctx.fillStyle = '#aba08b';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = `rgb(${roughnessByte(0.95)}, ${roughnessByte(0.95)}, ${roughnessByte(0.95)})`;
    rctx.fillRect(0, 0, size, size);
    bctx.fillStyle = 'rgb(74, 74, 74)';
    bctx.fillRect(0, 0, size, size);

    // Alternating herringbone-inspired interlocking Bihar campus pavers
    const rowH = 16;
    const blockW = 32;
    const rows = Math.ceil(size / rowH);
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const shift = (r % 2) * (blockW * 0.5);
      for (let x = -blockW; x < size + blockW; x += blockW) {
        const bx = x + shift;
        const pick = rng();
        // Muted terracotta, sandstone buff & cool grey concrete mix
        let cr = 186;
        let cg = 178;
        let cb = 162;
        if (pick < 0.24) {
          cr = 170; cg = 128; cb = 108; // muted kiln brick accent
        } else if (pick < 0.56) {
          cr = 196; cg = 184; cb = 160; // warm sandstone paver
        }
        const v = (rng() - 0.5) * 18;
        ctx.fillStyle = `rgb(${Math.round(cr + v)}, ${Math.round(cg + v * 0.9)}, ${Math.round(cb + v * 0.8)})`;
        ctx.fillRect(bx + 1.5, y + 1.5, blockW - 3, rowH - 3);
        ctx.fillStyle = 'rgba(255, 250, 238, 0.14)';
        ctx.fillRect(bx + 2, y + 2, blockW - 4, 2);

        const rb = roughnessByte(0.89 + rng() * 0.06);
        rctx.fillStyle = `rgb(${rb}, ${rb}, ${rb})`;
        rctx.fillRect(bx + 1.5, y + 1.5, blockW - 3, rowH - 3);
        const bh = Math.round(168 + (rng() - 0.5) * 24);
        bctx.fillStyle = `rgb(${bh}, ${bh}, ${bh})`;
        bctx.fillRect(bx + 1.5, y + 1.5, blockW - 3, rowH - 3);
      }
    }

    // Soft concrete expansion grid dividing the forecourt into bays
    for (const pos of [128, 256, 384]) {
      drawWobbledJointLine(ctx, pos, 0, pos, size, rng, 0.6, 'rgba(84, 76, 64, 0.28)', 2.4, 24);
      drawWobbledJointLine(ctx, 0, pos, size, pos, rng, 0.6, 'rgba(84, 76, 64, 0.28)', 2.4, 24);
      drawWobbledJointLine(bctx, pos, 0, pos, size, rng, 0.6, 'rgb(60, 60, 60)', 2.6, 24);
      drawWobbledJointLine(bctx, 0, pos, size, pos, rng, 0.6, 'rgb(60, 60, 60)', 2.6, 24);
    }

    // Dusty turning wash in center & subtle damp perimeter drainage seam (0.40-0.50 roughness)
    const wash = ctx.createRadialGradient(size * 0.5, size * 0.5, 24, size * 0.5, size * 0.5, size * 0.49);
    wash.addColorStop(0, 'rgba(136, 124, 102, 0.14)');
    wash.addColorStop(0.72, 'rgba(128, 116, 96, 0.05)');
    wash.addColorStop(0.92, 'rgba(72, 66, 52, 0.24)');
    wash.addColorStop(1, 'rgba(64, 58, 46, 0.34)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, size, size);

    const dampByte = roughnessByte(0.42);
    const rWash = rctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.36, size * 0.5, size * 0.5, size * 0.5);
    rWash.addColorStop(0, `rgba(${dampByte}, ${dampByte}, ${dampByte}, 0)`);
    rWash.addColorStop(0.7, `rgba(${dampByte}, ${dampByte}, ${dampByte}, 0.55)`);
    rWash.addColorStop(1, `rgba(${dampByte}, ${dampByte}, ${dampByte}, 0.92)`);
    rctx.fillStyle = rWash;
    rctx.fillRect(0, 0, size, size);

    // Fine sand & grit speckle
    for (let i = 0; i < 1600; i++) {
      const dark = rng() > 0.5;
      ctx.fillStyle = dark ? 'rgba(98, 86, 68, 0.14)' : 'rgba(250, 244, 232, 0.12)';
      ctx.fillRect(rng() * size, rng() * size, 1.4, 1.4);
    }
  }

  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    bumpMap: finalizeTexture(cBump, THREE.NoColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
  };
}

// Feathered Bihar alluvial silt & crushed aggregate shoulder with paired roughnessMap
// (dry compacted dirt/grass 0.90-0.96 vs damp kerb/drain lip 0.39-0.49).
function makeRoadShoulderMaps(): SurfaceMaps {
  const w = 256;
  const h = 64;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = w;
  cMap.height = cRough.height = h;
  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  if (ctx && rctx) {
    const img = ctx.createImageData(w, h);
    const rimg = rctx.createImageData(w, h);
    const data = img.data;
    const rdata = rimg.data;
    const cCrease = [62, 55, 38] as const;    // damp kerb-lip alluvial crease
    const cGravel = [158, 141, 110] as const; // compacted Gangetic silt + stone grit
    const cTurf = [96, 118, 58] as const;     // muted creeping doob grass shoulder

    for (let px = 0; px < w; px++) {
      const theta = (px / w) * Math.PI * 2;
      const edgeNoise =
        Math.sin(theta * 3 + 0.4) * 0.08 +
        Math.sin(theta * 7 - 1.2) * 0.045 +
        Math.sin(theta * 13 + 2.3) * 0.025;
      const gravelNoise =
        Math.sin(theta * 5 + 1.8) * 0.06 + Math.sin(theta * 11 - 0.7) * 0.035;

      for (let py = 0; py < h; py++) {
        const t = 1 - py / (h - 1);
        const micro = (Math.sin(px * 1.7 + py * 2.9) * Math.cos(px * 0.6 - py * 1.3)) * 0.075;

        const creaseT = 1 - smoothstep(0.0, 0.26, t);
        const turfT = smoothstep(0.18 + gravelNoise, 0.62 + gravelNoise, t);

        let r = lerp(cGravel[0], cTurf[0], turfT);
        let g = lerp(cGravel[1], cTurf[1], turfT);
        let b = lerp(cGravel[2], cTurf[2], turfT);

        r = lerp(r, cCrease[0], creaseT * 0.65);
        g = lerp(g, cCrease[1], creaseT * 0.65);
        b = lerp(b, cCrease[2], creaseT * 0.65);

        const outerLimit = clamp01(0.92 + edgeNoise);
        const fade = 1 - smoothstep(0.14, outerLimit, t);
        const alpha = clamp01(fade * fade * (0.78 + creaseT * 0.16));

        const idx = (py * w + px) * 4;
        data[idx] = Math.round(clamp01((r * (1 + micro)) / 255) * 255);
        data[idx + 1] = Math.round(clamp01((g * (1 + micro)) / 255) * 255);
        data[idx + 2] = Math.round(clamp01((b * (1 + micro)) / 255) * 255);
        data[idx + 3] = Math.round(alpha * 255);

        // Damp lip roughness 0.40-0.49 transitioning sharply to dry matte 0.91-0.96
        const dampMix = clamp01(creaseT * (0.78 + 0.22 * Math.sin(theta * 9 + 0.7)));
        const rough = lerp(0.94 + micro * 0.22, 0.42, dampMix);
        const rb = roughnessByte(clamp01(rough));
        rdata[idx] = rb;
        rdata[idx + 1] = rb;
        rdata[idx + 2] = rb;
        rdata[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    rctx.putImageData(rimg, 0, 0);
  }
  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

// Organic feathered Bihar alluvial earth apron for the chai tapri & photocopy pullout,
// including a subtle damp splash patch near the stall front edge (0.38-0.50 roughness).
function makeTapriShoulderMaps(): SurfaceMaps {
  const w = 256;
  const h = 256;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = w;
  cMap.height = cRough.height = h;
  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  if (ctx && rctx) {
    const img = ctx.createImageData(w, h);
    const rimg = rctx.createImageData(w, h);
    const data = img.data;
    const rdata = rimg.data;
    const cGravel = [168, 152, 120] as const;  // packed Bihar alluvial earth/gravel
    const cDryEarth = [138, 121, 88] as const;
    const cWetSoil = [86, 74, 52] as const;     // damp kettle-wash splash soil
    const cGrass = [94, 118, 58] as const;

    for (let py = 0; py < h; py++) {
      const nz = (py / (h - 1)) * 2 - 1;
      for (let px = 0; px < w; px++) {
        const nx = (px / (w - 1)) * 2 - 1;
        const n = fbm2D(nx * 2.8 + 4.1, nz * 2.8 - 2.3, 3);
        const micro = (fbm2D(nx * 10.5 - 1.7, nz * 10.5 + 3.4, 1) - 0.5) * 0.14;

        const rearFactor = nz < 0.35 ? Math.max(0, (0.35 - nz) / 1.35) : 0;
        const sideFactor = Math.abs(nx);
        const corner = Math.hypot(Math.max(0, sideFactor - 0.42), Math.max(0, rearFactor - 0.32));
        const organic = corner + (n - 0.5) * 0.24;

        const earthMix = smoothstep(0.18, 0.58, organic);
        const grassMix = smoothstep(0.32, 0.62, organic);

        // Damp splash margin near tapri front-east edge and approach road lip
        const splashDist = Math.hypot((nx - 0.34) * 1.4, (nz - 0.52) * 2.1) + (n - 0.5) * 0.18;
        const wetMix = clamp01(Math.max(
          1 - smoothstep(0.08, 0.36, splashDist),
          smoothstep(0.76, 0.98, nz) * 0.65,
        ));

        let r = lerp(cGravel[0], cDryEarth[0], earthMix);
        let g = lerp(cGravel[1], cDryEarth[1], earthMix);
        let b = lerp(cGravel[2], cDryEarth[2], earthMix);
        r = lerp(r, cWetSoil[0], wetMix * 0.68);
        g = lerp(g, cWetSoil[1], wetMix * 0.68);
        b = lerp(b, cWetSoil[2], wetMix * 0.68);
        r = lerp(r, cGrass[0], grassMix);
        g = lerp(g, cGrass[1], grassMix);
        b = lerp(b, cGrass[2], grassMix);

        const sideFade = 1 - smoothstep(0.34, 0.68, organic);
        const alpha = clamp01(Math.pow(sideFade, 1.35) * (nz > 0.72 ? 1.0 : 0.94));

        const idx = (py * w + px) * 4;
        data[idx] = Math.round(clamp01((r * (1 + micro)) / 255) * 255);
        data[idx + 1] = Math.round(clamp01((g * (1 + micro)) / 255) * 255);
        data[idx + 2] = Math.round(clamp01((b * (1 + micro)) / 255) * 255);
        data[idx + 3] = Math.round(alpha * 255);

        const rb = roughnessByte(lerp(0.93 + micro * 0.18, 0.41, wetMix));
        rdata[idx] = rb;
        rdata[idx + 1] = rb;
        rdata[idx + 2] = rb;
        rdata[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    rctx.putImageData(rimg, 0, 0);
  }
  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
  };
}

// 1D soft graduated contact AO ramp for building plinths & compound wall edges.
// Warm earthy olive-umber (never pure solid black!), smooth ease-out to alpha=0.
function makeSoftAoRampTexture(): THREE.CanvasTexture {
  const w = 4;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let py = 0; py < h; py++) {
      // v = 0 at outer faded tip (py = 0), v = 1 at inner plinth crease (py = h - 1)
      const dist = 1 - py / (h - 1); // 0 right against wall/plinth -> 1 outer fade
      const falloff = Math.pow(1 - smoothstep(0.0, 1.0, dist), 1.85);
      const alpha = clamp01(falloff * 0.36);
      for (let px = 0; px < w; px++) {
        const idx = (py * w + px) * 4;
        data[idx] = 40;
        data[idx + 1] = 38;
        data[idx + 2] = 26;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Organic soft radial root/soil contact AO disc for trees, hedges & lamp bases.
function makeRootAoDiscTexture(peakAlpha = 0.40): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let py = 0; py < size; py++) {
      const ny = (py / (size - 1)) * 2 - 1;
      for (let px = 0; px < size; px++) {
        const nx = (px / (size - 1)) * 2 - 1;
        const r = Math.hypot(nx, ny);
        const ang = Math.atan2(ny, nx);
        const lobe =
          1 +
          Math.sin(ang * 3 + 0.6) * 0.08 +
          Math.cos(ang * 5 - 1.1) * 0.05;
        const rn = r / lobe;
        // Slightly richer core around trunk roots tapering smoothly to soft canopy AO
        const core = Math.pow(1 - smoothstep(0.0, 0.42, rn), 1.6) * 0.45;
        const outer = Math.pow(1 - smoothstep(0.0, 0.96, rn), 2.1) * 0.72;
        const alpha = clamp01((core + outer) * peakAlpha);
        const idx = (py * size + px) * 4;
        data[idx] = 42;
        data[idx + 1] = 38;
        data[idx + 2] = 25;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Signed distance from point (px, pz) to an axis-aligned 2D box (cx, cz, w, d).
function boxSdf2D(px: number, pz: number, cx: number, cz: number, w: number, d: number): number {
  const ox = Math.max(Math.abs(px - cx) - w * 0.5, 0);
  const oz = Math.max(Math.abs(pz - cz) - d * 0.5, 0);
  return Math.hypot(ox, oz);
}

// World-calibrated baked soft contact AO matched precisely to gate.ts geometry
// (guardhouse & east wing splayed plinth polygons, curbs at x=-1.60 / 2.26, steel gate track at z=0.14).
function makeGateOnSlabAoTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const fpW = 12.0;
    const fpD = 4.0;

    for (let py = 0; py < h; py++) {
      // Plane rotated -PI/2 around X: py=0 -> local z=-2 (campus), py=h-1 -> local z=+2 (road)
      const lz = lerp(-fpD * 0.5, fpD * 0.5, py / (h - 1));
      for (let px = 0; px < w; px++) {
        const lx = lerp(-fpW * 0.5, fpW * 0.5, px / (w - 1));

        // Actual gate.ts plinth footprints & end piers
        const dGuard = boxSdf2D(lx, lz, -3.96, -0.36, 2.22, 2.58);
        const dWing = boxSdf2D(lx, lz, 3.72, -0.20, 3.45, 2.40);
        const dEndL = boxSdf2D(lx, lz, -5.72, -0.05, 0.64, 0.64);
        const dEndR = boxSdf2D(lx, lz, 5.72, -0.05, 0.64, 0.64);
        const dPierPed = boxSdf2D(lx, lz, -1.64, 0.14, 0.36, 0.42);
        const dPierPedBack = boxSdf2D(lx, lz, -1.64, -1.44, 0.36, 0.36);

        const dWall = Math.min(dGuard, dWing, dEndL, dEndR, dPierPed, dPierPedBack);
        const wallAo = Math.pow(1 - smoothstep(0.0, 0.72, dWall), 2.0) * 0.40;

        // Soft AO right alongside gate.ts road curbs (x = -1.60 and x = 2.26)
        const onCarriageway = lx > -1.54 && lx < 2.19 && Math.abs(lz) < 1.92;
        const distCurb = Math.min(Math.abs(lx - -1.54), Math.abs(2.19 - lx));
        const curbAo = onCarriageway
          ? Math.pow(1 - smoothstep(0.0, 0.40, distCurb), 2.0) * 0.24
          : 0;

        // Faint recessed channel darkening beside gate.ts steel track strip (z = 0.14)
        const threshAo = lx > -1.53 && lx < 2.09
          ? Math.pow(1 - smoothstep(0.0, 0.22, Math.abs(lz - 0.14)), 1.9) * 0.18
          : 0;

        const frontBackEdge = Math.pow(smoothstep(1.42, 1.96, Math.abs(lz)), 1.6) * 0.08;
        const alpha = clamp01(Math.max(wallAo, curbAo * 0.92, threshAo) + frontBackEdge * 0.5);
        const idx = (py * w + px) * 4;
        data[idx] = 40;
        data[idx + 1] = 37;
        data[idx + 2] = 27;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return finalizeTexture(canvas, THREE.SRGBColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping);
}

// World-mapped 512x512 Bihar lawn turf & Gangetic alluvial soil with paired roughness/bump maps.
// Dry turf & silt-loam sit matte (0.89-0.96); pond bank, drain margins & shaded wall drip-lines dip damp (0.39-0.51).
function makeCampusLawnMaps(bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): SurfaceMaps {
  const w = 512;
  const h = 512;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = w;
  cMap.height = cRough.height = cBump.height = h;
  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  const bctx = cBump.getContext('2d');

  if (ctx && rctx && bctx) {
    const img = ctx.createImageData(w, h);
    const rimg = rctx.createImageData(w, h);
    const bimg = bctx.createImageData(w, h);
    const data = img.data;
    const rdata = rimg.data;
    const bdata = bimg.data;

    const cLush = [94, 134, 58] as const;         // healthy mowed Bihar lawn
    const cSunlit = [132, 158, 76] as const;      // warm sunlit lawn turf
    const cSoftOlive = [110, 134, 68] as const;   // muted olive grass
    const cAlluvial = [164, 145, 108] as const;   // authentic Gangetic alluvial silt-loam
    const cDampSoil = [82, 71, 50] as const;      // damp wet alluvial edge soil
    const cEdgeSoil = [136, 121, 86] as const;    // dusty compacted wall margin
    const pondFp = COLLEGE_PLACEMENTS.pond;

    for (let py = 0; py < h; py++) {
      const z = lerp(bounds.minZ, bounds.maxZ, py / (h - 1));
      for (let px = 0; px < w; px++) {
        const x = lerp(bounds.minX, bounds.maxX, px / (w - 1));

        const n1 = fbm2D(x * 0.048 + 3.2, z * 0.048 - 1.7, 3);
        const n2 = fbm2D(x * 0.14 - 4.4, z * 0.14 + 6.1, 2);
        const n3 = fbm2D(x * 0.45 + 12.1, z * 0.45 - 9.3, 2);
        const mow = Math.sin((x * 0.92 + z * 0.39) * 1.15) * 0.032;
        const micro = (n3 - 0.5) * 0.12 + mow;

        let r = lerp(cLush[0], cSunlit[0], smoothstep(0.28, 0.78, n1));
        let g = lerp(cLush[1], cSunlit[1], smoothstep(0.28, 0.78, n1));
        let b = lerp(cLush[2], cSunlit[2], smoothstep(0.28, 0.78, n1));

        const oliveMix = smoothstep(0.38, 0.80, n2) * 0.52;
        r = lerp(r, cSoftOlive[0], oliveMix);
        g = lerp(g, cSoftOlive[1], oliveMix);
        b = lerp(b, cSoftOlive[2], oliveMix);

        // Exposed dry alluvial silt patches on worn greens & walkways
        const soilPatch = smoothstep(0.60, 0.84, n2) * 0.28;
        r = lerp(r, cAlluvial[0], soilPatch);
        g = lerp(g, cAlluvial[1], soilPatch);
        b = lerp(b, cAlluvial[2], soilPatch);

        let wetness = 0;

        // Road & walkway shoulders: dry worn alluvial dirt + subtle damp kerb drain edge
        const rd = minRoadDist(x, z, true);
        if (rd < 2.6) {
          const wt = (1 - smoothstep(-0.3, 2.6, rd)) * 0.54;
          r = lerp(r, cAlluvial[0], wt);
          g = lerp(g, cAlluvial[1], wt);
          b = lerp(b, cAlluvial[2], wt);

          const rdMain = minRoadDist(x, z, false);
          if (rdMain < 1.15) {
            wetness = Math.max(wetness, (1 - smoothstep(0.05, 1.15, rdMain)) * (0.48 + 0.35 * n3));
          }
        }

        // Damp irrigated alluvial rim surrounding campus pond
        const pondD = distToFootprint(x, z, pondFp);
        if (pondD < 3.4) {
          const pt = (1 - smoothstep(0.0, 3.4, pondD));
          const pWet = pt * (0.68 + 0.32 * n2);
          wetness = Math.max(wetness, pWet);
          r = lerp(r, cDampSoil[0], pWet * 0.58);
          g = lerp(g, cDampSoil[1], pWet * 0.58);
          b = lerp(b, cDampSoil[2], pWet * 0.58);
        }

        // Wall drip-line alluvial dust + slight shaded moisture
        const wallD = distToPolyEdge(x, z, PERIMETER_WALL);
        if (wallD < 2.8) {
          const et = (1 - smoothstep(0.2, 2.8, wallD)) * 0.42;
          r = lerp(r, cEdgeSoil[0], et);
          g = lerp(g, cEdgeSoil[1], et);
          b = lerp(b, cEdgeSoil[2], et);
          wetness = Math.max(wetness, (1 - smoothstep(0.1, 1.2, wallD)) * 0.34 * n2);
        }

        if (wetness > 0.01) {
          const dark = wetness * 0.24;
          r = lerp(r, cDampSoil[0], dark);
          g = lerp(g, cDampSoil[1], dark);
          b = lerp(b, cDampSoil[2], dark);
        }

        const idx = (py * w + px) * 4;
        data[idx] = Math.round(clamp01((r * (1 + micro)) / 255) * 255);
        data[idx + 1] = Math.round(clamp01((g * (1 + micro)) / 255) * 255);
        data[idx + 2] = Math.round(clamp01((b * (1 + micro)) / 255) * 255);
        data[idx + 3] = 255;

        // Sharp matte/damp roughness separation: dry turf/soil 0.89-0.96 vs damp edges 0.39-0.51
        const dryR = lerp(0.90, 0.96, soilPatch * 0.65 + (1 - n3) * 0.35);
        const wetR = lerp(0.40, 0.50, n3);
        const rb = roughnessByte(lerp(dryR, wetR, smoothstep(0.18, 0.82, wetness)));
        rdata[idx] = rb;
        rdata[idx + 1] = rb;
        rdata[idx + 2] = rb;
        rdata[idx + 3] = 255;

        const bumpV = Math.round(clamp01(0.5 + (n3 - 0.5) * 0.62 - soilPatch * 0.14 + mow * 0.4) * 255);
        bdata[idx] = bumpV;
        bdata[idx + 1] = bumpV;
        bdata[idx + 2] = bumpV;
        bdata[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    rctx.putImageData(rimg, 0, 0);
    bctx.putImageData(bimg, 0, 0);
  }

  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    bumpMap: finalizeTexture(cBump, THREE.NoColorSpace, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
  };
}

// Subtle lime-washed masonry plaster & rising damp plinth roughness/bump maps for compound wall
function makePerimeterWallMaps(): SurfaceMaps {
  const size = 256;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = size;
  cMap.height = cRough.height = cBump.height = size;
  const ctx = cMap.getContext('2d');
  const rctx = cRough.getContext('2d');
  const bctx = cBump.getContext('2d');
  if (ctx && rctx && bctx) {
    const rng = createRng(551921);
    ctx.fillStyle = '#f2ede3';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = `rgb(${roughnessByte(0.93)}, ${roughnessByte(0.93)}, ${roughnessByte(0.93)})`;
    rctx.fillRect(0, 0, size, size);
    bctx.fillStyle = 'rgb(128, 128, 128)';
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 120; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 10 + rng() * 26;
      const ry = 6 + rng() * 18;
      const dark = rng() > 0.45;
      ctx.fillStyle = dark ? 'rgba(138, 126, 104, 0.10)' : 'rgba(255, 252, 246, 0.10)';
      drawWrappedEllipse(ctx, x, y, rx, ry, rng() * Math.PI, size, size);
      bctx.fillStyle = dark ? 'rgba(104, 104, 104, 0.30)' : 'rgba(154, 154, 154, 0.30)';
      drawWrappedEllipse(bctx, x, y, rx * 0.8, ry * 0.8, rng() * Math.PI, size, size);
    }
    for (let i = 0; i < 900; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const d = rng() > 0.5;
      ctx.fillStyle = d ? 'rgba(128, 116, 94, 0.12)' : 'rgba(255, 252, 246, 0.12)';
      ctx.fillRect(x, y, 1.4, 1.4);
      bctx.fillStyle = d ? 'rgb(102, 102, 102)' : 'rgb(156, 156, 156)';
      bctx.fillRect(x, y, 1.4, 1.4);
    }
    // Subtle lower damp seepage band
    const rb = roughnessByte(0.46);
    const rg = rctx.createLinearGradient(0, size, 0, size * 0.72);
    rg.addColorStop(0, `rgba(${rb}, ${rb}, ${rb}, 0.72)`);
    rg.addColorStop(1, `rgba(${rb}, ${rb}, ${rb}, 0)`);
    rctx.fillStyle = rg;
    rctx.fillRect(0, size * 0.72, size, size * 0.28);
  }
  return {
    map: finalizeTexture(cMap, THREE.SRGBColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 2, 1),
    roughnessMap: finalizeTexture(cRough, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 2, 1),
    bumpMap: finalizeTexture(cBump, THREE.NoColorSpace, THREE.RepeatWrapping, THREE.RepeatWrapping, 2, 1),
  };
}

// ---------------------------------------------------------------------------
// 1. Vast Outer Horizon Base Plane (seamless green-sage fade to #d4dccb)
// ---------------------------------------------------------------------------
function buildOuterHorizonPlane(paddyMaps: SurfaceMaps): THREE.Mesh {
  const size = 980;
  const segs = 64;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.08, 0);

  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);

  const cDeepGreen = new THREE.Color('#6f914e');
  const cMidGreen = new THREE.Color('#95a86a');
  const cHorizonSage = new THREE.Color('#d4dccb');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = fbm2D(x * 0.015 + 2.4, z * 0.015 - 3.1, 2);
    cTmp.copy(cDeepGreen).lerp(cMidGreen, smoothstep(0.25, 0.78, n));

    const dist = Math.hypot(x, z);
    cTmp.lerp(cHorizonSage, smoothstep(145, 360, dist) * 0.94);

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: paddyMaps.map,
      roughnessMap: paddyMaps.roughnessMap,
      bumpMap: paddyMaps.bumpMap ?? null,
      bumpScale: 0.035,
      roughness: 1.0,
      metalness: 0.0,
    }),
  );
  mesh.name = 'college-outer-horizon-plane';
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// 2. Contiguous Stitched Irregular Paddy Parcels + Narrow Earthen Bunds
//    Shared-vertex warped grid => ZERO gaps, ZERO overlapping cardboard scraps!
// ---------------------------------------------------------------------------
interface BundTreeSpot {
  x: number;
  z: number;
  scale: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function buildContiguousFarmland(paddyTex: THREE.CanvasTexture): {
  group: THREE.Group;
  bundTreeSpots: BundTreeSpot[];
} {
  const group = new THREE.Group();
  group.name = 'college-stitched-paddies';

  const rng = createRng(8675309);
  const bundTreeSpots: BundTreeSpot[] = [];

  // Diagonal agricultural alignment matching gecsat.png & realdrone1.png
  const gridAngle = -0.22;
  const cosA = Math.cos(gridAngle);
  const sinA = Math.sin(gridAngle);

  const cols = 22;
  const rows = 20;
  const stepX = 21;
  const stepZ = 18;
  const halfW = (cols * stepX) * 0.5;
  const halfD = (rows * stepZ) * 0.5;

  // Build shared jittered vertices so every neighboring parcel fits edge-to-edge!
  const nodes: [number, number][][] = [];
  for (let r = 0; r <= rows; r++) {
    const rowArr: [number, number][] = [];
    for (let c = 0; c <= cols; c++) {
      const gx = c * stepX - halfW;
      const gz = r * stepZ - halfD;
      const isBorder = r === 0 || r === rows || c === 0 || c === cols;
      const jx = isBorder ? 0 : (rng() - 0.5) * stepX * 0.44;
      const jz = isBorder ? 0 : (rng() - 0.5) * stepZ * 0.44;
      const lx = gx + jx;
      const lz = gz + jz;
      const wx = lx * cosA - lz * sinA;
      const wz = lx * sinA + lz * cosA;
      rowArr.push([wx, wz]);
    }
    nodes.push(rowArr);
  }

  // Sun-bleached Sheikhpura farmland palette matching shkDrone9.5 / 13.5 / 15:
  // soft sunlit greens, olive-yellows, straw & occasional dusty bare-soil/fallow variation.
  const paddyColors = [
    '#6d8e4a', // soft sunlit paddy green
    '#799951', // warm leafy rice green
    '#86a159', // light meadow green
    '#94a660', // yellow-olive young crop
    '#a3a96b', // ripening straw-olive
    '#638348', // muted deeper green plot
    '#7f9659', // classic Sheikhpura sage-green
    '#909f68', // dusty sage paddy
    '#b5ac86', // pale dry fallow buff
    '#c0b592', // dusty sandy-buff field
    '#aa9c76', // warm packed-earth dirt patch
  ];

  const parcelPositions: number[] = [];
  const parcelNormals: number[] = [];
  const parcelUvs: number[] = [];
  const parcelColors: number[] = [];
  const bundGeos: THREE.BufferGeometry[] = [];

  const cBase = new THREE.Color();
  const cEdge = new THREE.Color();
  const cDustyMargin = new THREE.Color('#c8bf9b');
  const cHorizonSage = new THREE.Color('#d4dccb');
  const cApproachGreen = new THREE.Color('#869a5c');
  const cTmp = new THREE.Color();

  const pushQuad = (
    p0: [number, number],
    p1: [number, number],
    p2: [number, number],
    p3: [number, number],
    y: number,
    colHex: string,
    shadeEdge: boolean,
  ) => {
    const cx = (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25;
    const cz = (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25;
    const distFade = smoothstep(135, 245, Math.hypot(cx, cz)) * 0.72;
    // Gently harmonize parcel contrast right around the main gate & approach road
    const gateDist = Math.hypot(cx - COLLEGE_PLACEMENTS.gate.x, cz - COLLEGE_PLACEMENTS.gate.z);
    const coherence = (1 - smoothstep(12, 48, gateDist)) * 0.36;
    // Soften parcel seams into pale dusty buff grassy margins instead of dark hard edges
    const marginBlend = shadeEdge ? lerp(0.46, 0.34, coherence) : 0.0;

    cBase.set(colHex).lerp(cApproachGreen, coherence).lerp(cHorizonSage, distFade);
    cEdge.set(colHex).lerp(cApproachGreen, coherence).lerp(cDustyMargin, marginBlend).lerp(cHorizonSage, distFade);

    const uvScale = 0.045;
    const pts: readonly [number, number][] = [p0, p1, p2, p3];

    // 4-triangle fan around parcel center so edges darken gently next to bunds
    for (let k = 0; k < 4; k++) {
      const a = pts[k]!;
      const b = pts[(k + 1) % 4]!;
      const triVerts: readonly [number, number][] = [[cx, cz], b, a];
      for (let v = 0; v < 3; v++) {
        const vx = triVerts[v]![0];
        const vz = triVerts[v]![1];
        parcelPositions.push(vx, y, vz);
        parcelNormals.push(0, 1, 0);
        parcelUvs.push(vx * uvScale, vz * uvScale);
        if (v === 0) {
          cTmp.copy(cBase);
        } else {
          const sun = (vx - cx) * -0.008 + (vz - cz) * -0.008;
          cTmp.copy(cEdge).offsetHSL(0, 0, sun);
        }
        parcelColors.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }
  };

  const addBund = (a: [number, number], b: [number, number]) => {
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    const dist = Math.hypot(mx, mz);
    if (dist > 225) return;
    if (pointInPoly(mx, mz, PERIMETER_WALL)) return;
    if (distToPolyEdge(mx, mz, PERIMETER_WALL) < 1.2) return;
    if (minRoadDist(mx, mz, false) < 2.4) return;
    if (distToSegment(COLLEGE_PLACEMENTS.tapri.x, COLLEGE_PLACEMENTS.tapri.z, a[0], a[1], b[0], b[1]) < 6.5) return;
    if (distToSegment(COLLEGE_PLACEMENTS.sikandar.x, COLLEGE_PLACEMENTS.sikandar.z, a[0], a[1], b[0], b[1]) < 6.5) return;
    for (const shop of [COLLEGE_PLACEMENTS.tapri, COLLEGE_PLACEMENTS.sikandar]) {
      const fx = shop.x + 28 * Math.sin(shop.yaw);
      const fz = shop.z + 28 * Math.cos(shop.yaw);
      if (distToSegment(mx, mz, shop.x, shop.z, fx, fz) < shop.w * 0.5 + 2.0) return;
    }

    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1.0) return;

    const yaw = Math.atan2(dx, dz);
    const width = 0.82 + rng() * 0.34;
    const height = 0.055;
    const bund = new THREE.BoxGeometry(width, height, len + 0.35);
    bund.rotateY(yaw);
    bund.translate(mx, -0.02, mz);
    tintGeometry(bund, '#c2b896', '#a49c7b', -0.048, 0.008);
    bundGeos.push(bund);

    // Sparse organic hedgerow tree lines along agricultural bunds (matching realdrone1.png!)
    if (
      dist > 62 &&
      dist < 175 &&
      rng() < 0.28 &&
      minRoadDist(mx, mz, false) > 6.5 &&
      minOuterPathDist(mx, mz) > 3.2
    ) {
      const count = rng() < 0.45 ? 2 : 1;
      for (let t = 0; t < count; t++) {
        const frac = clamp01(0.2 + rng() * 0.6);
        bundTreeSpots.push({
          x: lerp(a[0], b[0], frac) + (rng() - 0.5) * 1.1,
          z: lerp(a[1], b[1], frac) + (rng() - 0.5) * 1.1,
          scale: 0.92 + rng() * 0.68,
        });
      }
    }
  };

  const addedEdges = new Set<string>();
  const edgeKey = (r1: number, c1: number, r2: number, c2: number) =>
    r1 < r2 || (r1 === r2 && c1 < c2) ? `${r1},${c1}-${r2},${c2}` : `${r2},${c2}-${r1},${c1}`;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p0 = nodes[r]![c]!;
      const p1 = nodes[r]![c + 1]!;
      const p2 = nodes[r + 1]![c + 1]!;
      const p3 = nodes[r + 1]![c]!;

      const cx = (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25;
      const cz = (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25;

      // Skip parcels wholly inside the compound wall (our campus lawn sits cleanly above at y = 0.002)
      if (pointInPoly(cx, cz, PERIMETER_WALL) && distToPolyEdge(cx, cz, PERIMETER_WALL) > 2.5) {
        continue;
      }

      const subSplit = rng() < 0.42 && Math.hypot(cx, cz) < 170;
      const pickColor = () => {
        const roll = rng();
        if (roll < 0.72) {
          return paddyColors[Math.floor(rng() * 8)]!;
        }
        return paddyColors[8 + Math.floor(rng() * 3)]!;
      };

      if (subSplit) {
        if (rng() > 0.5) {
          const t = 0.36 + rng() * 0.28;
          const m01: [number, number] = [lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t)];
          const m32: [number, number] = [lerp(p3[0], p2[0], t), lerp(p3[1], p2[1], t)];
          pushQuad(p0, m01, m32, p3, -0.024, pickColor(), true);
          pushQuad(m01, p1, p2, m32, -0.024, pickColor(), true);
          addBund(m01, m32);
        } else {
          const t = 0.36 + rng() * 0.28;
          const m03: [number, number] = [lerp(p0[0], p3[0], t), lerp(p0[1], p3[1], t)];
          const m12: [number, number] = [lerp(p1[0], p2[0], t), lerp(p1[1], p2[1], t)];
          pushQuad(p0, p1, m12, m03, -0.024, pickColor(), true);
          pushQuad(m03, m12, p2, p3, -0.024, pickColor(), true);
          addBund(m03, m12);
        }
      } else {
        pushQuad(p0, p1, p2, p3, -0.024, pickColor(), true);
      }

      const quadEdges: [number, number, number, number, [number, number], [number, number]][] = [
        [r, c, r, c + 1, p0, p1],
        [r, c + 1, r + 1, c + 1, p1, p2],
        [r + 1, c + 1, r + 1, c, p2, p3],
        [r + 1, c, r, c, p3, p0],
      ];
      for (let e = 0; e < quadEdges.length; e++) {
        const qe = quadEdges[e]!;
        const key = edgeKey(qe[0], qe[1], qe[2], qe[3]);
        if (!addedEdges.has(key)) {
          addedEdges.add(key);
          addBund(qe[4], qe[5]);
        }
      }
    }
  }

  const parcelGeo = new THREE.BufferGeometry();
  parcelGeo.setAttribute('position', new THREE.Float32BufferAttribute(parcelPositions, 3));
  parcelGeo.setAttribute('normal', new THREE.Float32BufferAttribute(parcelNormals, 3));
  parcelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(parcelUvs, 2));
  parcelGeo.setAttribute('color', new THREE.Float32BufferAttribute(parcelColors, 3));

  const parcelMesh = new THREE.Mesh(
    parcelGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: paddyTex,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  parcelMesh.name = 'college-paddy-parcels';
  parcelMesh.receiveShadow = true;
  group.add(parcelMesh);

  if (bundGeos.length > 0) {
    const bundMesh = new THREE.Mesh(
      mergeColoredGeometries(bundGeos),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.97,
        metalness: 0.0,
      }),
    );
    bundMesh.name = 'college-paddy-bunds';
    bundMesh.receiveShadow = true;
    bundMesh.castShadow = false;
    group.add(bundMesh);
  }

  return { group, bundTreeSpots };
}

// ---------------------------------------------------------------------------
// 3. EXACT Polygon-Clipped Lush Campus Interior Lawn (ZERO sawtooth outside wall!)
// ---------------------------------------------------------------------------
function buildCampusInteriorGround(): THREE.Mesh {
  // THREE.Shape lies in XY; after rotateX(-PI/2), shape (sx, sy) maps to world (sx, 0, -sy)!
  const shape = new THREE.Shape();
  for (let i = 0; i < PERIMETER_WALL.length; i++) {
    const [wx, wz] = PERIMETER_WALL[i]!;
    if (i === 0) shape.moveTo(wx, -wz);
    else shape.lineTo(wx, -wz);
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(-Math.PI / 2);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < PERIMETER_WALL.length; i++) {
    const [wx, wz] = PERIMETER_WALL[i]!;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wz < minZ) minZ = wz;
    if (wz > maxZ) maxZ = wz;
  }
  const pad = 1.0;
  const bounds = { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };

  const pos = geo.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    uv[i * 2] = (wx - bounds.minX) / (bounds.maxX - bounds.minX);
    uv[i * 2 + 1] = 1 - (wz - bounds.minZ) / (bounds.maxZ - bounds.minZ);
    pos.setY(i, 0.002);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();

  const lawnMaps = makeCampusLawnMaps(bounds);
  const mat = new THREE.MeshStandardMaterial({
    map: lawnMaps.map,
    roughnessMap: lawnMaps.roughnessMap,
    bumpMap: lawnMaps.bumpMap ?? null,
    bumpScale: 0.025,
    roughness: 1.0,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'college-campus-ground';
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// 4. Clean Single-Surface Roads, Walkways & Outer Dirt Farm Paths
//    Continuous mitered ribbons with deterministic height step => ZERO z-fighting!
// ---------------------------------------------------------------------------
function computeRibbonNormals(pts: readonly (readonly [number, number])[]): [number, number][] {
  const normals: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const pPrev = pts[Math.max(0, i - 1)]!;
    const pCurr = pts[i]!;
    const pNext = pts[Math.min(pts.length - 1, i + 1)]!;

    let nx = 0;
    let nz = 0;
    if (i > 0) {
      const dx = pCurr[0] - pPrev[0];
      const dz = pCurr[1] - pPrev[1];
      const l = Math.hypot(dx, dz) || 1;
      nx += -dz / l;
      nz += dx / l;
    }
    if (i < pts.length - 1) {
      const dx = pNext[0] - pCurr[0];
      const dz = pNext[1] - pCurr[1];
      const l = Math.hypot(dx, dz) || 1;
      nx += -dz / l;
      nz += dx / l;
    }
    const nl = Math.hypot(nx, nz) || 1;
    normals.push([nx / nl, nz / nl]);
  }
  return normals;
}

// Arc-length UV mapped concrete road/walkway ribbon so irregular expansion joints
// stay perpendicular along every straight run and gentle curve.
function buildConcreteRoadMesh(
  segments: readonly RoadSegment[],
  colorCenter: string,
  colorEdge: string,
  y: number,
  maps: SurfaceMaps,
  tileLengthMeters: number,
  name: string,
): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];

  const cMid = new THREE.Color(colorCenter);
  const cEd = new THREE.Color(colorEdge);

  const pushTri = (
    ax: number, az: number, au: number, av: number, ac: THREE.Color,
    bx: number, bz: number, bu: number, bv: number, bc: THREE.Color,
    cx: number, cz: number, cu: number, cv: number, cc: THREE.Color,
    yy: number,
  ) => {
    positions.push(ax, yy, az, bx, yy, bz, cx, yy, cz);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(au, av, bu, bv, cu, cv);
    colors.push(ac.r, ac.g, ac.b, bc.r, bc.g, bc.b, cc.r, cc.g, cc.b);
  };

  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s]!;
    const pts = seg.pts;
    if (pts.length < 2) continue;
    const hw = seg.halfWidth;
    const yy = y + s * 0.0005;
    const nrms = computeRibbonNormals(pts);
    const uOffset = s * 0.37;

    let arc = 0;
    const arcs: number[] = [0];
    const leftPts: [number, number][] = [];
    const rightPts: [number, number][] = [];

    for (let i = 0; i < pts.length; i++) {
      const pCurr = pts[i]!;
      if (i > 0) {
        const pPrev = pts[i - 1]!;
        arc += Math.hypot(pCurr[0] - pPrev[0], pCurr[1] - pPrev[1]);
        arcs.push(arc);
      }
      const [nx, nz] = nrms[i]!;
      leftPts.push([pCurr[0] + nx * hw, pCurr[1] + nz * hw]);
      rightPts.push([pCurr[0] - nx * hw, pCurr[1] - nz * hw]);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const l0 = leftPts[i]!;
      const r0 = rightPts[i]!;
      const l1 = leftPts[i + 1]!;
      const r1 = rightPts[i + 1]!;
      const m0: [number, number] = [(l0[0] + r0[0]) * 0.5, (l0[1] + r0[1]) * 0.5];
      const m1: [number, number] = [(l1[0] + r1[0]) * 0.5, (l1[1] + r1[1]) * 0.5];
      const u0 = arcs[i]! / tileLengthMeters + uOffset;
      const u1 = arcs[i + 1]! / tileLengthMeters + uOffset;

      pushTri(l0[0], l0[1], u0, 1, cEd, m1[0], m1[1], u1, 0.5, cMid, m0[0], m0[1], u0, 0.5, cMid, yy);
      pushTri(l0[0], l0[1], u0, 1, cEd, l1[0], l1[1], u1, 1, cEd, m1[0], m1[1], u1, 0.5, cMid, yy);
      pushTri(m0[0], m0[1], u0, 0.5, cMid, r1[0], r1[1], u1, 0, cEd, r0[0], r0[1], u0, 0, cEd, yy);
      pushTri(m0[0], m0[1], u0, 0.5, cMid, m1[0], m1[1], u1, 0.5, cMid, r1[0], r1[1], u1, 0, cEd, yy);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: maps.map,
    roughnessMap: maps.roughnessMap,
    bumpMap: maps.bumpMap ?? null,
    bumpScale: 0.022,
    roughness: 1.0,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

// Planar-mapped poured-concrete Gate forecourt plaza (aligned to gate yaw = -1.12
// so slab expansion joints stay crisp and orthogonal, never stretched radially).
function buildForecourtPlaza(forecourtMaps: SurfaceMaps): THREE.Mesh {
  const segs = 32;
  const fx = -48.6;
  const fz = 7.0;
  const rx = 8.4;
  const rz = 6.9;
  const yaw = -1.12;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const fy = 0.013;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const cMid = new THREE.Color('#dad2c4');
  const cEd = new THREE.Color('#c2b8a6');

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const lx0 = Math.cos(a0) * rx;
    const lz0 = Math.sin(a0) * rz;
    const lx1 = Math.cos(a1) * rx;
    const lz1 = Math.sin(a1) * rz;
    const wx0 = fx + lx0 * c + lz0 * s;
    const wz0 = fz - lx0 * s + lz0 * c;
    const wx1 = fx + lx1 * c + lz1 * s;
    const wz1 = fz - lx1 * s + lz1 * c;

    positions.push(fx, fy, fz, wx1, fy, wz1, wx0, fy, wz0);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(
      0.5, 0.5,
      0.5 + lx1 / (rx * 2), 0.5 - lz1 / (rz * 2),
      0.5 + lx0 / (rx * 2), 0.5 - lz0 / (rz * 2),
    );
    colors.push(cMid.r, cMid.g, cMid.b, cEd.r, cEd.g, cEd.b, cEd.r, cEd.g, cEd.b);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: forecourtMaps.map,
      roughnessMap: forecourtMaps.roughnessMap,
      bumpMap: forecourtMaps.bumpMap ?? null,
      bumpScale: 0.022,
      roughness: 1.0,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.name = 'college-gate-forecourt';
  mesh.receiveShadow = true;
  return mesh;
}

// Feathered gravel-to-grass shoulders running strictly beneath roads, walkways
// and the forecourt perimeter so pale concrete never hits green grass with a hard edge.
function buildRoadShoulders(shoulderMaps: SurfaceMaps): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    ax: number, az: number, au: number, av: number,
    bx: number, bz: number, bu: number, bv: number,
    cx: number, cz: number, cu: number, cv: number,
    yy: number,
  ) => {
    positions.push(ax, yy, az, bx, yy, bz, cx, yy, cz);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  for (let s = 0; s < ROAD_NETWORK.length; s++) {
    const seg = ROAD_NETWORK[s]!;
    const pts = seg.pts;
    if (pts.length < 2) continue;
    const hw = seg.halfWidth;
    const inset = 0.22; // tucks cleanly underneath concrete lip
    const shoulderW = seg.isPath ? 0.62 : 1.18;
    const yy = seg.isPath ? 0.0085 : 0.0075 + s * 0.0001;
    const nrms = computeRibbonNormals(pts);
    const tileLen = seg.isPath ? 8.5 : 12.0;

    let arc = 0;
    const arcs: number[] = [0];
    for (let i = 1; i < pts.length; i++) {
      arc += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
      arcs.push(arc);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const [n0x, n0z] = nrms[i]!;
      const [n1x, n1z] = nrms[i + 1]!;
      const u0 = arcs[i]! / tileLen + s * 0.29;
      const u1 = arcs[i + 1]! / tileLen + s * 0.29;

      // Left verge (+n)
      const li0x = p0[0] + n0x * (hw - inset);
      const li0z = p0[1] + n0z * (hw - inset);
      const lo0x = p0[0] + n0x * (hw + shoulderW);
      const lo0z = p0[1] + n0z * (hw + shoulderW);
      const li1x = p1[0] + n1x * (hw - inset);
      const li1z = p1[1] + n1z * (hw - inset);
      const lo1x = p1[0] + n1x * (hw + shoulderW);
      const lo1z = p1[1] + n1z * (hw + shoulderW);
      pushTri(lo0x, lo0z, u0, 1, li1x, li1z, u1, 0, li0x, li0z, u0, 0, yy);
      pushTri(lo0x, lo0z, u0, 1, lo1x, lo1z, u1, 1, li1x, li1z, u1, 0, yy);

      // Right verge (-n)
      const ri0x = p0[0] - n0x * (hw - inset);
      const ri0z = p0[1] - n0z * (hw - inset);
      const ro0x = p0[0] - n0x * (hw + shoulderW);
      const ro0z = p0[1] - n0z * (hw + shoulderW);
      const ri1x = p1[0] - n1x * (hw - inset);
      const ri1z = p1[1] - n1z * (hw - inset);
      const ro1x = p1[0] - n1x * (hw + shoulderW);
      const ro1z = p1[1] - n1z * (hw + shoulderW);
      pushTri(ri0x, ri0z, u0, 0, ro1x, ro1z, u1, 1, ro0x, ro0z, u0, 1, yy);
      pushTri(ri0x, ri0z, u0, 0, ri1x, ri1z, u1, 0, ro1x, ro1z, u1, 1, yy);
    }
  }

  // Feathered grass collar around the Gate forecourt plaza ellipse
  const segs = 32;
  const fx = -48.6;
  const fz = 7.0;
  const rxIn = 8.15;
  const rzIn = 6.65;
  const rxOut = 9.65;
  const rzOut = 8.15;
  const yaw = -1.12;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const fy = 0.007;

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const u0 = (i / segs) * 4;
    const u1 = ((i + 1) / segs) * 4;
    const ix0 = fx + Math.cos(a0) * rxIn * c + Math.sin(a0) * rzIn * s;
    const iz0 = fz - Math.cos(a0) * rxIn * s + Math.sin(a0) * rzIn * c;
    const ox0 = fx + Math.cos(a0) * rxOut * c + Math.sin(a0) * rzOut * s;
    const oz0 = fz - Math.cos(a0) * rxOut * s + Math.sin(a0) * rzOut * c;
    const ix1 = fx + Math.cos(a1) * rxIn * c + Math.sin(a1) * rzIn * s;
    const iz1 = fz - Math.cos(a1) * rxIn * s + Math.sin(a1) * rzIn * c;
    const ox1 = fx + Math.cos(a1) * rxOut * c + Math.sin(a1) * rzOut * s;
    const oz1 = fz - Math.cos(a1) * rxOut * s + Math.sin(a1) * rzOut * c;
    pushTri(ix0, iz0, u0, 0, ix1, iz1, u1, 0, ox1, oz1, u1, 1, fy);
    pushTri(ix0, iz0, u0, 0, ox1, oz1, u1, 1, ox0, oz0, u0, 1, fy);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: shoulderMaps.map,
      roughnessMap: shoulderMaps.roughnessMap,
      bumpMap: shoulderMaps.bumpMap ?? null,
      bumpScale: 0.02,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.name = 'college-road-shoulders';
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Soft Baked Contact AO: Buildings, Gate & Perimeter Compound Wall
// (Single merged draw calls, rounded mitered corners, warm earthy umber, zero black outlines)
// ---------------------------------------------------------------------------
function appendRectAoSkirt(
  positions: number[],
  normals: number[],
  uvs: number[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  yaw: number,
  inset: number,
  spread: number,
  y: number,
): void {
  const hx = Math.max(0.2, w * 0.5 - inset);
  const hz = Math.max(0.2, d * 0.5 - inset);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);

  // Local (lx, lz) rotated by yaw around Y (matches THREE.Object3D.rotation.y)
  const toWorld = (lx: number, lz: number): [number, number] => [
    cx + lx * c + lz * s,
    cz - lx * s + lz * c,
  ];

  const pushTri = (
    a: [number, number], au: number, av: number,
    b: [number, number], bu: number, bv: number,
    cc: [number, number], cu: number, cv: number,
  ) => {
    const wa = toWorld(a[0], a[1]);
    const wb = toWorld(b[0], b[1]);
    const wc = toWorld(cc[0], cc[1]);
    positions.push(wa[0], y, wa[1], wb[0], y, wb[1], wc[0], y, wc[1]);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  // UV v = 0 inner plinth crease (alpha ~0.36) -> v = 1 outer soft fade (alpha = 0)
  const pushEdge = (
    i0: [number, number], i1: [number, number],
    o0: [number, number], o1: [number, number],
  ) => {
    pushTri(i0, 0, 0, o0, 0, 1, o1, 1, 1);
    pushTri(i0, 0, 0, o1, 1, 1, i1, 1, 0);
  };

  // 4 straight edge strips
  pushEdge([-hx, hz], [hx, hz], [-hx, hz + spread], [hx, hz + spread]);       // +Z
  pushEdge([hx, -hz], [-hx, -hz], [hx, -hz - spread], [-hx, -hz - spread]);   // -Z
  pushEdge([hx, hz], [hx, -hz], [hx + spread, hz], [hx + spread, -hz]);       // +X
  pushEdge([-hx, -hz], [-hx, hz], [-hx - spread, -hz], [-hx - spread, hz]);   // -X

  // 4 smooth rounded quarter-circle corner fans (zero overlap, true Euclidean falloff!)
  const cornerSegs = 6;
  const corners: readonly [number, number, number][] = [
    [hx, hz, 0],                   // +X, +Z
    [-hx, hz, Math.PI * 0.5],      // -X, +Z
    [-hx, -hz, Math.PI],           // -X, -Z
    [hx, -hz, Math.PI * 1.5],      // +X, -Z
  ];
  for (let k = 0; k < corners.length; k++) {
    const [kx, kz, aStart] = corners[k]!;
    for (let i = 0; i < cornerSegs; i++) {
      const a0 = aStart + (i / cornerSegs) * (Math.PI * 0.5);
      const a1 = aStart + ((i + 1) / cornerSegs) * (Math.PI * 0.5);
      const o0: [number, number] = [kx + Math.cos(a0) * spread, kz + Math.sin(a0) * spread];
      const o1: [number, number] = [kx + Math.cos(a1) * spread, kz + Math.sin(a1) * spread];
      pushTri([kx, kz], 0.5, 0, o1, 0.5, 1, o0, 0.5, 1);
    }
  }
}

function buildBuildingContactAO(aoRampTex: THREE.CanvasTexture): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const specs: readonly { fp: PlacedFootprint; w: number; d: number; inset: number; spread: number; y: number }[] = [
    { fp: COLLEGE_PLACEMENTS.admin,   w: 41.28, d: 23.76, inset: 0.30, spread: 2.10, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.boys1,   w: 18.60, d: 15.20, inset: 0.25, spread: 1.55, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.boys2,   w: 18.60, d: 15.20, inset: 0.25, spread: 1.55, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.girls,   w: 17.80, d: 14.80, inset: 0.25, spread: 1.55, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.faculty, w: 11.80, d: 13.80, inset: 0.22, spread: 1.45, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.lab,     w: 18.00, d: 10.00, inset: 0.22, spread: 1.35, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.housing, w: 8.80,  d: 18.80, inset: 0.22, spread: 1.35, y: 0.011 },
    { fp: COLLEGE_PLACEMENTS.hall,    w: 10.00, d: 15.00, inset: 0.22, spread: 1.40, y: 0.011 },
    // Chai tapri concrete pad (6×4, top y=0.06); skirt sits strictly below road y=0.014
    { fp: COLLEGE_PLACEMENTS.tapri,   w: 6.00,  d: 4.00,  inset: 0.10, spread: 0.88, y: 0.010 },
    { fp: COLLEGE_PLACEMENTS.sikandar,   w: 6.00,  d: 4.00,  inset: 0.10, spread: 0.88, y: 0.010 },
  ];

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i]!;
    appendRectAoSkirt(positions, normals, uvs, sp.fp.x, sp.fp.z, sp.w, sp.d, sp.fp.yaw, sp.inset, sp.spread, sp.y);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      map: aoRampTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.name = 'college-building-contact-ao';
  return mesh;
}

// Gate contact AO: outer apron skirt (sits above road/lawn, below gate's y=0.05 slab)
// plus high-detail SDF baked on-slab AO around guardhouse, piers, sign wall & curbs.
function buildGateContactAO(aoRampTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  group.name = 'college-gate-contact-ao';
  const g = COLLEGE_PLACEMENTS.gate;

  // 1. Outer footprint soft halo (y=0.023: over approach road 0.014, under gate concrete 0.05)
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  appendRectAoSkirt(positions, normals, uvs, g.x, g.z, 12.0, 4.0, g.yaw, 0.2, 1.35, 0.023);
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  skirtGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const skirtMesh = new THREE.Mesh(
    skirtGeo,
    new THREE.MeshBasicMaterial({
      map: aoRampTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  skirtMesh.name = 'college-gate-outer-ao';
  group.add(skirtMesh);

  // 2. On-slab baked contact AO (y=0.053: 3mm above gate's y=0.05 slabs, below threshold top 0.055)
  const slabGeo = new THREE.PlaneGeometry(12.0, 4.0);
  slabGeo.rotateX(-Math.PI / 2);
  const slabMesh = new THREE.Mesh(
    slabGeo,
    new THREE.MeshBasicMaterial({
      map: makeGateOnSlabAoTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  slabMesh.name = 'college-gate-slab-ao';
  slabMesh.position.set(g.x, 0.053, g.z);
  slabMesh.rotation.y = g.yaw;
  group.add(slabMesh);

  return group;
}

// Continuous soft contact AO ribbons flanking both inner and outer faces of PERIMETER_WALL.
// Automatically keeps the 12m gate opening completely clear.
function buildPerimeterWallContactAO(aoRampTex: THREE.CanvasTexture): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const innerOffset = 0.24; // tucks cleanly inside the 0.74m wall plinth
  const spread = 1.28;
  const nrms = computeRibbonNormals(PERIMETER_WALL);

  const pushTri = (
    ax: number, ay: number, az: number, au: number, av: number,
    bx: number, by: number, bz: number, bu: number, bv: number,
    cx: number, cy: number, cz: number, cu: number, cv: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  for (let i = 0; i < PERIMETER_WALL.length - 1; i++) {
    const a = PERIMETER_WALL[i]!;
    const b = PERIMETER_WALL[i + 1]!;
    const [nax, naz] = nrms[i]!;
    const [nbx, nbz] = nrms[i + 1]!;

    // Determine which side (+n vs -n) faces inside the compound polygon
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    const plusInside = pointInPoly(mx + nax * 0.8, mz + naz * 0.8, PERIMETER_WALL);
    const yPlus = plusInside ? 0.010 : -0.014;
    const yMinus = plusInside ? -0.014 : 0.010;

    // +normal side
    const ai0x = a[0] + nax * innerOffset;
    const ai0z = a[1] + naz * innerOffset;
    const ao0x = a[0] + nax * (innerOffset + spread);
    const ao0z = a[1] + naz * (innerOffset + spread);
    const bi1x = b[0] + nbx * innerOffset;
    const bi1z = b[1] + nbz * innerOffset;
    const bo1x = b[0] + nbx * (innerOffset + spread);
    const bo1z = b[1] + nbz * (innerOffset + spread);
    pushTri(ai0x, yPlus, ai0z, 0, 0, ao0x, yPlus, ao0z, 0, 1, bo1x, yPlus, bo1z, 1, 1);
    pushTri(ai0x, yPlus, ai0z, 0, 0, bo1x, yPlus, bo1z, 1, 1, bi1x, yPlus, bi1z, 1, 0);

    // -normal side
    const ai2x = a[0] - nax * innerOffset;
    const ai2z = a[1] - naz * innerOffset;
    const ao2x = a[0] - nax * (innerOffset + spread);
    const ao2z = a[1] - naz * (innerOffset + spread);
    const bi3x = b[0] - nbx * innerOffset;
    const bi3z = b[1] - nbz * innerOffset;
    const bo3x = b[0] - nbx * (innerOffset + spread);
    const bo3z = b[1] - nbz * (innerOffset + spread);
    pushTri(ai2x, yMinus, ai2z, 0, 0, bo3x, yMinus, bo3z, 1, 1, ao2x, yMinus, ao2z, 0, 1);
    pushTri(ai2x, yMinus, ai2z, 0, 0, bi3x, yMinus, bi3z, 1, 0, bo3x, yMinus, bo3z, 1, 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      map: aoRampTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.name = 'college-wall-contact-ao';
  return mesh;
}

// ---------------------------------------------------------------------------
// 4. Outer Dirt Farm Tracks (world-space UVs, no concrete expansion joints)
// ---------------------------------------------------------------------------
function buildRibbonMesh(
  segments: readonly RoadSegment[],
  colorCenter: string,
  colorEdge: string,
  y: number,
  maps: SurfaceMaps | null,
  name: string,
): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];

  const cMid = new THREE.Color(colorCenter);
  const cEd = new THREE.Color(colorEdge);

  const pushTri = (
    ax: number, az: number, ac: THREE.Color,
    bx: number, bz: number, bc: THREE.Color,
    cx: number, cz: number, cc: THREE.Color,
    yy: number,
  ) => {
    positions.push(ax, yy, az, bx, yy, bz, cx, yy, cz);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(ax * 0.08, az * 0.08, bx * 0.08, bz * 0.08, cx * 0.08, cz * 0.08);
    colors.push(ac.r, ac.g, ac.b, bc.r, bc.g, bc.b, cc.r, cc.g, cc.b);
  };

  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s]!;
    const pts = seg.pts;
    if (pts.length < 2) continue;
    const hw = seg.halfWidth;
    const yy = y + s * 0.0005;
    const nrms = computeRibbonNormals(pts);

    const leftPts: [number, number][] = [];
    const rightPts: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      const pCurr = pts[i]!;
      const [nx, nz] = nrms[i]!;
      leftPts.push([pCurr[0] + nx * hw, pCurr[1] + nz * hw]);
      rightPts.push([pCurr[0] - nx * hw, pCurr[1] - nz * hw]);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const l0 = leftPts[i]!;
      const r0 = rightPts[i]!;
      const l1 = leftPts[i + 1]!;
      const r1 = rightPts[i + 1]!;
      const m0: [number, number] = [(l0[0] + r0[0]) * 0.5, (l0[1] + r0[1]) * 0.5];
      const m1: [number, number] = [(l1[0] + r1[0]) * 0.5, (l1[1] + r1[1]) * 0.5];

      pushTri(l0[0], l0[1], cEd, m1[0], m1[1], cMid, m0[0], m0[1], cMid, yy);
      pushTri(l0[0], l0[1], cEd, l1[0], l1[1], cEd, m1[0], m1[1], cMid, yy);
      pushTri(m0[0], m0[1], cMid, r1[0], r1[1], cEd, r0[0], r0[1], cEd, yy);
      pushTri(m0[0], m0[1], cMid, m1[0], m1[1], cMid, r1[0], r1[1], cEd, yy);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: maps ? maps.map : null,
    roughnessMap: maps ? maps.roughnessMap : null,
    bumpMap: maps ? (maps.bumpMap ?? null) : null,
    bumpScale: 0.028,
    roughness: maps ? 1.0 : 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// 5. Crisp Plastered Compound Perimeter Wall with Pilasters & Coping
// ---------------------------------------------------------------------------
function buildPerimeterWall(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const wallH = 1.65;
  const wallThick = 0.58;

  for (let i = 0; i < PERIMETER_WALL.length - 1; i++) {
    const a = PERIMETER_WALL[i]!;
    const b = PERIMETER_WALL[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    const yaw = Math.atan2(dx, dz);
    const cx = (a[0] + b[0]) * 0.5;
    const cz = (a[1] + b[1]) * 0.5;

    // Grounded plinth sinking slightly to -0.1 so zero floating gap over farmland edge
    const plinth = new THREE.BoxGeometry(wallThick + 0.16, 0.44, len + 0.34);
    plinth.rotateY(yaw);
    plinth.translate(cx, 0.12, cz);
    tintGeometry(plinth, '#a99a83', '#7f7360', -0.1, 0.34);
    geos.push(plinth);

    // Clean warm lime-washed masonry body
    const body = new THREE.BoxGeometry(wallThick, wallH - 0.34, len + 0.26);
    body.rotateY(yaw);
    body.translate(cx, 0.34 + (wallH - 0.34) * 0.5, cz);
    tintGeometry(body, '#e2dacb', '#c6ba9f', 0.34, wallH);
    geos.push(body);

    // Projecting coping cap
    const cap = new THREE.BoxGeometry(wallThick + 0.22, 0.16, len + 0.38);
    cap.rotateY(yaw);
    cap.translate(cx, wallH + 0.08, cz);
    tintGeometry(cap, '#eae3d6', '#ccc2af', wallH, wallH + 0.16);
    geos.push(cap);

    // Spaced pilasters every ~7.5 units
    const piers = Math.max(1, Math.floor(len / 7.5));
    for (let p = 0; p <= piers; p++) {
      if (p === piers && i < PERIMETER_WALL.length - 2) continue;
      const t = p / piers;
      const px = lerp(a[0], b[0], t);
      const pz = lerp(a[1], b[1], t);
      const pier = new THREE.BoxGeometry(wallThick + 0.4, wallH + 0.44, wallThick + 0.4);
      pier.rotateY(yaw);
      pier.translate(px, (wallH + 0.34) * 0.5 - 0.05, pz);
      tintGeometry(pier, '#e5ddd0', '#a99c85', -0.1, wallH + 0.34);
      geos.push(pier);
    }
  }

  const wallMaps = makePerimeterWallMaps();
  const mesh = new THREE.Mesh(
    mergeColoredGeometries(geos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: wallMaps.map,
      roughnessMap: wallMaps.roughnessMap,
      bumpMap: wallMaps.bumpMap ?? null,
      bumpScale: 0.03,
      roughness: 1.0,
      metalness: 0.0,
    }),
  );
  mesh.name = 'college-perimeter-wall';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// 6. Lush Handcrafted Campus & Bund Trees, Low Hedges, and Warm Walk Lamps
// ---------------------------------------------------------------------------
function makeTreeCanopyGeo(): THREE.BufferGeometry {
  const lobe = (
    r: number,
    sx: number,
    sy: number,
    sz: number,
    ox: number,
    oy: number,
    oz: number,
    top: string,
    bot: string,
  ) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(sx, sy, sz);
    g.translate(ox, oy, oz);
    tintGeometry(g, top, bot, oy - r * sy * 0.85, oy + r * sy);
    return g;
  };
  return mergeColoredGeometries([
    lobe(1.38, 1.12, 0.82, 1.06, 0, 2.95, 0, '#5d8a3c', '#2d4b23'),
    lobe(1.02, 1.02, 0.78, 0.98, 0.9, 2.66, 0.32, '#6b9642', '#335327'),
    lobe(0.96, 1.0, 0.74, 0.94, -0.82, 2.7, -0.28, '#547e36', '#2a4620'),
    lobe(0.86, 0.96, 0.74, 0.94, 0.14, 3.68, -0.14, '#79a24c', '#3e612d'),
    lobe(0.76, 1.0, 0.7, 0.94, -0.36, 3.45, 0.56, '#6f9946', '#37582a'),
  ]);
}

function makeTreeTrunkGeo(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.18, 0.34, 2.35, 7);
  g.translate(0, 1.17, 0);
  tintGeometry(g, '#73563b', '#493524', 0, 2.35);
  return g;
}

function makeHedgeClusterGeo(): THREE.BufferGeometry {
  const puff = (r: number, sx: number, sy: number, sz: number, ox: number, oy: number, oz: number, top: string, bot: string) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(sx, sy, sz);
    g.translate(ox, oy, oz);
    tintGeometry(g, top, bot, 0, oy + r * sy);
    return g;
  };
  return mergeColoredGeometries([
    puff(0.56, 1.25, 0.76, 0.95, 0, 0.32, 0, '#5a8839', '#2f4d23'),
    puff(0.46, 1.15, 0.7, 0.9, 0.55, 0.28, 0.06, '#689542', '#355427'),
    puff(0.44, 1.12, 0.68, 0.9, -0.52, 0.26, -0.04, '#517d34', '#2c4821'),
  ]);
}

function buildCampusTreesAndHedges(
  bundTreeSpots: BundTreeSpot[],
  rootAoTex: THREE.CanvasTexture,
  hedgeAoTex: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'college-trees-and-hedges';
  const rng = createRng(91234);

  // Keep the whole storefront visible along each local +Z camera axis.
  // At 10° elevation even a tall canopy can cross the view well past the road.
  const shops = [COLLEGE_PLACEMENTS.tapri, COLLEGE_PLACEMENTS.sikandar];
  const treeSpots: { x: number; z: number; s: number }[] = [];
  const tryAddTree = (x: number, z: number, s: number, requireOutside = false, minSpace = 4.2) => {
    const inside = pointInPoly(x, z, PERIMETER_WALL);
    if (requireOutside && inside) return;
    if (minFootprintDist(x, z) < 2.25 + s * 0.75) return;
    if (distToFootprint(x, z, COLLEGE_PLACEMENTS.tapri) < 3.6 + s * 0.9) return;
    if (distToFootprint(x, z, COLLEGE_PLACEMENTS.sikandar) < 3.6 + s * 0.9) return;
    for (const shop of shops) {
      const distance = distToSegment(x, z, shop.x, shop.z,
        shop.x + 55 * Math.sin(shop.yaw), shop.z + 55 * Math.cos(shop.yaw));
      if (distance < shop.w / 2 + 0.6 + 2.4 * s) return;
    }
    if (minRoadDist(x, z, true) < 1.55 + s * 0.55) return;
    if (distToPolyEdge(x, z, PERIMETER_WALL) < 1.9 + s * 0.45) return;
    for (let i = 0; i < treeSpots.length; i++) {
      if (Math.hypot(x - treeSpots[i]!.x, z - treeSpots[i]!.z) < minSpace) return;
    }
    treeSpots.push({ x, z, s });
  };

  // Curated grouped campus groves along the perimeter wall & open lawn pockets
  // (framing buildings beautifully while keeping front entrances & facades crystal clear!)
  const interiorCandidates: [number, number, number][] = [
    // West flank behind Admin
    [-55.5, -14.5, 1.02],
    [-52.0, -21.5, 1.16],
    [-47.2, -26.5, 1.08],
    [-42.0, -29.8, 1.14],
    // North-west pocket near Lab
    [-34.5, -31.8, 0.96],
    [-24.2, -36.5, 1.02],
    [-16.5, -35.8, 0.94],
    // North grove behind Faculty & Pond
    [22.5, -41.5, 1.12],
    [28.5, -38.8, 1.05],
    [35.2, -34.2, 1.14],
    [40.5, -30.5, 1.02],
    [46.8, -28.0, 1.1],
    [52.5, -24.5, 1.04],
    // East flank beside Girls Hostel & Housing
    [56.2, -21.0, 0.96],
    [56.2, -2.5, 0.98],
    [55.2, 3.8, 1.06],
    [54.2, 11.5, 0.94],
    [50.2, 29.0, 1.05],
    [43.8, 33.2, 1.12],
    [36.5, 36.8, 1.04],
    // South perimeter belt behind Boys2, Boys1 & Hall (kept compact so +Z camera sees cleanly!)
    [22.0, 40.8, 0.92],
    [13.8, 42.2, 0.94],
    [3.8, 44.2, 0.9],
    [-12.5, 43.8, 0.9],
    [-29.8, 40.5, 0.96],
    [-35.8, 36.5, 1.02],
    [-41.2, 30.8, 0.98],
    [-47.2, 24.5, 0.95],
    [-51.8, 19.2, 0.88],
    // Pocket between roads inside campus (low lush accents framing Pond & Field)
    [-2.8, -16.8, 0.82],
    [28.4, 2.2, 0.78],
    [22.5, -24.5, 0.85],
    [-15.2, 15.2, 0.74],
    [30.5, -26.2, 0.84],
  ];
  for (let i = 0; i < interiorCandidates.length; i++) {
    const [x, z, s] = interiorCandidates[i]!;
    tryAddTree(x, z, s, false, 3.6);
  }

  // Natural field-edge hedgerow tree lines from our stitched paddy bunds!
  for (let i = 0; i < bundTreeSpots.length; i++) {
    const b = bundTreeSpots[i]!;
    tryAddTree(b.x, b.z, b.scale, true, 4.4);
    if (treeSpots.length >= 135) break;
  }

  // Framing clusters along outer west-southwest village approach road (kept clear of relocated shops & sightlines)
  const roadEdge: [number, number, number][] = [
    [-75, 29, 0.95],
    [-108, 43, 1.18],
    [-61, -10, 1.12],
    [64, -16, 1.14],
    [66, -8, 1.02],
  ];
  for (let i = 0; i < roadEdge.length; i++) {
    const [x, z, s] = roadEdge[i]!;
    tryAddTree(x, z, s, true, 3.5);
  }

  const trunks = new THREE.InstancedMesh(
    makeTreeTrunkGeo(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }),
    treeSpots.length,
  );
  const canopies = new THREE.InstancedMesh(
    makeTreeCanopyGeo(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
    treeSpots.length,
  );
  trunks.name = 'college-tree-trunks';
  canopies.name = 'college-tree-canopies';
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const canopyTints = ['#ffffff', '#e6f0c8', '#d9e6c0', '#f0ecc4', '#d4e2bd'];

  for (let i = 0; i < treeSpots.length; i++) {
    const sp = treeSpots[i]!;
    dummy.position.set(sp.x, -0.04, sp.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sx = sp.s * (0.9 + rng() * 0.24);
    const sy = sp.s * (0.86 + rng() * 0.28);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    canopies.setMatrixAt(i, dummy.matrix);
    cTmp.set(canopyTints[i % canopyTints.length]!);
    canopies.setColorAt(i, cTmp);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  group.add(trunks, canopies);

  // Soft graduated baked contact AO under every tree trunk & root flare
  // (y=0.009 inside campus lawn, y=-0.015 outside over paddy parcels).
  if (treeSpots.length > 0) {
    const aoGeo = new THREE.PlaneGeometry(1, 1);
    aoGeo.rotateX(-Math.PI / 2);
    const treeRootAo = new THREE.InstancedMesh(
      aoGeo,
      new THREE.MeshBasicMaterial({
        map: rootAoTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      treeSpots.length,
    );
    treeRootAo.name = 'college-tree-root-ao';
    for (let i = 0; i < treeSpots.length; i++) {
      const sp = treeSpots[i]!;
      const inside = pointInPoly(sp.x, sp.z, PERIMETER_WALL);
      const diam = sp.s * (2.65 + (i % 3) * 0.24);
      dummy.position.set(sp.x, inside ? 0.009 : -0.015, sp.z);
      dummy.rotation.set(0, (i * 1.618) % (Math.PI * 2), 0);
      dummy.scale.set(diam, 1, diam * (0.9 + ((i * 7) % 5) * 0.04));
      dummy.updateMatrix();
      treeRootAo.setMatrixAt(i, dummy.matrix);
    }
    treeRootAo.instanceMatrix.needsUpdate = true;
    group.add(treeRootAo);
  }

  // Small neat hedges lining walkway curves & lawn margins (low height <= 0.65, zero obstruction!)
  const hedgeSpots: { x: number; z: number; yaw: number; s: number }[] = [];
  const tryAddHedge = (x: number, z: number, yaw: number, s = 1.0) => {
    if (!pointInPoly(x, z, PERIMETER_WALL)) return;
    if (minFootprintDist(x, z) < 0.95) return;
    if (minRoadDist(x, z, true) < 0.62) return;
    if (distToPolyEdge(x, z, PERIMETER_WALL) < 0.95) return;
    hedgeSpots.push({ x, z, yaw, s });
  };

  // Raised soil strip behind the faculty gate wings, with a low stone surround.
  const beds: THREE.BufferGeometry[] = [];
  for (const [fp, z, width, depth, count] of [
    [faculty, 7.34, 3.0, 0.46, 5],
  ] as const) {
    for (const side of [-1, 1]) {
      const cx = side * (2.35 + width / 2);
      const [x, bedZ] = frontPoint(fp, cx, z);
      for (const [inset, top, color] of [[0, 0.09, '#bcad96'], [0.065, 0.102, '#816449']] as const) {
        const slab = new THREE.BoxGeometry(width - inset * 2, top + 0.03, depth - inset * 2);
        slab.rotateY(fp.yaw);
        slab.translate(x, (top - 0.03) / 2, bedZ);
        tintGeometry(slab, color, '#796951', -0.03, top);
        beds.push(slab);
      }
      for (let i = 0; i < count; i++) {
        const offset = width * ((i + 0.5) / count - 0.5);
        const [hx, hz] = frontPoint(fp, cx + offset, z);
        hedgeSpots.push({ x: hx, z: hz, yaw: fp.yaw, s: 0.39 * (1 - (i % 2) * 0.1) });
      }
    }
  }
  const planters = new THREE.Mesh(mergeColoredGeometries(beds),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  planters.name = 'college-entrance-beds';
  planters.receiveShadow = true;
  group.add(planters);

  // Patchy young shrubs flanking the boys hostel forecourts & approaches (per boys-hostel1.png / boys-hostel2.png).
  const boysShrubPatches: readonly [PlacedFootprint, readonly (readonly [number, number, number])[]][] = [
    [
      boys1,
      [
        [-3.55, 8.65, 0.56],
        [-2.55, 8.85, 0.44],
        [-6.45, 9.75, 0.36],
        [2.95, 8.65, 0.54],
        [5.45, 10.65, 0.38],
        [-2.45, 11.15, 0.34],
      ],
    ],
    [
      boys2,
      [
        [-6.25, 9.35, 0.42],
        [-3.35, 8.75, 0.50],
        [-2.45, 11.45, 0.38],
        [2.55, 11.15, 0.44],
        [4.85, 8.85, 0.36],
        [6.65, 10.25, 0.34],
      ],
    ],
  ];
  for (const [fp, spots] of boysShrubPatches) {
    for (const [lx, lz, s] of spots) {
      const [sx, sz] = frontPoint(fp, lx, lz);
      if (!pointInPoly(sx, sz, PERIMETER_WALL)) continue;
      if (minRoadDist(sx, sz, true) < 0.48) continue;
      hedgeSpots.push({ x: sx, z: sz, yaw: fp.yaw + (rng() - 0.5) * 0.9, s });
    }
  }

  const hedgeRuns: [readonly [number, number], readonly [number, number], number][] = [
    [[-34.5, 25.0], [-21.5, 21.8], 1.15],
    [[-16.5, 16.0], [-8.5, 15.6], 1.0],
    [[8.8, 12.2], [24.2, 7.6], 1.05],
    [[11.8, 3.8], [24.5, 3.8], 1.0],
    [[-39.0, 19.0], [-42.2, 13.8], 1.0],
  ];
  for (let r = 0; r < hedgeRuns.length; r++) {
    const [a, b, scale] = hedgeRuns[r]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz) + Math.PI * 0.5;
    const count = Math.max(2, Math.floor(len / 2.2));
    for (let k = 0; k <= count; k++) {
      const t = k / count;
      tryAddHedge(lerp(a[0], b[0], t), lerp(a[1], b[1], t), yaw, scale * (0.85 + rng() * 0.25));
    }
  }
  for (let i = 0; i < 34; i++) {
    const t = treeSpots[i];
    if (!t || !pointInPoly(t.x, t.z, PERIMETER_WALL)) continue;
    const ang = rng() * Math.PI * 2;
    tryAddHedge(t.x + Math.cos(ang) * 1.9, t.z + Math.sin(ang) * 1.9, ang, 0.78 + rng() * 0.35);
  }

  if (hedgeSpots.length > 0) {
    const hedges = new THREE.InstancedMesh(
      makeHedgeClusterGeo(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
      hedgeSpots.length,
    );
    hedges.name = 'college-walkway-hedges';
    hedges.castShadow = true;
    hedges.receiveShadow = true;
    for (let i = 0; i < hedgeSpots.length; i++) {
      const h = hedgeSpots[i]!;
      dummy.position.set(h.x, -0.02, h.z);
      dummy.rotation.set(0, h.yaw, 0);
      dummy.scale.set(h.s, h.s * 0.9, h.s);
      dummy.updateMatrix();
      hedges.setMatrixAt(i, dummy.matrix);
    }
    hedges.instanceMatrix.needsUpdate = true;
    group.add(hedges);

    // Subtle tight ground-seat contact AO under low walkway hedges
    const hedgeAoGeo = new THREE.PlaneGeometry(1, 1);
    hedgeAoGeo.rotateX(-Math.PI / 2);
    const hedgeAo = new THREE.InstancedMesh(
      hedgeAoGeo,
      new THREE.MeshBasicMaterial({
        map: hedgeAoTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      hedgeSpots.length,
    );
    hedgeAo.name = 'college-hedge-contact-ao';
    for (let i = 0; i < hedgeSpots.length; i++) {
      const h = hedgeSpots[i]!;
      dummy.position.set(h.x, 0.009, h.z);
      dummy.rotation.set(0, h.yaw, 0);
      dummy.scale.set(h.s * 2.5, 1, h.s * 1.55);
      dummy.updateMatrix();
      hedgeAo.setMatrixAt(i, dummy.matrix);
    }
    hedgeAo.instanceMatrix.needsUpdate = true;
    group.add(hedgeAo);
  }

  return group;
}

// ---------------------------------------------------------------------------
// 7. Warm Architectural Campus Lamp Posts along avenues (zero obstruction)
// ---------------------------------------------------------------------------
function buildWarmCampusLamps(lampAoTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  group.name = 'college-warm-lamps';

  const rawLampSpots: [number, number][] = [
    [-60.5, 16.2],
    [-63.5, 9.2],
    [-51.0, 2.2],
    [-46.2, 13.5],
    [-39.2, 24.0],
    [-25.8, 22.8],
    [-12.8, 20.6],
    [1.8, 17.6],
    [14.2, 14.5],
    [25.6, 11.4],
    [4.4, 3.6],
    [3.8, -8.5],
    [16.5, 3.6],
    [29.4, -1.5],
    [29.4, -15.5],
    [14.8, -38.6],
    [-2.5, -38.2],
    [-19.5, -34.2],
    [34.2, 22.5],
  ];

  const lampSpots = rawLampSpots.filter(
    ([x, z]) =>
      pointInPoly(x, z, PERIMETER_WALL) &&
      minFootprintDist(x, z) > 0.65 &&
      minRoadDist(x, z, false) > -0.2,
  );

  if (lampSpots.length === 0) return group;

  const poleGeo = mergeColoredGeometries([
    (() => {
      const base = new THREE.CylinderGeometry(0.11, 0.16, 0.28, 7);
      base.translate(0, 0.14, 0);
      tintGeometry(base, '#4a4e52', '#2f3236', 0, 0.28);
      return base;
    })(),
    (() => {
      const shaft = new THREE.CylinderGeometry(0.055, 0.08, 2.35, 7);
      shaft.translate(0, 1.44, 0);
      tintGeometry(shaft, '#3d4145', '#2c2f33', 0.28, 2.62);
      return shaft;
    })(),
    (() => {
      const cap = new THREE.ConeGeometry(0.24, 0.16, 8);
      cap.translate(0, 2.94, 0);
      tintGeometry(cap, '#464a4f', '#2e3135', 2.86, 3.02);
      return cap;
    })(),
  ]);

  const globeGeo = new THREE.SphereGeometry(0.16, 8, 6);
  globeGeo.scale(1, 1.15, 1);
  globeGeo.translate(0, 2.74, 0);

  const poles = new THREE.InstancedMesh(
    poleGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.48 }),
    lampSpots.length,
  );
  const globes = new THREE.InstancedMesh(
    globeGeo,
    new THREE.MeshStandardMaterial({
      color: '#ffe6b0',
      emissive: new THREE.Color('#ffb954'),
      emissiveIntensity: 1.08,
      roughness: 0.28,
      metalness: 0.0,
    }),
    lampSpots.length,
  );
  poles.castShadow = true;
  poles.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < lampSpots.length; i++) {
    const [x, z] = lampSpots[i]!;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    globes.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  globes.instanceMatrix.needsUpdate = true;
  group.add(poles, globes);

  // Subtle soft contact AO discs grounding each lamp post base
  const lampAoGeo = new THREE.PlaneGeometry(0.88, 0.88);
  lampAoGeo.rotateX(-Math.PI / 2);
  const lampAo = new THREE.InstancedMesh(
    lampAoGeo,
    new THREE.MeshBasicMaterial({
      map: lampAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    lampSpots.length,
  );
  lampAo.name = 'college-lamp-contact-ao';
  for (let i = 0; i < lampSpots.length; i++) {
    const [x, z] = lampSpots[i]!;
    dummy.position.set(x, 0.017, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampAo.setMatrixAt(i, dummy.matrix);
  }
  lampAo.instanceMatrix.needsUpdate = true;
  group.add(lampAo);

  return group;
}

// ---------------------------------------------------------------------------
// Tall palmyra / toddy palm clusters (east of main gate per shkDrone15.png & distant fields)
// ---------------------------------------------------------------------------
function makePalmTrunkGeo(height: number, bend: number): THREE.BufferGeometry {
  const segs = 6;
  const parts: THREE.BufferGeometry[] = [];
  let cx = 0;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const h = height / segs + 0.06;
    const rBot = lerp(0.24, 0.10, t0);
    const rTop = lerp(0.24, 0.10, t1);
    const dx = bend * (t1 * t1 - t0 * t0);
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 7);
    g.rotateZ(-Math.atan2(dx, height / segs));
    g.translate(cx + dx * 0.5, (t0 + t1) * 0.5 * height, 0);
    tintGeometry(g, i % 2 === 0 ? '#918470' : '#7c705e', '#5d5345', t0 * height, t1 * height);
    parts.push(g);
    cx += dx;
  }
  return mergeColoredGeometries(parts);
}

function makePalmCrownGeo(height: number, bend: number): THREE.BufferGeometry {
  const topX = bend;
  const topY = height;
  const fronds: THREE.BufferGeometry[] = [];
  const count = 13;
  for (let i = 0; i < count; i++) {
    const az = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
    const baseTilt = i % 3 === 0 ? 0.42 : i % 3 === 1 ? 0.10 : -0.26;
    const frondLen = i % 2 === 0 ? 2.15 : 1.88;
    const segs = 4;
    let rx = 0;
    let ry = 0;

    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const tm = (t0 + t1) * 0.5;
      const segLen = frondLen / segs;
      // Gentle parabolic droop along rachis
      const angle = baseTilt - tm * 0.88;
      const nx = rx + Math.cos(angle) * segLen;
      const ny = ry + Math.sin(angle) * segLen;
      const mx = (rx + nx) * 0.5;
      const my = (ry + ny) * 0.5;

      // Slim central rachis stem
      const stem = new THREE.BoxGeometry(segLen * 1.06, lerp(0.055, 0.022, tm), lerp(0.05, 0.02, tm));
      stem.rotateZ(angle);
      stem.translate(mx, my, 0);
      stem.rotateY(az);
      stem.translate(topX, topY - 0.08, 0);
      tintGeometry(stem, '#6d8a4b', '#4d6535', topY - 1.2, topY + 0.9);
      fronds.push(stem);

      // Pair of slender segmented leaflets flaring out from each rachis node
      const leafLen = lerp(0.42, 0.92, Math.sin(tm * Math.PI * 0.92)) * (s === segs - 1 ? 0.72 : 1.0);
      const leafW = lerp(0.095, 0.048, tm);
      for (const side of [-1, 1]) {
        const blade = new THREE.BoxGeometry(leafW, 0.018, leafLen);
        blade.translate(0, 0, side * leafLen * 0.48);
        blade.rotateX(side * 0.34); // gentle V-droop
        blade.rotateY(side * -0.46); // sweep forward along frond
        blade.rotateZ(angle - 0.14);
        blade.translate(mx, my, 0);
        blade.rotateY(az);
        blade.translate(topX, topY - 0.08, 0);
        tintGeometry(
          blade,
          (i + s) % 2 === 0 ? '#628443' : '#739550',
          '#415e2f',
          topY - 1.2,
          topY + 0.9,
        );
        fronds.push(blade);
      }

      rx = nx;
      ry = ny;
    }
  }
  const heart = new THREE.IcosahedronGeometry(0.32, 0);
  heart.scale(1.0, 0.85, 1.0);
  heart.translate(topX, topY - 0.05, 0);
  tintGeometry(heart, '#527337', '#385126', topY - 0.4, topY + 0.35);
  fronds.push(heart);
  return mergeColoredGeometries(fronds);
}

function buildPalmyraPalmClusters(rootAoTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  group.name = 'college-palmyra-palms';

  // Iconic tight cluster shifted south-east outside the main gate corner so it stays
  // completely clear of the default admin camera & parking (per adminBuddha.png / shkDrone15.png),
  // plus subtle distant field-edge palm clusters echoing shkDrone9.5.png / shkDrone13.5.png.
  const palmSpots: readonly [number, number, number, number, number][] = [
    // [x, z, scale, yaw, bend]
    [-48.2, 24.8, 1.04, 0.4, 0.42],
    [-46.6, 25.8, 0.94, 2.1, 0.36],
    [-46.0, 27.6, 1.12, 4.2, 0.48],
    [-46.2, 29.2, 0.88, 1.2, 0.32],
    [-44.8, 30.6, 1.02, 3.4, 0.40],
    [-48.8, 26.6, 0.96, 5.1, 0.38],
    [-47.4, 28.4, 1.08, 2.7, 0.45],
    // Subtle outer-field clusters (well clear of all cameras, roads, and shops)
    [66.5, -24.5, 1.12, 1.4, 0.42],
    [69.8, -22.2, 1.02, 3.8, 0.36],
    [68.2, -19.8, 0.94, 0.9, 0.30],
    [-31.5, -62.0, 1.16, 2.4, 0.46],
    [-27.8, -64.2, 1.04, 5.0, 0.38],
    [-35.2, -64.8, 0.96, 1.1, 0.34],
  ];

  const baseHeight = 6.9;
  const baseBend = 0.42;
  const trunks = new THREE.InstancedMesh(
    makePalmTrunkGeo(baseHeight, baseBend),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }),
    palmSpots.length,
  );
  const crowns = new THREE.InstancedMesh(
    makePalmCrownGeo(baseHeight, baseBend),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 }),
    palmSpots.length,
  );
  trunks.name = 'college-palm-trunks';
  crowns.name = 'college-palm-crowns';
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < palmSpots.length; i++) {
    const [x, z, s, yaw] = palmSpots[i]!;
    dummy.position.set(x, -0.04, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(0.95 + (i % 3) * 0.06, s, 0.95 + (i % 3) * 0.06);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);

  const aoGeo = new THREE.PlaneGeometry(1, 1);
  aoGeo.rotateX(-Math.PI / 2);
  const ao = new THREE.InstancedMesh(
    aoGeo,
    new THREE.MeshBasicMaterial({
      map: rootAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    palmSpots.length,
  );
  ao.name = 'college-palm-root-ao';
  for (let i = 0; i < palmSpots.length; i++) {
    const [x, z, s] = palmSpots[i]!;
    const inside = pointInPoly(x, z, PERIMETER_WALL);
    dummy.position.set(x, inside ? 0.009 : -0.015, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s * 2.1, 1, s * 2.1);
    dummy.updateMatrix();
    ao.setMatrixAt(i, dummy.matrix);
  }
  ao.instanceMatrix.needsUpdate = true;
  group.add(ao);

  return group;
}

// ---------------------------------------------------------------------------
// Feathered organic packed-earth & gravel apron seating the attached roadside
// shops flush beside the approach road (soft turf blend, zero sharp edge).
// ---------------------------------------------------------------------------
function buildConnectedShopsApron(
  tapriShoulderMaps: SurfaceMaps,
  a: PlacedFootprint,
  b: PlacedFootprint,
): THREE.Mesh {
  const mx = (a.x + b.x) * 0.5;
  const mz = (a.z + b.z) * 0.5;
  const span = Math.hypot(b.x - a.x, b.z - a.z);
  const shoulderW = span + 10.6;
  const shoulderBack = -3.85;
  const shoulderFront = 5.05; // reaches cleanly underneath the approach road ribbon (y = 0.014)
  const shoulderD = shoulderFront - shoulderBack;
  const offsetZ = (shoulderFront + shoulderBack) * 0.5;

  const geo = new THREE.PlaneGeometry(shoulderW, shoulderD, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.006, offsetZ); // above outer paddy (-0.024), below shop AO (0.010) & road (0.014)
  geo.rotateY(a.yaw);
  geo.translate(mx, 0, mz);

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: tapriShoulderMaps.map,
      roughnessMap: tapriShoulderMaps.roughnessMap,
      bumpMap: tapriShoulderMaps.bumpMap ?? null,
      bumpScale: 0.025,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.name = 'college-shops-apron';
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Entry Point
// ---------------------------------------------------------------------------
export function buildCollegeGround(parent: THREE.Group): void {
  const root = new THREE.Group();
  root.name = 'college-ground-site';

  const paddyMaps = makePaddySurfaceMaps();
  const trackMaps = makeAlluvialTrackMaps();
  const roadMaps = makeConcreteRoadMaps(false);
  const walkwayMaps = makeConcreteRoadMaps(true);
  const forecourtMaps = makeForecourtConcreteMaps();
  const shoulderMaps = makeRoadShoulderMaps();
  const tapriShoulderMaps = makeTapriShoulderMaps();
  const aoRampTex = makeSoftAoRampTexture();
  const rootAoTex = makeRootAoDiscTexture(0.42);
  const hedgeAoTex = makeRootAoDiscTexture(0.24);
  const lampAoTex = makeRootAoDiscTexture(0.28);

  root.add(buildOuterHorizonPlane(paddyMaps));
  const { group: farmlandGroup, bundTreeSpots } = buildContiguousFarmland(paddyMaps.map);
  root.add(farmlandGroup);

  root.add(buildCampusInteriorGround());

  // Subtle dusty dirt village tracks radiating across outer paddy fields
  root.add(buildRibbonMesh(OUTER_FARM_PATHS, '#c9bea0', '#aba082', -0.012, trackMaps, 'college-outer-tracks'));

  // Soft feathered grass/gravel road shoulders tucked strictly below concrete slabs
  root.add(buildRoadShoulders(shoulderMaps));

  // Connected dusty packed-earth roadside apron seating tapri & sikandar flush beside the approach road
  root.add(buildConnectedShopsApron(tapriShoulderMaps, COLLEGE_PLACEMENTS.tapri, COLLEGE_PLACEMENTS.sikandar));

  // Crisp non-overlapping concrete roads with restrained irregular expansion joints
  const mainRoads = ROAD_NETWORK.filter((r) => !r.isPath);
  const walkways = ROAD_NETWORK.filter((r) => r.isPath);
  root.add(buildForecourtPlaza(forecourtMaps));
  root.add(buildConcreteRoadMesh(mainRoads, '#d7cfc0', '#bfb5a2', 0.014, roadMaps, 17.6, 'college-pale-roads'));
  root.add(buildConcreteRoadMesh(walkways, '#cec4b0', '#b5aa95', 0.02, walkwayMaps, 9.2, 'college-walkways'));

  // Baked soft graduated contact AO at building edges, gate, and perimeter compound wall
  root.add(buildBuildingContactAO(aoRampTex));
  root.add(buildPerimeterWallContactAO(aoRampTex));
  root.add(buildGateContactAO(aoRampTex));

  root.add(buildPerimeterWall());
  root.add(buildCampusTreesAndHedges(bundTreeSpots, rootAoTex, hedgeAoTex));
  root.add(buildPalmyraPalmClusters(rootAoTex));
  root.add(buildWarmCampusLamps(lampAoTex));

  parent.add(root);
}
