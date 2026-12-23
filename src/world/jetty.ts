import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Traditional bamboo ferry landing (jetty) on stilts at the river edge.
 *
 * Style: golden-hour handcrafted miniature Bihar toy landscape.
 * Coordinates are local: deck surface at y = 0, spanning x [-3, 3], z [-5, 5].
 * The river end faces +Z; the shore end (gate) faces -Z. The chai counter sits
 * toward the shore end and opens toward +Z so it reads from the +Y/+Z camera.
 *
 * Static geometry is merged into two vertex-coloured meshes (opaque + warm
 * emissive glow). Animated bits (bunting pennants, kettle steam) are instanced,
 * so the whole jetty stays at 4 draw calls and uses no lights.
 */

/** Muted, sun-faded palette: terracotta, ivory, teal, bamboo, brass. */
const C = {
  plankA: 0xc7ab7b,
  plankB: 0xb99a6a,
  plankC: 0xac8d5f,
  plankD: 0xc0a170,
  plankE: 0xa5875c,
  bamboo: 0xbb9d6d,
  bambooDark: 0x8d7349,
  bambooLight: 0xd0b587,
  rope: 0xc0a77e,
  ropeDark: 0xa28a63,
  wood: 0x80613f,
  woodDark: 0x5b4634,
  terracotta: 0xb0613f,
  terracottaDeep: 0x8f4a30,
  clay: 0x9d5b3d,
  ivory: 0xece0c4,
  ivoryWarm: 0xe2d2b1,
  teal: 0x2f6a66,
  tealLight: 0x5d9189,
  brass: 0xb08a4a,
  iron: 0x59534e,
  leaf: 0x6f7d4a,
  leafDeep: 0x556238,
  thatch: 0xa98b57,
  thatchDark: 0x8b7043,
  glass: 0xa8b9ae,
  sack: 0xb3946a,
  soot: 0x3d332b,
  ember: 0xffb066,
  glow: 0xffcf92,
  marigold: 0xd8913e,
} as const;

/** Deterministic PRNG so the handcrafted layout is identical every load. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const IDENTITY = new THREE.Matrix4();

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
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
}

interface Part {
  readonly geo: THREE.BufferGeometry;
  readonly color: number;
  readonly matrix: THREE.Matrix4;
}

/**
 * Collects geometry + a flat vertex colour per part, then bakes everything into
 * one indexed-free BufferGeometry carrying position/normal/color.
 */
class Batch {
  private readonly parts: Part[] = [];

  add(geo: THREE.BufferGeometry, color: number, matrix: THREE.Matrix4 = IDENTITY): void {
    this.parts.push({ geo, color, matrix });
  }

  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void {
    this.add(new THREE.BoxGeometry(w, h, d), color, composeMatrix(x, y, z, rx, ry, rz));
  }

  cyl(
    rTop: number,
    rBot: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): void {
    this.add(
      new THREE.CylinderGeometry(rTop, rBot, h, segs),
      color,
      composeMatrix(x, y, z, rx, ry, rz),
    );
  }

  sphere(
    r: number,
    x: number,
    y: number,
    z: number,
    color: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ): void {
    this.add(new THREE.SphereGeometry(r, 10, 8), color, composeMatrix(x, y, z, 0, 0, 0, sx, sy, sz));
  }

  torus(
    radius: number,
    tube: number,
    x: number,
    y: number,
    z: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
    arc = Math.PI * 2,
  ): void {
    this.add(
      new THREE.TorusGeometry(radius, tube, 6, 18, arc),
      color,
      composeMatrix(x, y, z, rx, ry, rz),
    );
  }

  lathe(
    points: ReadonlyArray<readonly [number, number]>,
    segs: number,
    x: number,
    y: number,
    z: number,
    color: number,
    scale = 1,
    ry = 0,
  ): void {
    const vpts = points.map(([r, py]) => new THREE.Vector2(Math.max(0.0005, r * scale), py * scale));
    this.add(new THREE.LatheGeometry(vpts, segs), color, composeMatrix(x, y, z, 0, ry, 0));
  }

