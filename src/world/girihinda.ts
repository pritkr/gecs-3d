import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WATER_Y = -0.55;
const FORECOURT_Y = 8.85;
const TEMPLE_DECK_Y = 9.65;
const TEMPLE_CX = 0.0;
const TEMPLE_CZ = -1.75;

// Broad central red staircase metrics (+Z front face, straight up axis x = 0).
const STAIR_HALF_W = 1.38; // Total red tread width: 2.76
const STAIR_TOP_Z = 1.55;
const STAIR_MID_Z0 = 4.05;
const STAIR_MID_Z1 = 4.85;
const STAIR_MID_Y = 4.35;
const STAIR_BOT_Z = 7.55;
const STAIR_BOT_Y = 0.25;

interface FlagSpec {
  x: number;
  y: number;
  z: number;
  length: number;
  height: number;
  yaw: number;
  phase: number;
  doubleNotch: boolean;
  colorHex: number;
}

// Deterministic mulberry32 PRNG so the miniature mountain stays crisp & reproducible.
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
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

function fbm2D(x: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    value += noise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

function ridgeNoise(x: number, z: number): number {
  const n = fbm2D(x, z, 3);
  return 1 - Math.abs(n * 2 - 1);
}

// Target elevation of the broad central staircase & landing profile at a given z.
function stairProfileY(z: number): number {
  if (z >= STAIR_BOT_Z) {
    const f = clamp((z - STAIR_BOT_Z) / 0.85, 0, 1);
    return lerp(STAIR_BOT_Y, WATER_Y - 0.12, f);
  }
  if (z >= STAIR_MID_Z1) {
    const f = (STAIR_BOT_Z - z) / (STAIR_BOT_Z - STAIR_MID_Z1);
    return lerp(STAIR_BOT_Y, STAIR_MID_Y, f);
  }
  if (z >= STAIR_MID_Z0) {
    return STAIR_MID_Y;
  }
  if (z >= STAIR_TOP_Z) {
    const f = (STAIR_MID_Z0 - z) / (STAIR_MID_Z0 - STAIR_TOP_Z);
    return lerp(STAIR_MID_Y, FORECOURT_Y, f);
  }
  return FORECOURT_Y;
}

function cragBump(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  height: number,
  sharpness = 1.4,
): number {
  const dx = (x - cx) / rx;
  const dz = (z - cz) / rz;
  const r2 = dx * dx + dz * dz;
  if (r2 >= 1) return 0;
  return height * Math.pow(1 - r2, sharpness);
}

// Island footprint stays tightly inside radius 11 (X) x 9 (Z), dipping below water at y=-0.55.
function islandNormDist(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const wobble =
    0.052 * Math.sin(ang * 3 + 0.3) +
    0.038 * Math.cos(ang * 5 - 0.8) +
    0.024 * Math.sin(ang * 7 + 1.2) +
    (fbm2D(x * 0.28 + 3.1, z * 0.28 - 1.7, 2) - 0.5) * 0.08;
  const r = Math.hypot(x / 10.55, z / 8.55);
  return r + wobble * smoothstep(0.15, 0.85, r);
}

// Mesa-like rugged russet Girihinda hill sculpted to cradle the broad +Z center stairs
// and the elevated summit temple forecourt without clipping.
function hillHeight(x: number, z: number): number {
  const en = islandNormDist(x, z);
  const coastFade = 1 - smoothstep(0.76, 1.04, en);

  // Broad flat-topped Bihar mountain mesa (Bihar Tourism Girihinda silhouette).
  const centralMesa = cragBump(x, z, 0.0, -1.35, 9.2, 7.2, 10.65, 1.08);
  const westShoulder = cragBump(x, z, -5.6, -0.6, 4.9, 4.6, 8.85, 1.28);
  const eastShoulder = cragBump(x, z, 5.5, -0.8, 4.8, 4.5, 8.55, 1.3);
  const rearCliff = cragBump(x, z, 0.0, -4.4, 7.4, 3.8, 10.2, 1.15);
  const frontWestFlank = cragBump(x, z, -4.8, 3.8, 4.6, 3.9, 6.2, 1.32);
  const frontEastFlank = cragBump(x, z, 4.8, 3.8, 4.6, 3.9, 6.0, 1.32);

  let h = Math.max(
    centralMesa,
    westShoulder,
    eastShoulder,
    rearCliff,
    frontWestFlank,
    frontEastFlank,
  );
  // Blend adjoining ridges subtly so flanks read as sculpted continuous rock.
  h = Math.max(h, (centralMesa * 0.5 + westShoulder * 0.25 + eastShoulder * 0.25) * 1.12);

  // Rugged layered geological ridge detail.
  const ridge = ridgeNoise(x * 0.34 + 1.4, z * 0.34 - 2.1);
  const detail = fbm2D(x * 0.72 - 3.7, z * 0.72 + 2.4, 3) - 0.5;
  const rockMask = smoothstep(0.1, 0.52, h / 10) * coastFade;
  h += (ridge - 0.35) * 1.65 * rockMask + detail * 0.95 * rockMask;

  // Dramatic sedimentary horizontal strata benches on steep russet rock faces.
  if (h > 0.65) {
    const strataWave = Math.sin(h * 2.0 + noise2D(x * 0.38, z * 0.38) * 1.0);
    h += 0.25 * strataWave * smoothstep(0.65, 2.5, h) * (1 - smoothstep(8.6, 10.2, h));
  }

  // Taper steeply into the river below WATER_Y = -0.55 around the perimeter.
  const baseFloor = lerp(-1.74, -0.05, 1 - smoothstep(0.72, 1.01, en));
  h = lerp(baseFloor, Math.max(h - 0.42, baseFloor), coastFade);

  // Flatten the broad summit plateau safely below TEMPLE_DECK_Y & FORECOURT_Y.
  const pdx = x / 4.25;
  const pdz = (z - TEMPLE_CZ) / 2.55;
  const pd = Math.hypot(pdx, pdz);
  if (pd < 1.38) {
    const plateauBlend = 1 - smoothstep(0.84, 1.36, pd);
    h = lerp(h, TEMPLE_DECK_Y - 0.22, plateauBlend);
  }

  // Flatten the broad red forecourt ledge (z: -0.2 .. +1.65, x: -3.5 .. +3.5).
  const fdx = Math.max(0, Math.abs(x) - 3.15);
  const fdz = Math.max(0, Math.abs(z - 0.72) - 0.92);
  const fDist = Math.hypot(fdx, fdz);
  if (fDist < 1.5) {
    const fcBlend = 1 - smoothstep(0.1, 1.48, fDist);
    h = lerp(h, FORECOURT_Y - 0.28, fcBlend);
  }

  // Carve a crisp straight central canyon trench directly beneath the broad red staircase
  // so zero terrain rock ever pokes through the steps or landings.
  if (z > STAIR_TOP_Z - 0.35 && z < STAIR_BOT_Z + 1.15) {
    const halfCutInner = STAIR_HALF_W + 0.22;
    const halfCutOuter = STAIR_HALF_W + 1.28;
    const ax = Math.abs(x);
    if (ax < halfCutOuter) {
      const cutMask = 1 - smoothstep(halfCutInner, halfCutOuter, ax);
      const targetY = stairProfileY(z) - 0.36;
      h = lerp(h, targetY, cutMask * 0.98);
    }
  }

  // Force outer grid edge smoothly submerged beneath water level.
  const edge = Math.hypot(x / 11.0, z / 9.0);
  if (edge > 0.96) {
    h = lerp(h, -1.78, smoothstep(0.96, 1.08, edge));
  }

  return h;
}

function estimateNormal(x: number, z: number): THREE.Vector3 {
  const e = 0.2;
  const hx1 = hillHeight(x + e, z);
  const hx0 = hillHeight(x - e, z);
  const hz1 = hillHeight(x, z + e);
  const hz0 = hillHeight(x, z - e);
  return new THREE.Vector3(hx0 - hx1, 2 * e, hz0 - hz1).normalize();
}

// --- Geometry Preparation & Vertex-Color Batching Helpers ---

function prepFlatGeo(
  raw: THREE.BufferGeometry,
  hex: number,
  jitter = 0.02,
  rng?: () => number,
  matrix?: THREE.Matrix4,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  g.computeVertexNormals();

  const pos = g.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color(hex);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const d = jitter > 0 && rng ? (rng() - 0.5) * jitter * 2 : 0;
    c.copy(base).offsetHSL(0, 0, d);
    for (let k = 0; k < 3; k += 1) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  raw.dispose();
  return g;
}

function mergeBatch(
  parts: THREE.BufferGeometry[],
  name: string,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error(`Failed to merge geometry batch: ${name}`);
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function makeTransform(
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

function addBoxPart(
  list: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  hex: number,
  jitter: number,
  rng: () => number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const raw = new THREE.BoxGeometry(w, h, d);
  list.push(prepFlatGeo(raw, hex, jitter, rng, makeTransform(x, y, z, rx, ry, rz)));
}

function addCylPart(
  list: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  radialSegs: number,
  x: number,
  y: number,
  z: number,
  hex: number,
  jitter: number,
  rng: () => number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const raw = new THREE.CylinderGeometry(rTop, rBot, h, radialSegs);
  list.push(prepFlatGeo(raw, hex, jitter, rng, makeTransform(x, y, z, rx, ry, rz)));
}

// --- 1. Rugged Layered Russet Mesa Terrain ---

function buildTerrainMesh(rng: () => number): THREE.Mesh {
  const segX = 78;
  const segZ = 66;
  const raw = new THREE.PlaneGeometry(22.8, 18.8, segX, segZ);
  raw.rotateX(-Math.PI / 2);

  const pos = raw.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, hillHeight(x, z));
  }

  const g = raw.toNonIndexed();
  raw.dispose();
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  g.computeVertexNormals();

  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const colors = new Float32Array(p.count * 3);

  const cDeep = new THREE.Color(0x2b221e);
  const cWet = new THREE.Color(0x52392b);
  const cRussetDark = new THREE.Color(0x703826);
  const cRussetMid = new THREE.Color(0x9a5136);
  const cOchre = new THREE.Color(0xb86c43);
  const cSandstone = new THREE.Color(0xc98453);
  const cCliffUmber = new THREE.Color(0x593022);
  const cMoss = new THREE.Color(0x4f6d33);
  const cLushSlope = new THREE.Color(0x3f5e2c);
  const tmp = new THREE.Color();

  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3;

    const strataNoise = fbm2D(cx * 0.42 + 2.0, cz * 0.42 - 1.5, 2) - 0.5;
    const bandVal = Math.sin(cy * 1.9 + strataNoise * 2.1) * 0.5 + 0.5;
    const patch = fbm2D(cx * 0.55 - 3.1, cz * 0.55 + 1.9, 2);

    if (cy < WATER_Y - 0.16) {
      tmp.copy(cDeep);
    } else if (cy < WATER_Y + 0.36) {
      tmp.copy(cWet).lerp(cRussetDark, smoothstep(WATER_Y - 0.16, WATER_Y + 0.36, cy));
    } else {
      tmp.copy(cRussetDark).lerp(cRussetMid, smoothstep(0.1, 0.5, bandVal));
      if (bandVal > 0.55) tmp.lerp(cOchre, smoothstep(0.55, 0.9, bandVal));
      if (cy > 4.2 && bandVal > 0.72) tmp.lerp(cSandstone, 0.42);

      // Steep cliff faces darken into rugged iron-umber shadow rock.
      if (ny < 0.72) {
        tmp.lerp(cCliffUmber, (1 - smoothstep(0.28, 0.72, ny)) * 0.58);
      }

      // Flatter slopes pick up lush green hillside moss under the flanking trees.
      if (ny > 0.72 && cy > 0.45 && cy < 9.3) {
        const mossWeight = smoothstep(0.72, 0.93, ny) * smoothstep(0.32, 0.7, patch);
        tmp.lerp(cz > 0.5 ? cLushSlope : cMoss, mossWeight * 0.72);
      }
    }

    tmp.offsetHSL((rng() - 0.5) * 0.01, (rng() - 0.5) * 0.025, (rng() - 0.5) * 0.032);
    for (let k = 0; k < 3; k += 1) {
      colors[(i + k) * 3] = tmp.r;
      colors[(i + k) * 3 + 1] = tmp.g;
      colors[(i + k) * 3 + 2] = tmp.b;
    }
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'girihinda_terrain';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// --- 2. Sculpted Faceted Russet Cliff Outcrops & Shoreline Boulders ---

function buildRockCragsMesh(rng: () => number): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const palette = [0x6e3523, 0x86422c, 0x9e5336, 0xb26840, 0x5b2f21, 0x7c4833];

  const makeBoulder = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    hex: number,
    detail = 0,
    strata = true,
  ) => {
    const raw = new THREE.DodecahedronGeometry(1, detail);
    const p = raw.getAttribute('position');
    const seedX = rng() * 10;
    const seedZ = rng() * 10;
    for (let i = 0; i < p.count; i += 1) {
      let vx = p.getX(i);
      let vy = p.getY(i);
      let vz = p.getZ(i);
      const n = 0.78 + fbm2D(vx * 1.4 + seedX, vz * 1.4 + seedZ + vy * 0.7, 2) * 0.42;
      vx *= n;
      vy *= strata ? (vy > 0 ? 0.62 * n : 0.94 * n) : n * 0.88;
      vz *= n;
      p.setXYZ(i, vx, vy, vz);
    }
    const xf = makeTransform(
      x,
      y,
      z,
      (rng() - 0.5) * 0.24,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.22,
      sx,
      sy,
      sz,
    );
    parts.push(prepFlatGeo(raw, hex, 0.04, rng, xf));
  };

  // Dramatic layered cliff buttresses on west, east, and rear faces (kept strictly clear of +Z stairs!).
  const cragSpecs: readonly [number, number, number, number, number, number][] = [
    [-6.2, -1.0, 2.25, 1.85, 1.5, 0],
    [-4.8, -3.2, 2.1, 1.75, 1.4, 1],
    [-7.3, 1.2, 1.85, 1.5, 1.2, 2],
    [-6.8, 3.6, 1.55, 1.15, 1.1, 4],
    [6.1, -1.1, 2.2, 1.8, 1.45, 1],
    [4.9, -3.3, 2.15, 1.7, 1.4, 0],
    [7.2, 1.3, 1.8, 1.45, 1.2, 3],
    [6.6, 3.5, 1.5, 1.15, 1.1, 4],
    // Rear sheer Bihar Tourism cliff face (-Z)
    [-2.1, -4.75, 2.35, 1.85, 1.45, 4],
    [1.8, -4.65, 2.4, 1.9, 1.5, 1],
    [0.0, -5.1, 2.1, 1.65, 1.3, 0],
    // Beneath the side terrace flanks (capped below deck height so zero poking!)
    [-4.4, 0.55, 1.65, 1.1, 1.2, 2],
    [4.4, 0.55, 1.65, 1.1, 1.2, 1],
    [-3.7, 2.45, 1.45, 1.0, 1.1, 5],
    [3.7, 2.45, 1.45, 1.0, 1.1, 3],
  ];

  for (const [cx, cz, sx, sy, sz, pIdx] of cragSpecs) {
    if (cz > 0.2 && Math.abs(cx) < STAIR_HALF_W + 1.8) continue;
    const gy = hillHeight(cx, cz);
    const cy = Math.min(gy - sy * 0.16, TEMPLE_DECK_Y - sy * 0.9 - 0.35);
    makeBoulder(cx, cy, cz, sx, sy, sz, palette[pIdx % palette.length]!, 1, true);
  }

  // Organic boulder ring breaking the shoreline cleanly at WATER_Y = -0.55.
  for (let i = 0; i < 36; i += 1) {
    const ang = (i / 36) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const rx = 9.45 + (rng() - 0.5) * 1.55;
    const rz = 7.45 + (rng() - 0.5) * 1.35;
    const x = Math.cos(ang) * rx;
    const z = Math.sin(ang) * rz;
    // Keep front broad red staircase approach completely unobstructed.
    if (z > 5.8 && Math.abs(x) < 2.6) continue;
    const sx = 0.52 + rng() * 0.84;
    const sy = 0.34 + rng() * 0.52;
    const sz = 0.48 + rng() * 0.7;
    makeBoulder(x, WATER_Y + sy * 0.2 - 0.16, z, sx, sy, sz, rng() > 0.4 ? 0x61382a : 0x4b3328, 0, true);
  }

  // Flanking river rock stacks off the west & east corners.
  makeBoulder(-9.9, WATER_Y + 0.04, 1.8, 1.0, 0.72, 0.82, 0x5c3426, 1, true);
  makeBoulder(9.75, WATER_Y + 0.1, -2.2, 0.92, 0.68, 0.78, 0x543125, 1, true);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.03,
    flatShading: true,
  });

  return mergeBatch(parts, 'girihinda_crags', mat, true, true);
}

