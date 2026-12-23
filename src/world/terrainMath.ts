// Deterministic spatial layout, SDF, heightfield, and clearance helpers
// for the handcrafted miniature Bihar island landscape.

export interface FootprintRect {
  readonly id: 'campus' | 'workshop' | 'station' | 'ghat';
  readonly cx: number;
  readonly cz: number;
  readonly hx: number;
  readonly hz: number;
}

export const WORLD_BOUNDS = {
  minX: -43,
  maxX: 43,
  minZ: -32,
  maxZ: 24,
  waterY: -0.55,
  mainRoadZ: 1.0,
  mainRoadHalfW: 2.1,
  mainRoadMinX: -35.5,
  mainRoadMaxX: 33.5,
  railZ: 22.0,
  railHalfW: 1.7,
} as const;

export const LANDMARK_FOOTPRINTS: readonly FootprintRect[] = [
  { id: 'campus', cx: -23, cz: -14, hx: 13, hz: 10 },   // x: -36..-10, z: -24..-4
  { id: 'workshop', cx: 19, cz: -14, hx: 13, hz: 10 },  // x: 6..32,    z: -24..-4
  { id: 'station', cx: -23, cz: 16, hx: 13, hz: 10 },   // x: -36..-10, z: 6..26
  { id: 'ghat', cx: 19, cz: 16, hx: 13, hz: 10 },       // x: 6..32,    z: 6..26
] as const;

// Central octagonal chowk/tree shrine tucked inside the x:-10..6 corridor
// just north of the straight z=1 vehicle road (leaving full clearance for traffic).
export const CHOWK_SHRINE = {
  cx: -2.0,
  cz: -6.1,
  plinthRadius: 2.25,
  clearRadius: 3.1,
} as const;

// North irrigation / lotus pond nestled in the north central corridor.
export const NORTH_POND = {
  cx: -2.0,
  cz: -25.4,
  rx: 5.4,
  rz: 3.1,
  waterY: -0.14,
} as const;

// Mulberry32 deterministic PRNG so layout is crisp and reproducible every load.
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Fast smooth 2D hash value noise for organic contours and subtle terrain variation.
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

export function fbm2D(x: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += noise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}

export function signedBoxDist(
  x: number,
  z: number,
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  cornerRadius = 0,
): number {
  const dx = Math.abs(x - cx) - (hx - cornerRadius);
  const dz = Math.abs(z - cz) - (hz - cornerRadius);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
  const inside = Math.min(Math.max(dx, dz), 0);
  return outside + inside - cornerRadius;
}

export function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return Math.hypot(px - ax, pz - az);
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return Math.hypot(px - bx, pz - bz);
  const t = c1 / c2;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

// Smooth gentle winding centerlines for the north and south village lanes.
export function northLaneCenterX(z: number): number {
  // Runs from z = -22 down to chowk at z = -6.1 around x = -2.0.
  return -2.0 + Math.sin((z + 6.1) * 0.21) * 2.15;
}

export function southLaneCenterX(z: number): number {
  // Runs from straight road z = 3.1 down toward the river overlook at z = 22.8.
  return -2.0 + Math.sin((z - 3.1) * 0.19) * 1.9;
}

export function isInsideLandmark(x: number, z: number, pad = 0): boolean {
  for (let i = 0; i < LANDMARK_FOOTPRINTS.length; i++) {
    const r = LANDMARK_FOOTPRINTS[i]!;
    if (
      Math.abs(x - r.cx) <= r.hx + pad &&
      Math.abs(z - r.cz) <= r.hz + pad
    ) {
      return true;
    }
  }
  return false;
}

export function landmarkSignedDist(x: number, z: number): number {
  let minD = Infinity;
  for (let i = 0; i < LANDMARK_FOOTPRINTS.length; i++) {
    const r = LANDMARK_FOOTPRINTS[i]!;
    const d = signedBoxDist(x, z, r.cx, r.cz, r.hx, r.hz, 0);
    if (d < minD) minD = d;
  }
  return minD;
}

