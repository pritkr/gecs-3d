import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Hilltop astronomical observatory - golden-hour handcrafted miniature diorama.
 *
 * Local coordinates: organic rocky island centred on the origin (x radius 10, z radius 8)
 * rising from y = -2 through the river water line (y = -0.55) to a flat y = 0 shelf.
 * The camera looks from +Y / +Z slightly +X, so the dome slot, telescope, winding stairs
 * and stargazing platform face front / front-right. Peak height stays below 13.
 *
 * Static geometry is merged into a few vertex-coloured meshes; only the dome assembly
 * rotates (slow sidereal tracking sweep), so the whole landmark costs ~6 draw calls.
 */

const PAL = {
  ivory: 0xf3e6cc,
  ivoryWarm: 0xe7d5b4,
  ivoryShade: 0xd3be9a,
  plasterDeep: 0xb39b79,
  terracotta: 0xb9653f,
  terracottaWarm: 0xcb7c52,
  terracottaDeep: 0x96523a,
  terracottaDark: 0x6f3d30,
  clay: 0x844b38,
  teal: 0x2f8080,
  tealDeep: 0x1e5b61,
  tealDark: 0x123c45,
  tealSoft: 0x67ada3,
  brass: 0xc9963f,
  brassLight: 0xebc670,
  brassDark: 0x8b642b,
  bronze: 0x6d4b23,
  rockTop: 0x62787c,
  rockHigh: 0x48677f,
  rockMid: 0x32536d,
  rockLow: 0x223d57,
  rockWet: 0x162d42,
  rockDeep: 0x0e2033,
  ground: 0x9b8a6f,
  groundWarm: 0xa89170,
  groundSage: 0x74806b,
  groundDark: 0x6b6a5a,
  sand: 0xb79a76,
  moss: 0x5c7462,
  leaf: 0x4f6f5c,
  leafDeep: 0x36564c,
  leafLight: 0x7d9170,
  leafOlive: 0x8e9a70,
  wood: 0x7b5a3f,
  woodDark: 0x50392a,
  barkLight: 0x94714f,
  glow: 0xffd489,
  glowWarm: 0xffb35c,
  glowPale: 0xfff0cd,
  glowAmber: 0xffc36a,
  pane: 0x23384d,
  lens: 0x2c4b68,
  star: 0xf3d58a,
  foam: 0xa4cac2,
  water: 0x3f7f84,
  banner: 0xa8452f,
  marigold: 0xe0a03e,
} as const;

type Rgb = [number, number, number];

const _c = new THREE.Color();
function pal(hex: number): Rgb {
  _c.setHex(hex);
  return [_c.r, _c.g, _c.b];
}
function mix(a: number, b: number, t: number): Rgb {
  const ca = pal(a);
  const cb = pal(b);
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k];
}
function smooth(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
}
function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Compose a TRS matrix (rotation order YXZ: yaw, then pitch, then roll). */
function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
}

interface AddOpts {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  base?: THREE.Matrix4;
  matrix?: THREE.Matrix4;
  color?: number;
  topColor?: number;
}

/** Collects transformed, vertex-coloured geometry and merges it into one mesh. */
class Bucket {
  private readonly geos: THREE.BufferGeometry[] = [];
  private triCount = 0;

  get triangles(): number {
    return this.triCount;
  }

  add(raw: THREE.BufferGeometry, o: AddOpts = {}): void {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const n = pos.count;
    const col = new Float32Array(n * 3);
    const src = g.getAttribute('color');
    if (src && o.color === undefined) {
      for (let i = 0; i < n; i++) {
        col[i * 3] = src.getX(i);
        col[i * 3 + 1] = src.getY(i);
        col[i * 3 + 2] = src.getZ(i);
      }
    } else {
      const lo = pal(o.color ?? 0xffffff);
      const hi = o.topColor !== undefined ? pal(o.topColor) : null;
      let yMin = 0;
      let inv = 1;
      if (hi) {
        let yMax = -Infinity;
        yMin = Infinity;
        for (let i = 0; i < n; i++) {
          const y = pos.getY(i);
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
        }
        inv = 1 / Math.max(1e-4, yMax - yMin);
      }
      for (let i = 0; i < n; i++) {
        const k = hi ? Math.min(1, Math.max(0, (pos.getY(i) - yMin) * inv)) : 0;
        col[i * 3] = lo[0] + ((hi ? hi[0] : lo[0]) - lo[0]) * k;
        col[i * 3 + 1] = lo[1] + ((hi ? hi[1] : lo[1]) - lo[1]) * k;
        col[i * 3 + 2] = lo[2] + ((hi ? hi[2] : lo[2]) - lo[2]) * k;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    }
    let m = o.matrix;
    if (!m) {
      const hasXf =
        (o.x ?? 0) !== 0 || (o.y ?? 0) !== 0 || (o.z ?? 0) !== 0 ||
        (o.rx ?? 0) !== 0 || (o.ry ?? 0) !== 0 || (o.rz ?? 0) !== 0 ||
        (o.sx ?? 1) !== 1 || (o.sy ?? 1) !== 1 || (o.sz ?? 1) !== 1;
      if (hasXf || o.base) {
        const local = M(o.x, o.y, o.z, o.rx, o.ry, o.rz, o.sx, o.sy, o.sz);
        m = o.base ? o.base.clone().multiply(local) : local;
      }
    }
    if (m) g.applyMatrix4(m);
    this.triCount += n / 3;
    this.geos.push(g);
  }

  build(material: THREE.Material, name: string, cast = true, receive = true): THREE.Mesh | null {
    if (this.geos.length === 0) return null;
    const merged = mergeGeometries(this.geos, false);
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
    if (!merged) return null;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}

type Tf = Omit<AddOpts, 'matrix' | 'color'>;

function box(b: Bucket, w: number, h: number, d: number, x: number, y: number, z: number, color: number, o: Tf = {}): void {
  b.add(new THREE.BoxGeometry(w, h, d), { ...o, x, y, z, color });
}
function cyl(
  b: Bucket, rTop: number, rBot: number, h: number, segs: number,
  x: number, y: number, z: number, color: number,
  o: Tf & { open?: boolean } = {},
): void {
  const { open, ...tf } = o;
  b.add(new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, open ?? false), { ...tf, x, y, z, color });
}
function ball(b: Bucket, r: number, x: number, y: number, z: number, color: number, o: Tf & { ws?: number; hs?: number } = {}): void {
  const { ws, hs, ...tf } = o;
  b.add(new THREE.SphereGeometry(r, ws ?? 12, hs ?? 8), { ...tf, x, y, z, color });
}
function torus(
  b: Bucket, r: number, tube: number, x: number, y: number, z: number, color: number,
  o: Tf & { arc?: number; rs?: number; ts?: number } = {},
): void {
  const { arc, rs, ts, ...tf } = o;
  b.add(new THREE.TorusGeometry(r, tube, rs ?? 7, ts ?? 28, arc ?? Math.PI * 2), { ...tf, x, y, z, color });
}
function rod(
  b: Bucket, a: Rgb | [number, number, number], c: [number, number, number], r: number, color: number, segs = 8, rEnd = r,
): void {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vc = new THREE.Vector3(c[0], c[1], c[2]);
  const dir = vc.clone().sub(va);
  const len = dir.length();
  if (len < 1e-5) return;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = va.add(vc).multiplyScalar(0.5);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  b.add(new THREE.CylinderGeometry(rEnd, r, len, segs), { matrix: m, color });
}
function tube(b: Bucket, pts: Array<[number, number, number]>, r: number, color: number, segs = 28, rad = 6, base?: THREE.Matrix4, topColor?: number): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, segs, r, rad, false);
  if (base) geo.applyMatrix4(base);
  b.add(geo, topColor !== undefined ? { color, topColor } : { color });
}

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  wob?: number;
  phase?: number;
  yWob?: number;
}
type LoftColor = (x: number, y: number, z: number, ti: number, theta: number) => Rgb;