// --- 3. Broad Red Center Stairs with White Stripe(s), Landings & Forecourt ---

interface StairsResult {
  redStairsMesh: THREE.Mesh;
  whiteTrimMesh: THREE.Mesh;
  metalRailParts: THREE.BufferGeometry[];
}

function buildBroadRedStairs(rng: () => number): StairsResult {
  const redParts: THREE.BufferGeometry[] = [];
  const whiteParts: THREE.BufferGeometry[] = [];
  const metalRailParts: THREE.BufferGeometry[] = [];

  const cRedMain = 0xc54e3c;
  const cRedAlt = 0xb64232;
  const cRedBright = 0xd65b38; // Signature vibrant orange-red upper retaining walls & forecourt!
  const cRedDark = 0x993429;
  const cWhite = 0xf4efe6;
  const cWhiteSoft = 0xe8e1d5;
  const cSteel = 0xdfe4e8;

  // Places a box whose upper sloped surface passes exactly through (x, topY, midZ)
  // regardless of pitch angle so foundations never poke through treads.
  const addSlopedTopBox = (
    list: THREE.BufferGeometry[],
    w: number,
    h: number,
    len: number,
    x: number,
    topY: number,
    midZ: number,
    pitch: number,
    hex: number,
    jitter: number,
  ) => {
    const cy = topY - h * 0.5 * Math.cos(pitch);
    const cz = midZ - h * 0.5 * Math.sin(pitch);
    addBoxPart(list, w, h, len, x, cy, cz, hex, jitter, rng, pitch, 0, 0);
  };

  const addFlight = (
    zStart: number,
    yStart: number,
    zEnd: number,
    yEnd: number,
    stepCount: number,
    halfW: number,
  ) => {
    const dz = (zStart - zEnd) / stepCount;
    const dy = (yEnd - yStart) / stepCount;
    const slopeLen = Math.hypot(zStart - zEnd, yEnd - yStart);
    const pitch = Math.atan2(yEnd - yStart, zStart - zEnd);
    const midZ = (zStart + zEnd) * 0.5;
    const midY = (yStart + yEnd) * 0.5;

    // Solid sloping masonry foundation recessed cleanly beneath every red stair tread.
    addSlopedTopBox(redParts, halfW * 2 + 0.34, 2.2, slopeLen + 0.25, 0, midY - 0.16, midZ, pitch, cRedDark, 0.02);

    // Individual broad terracotta-red stair treads with subtle alternating brick warmth.
    for (let i = 0; i < stepCount; i += 1) {
      const f = i / stepCount;
      const sz = lerp(zStart, zEnd, f + 0.5 / stepCount);
      const sy = lerp(yStart, yEnd, f + 1 / stepCount);
      const hex = i % 2 === 0 ? cRedMain : cRedAlt;
      addBoxPart(redParts, halfW * 2, dy + 0.08, dz + 0.06, 0, sy - (dy + 0.08) * 0.5, sz, hex, 0.016, rng);

      // Crisp signature WHITE painted center stripe + secondary lane lines!
      addBoxPart(whiteParts, 0.24, 0.024, dz + 0.04, 0, sy + 0.012, sz, cWhite, 0.006, rng);
      for (const lane of [-0.96, 0.96] as const) {
        addBoxPart(whiteParts, 0.095, 0.02, dz + 0.03, lane, sy + 0.011, sz, cWhiteSoft, 0.006, rng);
      }
      // Subtle crisp white nosing edge across every 3rd step for sharp aerial legibility.
      if (i % 3 === 0) {
        addBoxPart(whiteParts, halfW * 2 - 0.12, 0.02, 0.05, 0, sy + 0.012, sz + dz * 0.44, cWhiteSoft, 0.005, rng);
      }
    }

    // Thick flanking terracotta-red cheek-walls capped in crisp bright white!
    for (const side of [-1, 1] as const) {
      const wx = side * (halfW + 0.19);
      addSlopedTopBox(redParts, 0.36, 2.35, slopeLen + 0.2, wx, midY + 0.38, midZ, pitch, cRedBright, 0.02);
      addSlopedTopBox(whiteParts, 0.4, 0.12, slopeLen + 0.22, wx, midY + 0.5, midZ, pitch, cWhite, 0.008);
      // Stepped white parapet railing posts down the stair cheek walls.
      const posts = Math.max(4, Math.floor(stepCount / 3));
      for (let p = 0; p <= posts; p += 1) {
        const pf = p / posts;
        const pz = lerp(zStart, zEnd, pf);
        const py = lerp(yStart, yEnd, pf);
        addBoxPart(whiteParts, 0.18, 0.38, 0.18, wx, py + 0.68, pz, cWhite, 0.008, rng);
        addBoxPart(redParts, 0.22, 0.08, 0.22, wx, py + 0.89, pz, cRedMain, 0.01, rng);
      }
      addSlopedTopBox(whiteParts, 0.1, 0.08, slopeLen + 0.18, wx, midY + 0.82, midZ, pitch, cWhite, 0.006);
    }

    // Central gleaming handrail dividing the broad red staircase along the white stripe.
    addSlopedTopBox(metalRailParts, 0.055, 0.055, slopeLen + 0.08, 0, midY + 0.56, midZ, pitch, cSteel, 0.01);
    const rPosts = Math.max(3, Math.floor(stepCount / 4));
    for (let p = 0; p <= rPosts; p += 1) {
      const pf = p / rPosts;
      addCylPart(
        metalRailParts,
        0.028,
        0.032,
        0.54,
        6,
        0,
        lerp(yStart, yEnd, pf) + 0.27,
        lerp(zStart, zEnd, pf),
        cSteel,
        0.01,
        rng,
      );
    }
  };

  // Shoreline ghat approach steps dipping cleanly into the world water (y = -0.55).
  addBoxPart(redParts, STAIR_HALF_W * 2 + 0.8, 1.35, 1.45, 0, WATER_Y + 0.12, STAIR_BOT_Z + 0.62, cRedDark, 0.02, rng);
  for (let i = 0; i < 4; i += 1) {
    const sy = lerp(WATER_Y + 0.02, STAIR_BOT_Y, i / 3);
    const sz = lerp(STAIR_BOT_Z + 1.22, STAIR_BOT_Z + 0.12, i / 3);
    addBoxPart(redParts, STAIR_HALF_W * 2 + 0.45, 0.22, 0.42, 0, sy, sz, i % 2 === 0 ? cRedMain : cRedAlt, 0.015, rng);
    addBoxPart(whiteParts, 0.22, 0.025, 0.36, 0, sy + 0.115, sz, cWhite, 0.005, rng);
  }

  // Flight 1: Lower broad terracotta-red staircase with white center stripe.
  addFlight(STAIR_BOT_Z, STAIR_BOT_Y, STAIR_MID_Z1, STAIR_MID_Y, 15, STAIR_HALF_W);

  // Mid-hill wide flat resting landing (distinct horizontal pause seen in real Girihinda photos!).
  addBoxPart(redParts, STAIR_HALF_W * 2 + 0.9, 2.5, STAIR_MID_Z1 - STAIR_MID_Z0 + 0.25, 0, STAIR_MID_Y - 1.25, (STAIR_MID_Z0 + STAIR_MID_Z1) * 0.5, cRedBright, 0.02, rng);
  addBoxPart(redParts, STAIR_HALF_W * 2 + 0.6, 0.14, STAIR_MID_Z1 - STAIR_MID_Z0 + 0.12, 0, STAIR_MID_Y - 0.02, (STAIR_MID_Z0 + STAIR_MID_Z1) * 0.5, cRedMain, 0.014, rng);
  addBoxPart(whiteParts, 0.24, 0.024, STAIR_MID_Z1 - STAIR_MID_Z0 + 0.06, 0, STAIR_MID_Y + 0.055, (STAIR_MID_Z0 + STAIR_MID_Z1) * 0.5, cWhite, 0.005, rng);
  // Crisp white landing outer curb caps flanking the mid terrace.
  for (const side of [-1, 1] as const) {
    const lx = side * (STAIR_HALF_W + 0.42);
    const lz = (STAIR_MID_Z0 + STAIR_MID_Z1) * 0.5;
    addBoxPart(whiteParts, 0.18, 0.62, STAIR_MID_Z1 - STAIR_MID_Z0 + 0.18, lx, STAIR_MID_Y + 0.28, lz, cWhite, 0.008, rng);
    addBoxPart(redParts, 0.24, 0.1, 0.24, lx, STAIR_MID_Y + 0.62, STAIR_MID_Z1, cRedMain, 0.01, rng);
    addBoxPart(redParts, 0.24, 0.1, 0.24, lx, STAIR_MID_Y + 0.62, STAIR_MID_Z0, cRedMain, 0.01, rng);
  }

  // Flight 2: Upper broad terracotta-red staircase sweeping straight into the red forecourt!
  addFlight(STAIR_MID_Z0, STAIR_MID_Y, STAIR_TOP_Z, FORECOURT_Y, 16, STAIR_HALF_W);

  // Iconic vibrant terracotta-orange/red upper forecourt terrace & retaining wall (seen prominently in photos 3, 5, 8!)
  addBoxPart(redParts, 7.6, 2.75, 2.45, 0, FORECOURT_Y - 1.38, 0.45, cRedBright, 0.02, rng);
  addBoxPart(redParts, 7.75, 0.16, 2.6, 0, FORECOURT_Y - 0.02, 0.45, cRedMain, 0.014, rng);
  // Crisp white outer coping & painted lookout parapet railings along both sides of the stair arrival!
  for (const side of [-1, 1] as const) {
    // Front lip railing flanking the central staircase opening
    const rCenterX = side * (STAIR_HALF_W + 1.25);
    addBoxPart(whiteParts, 2.38, 0.14, 0.22, rCenterX, FORECOURT_Y + 0.08, 1.56, cWhite, 0.008, rng);
    addBoxPart(whiteParts, 2.38, 0.1, 0.12, rCenterX, FORECOURT_Y + 0.66, 1.56, cWhite, 0.006, rng);
    addBoxPart(redParts, 2.34, 0.34, 0.14, rCenterX, FORECOURT_Y + 0.34, 1.56, cRedBright, 0.015, rng);
    for (const px of [STAIR_HALF_W + 0.18, STAIR_HALF_W + 1.26, 3.74] as const) {
      addBoxPart(whiteParts, 0.22, 0.78, 0.22, side * px, FORECOURT_Y + 0.42, 1.56, cWhite, 0.008, rng);
      addBoxPart(redParts, 0.26, 0.09, 0.26, side * px, FORECOURT_Y + 0.84, 1.56, cRedMain, 0.01, rng);
    }
    // Side parapet walls returning cleanly along the left & right edges of the summit courtyard
    addBoxPart(redParts, 0.22, 0.56, 4.1, side * 3.78, FORECOURT_Y + 0.28, -0.45, cRedBright, 0.015, rng);
    addBoxPart(whiteParts, 0.26, 0.12, 4.16, side * 3.78, FORECOURT_Y + 0.6, -0.45, cWhite, 0.008, rng);
  }
  // White center arrival runner continuing straight from the red stairs to the portico steps!
  addBoxPart(whiteParts, 0.24, 0.025, 1.2, 0, FORECOURT_Y + 0.07, 0.92, cWhite, 0.005, rng);

  // Broad raised temple plinth deck supporting the mint-and-red veranda and rear shrines.
  addBoxPart(redParts, 7.6, 2.6, 4.1, TEMPLE_CX, TEMPLE_DECK_Y - 1.3, TEMPLE_CZ - 0.15, cRedDark, 0.02, rng);
  addBoxPart(whiteParts, 7.82, 0.14, 4.28, TEMPLE_CX, TEMPLE_DECK_Y - 0.02, TEMPLE_CZ - 0.15, cWhiteSoft, 0.01, rng);

  // Short crisp central entry flight (4 wide steps) climbing from forecourt onto the temple deck.
  for (let i = 0; i < 4; i += 1) {
    const sy = lerp(FORECOURT_Y + 0.2, TEMPLE_DECK_Y + 0.02, i / 3);
    const sz = lerp(0.92, 0.28, i / 3);
    addBoxPart(redParts, 2.55, 0.26, 0.28, 0, sy - 0.12, sz, i % 2 === 0 ? cRedMain : cRedAlt, 0.012, rng);
    addBoxPart(whiteParts, 0.24, 0.024, 0.26, 0, sy + 0.015, sz, cWhite, 0.005, rng);
  }

  // Rear lookout parapet enclosing the back rim of the temple deck cleanly.
  addBoxPart(redParts, 7.5, 0.48, 0.2, TEMPLE_CX, TEMPLE_DECK_Y + 0.24, TEMPLE_CZ - 2.15, cRedBright, 0.015, rng);
  addBoxPart(whiteParts, 7.62, 0.1, 0.24, TEMPLE_CX, TEMPLE_DECK_Y + 0.52, TEMPLE_CZ - 2.15, cWhite, 0.008, rng);

  const stairsMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.02,
    flatShading: true,
  });

  return {
    redStairsMesh: mergeBatch(redParts, 'girihinda_stairs_red', stairsMat, true, true),
    whiteTrimMesh: mergeBatch(whiteParts, 'girihinda_white_trim', whiteMat, true, true),
    metalRailParts,
  };
}

