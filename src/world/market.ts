import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A bustling riverside market on a small organic rocky island.
 *
 * Style: handcrafted miniature Bihar toy landscape at golden hour — warm
 * sandstone plinth, striped cloth canopies, heaps of marigolds and fruit,
 * a wooden cart, a chai stall and little people. Everything is vertex
 * coloured (no textures, no lights) and merged/instanced into <25 draws.
 *
 * Coordinates: island centred on local origin, x radius 10, z radius 8,
 * rocky skirt descending from flat y=0 through water y=-0.55 to y=-2.
 * Camera looks from +Y +Z with a slight +X bias, so the front is +Z.
 */

const PLINTH_TOP = 0.34;

const C = {
  // Warm sandstone plinth / carved stone
  stoneTop: 0xd8bf9a,
  stoneMid: 0xc49a6d,
  stoneWarm: 0xbb8a5e,
  stoneEdge: 0xa9784f,
  stoneDark: 0x8f6242,
  stoneShadow: 0x744c35,
  // Earth & rock
  rockWarm: 0x9c7a5c,
  rockGrey: 0x8b7a68,
  rockDark: 0x6a5748,
  wetBank: 0x8a5f45,
  wetDeep: 0x5b4234,
  riverBed: 0x33494a,
  sandWet: 0xa8825d,
  // Cloth (muted natural)
  ivory: 0xe6d6b8,
  ivoryWarm: 0xdcc4a0,
  terracotta: 0xb4644a,
  terracottaDeep: 0x974b38,
  teal: 0x2f6a67,
  tealDeep: 0x1f4d4d,
  tealLight: 0x5d938c,
  indigo: 0x3c4a63,
  maroon: 0x7c3a34,
  // Wood, bamboo, clay, brass
  wood: 0x7d5334,
  woodLight: 0xa3754a,
  woodDark: 0x54341f,
  bamboo: 0xb79357,
  bambooDark: 0x8c6c3c,
  rope: 0xb59a70,
  clay: 0x9c5434,
  clayLight: 0xb96b44,
  brass: 0xc9a052,
  brassLight: 0xe0bd74,
  // Produce
  marigold: 0xe08a2c,
  marigoldGold: 0xefac3f,
  marigoldDeep: 0xc96a20,
  mango: 0xd9a331,
  mangoGreen: 0xa6a044,
  guava: 0xb9b25c,
  banana: 0xd9c162,
  lime: 0x8f9a45,
  leaf: 0x5b7040,
  leafDeep: 0x445531,
  // People
  skin: 0xa8714b,
  skinDeep: 0x8c5b3a,
  hair: 0x2c2320,
  dhoti: 0xe3d8c0,
  kurtaTeal: 0x356f6b,
  kurtaSaffron: 0xc27a34,
  sariRose: 0xb35a5f,
  sariTeal: 0x2f6b6a,
  sariIvory: 0xdcc9a6,
  // Emissive only (no lights in scene)
  lampGlow: 0xffc36a,
  stoveGlow: 0xe07a3a,
} as const;

/** Deterministic PRNG so the miniature is identical on every load. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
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
  return a * (1 - ux) * (1 - uz) + b * ux * (1 - uz) + c * (1 - ux) * uz + d * ux * uz;
}

function fbm(x: number, z: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let fx = x;
  let fz = z;
  for (let i = 0; i < octaves; i++) {
    sum += noise2D(fx, fz) * amp;
    fx *= 2.03;
    fz *= 1.97;
    amp *= 0.5;
  }
  return sum;
}

type MatKey = 'solid' | 'cloth' | 'glow' | 'steam';

interface MarketMaterials {
  solid: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  glow: THREE.MeshStandardMaterial;
  steam: THREE.MeshBasicMaterial;
}

function createMaterials(): MarketMaterials {
  return {
    solid: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
    }),
    cloth: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    glow: new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color(C.lampGlow),
      emissiveIntensity: 1.35,
      roughness: 0.45,
      metalness: 0.0,
      toneMapped: false,
    }),
    steam: new THREE.MeshBasicMaterial({
      color: 0xefe6d6,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      toneMapped: false,
    }),
  };
}

const _tmpColor = new THREE.Color();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3(1, 1, 1);

function composeMatrix(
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
  _tmpPos.set(x, y, z);
  _tmpEuler.set(rx, ry, rz);
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpScale.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale);
}

/** Paints a per-vertex colour with gentle hand-painted tonal jitter. */
function paintGeometry(
  geo: THREE.BufferGeometry,
  hex: number,
  jitter = 0.05,
  seed = 0,
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  _tmpColor.setHex(hex);
  const r = _tmpColor.r;
  const g = _tmpColor.g;
  const b = _tmpColor.b;
  for (let i = 0; i < count; i++) {
    const n =
      hash2(pos.getX(i) * 7.3 + seed, pos.getZ(i) * 5.7 + pos.getY(i) * 3.1) - 0.5;
    const f = 1 + n * jitter * 2;
    colors[i * 3] = Math.min(1, r * f);
    colors[i * 3 + 1] = Math.min(1, g * f);
    colors[i * 3 + 2] = Math.min(1, b * f);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Buckets geometry by material key, bakes transforms + vertex colours,
 * then merges each bucket into exactly one mesh (one draw call per key).
 */
class MarketBuilder {
  private readonly buckets = new Map<MatKey, THREE.BufferGeometry[]>();

  add(
    key: MatKey,
    raw: THREE.BufferGeometry,
    hex: number,
    matrix?: THREE.Matrix4,
    jitter = 0.05,
    seed = 0,
  ): void {
    const geo = raw.index ? raw.toNonIndexed() : raw;
    if (geo !== raw) raw.dispose();
    if (matrix) geo.applyMatrix4(matrix);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') {
        geo.deleteAttribute(name);
      }
    }
    paintGeometry(geo, hex, jitter, seed);
    let list = this.buckets.get(key);
    if (!list) {
      list = [];
      this.buckets.set(key, list);
    }
    list.push(geo);
  }

  /** Adds geometry whose vertex colours are already baked (e.g. a little person). */
  addColored(key: MatKey, raw: THREE.BufferGeometry, matrix?: THREE.Matrix4): void {
    const geo = raw.index ? raw.toNonIndexed() : raw;
    if (geo !== raw) raw.dispose();
    if (matrix) geo.applyMatrix4(matrix);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') {
        geo.deleteAttribute(name);
      }
    }
    if (!geo.getAttribute('color')) paintGeometry(geo, 0xffffff, 0, 0);
    let list = this.buckets.get(key);
    if (!list) {
      list = [];
      this.buckets.set(key, list);
    }
    list.push(geo);
  }

  flush(parent: THREE.Group, mats: MarketMaterials, prefix: string): number {
    let draws = 0;
    for (const [key, list] of this.buckets.entries()) {
      if (list.length === 0) continue;
      const merged =
        list.length === 1 ? list[0]! : mergeGeometries(list, false);
      if (merged) {
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mats[key]);
        mesh.name = prefix + '-' + key + '-' + draws;
        mesh.castShadow = key !== 'steam';
        mesh.receiveShadow = key !== 'steam';
        if (key === 'steam') mesh.renderOrder = 2;
        parent.add(mesh);
        draws++;
      }
      if (list.length > 1) {
        for (const g of list) g.dispose();
      }
    }
    this.buckets.clear();
    return draws;
  }
}