/** Smoothly lofted elliptical stack (outward normals) with optional angular rock noise and caps. */
function loft(
  rings: LoftRing[], segs: number, colorAt: LoftColor,
  o: { lon0?: number; lon1?: number; capTop?: number; capBottom?: number } = {},
): THREE.BufferGeometry {
  const lon0 = o.lon0 ?? 0;
  const lon1 = o.lon1 ?? Math.PI * 2;
  const cols = segs + 1;
  const rows = rings.length;
  const verts: number[] = [];
  const colsArr: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < rows; i++) {
    const r = rings[i]!;
    const cx = r.cx ?? 0;
    const cz = r.cz ?? 0;
    const wob = r.wob ?? 0;
    const ph = r.phase ?? 0;
    const yw = r.yWob ?? 0;
    const ti = rows > 1 ? i / (rows - 1) : 0;
    for (let j = 0; j < cols; j++) {
      const th = lon0 + (lon1 - lon0) * (j / segs);
      const w = 1 + wob * (0.5 * Math.sin(3 * th + ph) + 0.3 * Math.sin(5 * th + 1.7 * ph + 1.1) + 0.2 * Math.sin(8 * th + 0.6 * ph + 2.4));
      const x = cx + r.rx * w * Math.cos(th);
      const z = cz + r.rz * w * Math.sin(th);
      const y = r.y + yw * (0.6 * Math.sin(5 * th + ph + 1.3) + 0.4 * Math.sin(9 * th + ph * 0.7 + 0.4));
      verts.push(x, y, z);
      const c = colorAt(x, y, z, ti, th);
      colsArr.push(c[0], c[1], c[2]);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * cols + j;
      const bb = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, c, bb, bb, c, d);
    }
  }
  if (o.capTop !== undefined && rows > 1) {
    const r = rings[rows - 1]!;
    const ci = verts.length / 3;
    verts.push(r.cx ?? 0, r.y, r.cz ?? 0);
    const cc = pal(o.capTop);
    colsArr.push(cc[0], cc[1], cc[2]);
    const base = (rows - 1) * cols;
    for (let j = 0; j < segs; j++) idx.push(ci, base + j + 1, base + j);
  }
  if (o.capBottom !== undefined && rows > 1) {
    const r = rings[0]!;
    const ci = verts.length / 3;
    verts.push(r.cx ?? 0, r.y, r.cz ?? 0);
    const cc = pal(o.capBottom);
    colsArr.push(cc[0], cc[1], cc[2]);
    for (let j = 0; j < segs; j++) idx.push(ci, j, j + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colsArr, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/* ------------------------------------------------------------------ */
/* Site constants                                                      */
/* ------------------------------------------------------------------ */

const ISLAND = { rx: 9.58, rz: 7.68, wob: 0.043, phase: 0.9, waterY: -0.55 };
const HILL = { cx: 0, cz: -1.4, top: 3.2 };
const OBS = { x: 0, z: -1.6, baseY: 3.2, plinthTop: 3.62, drumR: 1.9, drumTop: 6.8 };
const STAIR = { steps: 24, phi0: -0.36, phi1: 1.96, rx0: 5.15, rz0: 4.0, shrink: 0.42 };
const PLATFORM = { x: 4.3, z: 2.1, r: 1.65, top: 0.28 };

/* ------------------------------------------------------------------ */
/* Island, foam line, rock hill                                        */
/* ------------------------------------------------------------------ */

function islandColor(x: number, y: number, z: number, _ti: number, th: number): Rgb {
  const n1 = 0.5 + 0.5 * Math.sin(x * 0.78 + 1.3) * Math.cos(z * 1.02 - 0.6);
  const n2 = 0.5 + 0.5 * Math.sin(x * 1.9 + z * 1.35 + 0.7);
  const rr = Math.min(1, Math.hypot(x / ISLAND.rx, z / ISLAND.rz));
  if (y > -0.05) {
    let c = mix(PAL.groundSage, PAL.ground, smooth(n1));
    c = mixRgb(c, pal(PAL.moss), 0.4 * smooth((n2 - 0.52) / 0.48));
    c = mixRgb(c, pal(PAL.sand), 0.35 * smooth((0.38 - n2) / 0.38));
    c = mixRgb(c, pal(PAL.rockTop), 0.8 * smooth((rr - 0.7) / 0.14));
    return c;
  }
  const band = 0.5 + 0.5 * Math.sin(y * 15 + th * 2.4 + 0.6);
  let c: Rgb;
  if (y > -0.24) c = mix(PAL.rockHigh, PAL.rockTop, smooth((-0.05 - y) / 0.19));
  else if (y > -0.5) c = mix(PAL.rockMid, PAL.rockHigh, smooth((y + 0.5) / 0.26));
  else if (y > -0.74) c = mix(PAL.rockWet, PAL.rockMid, smooth((y + 0.74) / 0.24));
  else if (y > -1.3) c = mix(PAL.rockLow, PAL.rockWet, smooth((y + 1.3) / 0.56));
  else c = mix(PAL.rockDeep, PAL.rockLow, smooth((y + 2.08) / 0.78));
  c = mixRgb(c, pal(0x5d8198), 0.3 * smooth(1 - Math.abs(y + 0.36) / 0.09));
  const k = 0.88 + 0.22 * band;
  return [c[0] * k, c[1] * k, c[2] * k];
}

function buildIsland(b: Bucket): void {
  const ss = [0.02, 0.22, 0.42, 0.58, 0.7, 0.76, 0.8, 0.835, 0.868, 0.9, 0.93, 0.96, 0.985, 1.0];
  const rings: LoftRing[] = ss.map((s) => {
    const k = s <= 0.76 ? 0 : (s - 0.76) / 0.24;
    return {
      y: -2.08 * Math.pow(k, 1.5),
      rx: ISLAND.rx * s,
      rz: ISLAND.rz * s,
      wob: ISLAND.wob,
      phase: ISLAND.phase,
      yWob: k * k * 0.22,
    };
  });
  b.add(loft(rings, 72, islandColor), {});

  // Pale foam / shallow-water lace hugging the shoreline
  const foam: LoftRing[] = [0.845, 0.878, 0.91, 0.94].map((s) => ({
    y: ISLAND.waterY - 0.006,
    rx: ISLAND.rx * s,
    rz: ISLAND.rz * s,
    wob: ISLAND.wob,
    phase: ISLAND.phase,
  }));
  b.add(
    loft(foam, 72, (_x, _y, _z, ti) => {
      if (ti < 0.34) return mix(PAL.foam, 0xc7ded6, ti / 0.34);
      return mix(0x9cc2bb, PAL.water, (ti - 0.34) / 0.66);
    }),
    { y: 0 },
  );
}

function hillColor(x: number, y: number, z: number, _ti: number, th: number): Rgb {
  const h = Math.min(1, Math.max(0, y / HILL.top));
  const band = 0.5 + 0.5 * Math.sin(y * 8.5 + th * 3 + 0.8);
  let c: Rgb;
  if (h < 0.32) c = mix(PAL.rockMid, PAL.rockHigh, smooth(h / 0.32));
  else if (h < 0.72) c = mix(PAL.rockHigh, 0x5b7b8c, smooth((h - 0.32) / 0.4));
  else c = mix(0x5b7b8c, PAL.rockTop, smooth((h - 0.72) / 0.28));
  if (y < 0.4) c = mixRgb(c, pal(PAL.rockLow), 0.5 * smooth((0.4 - y) / 0.4));
  const ln = Math.sin(x * 1.3 + y * 2.1) * Math.cos(z * 1.5 - y * 1.2) * 0.5 + 0.5;
  c = mixRgb(c, pal(PAL.moss), 0.5 * smooth((ln - 0.56) / 0.44) * smooth((y - 0.7) / 0.6));
  const k = 0.86 + 0.26 * band;
  return [c[0] * k, c[1] * k, c[2] * k];
}

function buildHill(b: Bucket): void {
  const { cx, cz } = HILL;
  const rings: LoftRing[] = [
    { y: 0.0, rx: 4.62, rz: 3.66, cx: cx - 0.54, cz, wob: 0.05, phase: 0.4 },
    { y: 0.42, rx: 4.34, rz: 3.44, cx: cx - 0.44, cz, wob: 0.055, phase: 0.9 },
    { y: 0.9, rx: 4.0, rz: 3.2, cx: cx - 0.28, cz, wob: 0.055, phase: 0.5 },
    { y: 1.02, rx: 4.1, rz: 3.27, cx: cx - 0.26, cz, wob: 0.06, phase: 1.4 },
    { y: 1.4, rx: 3.78, rz: 2.99, cx: cx - 0.15, cz, wob: 0.06, phase: 0.8 },
    { y: 1.54, rx: 3.88, rz: 3.05, cx: cx - 0.12, cz, wob: 0.06, phase: 1.9 },
    { y: 2.06, rx: 3.46, rz: 2.74, cx: cx - 0.03, cz, wob: 0.055, phase: 1.1 },
    { y: 2.34, rx: 3.3, rz: 2.62, cx, cz, wob: 0.05, phase: 0.2 },
    { y: 2.62, rx: 2.94, rz: 2.34, cx, cz, wob: 0.04, phase: 1.6 },
    { y: 2.82, rx: 2.86, rz: 2.28, cx, cz, wob: 0.035, phase: 1.6 },
    { y: HILL.top, rx: 2.76, rz: 2.2, cx, cz, wob: 0.03, phase: 1.6 },
  ];
  b.add(loft(rings, 56, hillColor, { capTop: 0xcdbb99 }), {});
}

/* ------------------------------------------------------------------ */
/* Observatory drum                                                    */
/* ------------------------------------------------------------------ */

/** Upper half-cylinder with its axis along local Z (used for arch heads). */
function archGeo(r: number, h: number): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(r, r, h, 10, 1, false, Math.PI / 2, Math.PI);
}

function addTrimmedWindow(matte: Bucket, brass: Bucket, glow: Bucket, deg: number, sill: number): void {
  const base = M(OBS.x, 0, OBS.z, 0, THREE.MathUtils.degToRad(deg));
  const hw = 0.3;
  const rectH = 0.84;
  const spring = sill + rectH;
  // dark reveal, glowing amber pane, mullions
  box(matte, hw * 2 - 0.04, rectH, 0.06, 0, sill + rectH / 2, 1.89, PAL.tealDark, { base });
  matte.add(archGeo(hw - 0.02, 0.06), { base, x: 0, y: spring, z: 1.89, rx: Math.PI / 2, color: PAL.tealDark });
  box(glow, hw * 2 - 0.16, rectH - 0.08, 0.04, 0, sill + rectH / 2, 1.92, PAL.glowAmber, { base });
  glow.add(archGeo(hw - 0.09, 0.04), { base, x: 0, y: spring, z: 1.92, rx: Math.PI / 2, color: PAL.glow });
  box(matte, 0.05, rectH - 0.02, 0.055, 0, sill + rectH / 2, 1.95, PAL.ivoryWarm, { base });
  box(brass, hw * 2 - 0.08, 0.045, 0.055, 0, sill + rectH * 0.58, 1.95, PAL.brass, { base });
  // ivory frame with terracotta keystone, sill and angled chhajja drip canopy
  box(matte, 0.1, rectH + 0.04, 0.12, -hw - 0.04, sill + rectH / 2, 1.92, PAL.ivory, { base });
  box(matte, 0.1, rectH + 0.04, 0.12, hw + 0.04, sill + rectH / 2, 1.92, PAL.ivory, { base });
  torus(matte, hw + 0.04, 0.06, 0, spring, 1.93, PAL.ivory, { base, arc: Math.PI });
  box(matte, 0.13, 0.17, 0.14, 0, spring + hw + 0.05, 1.96, PAL.terracotta, { base });
  box(matte, 0.96, 0.085, 0.22, 0, sill - 0.05, 1.97, PAL.terracottaDeep, { base });
  box(brass, 0.88, 0.028, 0.23, 0, sill - 0.004, 1.975, PAL.brass, { base });
  box(matte, 1.02, 0.06, 0.27, 0, spring + hw + 0.34, 2.06, PAL.terracottaDeep, { base, rx: 0.24 });
  box(matte, 0.07, 0.13, 0.17, -0.3, spring + hw + 0.24, 1.96, PAL.terracotta, { base });
  box(matte, 0.07, 0.13, 0.17, 0.3, spring + hw + 0.24, 1.96, PAL.terracotta, { base });
  // brass star rosette crowning the chhajja
  ball(brass, 0.075, 0, spring + hw + 0.47, 2.06, PAL.brassLight, { base, sz: 0.55 });
}

function addDoorway(matte: Bucket, brass: Bucket, glow: Bucket): void {
  const base = M(OBS.x, 0, OBS.z);
  const y0 = 3.66;
  const spring = y0 + 1.58;
  // dark reveal + teal panel leaves
  box(matte, 1.02, 1.6, 0.08, 0, y0 + 0.8, 1.87, PAL.tealDark, { base });
  matte.add(archGeo(0.51, 0.08), { base, x: 0, y: spring, z: 1.87, rx: Math.PI / 2, color: PAL.tealDark });
  for (const side of [-1, 1]) {
    box(matte, 0.42, 1.56, 0.07, side * 0.22, y0 + 0.79, 1.91, PAL.teal, { base, topColor: PAL.tealDeep });
    box(matte, 0.27, 0.52, 0.035, side * 0.22, y0 + 1.12, 1.955, PAL.tealDeep, { base });
    box(matte, 0.27, 0.5, 0.035, side * 0.22, y0 + 0.42, 1.955, PAL.tealDeep, { base });
    box(brass, 0.06, 0.2, 0.03, side * 0.06, y0 + 0.8, 1.975, PAL.brass, { base });
    ball(brass, 0.052, side * 0.06, y0 + 0.83, 2.0, PAL.brassLight, { base });
  }
  // glowing fanlight with brass spokes
  glow.add(archGeo(0.4, 0.05), { base, x: 0, y: spring, z: 1.91, rx: Math.PI / 2, color: PAL.glowPale });
  box(brass, 0.04, 0.4, 0.05, 0, spring + 0.2, 1.94, PAL.brassDark, { base });
  box(matte, 0.92, 0.09, 0.1, 0, spring - 0.02, 1.92, PAL.tealDeep, { base });
  // ivory arch surround, terracotta keystone
  box(matte, 0.14, 1.66, 0.17, -0.56, y0 + 0.82, 1.94, PAL.ivory, { base });
  box(matte, 0.14, 1.66, 0.17, 0.56, y0 + 0.82, 1.94, PAL.ivory, { base });
  torus(matte, 0.56, 0.075, 0, spring + 0.02, 1.95, PAL.ivory, { base, arc: Math.PI });
  torus(brass, 0.64, 0.028, 0, spring + 0.02, 1.97, PAL.brass, { base, arc: Math.PI });
  box(matte, 0.2, 0.24, 0.18, 0, spring + 0.64, 1.98, PAL.terracotta, { base, topColor: PAL.terracottaWarm });
  box(matte, 0.1, 0.1, 0.06, 0, spring + 0.64, 2.08, PAL.tealSoft, { base, rz: Math.PI / 4 });
  // chhajja canopy over the door
  box(matte, 1.7, 0.07, 0.34, 0, spring + 0.92, 2.1, PAL.terracottaDeep, { base, rx: 0.22 });
  box(matte, 0.08, 0.16, 0.22, -0.62, spring + 0.78, 1.98, PAL.terracotta, { base });
  box(matte, 0.08, 0.16, 0.22, 0.62, spring + 0.78, 1.98, PAL.terracotta, { base });
  // hanging brass lantern
  rod(brass, [0, spring + 0.74, 1.94], [0, spring + 0.72, 2.26], 0.03, PAL.brassDark, 6);
  cyl(brass, 0.05, 0.14, 0.1, 8, 0, spring + 0.67, 2.28, PAL.brass, { base });
  cyl(glow, 0.09, 0.075, 0.17, 8, 0, spring + 0.54, 2.28, PAL.glowPale, { base });
  cyl(brass, 0.1, 0.06, 0.05, 8, 0, spring + 0.43, 2.28, PAL.brass, { base });
  ball(brass, 0.045, 0, spring + 0.39, 2.28, PAL.brassLight, { base });
  // flanking terracotta diamond tiles with teal centres
  for (const side of [-1, 1]) {
    box(matte, 0.22, 0.22, 0.06, side * 0.88, y0 + 1.2, 1.8, PAL.terracotta, { base, rz: Math.PI / 4, ry: side * 0.45 });
    box(matte, 0.09, 0.09, 0.04, side * 0.9, y0 + 1.2, 1.85, PAL.tealSoft, { base, rz: Math.PI / 4, ry: side * 0.45 });
  }
}

function buildDrum(matte: Bucket, brass: Bucket, glow: Bucket): void {
  const { x, z } = OBS;
  // stepped plinth (terracotta base + ivory moulding)
  cyl(matte, 2.32, 2.4, 0.38, 44, x, 3.39, z, PAL.terracottaDeep, { topColor: PAL.terracotta });
  cyl(matte, 2.34, 2.34, 0.08, 44, x, 3.62, z, PAL.ivoryWarm);
  // dado and teal inlay band
  cyl(matte, 1.97, 2.0, 0.5, 44, x, 3.91, z, PAL.terracottaDeep, { topColor: PAL.terracotta });
  cyl(matte, 1.98, 1.98, 0.11, 44, x, 4.27, z, PAL.tealDeep);
  cyl(matte, 1.99, 1.99, 0.035, 44, x, 4.345, z, PAL.ivory);
  // main ivory drum shaft
  cyl(matte, 1.9, 1.9, 2.02, 44, x, 5.54, z, PAL.ivoryWarm, { topColor: PAL.ivory });
  // frieze band with brass studs
  cyl(matte, 1.915, 1.915, 0.17, 44, x, 6.25, z, PAL.tealDeep);
  cyl(matte, 1.93, 1.93, 0.04, 44, x, 6.145, z, PAL.ivoryWarm);
  cyl(matte, 1.93, 1.93, 0.04, 44, x, 6.355, z, PAL.ivoryWarm);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.2;
    ball(brass, 0.042, x + Math.sin(a) * 1.93, 6.25, z + Math.cos(a) * 1.93, PAL.brassLight, { ws: 8, hs: 6 });
  }
  // layered cornice
  cyl(matte, 2.08, 1.95, 0.14, 44, x, 6.52, z, PAL.ivoryWarm);
  cyl(matte, 2.17, 2.08, 0.12, 44, x, 6.64, z, PAL.ivory);
  cyl(matte, 2.21, 2.17, 0.08, 44, x, 6.74, z, PAL.terracotta);
  torus(brass, 2.13, 0.036, x, 6.59, z, PAL.brass, { rx: Math.PI / 2 });
  // pilasters between openings
  for (const deg of [24, -24, 82, -82, 136, -136]) {
    const base = M(x, 0, z, 0, THREE.MathUtils.degToRad(deg));
    box(matte, 0.21, 1.72, 0.17, 0, 5.28, 1.88, PAL.ivoryWarm, { base, topColor: PAL.ivory });
    box(matte, 0.3, 0.13, 0.23, 0, 6.08, 1.9, PAL.terracotta, { base });
    box(matte, 0.29, 0.12, 0.23, 0, 4.48, 1.9, PAL.terracottaDeep, { base });
    box(matte, 0.055, 1.46, 0.05, 0, 5.28, 1.955, PAL.teal, { base });
    ball(brass, 0.055, 0, 5.28, 1.97, PAL.brassLight, { base, sz: 0.6 });
  }
  addDoorway(matte, brass, glow);
  for (const deg of [53, -53, 109, -109, 180]) addTrimmedWindow(matte, brass, glow, deg, 4.78);
}

