import * as THREE from 'three';

/**
 * Three handcrafted paper patang kites for the golden-hour Bihar miniature.
 *
 * Local frame: the flyer stands at the origin, so all three cotton strings
 * converge exactly at (0, 0, 0). Kite bodies fly in the y = 14..19 band,
 * spread across x and z so the camera (above +Z, slightly +X) reads a loose,
 * natural cluster rather than a parade row.
 *
 * Draw calls: 3 - instanced vertex-coloured kite bodies, one merged dynamic
 * tail ribbon, and one LineSegments string bundle. No lights, no textures,
 * no per-frame allocations.
 */

const KITE_COUNT = 3;
const KITE_HALF_WIDTH = 0.84;
const KITE_HALF_HEIGHT = 1.06;
const KITE_BULGE = 0.105;
const TAIL_SEGMENTS = 30;
const STRING_SEGMENTS = 18;
const TAIL_BOWS = [0.28, 0.53, 0.78] as const;

/** Muted, sun-faded paper and bamboo tones that sit inside the ghat palette. */
const PAPER = {
  ivory: 0xf1e0c0,
  ivoryLight: 0xfff0d6,
  ivoryShade: 0xd9c3a0,
  terracotta: 0xb4542f,
  terracottaDeep: 0x93402a,
  teal: 0x2f6f6c,
  mustard: 0xcf9a3e,
  bamboo: 0xb08a52,
  bambooDark: 0x87663a,
  thread: 0xd9c6a0,
} as const;

type P3 = readonly [number, number, number];

interface KiteSpec {
  readonly base: P3;
  readonly scale: number;
  readonly phase: number;
  readonly sway: P3;
  readonly speed: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly tailLength: number;
  readonly tailCurl: number;
  readonly tint: number;
  readonly tailColor: number;
  readonly tailAccent: number;
}

/**
 * Kite A hangs low-left, B rides high and far, C sits closer and larger.
 * The z spread keeps the three paper diamonds from stacking in screen space.
 */
const KITES: readonly KiteSpec[] = [
  {
    base: [-4.8, 15.3, -1.2],
    scale: 0.98,
    phase: 0.35,
    sway: [0.4, 0.28, 0.24],
    speed: 0.92,
    yaw: 0.1,
    pitch: -0.16,
    roll: -0.08,
    tailLength: 2.5,
    tailCurl: 1,
    tint: 0xfff3e2,
    tailColor: 0xe8d5b4,
    tailAccent: 0xbf5f36,
  },
  {
    base: [0.7, 17.8, -3.0],
    scale: 0.84,
    phase: 2.15,
    sway: [0.32, 0.3, 0.2],
    speed: 0.78,
    yaw: -0.09,
    pitch: -0.12,
    roll: 0.1,
    tailLength: 2.2,
    tailCurl: -1,
    tint: 0xe9f4ef,
    tailColor: 0xd8e2d3,
    tailAccent: 0x2f6f6c,
  },
  {
    base: [5.0, 16.2, 0.8],
    scale: 1.08,
    phase: 4.25,
    sway: [0.46, 0.24, 0.26],
    speed: 1.05,
    yaw: 0.14,
    pitch: -0.18,
    roll: 0.06,
    tailLength: 2.7,
    tailCurl: 1,
    tint: 0xffe9c8,
    tailColor: 0xead8b2,
    tailAccent: 0xc7963c,
  },
];

/* ------------------------------ geometry ---------------------------- */

interface MeshArrays {
  positions: number[];
  colors: number[];
}

const _light = new THREE.Vector3(-0.42, 0.74, 0.52).normalize();
const _edgeA = new THREE.Vector3();
const _edgeB = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _bake = new THREE.Color();

function lerp3(a: P3, b: P3, t: number): P3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Adds a front-facing triangle, baking a soft upper-left golden-hour gradient
 * into the vertex colour so the unlit paper still reads as folded facets.
 */