/** Organic rocky island: flat sandstone crown, rocky skirt sinking to y=-2. */
function buildIslandGeometry(rng: () => number): THREE.BufferGeometry {
  const rings = 30;
  const segs = 112;
  const rx = 10;
  const rz = 8;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cTopA = new THREE.Color(C.stoneTop);
  const cTopB = new THREE.Color(C.stoneMid);
  const cTopC = new THREE.Color(C.stoneWarm);
  const cSand = new THREE.Color(C.sandWet);
  const cBank = new THREE.Color(C.wetBank);
  const cDeep = new THREE.Color(C.wetDeep);
  const cBed = new THREE.Color(C.riverBed);
  const mix = new THREE.Color();

  const edgeWobble = (a: number): number =>
    1 +
    Math.sin(a * 3 + 1.7) * 0.05 +
    Math.sin(a * 5 - 0.9) * 0.035 +
    Math.sin(a * 7 + 2.2) * 0.025 +
    Math.sin(a * 11 + 0.4) * 0.014;

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const wob = edgeWobble(a);
      const x = Math.cos(a) * rx * t * wob;
      const z = Math.sin(a) * rz * t * wob;

      let y: number;
      if (t <= 0.74) {
        y = 0;
      } else if (t <= 0.9) {
        y = -0.6 * smoothstep(0.74, 0.9, t);
      } else {
        y = -0.6 - 1.45 * smoothstep(0.9, 1.0, t);
      }
      // Rugged rock relief only outside the flat market plateau.
      const rugged = smoothstep(0.7, 0.8, t) * (1 - smoothstep(0.93, 1.0, t));
      if (rugged > 0) {
        const bump = fbm(x * 0.55 + 11.3, z * 0.55 - 4.1, 3);
        y += (bump - 0.5) * 0.42 * rugged;
        y += Math.sin(a * 9 + t * 14) * 0.05 * rugged;
      }
      y += (rng() - 0.5) * 0.012;

      positions.push(x, y, z);

      // Colour by height: dry sandstone crown -> wet sand -> terracotta bank -> river bed.
      const n = fbm(x * 0.3 + 5.1, z * 0.3 + 8.7, 2);
      mix.copy(cTopA).lerp(cTopB, n);
      mix.lerp(cTopC, smoothstep(0.55, 0.8, fbm(x * 0.9 - 2.2, z * 0.9 + 3.3, 2)) * 0.55);
      if (y < -0.04) mix.lerp(cSand, smoothstep(-0.04, -0.28, y));
      if (y < -0.3) mix.lerp(cBank, smoothstep(-0.3, -0.62, y));
      if (y < -0.62) mix.lerp(cDeep, smoothstep(-0.62, -1.1, y));
      if (y < -1.1) mix.lerp(cBed, smoothstep(-1.1, -1.7, y));
      const shade = 0.94 + hash2(x * 4.1, z * 3.7) * 0.1;
      colors.push(mix.r * shade, mix.g * shade, mix.b * shade);
    }
  }

  const stride = segs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Scattered low boulders hugging the shoreline. */
function addShoreRocks(b: MarketBuilder, rng: () => number): void {
  const rockColors = [C.rockWarm, C.rockGrey, C.rockDark, C.stoneEdge];
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const t = 0.76 + rng() * 0.19;
    const x = Math.cos(a) * 10 * t;
    const z = Math.sin(a) * 8 * t;
    const baseY = t <= 0.9 ? -0.6 * smoothstep(0.74, 0.9, t) : -0.6 - 1.45 * smoothstep(0.9, 1.0, t);
    const s = 0.18 + rng() * 0.34;
    const geo = new THREE.DodecahedronGeometry(s, 0);
    geo.scale(1 + rng() * 0.5, 0.55 + rng() * 0.35, 1 + rng() * 0.5);
    b.add(
      'solid',
      geo,
      rockColors[Math.floor(rng() * rockColors.length)] ?? C.rockGrey,
      composeMatrix(x, baseY + s * 0.28, z, rng() * 0.5, rng() * Math.PI, rng() * 0.4),
      0.09,
      i,
    );
  }
  // A few boulders poking up just inside the plateau rim for silhouette interest.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.5;
    const x = Math.cos(a) * 8.7;
    const z = Math.sin(a) * 6.9;
    const s = 0.22 + rng() * 0.2;
    const geo = new THREE.DodecahedronGeometry(s, 0);
    geo.scale(1.2, 0.6, 1);
    b.add('solid', geo, C.rockGrey, composeMatrix(x, -0.06, z, 0.2, rng() * 3, 0.15), 0.1, 100 + i);
  }
}

/** Stepped warm sandstone plinth with carved edge mouldings and slab joints. */
function addPlinth(b: MarketBuilder): void {
  // Two stepped tiers.
  b.add('solid', new THREE.BoxGeometry(13.8, 0.16, 10.2), C.stoneEdge, composeMatrix(0, 0.08, 0), 0.05, 11);
  b.add('solid', new THREE.BoxGeometry(13.1, 0.2, 9.55), C.stoneWarm, composeMatrix(0, 0.24, 0), 0.05, 12);
  b.add('solid', new THREE.BoxGeometry(12.85, 0.06, 9.3), C.stoneMid, composeMatrix(0, 0.33, 0), 0.04, 13);

  // Carved moulding bands wrapping the upper tier.
  const bandY = 0.2;
  for (const [w, d, x, z] of [
    [13.2, 0.12, 0, 4.8],
    [13.2, 0.12, 0, -4.8],
    [0.12, 9.65, 6.55, 0],
    [0.12, 9.65, -6.55, 0],
  ] as Array<[number, number, number, number]>) {
    b.add('solid', new THREE.BoxGeometry(w, 0.1, d), C.stoneDark, composeMatrix(x, bandY, z), 0.05, 14);
  }

  // Paving slabs on the top surface with visible joints.
  const rng = makeRng(4242);
  const rows = 4;
  const cols = 6;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const w = 12.5 / cols - 0.09;
      const d = 9.0 / rows - 0.09;
      const x = -6.25 + (c + 0.5) * (12.5 / cols);
      const z = -4.5 + (r + 0.5) * (9.0 / rows);
      const tone = rng() > 0.62 ? C.stoneTop : C.stoneMid;
      b.add(
        'solid',
        new THREE.BoxGeometry(w, 0.035, d),
        tone,
        composeMatrix(x, PLINTH_TOP + 0.012, z, 0, (rng() - 0.5) * 0.01, 0),
        0.05,
        r * 10 + c,
      );
    }
  }
  // Worn ochre wash near the busiest aisle.
  b.add(
    'solid',
    new THREE.BoxGeometry(3.4, 0.012, 8.2),
    C.stoneWarm,
    composeMatrix(0.1, PLINTH_TOP + 0.032, 0.2),
    0.08,
    77,
  );
  // Tiny carved elephant-foot corner blocks (intentional Bihari detail).
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.add(
        'solid',
        new THREE.BoxGeometry(0.42, 0.1, 0.42),
        C.stoneDark,
        composeMatrix(sx * 6.25, PLINTH_TOP + 0.02, sz * 4.35, 0, 0.2, 0),
        0.05,
        90,
      );
    }
  }
}