/* ------------------------------------------------------------------ */
/* Rotating dome assembly (ivory slotted dome + brass telescope)       */
/* ------------------------------------------------------------------ */

const DOME = { R: 2.12, sy: 1.1, base: 0.09, slot: 0.17 };

function buildDomeAssembly(matteMat: THREE.Material, brassMat: THREE.Material, glassMat: THREE.Material): THREE.Group {
  const m = new Bucket();
  const br = new Bucket();
  const gl = new Bucket();
  const R = DOME.R;
  const sy = DOME.sy;
  const yb = DOME.base;
  const latDeg = (d: number): { y: number; r: number } => {
    const a = THREE.MathUtils.degToRad(d);
    return { y: yb + R * Math.sin(a) * sy, r: R * Math.cos(a) };
  };
  const gy = yb + R * sy;
  const shellCol = (_x: number, y: number, _z: number, ti: number): Rgb => {
    const k = smooth((y - yb) / (R * sy));
    if (ti < 0.08) return mix(PAL.ivoryShade, PAL.ivoryWarm, ti / 0.08);
    return mix(PAL.ivoryWarm, PAL.ivory, k);
  };

  // Outer ivory shell: slotted lower portion + full cap above the slot
  const lowerLats = [0, 10, 20, 30, 40, 50, 59, 67, DOME_RINGS_TOP];
  const slotRings: LoftRing[] = lowerLats.map((d) => {
    const l = latDeg(d);
    return { y: l.y, rx: Math.max(l.r, 0.02), rz: Math.max(l.r, 0.02) };
  });
  m.add(loft(slotRings, 40, shellCol, { lon0: Math.PI / 2 + DOME.slot, lon1: Math.PI / 2 + Math.PI * 2 - DOME.slot }), {});
  const capRings: LoftRing[] = [67, 74, 80, 85.5, 89.2, 90].map((d) => {
    const l = latDeg(d);
    return { y: l.y, rx: Math.max(l.r, 0.03), rz: Math.max(l.r, 0.03) };
  });
  m.add(loft(capRings, 40, (_x, _y, _z, ti) => mix(PAL.ivory, PAL.ivoryWarm, 0.25 + 0.3 * ti), { capTop: PAL.ivory }), {});

  // Deep navy interior lining dotted with tiny golden stars (seen through the slot)
  const Ri = R - 0.1;
  const linRings: LoftRing[] = [0, 16, 32, 48, 62, 75, 85, 90].map((d) => {
    const a = THREE.MathUtils.degToRad(d);
    return { y: yb + Ri * Math.sin(a) * sy, rx: Math.max(Ri * Math.cos(a), 0.03), rz: Math.max(Ri * Math.cos(a), 0.03) };
  });
  m.add(
    loft(linRings, 28, (_x, y) => mix(0x122233, 0x24425f, smooth((y - yb) / (Ri * sy))), { capTop: 0x24425f }),
    {},
  );

  // Teal structural meridian ribs, an equatorial belt and the base drum ring
  for (const c of [0, Math.PI, Math.PI * 1.5]) {
    const ribs: LoftRing[] = [0, 14, 28, 42, 56, 68, 78, 86, 90].map((d) => {
      const a = THREE.MathUtils.degToRad(d);
      const r = (R + 0.014) * Math.cos(a);
      return { y: yb + (R + 0.014) * Math.sin(a) * sy, rx: Math.max(r, 0.02), rz: Math.max(r, 0.02) };
    });
    m.add(loft(ribs, 2, (_x, _y, _z, ti) => mix(PAL.tealDeep, PAL.teal, smooth(ti * 0.9)), { lon0: c - 0.036, lon1: c + 0.036 }), {});
  }
  const belt = (d0: number, d1: number, col: number): THREE.BufferGeometry => {
    const a0 = THREE.MathUtils.degToRad(d0);
    const a1 = THREE.MathUtils.degToRad(d1);
    return loft(
      [
        { y: yb + (R + 0.012) * Math.sin(a0) * sy, rx: (R + 0.012) * Math.cos(a0), rz: (R + 0.012) * Math.cos(a0) },
        { y: yb + (R + 0.012) * Math.sin(a1) * sy, rx: (R + 0.012) * Math.cos(a1), rz: (R + 0.012) * Math.cos(a1) },
      ],
      40,
      () => pal(col),
    );
  };
  m.add(belt(16.5, 21.5, PAL.tealDeep), {});
  m.add(belt(63, 65.5, PAL.terracotta), {});
  m.add(
    loft(
      [
        { y: -0.02, rx: 2.2, rz: 2.2 },
        { y: 0.05, rx: 2.24, rz: 2.24 },
        { y: 0.12, rx: 2.23, rz: 2.23 },
        { y: 0.17, rx: 2.17, rz: 2.17 },
      ],
      40,
      (_x, y) => mix(PAL.ivoryWarm, PAL.ivory, smooth((y + 0.02) / 0.19)),
    ),
    {},
  );
  m.add(
    loft(
      [
        { y: 0.045, rx: 2.248, rz: 2.248 },
        { y: 0.085, rx: 2.248, rz: 2.248 },
      ],
      40,
      () => pal(PAL.tealDeep),
    ),
    {},
  );
  torus(br, 2.23, 0.045, 0, 0.015, 0, PAL.brass, { rx: Math.PI / 2, ts: 44 });

  // Brass rails lining both edges of the observing slot + rivets
  for (const sgn of [-1, 1]) {
    const th = Math.PI / 2 + sgn * (DOME.slot + 0.04);
    const pts: Array<[number, number, number]> = [];
    const rr = R + 0.038;
    for (const d of [0, 10, 22, 34, 46, 58, 68, 76]) {
      const a = THREE.MathUtils.degToRad(d);
      pts.push([rr * Math.cos(a) * Math.cos(th), yb + rr * Math.sin(a) * sy, rr * Math.cos(a) * Math.sin(th)]);
    }
    tube(br, pts, 0.046, PAL.brass, 26, 6, undefined, PAL.brassLight);
    for (const d of [4, 22, 42, 62, 75]) {
      const a = THREE.MathUtils.degToRad(d);
      ball(br, 0.058, rr * Math.cos(a) * Math.cos(th), yb + rr * Math.sin(a) * sy, rr * Math.cos(a) * Math.sin(th), PAL.brassLight, { ws: 8, hs: 6 });
    }
  }
  // Slid-open shutter parked beside the slot
  const shRings: LoftRing[] = [46, 54, 62, 70, 76].map((d) => {
    const a = THREE.MathUtils.degToRad(d);
    const r = (R + 0.062) * Math.cos(a);
    return { y: yb + (R + 0.062) * Math.sin(a) * sy, rx: Math.max(r, 0.05), rz: Math.max(r, 0.05) };
  });
  const shLon0 = Math.PI / 2 - DOME.slot - 0.5;
  const shLon1 = Math.PI / 2 - DOME.slot - 0.05;
  m.add(loft(shRings, 5, (_x, _y, _z, ti) => mix(PAL.ivory, PAL.ivoryShade, 0.3 + 0.4 * ti), { lon0: shLon0, lon1: shLon1 }), {});
  m.add(loft(shRings, 2, () => pal(PAL.tealDeep), { lon0: shLon0 - 0.045, lon1: shLon0 }), {});
  for (const d of [54, 68]) {
    const a = THREE.MathUtils.degToRad(d);
    const th = (shLon0 + shLon1) / 2;
    const rr = R + 0.1;
    ball(br, 0.06, rr * Math.cos(a) * Math.cos(th), yb + rr * Math.sin(a) * sy, rr * Math.cos(a) * Math.sin(th), PAL.brassLight, { ws: 8, hs: 6 });
  }

  // Tiny gold star dots inside the slit opening
  for (let k = 0; k < 11; k++) {
    const f = k / 10;
    const a = THREE.MathUtils.degToRad(8 + f * 62);
    const th = Math.PI / 2 + Math.sin(k * 2.3) * 0.085;
    const rr = R - 0.058;
    ball(br, 0.026 + 0.016 * Math.abs(Math.sin(k * 1.7)), rr * Math.cos(a) * Math.cos(th), yb + rr * Math.sin(a) * sy, rr * Math.cos(a) * Math.sin(th), PAL.star, { ws: 6, hs: 4 });
  }

  // ---- Brass refractor telescope on an equatorial fork mount ----
  const elev = THREE.MathUtils.degToRad(24);
  const tilt = Math.PI / 2 - elev;
  const dx = 0;
  const dy = Math.sin(elev);
  const dz = Math.cos(elev);
  const uy = Math.cos(elev);
  const uz = -Math.sin(elev);
  const px = 0;
  const py = 0.74;
  const pz = 0.2;
  const tp = (s: number, up = 0, side = 0): [number, number, number] => [
    px + dx * s + side,
    py + dy * s + uy * up,
    pz + dz * s + uz * up,
  ];
  const tcyl = (rt: number, rb: number, len: number, s: number, color: number, o: { up?: number; topColor?: number } = {}): void => {
    const p = tp(s, o.up ?? 0);
    cyl(br, rt, rb, len, 16, p[0], p[1], p[2], color, o.topColor !== undefined ? { rx: tilt, topColor: o.topColor } : { rx: tilt });
  };
  tcyl(0.235, 0.27, 2.35, 1.2, PAL.brass, { topColor: PAL.brassLight });
  tcyl(0.288, 0.288, 0.085, 0.32, PAL.brassDark);
  tcyl(0.278, 0.278, 0.075, 1.68, PAL.brassDark);
  tcyl(0.3, 0.338, 0.46, 2.14, PAL.brassLight, { topColor: PAL.brass });
  tcyl(0.095, 0.08, 0.3, -0.22, PAL.brassDark);
  tcyl(0.13, 0.11, 0.06, -0.41, PAL.brass);
  {
    const p = tp(2.36);
    gl.add(new THREE.CylinderGeometry(0.272, 0.272, 0.04, 16), { x: p[0], y: p[1], z: p[2], rx: tilt, color: PAL.lens });
  }
  // finder scope + brackets
  tcyl(0.068, 0.075, 0.82, 1.08, PAL.brass, { up: 0.37, topColor: PAL.brassLight });
  tcyl(0.085, 0.085, 0.08, 1.45, PAL.brassDark, { up: 0.37 });
  tcyl(0.085, 0.085, 0.08, 0.72, PAL.brassDark, { up: 0.37 });
  rod(br, tp(0.82, 0.22), tp(0.82, 0.34), 0.032, PAL.brassDark, 6);
  rod(br, tp(1.34, 0.22), tp(1.34, 0.34), 0.032, PAL.brassDark, 6);
  // counterweight, counterweight shaft and declination dial
  rod(br, tp(-0.35), tp(-0.72), 0.05, PAL.brassDark, 8);
  ball(br, 0.19, tp(-0.62)[0], tp(-0.62)[1], tp(-0.62)[2], PAL.brassDark, { topColor: PAL.bronze, ws: 12, hs: 8 });
  torus(br, 0.17, 0.035, px + 0.37, py, pz, PAL.brassLight, { ry: Math.PI / 2, ts: 20 });
  // mount pier, yoke and axle
  cyl(br, 0.15, 0.22, 0.52, 12, 0, 0.32, 0.2, PAL.brassDark, { topColor: PAL.bronze });
  cyl(br, 0.3, 0.38, 0.1, 14, 0, 0.07, 0.2, PAL.bronze);
  ball(br, 0.17, 0, 0.56, 0.2, PAL.brass, { ws: 12, hs: 8 });
  rod(br, [0, 0.56, 0.2], [-0.36, py, pz], 0.075, PAL.brass, 8);
  rod(br, [0, 0.56, 0.2], [0.36, py, pz], 0.075, PAL.brass, 8);
  rod(br, [-0.41, py, pz], [0.41, py, pz], 0.062, PAL.brassDark, 8);

  // ---- Finial, pennant and lightning rod ----
  cyl(m, 0.22, 0.34, 0.12, 16, 0, gy - 0.01, 0, PAL.ivoryWarm);
  cyl(br, 0.09, 0.17, 0.15, 12, 0, gy + 0.11, 0, PAL.brass);
  ball(br, 0.125, 0, gy + 0.25, 0, PAL.brassLight, { ws: 14, hs: 10 });
  rod(br, [0, gy + 0.2, 0], [0, gy + 0.86, 0], 0.028, PAL.brass, 6);
  ball(br, 0.05, 0, gy + 0.87, 0, PAL.brassLight, { ws: 8, hs: 6 });
  box(m, 0.36, 0.16, 0.03, 0.2, gy + 0.72, 0, PAL.teal, { rz: -0.06 });
  box(m, 0.1, 0.16, 0.035, 0.39, gy + 0.69, 0, PAL.terracotta, { rz: -0.06 });
  box(br, 0.46, 0.032, 0.032, 0, gy + 0.6, 0, PAL.brass, {});
  box(br, 0.11, 0.11, 0.032, 0.18, gy + 0.6, 0, PAL.brassLight, { rz: Math.PI / 4 });

  const group = new THREE.Group();
  group.name = 'observatory-dome';
  group.position.set(OBS.x, OBS.drumTop, OBS.z);
  const matteMesh = m.build(matteMat, 'observatory-dome-shell');
  if (matteMesh) group.add(matteMesh);
  const brassMesh = br.build(brassMat, 'observatory-dome-brass');
  if (brassMesh) group.add(brassMesh);
  const glassMesh = gl.build(glassMat, 'observatory-dome-lens');
  if (glassMesh) group.add(glassMesh);
  return group;
}
const DOME_RINGS_TOP = 67;

