import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Curated Bihar Chhath Puja sunset palette matched directly to public/art/ghat.svg.
 */
export const PALETTE = {
  // Sunset marigold / saffron / glowing flame
  flameCore: 0xfffce8,
  flameCream: 0xfff2a4,
  flameGold: 0xffea72,
  turmeric: 0xffdc58,
  marigoldGold: 0xffc250,
  marigoldWarm: 0xfab643,
  marigoldOrange: 0xff9e24,
  saffron: 0xf5a220,
  saffronDeep: 0xe65b19,
  sunsetOrange: 0xe66927,
  amberDeep: 0xd9541c,

  // Ochre sandstone / terracotta / carved masonry
  ivory: 0xffeed6,
  ivoryWarm: 0xf5dfc3,
  limestone: 0xccb5a2,
  sandOchre: 0xea9744,
  sandWarm: 0xcf8237,
  sandMid: 0xc85f34,
  sandRust: 0xcd5827,
  sandTerracotta: 0xac4d30,
  sandOchreDark: 0x9e492c,
  sandWet: 0x63351d,
  clay: 0x8c2c16,
  woodWarm: 0x77342b,
  woodDark: 0x452019,

  // Deep plum shadow / recessed stone / hair
  plumDeep: 0x221024,
  plumShadow: 0x37182b,
  plumStone: 0x4d1d38,
  plumMid: 0x6a2538,
  plumWine: 0x54232d,

  // Vermilion / crimson / festival saris
  vermilion: 0xd8322c,
  crimson: 0xc7282e,
  sindoor: 0xa93638,
  maroon: 0x8a3135,
  raniMagenta: 0xb52662,
  roseCoral: 0xf56ca0,
  coralFlame: 0xff6e45,
  plumSari: 0x6d173d,

  // Teal accents (river painted border, doors, saris, boat stripe)
  tealDark: 0x0f3f45,
  tealDeep: 0x186b6e,
  tealBright: 0x4ec2b8,

  // Botanical (sugarcane, mango leaves, sacred peepal/banana foliage)
  leafLight: 0x92a944,
  leafMid: 0x5b7029,
  leafDark: 0x4b5e25,
  foliageDeep: 0x2d4a3a,

  // Metals & bamboo & skin
  brass: 0xe29f1f,
  brassLight: 0xf7c95c,
  bronzeDark: 0x7c4c1b,
  bamboo: 0xd6a652,
  bambooDark: 0xa4742d,
  rope: 0xb89668,
  skinWarm: 0xa86442,
  skinLight: 0xc07a52,
} as const;

export interface GhatMaterials {
  sandstoneMain: THREE.MeshStandardMaterial;
  sandstoneTrim: THREE.MeshStandardMaterial;
  sandstoneCarved: THREE.MeshStandardMaterial;
  sandstoneDark: THREE.MeshStandardMaterial;
  sandstoneWet: THREE.MeshStandardMaterial;
  ivoryPlaster: THREE.MeshStandardMaterial;
  friezeBand: THREE.MeshStandardMaterial;
  plumRecess: THREE.MeshStandardMaterial;
  rangoliFloor: THREE.MeshStandardMaterial;

  tealPaint: THREE.MeshStandardMaterial;
  tealBright: THREE.MeshStandardMaterial;
  vermilion: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
  maroon: THREE.MeshStandardMaterial;
  raniMagenta: THREE.MeshStandardMaterial;
  roseCoral: THREE.MeshStandardMaterial;
  saffronCloth: THREE.MeshStandardMaterial;
  marigoldOrange: THREE.MeshStandardMaterial;
  turmericYellow: THREE.MeshStandardMaterial;
  ivoryCloth: THREE.MeshStandardMaterial;
  plumSari: THREE.MeshStandardMaterial;

  woodWarm: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  clay: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;

  leafLight: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;

  brass: THREE.MeshStandardMaterial;
  bronzeDark: THREE.MeshStandardMaterial;

  skinWarm: THREE.MeshStandardMaterial;
  hairDark: THREE.MeshStandardMaterial;