interface ProduceSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  ry: number;
}

/** Domes of marigold blossom heads, mangoes, guavas or limes on trays. */
function addHeap(
  list: ProduceSpec[],
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  count: number,
  colors: readonly number[],
  rng: () => number,
  size: number,
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * radius;
    const hFrac = 1 - (r / radius) * (r / radius);
    const py = y + rng() * height * hFrac;
    const s = size * (0.8 + rng() * 0.45);
    list.push({
      x: x + Math.cos(a) * r,
      y: py,
      z: z + Math.sin(a) * r,
      sx: s,
      sy: s * (0.82 + rng() * 0.3),
      sz: s,
      color: colors[Math.floor(rng() * colors.length)] ?? colors[0] ?? C.marigold,
      ry: rng() * Math.PI * 2,
    });
  }
}

/** Sagging marigold garland strung between two points. */
function addGarland(
  list: ProduceSpec[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  sag: number,
  count: number,
  colorA: number,
  colorB: number,
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const y = y0 + (y1 - y0) * t - 4 * sag * t * (1 - t);
    list.push({
      x,
      y,
      z,
      sx: 0.085,
      sy: 0.075,
      sz: 0.085,
      color: i % 2 === 0 ? colorA : colorB,
      ry: i * 0.9,
    });
  }
}

/** A striped cloth market canopy on four bamboo poles with a scalloped valance. */
function addCanopy(
  b: MarketBuilder,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  topY: number,
  stripes: number,
  colA: number,
  colB: number,
  seed: number,
): void {
  const legX = width * 0.5 - 0.14;
  const legZ = depth * 0.5 - 0.14;
  // Bamboo poles with rope lashings.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = cx + sx * legX;
      const pz = cz + sz * legZ;
      b.add(
        'solid',
        new THREE.CylinderGeometry(0.045, 0.055, topY, 7),
        C.bamboo,
        composeMatrix(px, topY * 0.5, pz, 0, 0, sx * 0.012),
        0.07,
        seed,
      );
      b.add(
        'solid',
        new THREE.CylinderGeometry(0.062, 0.062, 0.07, 8),
        C.rope,
        composeMatrix(px, topY - 0.16, pz),
        0.05,
        seed + 1,
      );
    }
  }
  // Cross beams under the cloth.
  for (const sz of [-1, 1]) {
    b.add(
      'solid',
      new THREE.BoxGeometry(width - 0.16, 0.055, 0.055),
      C.bambooDark,
      composeMatrix(cx, topY - 0.06, cz + sz * legZ),
      0.05,
      seed + 2,
    );
  }

  // Cloth: stripes running front-to-back, gently arched across the width and
  // sloping down towards the shopper side (+Z).
  const stripeW = width / stripes;
  for (let s = 0; s < stripes; s++) {
    const u = (s + 0.5) / stripes;
    const x = cx - width * 0.5 + (s + 0.5) * stripeW;
    const arch = Math.sin(Math.PI * u) * 0.075;
    const col = s % 2 === 0 ? colA : colB;
    b.add(
      'cloth',
      new THREE.BoxGeometry(stripeW * 1.015, 0.028, depth),
      col,
      composeMatrix(x, topY + arch - 0.03, cz, 0.07, 0, 0),
      0.045,
      seed + s,
    );
  }
  // Scalloped valance along the front edge.
  const drops = Math.max(6, Math.round(width / 0.34));
  for (let d = 0; d < drops; d++) {
    const x = cx - width * 0.5 + ((d + 0.5) / drops) * width;
    const col = d % 2 === 0 ? colB : colA;
    b.add(
      'cloth',
      new THREE.BoxGeometry(width / drops * 0.92, 0.19, 0.02),
      col,
      composeMatrix(x, topY - 0.1, cz + depth * 0.5 + 0.01, 0.16, 0, 0),
      0.05,
      seed + 20 + d,
    );
  }
}

/** Festive bunting of small triangular cloth flags across the market aisle. */
function addBunting(
  b: MarketBuilder,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  flags: number,
  seed: number,
): void {
  const colors = [C.terracotta, C.teal, C.ivory, C.marigold, C.indigo];
  // Poles.
  for (const [px, pz] of [[x0, z0], [x1, z1]] as Array<[number, number]>) {
    b.add(
      'solid',
      new THREE.CylinderGeometry(0.035, 0.045, y + 0.3, 6),
      C.bambooDark,
      composeMatrix(px, (y + 0.3) * 0.5, pz),
      0.06,
      seed,
    );
  }
  const sag = 0.28;
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const fy = y - 4 * sag * t * (1 - t);
    const geo = new THREE.ConeGeometry(0.11, 0.26, 3);
    geo.rotateX(Math.PI);
    b.add(
      'cloth',
      geo,
      colors[i % colors.length] ?? C.terracotta,
      composeMatrix(x, fy - 0.13, z, 0.06, 0, (i % 2 === 0 ? 1 : -1) * 0.08),
      0.05,
      seed + i,
    );
  }
}