function pushFrontTriangle(
  out: MeshArrays,
  a: P3,
  b: P3,
  c: P3,
  hex: number,
  shade = 1,
): void {
  _edgeA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  _edgeB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  _normal.crossVectors(_edgeA, _edgeB);
  if (_normal.z < 0) {
    const swap = b;
    b = c;
    c = swap;
    _normal.negate();
  }
  _normal.normalize();

  const lambert = Math.max(0, _normal.dot(_light));
  const vertical = (a[1] + b[1] + c[1]) / 3 / KITE_HALF_HEIGHT;
  const baked = shade * (0.8 + 0.2 * lambert + 0.03 * vertical);
  _bake.setHex(hex).multiplyScalar(THREE.MathUtils.clamp(baked, 0.55, 1.12));

  out.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  const r = _bake.r;
  const g = _bake.g;
  const bl = _bake.b;
  out.colors.push(r, g, bl, r, g, bl, r, g, bl);
}

function pushQuad(out: MeshArrays, a: P3, b: P3, c: P3, d: P3, hex: number, shade = 1): void {
  pushFrontTriangle(out, a, b, c, hex, shade);
  pushFrontTriangle(out, a, c, d, hex, shade);
}

/** Thin flat strip following a polyline, offset on the chosen local axis. */
function pushRibbon(
  out: MeshArrays,
  points: readonly P3[],
  halfWidth: number,
  hex: number,
  shade: number,
  offsetAxis: 0 | 1,
): void {
  for (let i = 0; i < points.length - 1; i += 1) {
    const p = points[i]!;
    const q = points[i + 1]!;
    const a0: P3 = [p[0] + (offsetAxis === 0 ? halfWidth : 0), p[1] + (offsetAxis === 1 ? halfWidth : 0), p[2]];
    const a1: P3 = [p[0] - (offsetAxis === 0 ? halfWidth : 0), p[1] - (offsetAxis === 1 ? halfWidth : 0), p[2]];
    const b0: P3 = [q[0] + (offsetAxis === 0 ? halfWidth : 0), q[1] + (offsetAxis === 1 ? halfWidth : 0), q[2]];
    const b1: P3 = [q[0] - (offsetAxis === 0 ? halfWidth : 0), q[1] - (offsetAxis === 1 ? halfWidth : 0), q[2]];
    pushQuad(out, a0, b0, b1, a1, hex, shade);
  }
}

/** Small flat paper disc / applique facing the viewer. */
function pushDisc(
  out: MeshArrays,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  segments: number,
  hex: number,
  shade: number,
): void {
  const center: P3 = [cx, cy, cz];
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0: P3 = [cx + Math.cos(a0) * radius, cy + Math.sin(a0) * radius, cz];
    const p1: P3 = [cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius, cz];
    pushFrontTriangle(out, center, p0, p1, hex, shade);
  }
}

/**
 * One diamond patang: four paper panels around a shallow billow, an ivory
 * folded rim, bamboo spine + crossbar, a bowed kamai, and two tiny appliques.
 */