/* ------------------------------------------------------------------ */
/* Winding stairs, top landing and balustrades                         */
/* ------------------------------------------------------------------ */

function stairPoint(t: number): { x: number; z: number; yaw: number } {
  const phi = STAIR.phi0 + (STAIR.phi1 - STAIR.phi0) * t;
  const s = 1 - STAIR.shrink * t;
  const x = STAIR.rx0 * s * Math.cos(phi);
  const z = HILL.cz + STAIR.rz0 * s * Math.sin(phi);
  const tx = -STAIR.rx0 * s * Math.sin(phi) - STAIR.rx0 * STAIR.shrink * Math.cos(phi);
  const tz = STAIR.rz0 * s * Math.cos(phi) - STAIR.rz0 * STAIR.shrink * Math.sin(phi);
  return { x, z, yaw: Math.atan2(tx, tz) };
}
function toWorld(base: THREE.Matrix4, x: number, y: number, z: number): [number, number, number] {
  const v = new THREE.Vector3(x, y, z).applyMatrix4(base);
  return [v.x, v.y, v.z];
}

function addBalusterRun(matte: Bucket, brass: Bucket, x0: number, x1: number, z: number, y: number, alongX: boolean): void {
  const len = Math.abs(x1 - x0);
  const n = Math.max(1, Math.round(len / 0.56));
  const seg = len / n;
  const place = (cx: number, w: number, h: number, d: number, yy: number, color: number, top?: number): void => {
    if (alongX) box(matte, w, h, d, cx, yy, z, color, top !== undefined ? { topColor: top } : {});
    else box(matte, d, h, w, z, yy, cx, color, top !== undefined ? { topColor: top } : {});
  };
  for (let i = 0; i < n; i++) {
    const c = x0 + seg * (i + 0.5) * Math.sign(x1 - x0);
    place(c, seg - 0.14, 0.42, 0.11, y + 0.21, PAL.ivoryWarm, PAL.ivory);
    place(c, seg, 0.07, 0.2, y + 0.46, PAL.terracotta);
    if (alongX) box(matte, 0.1, 0.1, 0.04, c, y + 0.21, z + 0.07, PAL.tealSoft, { rz: Math.PI / 4 });
    else box(matte, 0.04, 0.1, 0.1, z + 0.07, y + 0.21, c, PAL.tealSoft, { rz: Math.PI / 4 });
  }
  for (let i = 0; i <= n; i++) {
    const c = x0 + seg * i * Math.sign(x1 - x0);
    place(c, 0.17, 0.8, 0.17, y + 0.4, PAL.ivory, PAL.ivoryWarm);
    place(c, 0.23, 0.08, 0.23, y + 0.84, PAL.terracotta);
    if (alongX) ball(brass, 0.078, c, y + 0.93, z, PAL.brassLight, { ws: 10, hs: 7 });
    else ball(brass, 0.078, z, y + 0.93, c, PAL.brassLight, { ws: 10, hs: 7 });
  }
}

