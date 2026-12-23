import * as THREE from 'three';
import {
  composeMatrix,
  createBoatHullGeometry,
  MeshCollector,
  sampleCatenary,
  type GhatMaterials,
} from './ghat-kit';

export interface BlossomBuckets {
  orange: THREE.Vector3[];
  yellow: THREE.Vector3[];
  vermilion: THREE.Vector3[];
  leaves: Array<{ pos: THREE.Vector3; rotY: number; rotZ: number }>;
  diyas: Array<{ x: number; y: number; z: number; scale: number; phase: number }>;
}

/**
 * Adds a carved sandstone pillar with chamfered base, octagonal shaft, teal painted collar,
 * and flared lotus capital. Origin at bottom (y=0), rising to y=height.
 */
export function addCarvedPillar(
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  y: number,
  z: number,
  height: number,
  width = 0.42,
): void {
  // Base plinth
  mc.addBox(width * 1.48, 0.22, width * 1.48, x, y + 0.11, z, mats.sandstoneDark, 0.03);
  mc.addBox(width * 1.24, 0.16, width * 1.24, x, y + 0.29, z, mats.sandstoneTrim, 0.025);
  // Shaft lower square
  const shaftBot = y + 0.37;
  const shaftTop = y + height - 0.56;
  const shaftH = Math.max(0.4, shaftTop - shaftBot);
  mc.addBox(width * 0.94, shaftH * 0.3, width * 0.94, x, shaftBot + shaftH * 0.15, z, mats.sandstoneCarved, 0.02);
  // Octagonal carved middle shaft
  mc.addCyl(
    width * 0.44,
    width * 0.48,
    shaftH * 0.72,
    8,
    x,
    shaftBot + shaftH * 0.65,
    z,
    mats.sandstoneMain,
    0,
    Math.PI / 8,
  );
  // Teal & brass ornamental collar bands
  mc.addCyl(width * 0.5, width * 0.5, 0.11, 8, x, shaftBot + shaftH * 0.36, z, mats.tealPaint, 0, Math.PI / 8);
  mc.addCyl(width * 0.52, width * 0.52, 0.06, 8, x, shaftBot + shaftH * 0.86, z, mats.vermilion, 0, Math.PI / 8);
  // Lotus cushion capital & bracket abacus
  mc.addLathe(
    [
      [width * 0.42, 0],
      [width * 0.66, 0.12],
      [width * 0.58, 0.22],
      [width * 0.76, 0.32],
    ],
    12,
    x,
    shaftTop - 0.02,
    z,
    mats.sandstoneTrim,
  );
  mc.addBox(width * 1.56, 0.18, width * 1.56, x, y + height - 0.09, z, mats.sandstoneDark, 0.03);
}

/**
 * Adds a brass Kalasha sacred water pot with optional mango-leaf tuft & coconut.
 */
export function addKalashaPot(
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  y: number,
  z: number,
  scale = 1,
  withCoconut = false,
): void {
  mc.addLathe(
    [
      [0.01, 0],
      [0.14, 0.02],
      [0.24, 0.16],
      [0.22, 0.28],
      [0.11, 0.38],
      [0.16, 0.44],
      [0.09, 0.49],
    ],
    14,
    x,
    y,
    z,
    mats.brass,
    scale,
  );
  if (withCoconut) {
    // Ring of mango leaves
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      mc.addBox(
        0.06 * scale,
        0.16 * scale,
        0.015 * scale,
        x + Math.cos(a) * 0.11 * scale,
        y + 0.44 * scale,
        z + Math.sin(a) * 0.11 * scale,
        mats.leafDark,
        0,
        -a,
        0.45,
        0,
      );
    }
    const coco = new THREE.SphereGeometry(0.11 * scale, 10, 8);
    coco.scale(0.9, 1.15, 0.9);
    mc.add(coco, mats.woodDark, composeMatrix(x, y + 0.51 * scale, z));
  }
}

/**
 * Adds a miniature woven bamboo Daura (round ceremonial basket) brimming with
 * Chhath Puja fruits: tangerines, bananas, coconut, thekua, and optional diya.
 */