// Exact distance to any lane/road surface in the village network.
export function roadNetworkSignedDist(x: number, z: number): number {
  // 1. Straight east-west main vehicle road at z = 1 (x = -35.5 .. 33.5)
  let d = signedBoxDist(
    x,
    z,
    (WORLD_BOUNDS.mainRoadMinX + WORLD_BOUNDS.mainRoadMaxX) * 0.5,
    WORLD_BOUNDS.mainRoadZ,
    (WORLD_BOUNDS.mainRoadMaxX - WORLD_BOUNDS.mainRoadMinX) * 0.5,
    WORLD_BOUNDS.mainRoadHalfW,
    0.45,
  );

  // 2. Chowk plaza ring surrounding the shrine at (-2, -6.1)
  const chowkDist = Math.hypot(x - CHOWK_SHRINE.cx, z - CHOWK_SHRINE.cz);
  const plazaD = chowkDist - 4.75;
  d = Math.min(d, plazaD);

  // 3. Smooth vertical link from chowk plaza down to main road z=1
  const neckD = distToSegment(x, z, -2.0, -3.2, -2.0, 1.0) - 2.35;
  d = Math.min(d, neckD);

  // 4. Winding north lane toward the lotus pond & upper paddy terrace
  if (z >= -23.5 && z <= -7.2) {
    const laneD = Math.abs(x - northLaneCenterX(z)) - 1.55;
    d = Math.min(d, laneD);
  }
  // Cap north lane end nicely near pond
  d = Math.min(d, Math.hypot(x - northLaneCenterX(-21.2), z + 21.2) - 1.65);

  // 5. Winding south lane through x:-10..6 to river edge overlook
  if (z >= 1.5 && z <= 22.8) {
    const laneD = Math.abs(x - southLaneCenterX(z)) - 1.55;
    d = Math.min(d, laneD);
  }

  // 6. Spurs connecting straight to all 4 landmark entrances (stopping at footprint borders)
  // Campus south entrance (-23, -4) and east entrance (-10, -14)
  d = Math.min(d, distToSegment(x, z, -23, -4.0, -23, 1.0) - 1.65);
  d = Math.min(d, distToSegment(x, z, -10.0, -14, northLaneCenterX(-14), -14) - 1.45);
  // Workshop south entrance (19, -4) and west entrance (6, -14)
  d = Math.min(d, distToSegment(x, z, 19, -4.0, 19, 1.0) - 1.65);
  d = Math.min(d, distToSegment(x, z, 6.0, -14, northLaneCenterX(-14), -14) - 1.45);
  // Station north entrance (-23, 6) and east entrance (-10, 16)
  d = Math.min(d, distToSegment(x, z, -23, 1.0, -23, 6.0) - 1.65);
  d = Math.min(d, distToSegment(x, z, -10.0, 16, southLaneCenterX(16), 16) - 1.45);
  // Ghat north entrance (19, 6) and west entrance (6, 16)
  d = Math.min(d, distToSegment(x, z, 19, 1.0, 19, 6.0) - 1.65);
  d = Math.min(d, distToSegment(x, z, 6.0, 16, southLaneCenterX(16), 16) - 1.45);

  return d;
}

export function isOnRailCorridor(x: number, z: number, pad = 0): boolean {
  return (
    x >= -44.5 - pad &&
    x <= 5.5 + pad &&
    Math.abs(z - WORLD_BOUNDS.railZ) <= WORLD_BOUNDS.railHalfW + pad
  );
}

export function pondSignedDist(x: number, z: number): number {
  const dx = (x - NORTH_POND.cx) / NORTH_POND.rx;
  const dz = (z - NORTH_POND.cz) / NORTH_POND.rz;
  // Slightly organic edge wobble
  const angle = Math.atan2(dz, dx);
  const wobble = 1.0 + 0.06 * Math.sin(angle * 3.0 + 0.7) + 0.04 * Math.cos(angle * 5.0 - 0.3);
  return (Math.hypot(dx, dz) - wobble) * Math.min(NORTH_POND.rx, NORTH_POND.rz);
}