/** Painted two-wheel bullock cart (parked, loaded with sacks and fruit). */
function addCart(b: MarketBuilder, produce: ProduceSpec[], rng: () => number): void {
  const cx = -1.9;
  const cz = 3.35;
  const bedY = 0.94;
  // Bed and rails.
  b.add('solid', new THREE.BoxGeometry(2.55, 0.13, 1.3), C.wood, composeMatrix(cx, bedY, cz), 0.06, 201);
  for (const sz of [-1, 1]) {
    b.add('solid', new THREE.BoxGeometry(2.55, 0.22, 0.07), C.woodLight, composeMatrix(cx, bedY + 0.17, cz + sz * 0.62), 0.06, 202);
  }
  for (const sx of [-1, 1]) {
    b.add('solid', new THREE.BoxGeometry(0.07, 0.22, 1.3), C.woodLight, composeMatrix(cx + sx * 1.24, bedY + 0.17, cz), 0.06, 203);
  }
  // Axle, wheels with spokes and iron rim.
  b.add('solid', new THREE.CylinderGeometry(0.055, 0.055, 1.66, 8), C.woodDark, composeMatrix(cx, 0.58, cz, Math.PI * 0.5, 0, 0), 0.05, 204);
  for (const sz of [-1, 1]) {
    const wz = cz + sz * 0.83;
    b.add('solid', new THREE.TorusGeometry(0.55, 0.055, 6, 18), C.woodDark, composeMatrix(cx, 0.58, wz, 0, Math.PI * 0.5, 0), 0.05, 205);
    b.add('solid', new THREE.TorusGeometry(0.51, 0.022, 4, 18), C.stoneShadow, composeMatrix(cx, 0.58, wz, 0, Math.PI * 0.5, 0), 0.04, 206);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI;
      b.add(
        'solid',
        new THREE.BoxGeometry(0.055, 1.0, 0.04),
        C.woodLight,
        composeMatrix(cx, 0.58, wz, 0, Math.PI * 0.5, a),
        0.05,
        207 + s,
      );
    }
    b.add('solid', new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8), C.woodDark, composeMatrix(cx, 0.58, wz, Math.PI * 0.5, 0, 0), 0.05, 213);
  }
  // Twin bamboo shafts reaching forward.
  for (const sz of [-1, 1]) {
    b.add(
      'solid',
      new THREE.CylinderGeometry(0.035, 0.045, 1.9, 6),
      C.bamboo,
      composeMatrix(cx + 2.05, bedY - 0.28, cz + sz * 0.44, 0, 0, Math.PI * 0.5 - 0.1),
      0.07,
      214,
    );
  }
  // Sacks of grain in the bed.
  const sackSpots: Array<[number, number, number, number]> = [
    [-0.62, 0, 0.06, 1.0],
    [0.05, 0, -0.12, 1.08],
    [0.68, 0, 0.1, 0.94],
    [0.02, 0.3, 0.02, 0.9],
  ];
  for (let i = 0; i < sackSpots.length; i++) {
    const [ox, oy, oz, s] = sackSpots[i]!;
    const geo = new THREE.CylinderGeometry(0.19 * s, 0.24 * s, 0.42 * s, 9);
    geo.scale(1, 1, 0.82);
    b.add('solid', geo, C.ivoryWarm, composeMatrix(cx + ox, bedY + 0.27 + oy, cz + oz, 0, rng() * 2, (rng() - 0.5) * 0.12), 0.09, 220 + i);
    b.add('solid', new THREE.TorusGeometry(0.15 * s, 0.022, 4, 10), C.rope, composeMatrix(cx + ox, bedY + 0.47 + oy, cz + oz, Math.PI * 0.5, 0, 0), 0.05, 224 + i);
  }
  // Open basket of mangoes riding up front.
  b.add('solid', new THREE.CylinderGeometry(0.34, 0.27, 0.2, 12), C.bamboo, composeMatrix(cx + 0.95, bedY + 0.18, cz + 0.34), 0.06, 229);
  addHeap(produce, cx + 0.95, bedY + 0.3, cz + 0.34, 0.26, 0.16, 26, [C.mango, C.mangoGreen, C.banana], rng, 0.085);
}

/** Little chai stall: counter, kettle, glasses, stove glow and a bench. */
function addTeaStall(b: MarketBuilder, produce: ProduceSpec[], rng: () => number): void {
  const cx = 4.55;
  const cz = -3.25;
  const counterY = 1.0;
  // Counter top and legs.
  b.add('solid', new THREE.BoxGeometry(2.3, 0.09, 0.85), C.woodLight, composeMatrix(cx, counterY, cz), 0.06, 301);
  b.add('solid', new THREE.BoxGeometry(2.3, 0.36, 0.06), C.teal, composeMatrix(cx, counterY - 0.22, cz + 0.4), 0.05, 302);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.add('solid', new THREE.CylinderGeometry(0.045, 0.05, counterY - 0.05, 6), C.woodDark, composeMatrix(cx + sx * 1.02, (counterY - 0.05) * 0.5, cz + sz * 0.32), 0.05, 303);
    }
  }
  // Back shelf with jars.
  b.add('solid', new THREE.BoxGeometry(2.2, 0.07, 0.32), C.wood, composeMatrix(cx, 1.62, cz - 0.55), 0.06, 304);
  for (let i = 0; i < 5; i++) {
    const jx = cx - 0.86 + i * 0.43;
    b.add('solid', new THREE.CylinderGeometry(0.09, 0.1, 0.24, 8), C.ivory, composeMatrix(jx, 1.78, cz - 0.55), 0.05, 305 + i);
    b.add('solid', new THREE.CylinderGeometry(0.07, 0.07, 0.03, 8), C.terracotta, composeMatrix(jx, 1.91, cz - 0.55), 0.05, 310 + i);
  }
  // Hanging cups on hooks.
  for (let i = 0; i < 4; i++) {
    b.add('solid', new THREE.CylinderGeometry(0.055, 0.04, 0.1, 7), C.ivory, composeMatrix(cx - 0.6 + i * 0.38, 1.36, cz - 0.45), 0.04, 314 + i);
  }
  // Brass kettle and stacked glasses.
  b.add(
    'solid',
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0),
        new THREE.Vector2(0.15, 0.02),
        new THREE.Vector2(0.19, 0.14),
        new THREE.Vector2(0.12, 0.3),
        new THREE.Vector2(0.05, 0.38),
      ],
      12,
    ),
    C.brass,
    composeMatrix(cx - 0.55, counterY + 0.05, cz + 0.02),
    0.08,
    320,
  );
  b.add('solid', new THREE.CylinderGeometry(0.016, 0.016, 0.2, 5), C.brass, composeMatrix(cx - 0.36, counterY + 0.22, cz + 0.02, 0, 0, 0.7), 0.05, 321);
  for (let i = 0; i < 6; i++) {
    b.add('solid', new THREE.CylinderGeometry(0.042, 0.036, 0.075, 6), C.ivory, composeMatrix(cx + 0.55, counterY + 0.09 + i * 0.078, cz + 0.1), 0.04, 322 + i);
  }
  // Clay stove with a warm glowing mouth.
  b.add('solid', new THREE.CylinderGeometry(0.24, 0.3, 0.42, 10), C.clay, composeMatrix(cx + 0.12, 0.55, cz - 0.18), 0.07, 330);
  b.add('glow', new THREE.CylinderGeometry(0.11, 0.11, 0.02, 8), C.stoveGlow, composeMatrix(cx + 0.12, 0.5, cz + 0.09, Math.PI * 0.5, 0, 0), 0.02, 331);
  b.add('solid', new THREE.CylinderGeometry(0.18, 0.2, 0.2, 10), C.brass, composeMatrix(cx + 0.12, 0.82, cz - 0.18), 0.07, 332);
  // Low bench in front for customers.
  b.add('solid', new THREE.BoxGeometry(1.9, 0.07, 0.34), C.wood, composeMatrix(cx + 0.1, 0.5, cz + 1.0), 0.06, 333);
  for (const sx of [-1, 1]) {
    b.add('solid', new THREE.BoxGeometry(0.1, 0.44, 0.3), C.woodDark, composeMatrix(cx + 0.1 + sx * 0.8, 0.22, cz + 1.0), 0.05, 334);
  }
  // Striped awning above the stall (cloth bucket via builder).
  for (let s = 0; s < 5; s++) {
    b.add(
      'cloth',
      new THREE.BoxGeometry(0.47, 0.026, 1.5),
      s % 2 === 0 ? C.teal : C.ivory,
      composeMatrix(cx - 0.94 + s * 0.47, 2.22 + Math.sin((s + 0.5) / 5 * Math.PI) * 0.05, cz - 0.1, 0.12, 0, 0),
      0.05,
      340 + s,
    );
  }
  for (const sx of [-1, 1]) {
    b.add('solid', new THREE.CylinderGeometry(0.04, 0.05, 2.3, 6), C.bamboo, composeMatrix(cx + sx * 1.1, 1.15, cz + 0.55), 0.06, 346);
  }
  // Tray of snacks.
  b.add('solid', new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), C.brass, composeMatrix(cx + 0.55, counterY + 0.055, cz - 0.16), 0.05, 347);
  addHeap(produce, cx + 0.55, counterY + 0.09, cz - 0.16, 0.2, 0.08, 12, [C.banana, C.mangoGreen], rng, 0.07);
}