export function addDauraBasket(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  x: number,
  y: number,
  z: number,
  scale = 1,
  withDiya = true,
): void {
  // Tapered woven basket body
  mc.addLathe(
    [
      [0.01, 0],
      [0.28, 0],
      [0.39, 0.22],
      [0.42, 0.28],
      [0.37, 0.28],
      [0.25, 0.05],
      [0.01, 0.05],
    ],
    16,
    x,
    y,
    z,
    mats.bamboo,
    scale,
  );
  // Decorative vermilion/teal weave rim band
  mc.addCyl(0.415 * scale, 0.405 * scale, 0.045 * scale, 16, x, y + 0.23 * scale, z, mats.vermilion);

  // Offerings inside basket
  const fy = y + 0.24 * scale;
  // Golden thekua stack
  mc.addCyl(0.1 * scale, 0.11 * scale, 0.06 * scale, 10, x - 0.14 * scale, fy, z + 0.06 * scale, mats.sandstoneTrim);
  // Bright oranges / tangerines
  const oranges: Array<[number, number, number, number]> = [
    [0.14, 0.03, 0.09, 0.075],
    [0.02, 0.05, 0.16, 0.072],
    [-0.08, 0.04, -0.14, 0.078],
    [0.18, 0.03, -0.1, 0.068],
  ];
  for (const [ox, oy, oz, r] of oranges) {
    mc.add(
      new THREE.SphereGeometry(r * scale, 8, 6),
      mats.marigoldOrange,
      composeMatrix(x + ox * scale, fy + oy * scale, z + oz * scale),
    );
  }
  // Curved banana bunch
  const bananaGeo = new THREE.TorusGeometry(0.13 * scale, 0.035 * scale, 6, 10, Math.PI * 0.72);
  mc.add(bananaGeo, mats.turmericYellow, composeMatrix(x - 0.02 * scale, fy + 0.05 * scale, z - 0.02 * scale, 0.35, 0.5, -0.4));
  mc.add(bananaGeo.clone(), mats.turmericYellow, composeMatrix(x + 0.05 * scale, fy + 0.06 * scale, z - 0.06 * scale, 0.42, 0.8, -0.25));
  // Coconut
  const coco = new THREE.SphereGeometry(0.1 * scale, 9, 7);
  coco.scale(0.86, 1.18, 0.86);
  mc.add(coco, getCocoMat(mats), composeMatrix(x + 0.01 * scale, fy + 0.12 * scale, z - 0.02 * scale, 0.25, 0.3, 0.2));
  // Red apple
  mc.add(
    new THREE.SphereGeometry(0.065 * scale, 8, 6),
    mats.crimson,
    composeMatrix(x - 0.17 * scale, fy + 0.05 * scale, z - 0.08 * scale),
  );

  if (withDiya) {
    buckets.diyas.push({
      x: x + 0.08 * scale,
      y: fy + 0.08 * scale,
      z: z + 0.15 * scale,
      scale: 0.78 * scale,
      phase: x * 1.7 + z * 2.3,
    });
  }
}

function getCocoMat(mats: GhatMaterials): THREE.Material {
  return mats.woodDark;
}

/**
 * Adds a semi-circular Chhath Soop (winnowing offering tray) with fruit offerings & diya.
 */
export function addSoopTray(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale = 1,
): void {
  const m = composeMatrix(x, y, z, 0, rotY, 0);
  // Flat woven tray base + raised rim
  const baseGeo = new THREE.CylinderGeometry(0.32 * scale, 0.29 * scale, 0.055 * scale, 12);
  baseGeo.scale(1.12, 1, 0.82);
  mc.add(baseGeo, mats.bamboo, m);
  // Back curved rim
  const rimGeo = new THREE.TorusGeometry(0.28 * scale, 0.032 * scale, 6, 12, Math.PI * 1.15);
  rimGeo.rotateX(Math.PI * 0.5);
  rimGeo.rotateZ(-0.2);
  mc.add(rimGeo, mats.vermilion, composeMatrix(x, y + 0.045 * scale, z, 0, rotY + Math.PI * 0.5, 0));

  // Offerings
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const local = (lx: number, ly: number, lz: number) => ({
    x: x + (lx * c + lz * s) * scale,
    y: y + ly * scale,
    z: z + (-lx * s + lz * c) * scale,
  });

  const o1 = local(-0.1, 0.07, 0.02);
  mc.add(new THREE.SphereGeometry(0.068 * scale, 8, 6), mats.marigoldOrange, composeMatrix(o1.x, o1.y, o1.z));
  const o2 = local(0.09, 0.07, -0.04);
  mc.add(new THREE.SphereGeometry(0.064 * scale, 8, 6), mats.crimson, composeMatrix(o2.x, o2.y, o2.z));
  const b1 = local(0.0, 0.08, -0.08);
  const bg = new THREE.TorusGeometry(0.11 * scale, 0.028 * scale, 5, 9, Math.PI * 0.72);
  mc.add(bg, mats.turmericYellow, composeMatrix(b1.x, b1.y, b1.z, 0.4, rotY, -0.25));
  const co = local(0.02, 0.09, 0.05);
  const cg = new THREE.SphereGeometry(0.075 * scale, 8, 6);
  cg.scale(0.85, 1.18, 0.85);
  mc.add(cg, getCocoMat(mats), composeMatrix(co.x, co.y, co.z, 0.3, rotY, 0.2));

  const dp = local(0.16, 0.035, 0.11);
  buckets.diyas.push({ x: dp.x, y: dp.y, z: dp.z, scale: 0.72 * scale, phase: x * 3.1 + z });
}