  // Emissive only (no lights!)
  flameCore: THREE.MeshStandardMaterial;
  flameOuter: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  sanctumGlow: THREE.MeshStandardMaterial;
  incenseGlow: THREE.MeshStandardMaterial;
}

/** Deterministic PRNG so the miniature layout is identical every load. */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D canvas context');
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Warm tactile ochre ashlar sandstone with subtle hand-chiseled variation and mortar lines. */
function createSandstoneTexture(
  baseHex: string,
  altHex: string,
  mortarHex: string,
  seed: number,
  rows = 6,
  cols = 4,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const rng = makeRng(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const rowH = size / rows;
  const colW = size / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const shade = rng();
      ctx.fillStyle = shade > 0.45 ? baseHex : altHex;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      // Warm hand-painted tonal wash inside each block
      ctx.fillStyle = shade > 0.7 ? 'rgba(255,238,214,0.12)' : 'rgba(77,29,56,0.10)';
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH * 0.42);
      // Subtle lower bevel edge
      ctx.fillStyle = mortarHex;
      ctx.fillRect(x, y, colW, 2.5);
      ctx.fillRect(x, y, 2, rowH);

      const bv = Math.floor(110 + shade * 60);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
      bctx.fillStyle = '#262626';
      bctx.fillRect(x, y, colW, 3);
      bctx.fillRect(x, y, 2.5, rowH);
    }
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 1100; i++) {
    const gx = rng() * size;
    const gy = rng() * size;
    const gr = 1 + rng() * 1.8;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,238,214,0.08)' : 'rgba(55,24,43,0.10)';
    ctx.fillRect(gx, gy, gr, gr);
    bctx.fillStyle = rng() > 0.5 ? 'rgba(220,220,220,0.18)' : 'rgba(40,40,40,0.18)';
    bctx.fillRect(gx, gy, gr, gr);
  }

  return {
    map: configureTexture(c, 1, 1, true),
    bump: configureTexture(bc, 1, 1, false),
  };
}

/** Bihari decorative painted frieze: teal band with ivory scalloped diamond motifs & vermilion trim. */
function createFriezeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#0f3f45';
  ctx.fillRect(0, 0, 256, 64);

  // Top & bottom vermilion/gold borders
  ctx.fillStyle = '#d8322c';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 56, 256, 8);
  ctx.fillStyle = '#ffc250';
  ctx.fillRect(0, 8, 256, 4);
  ctx.fillRect(0, 52, 256, 4);

  // Repeating teal diamonds & ivory lotus dots
  for (let i = 0; i < 8; i++) {
    const cx = i * 32 + 16;
    const cy = 32;
    ctx.fillStyle = '#186b6e';
    ctx.beginPath();
    ctx.moveTo(cx, 15);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx, 49);
    ctx.lineTo(cx - 12, cy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffeed6';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#4ec2b8';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffdc58';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffeed6';
    ctx.beginPath();
    ctx.arc(i * 32, 32, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTexture(c, 2, 1, true);
}

/** Courtyard ceremonial rangoli / alpana lotus mandala painted on ochre stone. */
function createRangoliTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#c97e38';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Concentric rings
  const rings: Array<[number, string]> = [
    [118, '#a93638'],
    [108, '#ffeed6'],
    [98, '#186b6e'],
    [90, '#c97e38'],
    [68, '#d8322c'],
    [56, '#ffc250'],
    [40, '#ffeed6'],
    [22, '#e65b19'],
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer 16 lotus petals in ivory & vermilion
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#ffeed6' : '#ffdc58';
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(14, -78, 0, -98);
    ctx.quadraticCurveTo(-14, -78, 0, -56);
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? '#d8322c' : '#4ec2b8';
    ctx.beginPath();
    ctx.arc(0, -78, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inner 8-petal star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#fffce8';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(10, -34, 0, -48);
    ctx.quadraticCurveTo(-10, -34, 0, -14);
    ctx.fill();
    ctx.restore();
  }

  // Center marigold dot
  ctx.fillStyle = '#ffea72';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(c, 1, 1, true);
}

/** Woven bamboo texture for baskets & boat canopy. */
function createBambooTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#b98639';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      const parity = ((x / 16) + (y / 16)) % 2 === 0;
      ctx.fillStyle = parity ? '#e3b35a' : '#9c6c28';
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = parity ? '#c79340' : '#7f531d';
      if (parity) {
        ctx.fillRect(x + 1, y + 12, 14, 3);
      } else {
        ctx.fillRect(x + 12, y + 1, 3, 14);
      }
    }
  }
  return configureTexture(c, 2, 2, true);
}