/** Terracotta bowls, brass pots, grain sacks, crates, spice bowls and lamps. */
function addMarketGoods(b: MarketBuilder, produce: ProduceSpec[], rng: () => number): void {
  // Stacked terracotta pots beside a canopy leg.
  const potSpots: Array<[number, number, number, number]> = [
    [-5.85, 0, -1.9, 1],
    [-5.5, 0, -2.4, 0.85],
    [-5.85, 0.36, -1.9, 0.78],
    [5.9, 0, 1.9, 0.95],
    [5.55, 0, 2.35, 0.8],
  ];
  for (let i = 0; i < potSpots.length; i++) {
    const [px, py, pz, s] = potSpots[i]!;
    b.add(
      'solid',
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.03, 0),
          new THREE.Vector2(0.19, 0.02),
          new THREE.Vector2(0.27, 0.16),
          new THREE.Vector2(0.22, 0.34),
          new THREE.Vector2(0.12, 0.4),
          new THREE.Vector2(0.13, 0.44),
        ],
        12,
      ),
      i % 2 === 0 ? C.clay : C.clayLight,
      composeMatrix(px, PLINTH_TOP + py, pz, 0, rng() * 3, 0, s, s, s),
      0.07,
      401 + i,
    );
  }
  // Brass water pots catching the light.
  for (const [px, pz, s] of [[-3.05, 0.15, 0.85], [3.0, 0.9, 0.75]] as Array<[number, number, number]>) {
    b.add(
      'solid',
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.02, 0),
          new THREE.Vector2(0.16, 0.02),
          new THREE.Vector2(0.23, 0.18),
          new THREE.Vector2(0.13, 0.36),
          new THREE.Vector2(0.1, 0.42),
        ],
        12,
      ),
      C.brass,
      composeMatrix(px, PLINTH_TOP, pz, 0, 0, 0, s, s, s),
      0.08,
      410,
    );
  }
  // Grain sacks leaning against the plinth.
  const sacks: Array<[number, number, number, number]> = [
    [5.35, -0.15, 0.9, 1],
    [5.05, -0.15, 0.35, 0.9],
    [-5.6, 0.45, 0.75, 1.05],
  ];
  for (let i = 0; i < sacks.length; i++) {
    const [sx, sz, rot, s] = sacks[i]!;
    const geo = new THREE.CylinderGeometry(0.2 * s, 0.26 * s, 0.46 * s, 9);
    geo.scale(1, 1, 0.85);
    b.add('solid', geo, C.ivoryWarm, composeMatrix(sx, PLINTH_TOP + 0.23 * s, sz, 0, rot, 0.06), 0.09, 420 + i);
    b.add('solid', new THREE.TorusGeometry(0.16 * s, 0.022, 4, 9), C.rope, composeMatrix(sx, PLINTH_TOP + 0.42 * s, sz, Math.PI * 0.5, 0, 0), 0.05, 424 + i);
  }
  // Wooden crates of guavas and limes.
  for (const [cx, cz, rot] of [[-5.2, 3.5, 0.15], [-4.35, 3.9, -0.1]] as Array<[number, number, number]>) {
    b.add('solid', new THREE.BoxGeometry(0.85, 0.3, 0.62), C.woodLight, composeMatrix(cx, PLINTH_TOP + 0.15, cz, 0, rot, 0), 0.07, 430);
    for (const sz of [-1, 1]) {
      b.add('solid', new THREE.BoxGeometry(0.87, 0.05, 0.05), C.woodDark, composeMatrix(cx, PLINTH_TOP + 0.3, cz + sz * 0.29, 0, rot, 0), 0.05, 431);
    }
    addHeap(produce, cx, PLINTH_TOP + 0.3, cz, 0.3, 0.16, 22, [C.guava, C.lime, C.mangoGreen], rng, 0.08);
  }
  // Spice bowls in a row on a low stone ledge.
  b.add('solid', new THREE.BoxGeometry(1.9, 0.16, 0.4), C.stoneMid, composeMatrix(-2.95, PLINTH_TOP + 0.08, -3.55), 0.05, 440);
  const spiceColors = [C.marigoldDeep, C.mango, C.terracotta, C.lime, C.ivory];
  for (let i = 0; i < 5; i++) {
    const sx = -3.75 + i * 0.38;
    b.add('solid', new THREE.CylinderGeometry(0.13, 0.1, 0.09, 9), C.brass, composeMatrix(sx, PLINTH_TOP + 0.2, -3.55), 0.05, 441 + i);
    b.add('solid', new THREE.CylinderGeometry(0.115, 0.115, 0.03, 9), spiceColors[i] ?? C.mango, composeMatrix(sx, PLINTH_TOP + 0.25, -3.55), 0.04, 446 + i);
  }
  // Hanging brass lamps under the canopy eaves (emissive, no scene lights).
  const lampSpots: Array<[number, number, number]> = [
    [-4.3, 2.18, 2.3],
    [4.2, 2.18, 2.25],
    [-4.25, 2.18, -2.25],
    [4.25, 2.18, -2.3],
  ];
  for (let i = 0; i < lampSpots.length; i++) {
    const [lx, ly, lz] = lampSpots[i]!;
    b.add('solid', new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4), C.rope, composeMatrix(lx, ly - 0.11, lz), 0.02, 450 + i);
    b.add('solid', new THREE.CylinderGeometry(0.075, 0.055, 0.1, 8), C.brass, composeMatrix(lx, ly - 0.26, lz), 0.05, 454 + i);
    b.add('glow', new THREE.ConeGeometry(0.045, 0.11, 5), C.lampGlow, composeMatrix(lx, ly - 0.17, lz), 0.02, 458 + i);
  }
}

