import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Deterministic PRNG for varied miniature craftsmanship. */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _color = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

function flipTriangleWinding(g: THREE.BufferGeometry): void {
  for (const attr of Object.values(g.attributes)) {
    const itemSize = attr.itemSize;
    const arr = attr.array as Float32Array;
    const count = attr.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = (i + 1) * itemSize;
      const b = (i + 2) * itemSize;
      for (let k = 0; k < itemSize; k++) {
        const tmp = arr[a + k]!;
        arr[a + k] = arr[b + k]!;
        arr[b + k] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

function sanitizeAttributes(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute('position');
  let posDirty = false;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      pos.setXYZ(i, Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0, Number.isFinite(z) ? z : 0);
      posDirty = true;
    }
  }
  if (posDirty) pos.needsUpdate = true;

  const norm = g.getAttribute('normal');
  if (norm) {
    let normDirty = false;
    for (let i = 0; i < norm.count; i++) {
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) {
        norm.setXYZ(i, 0, 1, 0);
        normDirty = true;
        continue;
      }
      const lenSq = nx * nx + ny * ny + nz * nz;
      if (lenSq < 1e-12) {
        norm.setXYZ(i, 0, 1, 0);
        normDirty = true;
      } else if (Math.abs(lenSq - 1) > 1e-4) {
        const inv = 1 / Math.sqrt(lenSq);
        norm.setXYZ(i, nx * inv, ny * inv, nz * inv);
        normDirty = true;
      }
    }
    if (normDirty) norm.needsUpdate = true;
  }

  const uv = g.getAttribute('uv');
  if (uv) {
    let uvDirty = false;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (!Number.isFinite(u) || !Number.isFinite(v)) {
        uv.setXY(i, Number.isFinite(u) ? u : 0, Number.isFinite(v) ? v : 0);
        uvDirty = true;
      }
    }
    if (uvDirty) uv.needsUpdate = true;
  }
}

function prepareGeometry(
  raw: THREE.BufferGeometry,
  matrix?: THREE.Matrix4,
  hexColor?: number,
): THREE.BufferGeometry {
  let g: THREE.BufferGeometry | null = null;
  try {
    g = raw.index ? raw.toNonIndexed() : raw.clone();

    if (matrix) {
      g.applyMatrix4(matrix);
      if (matrix.determinant() < 0) {
        flipTriangleWinding(g);
      }
    }
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    sanitizeAttributes(g);

    const posAttr = g.getAttribute('position');
    const count = posAttr.count;

    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    // Keep only canonical attributes so mergeGeometries never fails
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') {
        g.deleteAttribute(name);
      }
    }

    if (hexColor !== undefined) {
      _color.setHex(hexColor);
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = _color.r;
        colors[i * 3 + 1] = _color.g;
        colors[i * 3 + 2] = _color.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }

    return g;
  } catch (err) {
    g?.dispose();
    throw err;
  } finally {
    // Always release the caller-supplied temporary source geometry, even if preparation fails.
    raw.dispose();
  }
}