/**
 * Adds a tied ceremonial tripod bundle of Ganna (sugarcane) stalks with node rings & arching leaves.
 */
export function addSugarcaneBundle(
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  y: number,
  z: number,
  height = 2.85,
  stalkCount = 5,
  seedOffset = 0,
): void {
  const tieY = y + height * 0.56;
  const spread = 0.28;
  for (let i = 0; i < stalkCount; i++) {
    const a = (i / stalkCount) * Math.PI * 2 + seedOffset;
    const bx = x + Math.cos(a) * spread;
    const bz = z + Math.sin(a) * spread;
    const tx = x + Math.cos(a) * 0.04;
    const tz = z + Math.sin(a) * 0.04;
    const dir = new THREE.Vector3(tx - bx, height * 0.56, tz - bz);
    const len = height * (0.94 + (i % 2) * 0.12);
    const tiltX = Math.atan2(dir.z, dir.y);
    const tiltZ = -Math.atan2(dir.x, dir.y);
    const cx = bx + Math.sin(-tiltZ) * len * 0.5;
    const cy = y + Math.cos(tiltZ) * Math.cos(tiltX) * len * 0.5;
    const cz = bz + Math.sin(tiltX) * len * 0.5;

    mc.addCyl(0.038, 0.046, len, 6, cx, cy, cz, i % 2 === 0 ? mats.leafLight : mats.leafDark, tiltX, 0, tiltZ);

    // Subtle node rings along the sugarcane stalk
    for (let n = 1; n <= 4; n++) {
      const f = n * 0.18;
      mc.addCyl(
        0.052,
        0.052,
        0.03,
        6,
        bx + Math.sin(-tiltZ) * len * f,
        y + Math.cos(tiltZ) * Math.cos(tiltX) * len * f,
        bz + Math.sin(tiltX) * len * f,
        mats.ivoryCloth,
        tiltX,
        0,
        tiltZ,
      );
    }

    // Fan of arching sugarcane crown leaves
    const topX = bx + Math.sin(-tiltZ) * len;
    const topY = y + Math.cos(tiltZ) * Math.cos(tiltX) * len;
    const topZ = bz + Math.sin(tiltX) * len;
    for (let l = 0; l < 3; l++) {
      const la = a + (l - 1) * 0.95;
      const leafGeo = new THREE.ConeGeometry(0.055, 0.68, 4);
      leafGeo.scale(1, 1, 0.18);
      leafGeo.translate(0, 0.34, 0);
      mc.add(leafGeo, l === 1 ? mats.leafLight : mats.leafDark, composeMatrix(topX, topY, topZ, 0.45, la, 0.72 + l * 0.14));
    }
  }
  // Vermilion ceremonial tie ribbon around the bundle waist
  mc.addCyl(0.14, 0.14, 0.1, 10, x, tieY, z, mats.vermilion);
}

/**
 * Adds a handcrafted miniature Bihar Chhath devotee figurine.
 * Pose: 'soop' (holding offering basket forward), 'daura' (balancing basket overhead),
 *       'namaskar' (hands folded in prayer), 'kneel' (tending diyas), 'kurta' (male family member).
 */