  between(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    radius: number,
    color: number,
    segs = 6,
    radiusEnd = radius,
  ): void {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 1e-5) return;
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const matrix = new THREE.Matrix4().compose(mid, quat, ONE);
    this.add(new THREE.CylinderGeometry(radius, radiusEnd, len, segs), color, matrix);
  }

  merge(): THREE.BufferGeometry | null {
    if (this.parts.length === 0) return null;
    const converted: THREE.BufferGeometry[] = [];
    const color = new THREE.Color();
    for (const part of this.parts) {
      const geo = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
      part.geo.dispose();
      geo.applyMatrix4(part.matrix);
      if (!geo.getAttribute('normal')) geo.computeVertexNormals();
      for (const name of Object.keys(geo.attributes)) {
        if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
      }
      const count = geo.getAttribute('position').count;
      color.setHex(part.color);
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      converted.push(geo);
    }
    this.parts.length = 0;
    const merged = mergeGeometries(converted, false);
    for (const geo of converted) geo.dispose();
    return merged;
  }
}

/** Ivory ring with four terracotta bands; rotY = 0 faces +Z, PI/2 faces +X. */
function addLifeRing(
  batch: Batch,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  rotY: number,
): void {
  const ring = new THREE.TorusGeometry(radius, radius * 0.24, 8, 20);
  ring.rotateY(rotY);
  ring.translate(cx, cy, cz);
  batch.add(ring, C.ivory);

  for (let k = 0; k < 4; k++) {
    const band = new THREE.TorusGeometry(radius, radius * 0.25, 8, 6, 0.62);
    band.rotateZ(k * Math.PI * 0.5 + 0.35);
    band.rotateY(rotY);
    band.translate(cx, cy, cz);
    batch.add(band, C.terracotta);
  }
}

interface Pennant {
  readonly pos: THREE.Vector3;
  readonly phase: number;
}

/** Hangs a sagging rope between two points and queues pennants along it. */
function addBunting(
  batch: Batch,
  pennants: Pennant[],
  from: THREE.Vector3,
  to: THREE.Vector3,
  sag: number,
  count: number,
): void {
  const points: THREE.Vector3[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    points.push(p);
  }
  batch.add(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.013, 4, false),
    C.rope,
  );

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    pennants.push({ pos: p, phase: i * 1.37 + from.x * 0.31 + from.z * 0.7 });
  }
}