// --- 4. Iconic Mint & Red Low Veranda, Triangular Gabled Portico & Rear Shrine Peaks ---

function buildCurvingShikhara(
  parts: THREE.BufferGeometry[],
  x: number,
  baseY: number,
  z: number,
  baseHalf: number,
  height: number,
  hexMain: number,
  hexAlt: number,
  rng: () => number,
  tiers = 8,
): void {
  for (let i = 0; i < tiers; i += 1) {
    const fm = (i + 0.5) / tiers;
    const scale = lerp(1.0, 0.26, Math.pow(fm, 1.36));
    const tierH = (height / tiers) * 1.07;
    const w = baseHalf * 2 * scale;
    const ty = baseY + fm * height;
    const c = i % 2 === 0 ? hexMain : hexAlt;
    addBoxPart(parts, w, tierH, w, x, ty, z, c, 0.012, rng);
    addBoxPart(parts, w * 1.12, tierH * 0.92, w * 0.56, x, ty, z, hexMain, 0.01, rng);
    addBoxPart(parts, w * 0.56, tierH * 0.92, w * 1.12, x, ty, z, hexMain, 0.01, rng);
  }
}

interface TempleResult {
  mintMesh: THREE.Mesh;
  redMesh: THREE.Mesh;
  shrinesMesh: THREE.Mesh;
  metalMesh: THREE.Mesh;
  diyaGlowMesh: THREE.Mesh;
  flagSpecs: FlagSpec[];
}