export function addDevotee(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  x: number,
  y: number,
  z: number,
  rotY: number,
  sariMat: THREE.Material,
  trimMat: THREE.Material,
  pose: 'soop' | 'daura' | 'namaskar' | 'kneel' | 'kurta',
  scale = 1,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const world = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + (lx * c + lz * s) * scale,
    y + ly * scale,
    z + (-lx * s + lz * c) * scale,
  ];

  const isKneel = pose === 'kneel';
  const yDrop = isKneel ? -0.32 : 0;

  if (pose === 'kurta') {
    // Dhoti / kurta lower drape
    mc.addLathe(
      [
        [0.01, 0],
        [0.2, 0.02],
        [0.21, 0.32],
        [0.17, 0.65],
        [0.2, 0.92],
        [0.16, 1.0],
      ],
      10,
      x,
      y,
      z,
      mats.ivoryCloth,
      scale,
      rotY,
    );
    // Upper torso
    const [tx, ty, tz] = world(0, 1.12, 0);
    mc.addCyl(0.2, 0.16, 0.42, 10, tx, ty, tz, sariMat);
    // Saffron gamcha scarf across shoulders
    const [gx, gy, gz] = world(0.06, 1.24, 0.04);
    mc.addBox(0.11 * scale, 0.44 * scale, 0.36 * scale, gx, gy, gz, trimMat, 0.02, rotY, 0, -0.35);
    // Head
    const [hx, hy, hz] = world(0, 1.48, 0.01);
    mc.add(new THREE.SphereGeometry(0.135 * scale, 10, 8), mats.skinWarm, composeMatrix(hx, hy, hz));
    const [hrx, hry, hrz] = world(0, 1.54, -0.02);
    mc.add(new THREE.SphereGeometry(0.128 * scale, 9, 7), mats.hairDark, composeMatrix(hrx, hry, hrz));
    // Raised arms holding overhead daura basket
    for (const side of [-1, 1]) {
      const [ax, ay, az] = world(side * 0.22, 1.42, 0.06);
      mc.addCyl(0.052 * scale, 0.058 * scale, 0.42 * scale, 6, ax, ay, az, sariMat, -0.35, rotY, side * -0.22);
    }
    const [dx, dy, dz] = world(0, 1.62, 0.04);
    addDauraBasket(mc, mats, buckets, dx, dy, dz, 0.72 * scale, false);
    return;
  }

  // Draped pleated sari skirt
  const skirtPts: Array<[number, number]> = isKneel
    ? [
        [0.01, 0],
        [0.32, 0.02],
        [0.29, 0.26],
        [0.21, 0.5],
        [0.16, 0.62],
      ]
    : [
        [0.01, 0],
        [0.28, 0.02],
        [0.25, 0.36],
        [0.18, 0.72],
        [0.145, 0.9],
      ];
  mc.addLathe(skirtPts, 12, x, y, z, sariMat, scale, rotY);
  // Decorative gold/ivory hem border
  mc.addCyl(
    (isKneel ? 0.315 : 0.275) * scale,
    (isKneel ? 0.322 : 0.282) * scale,
    0.09 * scale,
    12,
    x,
    y + 0.07 * scale,
    z,
    trimMat,
  );

  // Blouse / torso
  const [tx, ty, tz] = world(0, 1.07 + yDrop, 0);
  mc.addCyl(0.165 * scale, 0.14 * scale, 0.36 * scale, 10, tx, ty, tz, trimMat);
  // Diagonal sari pallu sash swept across torso
  const [px, py, pz] = world(-0.02, 1.08 + yDrop, 0.02);
  mc.addBox(0.12 * scale, 0.5 * scale, 0.31 * scale, px, py, pz, sariMat, 0.02, rotY, 0, 0.42);
  // Draped veil over shoulder/head
  const [vx, vy, vz] = world(0, 1.46 + yDrop, -0.04);
  mc.add(new THREE.SphereGeometry(0.145 * scale, 10, 8), sariMat, composeMatrix(vx, vy, vz, 0, rotY, 0, 1.02, 1.04, 0.95));

  // Head & dark hair bun (juda)
  const [hx, hy, hz] = world(0, 1.44 + yDrop, 0.02);
  mc.add(new THREE.SphereGeometry(0.128 * scale, 10, 8), mats.skinWarm, composeMatrix(hx, hy, hz));
  const [bx, by, bz] = world(0, 1.43 + yDrop, -0.14);
  mc.add(new THREE.SphereGeometry(0.08 * scale, 8, 6), mats.hairDark, composeMatrix(bx, by, bz));
  // Tiny vermilion sindoor accent at crown parting
  const [sx, sy, sz] = world(0, 1.545 + yDrop, 0.065);
  mc.add(new THREE.SphereGeometry(0.028 * scale, 6, 4), mats.vermilion, composeMatrix(sx, sy, sz));

  // Arms & Chhath offering props
  if (pose === 'soop') {
    for (const side of [-1, 1]) {
      const [ax, ay, az] = world(side * 0.19, 1.18, 0.2);
      mc.addCyl(0.045 * scale, 0.05 * scale, 0.4 * scale, 6, ax, ay, az, mats.skinWarm, Math.PI * 0.45, rotY, side * -0.2);
    }
    const [ox, oy, oz] = world(0, 1.18, 0.44);
    addSoopTray(mc, mats, buckets, ox, oy, oz, rotY, 0.92 * scale);
  } else if (pose === 'daura') {
    for (const side of [-1, 1]) {
      const [ax, ay, az] = world(side * 0.2, 1.38, 0.06);
      mc.addCyl(0.045 * scale, 0.05 * scale, 0.38 * scale, 6, ax, ay, az, mats.skinWarm, -0.35, rotY, side * -0.18);
    }
    const [ox, oy, oz] = world(0, 1.56, 0.02);
    addDauraBasket(mc, mats, buckets, ox, oy, oz, 0.68 * scale, false);
  } else {
    // Namaskar / kneel tending diyas
    for (const side of [-1, 1]) {
      const [ax, ay, az] = world(side * 0.15, 1.12 + yDrop, 0.16);
      mc.addCyl(0.044 * scale, 0.048 * scale, 0.3 * scale, 6, ax, ay, az, mats.skinWarm, isKneel ? 1.15 : 0.78, rotY, side * 0.42);
    }
  }
}