export function buildJetty(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'jetty';
  parent.add(root);

  const statics = new Batch();
  const glows = new Batch();
  const rng = makeRng(0x5ea1);
  const jitter = (amount: number): number => (rng() - 0.5) * 2 * amount;

  // ---------------------------------------------------------------------------
  // 1. Bamboo deck: individual sun-faded planks, joists, fascia
  // ---------------------------------------------------------------------------
  const plankTones = [C.plankA, C.plankB, C.plankC, C.plankD, C.plankE];
  for (let i = 0; i < 41; i++) {
    const z = -4.88 + i * 0.245;
    const tone = plankTones[i % plankTones.length] ?? C.plankA;
    statics.box(
      6.02,
      0.07,
      0.236,
      jitter(0.007),
      -0.035 + jitter(0.002),
      z,
      tone,
      0,
      jitter(0.006),
      0,
    );
  }

  // Edge bamboo rails + dark fascia skirt hiding the underside
  for (const side of [-1, 1]) {
    statics.box(0.16, 0.15, 10.06, side * 2.98, -0.075, 0, C.bambooDark);
    statics.box(0.06, 0.2, 10.06, side * 3.04, -0.16, 0, C.woodDark);
  }

  // Cross joists and longitudinal stringers under the planks
  for (let z = -4.8; z <= 4.81; z += 1.2) {
    statics.box(6.14, 0.12, 0.14, 0, -0.15, z, C.wood, 0, jitter(0.01), 0);
  }
  for (const sx of [-1.6, 0, 1.6]) {
    statics.box(0.13, 0.12, 10.0, sx, -0.16, 0, C.woodDark);
  }

  // ---------------------------------------------------------------------------
  // 2. Stilts: lashed bamboo poles, node rings, diagonal bracing
  // ---------------------------------------------------------------------------
  const stiltRows = [-4.5, -2.25, 0, 2.25, 4.5];
  const stiltCols = [-2.7, -0.9, 0.9, 2.7];
  for (const sx of stiltCols) {
    for (const sz of stiltRows) {
      const tone = rng() > 0.5 ? C.bambooDark : C.bamboo;
      statics.cyl(
        0.095,
        0.115,
        2.72,
        7,
        sx + jitter(0.02),
        -1.43,
        sz + jitter(0.02),
        tone,
        jitter(0.015),
        jitter(0.4),
        jitter(0.015),
      );
      for (const ny of [-0.7, -1.35, -2.0, -2.6]) {
        statics.cyl(0.112, 0.112, 0.035, 7, sx, ny, sz, C.bambooLight);
      }
      statics.torus(0.125, 0.024, sx, -0.09, sz, C.rope, Math.PI / 2);
    }
  }

  // Zig-zag cross bracing on both outer faces
  for (const side of [-1, 1]) {
    const sx = side * 2.7;
    for (let r = 0; r < stiltRows.length - 1; r++) {
      const z0 = stiltRows[r] ?? 0;
      const z1 = stiltRows[r + 1] ?? 0;
      const lowFirst = r % 2 === 0;
      statics.between(
        new THREE.Vector3(sx, lowFirst ? -0.35 : -2.45, z0),
        new THREE.Vector3(sx, lowFirst ? -2.45 : -0.35, z1),
        0.045,
        C.bambooDark,
        5,
      );
    }
  }

  // Horizontal tie beams under the deck
  for (const sz of stiltRows) {
    statics.box(5.4, 0.1, 0.1, 0, -0.28, sz, C.woodDark);
  }

  // ---------------------------------------------------------------------------
  // 3. Shore gate: bamboo portal, ivory banner, marigold toran, tulsi pot
  // ---------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    statics.cyl(0.085, 0.1, 1.6, 8, side * 2.45, 0.8, -4.72, C.bamboo, 0, 0, jitter(0.015));
    statics.torus(0.1, 0.022, side * 2.45, 1.56, -4.72, C.rope, Math.PI / 2);
  }
  statics.between(
    new THREE.Vector3(-2.45, 1.55, -4.72),
    new THREE.Vector3(2.45, 1.55, -4.72),
    0.07,
    C.bambooDark,
    6,
  );

  // Ivory banner board with terracotta frame and teal painted diamonds
  statics.box(1.15, 0.3, 0.035, 0, 1.28, -4.66, C.ivory);
  statics.box(1.15, 0.035, 0.045, 0, 1.44, -4.66, C.terracottaDeep);
  statics.box(1.15, 0.035, 0.045, 0, 1.12, -4.66, C.terracottaDeep);
  statics.box(0.035, 0.3, 0.045, -0.57, 1.28, -4.66, C.terracottaDeep);
  statics.box(0.035, 0.3, 0.045, 0.57, 1.28, -4.66, C.terracottaDeep);
  for (let i = 0; i < 4; i++) {
    statics.box(0.075, 0.075, 0.02, -0.33 + i * 0.22, 1.28, -4.63, C.teal, 0, 0, Math.PI / 4);
  }

  // Marigold toran garland strung across the lintel with two hanging strands
  const toranTones = [C.marigold, C.ivory, C.terracotta];
  for (let i = 0; i < 15; i++) {
    const gx = -2.3 + (4.6 * i) / 14;
    const tone = toranTones[i % toranTones.length] ?? C.marigold;
    statics.sphere(0.052, gx, 1.5 + jitter(0.012), -4.68, tone);
  }
  for (const gx of [-1.7, 1.7]) {
    for (let k = 0; k < 3; k++) {
      statics.sphere(0.045, gx, 1.42 - k * 0.1, -4.68, k % 2 === 0 ? C.marigold : C.terracotta);
    }
  }

  // Tulsi planter tucked beside the gate
  statics.cyl(0.17, 0.2, 0.26, 8, 2.55, 0.13, -4.1, C.clay);
  statics.torus(0.19, 0.022, 2.55, 0.27, -4.1, C.terracottaDeep, Math.PI / 2);
  statics.cyl(0.02, 0.025, 0.28, 5, 2.55, 0.4, -4.1, C.woodDark);
  statics.add(
    new THREE.DodecahedronGeometry(0.16, 0),
    C.leaf,
    composeMatrix(2.55, 0.55, -4.1, 0.3, 0.6, 0, 1.1, 0.85, 1.1),
  );
  statics.add(
    new THREE.DodecahedronGeometry(0.13, 0),
    C.leafDeep,
    composeMatrix(2.62, 0.66, -4.02, 0.6, 1.1, 0.2, 1, 0.8, 1),
  );

  // ---------------------------------------------------------------------------
  // 4. Low bamboo railings with sagging rope infill (open at the river end)
  // ---------------------------------------------------------------------------
  const railPosts = [-4.15, -2.55, -0.95, 0.65, 2.25];
  for (const side of [-1, 1]) {
    const rx = side * 2.72;
    for (const pz of railPosts) {
      statics.cyl(0.05, 0.06, 0.98, 6, rx, 0.49, pz, C.bamboo, 0, 0, jitter(0.02));
      statics.torus(0.062, 0.018, rx, 0.95, pz, C.rope, Math.PI / 2);
    }
    for (let i = 0; i < railPosts.length - 1; i++) {
      const z0 = railPosts[i] ?? 0;
      const z1 = railPosts[i + 1] ?? 0;
      statics.between(
        new THREE.Vector3(rx, 0.92, z0),
        new THREE.Vector3(rx, 0.92, z1),
        0.038,
        C.bambooDark,
        5,
      );
      const mid = new THREE.Vector3(rx, 0.55, (z0 + z1) * 0.5);
      statics.between(new THREE.Vector3(rx, 0.62, z0), mid, 0.019, C.rope, 4);
      statics.between(mid, new THREE.Vector3(rx, 0.62, z1), 0.019, C.rope, 4);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Chai counter: bamboo posts, reed thatch canopy, clay chulha, kettle,
  //    cups, jars, sacks, stools, hanging lantern, painted sign
  // ---------------------------------------------------------------------------
  const stallLeft = -2.5;
  const stallRight = -0.4;
  const stallFront = -2.55;
  const stallBack = -4.25;
  const stallMidX = (stallLeft + stallRight) * 0.5;

  // Canopy posts (rear taller so the roof drains toward the deck)
  for (const px of [stallLeft, stallRight]) {
    statics.cyl(0.07, 0.08, 2.25, 7, px, 1.125, stallBack, C.bamboo, 0, 0, jitter(0.012));
    statics.cyl(0.07, 0.08, 2.0, 7, px, 1.0, stallFront, C.bamboo, 0, 0, jitter(0.012));
  }

  // Sloped roof panel + reed bundles + hanging fringe
  statics.box(2.45, 0.05, 2.0, stallMidX, 2.115, -3.4, C.thatchDark, 0.145, 0, 0);
  for (let i = 0; i < 14; i++) {
    const rz = -4.32 + i * 0.142;
    const ry = 2.115 + (-3.4 - rz) * 0.147 + 0.06;
    statics.cyl(
      0.045,
      0.045,
      2.42,
      6,
      stallMidX,
      ry,
      rz,
      i % 2 === 0 ? C.thatch : C.thatchDark,
      jitter(0.02),
      0,
      Math.PI / 2,
    );
  }
  for (let i = 0; i < 14; i++) {
    statics.cyl(
      0.018,
      0.018,
      0.14,
      4,
      stallLeft + 0.09 + i * 0.16,
      1.94,
      stallFront + 0.03,
      C.thatchDark,
      0,
      0,
      jitter(0.12),
    );
  }
  statics.between(
    new THREE.Vector3(stallLeft, 1.99, stallFront),
    new THREE.Vector3(stallRight, 1.99, stallFront),
    0.045,
    C.bambooDark,
    5,
  );
  statics.between(
    new THREE.Vector3(stallLeft, 2.24, stallBack),
    new THREE.Vector3(stallRight, 2.24, stallBack),
    0.045,
    C.bambooDark,
    5,
  );

  // Counter top, legs, woven slat front, teal band
  statics.box(2.0, 0.09, 0.6, stallMidX, 0.92, -2.85, C.wood);
  for (const lx of [stallLeft + 0.12, stallRight - 0.12]) {
    for (const lz of [stallFront + 0.12, -3.28]) {
      statics.box(0.07, 0.88, 0.07, lx, 0.44, lz, C.woodDark);
    }
  }
  for (let i = 0; i < 12; i++) {
    statics.box(
      0.05,
      0.78,
      0.035,
      stallLeft + 0.1 + i * 0.165,
      0.45,
      stallFront - 0.02,
      i % 2 === 0 ? C.bamboo : C.bambooDark,
    );
  }
  statics.box(2.0, 0.05, 0.045, stallMidX, 0.8, stallFront - 0.03, C.teal);

  // Side slat panel facing +X so the stall reads from the camera's right
  for (let i = 0; i < 8; i++) {
    statics.box(0.035, 0.78, 0.05, stallRight + 0.02, 0.45, stallBack + 0.12 + i * 0.2, C.bambooDark);
  }

  // Back shelf with jars
  statics.box(2.0, 0.05, 0.28, stallMidX, 1.32, -4.12, C.wood);
  for (const sx of [stallLeft + 0.14, stallRight - 0.14]) {
    statics.box(0.06, 1.3, 0.06, sx, 0.65, -4.12, C.woodDark);
  }
  for (let i = 0; i < 4; i++) {
    const jx = -2.2 + i * 0.42;
    statics.cyl(0.08, 0.08, 0.2, 8, jx, 1.45, -4.12, C.ivoryWarm);
    statics.cyl(0.085, 0.085, 0.04, 8, jx, 1.57, -4.12, C.teal);
  }

  // Clay chulha with glowing embers, plus the steaming kettle
  statics.cyl(0.27, 0.32, 0.4, 9, -2.2, 0.2, -2.05, C.clay);
  statics.torus(0.28, 0.03, -2.2, 0.4, -2.05, C.terracottaDeep, Math.PI / 2);
  statics.box(0.22, 0.16, 0.06, -2.2, 0.16, -1.76, C.soot);
  glows.box(0.14, 0.06, 0.02, -2.2, 0.13, -1.735, C.ember);

  statics.lathe(
    [
      [0.001, 0],
      [0.13, 0.012],
      [0.17, 0.08],
      [0.16, 0.17],
      [0.1, 0.24],
      [0.04, 0.27],
    ],
    12,
    -2.2,
    0.42,
    -2.05,
    C.brass,
  );
  statics.between(
    new THREE.Vector3(-2.09, 0.62, -2.01),
    new THREE.Vector3(-1.93, 0.7, -1.95),
    0.026,
    C.brass,
    5,
    0.032,
  );
  statics.torus(0.11, 0.014, -2.2, 0.72, -2.05, C.iron, 0, 0, 0, Math.PI);
  statics.sphere(0.03, -2.2, 0.7, -2.05, C.brass);

  // Counter kettle (secondary, no steam)
  statics.lathe(
    [
      [0.001, 0],
      [0.11, 0.01],
      [0.14, 0.07],
      [0.13, 0.15],
      [0.08, 0.21],
      [0.035, 0.24],
    ],
    10,
    -2.05,
    0.965,
    -3.05,
    C.brass,
  );
  statics.between(
    new THREE.Vector3(-1.96, 1.14, -3.02),
    new THREE.Vector3(-1.82, 1.2, -2.97),
    0.022,
    C.brass,
    5,
  );

  // Clay cups, stacked cups, tea tray
  for (let i = 0; i < 6; i++) {
    statics.cyl(
      0.05,
      0.035,
      0.07,
      8,
      -2.3 + i * 0.27,
      1.0,
      -2.68 + jitter(0.01),
      i % 2 === 0 ? C.ivoryWarm : C.clay,
    );
  }
  for (let i = 0; i < 2; i++) {
    statics.cyl(0.052, 0.04, 0.15, 8, -0.72 + i * 0.13, 1.04, -3.0, C.ivoryWarm);
  }
  statics.box(0.55, 0.02, 0.3, -1.05, 0.975, -2.78, C.iron);

  // Jars of tea and masala on the counter
  for (const jx of [-1.62, -1.18]) {
    statics.cyl(0.09, 0.09, 0.24, 8, jx, 1.085, -3.32, C.glass);
    statics.cyl(0.095, 0.095, 0.04, 8, jx, 1.225, -3.32, C.teal);
  }

  // Jute sack of tea, folded mat, hanging lantern, painted sign
  statics.sphere(0.24, -0.05, 0.26, -2.32, C.sack, 0.85, 1.05, 0.85);
  statics.cyl(0.09, 0.11, 0.05, 7, -0.05, 0.5, -2.32, C.ropeDark);
  statics.box(0.95, 0.02, 0.5, -1.3, 0.012, -2.12, C.sack, 0, 0.06, 0);
  statics.box(0.95, 0.008, 0.06, -1.3, 0.024, -2.12, C.terracotta, 0, 0.06, 0);

  statics.between(
    new THREE.Vector3(-0.8, 2.06, -2.9),
    new THREE.Vector3(-0.8, 1.84, -2.9),
    0.012,
    C.rope,
    4,
  );
  statics.cyl(0.11, 0.11, 0.03, 6, -0.8, 1.83, -2.9, C.brass);
  glows.cyl(0.09, 0.07, 0.16, 6, -0.8, 1.74, -2.9, C.glow);
  statics.cyl(0.1, 0.1, 0.02, 6, -0.8, 1.65, -2.9, C.brass);

  // Painted sign board hanging from the front beam
  statics.box(1.15, 0.3, 0.035, stallMidX, 1.82, -2.5, C.ivory);
  statics.box(1.15, 0.03, 0.045, stallMidX, 1.955, -2.5, C.terracottaDeep);
  statics.box(1.15, 0.03, 0.045, stallMidX, 1.685, -2.5, C.terracottaDeep);
  statics.box(0.03, 0.3, 0.045, stallMidX - 0.56, 1.82, -2.5, C.terracottaDeep);
  statics.box(0.03, 0.3, 0.045, stallMidX + 0.56, 1.82, -2.5, C.terracottaDeep);
  for (let i = 0; i < 4; i++) {
    statics.box(0.065, 0.065, 0.02, stallMidX - 0.33 + i * 0.22, 1.82, -2.47, C.teal, 0, 0, Math.PI / 4);
  }

  // Three low stools in front of the counter
  for (const sx of [-2.15, -1.45, -0.75]) {
    const sz = -1.55 + jitter(0.05);
    statics.cyl(0.16, 0.17, 0.05, 9, sx, 0.44, sz, C.wood);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      statics.cyl(0.022, 0.026, 0.42, 4, sx + Math.cos(a) * 0.1, 0.21, sz + Math.sin(a) * 0.1, C.woodDark);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Benches (river side) and a woven charpai (shore side)
  // ---------------------------------------------------------------------------
  for (const benchZ of [-0.4, 1.6]) {
    const bx = 2.3;
    for (let s = -1; s <= 1; s++) {
      statics.box(
        0.14,
        0.05,
        2.0,
        bx + s * 0.15,
        0.45 + jitter(0.004),
        benchZ,
        s === 0 ? C.wood : C.woodDark,
        0,
        jitter(0.01),
        0,
      );
    }
    for (const lz of [benchZ - 0.72, benchZ + 0.72]) {
      statics.box(0.4, 0.42, 0.09, bx, 0.21, lz, C.woodDark);
      statics.box(0.36, 0.06, 0.13, bx, 0.04, lz, C.woodDark);
    }
    for (const pz of [benchZ - 0.85, benchZ + 0.85]) {
      statics.cyl(0.035, 0.04, 0.85, 5, bx + 0.22, 0.44, pz, C.wood);
    }
    statics.box(0.055, 0.13, 1.86, bx + 0.22, 0.82, benchZ, C.wood);
    statics.box(0.055, 0.07, 1.86, bx + 0.22, 0.62, benchZ, C.woodDark);
  }

  const chX = -1.75;
  const chZ0 = 1.78;
  const chZ1 = 3.62;
  const chY = 0.42;
  for (const lx of [chX - 0.45, chX + 0.45]) {
    for (const lz of [chZ0 + 0.08, chZ1 - 0.08]) {
      statics.cyl(0.04, 0.045, 0.4, 5, lx, 0.2, lz, C.woodDark);
    }
    statics.between(new THREE.Vector3(lx, chY, chZ0), new THREE.Vector3(lx, chY, chZ1), 0.045, C.wood, 5);
  }
  for (const lz of [chZ0, chZ1]) {
    statics.between(new THREE.Vector3(chX - 0.45, chY, lz), new THREE.Vector3(chX + 0.45, chY, lz), 0.045, C.wood, 5);
  }
  for (let i = 0; i <= 10; i++) {
    const z = chZ0 + ((chZ1 - chZ0) * i) / 10;
    statics.cyl(0.011, 0.011, 0.92, 4, chX, chY + 0.012, z, i % 2 === 0 ? C.rope : C.ropeDark, 0, 0, Math.PI / 2);
  }
  for (let i = 0; i <= 6; i++) {
    const x = chX - 0.45 + (0.9 * i) / 6;
    statics.cyl(
      0.011,
      0.011,
      1.84,
      4,
      x,
      chY + 0.02,
      (chZ0 + chZ1) * 0.5,
      i % 2 === 0 ? C.ropeDark : C.rope,
      Math.PI / 2,
    );
  }
  statics.box(0.78, 0.06, 0.5, chX, chY + 0.05, chZ0 + 0.45, C.terracotta, 0, 0.04, 0);
  statics.box(0.8, 0.02, 0.12, chX, chY + 0.085, chZ0 + 0.45, C.ivory, 0, 0.04, 0);
  statics.cyl(0.09, 0.09, 0.66, 7, chX, chY + 0.11, chZ1 - 0.22, C.ivoryWarm, 0, 0, Math.PI / 2);

  // ---------------------------------------------------------------------------
  // 7. Mooring posts, life rings, bamboo ladder, fenders, rope coil
  // ---------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    const px = side * 2.55;
    statics.cyl(0.14, 0.17, 1.05, 8, px, 0.52, 4.55, C.woodDark);
    statics.cyl(0.165, 0.165, 0.05, 8, px, 1.06, 4.55, C.brass);
    statics.box(0.34, 0.06, 0.06, px, 0.9, 4.4, C.iron);
    for (let k = 0; k < 3; k++) {
      statics.torus(0.175, 0.028, px, 0.36 + k * 0.08, 4.55, k % 2 === 0 ? C.rope : C.ropeDark, Math.PI / 2);
    }
    statics.torus(0.1, 0.02, px, 0.78, 4.72, C.iron);
    statics.between(new THREE.Vector3(px, 0.78, 4.72), new THREE.Vector3(px, 0.12, 4.82), 0.02, C.rope, 5);
  }

  addLifeRing(statics, -2.55, 0.72, 4.79, 0.26, 0);
  statics.between(
    new THREE.Vector3(-2.55, 1.02, 4.62),
    new THREE.Vector3(-2.55, 0.98, 4.79),
    0.018,
    C.rope,
    4,
  );

  addLifeRing(statics, 2.86, 0.8, 2.25, 0.24, Math.PI / 2);
  statics.between(
    new THREE.Vector3(2.72, 0.95, 2.25),
    new THREE.Vector3(2.86, 1.04, 2.25),
    0.016,
    C.rope,
    4,
  );

  addLifeRing(statics, 1.35, 1.03, -4.63, 0.2, 0);
  statics.between(
    new THREE.Vector3(1.35, 1.52, -4.7),
    new THREE.Vector3(1.35, 1.23, -4.63),
    0.014,
    C.rope,
    4,
  );

  // Bamboo ladder down the +X face for boarding
  for (const lz of [3.5, 3.86]) {
    statics.cyl(0.03, 0.03, 1.37, 6, 3.02, -0.665, lz, C.bamboo, 0, 0, 0.02);
  }
  for (let i = 0; i < 6; i++) {
    statics.cyl(0.022, 0.022, 0.36, 5, 3.02, -0.2 - i * 0.21, 3.68, C.bambooDark, Math.PI / 2);
  }

  // Coir fenders and a spare rope coil
  for (const fz of [3.05, 4.2]) {
    statics.cyl(0.11, 0.13, 0.32, 7, 3.06, -0.3, fz, C.sack);
    statics.between(new THREE.Vector3(2.99, 0.02, fz), new THREE.Vector3(3.06, -0.14, fz), 0.014, C.rope, 4);
  }
  for (let k = 0; k < 2; k++) {
    statics.torus(0.16, 0.03, 2.05, 0.035 + k * 0.05, 3.72, k === 0 ? C.rope : C.ropeDark, Math.PI / 2);
  }
  statics.between(new THREE.Vector3(2.21, 0.06, 3.72), new THREE.Vector3(2.6, 0.02, 3.9), 0.02, C.rope, 4);

  // Mooring line draped over the +X edge toward the water
  statics.between(
    new THREE.Vector3(2.55, 0.86, 4.55),
    new THREE.Vector3(3.05, 0.06, 4.86),
    0.022,
    C.rope,
    5,
  );

  // Bunting ropes live in the static batch; pennants are instanced below.
  const pennants: Pennant[] = [];
  addBunting(statics, pennants, new THREE.Vector3(-2.5, 2.0, -2.55), new THREE.Vector3(-2.72, 0.95, 0.65), 0.22, 12);
  addBunting(statics, pennants, new THREE.Vector3(-0.4, 2.0, -2.55), new THREE.Vector3(2.72, 0.95, 0.65), 0.25, 14);
  addBunting(statics, pennants, new THREE.Vector3(-2.72, 0.95, 2.25), new THREE.Vector3(2.72, 0.95, 2.25), 0.15, 16);

  // ---------------------------------------------------------------------------
  // 8. Bake static geometry into two vertex-coloured meshes
  // ---------------------------------------------------------------------------
  const staticMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.03,
  });
  const glowMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: 0xffb264,
    emissiveIntensity: 1.04,
    roughness: 0.4,
    metalness: 0,
    toneMapped: false,
  });

  const staticGeo = statics.merge();
  if (staticGeo) {
    staticGeo.computeBoundingSphere();
    const mesh = new THREE.Mesh(staticGeo, staticMaterial);
    mesh.name = 'jetty-static';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    root.add(mesh);
  }

  const glowGeo = glows.merge();
  if (glowGeo) {
    glowGeo.computeBoundingSphere();
    const mesh = new THREE.Mesh(glowGeo, glowMaterial);
    mesh.name = 'jetty-glow';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    root.add(mesh);
  }

  // ---------------------------------------------------------------------------
  // 9. Animated bunting pennants and kettle steam (instanced, no lights)
  // ---------------------------------------------------------------------------

  const pennantGeo = new THREE.BufferGeometry();
  pennantGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.085, 0, 0, 0.085, 0, 0, 0, -0.2, 0]), 3),
  );
  pennantGeo.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 1, 1, 1]), 3),
  );
  pennantGeo.computeVertexNormals();

  const pennantMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const pennantMesh = new THREE.InstancedMesh(pennantGeo, pennantMaterial, pennants.length);
  pennantMesh.name = 'jetty-bunting';
  pennantMesh.castShadow = false;
  pennantMesh.receiveShadow = false;
  pennantMesh.frustumCulled = false;
  pennantMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const pennantTones = [C.terracotta, C.ivory, C.teal, C.marigold, C.tealLight];
  const instanceColor = new THREE.Color();
  for (let i = 0; i < pennants.length; i++) {
    const tone = pennantTones[i % pennantTones.length] ?? C.terracotta;
    instanceColor.setHex(tone);
    pennantMesh.setColorAt(i, instanceColor);
  }
  if (pennantMesh.instanceColor) pennantMesh.instanceColor.needsUpdate = true;
  root.add(pennantMesh);

  interface Wisp {
    readonly phase: number;
    readonly speed: number;
    readonly drift: number;
  }
  const wisps: Wisp[] = [];
  for (let i = 0; i < 6; i++) {
    wisps.push({
      phase: i / 6,
      speed: 0.2 + (i % 3) * 0.035,
      drift: 0.5 + (i % 2) * 0.3,
    });
  }
  const steamGeo = new THREE.TorusGeometry(0.05, 0.02, 4, 8);
  steamGeo.rotateX(Math.PI / 2);
  const steamMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff0da,
    emissive: 0xffd9a0,
    emissiveIntensity: 0.45,
    roughness: 0.9,
    metalness: 0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const steamMesh = new THREE.InstancedMesh(steamGeo, steamMaterial, wisps.length);
  steamMesh.name = 'jetty-steam';
  steamMesh.castShadow = false;
  steamMesh.receiveShadow = false;
  steamMesh.frustumCulled = false;
  steamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(steamMesh);

  const dummy = new THREE.Object3D();
  const steamBaseX = -1.95;
  const steamBaseY = 0.74;
  const steamBaseZ = -1.9;

  const animate = (timeSeconds: number): void => {
    // Bunting flutters in the river breeze
    for (let i = 0; i < pennants.length; i++) {
      const pennant = pennants[i];
      if (!pennant) continue;
      dummy.position.copy(pennant.pos);
      dummy.rotation.set(
        Math.sin(timeSeconds * 1.9 + pennant.phase) * 0.16,
        Math.sin(timeSeconds * 1.1 + pennant.phase * 0.7) * 0.24,
        Math.sin(timeSeconds * 2.4 + pennant.phase * 1.3) * 0.2,
      );
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pennantMesh.setMatrixAt(i, dummy.matrix);
    }
    pennantMesh.instanceMatrix.needsUpdate = true;

    // Kettle steam curls upward and fades out
    for (let i = 0; i < wisps.length; i++) {
      const wisp = wisps[i];
      if (!wisp) continue;
      const cycle = (timeSeconds * wisp.speed + wisp.phase) % 1;
      dummy.position.set(
        steamBaseX + Math.sin(cycle * 4 + wisp.phase * 6) * 0.05 * wisp.drift,
        steamBaseY + cycle * 0.78,
        steamBaseZ + Math.cos(cycle * 3 + wisp.phase * 5) * 0.04 * wisp.drift,
      );
      dummy.rotation.set(0, cycle * 3 + wisp.phase, 0);
      dummy.scale.setScalar(Math.max(0.001, Math.sin(cycle * Math.PI)) * (0.7 + cycle * 1.1));
      dummy.updateMatrix();
      steamMesh.setMatrixAt(i, dummy.matrix);
    }
    steamMesh.instanceMatrix.needsUpdate = true;

    // Warm lantern pulse (no lights, emissive only)
    glowMaterial.emissiveIntensity = 1.04 + Math.sin(timeSeconds * 2.6) * 0.15;
  };

  animate(0);
  return animate;
}