// Signed distance to island shoreline: < 0 inside land, 0 at water edge, > 0 in river.
export function islandSignedDistance(x: number, z: number): number {
  // Base organic island envelope covering roughly x: -43..43, z: -32..24
  let d = signedBoxDist(x, z, 0, -4.0, 42.2, 27.6, 8.2);

  // Subtle organic coastline bays & headlands using low-frequency smooth waves + noise
  const wave =
    Math.sin(x * 0.095 + 0.4) * 1.15 +
    Math.cos(z * 0.12 - 0.6) * 1.1 +
    (fbm2D(x * 0.06 + 11.3, z * 0.06 - 7.1, 2) - 0.5) * 3.2;

  // Damp coastline wobble near the Ghat edge (x 5..33, z > 18) and Station track edge (x < -10, z > 18)
  const ghatKeep =
    smoothstep(3.0, 6.2, x) *
    (1 - smoothstep(31.8, 35.2, x)) *
    smoothstep(16.0, 21.5, z);
  const stationKeep =
    smoothstep(-44.0, -39.0, x) *
    (1 - smoothstep(-10.0, -6.5, x)) *
    smoothstep(17.0, 21.5, z);

  const wobbleMask = 1 - clamp(ghatKeep + stationKeep, 0, 1);
  d += wave * wobbleMask;

  // Smooth straight southern rail/station shelf so station track at z=22 stays cleanly flat at y=0
  const southRailShelf = signedBoxDist(x, z, -18.5, 21.8, 25.2, 3.0, 1.4);
  d = Math.min(d, southRailShelf);

  // Smooth flat western extension right along z=22 for the track entering from west
  const westRailNeck = signedBoxDist(x, z, -41.5, 22.0, 3.4, 2.5, 0.8);
  d = Math.min(d, westRailNeck);

  // Hard straight south shore strictly at z = 24.0 along the Ghat footprint x = 6..32
  // so Ghat steps descending from z = 24 to z = 26 drop cleanly into open water.
  if (x >= 5.2 && x <= 32.8 && z >= 18.0) {
    const t = smoothstep(5.2, 6.1, x) * (1 - smoothstep(31.9, 32.8, x));
    const straightEdge = z - 24.0;
    const blended = lerp(d, straightEdge, t);
    d = z > 24.0 ? Math.max(d, straightEdge) * t + d * (1 - t) : Math.min(d, blended);
    // Guarantee clean straight cut right at z = 24 across x = 6..32
    if (x >= 6.0 && x <= 32.0) {
      d = z - 24.0;
    }
  }

  return d;
}

// Low stepped terrace height outside landmark footprints (north, west, east edges).
export function rawMeadowRelief(x: number, z: number): number {
  let h = 0;

  // North paddy terrace rises softly behind Campus, Pond & Workshop
  if (z < -23.5) {
    const n = smoothstep(-24.2, -29.8, z);
    const terrace1 = smoothstep(-24.6, -25.4, z) * 0.28;
    const terrace2 = smoothstep(-27.2, -28.0, z) * 0.34;
    h = Math.max(h, terrace1 + terrace2 + (fbm2D(x * 0.08, z * 0.08, 2) - 0.5) * 0.08 * n);
  }

  // Subtle west orchard bank rise
  if (x < -36.0) {
    const w = smoothstep(-36.4, -40.5, x);
    h = Math.max(h, w * 0.32 + (fbm2D(x * 0.1 + 5, z * 0.1, 2) - 0.5) * 0.08 * w);
  }

  // Subtle east paddy/meadow rise
  if (x > 32.0) {
    const e = smoothstep(32.5, 37.5, x);
    h = Math.max(h, e * 0.26 + (fbm2D(x * 0.1 - 4, z * 0.1 + 2, 2) - 0.5) * 0.07 * e);
  }

  // Very gentle micro undulation in open corridor margins
  h += (fbm2D(x * 0.09 + 20, z * 0.09 - 14, 2) - 0.5) * 0.06;

  return Math.max(0, h);
}

