import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createIndianFlagTexture } from './flagCloth';
import { buildGayaLocal } from './gayaLocal';
import { buildVandeBharat } from './vandeBharat';

/**
 * Sheikhpura Junction (SHK) — Bihar
 * Faithfully modeled from verified recent photos (shkigtwo.png, shkig3.png, shkfront.png, shkgoogle.png):
 *  - Modern symmetrical two-storey ivory flat wings with bold red-brown vertical piers
 *    and two tiers of pointed scalloped window arches (NO fictional clocktower)
 *  - Large central projecting cylindrical blue-glazed drum with silver metallic mullions,
 *    cream overhang ring + rooftop railing, terracotta hemispheric dome & finial
 *  - Tall steel flagpole beside the dome flying the animated Indian Tricolor (Tiranga)
 *  - Rooftop solar panel arrays on both wings
 *  - White flat porte-cochere canopy on near-black square columns + yellow entrance sign
 *  - Vibrant e-rickshaws/autos & commuters on the +Z forecourt
 *  - Tracks BEHIND building (-Z): 3 platforms, 3 electrified tracks, OHE portals/wires,
 *    blue-roofed steel foot overbridge, bright blue corrugated Platform 1 & 2 canopies,
 *    yellow शेखपुरा जं. / SHEIKHPURA JN. platform signs, and a real Indian Railways train
 *    (green/yellow electric locomotive + red/silver LHB coaches).
 *
 * Footprint: x in [-13, 13], z in [-10, 10], ground y = 0, front facade facing +Z.
 */

const PAL = {
  ivory: 0xefe4cf,
  ivoryShade: 0xe2d3b8,
  creamBright: 0xf7f1e3,
  redBrown: 0x822c25,
  redBrownDark: 0x62201c,
  domeTerracotta: 0xa64935,
  domeCollar: 0xf2e9d8,
  columnBlack: 0x1e1e23,
  drumGlass: 0x3b6587,
  windowDark: 0x263f4e,
  mullion: 0xc8d2da,
  solarDark: 0x1d2d44,
  blueRoof: 0x1e6bb8,
  blueRoofDark: 0x16508d,
  steel: 0x8d97a1,
  steelDark: 0x3a4046,
  rail: 0x5c5048,
  ballast: 0x7b7168,
  platform: 0xcbc2b2,
  platformDark: 0x9c9284,
  safetyYellow: 0xe8b92a,
  asphalt: 0x7f7970,
  gravel: 0x9f9280,
  wood: 0x784829,
  locoGreen: 0x2c6e3d,
  locoYellow: 0xe8c435,
  lhbRed: 0xb62724,
  lhbSilver: 0xc8ccd0,
  autoBlue: 0x1a74b8,
  autoTeal: 0x18a39a,
  autoGreen: 0x2b8c48,
  autoYellow: 0xebb928,
  autoDark: 0x232428,
  skin: 0x9d6241,
  hair: 0x1f1718,
  leaf: 0x4e7437,
  leafDeep: 0x355429,
  warmGlow: 0xffd27a,
  lampCore: 0xfff5c8,
  headlight: 0xfffbe0,
} as const;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('station: 2D canvas unavailable');
  return [c, ctx];
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function createPlasterTexture(base: string, tint: string, seed = 17): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = rng() > 0.5 ? tint : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.ellipse(rng() * 256, rng() * 256, 12 + rng() * 38, 8 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.05)' : 'rgba(60,36,28,0.06)';
    ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Small yellow circular platform number sign ("1") matching shknew2.png. */
function createPlatformNumTexture(num: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#1e6bb8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f2be26';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2be26';
  ctx.font = 'bold 68px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Iconic yellow Indian Railways station nameboard texture. */
function createStationSignTexture(hindiLine: string, engLine: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#f2be26';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#1b1a18';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 152);
  ctx.fillStyle = '#1a1917';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hindiLine, 256, 58);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(engLine, 256, 114);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Reflective curved blue glazing with crisp metallic aluminum grid mullions. */
function createDrumGlassTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#4f82a8');
  grad.addColorStop(0.45, '#335d7f');
  grad.addColorStop(1, '#23425c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle sky reflection bands
  ctx.fillStyle = 'rgba(205, 228, 245, 0.22)';
  ctx.fillRect(0, 14, 512, 22);
  ctx.fillStyle = 'rgba(245, 232, 200, 0.14)';
  ctx.fillRect(0, 62, 512, 16);

  // Crisp metallic mullions
  ctx.fillStyle = '#c8d2da';
  for (let x = 0; x <= 512; x += 24) {
    ctx.fillRect(x, 0, 4, 128);
  }
  for (const y of [0, 42, 84, 124]) {
    ctx.fillRect(0, y, 512, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Blue corrugated steel sheet roof texture matching shkig3.png & shkfront.png. */
function createCorrugatedBlueTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1f6bb8';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? '#2b7ed0' : '#175494';
    ctx.fillRect(x, 0, 4, 128);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 48, 256, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Rooftop solar panel array texture. */
function createSolarTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1a2c47';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#9aa8b8';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBallastTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rng = makeRng(4567);
  ctx.fillStyle = '#756b62';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const g = Math.floor(82 + rng() * 72);
    ctx.fillStyle = `rgb(${g + 6},${g},${g - 8})`;
    ctx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 3, 2 + rng() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ground/forecourt concrete & gravel paving. */
function createForecourtTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rng = makeRng(8831);
  ctx.fillStyle = '#8b8379';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(110 + rng() * 55);
    ctx.fillStyle = `rgba(${v + 4},${v},${v - 5},0.3)`;
    ctx.fillRect(rng() * 256, rng() * 256, 3 + rng() * 6, 3 + rng() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _p = new THREE.Vector3();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);

function mat4(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  _p.set(x, y, z);
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _s.set(1, 1, 1);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

class Batcher {
  private buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }
  >();

  add(geo: THREE.BufferGeometry, mat: THREE.Material, matrix?: THREE.Matrix4, cast = true, receive = true): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes['normal']) g.computeVertexNormals();
    if (!g.attributes['uv']) {
      const n = (g.attributes['position'] as THREE.BufferAttribute).count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    if (matrix) g.applyMatrix4(matrix);
    let b = this.buckets.get(mat);
    if (!b) {
      b = { geos: [], cast, receive };
      this.buckets.set(mat, b);
    }
    b.geos.push(g);
    geo.dispose();
  }

  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
    cast = true,
    receive = true,
  ): void {
    this.add(new THREE.BoxGeometry(w, h, d), mat, mat4(x, y, z, rx, ry, rz), cast, receive);
  }

  cyl(
    rt: number,
    rb: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
    cast = true,
    receive = true,
  ): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, segs), mat, mat4(x, y, z, rx, ry, rz), cast, receive);
  }

  flush(parent: THREE.Group, prefix: string): void {
    let idx = 0;
    for (const [mat, b] of this.buckets.entries()) {
      if (b.geos.length === 0) continue;
      const merged = b.geos.length === 1 ? b.geos[0]! : mergeGeometries(b.geos, false);
      if (merged) {
        const m = new THREE.Mesh(merged, mat);
        m.name = `${prefix}-${idx++}`;
        m.castShadow = b.cast;
        m.receiveShadow = b.receive;
        parent.add(m);
      }
      if (b.geos.length > 1) {
        for (const g of b.geos) g.dispose();
      }
    }
    this.buckets.clear();
  }
}