function addLampPost(matte: Bucket, brass: Bucket, glow: Bucket, x: number, y: number, z: number, h = 1.35): void {
  cyl(matte, 0.1, 0.16, 0.16, 10, x, y + 0.08, z, PAL.terracottaDeep);
  cyl(matte, 0.055, 0.085, h, 10, x, y + 0.16 + h / 2, z, PAL.ivory, { topColor: PAL.ivoryWarm });
  torus(matte, 0.085, 0.03, x, y + 0.22, z, PAL.tealDeep, { rx: Math.PI / 2, ts: 14 });
  const ly = y + 0.16 + h;
  cyl(brass, 0.06, 0.16, 0.07, 8, x, ly + 0.03, z, PAL.brass);
  cyl(glow, 0.105, 0.085, 0.22, 8, x, ly + 0.18, z, PAL.glowPale);
  cyl(brass, 0.045, 0.125, 0.09, 8, x, ly + 0.335, z, PAL.brassDark);
  ball(brass, 0.05, x, ly + 0.41, z, PAL.brassLight, { ws: 8, hs: 6 });
  for (const sx of [-1, 1]) {
    box(brass, 0.02, 0.24, 0.02, x + sx * 0.11, ly + 0.18, z, PAL.brassDark);
  }
}

function buildStairs(matte: Bucket, brass: Bucket, glow: Bucket): void {
  const N = STAIR.steps;
  const rise = HILL.top / N;
  const postSteps = [0, 3, 6, 9, 12, 15, 18, 21, N - 1];
  const railPts: Array<[number, number, number]> = [];
  const railLow: Array<[number, number, number]> = [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const p = stairPoint(t);
    const dl = Math.hypot(p.x, p.z - HILL.cz) || 1;
    const rx = p.x / dl;
    const rz = (p.z - HILL.cz) / dl;
    const cx = p.x - rx * 0.33;
    const cz = p.z - rz * 0.33;
    const top = rise * (i + 1);
    const base = M(cx, 0, cz, 0, p.yaw);
    const alt = i % 2 === 0;
    box(matte, 1.3, 0.36, 1.24, 0, top - 0.18, 0, alt ? PAL.terracotta : PAL.terracottaDeep, {
      base,
      topColor: alt ? PAL.terracottaWarm : PAL.terracotta,
    });
    box(matte, 1.32, 0.055, 0.13, 0, top + 0.008, 0.56, PAL.ivoryWarm, { base });
    if (i % 2 === 0) {
      box(matte, 0.11, 0.11, 0.035, 0, top - 0.085, 0.625, PAL.tealSoft, { base, rz: Math.PI / 4 });
    }
    if (postSteps.includes(i)) {
      const py = top;
      box(matte, 0.16, 0.12, 0.16, 0.57, py + 0.06, 0, PAL.terracottaDeep, { base });
      box(matte, 0.125, 0.92, 0.125, 0.57, py + 0.54, 0, PAL.ivory, { base, topColor: PAL.ivoryWarm });
      box(matte, 0.19, 0.075, 0.19, 0.57, py + 1.03, 0, PAL.terracotta, { base });
      ball(brass, 0.072, 0.57, py + 1.12, 0, PAL.brassLight, { base, ws: 10, hs: 7 });
      railPts.push(toWorld(base, 0.57, py + 0.93, 0));
      railLow.push(toWorld(base, 0.57, py + 0.5, 0));
    }
  }
  for (let i = 1; i < railPts.length; i++) {
    const a = railPts[i - 1]!;
    const c = railPts[i]!;
    rod(brass, a, c, 0.048, PAL.brass, 8);
    const la = railLow[i - 1]!;
    const lc = railLow[i]!;
    rod(brass, la, lc, 0.03, PAL.brassDark, 6);
  }
  // Lantern post welcoming walkers at the foot of the stairs
  addLampPost(matte, brass, glow, 5.55, 0, -3.28, 1.48);
}