/** Dark weathered timber plank texture for the Ganga nauka boat. */
function createWoodTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rng = makeRng(4207);
  ctx.fillStyle = '#682c20';
  ctx.fillRect(0, 0, 128, 128);
  for (let p = 0; p < 8; p++) {
    const y = p * 16;
    ctx.fillStyle = rng() > 0.5 ? '#7c3828' : '#5e261c';
    ctx.fillRect(0, y + 1, 128, 14);
    ctx.fillStyle = '#3c1814';
    ctx.fillRect(0, y, 128, 1.5);
    for (let s = 0; s < 14; s++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(207,130,55,0.12)' : 'rgba(34,16,36,0.18)';
      ctx.fillRect(rng() * 110, y + 2 + rng() * 10, 12 + rng() * 24, 1.2);
    }
  }
  return configureTexture(c, 2, 1, true);
}

export function createGhatMaterials(): GhatMaterials {
  const sandMain = createSandstoneTexture('#de8f43', '#c87734', '#6d3528', 101, 6, 4);
  const sandCarved = createSandstoneTexture('#d9813a', '#ba632c', '#54232d', 202, 8, 4);
  const sandDark = createSandstoneTexture('#9e492c', '#823823', '#3b1922', 303, 5, 4);
  const sandWet = createSandstoneTexture('#6a3726', '#4a2626', '#1c1824', 404, 4, 4);
  const friezeTex = createFriezeTexture();
  const rangoliTex = createRangoliTexture();
  const bambooTex = createBambooTexture();
  const woodTex = createWoodTexture();

  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);

  return {
    sandstoneMain: std({
      map: sandMain.map,
      bumpMap: sandMain.bump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.03,
    }),
    sandstoneTrim: std({
      color: PALETTE.sandOchre,
      bumpMap: sandMain.bump,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.04,
    }),
    sandstoneCarved: std({
      map: sandCarved.map,
      bumpMap: sandCarved.bump,
      bumpScale: 0.055,
      roughness: 0.82,
      metalness: 0.04,
    }),
    sandstoneDark: std({
      map: sandDark.map,
      bumpMap: sandDark.bump,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.04,
    }),
    sandstoneWet: std({
      map: sandWet.map,
      bumpMap: sandWet.bump,
      bumpScale: 0.035,
      roughness: 0.28,
      metalness: 0.14,
    }),
    ivoryPlaster: std({
      color: PALETTE.ivory,
      bumpMap: sandMain.bump,
      bumpScale: 0.015,
      roughness: 0.78,
      metalness: 0.02,
    }),
    friezeBand: std({
      map: friezeTex,
      roughness: 0.72,
      metalness: 0.05,
    }),
    plumRecess: std({
      color: PALETTE.plumStone,
      roughness: 0.92,
      metalness: 0.02,
    }),
    rangoliFloor: std({
      map: rangoliTex,
      roughness: 0.82,
      metalness: 0.02,
    }),

    tealPaint: std({ color: PALETTE.tealDeep, roughness: 0.62, metalness: 0.08 }),
    tealBright: std({ color: PALETTE.tealBright, roughness: 0.56, metalness: 0.08 }),
    vermilion: std({ color: PALETTE.vermilion, roughness: 0.66, metalness: 0.04 }),
    crimson: std({ color: PALETTE.crimson, roughness: 0.68, metalness: 0.04 }),
    maroon: std({ color: PALETTE.maroon, roughness: 0.72, metalness: 0.04 }),
    raniMagenta: std({ color: PALETTE.raniMagenta, roughness: 0.68, metalness: 0.04 }),
    roseCoral: std({ color: PALETTE.roseCoral, roughness: 0.66, metalness: 0.03 }),
    saffronCloth: std({
      color: PALETTE.sunsetOrange,
      emissive: PALETTE.amberDeep,
      emissiveIntensity: 0.16,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    marigoldOrange: std({
      color: PALETTE.marigoldOrange,
      emissive: PALETTE.sunsetOrange,
      emissiveIntensity: 0.14,
      roughness: 0.78,
      metalness: 0.02,
    }),
    turmericYellow: std({
      color: PALETTE.turmeric,
      emissive: PALETTE.marigoldWarm,
      emissiveIntensity: 0.16,
      roughness: 0.76,
      metalness: 0.02,
    }),
    ivoryCloth: std({ color: PALETTE.ivoryWarm, roughness: 0.8, metalness: 0.01 }),
    plumSari: std({ color: PALETTE.plumSari, roughness: 0.72, metalness: 0.04 }),

    woodWarm: std({ map: woodTex, roughness: 0.82, metalness: 0.04 }),
    woodDark: std({ color: PALETTE.woodDark, roughness: 0.86, metalness: 0.04 }),
    bamboo: std({ map: bambooTex, roughness: 0.82, metalness: 0.02 }),
    clay: std({ color: PALETTE.clay, roughness: 0.88, metalness: 0.02 }),
    rope: std({ color: PALETTE.rope, roughness: 0.94, metalness: 0.0 }),

    leafLight: std({ color: PALETTE.leafLight, roughness: 0.72, metalness: 0.02 }),
    leafDark: std({ color: PALETTE.leafDark, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide }),
    foliageDeep: std({ color: PALETTE.foliageDeep, roughness: 0.84, metalness: 0.02 }),

    brass: std({ color: PALETTE.brass, roughness: 0.3, metalness: 0.82 }),
    bronzeDark: std({ color: PALETTE.bronzeDark, roughness: 0.44, metalness: 0.68 }),

    skinWarm: std({ color: PALETTE.skinWarm, roughness: 0.76, metalness: 0.02 }),
    hairDark: std({ color: PALETTE.plumDeep, roughness: 0.72, metalness: 0.05 }),

    flameCore: std({
      color: PALETTE.flameCore,
      emissive: PALETTE.flameGold,
      emissiveIntensity: 3.4,
      roughness: 0.2,
      metalness: 0,
      toneMapped: false,
    }),
    flameOuter: std({
      color: PALETTE.marigoldGold,
      emissive: PALETTE.marigoldOrange,
      emissiveIntensity: 2.3,
      roughness: 0.25,
      metalness: 0,
      transparent: true,
      opacity: 0.82,
      toneMapped: false,
    }),
    lanternGlow: std({
      color: PALETTE.flameCream,
      emissive: PALETTE.marigoldGold,
      emissiveIntensity: 2.5,
      roughness: 0.2,
      metalness: 0,
      toneMapped: false,
    }),
    sanctumGlow: std({
      color: PALETTE.flameGold,
      emissive: PALETTE.sunsetOrange,
      emissiveIntensity: 2.1,
      roughness: 0.4,
      metalness: 0,
      toneMapped: false,
    }),
    incenseGlow: std({
      color: PALETTE.ivory,
      emissive: PALETTE.marigoldWarm,
      emissiveIntensity: 0.65,
      roughness: 0.9,
      metalness: 0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  };
}

/**
 * Ensures any BufferGeometry can be safely merged:
 * non-indexed, has position + normal + uv, no extra attributes.
 */
export function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!geo.attributes['normal']) {
    geo.computeVertexNormals();
  }
  const pos = geo.attributes['position'] as THREE.BufferAttribute;
  if (!geo.attributes['uv']) {
    const uvs = new Float32Array(pos.count * 2);
    // Box-style triplanar UV synthesis scaled for sandstone grain
    const norm = geo.attributes['normal'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ax = Math.abs(norm.getX(i));
      const ay = Math.abs(norm.getY(i));
      const az = Math.abs(norm.getZ(i));
      if (ay >= ax && ay >= az) {
        uvs[i * 2] = px * 0.45;
        uvs[i * 2 + 1] = pz * 0.45;
      } else if (ax >= az) {
        uvs[i * 2] = pz * 0.45;
        uvs[i * 2 + 1] = py * 0.45;
      } else {
        uvs[i * 2] = px * 0.45;
        uvs[i * 2 + 1] = py * 0.45;
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  // Keep only position, normal, uv
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      geo.deleteAttribute(key);
    }
  }
  return geo;
}

/**
 * Collects static geometries grouped by Material so the entire miniature
 * compiles into ~1 draw call per unique material.
 */
export class MeshCollector {
  private buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();

  add(
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    matrix?: THREE.Matrix4,
    options?: { castShadow?: boolean; receiveShadow?: boolean },
  ): void {
    const g = normalizeForMerge(geo);
    if (matrix) g.applyMatrix4(matrix);
    let bucket = this.buckets.get(material);
    if (!bucket) {
      bucket = {
        geos: [],
        castShadow: options?.castShadow ?? true,
        receiveShadow: options?.receiveShadow ?? true,
      };
      this.buckets.set(material, bucket);
    }
    bucket.geos.push(g);
    geo.dispose();
  }

  addBox(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    bevel = 0,
    rotY = 0,
    rotX = 0,
    rotZ = 0,
    options?: { castShadow?: boolean; receiveShadow?: boolean },
  ): void {
    const geo = bevel > 0 ? createBeveledBox(w, h, d, bevel) : new THREE.BoxGeometry(w, h, d);
    const m = composeMatrix(x, y, z, rotX, rotY, rotZ);
    this.add(geo, material, m, options);
  }

  addCyl(
    rTop: number,
    rBot: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
    options?: { castShadow?: boolean; receiveShadow?: boolean },
  ): void {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    this.add(geo, material, composeMatrix(x, y, z, rotX, rotY, rotZ), options);
  }

  addLathe(
    pts: Array<[number, number]>,
    segs: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    scale = 1,
    rotY = 0,
    options?: { castShadow?: boolean; receiveShadow?: boolean },
  ): void {
    const vpts = pts.map(([r, py]) => new THREE.Vector2(Math.max(0.0005, r * scale), py * scale));
    const geo = new THREE.LatheGeometry(vpts, segs);
    this.add(geo, material, composeMatrix(x, y, z, 0, rotY, 0), options);
  }

  flush(parent: THREE.Group, prefix = 'ghat'): number {
    let drawCount = 0;
    for (const [mat, bucket] of this.buckets.entries()) {
      if (bucket.geos.length === 0) continue;
      const merged =
        bucket.geos.length === 1 ? bucket.geos[0]! : mergeGeometries(bucket.geos, false);
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = `${prefix}-${drawCount}`;
        mesh.castShadow = bucket.castShadow;
        mesh.receiveShadow = bucket.receiveShadow;
        parent.add(mesh);
        drawCount++;
      }
      if (bucket.geos.length > 1) {
        for (const g of bucket.geos) g.dispose();
      }
    }
    this.buckets.clear();
    return drawCount;
  }
}

const _tmpPos = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);