/**
 * Creates a pointed/scalloped red-brown arch trim surround around a recessed wing window
 * matching the signature Sheikhpura Junction facade arches in shkigtwo.png & shkfront.png.
 */
function createPointedArchFrame(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  depth: number,
): THREE.BufferGeometry {
  const hw = outerW * 0.5;
  const iw = innerW * 0.5;
  const outerSpring = outerH * 0.44;
  const innerSpring = innerH * 0.44;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, outerSpring);
  shape.quadraticCurveTo(-hw * 0.92, outerH * 0.78, 0, outerH);
  shape.quadraticCurveTo(hw * 0.92, outerH * 0.78, hw, outerSpring);
  shape.lineTo(hw, 0);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-iw, 0.08);
  hole.lineTo(-iw, innerSpring);
  // Subtle scalloped ogee point inside arch
  hole.quadraticCurveTo(-iw * 0.9, innerH * 0.75, 0, innerH);
  hole.quadraticCurveTo(iw * 0.9, innerH * 0.75, iw, innerSpring);
  hole.lineTo(iw, 0.08);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a miniature Indian e-rickshaw / auto parked in the forecourt (like shkigtwo.png). */
function addAutoRickshaw(
  b: Batcher,
  bodyMat: THREE.Material,
  canopyMat: THREE.Material,
  darkMat: THREE.Material,
  glassMat: THREE.Material,
  lampMat: THREE.Material,
  x: number,
  z: number,
  rotY: number,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * c + lz * s,
    ly,
    z - lx * s + lz * c,
  ];
  // Chassis & body tub
  b.box(1.55, 0.36, 0.92, ...wp(0, 0.34, 0), bodyMat, 0, rotY);
  // Rear passenger backrest & canopy posts
  b.box(0.55, 0.52, 0.88, ...wp(-0.48, 0.74, 0), bodyMat, 0, rotY);
  for (const px of [-0.68, 0.56]) {
    for (const pz of [-0.42, 0.42]) {
      b.cyl(0.025, 0.025, 0.72, 5, ...wp(px, 0.88, pz), darkMat);
    }
  }
  // Curved painted canopy roof
  b.box(1.48, 0.14, 0.98, ...wp(-0.06, 1.24, 0), canopyMat, 0, rotY);
  // Front windshield cowl
  b.box(0.14, 0.42, 0.84, ...wp(0.56, 0.86, 0), glassMat, 0, rotY, -0.18);
  // Wheels (2 rear + 1 front)
  b.cyl(0.2, 0.2, 0.12, 8, ...wp(-0.5, 0.2, -0.45), darkMat, Math.PI * 0.5, rotY);
  b.cyl(0.2, 0.2, 0.12, 8, ...wp(-0.5, 0.2, 0.45), darkMat, Math.PI * 0.5, rotY);
  b.cyl(0.19, 0.19, 0.11, 8, ...wp(0.58, 0.19, 0), darkMat, Math.PI * 0.5, rotY);
  // Tiny headlight
  b.add(new THREE.SphereGeometry(0.06, 6, 5), lampMat, mat4(...wp(0.79, 0.4, 0)), false, false);
}

/** Tiny commuter / passenger figurine. */
function addCommuter(
  b: Batcher,
  skin: THREE.Material,
  hair: THREE.Material,
  shirt: THREE.Material,
  pants: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale = 0.86,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + (lx * c + lz * s) * scale,
    y + ly * scale,
    z + (-lx * s + lz * c) * scale,
  ];
  for (const sx of [-0.09, 0.09]) {
    b.cyl(0.052 * scale, 0.045 * scale, 0.42 * scale, 5, ...wp(sx, 0.21, 0), pants);
  }
  b.box(0.29 * scale, 0.42 * scale, 0.19 * scale, ...wp(0, 0.62, 0), shirt, 0, rotY);
  b.add(new THREE.SphereGeometry(0.11 * scale, 7, 5), skin, mat4(...wp(0, 0.96, 0)));
  b.add(new THREE.SphereGeometry(0.105 * scale, 6, 5), hair, mat4(...wp(0, 1.0, -0.01)));
}

/** Yellow Indian Railways platform nameboard on twin dark steel posts. */
function addPlatformSign(
  b: Batcher,
  postMat: THREE.Material,
  signMat: THREE.Material,
  x: number,
  baseY: number,
  z: number,
  w = 2.45,
  h = 0.78,
  rotY = 0,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * c + lz * s,
    baseY + ly,
    z - lx * s + lz * c,
  ];
  for (const px of [-w * 0.4, w * 0.4]) {
    b.cyl(0.042, 0.048, 1.72, 6, ...wp(px, 0.86, 0), postMat);
  }
  b.box(w + 0.06, h + 0.06, 0.08, ...wp(0, 1.48, 0), postMat, 0, rotY);
  b.box(w, h, 0.1, ...wp(0, 1.48, 0), signMat, 0, rotY);
}