function buildLanding(matte: Bucket, brass: Bucket): void {
  const y = HILL.top;
  // terrace slab projecting as a balcony over the hill brow
  box(matte, 3.72, 0.36, 1.62, -0.15, y - 0.18, 0.62, PAL.ivoryShade, { topColor: PAL.ivoryWarm });
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      const tx = -1.55 + i * 0.9;
      const tz = 0.2 + j * 0.78;
      const even = (i + j) % 2 === 0;
      box(matte, 0.82, 0.035, 0.7, tx, y + 0.012, tz, even ? PAL.terracotta : PAL.ivoryWarm, {
        topColor: even ? PAL.terracottaWarm : PAL.ivory,
      });
    }
  }
  // corbel brackets carrying the balcony
  for (const bx of [-1.5, 0, 1.4]) {
    box(matte, 0.18, 0.32, 0.34, bx, y - 0.46, 1.24, PAL.terracottaDeep);
    box(matte, 0.18, 0.3, 0.22, bx, y - 0.76, 1.1, PAL.terracottaDark);
    ball(brass, 0.06, bx, y - 0.44, 1.43, PAL.brass, { ws: 8, hs: 6 });
  }
  // balustrades: front with a stair opening on the left, plus a short right return
  addBalusterRun(matte, brass, -1.86, -1.6, 1.36, y, true);
  addBalusterRun(matte, brass, -0.76, 1.56, 1.36, y, true);
  addBalusterRun(matte, brass, 0.5, 1.36, 1.56, y, false);
  addBalusterRun(matte, brass, 0.5, 1.36, -1.86, y, false);
  // top step towards the door threshold
  box(matte, 1.62, 0.15, 0.36, 0, y + 0.085, 0.98, PAL.terracotta, { topColor: PAL.terracottaWarm });
  box(matte, 1.64, 0.045, 0.09, 0, y + 0.17, 1.1, PAL.ivoryWarm);
}

function buildHillDressing(matte: Bucket, brass: Bucket): void {
  // Retaining ledge blocks, rock outcrops and tufts tucked around the hill and landing
  const rand = rng(4117);
  const boulders: Array<[number, number, number, number]> = [
    [-3.5, 0.12, 2.1, 0.6], [3.7, 0.1, 2.7, 0.52], [-2.6, 0.1, 2.9, 0.4], [4.3, 0.12, 0.9, 0.46],
    [-4.4, 0.1, 0.3, 0.5], [2.4, 0.1, 3.1, 0.34], [-1.4, 0.08, 3.3, 0.3], [1.2, 2.62, 1.5, 0.34],
    [-1.9, 2.64, 1.25, 0.3], [2.55, 1.3, 2.05, 0.42], [-3.1, 1.28, 1.6, 0.46], [0.6, 1.1, 2.9, 0.36],
    [-4.6, 0.1, -1.2, 0.52], [4.7, 0.12, -0.9, 0.44], [-1.2, 0.1, 3.65, 0.34], [2.0, 0.1, 3.55, 0.3],
  ];
  for (const [bx, by, bz, r] of boulders) {
    const g = new THREE.DodecahedronGeometry(r, 0);
    const rot = [rand() * 1.2 - 0.6, rand() * 6.28, rand() * 1.2 - 0.6] as [number, number, number];
    matte.add(g, {
      x: bx, y: by + r * 0.35, z: bz,
      rx: rot[0], ry: rot[1], rz: rot[2],
      sx: 1.1 + rand() * 0.35, sy: 0.72 + rand() * 0.25, sz: 1.05 + rand() * 0.3,
      color: by > 1 ? PAL.rockHigh : PAL.rockMid,
      topColor: by > 1 ? PAL.rockTop : PAL.rockHigh,
    });
  }
  // Small moss / shrub cushions on hill ledges
  const tufts: Array<[number, number, number, number]> = [
    [-3.2, 1.2, 1.2, 0.28], [2.9, 1.72, 1.9, 0.26], [-2.3, 2.2, 1.5, 0.22], [1.9, 2.62, 1.7, 0.2],
    [-4.0, 0.6, 2.4, 0.26], [0.9, 0.55, 3.2, 0.24], [-1.0, 0.5, 3.4, 0.2],
  ];
  for (const [tx, ty, tz, r] of tufts) {
    const g = new THREE.IcosahedronGeometry(r, 0);
    matte.add(g, { x: tx, y: ty, z: tz, ry: rand() * 6, sx: 1.25, sy: 0.7, sz: 1.1, color: PAL.leafDeep, topColor: PAL.leafLight });
  }
  // Brass finial ball ornaments on the landing corner posts
  ball(brass, 0.09, -1.86, HILL.top + 0.96, 0.5, PAL.brassLight, { ws: 10, hs: 7 });
}

/* ------------------------------------------------------------------ */
/* Stargazing platform                                                 */
/* ------------------------------------------------------------------ */