/** Front stone landing steps from the plinth down into the river. */
function addLanding(b: MarketBuilder): void {
  const steps: Array<[number, number, number]> = [
    [5.35, 0.26, 0.32],
    [5.95, 0.14, 0.3],
    [6.5, 0.0, 0.28],
    [6.98, -0.2, 0.26],
    [7.4, -0.42, 0.24],
  ];
  for (let i = 0; i < steps.length; i++) {
    const [sz, sy, sh] = steps[i]!;
    b.add('solid', new THREE.BoxGeometry(2.5, sh, 0.62), i % 2 === 0 ? C.stoneWarm : C.stoneMid, composeMatrix(0.2, sy - sh * 0.5 + 0.02, sz), 0.07, 470 + i);
  }
  // Landing platform posts with rope loops at the waterline.
  for (const sx of [-1, 1]) {
    b.add('solid', new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), C.woodDark, composeMatrix(0.2 + sx * 1.05, -0.15, 7.55), 0.06, 476);
    b.add('solid', new THREE.TorusGeometry(0.07, 0.018, 4, 8), C.rope, composeMatrix(0.2 + sx * 1.05, 0.24, 7.55, Math.PI * 0.5, 0, 0), 0.05, 478);
  }
}

/** Small tulsi shrine tucked into the rear corner for a lived-in feel. */
function addTulsiShrine(b: MarketBuilder, _rng: () => number): void {
  const x = -5.55;
  const z = -3.6;
  b.add('solid', new THREE.BoxGeometry(0.8, 0.5, 0.8), C.stoneDark, composeMatrix(x, PLINTH_TOP + 0.25, z), 0.06, 490);
  b.add('solid', new THREE.BoxGeometry(0.86, 0.08, 0.86), C.stoneTop, composeMatrix(x, PLINTH_TOP + 0.53, z), 0.05, 491);
  b.add('solid', new THREE.CylinderGeometry(0.2, 0.26, 0.26, 10), C.clay, composeMatrix(x, PLINTH_TOP + 0.7, z), 0.06, 492);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add(
      'solid',
      new THREE.ConeGeometry(0.12, 0.3, 4),
      C.leaf,
      composeMatrix(x + Math.cos(a) * 0.14, PLINTH_TOP + 0.95, z + Math.sin(a) * 0.14, 0.4 * Math.cos(a), a, 0.4 * Math.sin(a)),
      0.09,
      493 + i,
    );
  }
  b.add('solid', new THREE.SphereGeometry(0.1, 8, 6), C.leafDeep, composeMatrix(x, PLINTH_TOP + 1.06, z), 0.08, 500);
}


function pushPart(
  list: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  hex: number,
  matrix: THREE.Matrix4,
  seed: number,
): void {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(matrix);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
  }
  paintGeometry(g, hex, 0.05, seed);
  list.push(g);
}

/** A little handcrafted market person, feet at y=0, roughly 1.1 units tall. */
function buildPersonGeometry(
  kind: 'man' | 'woman',
  clothHex: number,
  trimHex: number,
  seed: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const m = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
    composeMatrix(x, y, z, rx, ry, rz);

  if (kind === 'man') {
    pushPart(parts, new THREE.CylinderGeometry(0.042, 0.05, 0.32, 6), C.skin, m(-0.075, 0.16, 0), seed);
    pushPart(parts, new THREE.CylinderGeometry(0.042, 0.05, 0.32, 6), C.skin, m(0.075, 0.16, 0), seed + 1);
    pushPart(parts, new THREE.CylinderGeometry(0.11, 0.19, 0.44, 9), C.dhoti, m(0, 0.44, 0), seed + 2);
    pushPart(parts, new THREE.CylinderGeometry(0.13, 0.15, 0.34, 9), clothHex, m(0, 0.8, 0), seed + 3);
    pushPart(parts, new THREE.CylinderGeometry(0.032, 0.036, 0.3, 6), C.skin, m(-0.17, 0.79, 0.02, 0, 0, 0.28), seed + 4);
    pushPart(parts, new THREE.CylinderGeometry(0.032, 0.036, 0.3, 6), C.skin, m(0.17, 0.79, 0.02, 0, 0, -0.28), seed + 5);
    pushPart(parts, new THREE.BoxGeometry(0.075, 0.42, 0.03), trimHex, m(-0.09, 0.83, -0.05, 0.1, 0, 0.55), seed + 6);
    pushPart(parts, new THREE.CylinderGeometry(0.038, 0.042, 0.06, 6), C.skin, m(0, 0.985, 0), seed + 7);
    pushPart(parts, new THREE.SphereGeometry(0.088, 9, 7), C.skin, m(0, 1.05, 0), seed + 8);
    pushPart(parts, new THREE.SphereGeometry(0.092, 9, 6), C.hair, m(0, 1.08, -0.012, 0, 0, 0), seed + 9);
  } else {
    pushPart(parts, new THREE.CylinderGeometry(0.09, 0.23, 0.58, 10), clothHex, m(0, 0.31, 0), seed);
    pushPart(parts, new THREE.CylinderGeometry(0.105, 0.125, 0.26, 9), trimHex, m(0, 0.68, 0), seed + 1);
    pushPart(parts, new THREE.BoxGeometry(0.09, 0.52, 0.024), clothHex, m(0.02, 0.7, -0.1, 0.12, 0, 0.5), seed + 2);
    pushPart(parts, new THREE.CylinderGeometry(0.028, 0.032, 0.3, 6), C.skin, m(-0.155, 0.72, 0.02, 0, 0, 0.32), seed + 3);
    pushPart(parts, new THREE.CylinderGeometry(0.028, 0.032, 0.3, 6), C.skin, m(0.155, 0.72, 0.02, 0, 0, -0.32), seed + 4);
    pushPart(parts, new THREE.CylinderGeometry(0.034, 0.038, 0.06, 6), C.skin, m(0, 0.86, 0), seed + 5);
    pushPart(parts, new THREE.SphereGeometry(0.084, 9, 7), C.skin, m(0, 0.925, 0), seed + 6);
    pushPart(parts, new THREE.SphereGeometry(0.088, 9, 6), C.hair, m(0, 0.95, -0.015), seed + 7);
    pushPart(parts, new THREE.SphereGeometry(0.055, 7, 5), C.hair, m(0, 0.93, -0.085), seed + 8);
    pushPart(parts, new THREE.TorusGeometry(0.075, 0.012, 4, 10), C.brass, m(0, 0.905, 0, Math.PI * 0.5, 0, 0), seed + 9);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('market: failed to merge person geometry');
  return merged;
}

interface Walker {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  dir: number;
  scale: number;
  lean: number;
}


/** Instanced blossom / fruit heads: one draw call for every heap in the market. */
function buildProduceLayer(
  parent: THREE.Group,
  produce: ProduceSpec[],
): THREE.InstancedMesh {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02 });
  const im = new THREE.InstancedMesh(geo, mat, produce.length);
  im.name = 'market-produce';
  im.castShadow = false;
  im.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < produce.length; i++) {
    const p = produce[i]!;
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    color.setHex(p.color);
    im.setColorAt(i, color);
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  parent.add(im);
  return im;
}