function createKiteBodyGeometry(): THREE.BufferGeometry {
  const out: MeshArrays = { positions: [], colors: [] };
  const hw = KITE_HALF_WIDTH;
  const hh = KITE_HALF_HEIGHT;

  const top: P3 = [0, hh, 0];
  const right: P3 = [hw, 0, 0];
  const bottom: P3 = [0, -hh, 0];
  const left: P3 = [-hw, 0, 0];

  const inset = 0.86;
  const topIn: P3 = [0, hh * inset, 0.018];
  const rightIn: P3 = [hw * inset, 0, 0.018];
  const bottomIn: P3 = [0, -hh * inset, 0.018];
  const leftIn: P3 = [-hw * inset, 0, 0.018];
  const center: P3 = [0, 0, KITE_BULGE];

  const rimEdge = (
    pOuter: P3,
    qOuter: P3,
    pInner: P3,
    qInner: P3,
    restShade: number,
  ): void => {
    const pMid = lerp3(pOuter, qOuter, 0.16);
    const pMidIn = lerp3(pInner, qInner, 0.16);
    pushQuad(out, pOuter, pMid, pMidIn, pInner, PAPER.ivoryLight, 1.02);
    pushQuad(out, pMid, qOuter, qInner, pMidIn, PAPER.ivoryShade, restShade);
  };

  rimEdge(top, right, topIn, rightIn, 0.98);
  rimEdge(right, bottom, rightIn, bottomIn, 0.93);
  rimEdge(bottom, left, bottomIn, leftIn, 0.96);
  rimEdge(left, top, leftIn, topIn, 1.0);

  // Four unequal paper panels: ivory, terracotta, teal, mustard.
  pushFrontTriangle(out, topIn, center, rightIn, PAPER.ivory, 1.04);
  pushFrontTriangle(out, rightIn, center, bottomIn, PAPER.terracotta, 1.0);
  pushFrontTriangle(out, bottomIn, center, leftIn, PAPER.teal, 0.97);
  pushFrontTriangle(out, leftIn, center, topIn, PAPER.mustard, 1.01);

  // Surface height of the billowed diamond at any local (x, y).
  const zSurface = (x: number, y: number): number => {
    const reach = Math.max(
      Math.abs(x) / (hw * inset),
      Math.abs(y) / (hh * inset),
    );
    return 0.018 + (1 - Math.min(1, reach)) * (KITE_BULGE - 0.018);
  };

  // Bamboo spine running tip to tip, following the paper billow.
  const spine: P3[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const y = -hh * 0.9 + hh * 1.8 * (i / 8);
    spine.push([0, y, zSurface(0, y) + 0.004]);
  }
  pushRibbon(out, spine, 0.017, PAPER.bamboo, 1.0, 0);

  // Crossbar at the widest point, just above the spine.
  const crossbar: P3[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const x = -hw * 0.9 + hw * 1.8 * (i / 8);
    crossbar.push([x, 0, zSurface(x, 0) + 0.007]);
  }
  pushRibbon(out, crossbar, 0.015, PAPER.bambooDark, 0.94, 1);

  // Kamai: the tensioned bamboo bow across the upper third.
  const kamai: P3[] = [];
  for (let i = 0; i <= 10; i += 1) {
    const u = i / 10;
    const x = (-0.55 + 1.1 * u) * hw;
    const bow = 0.09 * hh * (1 - Math.pow(x / (0.55 * hw), 2));
    const y = hh * 0.34 + bow;
    kamai.push([x, y, zSurface(x, y) + 0.012]);
  }
  pushRibbon(out, kamai, 0.013, PAPER.bambooDark, 0.9, 1);

  // Small printed sun on the ivory panel and a dot on the teal panel.
  const sunY = hh * 0.22;
  pushDisc(out, hw * 0.18, sunY, zSurface(hw * 0.18, sunY) + 0.014, 0.1, 12, PAPER.terracottaDeep, 1.02);
  pushDisc(out, hw * 0.18, sunY, zSurface(hw * 0.18, sunY) + 0.018, 0.038, 10, PAPER.ivoryLight, 1.08);

  const dotY = -hh * 0.28;
  pushDisc(out, -hw * 0.16, dotY, zSurface(-hw * 0.16, dotY) + 0.012, 0.052, 10, PAPER.ivoryLight, 1.0);

  // Little paper knot where the tail is tied to the bottom tip.
  pushDisc(out, 0, -hh * 0.97, 0.032, 0.045, 8, PAPER.ivoryLight, 1.0);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(out.colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

/* -------------------------------- tail ------------------------------ */

function bowStrength(u: number): number {
  let strength = 0;
  for (const center of TAIL_BOWS) {
    const d = (u - center) / 0.05;
    strength += Math.exp(-d * d);
  }
  return strength;
}

function tailHalfWidth(u: number): number {
  const taper = 0.088 * (1 - u * 0.7);
  return taper * (1 + 1.45 * Math.min(1.18, bowStrength(u)));
}

interface TailBundle {
  mesh: THREE.Mesh;
  attribute: THREE.BufferAttribute;
  data: Float32Array;
  widths: Float32Array;
}

function createTailBundle(): TailBundle {
  const vertsPerKite = TAIL_SEGMENTS * 6;
  const total = KITE_COUNT * vertsPerKite;
  const data = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);

  const widths = new Float32Array(TAIL_SEGMENTS + 1);
  for (let s = 0; s <= TAIL_SEGMENTS; s += 1) {
    widths[s] = tailHalfWidth(s / TAIL_SEGMENTS);
  }

  // Colour the static ribbon once: ivory paper with three little accent bows.
  let v = 0;
  for (let k = 0; k < KITE_COUNT; k += 1) {
    const spec = KITES[k]!;
    for (let s = 0; s < TAIL_SEGMENTS; s += 1) {
      const u0 = s / TAIL_SEGMENTS;
      const u1 = (s + 1) / TAIL_SEGMENTS;
      const us = [u0, u0, u1, u0, u1, u1] as const;
      const sides = [1, -1, -1, 1, -1, 1] as const;
      for (let j = 0; j < 6; j += 1) {
        const u = us[j]!;
        const accent = bowStrength(u) > 0.5;
        const shade = (0.88 + 0.12 * (1 - u)) * (sides[j]! > 0 ? 1.02 : 0.97);
        _bake.setHex(accent ? spec.tailAccent : spec.tailColor).multiplyScalar(shade);
        colors[v * 3] = _bake.r;
        colors[v * 3 + 1] = _bake.g;
        colors[v * 3 + 2] = _bake.b;
        v += 1;
      }
    }
  }

  const attribute = new THREE.BufferAttribute(data, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  material.name = 'patang-tail-paper';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'patang-kite-tails';
  mesh.frustumCulled = false;
  mesh.userData['dynamic'] = true;

  return { mesh, attribute, data, widths };
}

/* ------------------------------- strings ---------------------------- */

interface StringBundle {
  mesh: THREE.LineSegments;
  attribute: THREE.BufferAttribute;
  data: Float32Array;
}

function createStringBundle(): StringBundle {
  const segmentCount = KITE_COUNT * STRING_SEGMENTS;
  const data = new Float32Array(segmentCount * 2 * 3);
  const colors = new Float32Array(segmentCount * 2 * 3);

  let v = 0;
  for (let k = 0; k < KITE_COUNT; k += 1) {
    for (let s = 0; s < STRING_SEGMENTS; s += 1) {
      for (let end = 0; end < 2; end += 1) {
        const u = (s + end) / STRING_SEGMENTS;
        _bake.setHex(PAPER.thread).multiplyScalar(0.55 + 0.45 * u);
        colors[v * 3] = _bake.r;
        colors[v * 3 + 1] = _bake.g;
        colors[v * 3 + 2] = _bake.b;
        v += 1;
      }
    }
  }

  const attribute = new THREE.BufferAttribute(data, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  });
  material.name = 'patang-cotton-manja';

  const mesh = new THREE.LineSegments(geometry, material);
  mesh.name = 'patang-kite-strings';
  mesh.frustumCulled = false;
  mesh.userData['dynamic'] = true;

  return { mesh, attribute, data };
}

/* -------------------------------- build ----------------------------- */

/**
 * Adds the three patang kites to `parent` and returns a time-based animator.
 * The returned function expects seconds and is safe to call every frame.
 */
export function buildKites(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'patang-kites';
  root.userData['dynamic'] = true;
  parent.add(root);

  const bodyGeometry = createKiteBodyGeometry();
  const bodyMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  bodyMaterial.name = 'patang-paper';

  const bodies = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, KITE_COUNT);
  bodies.name = 'patang-kite-bodies';
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bodies.frustumCulled = false;
  bodies.userData['dynamic'] = true;

  for (let k = 0; k < KITE_COUNT; k += 1) {
    bodies.setColorAt(k, new THREE.Color(KITES[k]!.tint));
  }
  if (bodies.instanceColor) {
    bodies.instanceColor.needsUpdate = true;
  }
  root.add(bodies);

  const tails = createTailBundle();
  root.add(tails.mesh);

  const strings = createStringBundle();
  root.add(strings.mesh);

  const kiteMatrices = KITES.map(() => new THREE.Matrix4());
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();
  const tmpAnchor = new THREE.Vector3();

  const tailSamples = new Float32Array((TAIL_SEGMENTS + 1) * 3);
  const tailSides = new Float32Array((TAIL_SEGMENTS + 1) * 3);

  const animate = (timeSeconds: number): void => {
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;

    // 1. Rigid kite bodies: lazy figure-eight drift with a breathing tilt.
    for (let k = 0; k < KITE_COUNT; k += 1) {
      const spec = KITES[k]!;
      const phase = spec.phase;
      const speed = spec.speed;
      const sway = spec.sway;

      tmpPos.set(
        spec.base[0] +
          Math.sin(t * 0.63 * speed + phase) * sway[0] +
          Math.sin(t * 1.73 * speed + phase * 1.7) * sway[0] * 0.22,
        spec.base[1] +
          Math.sin(t * 0.81 * speed + phase * 1.3) * sway[1] +
          Math.sin(t * 1.29 * speed + phase * 0.6) * sway[1] * 0.18,
        spec.base[2] + Math.cos(t * 0.47 * speed + phase * 0.8) * sway[2],
      );
      tmpEuler.set(
        spec.pitch + Math.sin(t * 0.93 * speed + phase) * 0.055,
        spec.yaw + Math.sin(t * 0.57 * speed + phase * 1.4) * 0.085,
        spec.roll + Math.sin(t * 0.71 * speed + phase * 2.1) * 0.1,
      );
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.setScalar(spec.scale);
      const matrix = kiteMatrices[k]!;
      matrix.compose(tmpPos, tmpQuat, tmpScale);
      bodies.setMatrixAt(k, matrix);
    }
    bodies.instanceMatrix.needsUpdate = true;

    // 2. Curved paper tails: rebuilt in parent space so they always face camera.
    for (let k = 0; k < KITE_COUNT; k += 1) {
      const spec = KITES[k]!;
      const matrix = kiteMatrices[k]!;
      const startY = -KITE_HALF_HEIGHT * 0.97;

      for (let s = 0; s <= TAIL_SEGMENTS; s += 1) {
        const u = s / TAIL_SEGMENTS;
        const curl = spec.tailCurl * (u * 0.42 + u * u * 0.72) * spec.tailLength * 0.55;
        const wave =
          Math.sin(u * 4.6 + t * 1.35 * spec.speed + spec.phase * 1.7) *
          0.3 *
          Math.pow(u, 1.15);
        const flutter = Math.sin(u * 9.2 - t * 2.4 + spec.phase) * 0.045 * u;
        const localX = curl + wave + flutter;
        const localY = startY - u * spec.tailLength * 0.7;
        const localZ =
          0.02 + u * 0.32 + Math.sin(u * 3.4 - t * 1.15 + spec.phase * 0.9) * 0.13 * u;

        tmpLocal.set(localX, localY, localZ).applyMatrix4(matrix);
        tailSamples[s * 3] = tmpLocal.x;
        tailSamples[s * 3 + 1] = tmpLocal.y;
        tailSamples[s * 3 + 2] = tmpLocal.z;
      }

      // Ribbon width direction: perpendicular to the tail and to the camera.
      for (let s = 0; s <= TAIL_SEGMENTS; s += 1) {
        const prev = Math.max(0, s - 1);
        const next = Math.min(TAIL_SEGMENTS, s + 1);
        const tx = tailSamples[next * 3]! - tailSamples[prev * 3]!;
        const ty = tailSamples[next * 3 + 1]! - tailSamples[prev * 3 + 1]!;
        const len = Math.hypot(tx, ty);
        const inv = len > 1e-5 ? 1 / len : 0;
        tailSides[s * 3] = ty * inv;
        tailSides[s * 3 + 1] = -tx * inv;
        tailSides[s * 3 + 2] = 0;
      }

      for (let s = 0; s < TAIL_SEGMENTS; s += 1) {
        const w0 = tails.widths[s]! * spec.scale;
        const w1 = tails.widths[s + 1]! * spec.scale;

        const p0x = tailSamples[s * 3]!;
        const p0y = tailSamples[s * 3 + 1]!;
        const p0z = tailSamples[s * 3 + 2]!;
        const p1x = tailSamples[(s + 1) * 3]!;
        const p1y = tailSamples[(s + 1) * 3 + 1]!;
        const p1z = tailSamples[(s + 1) * 3 + 2]!;

        const s0x = tailSides[s * 3]!;
        const s0y = tailSides[s * 3 + 1]!;
        const s0z = tailSides[s * 3 + 2]!;
        const s1x = tailSides[(s + 1) * 3]!;
        const s1y = tailSides[(s + 1) * 3 + 1]!;
        const s1z = tailSides[(s + 1) * 3 + 2]!;

        const a0x = p0x + s0x * w0;
        const a0y = p0y + s0y * w0;
        const a0z = p0z + s0z * w0;
        const b0x = p0x - s0x * w0;
        const b0y = p0y - s0y * w0;
        const b0z = p0z - s0z * w0;
        const a1x = p1x + s1x * w1;
        const a1y = p1y + s1y * w1;
        const a1z = p1z + s1z * w1;
        const b1x = p1x - s1x * w1;
        const b1y = p1y - s1y * w1;
        const b1z = p1z - s1z * w1;

        const base = (k * TAIL_SEGMENTS + s) * 18;
        const data = tails.data;
        // [a0, b0, b1, a0, b1, a1] matches the pre-baked colour order.
        data[base] = a0x;
        data[base + 1] = a0y;
        data[base + 2] = a0z;
        data[base + 3] = b0x;
        data[base + 4] = b0y;
        data[base + 5] = b0z;
        data[base + 6] = b1x;
        data[base + 7] = b1y;
        data[base + 8] = b1z;
        data[base + 9] = a0x;
        data[base + 10] = a0y;
        data[base + 11] = a0z;
        data[base + 12] = b1x;
        data[base + 13] = b1y;
        data[base + 14] = b1z;
        data[base + 15] = a1x;
        data[base + 16] = a1y;
        data[base + 17] = a1z;
      }
    }
    tails.attribute.needsUpdate = true;

    // 3. Cotton strings: taut, with a barely-there breeze bow, all meeting at origin.
    for (let k = 0; k < KITE_COUNT; k += 1) {
      const spec = KITES[k]!;
      tmpAnchor.set(0, -KITE_HALF_HEIGHT * 0.06, 0.12).applyMatrix4(kiteMatrices[k]!);
      const ax = tmpAnchor.x;
      const ay = tmpAnchor.y;
      const az = tmpAnchor.z;

      const data = strings.data;
      const segmentBase = k * STRING_SEGMENTS * 6;

      for (let s = 0; s < STRING_SEGMENTS; s += 1) {
        const base = segmentBase + s * 6;
        for (let end = 0; end < 2; end += 1) {
          const u = (s + end) / STRING_SEGMENTS;
          const bow = Math.sin(Math.PI * u);
          const breeze = 0.18 + Math.sin(t * 0.63 + spec.phase) * 0.05;
          const px =
            ax * u +
            breeze * bow +
            Math.sin(t * 1.05 + spec.phase + u * 3.2) * 0.035 * bow;
          const py =
            ay * u -
            0.28 * bow +
            Math.sin(t * 0.87 + spec.phase * 1.6 + u * 2.4) * 0.025 * bow;
          const pz =
            az * u -
            0.42 * bow +
            Math.cos(t * 0.72 + spec.phase) * 0.05 * bow;
          const offset = base + end * 3;
          data[offset] = px;
          data[offset + 1] = py;
          data[offset + 2] = pz;
        }
      }
    }
    strings.attribute.needsUpdate = true;
  };

  animate(0);
  return animate;
}