function rodT(b: Bucket, a: [number, number, number], c: [number, number, number], rA: number, rC: number, color: number, topColor: number, segs = 10): void {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vc = new THREE.Vector3(c[0], c[1], c[2]);
  const dir = vc.clone().sub(va);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(va.add(vc).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  b.add(new THREE.CylinderGeometry(rC, rA, len, segs), { matrix: m, color, topColor });
}

function buildPlatform(matte: Bucket, brass: Bucket, glow: Bucket, glossy: Bucket): void {
  const { x, z, top } = PLATFORM;
  // two-step round plinth with a compass-rose mosaic
  cyl(matte, 2.24, 2.32, 0.14, 40, x, 0.07, z, PAL.terracottaDeep, { topColor: PAL.terracotta });
  cyl(matte, 1.95, 1.99, 0.15, 40, x, 0.205, z, PAL.ivoryShade, { topColor: PAL.ivoryWarm });
  const flat = (r0: number, r1: number, col: number, y = top + 0.008, segs = 40): void => {
    cyl(matte, r1, r1, 0.016, segs, x, y, z, col);
    if (r0 > 0) cyl(matte, r0, r0, 0.02, segs, x, y + 0.004, z, col);
  };
  void flat;
  cyl(matte, 1.8, 1.8, 0.018, 40, x, top + 0.008, z, PAL.tealDeep);
  cyl(matte, 1.62, 1.62, 0.022, 40, x, top + 0.011, z, PAL.ivoryWarm);
  cyl(matte, 1.56, 1.56, 0.024, 40, x, top + 0.012, z, PAL.terracottaDeep);
  cyl(matte, 1.2, 1.2, 0.026, 36, x, top + 0.014, z, PAL.ivoryShade);
  cyl(brass, 0.7, 0.7, 0.03, 32, x, top + 0.016, z, PAL.brass);
  cyl(matte, 0.64, 0.64, 0.034, 32, x, top + 0.019, z, PAL.tealDeep);
  cyl(matte, 0.3, 0.3, 0.038, 24, x, top + 0.021, z, PAL.ivoryWarm);
  cyl(brass, 0.12, 0.12, 0.042, 16, x, top + 0.023, z, PAL.brassLight);
  // radial brass/teal spokes and star points
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    box(matte, 0.05, 0.022, 0.86, x + sx * 1.06, top + 0.018, z + cz * 1.06, PAL.tealSoft, { ry: a });
    if (k % 2 === 0) {
      box(brass, 0.17, 0.026, 0.17, x + sx * 1.42, top + 0.02, z + cz * 1.42, PAL.brassLight, { ry: a, rz: Math.PI / 4 });
      box(brass, 0.11, 0.026, 0.11, x + sx * 0.88, top + 0.02, z + cz * 0.88, PAL.brass, { ry: a, rz: Math.PI / 4 });
    } else {
      ball(matte, 0.055, x + sx * 1.42, top + 0.022, z + cz * 1.42, PAL.terracotta, { sz: 0.4, ws: 10, hs: 6 });
    }
  }
  // rim balustrade with an entrance gap facing the island path (azimuth -59 deg)
  const ent = THREE.MathUtils.degToRad(-59);
  const N = 12;
  const ang = (k: number): number => (k / N) * Math.PI * 2 + THREE.MathUtils.degToRad(15);
  const rim = 1.82;
  for (let k = 0; k < N; k++) {
    const a = ang(k);
    const base = M(x, 0, z, 0, a);
    box(matte, 0.15, 0.74, 0.15, 0, top + 0.37, rim, PAL.ivory, { base, topColor: PAL.ivoryWarm });
    box(matte, 0.21, 0.09, 0.21, 0, top + 0.045, rim, PAL.terracottaDeep, { base });
    box(matte, 0.2, 0.07, 0.2, 0, top + 0.775, rim, PAL.terracotta, { base });
    ball(brass, 0.068, 0, top + 0.87, rim, PAL.brassLight, { base, ws: 10, hs: 7 });
    const a2 = ang(k + 1);
    const mid = (a + a2) / 2;
    const diff = Math.abs(Math.atan2(Math.sin(mid - ent), Math.cos(mid - ent)));
    if (diff > 0.28) {
      const baseP = M(x, 0, z, 0, mid);
      const seg = 2 * rim * Math.sin(Math.PI / N) - 0.14;
      box(matte, seg, 0.4, 0.095, 0, top + 0.3, rim, PAL.ivoryWarm, { base: baseP, topColor: PAL.ivory });
      box(matte, seg + 0.08, 0.065, 0.18, 0, top + 0.535, rim, PAL.terracotta, { base: baseP });
      box(matte, 0.12, 0.12, 0.03, 0, top + 0.3, rim + 0.06, PAL.tealSoft, { base: baseP, rz: Math.PI / 4 });
      box(brass, 0.05, 0.05, 0.03, 0.2, top + 0.3, rim + 0.06, PAL.brass, { base: baseP, rz: Math.PI / 4 });
      box(brass, 0.05, 0.05, 0.03, -0.2, top + 0.3, rim + 0.06, PAL.brass, { base: baseP, rz: Math.PI / 4 });
    }
  }
  // entrance steps in the gap
  const eb = M(x, 0, z, 0, ent);
  box(matte, 1.24, 0.15, 0.42, 0, 0.075, 2.36, PAL.terracottaDeep, { base: eb, topColor: PAL.terracotta });
  box(matte, 1.26, 0.045, 0.09, 0, 0.155, 2.54, PAL.ivoryWarm, { base: eb });
  box(matte, 1.26, 0.045, 0.09, 0, 0.155, 2.2, PAL.ivoryWarm, { base: eb });

  // ---- Armillary sphere on a carved pedestal ----
  const ax = x - 0.62;
  const az = z - 0.22;
  cyl(matte, 0.34, 0.4, 0.14, 16, ax, top + 0.07, az, PAL.terracottaDeep, { topColor: PAL.terracotta });
  cyl(matte, 0.3, 0.3, 0.06, 16, ax, top + 0.17, az, PAL.ivoryWarm);
  cyl(matte, 0.16, 0.23, 0.72, 14, ax, top + 0.56, az, PAL.ivoryWarm, { topColor: PAL.ivory });
  torus(matte, 0.205, 0.035, ax, top + 0.3, az, PAL.tealDeep, { rx: Math.PI / 2, ts: 18 });
  torus(matte, 0.185, 0.03, ax, top + 0.82, az, PAL.terracotta, { rx: Math.PI / 2, ts: 18 });
  cyl(matte, 0.27, 0.17, 0.13, 16, ax, top + 1.0, az, PAL.terracotta, { topColor: PAL.terracottaWarm });
  cyl(brass, 0.07, 0.11, 0.12, 10, ax, top + 1.12, az, PAL.brassDark);
  const cy = top + 1.66;
  glossy.add(new THREE.SphereGeometry(0.17, 16, 12), { x: ax, y: cy, z: az, color: 0xf2c768, topColor: 0xfff0c4 });
  torus(brass, 0.42, 0.034, ax, cy, az, PAL.brass, { rx: Math.PI / 2, ts: 32 });
  torus(brass, 0.44, 0.034, ax, cy, az, PAL.brassLight, { ts: 32 });
  torus(brass, 0.44, 0.034, ax, cy, az, PAL.brass, { ry: Math.PI / 2, ts: 32 });
  torus(brass, 0.36, 0.028, ax, cy, az, PAL.brassDark, { ry: Math.PI / 2, rz: 0.41, ts: 28 });
  torus(brass, 0.49, 0.03, ax, cy, az, PAL.brass, { rz: 0.41, ts: 32 });
  torus(brass, 0.27, 0.024, ax, cy, az, PAL.brassLight, { rx: Math.PI / 2, rz: 0.41, ts: 24 });
  const adx = Math.sin(0.41) * 0.55;
  const ady = Math.cos(0.41) * 0.55;
  rod(brass, [ax - adx, cy - ady, az], [ax + adx, cy + ady, az], 0.022, PAL.brassDark, 6);
  ball(brass, 0.05, ax + adx, cy + ady, az, PAL.brassLight, { ws: 8, hs: 6 });
  ball(brass, 0.045, ax - adx, cy - ady, az, PAL.brassLight, { ws: 8, hs: 6 });

  // ---- Brass refractor on a splayed tripod ----
  const tx = x + 1.05;
  const tz = z + 0.55;
  const hub: [number, number, number] = [tx, top + 1.16, tz];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    const fx = tx + Math.cos(a) * 0.5;
    const fz = tz + Math.sin(a) * 0.5;
    rod(matte, [fx, top + 0.02, fz], hub, 0.04, PAL.woodDark, 8, 0.03);
    ball(brass, 0.055, fx, top + 0.03, fz, PAL.brassDark, { ws: 8, hs: 6 });
    box(brass, 0.07, 0.03, 0.07, fx, top + 0.04, fz, PAL.brassDark);
  }
  const spreadA = 0.26;
  rod(matte, [tx + Math.cos(0.5) * 0.24, top + 0.42, tz + Math.sin(0.5) * 0.24], [tx + Math.cos(0.5 + 2.094) * 0.24, top + 0.42, tz + Math.sin(0.5 + 2.094) * 0.24], 0.018, PAL.brassDark, 6);
  void spreadA;
  ball(brass, 0.13, hub[0], hub[1], hub[2], PAL.brass, { ws: 12, hs: 8 });
  cyl(brass, 0.075, 0.115, 0.2, 10, tx, hub[1] + 0.14, tz, PAL.brassDark, { topColor: PAL.brass });
  const pv: [number, number, number] = [tx, hub[1] + 0.28, tz];
  const dl = Math.hypot(-0.24, 0.74, 0.5);
  const dir: [number, number, number] = [-0.24 / dl, 0.74 / dl, 0.5 / dl];
  const along = (t: number, up = 0, side = 0): [number, number, number] => [pv[0] + dir[0] * t + side, pv[1] + dir[1] * t + up, pv[2] + dir[2] * t];
  rodT(matte, along(-0.5), along(1.02), 0.088, 0.075, PAL.brass, PAL.brassLight, 12);
  rodT(matte, along(1.0), along(1.34), 0.1, 0.13, PAL.brassLight, PAL.brass, 12);
  rod(matte, along(1.14), along(1.2), 0.132, PAL.brassDark, 12);
  rod(matte, along(0.12), along(0.2), 0.095, PAL.brassDark, 12);
  rod(matte, along(0.72), along(0.8), 0.086, PAL.brassDark, 12);
  rod(matte, along(-0.5), along(-0.74), 0.05, PAL.brassDark, 8, 0.038);
  {
    const e = along(1.355);
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    glossy.add(new THREE.CylinderGeometry(0.106, 0.106, 0.03, 14), {
      matrix: new THREE.Matrix4().compose(new THREE.Vector3(e[0], e[1], e[2]), q, new THREE.Vector3(1, 1, 1)),
      color: PAL.lens,
    });
    const f0 = along(0.34, 0.135);
    const f1 = along(0.94, 0.135);
    rod(matte, f0, f1, 0.032, PAL.brassDark, 8);
    rod(matte, along(0.34, 0.135), along(0.34, 0.05), 0.02, PAL.brassDark, 6);
    rod(matte, along(0.86, 0.135), along(0.86, 0.055), 0.02, PAL.brassDark, 6);
  }
  rod(brass, [pv[0] - 0.16, pv[1] - 0.16, pv[2]], [pv[0] - 0.09, pv[1], pv[2]], 0.04, PAL.brass, 8);
  rod(brass, [pv[0] + 0.16, pv[1] - 0.16, pv[2]], [pv[0] + 0.09, pv[1], pv[2]], 0.04, PAL.brass, 8);
  rod(brass, [pv[0] - 0.17, pv[1] - 0.16, pv[2]], [pv[0] + 0.17, pv[1] - 0.16, pv[2]], 0.04, PAL.brassDark, 8);

  // ---- Floor lantern and two cushioned stools ----
  const lx = x + 0.82;
  const lz = z - 0.8;
  cyl(brass, 0.17, 0.21, 0.07, 12, lx, top + 0.035, lz, PAL.brass);
  cyl(glow, 0.115, 0.095, 0.3, 10, lx, top + 0.22, lz, PAL.glowPale);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    box(brass, 0.022, 0.32, 0.022, lx + Math.cos(a) * 0.115, top + 0.22, lz + Math.sin(a) * 0.115, PAL.brassDark);
  }
  cyl(brass, 0.045, 0.15, 0.1, 10, lx, top + 0.42, lz, PAL.brassDark);
  ball(brass, 0.05, lx, top + 0.5, lz, PAL.brassLight, { ws: 8, hs: 6 });
  for (const [sx, sz] of [[x - 0.85, z + 0.62], [x - 1.05, z - 0.2]] as Array<[number, number]>) {
    cyl(matte, 0.15, 0.2, 0.3, 12, sx, top + 0.15, sz, PAL.woodDark, { topColor: PAL.wood });
    ball(matte, 0.2, sx, top + 0.34, sz, PAL.teal, { topColor: PAL.tealSoft, sy: 0.42, ws: 14, hs: 8 });
    torus(matte, 0.185, 0.022, sx, top + 0.31, sz, PAL.ivoryWarm, { rx: Math.PI / 2, ts: 16 });
  }
}

/* ------------------------------------------------------------------ */
/* Island dressing: paths, lanterns, trees, shrubs, pots, shore rocks  */
/* ------------------------------------------------------------------ */