/** Two instanced crowds (men, women) strolling the aisle with a light bob. */
function buildCrowd(
  parent: THREE.Group,
  rng: () => number,
): { men: THREE.InstancedMesh; women: THREE.InstancedMesh; walkers: Walker[] } {
  const menGeo = buildPersonGeometry('man', C.kurtaTeal, C.ivory, 601);
  const womenGeo = buildPersonGeometry('woman', C.sariRose, C.sariIvory, 651);
  const menMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });
  const womenMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });

  const walkers: Walker[] = [
    { cx: -0.1, cz: 0.55, rx: 2.05, rz: 1.55, speed: 0.16, phase: 0.4, dir: 1, scale: 1.0, lean: 0.0 },
    { cx: -0.1, cz: 0.55, rx: 2.05, rz: 1.55, speed: 0.13, phase: 3.3, dir: -1, scale: 0.96, lean: 0.0 },
    { cx: 1.6, cz: 2.1, rx: 1.5, rz: 1.1, speed: 0.2, phase: 1.6, dir: 1, scale: 1.04, lean: 0.0 },
    { cx: -2.4, cz: -0.9, rx: 1.2, rz: 0.9, speed: 0.18, phase: 4.6, dir: -1, scale: 0.94, lean: 0.0 },
    { cx: 2.9, cz: -1.4, rx: 1.3, rz: 0.95, speed: 0.15, phase: 2.4, dir: 1, scale: 0.98, lean: 0.0 },
    { cx: 0.6, cz: -2.5, rx: 1.7, rz: 1.2, speed: 0.11, phase: 5.4, dir: -1, scale: 1.02, lean: 0.0 },
    { cx: -2.9, cz: 2.5, rx: 1.1, rz: 0.85, speed: 0.21, phase: 0.9, dir: 1, scale: 0.95, lean: 0.0 },
  ];
  const menCount = 4;
  const men = new THREE.InstancedMesh(menGeo, menMat, menCount);
  const women = new THREE.InstancedMesh(womenGeo, womenMat, walkers.length - menCount);
  men.name = 'market-people-men';
  women.name = 'market-people-women';
  men.castShadow = true;
  women.castShadow = true;
  men.receiveShadow = true;
  women.receiveShadow = true;
  men.frustumCulled = false;
  women.frustumCulled = false;
  parent.add(men, women);

  // Static vendor behind the chai counter and a customer on the bench.
  void rng;
  return { men, women, walkers };
}

/**
 * Builds the bustling riverside market inside `parent`.
 * Returns an animation callback taking elapsed seconds.
 */