/**
 * Adds an ornate riverfront sandstone & brass lantern lamp post (emissive core, no lights).
 */
export function addBrassLampPost(
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  y: number,
  z: number,
  height = 3.25,
  scale = 1,
): void {
  const s = scale;
  // Stepped sandstone pedestal
  mc.addBox(0.68 * s, 0.26 * s, 0.68 * s, x, y + 0.13 * s, z, mats.sandstoneDark, 0.04 * s);
  mc.addBox(0.52 * s, 0.34 * s, 0.52 * s, x, y + 0.43 * s, z, mats.sandstoneCarved, 0.03 * s);
  mc.addBox(0.56 * s, 0.1 * s, 0.56 * s, x, y + 0.64 * s, z, mats.tealPaint, 0.02 * s);
  // Turned dark bronze shaft
  const shaftH = height - 1.45 * s;
  mc.addLathe(
    [
      [0.16, 0],
      [0.11, 0.16],
      [0.14, 0.26],
      [0.075, 0.42],
      [0.068, shaftH * 0.72 / s],
      [0.12, shaftH * 0.85 / s],
      [0.07, shaftH / s],
    ],
    10,
    x,
    y + 0.68 * s,
    z,
    mats.bronzeDark,
    s,
  );
  // Lantern housing base & cage
  const ly = y + 0.68 * s + shaftH;
  mc.addBox(0.46 * s, 0.08 * s, 0.46 * s, x, ly + 0.04 * s, z, mats.brass, 0.015 * s);
  // Glowing amber glass lantern core
  mc.addCyl(0.17 * s, 0.14 * s, 0.42 * s, 6, x, ly + 0.28 * s, z, mats.lanternGlow, 0, 0, 0, {
    castShadow: false,
    receiveShadow: false,
  });
  // Corner cage bars
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    mc.addCyl(
      0.018 * s,
      0.018 * s,
      0.44 * s,
      5,
      x + Math.cos(a) * 0.22 * s,
      ly + 0.28 * s,
      z + Math.sin(a) * 0.22 * s,
      mats.bronzeDark,
    );
  }
  // Curved brass lotus roof cap & finial
  mc.addLathe(
    [
      [0.29, 0],
      [0.26, 0.06],
      [0.14, 0.18],
      [0.05, 0.28],
      [0.07, 0.33],
      [0.012, 0.48],
    ],
    10,
    x,
    ly + 0.48 * s,
    z,
    mats.brass,
    s,
  );
}

/**
 * Adds a tiered brass Deep Stambha (ceremonial temple lamp pillar) studded with glowing wicks.
 */
export function addDeepStambha(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  x: number,
  y: number,
  z: number,
  scale = 1,
): void {
  const s = scale;
  mc.addBox(0.56 * s, 0.22 * s, 0.56 * s, x, y + 0.11 * s, z, mats.sandstoneDark, 0.03 * s);
  mc.addLathe(
    [
      [0.22, 0],
      [0.16, 0.16],
      [0.09, 0.4],
      [0.12, 0.55],
      [0.075, 1.05],
      [0.1, 1.2],
      [0.06, 1.65],
      [0.08, 1.8],
      [0.02, 2.05],
    ],
    12,
    x,
    y + 0.22 * s,
    z,
    mats.brass,
    s,
  );

  // Three concentric lotus wick tiers
  const tiers: Array<[number, number, number]> = [
    [0.65, 0.34, 6],
    [1.18, 0.26, 5],
    [1.64, 0.19, 4],
  ];
  for (const [ty, tr, count] of tiers) {
    mc.addCyl(tr * s, tr * 0.45 * s, 0.06 * s, 12, x, y + (0.22 + ty) * s, z, mats.brass);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ty;
      buckets.diyas.push({
        x: x + Math.cos(a) * tr * 0.85 * s,
        y: y + (0.25 + ty) * s,
        z: z + Math.sin(a) * tr * 0.85 * s,
        scale: 0.62 * s,
        phase: a + x + z,
      });
    }
  }
  buckets.diyas.push({ x, y: y + 2.15 * s, z, scale: 0.72 * s, phase: x * 2 + z });
}

/**
 * Adds a marigold garland catenary string (populates instanced orange/yellow/vermilion
 * blossoms + green mango leaf spacers + hemp cord).
 */