function addTree(matte: Bucket, x: number, z: number, h: number, seed: number, spread = 1): void {
  const rand = rng(seed);
  const lean = (rand() - 0.5) * 0.16;
  cyl(matte, 0.15 * spread, 0.28 * spread, h, 7, x, h / 2, z, PAL.woodDark, { rz: lean, topColor: PAL.wood });
  cyl(matte, 0.2 * spread, 0.3 * spread, 0.22, 7, x, 0.11, z, PAL.terracottaDark);
  const topX = x - Math.sin(lean) * h;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + seed * 0.7;
    const bl = (0.55 + rand() * 0.3) * spread;
    rod(matte, [topX, h * 0.78, z], [topX + Math.cos(a) * bl, h * 0.98 + rand() * 0.25, z + Math.sin(a) * bl], 0.08 * spread, PAL.wood, 6, 0.045 * spread);
  }
  const blobs = 6;
  for (let k = 0; k < blobs; k++) {
    const a = (k / blobs) * Math.PI * 2 + rand() * 0.8;
    const rr = k === 0 ? 0 : (0.5 + rand() * 0.35) * spread;
    const r = (0.62 + rand() * 0.28) * spread * (k === 0 ? 1.22 : 1);
    const col = k === 0 ? PAL.leaf : k % 2 === 0 ? PAL.leafDeep : PAL.leafOlive;
    matte.add(new THREE.IcosahedronGeometry(r, 0), {
      x: topX + Math.cos(a) * rr,
      y: h + 0.38 * spread + (k === 0 ? 0.42 * spread : rand() * 0.42 * spread),
      z: z + Math.sin(a) * rr,
      ry: rand() * 6.28,
      sy: 0.74,
      color: col,
      topColor: PAL.leafLight,
    });
  }
}

function addShrub(matte: Bucket, x: number, z: number, r: number, seed: number, flowers = 0): void {
  const rand = rng(seed);
  matte.add(new THREE.IcosahedronGeometry(r, 0), { x, y: r * 0.52, z, ry: rand() * 6, sx: 1.2, sy: 0.74, color: PAL.leafDeep, topColor: PAL.leafLight });
  matte.add(new THREE.IcosahedronGeometry(r * 0.72, 0), {
    x: x + r * 0.62, y: r * 0.42, z: z + r * 0.2, ry: rand() * 6, sy: 0.76, color: PAL.moss, topColor: PAL.leafOlive,
  });
  for (let k = 0; k < flowers; k++) {
    const a = rand() * 6.28;
    const rr = rand() * r * 0.95;
    const fy = r * (0.72 + rand() * 0.28) - (rr / r) * r * 0.22;
    ball(matte, 0.062 + rand() * 0.018, x + Math.cos(a) * rr, fy, z + Math.sin(a) * rr * 0.82, k % 3 === 0 ? PAL.glowAmber : PAL.marigold, { ws: 6, hs: 4 });
  }
}

function addPot(matte: Bucket, x: number, y: number, z: number, s: number, seed: number): void {
  const rand = rng(seed);
  cyl(matte, 0.2 * s, 0.13 * s, 0.3 * s, 12, x, y + 0.15 * s, z, PAL.terracottaDeep, { topColor: PAL.terracotta });
  torus(matte, 0.2 * s, 0.036 * s, x, y + 0.3 * s, z, PAL.terracottaWarm, { rx: Math.PI / 2, ts: 14 });
  cyl(matte, 0.17 * s, 0.17 * s, 0.03 * s, 12, x, y + 0.31 * s, z, PAL.woodDark);
  for (let k = 0; k < 3; k++) {
    const a = rand() * 6.28;
    matte.add(new THREE.IcosahedronGeometry((0.15 + rand() * 0.06) * s, 0), {
      x: x + Math.cos(a) * 0.1 * s, y: y + (0.45 + k * 0.1) * s, z: z + Math.sin(a) * 0.1 * s,
      ry: rand() * 6, color: PAL.leaf, topColor: PAL.leafLight,
    });
  }
  for (let k = 0; k < 4; k++) {
    const a = rand() * 6.28;
    ball(matte, 0.05 * s, x + Math.cos(a) * 0.17 * s, y + (0.42 + rand() * 0.2) * s, z + Math.sin(a) * 0.17 * s, PAL.marigold, { ws: 6, hs: 4 });
  }
}

function dressIsland(matte: Bucket, brass: Bucket, glow: Bucket): void {
  const rand = rng(90210);
  // Wet dark shore boulders ringing the waterline (kept inside the x=10 / z=8 footprint)
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.14 + (rand() - 0.5) * 0.16;
    const s = 0.86 + rand() * 0.065;
    const r = 0.42 + rand() * 0.5;
    const x = ISLAND.rx * s * Math.cos(a);
    const z = ISLAND.rz * s * Math.sin(a);
    matte.add(new THREE.DodecahedronGeometry(r, 0), {
      x, y: -0.42 + rand() * 0.42, z,
      rx: (rand() - 0.5) * 1.1, ry: rand() * 6.28, rz: (rand() - 0.5) * 1.1,
      sx: 1.05 + rand() * 0.3, sy: 0.68 + rand() * 0.3, sz: 1.0 + rand() * 0.3,
      color: PAL.rockMid, topColor: PAL.rockTop,
    });
  }
  // Stepping-stone path: shore -> platform entrance -> around the right flank -> stair foot
  const stones: Array<[number, number, number]> = [
    [0.2, 5.3, 0.4], [0.62, 4.82, 0.34], [1.1, 4.42, 0.36], [1.55, 4.16, 0.3],
    [5.62, 1.42, 0.36], [5.96, 0.68, 0.4], [6.06, -0.12, 0.35], [5.94, -0.9, 0.38], [5.58, -1.62, 0.34], [5.22, -2.24, 0.38],
  ];
  stones.forEach((st, i) => {
    const [sx, sz, r] = st;
    cyl(matte, r, r * 1.06, 0.085, 9, sx, 0.04, sz, i % 2 === 0 ? PAL.ivoryShade : PAL.terracottaDeep, {
      ry: rand() * 3, sx: 1.14, sz: 0.9, topColor: i % 2 === 0 ? PAL.ivoryWarm : PAL.terracotta,
    });
    if (i % 2 === 0) ball(matte, 0.09, sx + r * 0.72, 0.05, sz + 0.16, PAL.rockTop, { ws: 7, hs: 5, sy: 0.7 });
  });
  // Trees framing the left of the scene and a small one behind the platform
  addTree(matte, -4.95, 3.45, 2.25, 11, 1.0);
  addTree(matte, -6.25, 1.9, 2.65, 23, 1.08);
  addTree(matte, -3.55, 4.62, 1.6, 37, 0.82);
  addTree(matte, 6.45, -2.25, 1.55, 53, 0.78);
  // Flowering shrubs
  addShrub(matte, -2.1, 5.0, 0.42, 5, 7);
  addShrub(matte, -5.7, 0.15, 0.46, 6, 5);
  addShrub(matte, -2.95, 5.45, 0.3, 7, 4);
  addShrub(matte, 1.4, 2.45, 0.34, 8, 6);
  addShrub(matte, 5.95, 4.25, 0.4, 9, 6);
  addShrub(matte, 6.55, 2.15, 0.32, 10, 4);
  addShrub(matte, -0.75, 5.3, 0.3, 12, 3);
  addShrub(matte, -6.9, 3.1, 0.3, 13, 3);
  // Planters at the landing and at the platform entrance
  addPot(matte, 1.12, HILL.top, 1.06, 0.9, 31);
  addPot(matte, -1.66, HILL.top, 1.06, 0.86, 32);
  addPot(matte, 2.46, 0, 4.7, 1.05, 33);
  addPot(matte, 1.62, 0, 3.3, 1.0, 34);
  // Shore and path lantern posts
  addLampPost(matte, brass, glow, -0.32, 0, 5.02, 1.42);
  addLampPost(matte, brass, glow, 2.86, 0, 3.62, 1.3);
  addLampPost(matte, brass, glow, 5.5, 0, 1.9, 1.25);
}

/* ------------------------------------------------------------------ */
/* Public entry point                                                  */
/* ------------------------------------------------------------------ */

/**
 * Builds the hilltop astronomical observatory miniature landmark inside `parent`
 * and returns a time-based animation callback for the rotating dome sweep and
 * soft lantern warmth.
 */
export function buildObservatory(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'hilltop-observatory';
  parent.add(root);

  const matteMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.92,
  });
  const glossyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.18,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.08,
    metalness: 0.55,
    emissive: new THREE.Color(0x1b3450),
    emissiveIntensity: 0.28,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.0,
    emissive: new THREE.Color(PAL.glowAmber),
    emissiveIntensity: 1.02,
  });

  const matte = new Bucket();
  const brass = new Bucket();
  const glossy = new Bucket();
  const glow = new Bucket();

  buildIsland(matte);
  buildHill(matte);
  buildDrum(matte, brass, glow);
  buildStairs(matte, brass, glow);
  buildLanding(matte, brass);
  buildHillDressing(matte, brass);
  buildPlatform(matte, brass, glow, glossy);
  dressIsland(matte, brass, glow);

  const matteMesh = matte.build(matteMat, 'observatory-matte');
  if (matteMesh) root.add(matteMesh);
  const brassMesh = brass.build(brassMat, 'observatory-brass');
  if (brassMesh) root.add(brassMesh);
  const glossyMesh = glossy.build(glossyMat, 'observatory-glossy');
  if (glossyMesh) root.add(glossyMesh);
  const glowMesh = glow.build(glowMat, 'observatory-glow', false, false);
  if (glowMesh) root.add(glowMesh);

  const dome = buildDomeAssembly(matteMat, brassMat, glassMat);
  dome.userData['dynamic'] = true;
  root.add(dome);

  // Subtle base yaw facing slightly front-right (+X, +Z) toward the camera.
  const baseYaw = -0.35;
  const animate = (timeSeconds: number): void => {
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
    dome.rotation.y = baseYaw + Math.sin(t * 0.14) * 0.48;
    glowMat.emissiveIntensity = 1.01 + Math.sin(t * 2.1) * 0.025 + Math.sin(t * 5.3 + 0.8) * 0.01;
  };

  animate(0);
  return animate;
}