/** Applies subtle world-scale box UVs so plaster/brick never stretches on different box sizes. */
export function applyBoxWorldUVs(g: THREE.BufferGeometry, scale = 0.25): void {
  const pos = g.getAttribute('position');
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  const norm = g.getAttribute('normal');
  const s = Number.isFinite(scale) ? scale : 0.25;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i)) || 0;
    const ny = Math.abs(norm.getY(i)) || 0;
    const nz = Math.abs(norm.getZ(i)) || 0;
    if (ny >= nx && ny >= nz) {
      uv[i * 2] = Number.isFinite(x) ? x * s : 0;
      uv[i * 2 + 1] = Number.isFinite(z) ? z * s : 0;
    } else if (nx >= nz) {
      uv[i * 2] = Number.isFinite(z) ? z * s : 0;
      uv[i * 2 + 1] = Number.isFinite(y) ? y * s : 0;
    } else {
      uv[i * 2] = Number.isFinite(x) ? x * s : 0;
      uv[i * 2 + 1] = Number.isFinite(y) ? y * s : 0;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export class GeometryBatcher {
  private readonly buckets = new Map<string, THREE.BufferGeometry[]>();

  add(
    bucket: string,
    geometry: THREE.BufferGeometry,
    opts: {
      pos?: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
      matrix?: THREE.Matrix4;
      color?: number;
      worldUvScale?: number;
    } = {},
  ): void {
    let mat: THREE.Matrix4 | undefined = opts.matrix;
    if (!mat && (opts.pos || opts.rot || opts.scale)) {
      const p = opts.pos ?? [0, 0, 0];
      const r = opts.rot ?? [0, 0, 0];
      const s = opts.scale ?? [1, 1, 1];
      _pos.set(p[0], p[1], p[2]);
      _euler.set(r[0], r[1], r[2], 'XYZ');
      _quat.setFromEuler(_euler);
      _scale.set(s[0], s[1], s[2]);
      _mat4.compose(_pos, _quat, _scale);
      mat = _mat4;
    }

    const prepared = prepareGeometry(geometry, mat, opts.color);
    if (opts.worldUvScale !== undefined) {
      try {
        applyBoxWorldUVs(prepared, opts.worldUvScale);
      } catch (err) {
        prepared.dispose();
        throw err;
      }
    }

    let list = this.buckets.get(bucket);
    if (!list) {
      list = [];
      this.buckets.set(bucket, list);
    }
    list.push(prepared);
  }

  addBox(
    bucket: string,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    opts: {
      rot?: [number, number, number];
      color?: number;
      worldUvScale?: number;
    } = {},
  ): void {
    if (!(sx > 0 && sy > 0 && sz > 0)) return;
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const addOpts: Parameters<GeometryBatcher['add']>[2] = {
      pos: [x, y, z],
      ...(opts.rot ? { rot: opts.rot } : {}),
      ...(opts.color !== undefined ? { color: opts.color } : {}),
      ...(opts.worldUvScale !== undefined ? { worldUvScale: opts.worldUvScale } : {}),
    };
    this.add(bucket, g, addOpts);
  }

  addCylinder(
    bucket: string,
    rTop: number,
    rBot: number,
    h: number,
    radialSegments: number,
    x: number,
    y: number,
    z: number,
    opts: {
      rot?: [number, number, number];
      color?: number;
      openEnded?: boolean;
    } = {},
  ): void {
    if (!(h > 0 && radialSegments >= 3 && rTop >= 0 && rBot >= 0 && (rTop > 0 || rBot > 0))) return;
    const g = new THREE.CylinderGeometry(rTop, rBot, h, radialSegments, 1, opts.openEnded ?? false);
    const addOpts: Parameters<GeometryBatcher['add']>[2] = {
      pos: [x, y, z],
      ...(opts.rot ? { rot: opts.rot } : {}),
      ...(opts.color !== undefined ? { color: opts.color } : {}),
    };
    this.add(bucket, g, addOpts);
  }

  addSphere(
    bucket: string,
    radius: number,
    wSeg: number,
    hSeg: number,
    x: number,
    y: number,
    z: number,
    opts: {
      scale?: [number, number, number];
      rot?: [number, number, number];
      color?: number;
    } = {},
  ): void {
    if (!(radius > 0)) return;
    const g = new THREE.SphereGeometry(radius, wSeg, hSeg);
    const addOpts: Parameters<GeometryBatcher['add']>[2] = {
      pos: [x, y, z],
      ...(opts.scale ? { scale: opts.scale } : {}),
      ...(opts.rot ? { rot: opts.rot } : {}),
      ...(opts.color !== undefined ? { color: opts.color } : {}),
    };
    this.add(bucket, g, addOpts);
  }

  buildMesh(
    bucket: string,
    material: THREE.Material,
    opts: { castShadow?: boolean; receiveShadow?: boolean; name?: string } = {},
  ): THREE.Mesh | null {
    const list = this.buckets.get(bucket);
    if (!list) return null;
    // Drop the bucket reference up front so staged geometries can never be orphaned in the map.
    this.buckets.delete(bucket);
    if (list.length === 0) return null;

    let merged: THREE.BufferGeometry | null = null;
    try {
      // Ensure consistent presence of vertex color attribute across all items in the bucket
      const anyColor = list.some((g) => Boolean(g.getAttribute('color')));
      if (anyColor) {
        for (const g of list) {
          if (!g.getAttribute('color')) {
            const count = g.getAttribute('position').count;
            const white = new Float32Array(count * 3);
            white.fill(1);
            g.setAttribute('color', new THREE.BufferAttribute(white, 3));
          }
        }
      }

      merged = mergeGeometries(list, false);
    } finally {
      // Release every temporary source geometry after merging, even if merging throws.
      for (const g of list) g.dispose();
      list.length = 0;
    }
    if (!merged) return null;

    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    if (opts.name) mesh.name = opts.name;
    return mesh;
  }

  /** Disposes every staged source geometry that has not been consumed by buildMesh(). */
  dispose(): void {
    for (const list of this.buckets.values()) {
      for (const g of list) g.dispose();
      list.length = 0;
    }
    this.buckets.clear();
  }
}

/**
 * Builds an extruded multi-bay arcade facade slab centered at local (0, 0, 0) in X,
 * bottom at y=0, front face at z=+depth/2, back face at z=-depth/2.
 */
export function createArcadeWallGeometry(opts: {
  totalWidth: number;
  height: number;
  depth: number;
  bayCount: number;
  bayWidth: number;
  archWidth: number;
  springHeight: number;
  archRise: number;
  bayCentersX?: number[];
}): THREE.BufferGeometry {
  const { totalWidth, height, depth, bayCount, bayWidth, archWidth, springHeight, archRise } = opts;
  const hw = totalWidth * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const centers: number[] = [];
  if (opts.bayCentersX && opts.bayCentersX.length > 0) {
    centers.push(...opts.bayCentersX);
  } else {
    const startX = -((bayCount - 1) * bayWidth) * 0.5;
    for (let i = 0; i < bayCount; i++) {
      centers.push(startX + i * bayWidth);
    }
  }

  for (const cx of centers) {
    const aw = archWidth * 0.5;
    if (!(aw > 0.005)) continue;
    const clampedSpring = Math.min(Math.max(springHeight, 0.01), Math.max(0.01, height - 0.02));
    const clampedRise = Math.max(0, Math.min(archRise, height - clampedSpring - 0.01));
    const hole = new THREE.Path();
    hole.moveTo(cx - aw, 0.001);
    hole.lineTo(cx - aw, clampedSpring);
    // Subtle Indo-Saracenic gently pointed / rounded arch curve
    hole.quadraticCurveTo(cx - aw * 0.92, clampedSpring + clampedRise * 0.84, cx, clampedSpring + clampedRise);
    hole.quadraticCurveTo(cx + aw * 0.92, clampedSpring + clampedRise * 0.84, cx + aw, clampedSpring);
    hole.lineTo(cx + aw, 0.001);
    hole.closePath();
    shape.holes.push(hole);
  }

  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  // Center depth around z=0 and normalize world-space UVs to match box helpers
  g.translate(0, 0, -depth * 0.5);
  applyBoxWorldUVs(g, 0.25);
  return g;
}

/**
 * Adds a recessed dark-teal window with ivory casing, sill, and terracotta chhajja drip ledge.
 * Local frame: centered horizontally at (x, yCenter, z), facing normalRotY (0 = +Z).
 */
export function addTrimmedWindow(
  batch: GeometryBatcher,
  opts: {
    x: number;
    y: number;
    z: number;
    rotY: number;
    width?: number;
    height?: number;
    hasChhajja?: boolean;
    warmColor?: number;
    frameColor?: number;
    trimColor?: number;
  },
): void {
  const w = opts.width ?? 0.92;
  const h = opts.height ?? 1.24;
  const rotY = opts.rotY;
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);

  const place = (lx: number, ly: number, lz: number): [number, number, number] => [
    opts.x + lx * cos + lz * sin,
    opts.y + ly,
    opts.z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Glass pane slightly recessed from wall plane
  const gp = place(0, 0, 0.025);
  const paneGeo = new THREE.PlaneGeometry(Math.max(0.05, w - 0.12), Math.max(0.05, h - 0.12));
  batch.add('windowGlass', paneGeo, { pos: gp, rot });

  // Ivory surrounding frame (top lintel proud slightly to avoid coplanar z-fighting with jambs)
  const ft = 0.09;
  const fd = 0.10;
  const fc = opts.frameColor ?? 0xf3e8d2;
  batch.addBox('ivoryTrim', w + 0.08, ft, fd + 0.02, ...place(0, h * 0.5 - ft * 0.2, 0.055), {
    rot,
    color: fc,
    worldUvScale: 0.4,
  });
  batch.addBox('ivoryTrim', w + 0.14, 0.08, fd + 0.08, ...place(0, -h * 0.5, 0.07), {
    rot,
    color: fc,
    worldUvScale: 0.4,
  });
  batch.addBox('ivoryTrim', ft, h, fd, ...place(-w * 0.5 + ft * 0.25, 0, 0.045), {
    rot,
    color: fc,
    worldUvScale: 0.4,
  });
  batch.addBox('ivoryTrim', ft, h, fd, ...place(w * 0.5 - ft * 0.25, 0, 0.045), {
    rot,
    color: fc,
    worldUvScale: 0.4,
  });

  // Dark teal inner surround/mullion hint
  batch.addBox('tealTrim', 0.045, Math.max(0.05, h - 0.12), 0.06, ...place(0, 0, 0.04), {
    rot,
    color: 0x1e4d52,
  });

  // Terracotta chhajja sunshade overhang above window
  if (opts.hasChhajja !== false) {
    const tc = opts.trimColor ?? 0xb8563a;
    batch.addBox('terracotta', w + 0.34, 0.075, 0.34, ...place(0, h * 0.5 + 0.10, 0.15), {
      rot: [0.16, rotY, 0],
      color: tc,
      worldUvScale: 0.45,
    });
    // Tiny brackets underneath chhajja
    for (const bx of [-w * 0.36, w * 0.36]) {
      batch.addBox('terracotta', 0.065, 0.16, 0.20, ...place(bx, h * 0.5 + 0.02, 0.10), {
        rot,
        color: 0x9c452d,
        worldUvScale: 0.5,
      });
    }
  }
}

/** Adds a horizontal slab plaque or UV-mapped sub-rectangle quad from an atlas. */
export function createAtlasQuad(
  w: number,
  h: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv');
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;
  return g;
}

/** Stepped pyramid / pediment prism along Z axis. */
export function createPedimentGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  const hw = Math.max(0.01, width * 0.5);
  const h = Math.max(0.01, height);
  const d = Math.max(0.01, depth);
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d * 0.5);
  applyBoxWorldUVs(g, 0.25);
  return g;
}

/** Low-poly organic faceted puff with subtle vertex-scale asymmetry for stylized miniature canopies. */
export function addCanopyCluster(
  batch: GeometryBatcher,
  bucket: string,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  color: number,
  rng: () => number,
  squashY = 0.78,
): void {
  const g = new THREE.IcosahedronGeometry(radius, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Gentle organic dimple using deterministic trig hash of vertex position
    const bump = 0.90 + 0.16 * Math.sin(vx * 3.1 + vz * 2.7 + vy * 1.9);
    pos.setXYZ(i, vx * bump, vy * bump * squashY, vz * bump);
  }
  g.computeVertexNormals();
  batch.add(bucket, g, {
    pos: [cx, cy, cz],
    rot: [rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5],
    color,
  });
}