export function addMarigoldGarland(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  sag: number,
  blossomCount: number,
  withTassels = false,
): void {
  const pts = sampleCatenary(p0, p1, sag, blossomCount);
  const curve = new THREE.CatmullRomCurve3(pts);
  const cord = new THREE.TubeGeometry(curve, Math.max(8, blossomCount), 0.018, 4, false);
  mc.add(cord, mats.rope, undefined, { castShadow: false, receiveShadow: false });

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i]!;
    if (i % 5 === 2 && i > 0 && i < pts.length - 1) {
      buckets.leaves.push({ pos: pt.clone().add(new THREE.Vector3(0, -0.09, 0)), rotY: i * 0.6, rotZ: (i % 2 === 0 ? 1 : -1) * 0.16 });
    }
    const mod = i % 4;
    if (mod === 0 || mod === 1) buckets.orange.push(pt);
    else if (mod === 2) buckets.yellow.push(pt);
    else buckets.vermilion.push(pt);
  }

  if (withTassels && pts.length >= 5) {
    const mid = pts[Math.floor(pts.length * 0.5)]!;
    for (let k = 1; k <= 3; k++) {
      const tp = mid.clone().add(new THREE.Vector3(0, -k * 0.15, 0));
      if (k === 3) buckets.vermilion.push(tp);
      else if (k === 2) buckets.yellow.push(tp);
      else buckets.orange.push(tp);
    }
  }
}

/**
 * Adds a sculpted miniature sacred peepal/banyan tree seated in an octagonal sandstone planter.
 */
export function addSacredTree(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  x: number,
  y: number,
  z: number,
  scale = 1,
): void {
  // Octagonal stone chabutra planter
  mc.addCyl(1.42 * scale, 1.52 * scale, 0.56 * scale, 8, x, y + 0.28 * scale, z, mats.sandstoneCarved);
  mc.addCyl(1.48 * scale, 1.48 * scale, 0.1 * scale, 8, x, y + 0.58 * scale, z, mats.sandstoneTrim);
  mc.addCyl(1.22 * scale, 1.26 * scale, 0.08 * scale, 8, x, y + 0.61 * scale, z, mats.sandstoneDark);

  // Small diyas perched on chabutra rim
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    buckets.diyas.push({
      x: x + Math.cos(a) * 1.32 * scale,
      y: y + 0.63 * scale,
      z: z + Math.sin(a) * 1.32 * scale,
      scale: 0.78,
      phase: a * 2.1 + x,
    });
  }

  // Sculpted curved trunk + primary limbs
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, y + 0.58 * scale, z),
    new THREE.Vector3(x + 0.16 * scale, y + 1.6 * scale, z - 0.08 * scale),
    new THREE.Vector3(x - 0.08 * scale, y + 2.8 * scale, z + 0.1 * scale),
    new THREE.Vector3(x + 0.04 * scale, y + 3.6 * scale, z),
  ]);
  mc.add(new THREE.TubeGeometry(trunkCurve, 10, 0.26 * scale, 7, false), mats.woodDark);

  const branches: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    [new THREE.Vector3(x + 0.02 * scale, y + 2.55 * scale, z), new THREE.Vector3(x + 1.05 * scale, y + 3.45 * scale, z + 0.45 * scale), 0.13],
    [new THREE.Vector3(x - 0.05 * scale, y + 2.75 * scale, z), new THREE.Vector3(x - 1.1 * scale, y + 3.55 * scale, z - 0.35 * scale), 0.12],
    [new THREE.Vector3(x, y + 2.9 * scale, z + 0.06 * scale), new THREE.Vector3(x + 0.2 * scale, y + 3.8 * scale, z + 0.95 * scale), 0.11],
  ];
  for (const [b0, b1, r] of branches) {
    const bc = new THREE.CatmullRomCurve3([b0, b0.clone().lerp(b1, 0.5).add(new THREE.Vector3(0, 0.25 * scale, 0)), b1]);
    mc.add(new THREE.TubeGeometry(bc, 6, r * scale, 6, false), mats.woodDark);
  }

  // Stylized sculpted foliage crown clusters (handcrafted diorama look)
  const clusters: Array<[number, number, number, number, number, THREE.Material]> = [
    [0, 4.15, 0, 1.35, 0.85, mats.foliageDeep],
    [1.05, 3.65, 0.45, 0.98, 0.72, mats.leafDark],
    [-1.08, 3.72, -0.32, 1.02, 0.7, mats.foliageDeep],
    [0.28, 3.85, 0.96, 0.88, 0.68, mats.leafDark],
    [-0.35, 3.92, -0.92, 0.92, 0.68, mats.foliageDeep],
    [0.52, 4.65, 0.25, 0.82, 0.62, mats.leafLight],
    [-0.45, 4.55, 0.2, 0.78, 0.6, mats.leafDark],
  ];
  for (const [cx, cy, cz, rx, ry, mat] of clusters) {
    const g = new THREE.DodecahedronGeometry(scale, 1);
    g.scale(rx, ry, rx * 0.96);
    mc.add(g, mat, composeMatrix(x + cx * scale, y + cy * scale, z + cz * scale, cx * 0.4, cz * 0.7, 0));
  }
}