function buildTempleComplex(
  rng: () => number,
  extraWhiteParts: THREE.BufferGeometry[],
  extraMetalParts: THREE.BufferGeometry[],
): TempleResult {
  const mintParts: THREE.BufferGeometry[] = [];
  const redParts: THREE.BufferGeometry[] = [];
  const shrineParts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [...extraMetalParts];
  const flagSpecs: FlagSpec[] = [];

  // Authentic Girihinda temple palette from Google Images reference (giriref.png).
  const cMint = 0x9cd4b5;
  const cMintLight = 0xb5e1c7;
  const cMintDark = 0x80bc9c;
  const cCrimson = 0xb93733;
  const cCrimsonDark = 0x962a28;
  const cOrangeShrine = 0xd85828;
  const cOrangeAlt = 0xc64920;
  const cCream = 0xf5eee2;
  const cCreamWarm = 0xe9ddd0;
  const cWhite = 0xf7f3eb;
  const cDarkInterior = 0x2b1e1c;
  const cGold = 0xeab43a;
  const cBrassDark = 0xc78f2c;

  const ty = TEMPLE_DECK_Y + 0.02;
  const vz = TEMPLE_CZ + 0.35; // Front colonnade face sits around z = -1.40

  // --- A. Low Horizontal Mint & Red Pillared Veranda ---
  const vW = 6.2;
  const vD = 1.95;
  const vH = 1.56;

  // Low crimson-red plinth & subtle floor apron
  addBoxPart(redParts, vW + 0.24, 0.2, vD + 0.26, TEMPLE_CX, ty + 0.1, vz - 0.18, cCrimsonDark, 0.014, rng);
  // Deep shadowed open colonnade recess backing the pillars
  addBoxPart(shrineParts, vW - 0.45, vH - 0.12, 0.85, TEMPLE_CX, ty + 0.2 + (vH - 0.12) * 0.5, vz - 0.72, cDarkInterior, 0.008, rng);
  // Soft mint-green outer side walls flanking the veranda
  for (const side of [-1, 1] as const) {
    addBoxPart(mintParts, 0.26, vH, vD - 0.2, TEMPLE_CX + side * (vW * 0.5 - 0.13), ty + 0.2 + vH * 0.5, vz - 0.25, cMint, 0.012, rng);
    addBoxPart(redParts, 0.3, 0.26, vD - 0.16, TEMPLE_CX + side * (vW * 0.5 - 0.13), ty + 0.33, vz - 0.25, cCrimson, 0.01, rng);
  }
  // Low crimson-red colonnade railing/dado bench across the side wings (matching photo 2!)
  for (const side of [-1, 1] as const) {
    addBoxPart(redParts, 1.95, 0.36, 0.18, TEMPLE_CX + side * 1.92, ty + 0.38, vz + 0.48, cCrimson, 0.012, rng);
    addBoxPart(extraWhiteParts, 2.02, 0.06, 0.22, TEMPLE_CX + side * 1.92, ty + 0.58, vz + 0.48, cWhite, 0.006, rng);
  }

  // Row of iconic crimson-red front veranda pillars with crisp white bases & capitals
  const pillarXs = [-2.72, -1.9, -1.16, 1.16, 1.9, 2.72] as const;
  for (const px of pillarXs) {
    addBoxPart(extraWhiteParts, 0.26, 0.14, 0.26, px, ty + 0.27, vz + 0.48, cWhite, 0.006, rng);
    addCylPart(redParts, 0.09, 0.105, 1.08, 8, px, ty + 0.88, vz + 0.48, cCrimson, 0.012, rng);
    addBoxPart(extraWhiteParts, 0.24, 0.1, 0.24, px, ty + 1.44, vz + 0.48, cWhite, 0.006, rng);
    // Decorative red cusped arch bracket lintel fill under the mint fascia
    addBoxPart(redParts, 0.34, 0.12, 0.16, px, ty + 1.54, vz + 0.48, cCrimsonDark, 0.01, rng);
  }

  // Broad mint-green lintel fascia & flat roof slab across both side wings
  addBoxPart(mintParts, vW + 0.16, 0.34, vD + 0.12, TEMPLE_CX, ty + 1.72, vz - 0.16, cMint, 0.012, rng);
  addBoxPart(mintParts, vW + 0.32, 0.14, vD + 0.28, TEMPLE_CX, ty + 1.92, vz - 0.12, cMintLight, 0.01, rng);
  // Crisp red cornice band & scalloped white-and-mint parapet crest
  addBoxPart(redParts, vW + 0.36, 0.08, vD + 0.32, TEMPLE_CX, ty + 2.02, vz - 0.12, cCrimson, 0.012, rng);
  addBoxPart(mintParts, vW + 0.24, 0.2, 0.16, TEMPLE_CX, ty + 2.15, vz + 0.72, cMintDark, 0.012, rng);
  for (let i = -10; i <= 10; i += 1) {
    if (Math.abs(i) < 4) continue; // Keep central triangular gable uncluttered.
    addBoxPart(extraWhiteParts, 0.16, 0.09, 0.18, i * 0.28, ty + 2.27, vz + 0.72, cWhite, 0.006, rng);
  }

  // --- B. Iconic Central Triangular Gabled Portico (matching photo 2!) ---
  const pz = vz + 0.86;
  // Slightly wider projecting red porch base
  addBoxPart(redParts, 2.38, 0.24, 1.05, TEMPLE_CX, ty + 0.12, pz - 0.18, cCrimsonDark, 0.014, rng);
  // Flanking double crimson-red portico pillars
  for (const px of [-0.94, -0.58, 0.58, 0.94] as const) {
    addBoxPart(extraWhiteParts, 0.24, 0.14, 0.24, px, ty + 0.31, pz + 0.22, cWhite, 0.006, rng);
    addCylPart(redParts, 0.085, 0.098, 1.24, 8, px, ty + 1.0, pz + 0.22, cCrimson, 0.01, rng);
    addBoxPart(extraWhiteParts, 0.22, 0.1, 0.22, px, ty + 1.65, pz + 0.22, cWhite, 0.006, rng);
  }
  // Ornate central doorway arch frame & dark sanctum threshold
  addBoxPart(redParts, 1.12, 1.26, 0.18, TEMPLE_CX, ty + 0.84, pz - 0.12, cCrimson, 0.01, rng);
  addBoxPart(shrineParts, 0.72, 1.02, 0.24, TEMPLE_CX, ty + 0.72, pz - 0.1, cDarkInterior, 0.006, rng);
  // Small Shiva Lingam inside the softly glowing sanctum entrance
  addCylPart(shrineParts, 0.14, 0.16, 0.1, 10, TEMPLE_CX, ty + 0.34, pz - 0.22, 0x5c544e, 0.01, rng);
  addCylPart(shrineParts, 0.06, 0.065, 0.2, 10, TEMPLE_CX, ty + 0.46, pz - 0.22, 0x3b3532, 0.01, rng);

  // Mint & cream cusped arch transom + red signboard fascia (`जय शिव पार्वती` style)
  addBoxPart(mintParts, 2.28, 0.36, 0.92, TEMPLE_CX, ty + 1.84, pz - 0.12, cMintLight, 0.01, rng);
  addBoxPart(redParts, 1.48, 0.18, 0.12, TEMPLE_CX, ty + 1.82, pz + 0.34, cCrimson, 0.01, rng);
  addBoxPart(extraWhiteParts, 1.56, 0.05, 0.14, TEMPLE_CX, ty + 1.92, pz + 0.34, cWhite, 0.005, rng);

  // Extruded triangular gable pediment with mint tympanum, crimson roof slab & white bargeboards!
  const gableHalfW = 1.24;
  const gableH = 1.22;
  const gableBaseY = ty + 2.02;

  const triShape = new THREE.Shape();
  triShape.moveTo(-gableHalfW, 0);
  triShape.lineTo(gableHalfW, 0);
  triShape.lineTo(0, gableH);
  triShape.closePath();

  const tympanumRaw = new THREE.ExtrudeGeometry(triShape, {
    depth: 1.15,
    bevelEnabled: false,
  });
  // Extrude runs along +Z; center behind front face `pz + 0.34`.
  mintParts.push(prepFlatGeo(tympanumRaw, cMint, 0.012, rng, makeTransform(TEMPLE_CX, gableBaseY, pz - 0.82)));

  // Inner pale cream decorative triangle accent
  const innerShape = new THREE.Shape();
  innerShape.moveTo(-gableHalfW * 0.66, 0.14);
  innerShape.lineTo(gableHalfW * 0.66, 0.14);
  innerShape.lineTo(0, gableH * 0.72);
  innerShape.closePath();
  const innerRaw = new THREE.ExtrudeGeometry(innerShape, { depth: 0.08, bevelEnabled: false });
  extraWhiteParts.push(prepFlatGeo(innerRaw, cCream, 0.008, rng, makeTransform(TEMPLE_CX, gableBaseY, pz + 0.32)));

  // Sloping crimson-red roof slabs & crisp white bargeboard trim framing both gable sides
  const slopeLen = Math.hypot(gableHalfW + 0.12, gableH + 0.08);
  const slopeAng = Math.atan2(gableH, gableHalfW);
  for (const side of [-1, 1] as const) {
    const sx = side * (gableHalfW * 0.5 + 0.03);
    const sy = gableBaseY + gableH * 0.5 + 0.06;
    addBoxPart(redParts, slopeLen, 0.14, 1.38, TEMPLE_CX + sx, sy, pz - 0.2, cCrimson, 0.012, rng, 0, 0, -side * slopeAng);
    addBoxPart(extraWhiteParts, slopeLen + 0.06, 0.09, 0.14, TEMPLE_CX + sx, sy - 0.04, pz + 0.44, cWhite, 0.006, rng, 0, 0, -side * slopeAng);
  }
  // Small white medallion & golden kalasha + fluttering saffron pennant atop the gable apex!
  addCylPart(redParts, 0.2, 0.2, 0.1, 10, TEMPLE_CX, gableBaseY + 0.56, pz + 0.36, cCrimson, 0.01, rng, Math.PI / 2, 0, 0);
  addCylPart(metalParts, 0.03, 0.11, 0.28, 8, TEMPLE_CX, gableBaseY + gableH + 0.22, pz + 0.05, cGold, 0.012, rng);
  addCylPart(metalParts, 0.014, 0.02, 0.44, 6, TEMPLE_CX, gableBaseY + gableH + 0.5, pz + 0.05, cGold, 0.01, rng);
  flagSpecs.push({
    x: TEMPLE_CX + 0.02,
    y: gableBaseY + gableH + 0.66,
    z: pz + 0.05,
    length: 0.72,
    height: 0.32,
    yaw: 0.16,
    phase: 1.1,
    doubleNotch: true,
    colorHex: 0xff7820,
  });

  // Hanging brass temple bell centered beneath the gabled portico!
  addCylPart(metalParts, 0.02, 0.02, 0.24, 6, TEMPLE_CX, ty + 1.54, pz + 0.16, cBrassDark, 0.01, rng);
  addCylPart(metalParts, 0.04, 0.1, 0.15, 10, TEMPLE_CX, ty + 1.38, pz + 0.16, cGold, 0.012, rng);

  // --- C. Smaller Shrine Peaks Rising Cleanly Behind the Low Veranda ---
  // 1) Main right-of-center terracotta-orange Nagara shikhara (prominent in ALL Girihinda aerial photos!)
  const rx = 1.48;
  const rz = TEMPLE_CZ - 0.85;
  const rBaseY = ty + 1.75;
  addBoxPart(shrineParts, 1.52, 1.85, 1.52, rx, ty + 0.92, rz, cCreamWarm, 0.012, rng);
  addBoxPart(redParts, 1.66, 0.14, 1.66, rx, rBaseY + 0.05, rz, cCrimson, 0.012, rng);
  buildCurvingShikhara(shrineParts, rx, rBaseY + 0.12, rz, 0.78, 2.86, cOrangeShrine, cOrangeAlt, rng, 9);
  // Corner mini-turrets (urushringas)
  for (const sx of [-0.52, 0.52] as const) {
    for (const sz of [-0.52, 0.52] as const) {
      buildCurvingShikhara(shrineParts, rx + sx, rBaseY + 0.12, rz + sz, 0.22, 0.96, cOrangeAlt, cOrangeShrine, rng, 5);
    }
  }
  const rPeakY = rBaseY + 3.0;
  addCylPart(extraWhiteParts, 0.32, 0.34, 0.12, 12, rx, rPeakY + 0.06, rz, cWhite, 0.01, rng);
  addCylPart(metalParts, 0.28, 0.28, 0.11, 14, rx, rPeakY + 0.16, rz, cGold, 0.015, rng);
  const kalashaRaw = new THREE.SphereGeometry(0.14, 10, 8);
  metalParts.push(prepFlatGeo(kalashaRaw, cGold, 0.015, rng, makeTransform(rx, rPeakY + 0.3, rz, 0, 0, 0, 1, 1.15, 1)));
  addCylPart(metalParts, 0.016, 0.025, 0.62, 6, rx, rPeakY + 0.66, rz, cGold, 0.01, rng);
  addBoxPart(metalParts, 0.26, 0.04, 0.04, rx, rPeakY + 0.76, rz, cGold, 0.01, rng);
  addCylPart(metalParts, 0.01, 0.022, 0.22, 6, rx - 0.12, rPeakY + 0.87, rz, cGold, 0.01, rng, 0, 0, 0.16);
  addCylPart(metalParts, 0.01, 0.022, 0.22, 6, rx + 0.12, rPeakY + 0.87, rz, cGold, 0.01, rng, 0, 0, -0.16);
  flagSpecs.push({
    x: rx + 0.04,
    y: rPeakY + 0.78,
    z: rz,
    length: 1.05,
    height: 0.44,
    yaw: 0.18,
    phase: 0.0,
    doubleNotch: true,
    colorHex: 0xf46619,
  });

  // 2) Smaller pale cream-white companion dome/shrine behind left-of-center (matching photos 3, 7, 8!)
  const lx = -1.28;
  const lz = TEMPLE_CZ - 0.92;
  const lBaseY = ty + 1.72;
  addBoxPart(shrineParts, 1.32, 1.82, 1.32, lx, ty + 0.9, lz, cCream, 0.012, rng);
  addBoxPart(redParts, 1.44, 0.12, 1.44, lx, lBaseY + 0.05, lz, cCrimson, 0.01, rng);
  buildCurvingShikhara(shrineParts, lx, lBaseY + 0.1, lz, 0.62, 1.62, cCream, cCreamWarm, rng, 7);
  const lPeakY = lBaseY + 1.74;
  addCylPart(metalParts, 0.2, 0.2, 0.09, 12, lx, lPeakY + 0.06, lz, cGold, 0.012, rng);
  addCylPart(metalParts, 0.024, 0.1, 0.24, 8, lx, lPeakY + 0.2, lz, cGold, 0.012, rng);
  addCylPart(metalParts, 0.014, 0.018, 0.42, 6, lx, lPeakY + 0.46, lz, cGold, 0.01, rng);
  flagSpecs.push({
    x: lx + 0.02,
    y: lPeakY + 0.6,
    z: lz,
    length: 0.64,
    height: 0.28,
    yaw: 0.28,
    phase: 2.1,
    doubleNotch: true,
    colorHex: 0xff8122,
  });

  // Tall corner brass flagstaff (dhwaja) on the right side of the red forecourt.
  const fx = 2.95;
  const fz = 1.05;
  addCylPart(extraWhiteParts, 0.2, 0.28, 0.24, 8, fx, FORECOURT_Y + 0.14, fz, cWhite, 0.01, rng);
  addCylPart(metalParts, 0.032, 0.048, 3.05, 8, fx, FORECOURT_Y + 1.68, fz, cGold, 0.01, rng);
  flagSpecs.push({
    x: fx + 0.03,
    y: FORECOURT_Y + 3.08,
    z: fz,
    length: 1.02,
    height: 0.38,
    yaw: 0.12,
    phase: 0.7,
    doubleNotch: true,
    colorHex: 0xff6e1b,
  });

  // Small welcoming entry Torana posts at the base of the broad red staircase!
  for (const side of [-1, 1] as const) {
    const gx = side * (STAIR_HALF_W + 0.42);
    const gz = STAIR_BOT_Z + 0.15;
    addBoxPart(extraWhiteParts, 0.34, 1.55, 0.34, gx, STAIR_BOT_Y + 0.72, gz, cWhite, 0.01, rng);
    addBoxPart(redParts, 0.4, 0.3, 0.4, gx, STAIR_BOT_Y + 0.16, gz, cCrimson, 0.012, rng);
    addCylPart(metalParts, 0.025, 0.1, 0.26, 8, gx, STAIR_BOT_Y + 1.66, gz, cGold, 0.01, rng);
    flagSpecs.push({
      x: gx,
      y: STAIR_BOT_Y + 1.82,
      z: gz,
      length: 0.46,
      height: 0.22,
      yaw: 0.24,
      phase: 2.8 + side * 0.6,
      doubleNotch: false,
      colorHex: 0xf7741c,
    });
  }

  // Tiny stylized pilgrim figures giving immediate monumental stair scale (like photo 8!).
  const addPilgrim = (x: number, y: number, z: number, robeHex: number) => {
    addCylPart(shrineParts, 0.06, 0.095, 0.36, 7, x, y + 0.18, z, robeHex, 0.01, rng);
    const headRaw = new THREE.SphereGeometry(0.062, 7, 6);
    shrineParts.push(prepFlatGeo(headRaw, 0x5c3a28, 0.01, rng, makeTransform(x, y + 0.42, z)));
  };
  addPilgrim(-0.55, STAIR_MID_Y + 0.05, (STAIR_MID_Z0 + STAIR_MID_Z1) * 0.5, 0xf27222);
  addPilgrim(0.58, STAIR_MID_Y + 0.05, (STAIR_MID_Z0 + STAIR_MID_Z1) * 0.5 + 0.12, 0x2f7f86);
  addPilgrim(0.65, lerp(STAIR_BOT_Y, STAIR_MID_Y, 0.42) + 0.06, lerp(STAIR_BOT_Z, STAIR_MID_Z1, 0.42), 0xd84c32);
  addPilgrim(-2.05, FORECOURT_Y + 0.06, 1.05, 0xf27222);
  addPilgrim(-1.55, FORECOURT_Y + 0.06, 0.98, 0xefe8da);

  // Warm flickering sanctum doorway lamp + forecourt deepstambh flame.
  const glowParts: THREE.BufferGeometry[] = [];
  const diyaRaw = new THREE.SphereGeometry(0.14, 8, 6);
  glowParts.push(prepFlatGeo(diyaRaw, 0xffc04d, 0, undefined, makeTransform(TEMPLE_CX, ty + 0.54, pz - 0.16)));
  const lampRaw = new THREE.SphereGeometry(0.085, 8, 6);
  glowParts.push(prepFlatGeo(lampRaw, 0xffae33, 0, undefined, makeTransform(-2.72, FORECOURT_Y + 1.06, 0.98)));
  addCylPart(extraWhiteParts, 0.075, 0.11, 0.92, 8, -2.72, FORECOURT_Y + 0.5, 0.98, cWhite, 0.01, rng);
  addCylPart(metalParts, 0.18, 0.1, 0.1, 8, -2.72, FORECOURT_Y + 0.96, 0.98, cBrassDark, 0.01, rng);

  const glowMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
  });
  const mintMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.66,
    metalness: 0.02,
    flatShading: true,
  });
  const redMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.03,
    flatShading: true,
  });
  const shrinesMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.02,
    flatShading: true,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.84,
    flatShading: true,
  });

  return {
    mintMesh: mergeBatch(mintParts, 'girihinda_temple_mint', mintMat, true, true),
    redMesh: mergeBatch(redParts, 'girihinda_temple_red', redMat, true, true),
    shrinesMesh: mergeBatch(shrineParts, 'girihinda_shrines', shrinesMat, true, true),
    metalMesh: mergeBatch(metalParts, 'girihinda_metal', metalMat, true, true),
    diyaGlowMesh: mergeBatch(glowParts, 'girihinda_diya_glow', glowMat, false, false),
    flagSpecs,
  };
}