export function composeMatrix(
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

/** Tactile chamfered/beveled stone block centered at (0,0,0). */
export function createBeveledBox(w: number, h: number, d: number, bevel: number): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.22, h * 0.35, d * 0.22);
  const iw = Math.max(0.01, w - b * 2);
  const id = Math.max(0.01, d - b * 2);
  const ih = Math.max(0.005, h - b * 2);
  const hw = iw * 0.5;
  const hd = id * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: ih,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
  });
  // Rotate so depth axis becomes Y
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -ih * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Classic Indian Nagara curvilinear Rekha-Prasada shikhara with stepped
 * pancha-ratha projections on all 4 sides and gentle parabolic taper.
 * Origin at bottom center y=0; rises to y=height.
 */
export function createNagaraShikharaGeometry(
  baseHalfWidth: number,
  topHalfWidth: number,
  height: number,
  rings = 22,
  curvePow = 1.65,
): THREE.BufferGeometry {
  // 20-vertex pancha-ratha stepped plan outline (CCW in XZ plane, unit half-size)
  const unitPlan: Array<[number, number]> = [
    [-0.36, 1.0],
    [0.36, 1.0],
    [0.36, 0.86],
    [0.68, 0.86],
    [0.68, 0.68],
    [0.86, 0.68],
    [0.86, 0.36],
    [1.0, 0.36],
    [1.0, -0.36],
    [0.86, -0.36],
    [0.86, -0.68],
    [0.68, -0.68],
    [0.68, -0.86],
    [0.36, -0.86],
    [0.36, -1.0],
    [-0.36, -1.0],
    [-0.36, -0.86],
    [-0.68, -0.86],
    [-0.68, -0.68],
    [-0.86, -0.68],
    [-0.86, -0.36],
    [-1.0, -0.36],
    [-1.0, 0.36],
    [-0.86, 0.36],
    [-0.86, 0.68],
    [-0.68, 0.68],
    [-0.68, 0.86],
    [-0.36, 0.86],
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const segCount = unitPlan.length;

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    // Graceful Nagara rekha parabolic taper + subtle carved bhumi ribbing
    const taper = Math.pow(t, curvePow);
    const rib = r > 0 && r < rings ? Math.sin(t * Math.PI * 18) * 0.028 * (1 - t * 0.5) : 0;
    const hw = THREE.MathUtils.lerp(baseHalfWidth, topHalfWidth, taper) + rib * baseHalfWidth;
    const y = t * height;

    for (let s = 0; s <= segCount; s++) {
      const pt = unitPlan[s % segCount]!;
      positions.push(pt[0] * hw, y, pt[1] * hw);
      uvs.push((s / segCount) * 4, t * 3.5);
    }
  }

  const stride = segCount + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segCount; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  // Cap top so no hollow hole looking downward
  const topCenterIdx = positions.length / 3;
  positions.push(0, height, 0);
  uvs.push(0.5, 0.5);
  const topRingStart = rings * stride;
  for (let s = 0; s < segCount; s++) {
    indices.push(topRingStart + s, topRingStart + s + 1, topCenterIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ribbed lotus-stone Amalaka disc crowning a Nagara shikhara.
 */
export function createAmalakaGeometry(
  radius: number,
  height: number,
  lobes = 20,
  radialSegs = 48,
): THREE.BufferGeometry {
  const latSegs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= latSegs; i++) {
    const v = i / latSegs;
    const phi = (v - 0.5) * Math.PI; // -pi/2..pi/2
    const y = Math.sin(phi) * height * 0.5;
    const ringR = Math.max(0.01, Math.cos(phi)) * radius;
    const lobeAmp = 0.14 * Math.cos(phi);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const flute = 1 + lobeAmp * Math.cos(theta * lobes);
      positions.push(Math.cos(theta) * ringR * flute, y, Math.sin(theta) * ringR * flute);
      uvs.push(u * 2, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-foil cusped North-Indian/Bihari stone arch panel with extruded thickness.
 * Spans x in [-width/2, width/2], y in [0, height], centered around z=0.
 */
export function createCuspedArchPanel(
  width: number,
  height: number,
  openingW: number,
  openingH: number,
  thickness: number,
  cusps = 5,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const ow = openingW * 0.5;
  const springY = openingH * 0.56;
  const archR = openingH - springY;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-ow, 0);
  shape.lineTo(-ow, springY);

  // Scalloped multi-foil cusped curve from left spring to crown to right spring
  const steps = 40;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const angle = Math.PI - t * Math.PI; // pi -> 0
    const cuspWave = Math.abs(Math.sin(t * Math.PI * cusps));
    // Pointed apex at t=0.5
    const peakBoost = 1 + 0.16 * Math.pow(1 - Math.abs(t - 0.5) * 2, 2.4);
    const rScale = 0.88 + 0.12 * cuspWave;
    const px = Math.cos(angle) * ow * rScale;
    const py = springY + Math.sin(angle) * archR * rScale * peakBoost;
    shape.lineTo(px, py);
  }

  shape.lineTo(ow, springY);
  shape.lineTo(ow, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.03, thickness * 0.2),
    bevelSize: Math.min(0.025, thickness * 0.18),
    bevelSegments: 1,
    curveSegments: 12,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Fluted onion/lotus dome (LatheGeometry with subtle radial petal flutes).
 */
export function createLotusDomeGeometry(
  radius: number,
  height: number,
  flutes = 16,
): THREE.BufferGeometry {
  const rings = 18;
  const radial = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    let rFactor: number;
    if (t < 0.16) {
      // Slight drum swell
      rFactor = THREE.MathUtils.lerp(0.82, 0.96, t / 0.16);
    } else if (t < 0.5) {
      // Full onion belly
      const u = (t - 0.16) / 0.34;
      rFactor = 0.96 + Math.sin(u * Math.PI * 0.5) * 0.08;
    } else {
      // Graceful ogee point to apex
      const u = (t - 0.5) / 0.5;
      rFactor = 1.04 * Math.pow(1 - u, 1.35) * (1 - 0.25 * u * u);
    }
    const r = Math.max(0.008, radius * rFactor);
    const y = t * height;
    const fluteDepth = t > 0.08 && t < 0.92 ? 0.045 * Math.sin(t * Math.PI) : 0;

    for (let j = 0; j <= radial; j++) {
      const u = j / radial;
      const theta = u * Math.PI * 2;
      const f = 1 + fluteDepth * Math.cos(theta * flutes);
      positions.push(Math.cos(theta) * r * f, y, Math.sin(theta) * r * f);
      uvs.push(u * 2, t);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates sample points along a sagging catenary arc between two 3D points.
 */
export function sampleCatenary(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  sag: number,
  count: number,
): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const pt = new THREE.Vector3().lerpVectors(p0, p1, t);
    pt.y -= 4 * sag * t * (1 - t);
    out.push(pt);
  }
  return out;
}

/**
 * Creates a smooth double-ended upturned Ganga wooden boat (nauka) hull geometry
 * with exterior & interior wall thickness. Length along X, width along Z, keel at y=0.
 */
export function createBoatHullGeometry(length: number, beam: number, depth: number): THREE.BufferGeometry {
  const uSegs = 26;
  const vSegs = 10;
  const wallT = 0.065;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const sampleProfile = (u: number, v: number, inner: boolean): [number, number, number] => {
    const xNorm = u * 2 - 1; // -1..1
    const absX = Math.abs(xNorm);
    // Pointed graceful bow & stern
    const halfBeam = beam * 0.5 * Math.pow(Math.max(0, 1 - absX * absX), 0.72);
    // Rocker (upturned prow and stern)
    const rocker = depth * 0.92 * Math.pow(absX, 2.35);
    const sheerExtra = depth * 0.42 * Math.pow(absX, 2.8);
    // Cross-section curve v in [-1, 1]
    const vAbs = Math.abs(v);
    const zSign = v < 0 ? -1 : 1;
    const z = zSign * Math.max(0.002, halfBeam - (inner ? wallT * 0.78 : 0)) * Math.pow(vAbs, 0.76);
    const hullH = depth * (1 - 0.12 * absX * absX) + sheerExtra;
    const y = rocker + Math.pow(vAbs, 1.95) * hullH + (inner ? wallT * 0.85 : 0);
    const x = xNorm * length * 0.5 * (inner ? 0.96 : 1.0);
    return [x, y, z];
  };

  const addShell = (inner: boolean) => {
    const base = positions.length / 3;
    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      for (let j = 0; j <= vSegs; j++) {
        const v = (j / vSegs) * 2 - 1;
        const [x, y, z] = sampleProfile(u, v, inner);
        positions.push(x, y, z);
        uvs.push(u * 2, j / vSegs);
      }
    }
    const stride = vSegs + 1;
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = base + i * stride + j;
        const b = a + 1;
        const c = base + (i + 1) * stride + j;
        const d = c + 1;
        if (inner) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
    return base;
  };

  const outerBase = addShell(false);
  const innerBase = addShell(true);
  const stride = vSegs + 1;

  // Stitch gunwale rim along both edges (j=0 and j=vSegs)
  for (let i = 0; i < uSegs; i++) {
    // Left edge (j=0)
    const oa0 = outerBase + i * stride;
    const oa1 = outerBase + (i + 1) * stride;
    const ia0 = innerBase + i * stride;
    const ia1 = innerBase + (i + 1) * stride;
    indices.push(oa0, ia0, ia1, oa0, ia1, oa1);

    // Right edge (j=vSegs)
    const ob0 = outerBase + i * stride + vSegs;
    const ob1 = outerBase + (i + 1) * stride + vSegs;
    const ib0 = innerBase + i * stride + vSegs;
    const ib1 = innerBase + (i + 1) * stride + vSegs;
    indices.push(ob0, ib1, ib0, ob0, ob1, ib1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a tapered triangular saffron temple flag (dhwaja) attached along x=0,
 * waving in +X. Stores rest positions for lightweight per-frame wave animation.
 */
export interface AnimatedFlag {
  mesh: THREE.Mesh;
  baseX: Float32Array;
  baseY: Float32Array;
  segsX: number;
  segsY: number;
  length: number;
  phase: number;
  amplitude: number;
}

export function createAnimatedFlag(
  length: number,
  height: number,
  material: THREE.Material,
  phase: number,
  amplitude = 0.14,
): AnimatedFlag {
  const segsX = 10;
  const segsY = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX;
    // Swallowtail taper to a pointed pennant tip
    const halfH = height * 0.5 * (1 - u * 0.88);
    const x = u * length;
    for (let iy = 0; iy <= segsY; iy++) {
      const v = iy / segsY;
      const y = (v - 0.5) * 2 * halfH - u * height * 0.08;
      positions.push(x, y, 0);
      uvs.push(u, v);
    }
  }

  const stride = segsY + 1;
  for (let ix = 0; ix < segsX; ix++) {
    for (let iy = 0; iy < segsY; iy++) {
      const a = ix * stride + iy;
      const b = a + 1;
      const c = (ix + 1) * stride + iy;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const count = (segsX + 1) * (segsY + 1);
  const baseX = new Float32Array(count);
  const baseY = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    baseX[i] = positions[i * 3]!;
    baseY[i] = positions[i * 3 + 1]!;
  }

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return { mesh, baseX, baseY, segsX, segsY, length, phase, amplitude };
}

export function updateAnimatedFlag(flag: AnimatedFlag, time: number): void {
  const pos = flag.mesh.geometry.attributes['position'] as THREE.BufferAttribute;
  const count = pos.count;
  for (let i = 0; i < count; i++) {
    const bx = flag.baseX[i]!;
    const by = flag.baseY[i]!;
    const u = bx / flag.length;
    const envelope = Math.pow(u, 1.15);
    const wave =
      Math.sin(time * 3.1 + flag.phase - u * 5.2) * flag.amplitude * envelope +
      Math.sin(time * 5.7 + flag.phase * 1.4 - u * 8.5) * flag.amplitude * 0.25 * envelope;
    const flutterY = Math.sin(time * 2.3 + flag.phase - u * 3.5) * 0.04 * envelope;
    pos.setXYZ(i, bx, by + flutterY, wave);
  }
  pos.needsUpdate = true;
  flag.mesh.geometry.computeVertexNormals();
}