export function buildMarket(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'market-diorama';
  parent.add(root);

  const mats = createMaterials();
  const b = new MarketBuilder();
  const produce: ProduceSpec[] = [];
  const rng = makeRng(20261219);

  // 1. Organic rocky island (flat market crown, rugged skirt to y = -2).
  const islandGeo = buildIslandGeometry(rng);
  const island = new THREE.Mesh(islandGeo, mats.solid);
  island.name = 'market-island';
  island.castShadow = false;
  island.receiveShadow = true;
  root.add(island);
  addShoreRocks(b, rng);

  // 2. Warm sandstone plinth and river landing.
  addPlinth(b);
  addLanding(b);

  // 3. Four striped cloth canopies over the goods.
  const canopySpots: Array<[number, number, number, number, number, number, number]> = [
    [-4.35, 2.3, 3.3, 2.5, C.teal, C.ivory, 0],
    [4.2, 2.3, 3.3, 2.5, C.terracotta, C.ivory, 1],
    [-4.35, -2.3, 3.3, 2.5, C.indigo, C.ivoryWarm, 2],
    [4.2, -2.3, 3.3, 2.5, C.maroon, C.ivory, 3],
  ];
  for (let i = 0; i < canopySpots.length; i++) {
    const spot = canopySpots[i]!;
    addCanopy(b, spot[0], spot[1], spot[2], spot[3], 2.3, 9, spot[4], spot[5], 700 + i * 40);
    // Low display tray beneath each canopy.
    b.add('solid', new THREE.BoxGeometry(2.5, 0.08, 1.5), C.woodLight, composeMatrix(spot[0], PLINTH_TOP + 0.04, spot[1]), 0.06, 720 + i);
    for (const sz of [-1, 1]) {
      b.add('solid', new THREE.BoxGeometry(2.52, 0.06, 0.06), C.woodDark, composeMatrix(spot[0], PLINTH_TOP + 0.1, spot[1] + sz * 0.73), 0.05, 724 + i);
    }
  }

  // 4. Heaps of marigolds and fruit on the trays.
  addHeap(produce, -4.35, PLINTH_TOP + 0.1, 2.55, 0.62, 0.4, 46, [C.marigold, C.marigoldGold, C.marigoldDeep], rng, 0.1);
  addHeap(produce, -4.55, PLINTH_TOP + 0.1, 1.75, 0.45, 0.26, 24, [C.marigoldGold, C.marigold], rng, 0.095);
  addHeap(produce, 4.2, PLINTH_TOP + 0.1, 2.45, 0.6, 0.36, 40, [C.mango, C.mangoGreen, C.banana, C.guava], rng, 0.1);
  addHeap(produce, 4.45, PLINTH_TOP + 0.1, 1.7, 0.42, 0.24, 22, [C.lime, C.guava, C.mangoGreen], rng, 0.085);
  addHeap(produce, -4.35, PLINTH_TOP + 0.1, -2.2, 0.55, 0.3, 30, [C.terracottaDeep, C.marigoldDeep, C.clayLight], rng, 0.09);

  // 5. Garlands strung along the canopy fronts and across the aisle.
  addGarland(produce, -5.9, PLINTH_TOP + 1.9, 3.5, -2.8, PLINTH_TOP + 1.9, 3.5, 0.22, 16, C.marigold, C.marigoldGold);
  addGarland(produce, 2.65, PLINTH_TOP + 1.9, 3.5, 5.75, PLINTH_TOP + 1.9, 3.5, 0.22, 16, C.marigoldGold, C.marigold);
  addGarland(produce, -5.9, PLINTH_TOP + 1.85, -3.5, -2.8, PLINTH_TOP + 1.85, -3.5, 0.2, 15, C.marigold, C.marigoldDeep);

  // 6. Bunting and the parked cart.
  addBunting(b, -2.6, 1.15, 2.6, 1.15, PLINTH_TOP + 2.15, 11, 800);
  addBunting(b, -2.6, -1.55, 2.6, -1.55, PLINTH_TOP + 2.1, 11, 820);
  addCart(b, produce, rng);

  // 7. Chai stall under the rear-right canopy, goods, tulsi shrine.
  addTeaStall(b, produce, rng);
  addMarketGoods(b, produce, rng);
  addTulsiShrine(b, rng);

  // 8. Static stallholders and customers merged into the solid bucket.
  const vendor = buildPersonGeometry('man', C.kurtaSaffron, C.dhoti, 900);
  b.addColored('solid', vendor, composeMatrix(4.6, PLINTH_TOP, -3.95, 0, Math.PI, 0));
  const customer = buildPersonGeometry('woman', C.sariTeal, C.sariIvory, 930);
  b.addColored('solid', customer, composeMatrix(4.9, PLINTH_TOP, -2.05, 0, -0.4, 0));
  const stroller = buildPersonGeometry('man', C.teal, C.ivoryWarm, 960);
  b.addColored('solid', stroller, composeMatrix(-3.0, PLINTH_TOP, 0.35, 0, 1.1, 0));

  // Flush all static geometry: one draw call per material key.
  b.flush(root, mats, 'market');

  // 9. Instanced produce and walking crowd.
  buildProduceLayer(root, produce);
  const crowd = buildCrowd(root, rng);

  // 10. Chai steam puffs above the kettle.
  const puffs = 8;
  const puffGeo = new THREE.SphereGeometry(0.13, 7, 5);
  const steam = new THREE.InstancedMesh(puffGeo, mats.steam, puffs);
  steam.name = 'market-chai-steam';
  steam.castShadow = false;
  steam.receiveShadow = false;
  steam.frustumCulled = false;
  root.add(steam);
  const puffPhase: number[] = [];
  for (let i = 0; i < puffs; i++) puffPhase.push(i / puffs);

  // Cloth flutter needs the canopy fabric's rest positions.
  const clothRef: { mesh: THREE.Mesh | null } = { mesh: null };
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name.startsWith('market-cloth')) {
      clothRef.mesh = obj;
    }
  });
  const clothMesh = clothRef.mesh;
  const clothBase: Float32Array | null = clothMesh
    ? Float32Array.from((clothMesh.geometry.getAttribute('position') as THREE.BufferAttribute).array)
    : null;

  const dummy = new THREE.Object3D();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();
  const kettleTop = new THREE.Vector3(4.0, PLINTH_TOP + 1.06, -3.23);

  const animate = (time: number): void => {
    // Gentle cloth ripple over the canopies and bunting.
    if (clothMesh && clothBase) {
      const attr = clothMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        const bx = clothBase[i * 3] ?? 0;
        const by = clothBase[i * 3 + 1] ?? 0;
        const bz = clothBase[i * 3 + 2] ?? 0;
        const wave =
          Math.sin(time * 1.5 + bx * 1.25 + bz * 0.85) * 0.016 +
          Math.sin(time * 2.7 + bx * 2.1 - bz * 1.4) * 0.006;
        attr.setXYZ(i, bx, by + wave, bz + wave * 0.5);
      }
      attr.needsUpdate = true;
    }

    // Little people strolling: position on an ellipse, facing the tangent, light bob.
    for (let i = 0; i < crowd.walkers.length; i++) {
      const w = crowd.walkers[i]!;
      const a = w.phase + time * w.speed * w.dir;
      const px = w.cx + Math.cos(a) * w.rx;
      const pz = w.cz + Math.sin(a) * w.rz;
      const dx = -Math.sin(a) * w.rx * w.dir;
      const dz = Math.cos(a) * w.rz * w.dir;
      const bob = Math.abs(Math.sin(time * 5.2 + w.phase * 3)) * 0.022;
      tmpPos.set(px, PLINTH_TOP + bob, pz);
      tmpQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz));
      tmpScale.setScalar(w.scale);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      if (i < 4) crowd.men.setMatrixAt(i, tmpMat);
      else crowd.women.setMatrixAt(i - 4, tmpMat);
    }
    crowd.men.instanceMatrix.needsUpdate = true;
    crowd.women.instanceMatrix.needsUpdate = true;

    // Chai steam rising and fading.
    for (let i = 0; i < puffs; i++) {
      const t = ((time * 0.24 + (puffPhase[i] ?? 0)) % 1);
      const rise = t * 1.35;
      const drift = Math.sin(t * 5.5 + i) * 0.1;
      dummy.position.set(kettleTop.x + drift, kettleTop.y + rise, kettleTop.z + Math.cos(t * 4.2 + i) * 0.06);
      const s = (0.35 + t * 1.5) * (1 - smoothstep(0.72, 1, t));
      dummy.rotation.set(0, i * 0.7 + time * 0.2, 0);
      dummy.scale.setScalar(Math.max(0.001, s));
      dummy.updateMatrix();
      steam.setMatrixAt(i, dummy.matrix);
    }
    steam.instanceMatrix.needsUpdate = true;
  };

  animate(0);
  return animate;
}