// --- 5. Dense Lush Green Framing Trees Hugging Both Sides of the Red Stairs ---

interface FoliageResult {
  trunks: THREE.InstancedMesh;
  crowns: THREE.InstancedMesh;
  scrub: THREE.InstancedMesh;
}

function buildFoliage(rng: () => number): FoliageResult {
  const treeCoords: Array<{ x: number; z: number; scale: number; lean: number }> = [];

  // Hand-curated lush framing corridors echoing Girihinda aerial photos (giriref.png):
  // thick green tree walls hugging BOTH sides of the broad red stairs + iconic tall peepal left of temple!
  const curated: readonly [number, number, number][] = [
    // Iconic tall peepal/banyan framing left side of the low mint-and-red temple!
    [-4.35, -1.55, 1.78],
    [-4.65, 0.35, 1.32],
    [-3.75, 1.65, 1.18],
    // Dense left (-X) corridor hugging the broad red staircase
    [-2.85, 2.55, 1.12],
    [-2.95, 3.95, 1.18],
    [-2.85, 5.45, 1.2],
    [-3.15, 6.75, 1.12],
    [-4.45, 3.05, 1.32],
    [-4.85, 4.75, 1.26],
    [-5.15, 6.0, 1.16],
    [-6.15, 2.2, 1.28],
    [-6.45, 4.15, 1.18],
    [-7.45, 1.4, 1.12],
    // Dense right (+X) corridor hugging the broad red staircase
    [2.85, 2.55, 1.1],
    [2.95, 3.95, 1.16],
    [2.85, 5.45, 1.18],
    [3.15, 6.75, 1.1],
    [4.4, 2.9, 1.28],
    [4.8, 4.65, 1.24],
    [5.1, 5.95, 1.12],
    [6.1, 2.1, 1.24],
    [6.45, 4.05, 1.14],
    [4.65, 0.4, 1.24],
    [4.7, -1.4, 1.22],
    // Rear crown trees framing the back cliffs without obscuring the orange shrine peak
    [-3.8, -3.5, 1.26],
    [-1.6, -4.6, 1.18],
    [2.4, -4.5, 1.22],
    [4.3, -3.4, 1.25],
    [-6.0, -2.5, 1.22],
    [6.0, -2.5, 1.2],
  ];

  for (const [x, z, sc] of curated) {
    const gy = hillHeight(x, z);
    if (gy < WATER_Y + 0.35) continue;
    // Never let a trunk clip inside the broad red stairs or forecourt slab.
    if (z > -0.3 && Math.abs(x) < STAIR_HALF_W + 1.05) continue;
    treeCoords.push({ x, z, scale: sc, lean: (rng() - 0.5) * 0.12 });
  }

  // Fill additional green hill foliage organically across the flanks & ridges.
  for (let attempt = 0; attempt < 240 && treeCoords.length < 52; attempt += 1) {
    const ang = rng() * Math.PI * 2;
    const rr = 0.34 + rng() * 0.56;
    const x = Math.cos(ang) * 9.6 * rr;
    const z = Math.sin(ang) * 7.6 * rr;
    if (z > -0.4 && Math.abs(x) < STAIR_HALF_W + 1.25) continue;
    if (z > -3.1 && z < 1.9 && Math.abs(x) < 4.1) continue; // Keep summit temple deck spotless!
    const gy = hillHeight(x, z);
    if (gy < WATER_Y + 0.45) continue;
    if (estimateNormal(x, z).y < 0.46) continue;
    if (treeCoords.some((t) => Math.hypot(t.x - x, t.z - z) < 1.15)) continue;
    treeCoords.push({ x, z, scale: 0.78 + rng() * 0.44, lean: (rng() - 0.5) * 0.14 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.065, 0.115, 1.1, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e2c,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  trunks.name = 'girihinda_trunks';
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const puffsPerTree = 3;
  const crownGeo = new THREE.DodecahedronGeometry(0.68, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0,
    flatShading: true,
  });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length * puffsPerTree);
  crowns.name = 'girihinda_crowns';
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const greenPalette = [0x2a5c32, 0x366d3a, 0x46803e, 0x5b8d3c, 0x3f6732, 0x6c9642];
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < treeCoords.length; i += 1) {
    const tr = treeCoords[i]!;
    const gy = hillHeight(tr.x, tr.z);
    const th = tr.scale * (0.95 + rng() * 0.24);

    dummy.position.set(tr.x, gy + th * 0.44, tr.z);
    dummy.rotation.set(tr.lean, rng() * Math.PI * 2, tr.lean * 0.5);
    dummy.scale.set(tr.scale, th, tr.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const baseTopY = gy + th * 0.96;
    for (let k = 0; k < puffsPerTree; k += 1) {
      const ang = (k / puffsPerTree) * Math.PI * 2 + rng() * 0.7;
      const offR = k === 0 ? 0.04 : 0.34 * tr.scale;
      const offY = k === 0 ? 0.28 * tr.scale : -0.06 * tr.scale + rng() * 0.14;
      const s = tr.scale * (k === 0 ? 1.08 : 0.76 + rng() * 0.22);

      // Push canopy puff subtly away from the central staircase corridor if close so zero leaves clip steps!
      let px = tr.x + Math.cos(ang) * offR;
      const pz = tr.z + Math.sin(ang) * offR;
      if (pz > 0.3 && Math.abs(px) < STAIR_HALF_W + 0.55 + s * 0.55) {
        const sign = tr.x < 0 ? -1 : 1;
        px = sign * (STAIR_HALF_W + 0.55 + s * 0.55);
      }

      dummy.position.set(px, baseTopY + offY, pz);
      dummy.rotation.set(rng() * 1.4, rng() * Math.PI * 2, rng() * 1.4);
      dummy.scale.set(s * 1.1, s * (0.8 + rng() * 0.16), s);
      dummy.updateMatrix();
      const idx = i * puffsPerTree + k;
      crowns.setMatrixAt(idx, dummy.matrix);

      c.setHex(greenPalette[Math.floor(rng() * greenPalette.length)]!);
      if (k === 0) c.offsetHSL(0.01, 0.04, 0.05);
      crowns.setColorAt(idx, c);
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  // Low hillside scrub tufts filling rocky seams cleanly outside the stairs and summit deck.
  const scrubPositions: Array<{ x: number; y: number; z: number; s: number }> = [];
  for (let i = 0; i < 240 && scrubPositions.length < 76; i += 1) {
    const ang = rng() * Math.PI * 2;
    const rr = 0.3 + rng() * 0.62;
    const x = Math.cos(ang) * 9.8 * rr;
    const z = Math.sin(ang) * 7.8 * rr;
    if (z > -0.3 && Math.abs(x) < STAIR_HALF_W + 0.95) continue;
    if (z > -3.9 && z < 1.9 && Math.abs(x) < 4.2) continue;
    const gy = hillHeight(x, z);
    if (gy < WATER_Y + 0.32) continue;
    scrubPositions.push({ x, y: gy, z, s: 0.28 + rng() * 0.34 });
  }

  const scrubGeo = new THREE.IcosahedronGeometry(1, 0);
  const scrubMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });
  const scrub = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubPositions.length);
  scrub.name = 'girihinda_scrub';
  scrub.castShadow = false;
  scrub.receiveShadow = true;

  const scrubColors = [0x3d632d, 0x4c7334, 0x2f5327, 0x628238];
  for (let i = 0; i < scrubPositions.length; i += 1) {
    const sp = scrubPositions[i]!;
    dummy.position.set(sp.x, sp.y + sp.s * 0.24, sp.z);
    dummy.rotation.set(rng() * 1.2, rng() * Math.PI * 2, rng() * 1.2);
    dummy.scale.set(sp.s * 1.35, sp.s * 0.62, sp.s * 1.15);
    dummy.updateMatrix();
    scrub.setMatrixAt(i, dummy.matrix);
    c.setHex(scrubColors[Math.floor(rng() * scrubColors.length)]!);
    scrub.setColorAt(i, c);
  }
  scrub.instanceMatrix.needsUpdate = true;
  if (scrub.instanceColor) scrub.instanceColor.needsUpdate = true;

  return { trunks, crowns, scrub };
}