/**
 * Builds the moored wooden Ganga country boat (nauka) extending over the river water.
 * Returns the animated boat pivot group.
 */
export function buildMooredBoat(
  parent: THREE.Group,
  staticMc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
): THREE.Group {
  const boatX = 5.4;
  const boatY = -0.62;
  const boatZ = 11.7;
  const boatRotY = -0.22; // Bow angled slightly toward the mooring bollard, welcoming hero view (+X, +Y, +Z)

  const boatGroup = new THREE.Group();
  boatGroup.name = 'ghat-moored-boat';
  boatGroup.position.set(boatX, boatY, boatZ);
  boatGroup.rotation.y = boatRotY;
  parent.add(boatGroup);

  const mc = new MeshCollector();
  const length = 5.6;
  const beam = 1.65;
  const depth = 0.56;

  // Double-ended planked wooden hull
  const hullGeo = createBoatHullGeometry(length, beam, depth);
  mc.add(hullGeo, mats.woodWarm);

  // Decorative Bihar teal & vermilion gunwale stripes along curved hull sides
  for (const side of [-1, 1]) {
    const stripePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const xn = u * 2 - 1;
      const absX = Math.abs(xn);
      const halfB = beam * 0.5 * Math.pow(Math.max(0, 1 - absX * absX), 0.72) + 0.025;
      const y = depth * 0.92 * Math.pow(absX, 2.35) + depth * (1 - 0.12 * absX * absX) + depth * 0.42 * Math.pow(absX, 2.8) - 0.06;
      stripePts.push(new THREE.Vector3(xn * length * 0.49, y, side * halfB));
    }
    const sc = new THREE.CatmullRomCurve3(stripePts);
    mc.add(new THREE.TubeGeometry(sc, 18, 0.048, 5, false), mats.tealPaint);
    const vrPts = stripePts.map((p) => p.clone().add(new THREE.Vector3(0, -0.085, 0)));
    mc.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vrPts), 18, 0.032, 4, false), mats.vermilion);
  }

  // Carved upturned prow & stern brass finials
  for (const dir of [-1, 1]) {
    const px = dir * (length * 0.49);
    const py = depth * 2.22;
    mc.addCyl(0.055, 0.075, 0.28, 7, px, py, 0, mats.woodDark, 0, 0, dir * -0.35);
    mc.add(new THREE.SphereGeometry(0.075, 8, 6), mats.brass, composeMatrix(px + dir * 0.06, py + 0.15, 0));
  }

  // Wooden bench thwarts & internal ribs
  const thwartXs = [-1.45, -0.55, 0.45, 1.38];
  for (const tx of thwartXs) {
    const absX = Math.abs(tx / (length * 0.5));
    const span = beam * Math.pow(Math.max(0.1, 1 - absX * absX), 0.72) * 0.92;
    const ty = depth * (0.72 + 0.35 * absX * absX);
    mc.addBox(0.28, 0.06, span, tx, ty, 0, mats.woodDark, 0.015);
  }

  // Arched bamboo-mat canopy (chhappar) over mid-aft section
  const canopyArchPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    canopyArchPts.push(new THREE.Vector3(0, 0.58 + Math.sin(a) * 0.86, Math.cos(a) * 0.82));
  }
  const canopyShape = new THREE.Shape();
  for (let i = 0; i < canopyArchPts.length; i++) {
    const p = canopyArchPts[i]!;
    if (i === 0) canopyShape.moveTo(p.z, p.y);
    else canopyShape.lineTo(p.z, p.y);
  }
  for (let i = canopyArchPts.length - 1; i >= 0; i--) {
    const p = canopyArchPts[i]!;
    canopyShape.lineTo(p.z * 0.93, p.y - 0.06);
  }
  canopyShape.closePath();
  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, { depth: 1.75, bevelEnabled: false });
  canopyGeo.rotateY(Math.PI * 0.5);
  canopyGeo.translate(-1.35, 0, 0);
  mc.add(canopyGeo, mats.bamboo);

  // Canopy dark bamboo hoop ribs & vermilion trim edge
  for (const hx of [-1.32, -0.47, 0.38]) {
    const hoopPts = canopyArchPts.map((p) => new THREE.Vector3(hx, p.y + 0.01, p.z * 1.01));
    mc.add(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoopPts), 14, 0.032, 5, false),
      hx === 0.38 ? mats.vermilion : mats.woodDark,
    );
  }

  // Hanging brass bow lantern on curved iron arm at -X prow
  const lanternX = -length * 0.42;
  const lanternBase = new THREE.Vector3(lanternX, depth * 1.6, 0);
  const armCurve = new THREE.CatmullRomCurve3([
    lanternBase,
    new THREE.Vector3(lanternX - 0.12, depth * 2.55, 0),
    new THREE.Vector3(lanternX - 0.48, depth * 2.7, 0),
    new THREE.Vector3(lanternX - 0.58, depth * 2.48, 0),
  ]);
  mc.add(new THREE.TubeGeometry(armCurve, 10, 0.025, 5, false), mats.bronzeDark);
  mc.add(
    new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6),
    mats.lanternGlow,
    composeMatrix(lanternX - 0.58, depth * 2.28, 0),
    { castShadow: false, receiveShadow: false },
  );
  mc.addCyl(0.16, 0.04, 0.1, 6, lanternX - 0.58, depth * 2.44, 0, mats.brass);
  mc.addCyl(0.08, 0.14, 0.05, 6, lanternX - 0.58, depth * 2.14, 0, mats.brass);

  // Wooden oar resting across gunwale
  mc.addCyl(0.028, 0.032, 2.75, 6, 0.9, 0.68, 0.52, mats.woodDark, 0.12, 0.22, Math.PI * 0.48);
  mc.addBox(0.58, 0.032, 0.18, 2.18, 0.56, 0.78, mats.woodWarm, 0.01, 0.22, 0.12, -0.05);

  // Folded teal & vermilion shawl on bench + Daura basket in bow
  mc.addBox(0.36, 0.12, 0.56, 0.45, 0.54, -0.1, mats.raniMagenta, 0.03, 0.15);
  mc.addBox(0.32, 0.08, 0.34, 1.38, 0.56, 0.12, mats.tealBright, 0.02, -0.2);

  // Mini glowing boat diyas (merged straight into boatGroup so they bob with the boat!)
  const boatDiyaCoords: Array<[number, number, number]> = [
    [length * 0.36, depth * 1.18, 0],
    [-length * 0.34, depth * 1.14, 0],
    [0.92, depth * 0.95, -0.45],
  ];
  for (const [dx, dy, dz] of boatDiyaCoords) {
    mc.addCyl(0.085, 0.05, 0.055, 8, dx, dy, dz, mats.clay);
    mc.add(new THREE.ConeGeometry(0.04, 0.14, 6), mats.flameCore, composeMatrix(dx, dy + 0.09, dz), {
      castShadow: false,
      receiveShadow: false,
    });
  }

  // Boat marigold string along canopy edge
  const canopyGarland = sampleCatenary(
    new THREE.Vector3(0.42, 0.72, 0.8),
    new THREE.Vector3(0.42, 0.72, -0.8),
    -0.68,
    13,
  );
  for (let i = 0; i < canopyGarland.length; i++) {
    const p = canopyGarland[i]!;
    const gMat = i % 3 === 0 ? mats.turmericYellow : i % 3 === 1 ? mats.marigoldOrange : mats.vermilion;
    mc.add(new THREE.SphereGeometry(0.075, 6, 5), gMat, composeMatrix(p.x, p.y, p.z), {
      castShadow: false,
      receiveShadow: false,
    });
  }

  mc.flush(boatGroup, 'boat');

  // Static mooring post driven into water off the right-center pier + catenary mooring rope
  const postX = 3.65;
  const postZ = 10.55;
  staticMc.addCyl(0.14, 0.16, 1.55, 8, postX, -0.15, postZ, mats.woodDark);
  staticMc.addCyl(0.17, 0.15, 0.14, 8, postX, 0.62, postZ, mats.brass);
  // Rope coils around bollard
  for (let r = 0; r < 3; r++) {
    const coil = new THREE.TorusGeometry(0.165, 0.028, 5, 12);
    coil.rotateX(Math.PI * 0.5);
    staticMc.add(coil, mats.rope, composeMatrix(postX, 0.25 + r * 0.06, postZ));
  }
  // Connect bollard to boat prow anchor
  const prowAnchor = new THREE.Vector3(-length * 0.44, depth * 1.48, 0)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), boatRotY)
    .add(new THREE.Vector3(boatX, boatY, boatZ));
  const ropePts = sampleCatenary(new THREE.Vector3(postX, 0.34, postZ), prowAnchor, 0.36, 12);
  staticMc.add(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts), 14, 0.028, 5, false),
    mats.rope,
    undefined,
    { castShadow: false, receiveShadow: false },
  );

  // Small unused helper reference kept for signature parity with other builders
  void buckets;
  return boatGroup;
}