// Master terrain heightfield used by the ground mesh, foliage placement, and rock grounding.
export function terrainHeight(x: number, z: number): number {
  const sDist = islandSignedDistance(x, z);

  // Ghat straight edge masonry drop (x = 6..32, z > 24.0)
  if (x >= 5.7 && x <= 32.3 && z >= 23.95) {
    const drop = smoothstep(24.0, 24.85, z);
    return lerp(0.0, -2.05, drop);
  }

  // Smooth river bed outside shoreline
  if (sDist > 2.4) {
    return -2.25;
  }

  // Compute flat mask where ground MUST sit cleanly at y = 0.0
  const lmDist = landmarkSignedDist(x, z);
  const lmFlat = 1 - smoothstep(-0.2, 1.8, lmDist);

  const rdDist = roadNetworkSignedDist(x, z);
  const rdFlat = 1 - smoothstep(0.0, 2.1, rdDist);

  const railFlat =
    x >= -44.5 && x <= 6.2
      ? 1 - smoothstep(WORLD_BOUNDS.railHalfW, WORLD_BOUNDS.railHalfW + 2.2, Math.abs(z - WORLD_BOUNDS.railZ))
      : 0;

  const flatMask = clamp(Math.max(lmFlat, rdFlat, railFlat), 0, 1);

  let h = rawMeadowRelief(x, z) * (1 - flatMask);

  // Carve north lotus pond smoothly (never inside landmarks or roads)
  const pd = pondSignedDist(x, z);
  if (pd < 1.8 && lmFlat < 0.05) {
    const rim = (1 - smoothstep(0.0, 1.4, Math.abs(pd - 0.45))) * 0.16;
    const basin = smoothstep(0.15, -1.6, pd) * -0.82;
    h = lerp(h + rim, basin, smoothstep(0.25, -0.35, pd));
  }

  // Shoreline embankment descent into the teal river
  // Inside sDist < -2.3 -> stays full height; sDist 0 -> roughly waterY (-0.55)
  if (sDist > -2.6) {
    const shoreT = smoothstep(-2.6, 2.35, sDist);
    // Keep embankment shelf flat up closer to shore before dipping cleanly
    const bankCurve = Math.pow(shoreT, 1.35);
    const edgeDrop = lerp(h, -2.15, bankCurve);
    // Ensure landmarks stay exactly y=0 right up to their edge
    h = lerp(edgeDrop, h, lmFlat * (1 - smoothstep(-0.1, 0.8, sDist)));
  }

  // Guarantee exact zero along the station rail corridor z=22 (x = -43..5.6)
  if (x >= -43.0 && x <= 5.6 && z >= 20.4 && z <= 23.6) {
    return 0.0;
  }

  // Guarantee exact zero inside all four landmark footprints (except underwater part of Ghat z > 24)
  if (lmDist <= 0.05 && !(x >= 6 && x <= 32 && z > 24)) {
    return 0.0;
  }

  return h;
}

// Single source of truth for whether a prop (tree, palm, boulder, bush, grass) may sit at (x, z).
export function isClearForProp(
  x: number,
  z: number,
  radius: number,
  options?: { allowShore?: boolean; allowPondEdge?: boolean },
): boolean {
  // Never inside any landmark footprint (with small visual buffer)
  if (isInsideLandmark(x, z, radius + 0.55)) return false;

  // Never block straight vehicle road or winding lanes or chowk shrine
  if (roadNetworkSignedDist(x, z) < radius + 0.85) return false;
  if (Math.hypot(x - CHOWK_SHRINE.cx, z - CHOWK_SHRINE.cz) < CHOWK_SHRINE.clearRadius + radius) {
    return false;
  }

  // Never block Station rail corridor z=22
  if (isOnRailCorridor(x, z, radius + 0.65)) return false;

  // Never place props in front of or directly beside the Ghat steps (x 5..33, z 21..28)
  if (x >= 5.0 - radius && x <= 33.0 + radius && z >= 21.0 - radius && z <= 28.5 + radius) {
    return false;
  }

  // Keep north lotus pond open water clear
  const pd = pondSignedDist(x, z);
  const minPd = options?.allowPondEdge ? -0.15 : 0.75 + radius;
  if (pd < minPd) return false;

  // Stay on island unless shore rocks/reeds explicitly allow water edge
  const sd = islandSignedDistance(x, z);
  if (!options?.allowShore && sd > -1.3 - radius) return false;

  return true;
}

// Camera-aware tall tree clearance: keep the foreground sightline (+X, +Z) clean
// so all four landmarks stay unmistakably legible from the 3/4 overhead view.
export function isGoodTallTreeSpot(x: number, z: number, radius: number): boolean {
  if (!isClearForProp(x, z, radius)) return false;

  // Avoid blocking front of Station or front of Ghat toward the (+X,+Z) camera
  if (z > 14 && x > -38 && x < 38) return false;
  // Avoid blocking sightline across the narrow central E-W gap directly in front of Campus/Workshop
  if (z > -4.8 && z < 7.2 && Math.abs(x) < 35) return false;

  return true;
}