// --- 6. Animated Fluttering Saffron Temple Flags (1 Dynamic Mesh) ---

interface FlagsAnim {
  mesh: THREE.Mesh;
  update: (t: number) => void;
}

function buildFlutteringFlags(specs: readonly FlagSpec[]): FlagsAnim {
  const segX = 6;
  const parts: THREE.BufferGeometry[] = [];
  const meta: Array<{ base: Float32Array; weight: Float32Array; phase: number; startVert: number; count: number }> = [];

  let cursor = 0;
  for (const spec of specs) {
    const raw = new THREE.PlaneGeometry(spec.length, spec.height, segX, 1);
    raw.translate(spec.length * 0.5, 0, 0);
    const p = raw.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const lx = p.getX(i);
      const ly = p.getY(i);
      const u = clamp(lx / spec.length, 0, 1);
      const taper = spec.doubleNotch ? lerp(1.0, 0.24, Math.pow(u, 0.9)) : lerp(1.0, 0.08, u);
      p.setY(i, ly * taper);
    }

    const g = raw.toNonIndexed();
    raw.dispose();
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    const gp = g.getAttribute('position');
    const rot = new THREE.Matrix4().makeRotationY(spec.yaw);
    const tr = new THREE.Matrix4().makeTranslation(spec.x, spec.y, spec.z);
    const xf = tr.multiply(rot);

    const weight = new Float32Array(gp.count);
    for (let i = 0; i < gp.count; i += 1) {
      weight[i] = clamp(gp.getX(i) / spec.length, 0, 1);
    }
    g.applyMatrix4(xf);
    g.computeVertexNormals();

    const base = new Float32Array(gp.array as Float32Array);
    const colors = new Float32Array(gp.count * 3);
    const col = new THREE.Color(spec.colorHex);
    const tipCol = new THREE.Color(0xff9c33);
    const tmp = new THREE.Color();
    for (let i = 0; i < gp.count; i += 1) {
      tmp.copy(col).lerp(tipCol, weight[i]! * 0.45);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    parts.push(g);
    meta.push({ base, weight, phase: spec.phase, startVert: cursor, count: gp.count });
    cursor += gp.count;
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Girihinda saffron flags');
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  if (merged.boundingSphere) merged.boundingSphere.radius += 0.5;

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.0,
    emissive: new THREE.Color(0x521d04),
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = 'girihinda_flags';
  mesh.castShadow = true;
  mesh.receiveShadow = false;

  const posAttr = merged.getAttribute('position') as THREE.BufferAttribute;

  const update = (t: number) => {
    const arr = posAttr.array as Float32Array;
    for (let m = 0; m < meta.length; m += 1) {
      const f = meta[m]!;
      for (let i = 0; i < f.count; i += 1) {
        const w = f.weight[i]!;
        const srcIdx = i * 3;
        const dstIdx = (f.startVert + i) * 3;
        const bx = f.base[srcIdx]!;
        const by = f.base[srcIdx + 1]!;
        const bz = f.base[srcIdx + 2]!;
        const wave = Math.sin(t * 4.4 - w * 4.2 + f.phase) * 0.16 * w;
        const lift = Math.cos(t * 3.1 - w * 2.8 + f.phase) * 0.045 * w;
        arr[dstIdx] = bx;
        arr[dstIdx + 1] = by + lift;
        arr[dstIdx + 2] = bz + wave;
      }
    }
    posAttr.needsUpdate = true;
  };

  return { mesh, update };
}

// --- 7. Circling Hill Birds (1 InstancedMesh) ---

interface BirdsAnim {
  mesh: THREE.InstancedMesh;
  update: (t: number) => void;
}

function buildCirclingBirds(): BirdsAnim {
  const pts = new Float32Array([
    0, 0, 0.16, -0.34, 0.06, -0.1, 0, 0, -0.06,
    0, 0, 0.16, 0, 0, -0.06, 0.34, 0.06, -0.1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xf4eee2,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });

  const count = 5;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'girihinda_birds';
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const specs = [
    { r: 4.6, y: 14.9, speed: 0.34, phase: 0.2 },
    { r: 5.2, y: 15.5, speed: 0.28, phase: 1.5 },
    { r: 3.9, y: 14.4, speed: 0.39, phase: 2.8 },
    { r: 5.7, y: 14.1, speed: 0.25, phase: 4.0 },
    { r: 4.3, y: 15.8, speed: 0.31, phase: 5.1 },
  ] as const;

  const update = (t: number) => {
    for (let i = 0; i < count; i += 1) {
      const s = specs[i]!;
      const a = t * s.speed + s.phase;
      const x = TEMPLE_CX + Math.cos(a) * s.r;
      const z = TEMPLE_CZ + Math.sin(a) * (s.r * 0.85);
      const y = s.y + Math.sin(t * 1.1 + s.phase) * 0.3;
      const flap = 0.88 + Math.sin(t * 8.5 + s.phase * 2) * 0.24;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0.08, -a, Math.sin(t * 1.5 + s.phase) * 0.14);
      dummy.scale.set(0.9, flap, 0.9);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0);
  return { mesh, update };
}

// --- 8. Subtle Shoreline Foam Ring Emerging at World Water y=-0.55 ---

function buildShoreFoamRing(): THREE.Mesh {
  const inner = 0.94;
  const outer = 1.07;
  const segs = 48;
  const positions: number[] = [];
  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const rx0 = 10.15;
    const rz0 = 8.15;
    const wobble0 = 0.052 * Math.sin(a0 * 3 + 0.3) + 0.038 * Math.cos(a0 * 5 - 0.8);
    const wobble1 = 0.052 * Math.sin(a1 * 3 + 0.3) + 0.038 * Math.cos(a1 * 5 - 0.8);
    const r0i = inner - wobble0 * 0.7;
    const r0o = outer - wobble0 * 0.7;
    const r1i = inner - wobble1 * 0.7;
    const r1o = outer - wobble1 * 0.7;

    positions.push(
      Math.cos(a0) * rx0 * r0i, WATER_Y + 0.03, Math.sin(a0) * rz0 * r0i,
      Math.cos(a0) * rx0 * r0o, WATER_Y + 0.03, Math.sin(a0) * rz0 * r0o,
      Math.cos(a1) * rx0 * r1o, WATER_Y + 0.03, Math.sin(a1) * rz0 * r1o,
      Math.cos(a0) * rx0 * r0i, WATER_Y + 0.03, Math.sin(a0) * rz0 * r0i,
      Math.cos(a1) * rx0 * r1o, WATER_Y + 0.03, Math.sin(a1) * rz0 * r1o,
      Math.cos(a1) * rx0 * r1i, WATER_Y + 0.03, Math.sin(a1) * rz0 * r1i,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.MeshBasicMaterial({
    color: 0xdff0ee,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'girihinda_shore_foam';
  return mesh;
}

/**
 * Builds a stylized miniature of Sheikhpura Girihinda Mountain matching the real
 * Baba Kameshwar Nath temple reference: broad terracotta-red central stairs with
 * white stripes & dense flanking green trees, low mint-and-red pillared veranda
 * with a central triangular gabled portico, and smaller orange & cream shrine peaks
 * behind.
 *
 * Total draw calls: 15 (well below the 30-draw budget).
 */
export function buildGirihinda(parent: THREE.Group): (t: number) => void {
  const rng = createRng(19847);

  const terrain = buildTerrainMesh(rng);
  const crags = buildRockCragsMesh(rng);
  const stairs = buildBroadRedStairs(rng);

  // Build white trim & temple parts together so white veranda accents merge cleanly into 1 draw!
  const whiteExtra: THREE.BufferGeometry[] = [];
  const temple = buildTempleComplex(rng, whiteExtra, stairs.metalRailParts);

  // Merge temple white accents into the existing white trim geometry cleanly.
  const whiteGeos: THREE.BufferGeometry[] = [
    stairs.whiteTrimMesh.geometry.clone(),
    ...whiteExtra,
  ];
  stairs.whiteTrimMesh.geometry.dispose();
  const mergedWhite = mergeGeometries(whiteGeos, false);
  for (const wg of whiteGeos) wg.dispose();
  if (!mergedWhite) {
    throw new Error('Failed to merge Girihinda white trim');
  }
  mergedWhite.computeBoundingBox();
  mergedWhite.computeBoundingSphere();
  stairs.whiteTrimMesh.geometry = mergedWhite;

  const foliage = buildFoliage(rng);
  const flags = buildFlutteringFlags(temple.flagSpecs);
  const birds = buildCirclingBirds();
  const foam = buildShoreFoamRing();
  const foamMat = foam.material as THREE.MeshBasicMaterial;
  const diyaMat = temple.diyaGlowMesh.material as THREE.MeshBasicMaterial;

  parent.add(
    terrain,
    crags,
    stairs.redStairsMesh,
    stairs.whiteTrimMesh,
    temple.mintMesh,
    temple.redMesh,
    temple.shrinesMesh,
    temple.metalMesh,
    temple.diyaGlowMesh,
    foliage.trunks,
    foliage.crowns,
    foliage.scrub,
    flags.mesh,
    birds.mesh,
    foam,
  );

  flags.update(0);

  return (t: number) => {
    flags.update(t);
    birds.update(t);
    const pulse = 1 + Math.sin(t * 1.15) * 0.014;
    foam.scale.set(pulse, 1, pulse);
    foamMat.opacity = 0.2 + Math.sin(t * 1.15 + 0.6) * 0.05;
    const flicker = 0.78 + Math.sin(t * 9.3) * 0.14 + Math.sin(t * 15.7) * 0.08;
    diyaMat.opacity = clamp(flicker, 0.52, 1.0);
  };
}