/** Builds a track (ballast bed, sleepers, twin steel rails) running along X. */
function addTrack(
  b: Batcher,
  ballastMat: THREE.Material,
  woodMat: THREE.Material,
  railMat: THREE.Material,
  z: number,
  width = 25.8,
): void {
  b.box(width, 0.14, 1.82, 0, 0.07, z, ballastMat, 0, 0, 0, false, true);
  for (let x = -width * 0.5 + 0.4; x <= width * 0.5 - 0.4; x += 0.65) {
    b.box(0.14, 0.06, 1.24, x, 0.16, z, woodMat, 0, 0, 0, false, true);
  }
  for (const rz of [-0.46, 0.46]) {
    b.box(width, 0.08, 0.065, 0, 0.22, z + rz, railMat, 0, 0, 0, false, true);
  }
}

export function buildStation(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'sheikhpura-station';
  parent.add(root);

  // --- Textures ---
  const ivoryTex = createPlasterTexture('#efe4cf', 'rgba(182,150,112,0.12)', 19);
  const redBrownTex = createPlasterTexture('#842d25', 'rgba(65,18,16,0.18)', 31);
  const glassTex = createDrumGlassTexture();
  const blueRoofTex = createCorrugatedBlueTexture();
  const solarTex = createSolarTexture();
  const tirangaTex = createIndianFlagTexture();
  const ballastTex = createBallastTexture();
  const forecourtTex = createForecourtTexture();
  const signFacadeTex = createStationSignTexture('शेखपुरा जंक्शन', 'SHEIKHPURA JUNCTION');
  const signPlatTex = createStationSignTexture('शेखपुरा जं.', 'SHEIKHPURA JN.');
  const platOneTex = createPlatformNumTexture('1');

  // --- Materials ---
  const ivoryMat = new THREE.MeshStandardMaterial({ map: ivoryTex, roughness: 0.82, metalness: 0.02 });
  const creamMat = new THREE.MeshStandardMaterial({ color: PAL.creamBright, roughness: 0.72, metalness: 0.02 });
  const redBrownMat = new THREE.MeshStandardMaterial({ map: redBrownTex, roughness: 0.78, metalness: 0.03 });
  const domeMat = new THREE.MeshStandardMaterial({ color: PAL.domeTerracotta, roughness: 0.74, metalness: 0.04 });
  const columnBlackMat = new THREE.MeshStandardMaterial({ color: PAL.columnBlack, roughness: 0.62, metalness: 0.14 });
  const drumGlassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    roughness: 0.18,
    metalness: 0.55,
  });
  const windowDarkMat = new THREE.MeshStandardMaterial({ color: PAL.windowDark, roughness: 0.28, metalness: 0.45 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: PAL.mullion, roughness: 0.35, metalness: 0.72 });
  const solarMat = new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.26, metalness: 0.52 });
  const blueRoofMat = new THREE.MeshStandardMaterial({
    map: blueRoofTex,
    roughness: 0.48,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: PAL.steel, roughness: 0.46, metalness: 0.62 });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: PAL.steelDark, roughness: 0.58, metalness: 0.55 });
  const railMat = new THREE.MeshStandardMaterial({ color: PAL.rail, roughness: 0.55, metalness: 0.72 });
  const ballastMat = new THREE.MeshStandardMaterial({ map: ballastTex, roughness: 0.96 });
  const forecourtMat = new THREE.MeshStandardMaterial({ map: forecourtTex, roughness: 0.94 });
  const platformMat = new THREE.MeshStandardMaterial({ color: PAL.platform, roughness: 0.9 });
  const platformDarkMat = new THREE.MeshStandardMaterial({ color: PAL.platformDark, roughness: 0.92 });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: PAL.safetyYellow, roughness: 0.72 });
  const woodMat = new THREE.MeshStandardMaterial({ color: PAL.wood, roughness: 0.88 });
  const signFacadeMat = new THREE.MeshStandardMaterial({ map: signFacadeTex, roughness: 0.55 });
  const signPlatMat = new THREE.MeshStandardMaterial({ map: signPlatTex, roughness: 0.55 });
  const platOneMat = new THREE.MeshStandardMaterial({ map: platOneTex, roughness: 0.55 });
  const locoGreenMat = new THREE.MeshStandardMaterial({ color: PAL.locoGreen, roughness: 0.48, metalness: 0.28 });
  const locoYellowMat = new THREE.MeshStandardMaterial({ color: PAL.locoYellow, roughness: 0.52, metalness: 0.2 });
  const lhbRedMat = new THREE.MeshStandardMaterial({ color: PAL.lhbRed, roughness: 0.46, metalness: 0.25 });
  const lhbSilverMat = new THREE.MeshStandardMaterial({ color: PAL.lhbSilver, roughness: 0.4, metalness: 0.55 });
  const autoBlueMat = new THREE.MeshStandardMaterial({ color: PAL.autoBlue, roughness: 0.45, metalness: 0.22 });
  const autoTealMat = new THREE.MeshStandardMaterial({ color: PAL.autoTeal, roughness: 0.46, metalness: 0.18 });
  const autoGreenMat = new THREE.MeshStandardMaterial({ color: PAL.autoGreen, roughness: 0.48, metalness: 0.18 });
  const autoYellowMat = new THREE.MeshStandardMaterial({ color: PAL.autoYellow, roughness: 0.48, metalness: 0.15 });
  const autoDarkMat = new THREE.MeshStandardMaterial({ color: PAL.autoDark, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: PAL.skin, roughness: 0.76 });
  const hairMat = new THREE.MeshStandardMaterial({ color: PAL.hair, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: PAL.leaf, roughness: 0.86 });
  const leafDeepMat = new THREE.MeshStandardMaterial({ color: PAL.leafDeep, roughness: 0.88 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xdba85a,
    emissive: 0xc97d2a,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    toneMapped: true,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: PAL.headlight,
    emissive: PAL.headlight,
    emissiveIntensity: 1.08,
    toneMapped: false,
  });

  const b = new Batcher();

  /* ---------------- 1. Base Forecourt (+Z) & Rear Apron ---------------- */
  b.box(26, 0.1, 20, 0, -0.05, 0, forecourtMat, 0, 0, 0, false, true);
  // Subtle sidewalk curb right along front building edge
  b.box(25.4, 0.14, 2.2, 0, 0.07, 5.4, platformMat, 0, 0, 0, false, true);

  /* ---------------- 2. Main Two-Storey Ivory Wings (NO clocktower!) ---------------- */
  const bldgZ = 2.65; // back z=0.65, front z=4.65
  const bldgD = 4.0;
  const bldgH = 5.35;
  const bldgW = 22.8;

  // Base plinth
  b.box(bldgW + 0.3, 0.36, bldgD + 0.28, 0, 0.18, bldgZ, redBrownMat);
  // Main ivory building mass
  b.box(bldgW, bldgH - 0.36, bldgD, 0, 0.36 + (bldgH - 0.36) * 0.5, bldgZ, ivoryMat);
  // Horizontal floor-divider band & flat rooftop cornice parapet
  b.box(bldgW + 0.18, 0.22, bldgD + 0.18, 0, 2.75, bldgZ, ivoryMat);
  b.box(bldgW + 0.22, 0.18, bldgD + 0.22, 0, 5.18, bldgZ, redBrownMat);
  b.box(bldgW + 0.34, 0.34, bldgD + 0.3, 0, 5.48, bldgZ, ivoryMat);
  // Rear platform-side red-brown parapet accent matching shkig3.png
  b.box(bldgW + 0.24, 0.18, 0.2, 0, 4.92, bldgZ - bldgD * 0.5 - 0.05, redBrownMat);
  b.box(bldgW + 0.24, 0.16, 0.2, 0, 2.78, bldgZ - bldgD * 0.5 - 0.05, redBrownMat);

  // Two symmetrical wings: 3 pointed scalloped arch bays on each side (+Z facade)
  const wingBays = [-9.6, -7.2, -4.8, 4.8, 7.2, 9.6];
  const archFrameGeo = createPointedArchFrame(1.96, 1.98, 1.56, 1.66, 0.18);
  const frontZ = bldgZ + bldgD * 0.5;

  // Vertical bold red-brown piers framing every bay & peaking slightly above flat roof!
  const pierXs = [-10.9, -8.4, -6.0, -3.55, 3.55, 6.0, 8.4, 10.9];
  for (const px of pierXs) {
    b.box(0.46, 5.65, 0.32, px, 2.86, frontZ + 0.12, redBrownMat);
    b.box(0.56, 0.22, 0.4, px, 5.76, frontZ + 0.14, ivoryMat);
    // Angled red-brown pier peak
    b.add(new THREE.ConeGeometry(0.32, 0.38, 4), redBrownMat, mat4(px, 6.02, frontZ + 0.12, 0, Math.PI * 0.25, 0));
  }

  // Two tiers of pointed scalloped arch windows on front (+Z)
  for (const bx of wingBays) {
    for (const tierY of [0.45, 2.95]) {
      b.add(archFrameGeo.clone(), redBrownMat, mat4(bx, tierY, frontZ + 0.08));
      // Recessed dark window glass + crisp white mullion cross
      b.box(1.42, 1.24, 0.08, bx, tierY + 0.72, frontZ + 0.03, windowDarkMat);
      b.box(0.06, 1.24, 0.11, bx, tierY + 0.72, frontZ + 0.04, creamMat);
      b.box(1.42, 0.06, 0.11, bx, tierY + 0.72, frontZ + 0.04, creamMat);
      // Warm interior glow hint in select bays
      if (Math.abs(bx) === 4.8 && tierY < 2) {
        b.box(1.3, 1.12, 0.06, bx, tierY + 0.72, frontZ + 0.015, glowMat, 0, 0, 0, false, false);
      }
      // Subtle sill
      b.box(1.88, 0.1, 0.28, bx, tierY + 0.04, frontZ + 0.14, creamMat);
    }
    // Rear (-Z) rectangular windows facing Platform 1 (matching shkig3.png)
    for (const tierY of [1.45, 3.82]) {
      b.box(1.38, 0.86, 0.1, bx, tierY, bldgZ - bldgD * 0.5 - 0.02, windowDarkMat);
      b.box(1.52, 0.09, 0.24, bx, tierY + 0.46, bldgZ - bldgD * 0.5 - 0.09, redBrownMat);
    }
  }
  archFrameGeo.dispose();

  // Rooftop Solar Panel Arrays lining both wings (visible in shkig3.png!)
  for (const sx of [-8.8, -6.2, 6.2, 8.8]) {
    b.box(2.25, 0.07, 1.65, sx, 5.76, bldgZ - 0.35, solarMat, 0.28, 0, 0);
    b.cyl(0.04, 0.04, 0.36, 5, sx - 0.85, 5.56, bldgZ - 0.85, steelMat);
    b.cyl(0.04, 0.04, 0.36, 5, sx + 0.85, 5.56, bldgZ - 0.85, steelMat);
  }

  /* ---------------- 3. Central Projecting Cylindrical Blue-Glazed Drum & Terracotta Dome ---------------- */
  const drumZ = 3.25;
  const drumR = 2.48;
  // Solid lower core behind porte-cochere
  b.cyl(drumR, drumR, 3.8, 28, 0, 2.0, drumZ, ivoryMat);
  // Lower projecting glazed drum band (above porte-cochere roof)
  b.cyl(drumR + 0.08, drumR + 0.08, 1.72, 28, 0, 4.78, drumZ, drumGlassMat);
  // Cream projecting mid-drum collar overhang ring
  b.cyl(drumR + 0.42, drumR + 0.36, 0.36, 28, 0, 5.72, drumZ, creamMat);
  b.cyl(drumR + 0.44, drumR + 0.44, 0.08, 28, 0, 5.92, drumZ, redBrownMat);
  // Upper glazed drum band
  b.cyl(drumR + 0.02, drumR + 0.02, 1.48, 28, 0, 6.66, drumZ, drumGlassMat);
  // Wide cream circular cornice overhang ring supporting rooftop railing
  const corniceR = drumR + 0.56;
  b.cyl(corniceR, corniceR - 0.14, 0.32, 32, 0, 7.54, drumZ, creamMat);
  b.cyl(corniceR + 0.03, corniceR + 0.03, 0.08, 32, 0, 7.38, drumZ, redBrownMat);

  // Rooftop delicate metallic railing circling dome base (matching shkigtwo.png!)
  const railTorus = new THREE.TorusGeometry(corniceR - 0.1, 0.035, 6, 32);
  railTorus.rotateX(Math.PI * 0.5);
  b.add(railTorus, mullionMat, mat4(0, 8.08, drumZ));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    b.cyl(0.026, 0.026, 0.42, 5, Math.cos(a) * (corniceR - 0.1), 7.88, drumZ + Math.sin(a) * (corniceR - 0.1), mullionMat);
  }

  // Signature Terracotta Hemispheric Dome + Cream Base Collar + Metallic Finial
  b.cyl(drumR + 0.06, drumR + 0.1, 0.24, 32, 0, 7.8, drumZ, creamMat);
  const domeGeo = new THREE.SphereGeometry(drumR + 0.02, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.52);
  domeGeo.scale(1, 0.9, 1);
  b.add(domeGeo, domeMat, mat4(0, 7.88, drumZ));
  // Subtle meridian dome ribs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.TorusGeometry(drumR + 0.03, 0.022, 5, 16, Math.PI * 0.5);
    rib.scale(1, 0.9, 1);
    rib.rotateY(a);
    b.add(rib, redBrownMat, mat4(0, 7.88, drumZ));
  }
  // Dome crown cap & spire finial
  b.cyl(0.28, 0.44, 0.18, 16, 0, 10.12, drumZ, creamMat);
  b.cyl(0.03, 0.08, 0.65, 8, 0, 10.5, drumZ, mullionMat);
  b.add(new THREE.SphereGeometry(0.11, 8, 6), mullionMat, mat4(0, 10.86, drumZ));

  /* ---------------- 4. Tall Steel Flagpole beside Dome (Tiranga!) ---------------- */
  const poleX = -3.75;
  const poleZ = 2.65;
  b.cyl(0.055, 0.09, 6.2, 8, poleX, 8.65, poleZ, mullionMat);
  b.add(new THREE.SphereGeometry(0.12, 8, 6), locoYellowMat, mat4(poleX, 11.82, poleZ));

  /* ---------------- 5. Cream Porte-Cochere Canopy, Yellow Sign & Realistic Entrance ---------------- */
  const pcZ = 5.95;
  const pcW = 6.25;
  const pcD = 3.1;
  // Flat cream-white canopy slab with matching cream roof (per shkigtwo.png)
  b.box(pcW, 0.62, pcD, 0, 3.7, pcZ, creamMat);
  b.box(pcW + 0.12, 0.12, pcD + 0.12, 0, 4.04, pcZ, ivoryMat);
  // Subtle recessed dark drip edge under roof lip + tiny warm soffit downlights
  b.box(pcW - 0.16, 0.04, pcD - 0.16, 0, 3.38, pcZ, columnBlackMat);
  for (const lx of [-1.85, 0, 1.85]) {
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 8), glowMat, mat4(lx, 3.36, pcZ + 0.45), false, false);
  }
  // Two iconic chunky near-black square front columns (per shkigtwo.png)
  for (const cx of [-2.72, 2.72]) {
    b.box(0.56, 3.4, 0.56, cx, 1.7, pcZ + pcD * 0.5 - 0.36, columnBlackMat);
    b.box(0.68, 0.16, 0.68, cx, 0.08, pcZ + pcD * 0.5 - 0.36, platformDarkMat);
  }

  // Realistic recessed dark ticket-hall entrance (no blown-out glowing rectangle!)
  const entZ = frontZ + 1.02;
  // Stepped entry threshold plinth
  b.box(4.85, 0.18, 0.55, 0, 0.09, entZ + 0.25, platformMat);
  // Deep dark entrance frame & recessed interior wall
  b.box(4.52, 2.66, 0.18, 0, 1.48, entZ - 0.04, columnBlackMat);
  b.box(4.24, 2.38, 0.12, 0, 1.42, entZ + 0.0, windowDarkMat);
  // Subtle warm interior transom strip across top of entrance glass
  b.box(4.12, 0.34, 0.14, 0, 2.34, entZ + 0.01, glowMat, 0, 0, 0, false, false);
  // Architectural entrance piers & metallic door mullions dividing 3 ticket-hall bays
  for (const mx of [-2.08, -0.78, 0.78, 2.08]) {
    b.box(0.12, 2.48, 0.2, mx, 1.44, entZ + 0.04, mullionMat);
  }
  // Center horizontal transom bar + twin entrance door push handles
  b.box(4.24, 0.1, 0.2, 0, 2.1, entZ + 0.04, mullionMat);
  b.box(0.06, 1.9, 0.2, 0, 1.15, entZ + 0.05, columnBlackMat);
  for (const hx of [-0.14, 0.14]) {
    b.box(0.04, 0.42, 0.06, hx, 1.12, entZ + 0.14, mullionMat);
  }

  // PRIMARY crisp yellow bilingual signboard mounted proudly on the FRONT canopy fascia
  // (clearly readable from elevated hero camera AND street level!)
  const frontFasciaZ = pcZ + pcD * 0.5;
  b.box(4.78, 0.96, 0.1, 0, 3.74, frontFasciaZ + 0.06, columnBlackMat);
  b.add(new THREE.PlaneGeometry(4.62, 0.84), signFacadeMat, mat4(0, 3.74, frontFasciaZ + 0.12));

  // Secondary yellow signboard tucked beneath canopy lintel just like shkigtwo.png
  b.box(3.16, 0.72, 0.08, 0, 2.94, entZ + 0.16, columnBlackMat);
  b.add(new THREE.PlaneGeometry(3.02, 0.6), signFacadeMat, mat4(0, 2.94, entZ + 0.21));

  /* ---------------- 6. Forecourt Auto-Rickshaws / E-Rickshaws & Commuters (+Z) ---------------- */
  addAutoRickshaw(b, autoBlueMat, autoBlueMat, autoDarkMat, drumGlassMat, headLightMat, -4.6, 7.65, 0.25);
  addAutoRickshaw(b, autoTealMat, autoTealMat, autoDarkMat, drumGlassMat, headLightMat, -1.6, 8.1, -0.18);
  addAutoRickshaw(b, autoTealMat, autoYellowMat, autoDarkMat, drumGlassMat, headLightMat, 2.8, 7.9, Math.PI - 0.3);
  addAutoRickshaw(b, autoGreenMat, autoYellowMat, autoDarkMat, drumGlassMat, headLightMat, 5.4, 7.45, Math.PI + 0.15);

  const commuters: Array<[number, number, number, number, THREE.Material]> = [
    [-3.1, 0.14, 6.2, 0.3, autoBlueMat],
    [0.85, 0.14, 6.1, 2.8, redBrownMat],
    [1.65, 0.14, 6.4, -0.5, autoYellowMat],
    [-6.1, 0, 7.9, 1.2, creamMat],
    [4.2, 0, 8.4, -1.1, autoTealMat],
    [7.4, 0, 7.2, -0.8, lhbRedMat],
  ];
  for (const [cx, cy, cz, ry, sh] of commuters) {
    addCommuter(b, skinMat, hairMat, sh, steelDarkMat, cx, cy, cz, ry);
  }
  // Slender forecourt street lamp pole
  b.cyl(0.04, 0.065, 4.6, 6, 8.6, 2.3, 8.5, steelMat);
  b.box(0.48, 0.12, 0.16, 8.36, 4.58, 8.5, glowMat, 0, 0, 0, false, false);

  /* ---------------- 7. Rear Side (-Z): 3 Platforms & 3 Electrified Tracks ---------------- */
  // Platform 1 (immediately behind station building, details per shkig3.png & shknew2.png)
  b.box(25.8, 0.62, 2.05, 0, 0.31, -0.55, platformMat, 0, 0, 0, true, true);
  b.box(25.8, 0.04, 0.18, 0, 0.63, -1.46, safetyYellowMat, 0, 0, 0, false, true);
  // Tactile grooved concrete guiding strip running along Platform 1 (shknew2.png)
  b.box(25.6, 0.025, 0.18, 0, 0.632, -0.96, platformDarkMat, 0, 0, 0, false, true);
  // Bright blue corrugated Platform 1 canopy + deep blue front fascia band
  b.box(14.5, 0.09, 2.0, 1.2, 3.05, -0.55, blueRoofMat, 0.12, 0, 0);
  b.box(14.5, 0.42, 0.08, 1.2, 2.86, -1.52, blueRoofMat);
  // Platform "1" badge mounted on blue fascia (shknew2.png)
  b.box(0.56, 0.56, 0.11, 7.35, 2.86, -1.54, platOneMat);
  // Two-tone Platform 1 columns: cream lower half, bright blue upper half (shknew2.png)
  for (const cx of [-4.2, -0.6, 3.0, 6.6]) {
    b.box(0.18, 1.15, 0.18, cx, 1.195, -0.55, creamMat);
    b.box(0.16, 1.32, 0.16, cx, 2.43, -0.55, blueRoofMat);
  }
  // Yellow Platform 1 sign
  addPlatformSign(b, steelDarkMat, signPlatMat, 4.2, 0.62, -0.92, 2.55, 0.8, Math.PI);
  addPlatformSign(b, steelDarkMat, signPlatMat, -2.2, 0.62, -0.92, 2.35, 0.74, 0);

  // Track 1
  addTrack(b, ballastMat, woodMat, railMat, -2.5);

  // Unused legacy material refs kept out of the static train block
  void locoGreenMat;
  void lhbRedMat;
  void lhbSilverMat;
  void headLightMat;

  // Platform 2 (island platform, canopy trimmed east for clear Track 2 Vande Bharat sightline)
  b.box(25.8, 0.62, 1.78, 0, 0.31, -4.35, platformMat, 0, 0, 0, true, true);
  b.box(25.8, 0.04, 0.16, 0, 0.63, -3.55, safetyYellowMat, 0, 0, 0, false, true);
  b.box(25.8, 0.04, 0.16, 0, 0.63, -5.15, safetyYellowMat, 0, 0, 0, false, true);
  // Platform 2 blue canopy (shorter east span so Vande Bharat on Track 2 reads clearly!)
  b.box(6.8, 0.09, 1.78, 6.6, 3.05, -4.35, blueRoofMat, -0.1, 0, 0);
  for (const cx of [3.8, 6.6, 9.4]) {
    b.cyl(0.052, 0.06, 2.45, 6, cx, 1.85, -4.35, steelDarkMat);
  }
  addPlatformSign(b, steelDarkMat, signPlatMat, 8.6, 0.62, -4.35, 2.35, 0.74, Math.PI * 0.5);
  // Waiting benches & passengers on platforms
  for (const [bx, bz] of [
    [1.4, -0.45],
    [6.1, -0.45],
    [1.2, -4.35],
    [4.8, -4.35],
  ] as const) {
    b.box(1.25, 0.08, 0.42, bx, 0.92, bz, woodMat);
    b.box(0.08, 0.3, 0.38, bx - 0.52, 0.77, bz, steelDarkMat);
    b.box(0.08, 0.3, 0.38, bx + 0.52, 0.77, bz, steelDarkMat);
  }
  addCommuter(b, skinMat, hairMat, autoYellowMat, steelDarkMat, -0.8, 0.62, -1.15, Math.PI, 0.85);
  addCommuter(b, skinMat, hairMat, autoTealMat, autoDarkMat, 2.6, 0.62, -1.12, Math.PI + 0.2, 0.85);
  addCommuter(b, skinMat, hairMat, lhbRedMat, steelDarkMat, 0.6, 0.62, -3.95, 0.2, 0.85);
  addCommuter(b, skinMat, hairMat, creamMat, autoBlueMat, 3.8, 0.62, -4.7, -0.3, 0.85);

  // Track 2 & Track 3
  addTrack(b, ballastMat, woodMat, railMat, -6.2);
  addTrack(b, ballastMat, woodMat, railMat, -8.1);

  // Platform 3 (rear outer platform strip confirming 3 platforms!)
  b.box(25.8, 0.62, 0.9, 0, 0.31, -9.5, platformMat, 0, 0, 0, true, true);
  b.box(25.8, 0.04, 0.14, 0, 0.63, -9.12, safetyYellowMat, 0, 0, 0, false, true);

  // Subtle rail-corridor end wing pilasters & trackside signals masking train entry/exit cleanly
  for (const sx of [-1, 1]) {
    const px = sx * 12.82;
    b.box(0.32, 3.25, 0.32, px, 1.62, -1.52, platformDarkMat);
    b.box(0.32, 3.25, 0.32, px, 1.62, -5.28, platformDarkMat);
    b.box(0.32, 3.25, 0.32, px, 1.62, -7.25, platformDarkMat);
    b.box(0.32, 0.24, 6.2, px, 3.36, -4.38, steelDarkMat);
  }

  /* ---------------- 8. Steel Foot Overbridge (FOB) with Arched Blue Roof ---------------- */
  const fobX = -5.8;
  const fobDeckY = 4.35;
  // Deck spanning from Platform 1 all the way across Track 1, 2, 3 to Platform 3
  b.box(1.55, 0.16, 9.65, fobX, fobDeckY, -4.8, steelDarkMat);
  // Steel truss side girders
  for (const sx of [-0.72, 0.72]) {
    b.box(0.08, 1.05, 9.65, fobX + sx, fobDeckY + 0.58, -4.8, steelMat);
    for (let z = -9.2; z <= -0.4; z += 2.2) {
      b.cyl(0.06, 0.075, fobDeckY, 6, fobX + sx, fobDeckY * 0.5, z, steelDarkMat);
    }
  }
  // Signature curved bright blue corrugated FOB roof (shkfront.png!)
  const fobRoof = new THREE.CylinderGeometry(0.95, 0.95, 9.9, 10, 1, true, 0, Math.PI);
  fobRoof.rotateZ(Math.PI * 0.5);
  fobRoof.rotateY(Math.PI * 0.5);
  fobRoof.scale(1.0, 0.52, 1.0);
  b.add(fobRoof, blueRoofMat, mat4(fobX, fobDeckY + 1.18, -4.8));
  // Stairs descending onto Platform 1 & Platform 2
  b.box(1.05, 0.16, 3.6, fobX + 1.32, 2.52, -0.4, steelDarkMat, 0.98);
  b.box(1.05, 0.16, 3.6, fobX + 1.32, 2.52, -4.35, steelDarkMat, -0.98);

  /* ---------------- 9. Overhead Electrification (OHE) Portals & Catenary Wires ---------------- */
  for (const ox of [-9.6, -0.6, 8.2]) {
    for (const oz of [-1.2, -9.25]) {
      b.cyl(0.085, 0.095, 5.25, 6, ox, 2.62, oz, steelMat);
    }
    // Horizontal truss cross-boom spanning all 3 tracks
    b.box(0.24, 0.28, 8.25, ox, 4.98, -5.22, steelMat);
    b.box(0.14, 0.12, 8.25, ox, 4.58, -5.22, steelMat);
  }
  // Contact & catenary wires above each track
  for (const tz of [-2.5, -6.2, -8.1]) {
    b.box(25.6, 0.025, 0.025, 0, 3.85, tz, steelDarkMat, 0, 0, 0, false, false);
    b.box(25.6, 0.022, 0.022, 0, 4.42, tz, steelDarkMat, 0, 0, 0, false, false);
  }

  /* ---------------- 10. Dynamic Trains (added as separate clipped groups below) ---------------- */
  const railTopY = 0.26;
  const TRACK1_Z = -2.5; // 63385 Kiul -> Sheikhpura -> Nawadah -> Gaya MEMU (stops at Platform 1)
  const TRACK2_Z = -6.2; // 22500 Varanasi -> Deoghar Vande Bharat (through-train toward Kiul, +X)

  /* ---------------- 11. Subtle Corner Foliage Framing Wings ---------------- */
  for (const [tx, tz, ts] of [
    [-11.8, 6.2, 0.9],
    [11.7, 6.4, 0.95],
  ] as const) {
    b.cyl(0.14 * ts, 0.19 * ts, 1.5 * ts, 6, tx, 0.75 * ts, tz, woodMat);
    b.add(new THREE.DodecahedronGeometry(1.05 * ts, 1), leafMat, mat4(tx, 2.0 * ts, tz));
    b.add(new THREE.DodecahedronGeometry(0.75 * ts, 1), leafDeepMat, mat4(tx + 0.35 * ts, 2.4 * ts, tz - 0.2 * ts));
  }

  b.flush(root, 'shk-static');

  /* ---------------- 10b. Dynamic Trains: 63385 MEMU (Track 1) & 22500 Vande Bharat (Track 2) ---------------- */
  const CLIP_HALF_X = 12.82;
  interface ClippedItem {
    mesh: THREE.Mesh;
    rowX: THREE.Vector4;
  }
  const clippedItems: ClippedItem[] = [];

  const attachLocalXClip = (group: THREE.Group, tag: string): void => {
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const rowX = new THREE.Vector4(1, 0, 0, 0);
      const patchShader = (shader: THREE.WebGLProgramParametersWithUniforms) => {
        shader.uniforms['uStationRowX'] = { value: rowX };
        shader.uniforms['uClipHalfX'] = { value: CLIP_HALF_X };
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform vec4 uStationRowX;\nvarying float vStationX;',
          )
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvec4 _shkClipP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n_shkClipP = instanceMatrix * _shkClipP;\n#endif\nvStationX = dot(_shkClipP, uStationRowX);',
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform float uClipHalfX;\nvarying float vStationX;',
          )
          .replace(
            '#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nif (abs(vStationX) > uClipHalfX) discard;',
          );
      };

      const cloneAndPatch = (m: THREE.Material): THREE.Material => {
        const cm = m.clone();
        cm.onBeforeCompile = patchShader;
        cm.customProgramCacheKey = () => `shk-xclip-${tag}`;
        return cm;
      };
      obj.material = Array.isArray(obj.material)
        ? obj.material.map(cloneAndPatch)
        : cloneAndPatch(obj.material);

      const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depthMat.onBeforeCompile = patchShader;
      depthMat.customProgramCacheKey = () => `shk-xclip-depth-${tag}`;
      obj.customDepthMaterial = depthMat;

      clippedItems.push({ mesh: obj, rowX });
    });
  };

  // 63385 Kiul -> Sheikhpura -> Nawadah -> Gaya Electric MEMU Local on Track 1 (arrives +X, departs -X)
  const memuGroup = buildGayaLocal();
  memuGroup.position.set(0, railTopY, TRACK1_Z);
  root.add(memuGroup);
  attachLocalXClip(memuGroup, 'memu');

  // 22500 Varanasi -> Deoghar Vande Bharat through-train on Track 2 (nose +X, travels -X -> +X toward Kiul)
  const vbGroup = buildVandeBharat();
  vbGroup.name = 'vande-bharat-22500';
  vbGroup.position.set(0, railTopY, TRACK2_Z);
  root.add(vbGroup);
  attachLocalXClip(vbGroup, 'vb');

  const _invRoot = new THREE.Matrix4();
  const _toRoot = new THREE.Matrix4();
  const syncClipUniforms = (): void => {
    root.updateMatrixWorld(true);
    _invRoot.copy(root.matrixWorld).invert();
    for (let i = 0; i < clippedItems.length; i++) {
      const it = clippedItems[i]!;
      const e = _toRoot.multiplyMatrices(_invRoot, it.mesh.matrixWorld).elements;
      it.rowX.set(e[0]!, e[4]!, e[8]!, e[12]!);
    }
  };

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 12. Animated Indian Tricolor (Tiranga) Flag ---------------- */
  const flagLen = 2.65;
  const flagH = flagLen * 2 / 3;
  const flagGeo = new THREE.PlaneGeometry(flagLen, flagH, 48, 24);
  const fPos = flagGeo.attributes['position'] as THREE.BufferAttribute;
  const fBaseX = new Float32Array(fPos.count);
  const fBaseY = new Float32Array(fPos.count);
  const fBaseU = new Float32Array(fPos.count);
  for (let i = 0; i < fPos.count; i++) {
    const x = flagGeo.attributes['uv']!.getX(i) * flagLen;
    const y = fPos.getY(i);
    fPos.setX(i, x);
    fBaseX[i] = x;
    fBaseY[i] = y;
    fBaseU[i] = Math.max(0, Math.min(1, x / flagLen));
  }
  flagGeo.computeVertexNormals();
  flagGeo.computeBoundingBox();
  flagGeo.computeBoundingSphere();
  const flagMat = new THREE.MeshStandardMaterial({
    map: tirangaTex,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.name = 'shk-tiranga-flag';
  flagMesh.position.set(poleX, 10.92, poleZ);
  flagMesh.castShadow = true;
  root.add(flagMesh);

  const CYCLE_SEC = 24.0;
  const easeOutCubic = (x: number): number => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  const easeInCubic = (x: number): number => {
    const k = Math.max(0, Math.min(1, x));
    return k * k * k;
  };

  const update = (timeSeconds: number): void => {
    // Graceful breeze rippling the tall Indian Tricolor beside the terracotta dome
    const pos = flagGeo.attributes['position'] as THREE.BufferAttribute;
    const t = prefersReducedMotion || !Number.isFinite(timeSeconds) ? 0 : timeSeconds % 1e6;
    for (let i = 0; i < pos.count; i++) {
      const bx = fBaseX[i]!;
      const by = fBaseY[i]!;
      const u = Math.max(0, Math.min(1, fBaseU[i]!));
      const phase = 7 * u - 3.1 * t + 0.55 * by;
      const fold = Math.sin(2.3 * phase + 2 * by + 0.6 * Math.sin(t));
      const ripple = Math.sin(29 * u - 9 * t - 4 * by);
      pos.setZ(i, u * (0.19 * Math.sin(phase) + 0.052 * fold + 0.018 * ripple));
      pos.setY(i, by - 0.09 * u * u + u * (0.04 * Math.sin(phase + 1) + 0.012 * fold));
      pos.setX(i, bx - u * u * (0.085 + 0.022 * Math.cos(phase)));
    }
    pos.needsUpdate = true;
    flagGeo.computeVertexNormals();
    flagGeo.computeBoundingBox();
    flagGeo.computeBoundingSphere();

    // Subtle warm shimmer on station hall & lamp glows
    glowMat.emissiveIntensity = 0.52 + (prefersReducedMotion ? 0 : Math.sin(timeSeconds * 2.4) * 0.06);

    if (prefersReducedMotion) {
      // Static crisp showcase: 63385 MEMU parked at Platform 1, 22500 Vande Bharat staged on Track 2
      memuGroup.visible = true;
      memuGroup.position.set(0, railTopY, TRACK1_Z);
      vbGroup.visible = true;
      vbGroup.position.set(0, railTopY, TRACK2_Z);
    } else {
      // Start cycle during Platform 1 dwell so t=0 showcases 63385 & keeps initial Box3 tight inside [-13, 13]!
      const u = ((((timeSeconds / CYCLE_SEC) + 0.24) % 1) + 1) % 1;

      // 63385 MEMU (Kiul -> Sheikhpura -> Nawadah -> Gaya): arrives +X, dwells at Platform 1, departs -X
      if (u < 0.2) {
        const k = easeOutCubic(u / 0.2);
        memuGroup.visible = true;
        memuGroup.position.set(THREE.MathUtils.lerp(22.5, 0, k), railTopY, TRACK1_Z);
      } else if (u < 0.66) {
        memuGroup.visible = true;
        memuGroup.position.set(0, railTopY, TRACK1_Z);
      } else if (u < 0.88) {
        const k = easeInCubic((u - 0.66) / 0.22);
        memuGroup.visible = true;
        memuGroup.position.set(THREE.MathUtils.lerp(0, -22.5, k), railTopY, TRACK1_Z);
      } else {
        // Park at origin while hidden so Box3.setFromObject stays tightly bounded to the island
        memuGroup.visible = false;
        memuGroup.position.set(0, railTopY, TRACK1_Z);
      }

      // 22500 Vande Bharat (Varanasi -> Deoghar): non-stop through-train toward Kiul (+X), opposite direction!
      if (u >= 0.32 && u <= 0.56) {
        const k = (u - 0.32) / 0.24;
        vbGroup.visible = true;
        vbGroup.position.set(THREE.MathUtils.lerp(-23.5, 23.5, k), railTopY, TRACK2_Z);
      } else {
        vbGroup.visible = false;
        vbGroup.position.set(0, railTopY, TRACK2_Z);
      }
    }

    syncClipUniforms();
  };

  update(0);
  return update;
}
