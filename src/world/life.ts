import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Ambient miniature life for the warm-sunset Bihar collectible diorama:
 *   - green/yellow auto-rickshaw trundling along the far lane (z = 0.4, +X)
 *   - cyclist in a cream kurta pedalling the near lane (z = 1.6, -X)
 *   - a loose flock of five dark birds gliding above the island (y ~ 16)
 *   - a wooden rowboat with a standing boatman in a red scarf on the teal
 *     river (y = -0.55, z = 33, x -26..22)
 *
 * Everything is authored in world coordinates. Static geometry is merged per
 * moving group so the module costs ~15 draw calls. The returned update is a
 * pure function of timeSeconds (no clocks, no loops, no lights).
 */

type V3 = readonly [number, number, number];
type PartList = THREE.BufferGeometry[];

const TAU = Math.PI * 2;

// World layout anchors
const PATH_MIN_X = -33;
const PATH_MAX_X = 31;
const PATH_LENGTH = PATH_MAX_X - PATH_MIN_X;
const AUTO_LANE_Z = 0.4;
const BIKE_LANE_Z = 1.6;
const WATER_Y = -0.55;
const BOAT_Z = 33;
const BOAT_MIN_X = -26;
const BOAT_MAX_X = 22;
const BOAT_RANGE = BOAT_MAX_X - BOAT_MIN_X;

// Palette (sRGB hex; THREE.Color converts into linear working space)
const YELLOW = '#f4b320';
const GREEN = '#1e7c4e';
const GREEN_DEEP = '#155c3a';
const CREAM = '#f4e8cf';
const CHROME = '#c9c3b5';
const STEEL_DIM = '#8e897e';
const RUBBER = '#1b1918';
const CHARCOAL = '#2c2723';
const SEAT = '#73342a';
const DRIVER_KHAKI = '#b89a60';
const DRIVER_KHAKI_TRIM = '#9a7e4a';
const SKIN = '#9a6440';
const SKIN_DARK = '#7e5032';
const HAIR = '#1c1512';
const KURTA_CREAM = '#efe3c9';
const KURTA_CREAM_TRIM = '#d9c9a6';
const BIKE_FRAME = '#2f5f4d';
const TROUSER = '#463c35';
const SHOE = '#281f1a';
const SADDLE = '#5c3823';
const BUNDLE = '#a64c32';
const ROPE_TAN = '#d3b687';
const HULL_PAINT = '#96412f';
const HULL_PAINT_DARK = '#7c3325';
const HULL_WOOD_TOP = '#9c6c40';
const HULL_WOOD_KEEL = '#6f4729';
const HULL_INNER_TOP = '#bc8d59';
const HULL_INNER_KEEL = '#91653c';
const THWART_WOOD = '#a27346';
const KURTA_SAFFRON = '#cb883a';
const DHOTI = '#ebdec4';
const TOPI = '#f3ebda';
const TOPI_BAND = '#e0d3b8';
const SCARF_BRIGHT = '#d8332a';
const SCARF_DEEP = '#a11f1b';

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function takeNonIndexed(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index) {
    const out = geo.toNonIndexed();
    geo.dispose();
    return out;
  }
  return geo;
}

function stripAuxAttributes(geo: THREE.BufferGeometry, keepColor: boolean): void {
  for (const name of Object.keys(geo.attributes)) {
    if (name === 'position' || name === 'normal') continue;
    if (name === 'color' && keepColor) continue;
    geo.deleteAttribute(name);
  }
}

function pushMatrix(
  list: PartList,
  geo: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  matrix: THREE.Matrix4,
): void {
  const g = takeNonIndexed(geo);
  stripAuxAttributes(g, false);
  const c = new THREE.Color(color);
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const k = i * 3;
    colors[k] = c.r;
    colors[k + 1] = c.g;
    colors[k + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.applyMatrix4(matrix);
  list.push(g);
}

const _trsPos = new THREE.Vector3();
const _trsQuat = new THREE.Quaternion();
const _trsEuler = new THREE.Euler();
const _trsScale = new THREE.Vector3();

function trsMatrix(
  x: number, y: number, z: number,
  rx = 0, ry = 0, rz = 0,
  sx = 1, sy = 1, sz = 1,
): THREE.Matrix4 {
  _trsPos.set(x, y, z);
  _trsEuler.set(rx, ry, rz, 'XYZ');
  _trsQuat.setFromEuler(_trsEuler);
  _trsScale.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_trsPos, _trsQuat, _trsScale);
}

function pushPart(
  list: PartList,
  geo: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  x = 0, y = 0, z = 0,
  rx = 0, ry = 0, rz = 0,
  sx = 1, sy = 1, sz = 1,
): void {
  pushMatrix(list, geo, color, trsMatrix(x, y, z, rx, ry, rz, sx, sy, sz));
}

/** Adds geometry without vertex colors (used for glass and raw silhouettes). */
function pushRaw(
  list: PartList,
  geo: THREE.BufferGeometry,
  matrix?: THREE.Matrix4,
): void {
  const g = takeNonIndexed(geo);
  stripAuxAttributes(g, false);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (matrix) g.applyMatrix4(matrix);
  list.push(g);
}

/** Adds geometry that already carries position/color (and optionally normal). */
function pushPreColored(
  list: PartList,
  geo: THREE.BufferGeometry,
  matrix?: THREE.Matrix4,
): void {
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const g = takeNonIndexed(geo);
  stripAuxAttributes(g, true);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (matrix) g.applyMatrix4(matrix);
  list.push(g);
}

function addBox(
  list: PartList,
  color: THREE.ColorRepresentation,
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  r = 0, rx = 0, ry = 0, rz = 0,
): void {
  const geo = r > 0
    ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.48))
    : new THREE.BoxGeometry(w, h, d);
  pushPart(list, geo, color, x, y, z, rx, ry, rz);
}

function addSphere(
  list: PartList,
  color: THREE.ColorRepresentation,
  radius: number,
  x: number, y: number, z: number,
  sx = 1, sy = 1, sz = 1,
  ws = 14, hs = 10,
): void {
  pushPart(list, new THREE.SphereGeometry(radius, ws, hs), color, x, y, z, 0, 0, 0, sx, sy, sz);
}

function addCyl(
  list: PartList,
  color: THREE.ColorRepresentation,
  rTop: number, rBottom: number, height: number,
  x: number, y: number, z: number,
  rx = 0, ry = 0, rz = 0,
  radial = 14,
): void {
  pushPart(list, new THREE.CylinderGeometry(rTop, rBottom, height, radial), color, x, y, z, rx, ry, rz);
}

function addCapsule(
  list: PartList,
  color: THREE.ColorRepresentation,
  radius: number, midLength: number,
  x: number, y: number, z: number,
  rx = 0, ry = 0, rz = 0,
  radial = 10,
): void {
  pushPart(list, new THREE.CapsuleGeometry(radius, midLength, 4, radial), color, x, y, z, rx, ry, rz);
}

function addTorus(
  list: PartList,
  color: THREE.ColorRepresentation,
  radius: number, tube: number,
  x: number, y: number, z: number,
  rx = 0, ry = 0, rz = 0,
  arc = TAU, radial = 8, tubular = 22,
  sx = 1, sy = 1, sz = 1,
): void {
  pushPart(list, new THREE.TorusGeometry(radius, tube, radial, tubular, arc), color, x, y, z, rx, ry, rz, sx, sy, sz);
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Capsule stretched between two points (rounded limb / tube). */
const _limbStart = new THREE.Vector3();
const _limbEnd = new THREE.Vector3();
const _limbDelta = new THREE.Vector3();
const _limbQuat = new THREE.Quaternion();
const _limbPos = new THREE.Vector3();
const _limbScale = new THREE.Vector3(1, 1, 1);

function addLimb(
  list: PartList,
  color: THREE.ColorRepresentation,
  a: V3,
  b: V3,
  radius: number,
  radial = 8,
): void {
  _limbStart.set(a[0], a[1], a[2]);
  _limbEnd.set(b[0], b[1], b[2]);
  _limbDelta.copy(_limbEnd).sub(_limbStart);
  const length = _limbDelta.length();
  if (length < 1e-5) return;
  const geo = new THREE.CapsuleGeometry(radius, length, 4, radial);
  _limbQuat.setFromUnitVectors(Y_AXIS, _limbDelta.normalize());
  _limbPos.copy(_limbStart).add(_limbEnd).multiplyScalar(0.5);
  const matrix = new THREE.Matrix4().compose(_limbPos, _limbQuat, _limbScale);
  pushMatrix(list, geo, color, matrix);
}

function mergedGeometry(parts: PartList, label: string): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error(`life: failed to merge ${label}`);
  for (const part of parts) part.dispose();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

function meshFrom(parts: PartList, material: THREE.Material, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(mergedGeometry(parts, name), material);
  mesh.name = name;
  return mesh;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function smooth01(v: number): number {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
}

/** 0 at both ends of a normalised path coordinate, 1 once inside the fade margin. */
function edgeFade(u: number, margin: number): number {
  return smooth01(Math.min(u, 1 - u) / margin);
}

function wrap01(v: number): number {
  const w = v % 1;
  return w < 0 ? w + 1 : w;
}

// ---------------------------------------------------------------------------
// Materials (shared across the module's meshes; created per buildLife call)
// ---------------------------------------------------------------------------

interface LifeMaterials {
  body: THREE.MeshStandardMaterial;
  matte: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  detail: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  light: THREE.MeshBasicMaterial;
  bird: THREE.MeshBasicMaterial;
  scarf: THREE.MeshBasicMaterial;
  wake: THREE.MeshBasicMaterial;
}

function createMaterials(): LifeMaterials {
  return {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.18 }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 }),
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.0 }),
    detail: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.24 }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xb6d6d0,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    bird: new THREE.MeshBasicMaterial({ color: 0x2c2226, side: THREE.DoubleSide }),
    scarf: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    wake: new THREE.MeshBasicMaterial({
      color: 0xe8f6ef,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}

// ---------------------------------------------------------------------------
// Auto-rickshaw (local +X is forward; wheels rest on y = 0)
// Length ~2.53 m, height 1.50 m. Yellow body, green roof/belt/pillars.
// ---------------------------------------------------------------------------

function createAutoRickshaw(mats: LifeMaterials): THREE.Group {
  const root = new THREE.Group();
  root.name = 'auto-rickshaw';

  const opaque: PartList = [];
  const glass: PartList = [];
  const lights: PartList = [];

  // --- wheels (merged into the body, hubs read as motion accents) ---
  addCyl(opaque, RUBBER, 0.235, 0.235, 0.15, -0.72, 0.235, 0.5, Math.PI / 2, 0, 0, 18);
  addCyl(opaque, RUBBER, 0.235, 0.235, 0.15, -0.72, 0.235, -0.5, Math.PI / 2, 0, 0, 18);
  addCyl(opaque, CHROME, 0.085, 0.085, 0.17, -0.72, 0.235, 0.5, Math.PI / 2, 0, 0, 14);
  addCyl(opaque, CHROME, 0.085, 0.085, 0.17, -0.72, 0.235, -0.5, Math.PI / 2, 0, 0, 14);
  addCyl(opaque, CHARCOAL, 0.04, 0.04, 0.19, -0.72, 0.235, 0.5, Math.PI / 2, 0, 0, 10);
  addCyl(opaque, CHARCOAL, 0.04, 0.04, 0.19, -0.72, 0.235, -0.5, Math.PI / 2, 0, 0, 10);

  addCyl(opaque, RUBBER, 0.225, 0.225, 0.13, 0.84, 0.225, 0, Math.PI / 2, 0, 0, 18);
  addCyl(opaque, CHROME, 0.08, 0.08, 0.15, 0.84, 0.225, 0, Math.PI / 2, 0, 0, 14);
  addCyl(opaque, CHARCOAL, 0.04, 0.04, 0.17, 0.84, 0.225, 0, Math.PI / 2, 0, 0, 10);
  addLimb(opaque, CHARCOAL, [0.875, 0.52, 0.085], [0.84, 0.225, 0.085], 0.028, 8);
  addLimb(opaque, CHARCOAL, [0.875, 0.52, -0.085], [0.84, 0.225, -0.085], 0.028, 8);
  addTorus(opaque, YELLOW, 0.272, 0.03, 0.84, 0.225, 0, 0, 0, 0.42, 2.5, 6, 16, 1, 1, 2.1);

  // --- main tub, green belt, cowl and nose shield ---
  pushPart(opaque, new RoundedBoxGeometry(1.74, 0.52, 1.08, 4, 0.11), YELLOW, -0.3, 0.565, 0);
  pushPart(opaque, new RoundedBoxGeometry(1.77, 0.085, 1.108, 3, 0.04), GREEN, -0.3, 0.762, 0);
  pushPart(opaque, new RoundedBoxGeometry(0.66, 0.42, 0.94, 4, 0.14), YELLOW, 0.86, 0.7, 0);
  pushPart(opaque, new RoundedBoxGeometry(0.1, 0.46, 0.74, 3, 0.045), YELLOW, 1.155, 0.665, 0, 0, 0, 0.1);
  addBox(opaque, YELLOW, 0.16, 0.14, 0.86, 0.62, 0.56, 0, 0.05);

  // --- green canopy roof, pillars, rear wall/frame ---
  pushPart(opaque, new RoundedBoxGeometry(1.84, 0.1, 1.16, 4, 0.05), GREEN, -0.27, 1.45, 0);
  addBox(opaque, GREEN, 0.1, 0.07, 0.98, -1.15, 1.375, 0, 0.03);
  addBox(opaque, GREEN_DEEP, 0.08, 0.44, 0.075, -1.145, 1.18, 0.465, 0.03);
  addBox(opaque, GREEN_DEEP, 0.08, 0.44, 0.075, -1.145, 1.18, -0.465, 0.03);
  addBox(opaque, GREEN_DEEP, 0.07, 0.66, 0.065, 0.5, 1.125, 0.49, 0.028, 0, 0, 0.349);
  addBox(opaque, GREEN_DEEP, 0.07, 0.66, 0.065, 0.5, 1.125, -0.49, 0.028, 0, 0, 0.349);
  addBox(opaque, YELLOW, 0.09, 0.34, 1.02, -1.16, 0.97, 0, 0.035);

  // --- interior: dark floor, maroon bench, driver seat, handlebar ---
  addBox(opaque, CHARCOAL, 1.58, 0.06, 0.92, -0.34, 0.8, 0, 0.01);
  addBox(opaque, SEAT, 0.46, 0.13, 0.88, -0.8, 0.905, 0, 0.05);
  addBox(opaque, SEAT, 0.11, 0.44, 0.88, -1.07, 1.13, 0, 0.045, 0, 0, 0.1);
  addBox(opaque, SEAT, 0.3, 0.11, 0.46, 0.08, 0.9, 0, 0.04);
  addBox(opaque, SEAT, 0.085, 0.32, 0.46, -0.065, 1.075, 0, 0.035, 0, 0, 0.12);
  addCyl(opaque, CHARCOAL, 0.028, 0.028, 0.36, 0.405, 0.93, 0, 0, 0, 0.35, 8);
  addCyl(opaque, CHARCOAL, 0.026, 0.026, 0.5, 0.335, 1.005, 0, Math.PI / 2, 0, 0, 10);
  addCapsule(opaque, '#3a2c22', 0.036, 0.1, 0.335, 1.005, 0.2, Math.PI / 2, 0, 0, 8);
  addCapsule(opaque, '#3a2c22', 0.036, 0.1, 0.335, 1.005, -0.2, Math.PI / 2, 0, 0, 8);

  // --- driver (matte khaki cotton shirt & hair vs. subtle-sheen skin) ---
  const driverMatte: PartList = [];
  const driverSkin: PartList = [];
  // Torso + broadened shoulder yoke + collar
  addLimb(driverMatte, DRIVER_KHAKI, [0.06, 0.95, 0], [0.142, 1.145, 0], 0.106, 12);
  addLimb(driverMatte, DRIVER_KHAKI, [0.138, 1.158, -0.115], [0.138, 1.158, 0.115], 0.062, 10);
  addTorus(driverMatte, DRIVER_KHAKI_TRIM, 0.056, 0.015, 0.149, 1.186, 0, Math.PI / 2, -0.28, 0, TAU, 6, 14);
  // Neck, refined head, sculpted crown/nape hair, ears, nose, neat mustache
  addCyl(driverSkin, SKIN, 0.041, 0.047, 0.072, 0.158, 1.212, 0, 0, 0, 0.3, 10);
  addSphere(driverSkin, SKIN, 0.088, 0.175, 1.29, 0, 1.0, 1.12, 0.9, 16, 12);
  addSphere(driverMatte, HAIR, 0.091, 0.163, 1.312, 0, 1.02, 0.85, 0.93, 14, 10);
  addSphere(driverMatte, HAIR, 0.068, 0.128, 1.278, 0, 0.78, 1.0, 0.96, 10, 8);
  addBox(driverMatte, HAIR, 0.016, 0.018, 0.064, 0.258, 1.266, 0, 0.006);
  addSphere(driverSkin, SKIN, 0.019, 0.266, 1.286, 0, 1.0, 0.95, 0.85, 8, 6);
  for (const s of [1, -1]) {
    addSphere(driverSkin, SKIN, 0.02, 0.168, 1.288, s * 0.08, 0.7, 1.0, 0.52, 8, 6);
    addLimb(driverMatte, DRIVER_KHAKI, [0.138, 1.158, s * 0.122], [0.255, 1.085, s * 0.215], 0.047, 8);
    addTorus(driverMatte, DRIVER_KHAKI_TRIM, 0.047, 0.008, 0.248, 1.09, s * 0.21, 0.65, -0.55 * s, 0.5, TAU, 5, 12);
    addLimb(driverSkin, SKIN, [0.255, 1.085, s * 0.215], [0.335, 1.005, s * 0.19], 0.037, 8);
    addSphere(driverSkin, SKIN, 0.038, 0.335, 1.005, s * 0.19, 0.95, 0.85, 1.1, 10, 8);
  }

  // --- front details: lamp housing, plates, bumper, exhaust ---
  addCyl(opaque, CHROME, 0.115, 0.13, 0.1, 1.2, 0.735, 0, 0, 0, Math.PI / 2, 18);
  addBox(opaque, CREAM, 0.03, 0.12, 0.34, 1.192, 0.47, 0, 0.012, 0, 0, 0.1);
  addBox(opaque, CHARCOAL, 0.014, 0.055, 0.035, 1.213, 0.475, -0.09, 0.003, 0, 0, 0.1);
  addBox(opaque, CHARCOAL, 0.014, 0.055, 0.035, 1.213, 0.475, 0, 0.003, 0, 0, 0.1);
  addBox(opaque, CHARCOAL, 0.014, 0.055, 0.035, 1.213, 0.475, 0.09, 0.003, 0, 0, 0.1);
  addBox(opaque, CHROME, 0.09, 0.08, 0.94, -1.205, 0.345, 0, 0.035);
  addBox(opaque, CREAM, 0.022, 0.125, 0.36, -1.178, 0.615, 0, 0.012);
  addBox(opaque, CHARCOAL, 0.014, 0.055, 0.04, -1.191, 0.615, -0.09, 0.003);
  addBox(opaque, CHARCOAL, 0.014, 0.055, 0.04, -1.191, 0.615, 0, 0.003);
  addBox(opaque, CHARCOAL, 0.014, 0.055, 0.04, -1.191, 0.615, 0.09, 0.003);
  addCyl(opaque, '#4a4642', 0.028, 0.03, 0.34, -1.05, 0.235, 0.3, 0, 0, Math.PI / 2, 8);

  // --- glazing: sloped windshield + rear window ---
  pushRaw(glass, new RoundedBoxGeometry(0.035, 0.58, 0.96, 2, 0.014), trsMatrix(0.5, 1.125, 0, 0, 0, 0.349));
  pushRaw(glass, new RoundedBoxGeometry(0.03, 0.27, 0.78, 2, 0.012), trsMatrix(-1.15, 1.255, 0));

  // --- lamps (kept unlit / toneMapped=false so they glow at sunset) ---
  pushPart(lights, new THREE.SphereGeometry(0.088, 14, 10), '#fff2c6', 1.252, 0.735, 0, 0, 0, 0, 0.32, 1, 1);
  addSphere(lights, '#ffb347', 0.036, 1.122, 0.545, 0.3);
  addSphere(lights, '#ffb347', 0.036, 1.122, 0.545, -0.3);
  addBox(lights, '#e2352a', 0.05, 0.1, 0.14, -1.185, 0.7, 0.36, 0.02);
  addBox(lights, '#e2352a', 0.05, 0.1, 0.14, -1.185, 0.7, -0.36, 0.02);

  const bodyMesh = meshFrom(opaque, mats.body, 'auto-body');
  bodyMesh.receiveShadow = true;
  const driverMatteMesh = meshFrom(driverMatte, mats.matte, 'auto-driver-cloth');
  driverMatteMesh.receiveShadow = true;
  const driverSkinMesh = meshFrom(driverSkin, mats.skin, 'auto-driver-skin');
  driverSkinMesh.receiveShadow = true;
  const glassMesh = meshFrom(glass, mats.glass, 'auto-glass');
  glassMesh.renderOrder = 2;
  const lightsMesh = meshFrom(lights, mats.light, 'auto-lights');
  root.add(bodyMesh, driverMatteMesh, driverSkinMesh, glassMesh, lightsMesh);
  return root;
}

// ---------------------------------------------------------------------------
// Bicycle + rider (local +X is forward; wheels rest on y = 0)
// Length ~2.12 m, height ~1.53 m. Seamless tires/rims/spokes are merged once
// and shared by both spinning wheels; legs pivot at the hips.
// ---------------------------------------------------------------------------

interface BikeRig {
  root: THREE.Group;
  rearWheel: THREE.Mesh;
  frontWheel: THREE.Mesh;
  nearLeg: THREE.Mesh;
  farLeg: THREE.Mesh;
}

const BIKE_WHEEL_RADIUS = 0.364;

function createBikeWheelGeometry(): THREE.BufferGeometry {
  const parts: PartList = [];
  addTorus(parts, RUBBER, 0.33, 0.034, 0, 0, 0, 0, 0, 0, TAU, 8, 30);
  addTorus(parts, CHROME, 0.288, 0.013, 0, 0, 0, 0, 0, 0, TAU, 6, 26);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.15;
    const rr = 0.16;
    addCyl(
      parts, '#d3ccbd', 0.008, 0.008, 0.26,
      Math.cos(a) * rr, Math.sin(a) * rr, i % 2 === 0 ? 0.016 : -0.016,
      0, 0, a - Math.PI / 2, 6,
    );
  }
  addCyl(parts, CHROME, 0.034, 0.034, 0.11, 0, 0, 0, Math.PI / 2, 0, 0, 12);
  addCyl(parts, '#3c3834', 0.018, 0.018, 0.16, 0, 0, 0, Math.PI / 2, 0, 0, 8);
  return mergedGeometry(parts, 'bike-wheel');
}

function createBikeLegGeometry(): THREE.BufferGeometry {
  const parts: PartList = [];
  addLimb(parts, TROUSER, [0, 0, 0], [0.2, -0.27, 0], 0.07, 10);
  addSphere(parts, TROUSER, 0.068, 0.2, -0.27, 0, 1, 1, 1, 10, 8);
  addLimb(parts, TROUSER, [0.2, -0.27, 0], [0.06, -0.54, 0], 0.055, 10);
  addBox(parts, SHOE, 0.19, 0.065, 0.095, 0.135, -0.575, 0, 0.026);
  addSphere(parts, TROUSER, 0.082, 0, 0, 0, 1, 1, 1, 10, 8);
  return mergedGeometry(parts, 'bike-leg');
}

function createBicycle(mats: LifeMaterials): BikeRig {
  const root = new THREE.Group();
  root.name = 'bicycle';
  const f: PartList = [];

  // --- step-through roadster frame ---
  addLimb(f, BIKE_FRAME, [-0.1, 0.315, 0], [-0.27, 0.835, 0], 0.032, 10); // seat tube
  addLimb(f, BIKE_FRAME, [-0.1, 0.315, 0], [0.468, 0.815, 0], 0.034, 10); // down tube
  addLimb(f, BIKE_FRAME, [-0.255, 0.79, 0], [0.44, 0.955, 0], 0.032, 10); // top tube
  addLimb(f, BIKE_FRAME, [0.468, 0.815, 0], [0.425, 1.04, 0], 0.042, 12); // head tube
  addBox(f, BIKE_FRAME, 0.07, 0.05, 0.17, 0.468, 0.815, 0, 0.02);
  for (const s of [1, -1]) {
    addLimb(f, BIKE_FRAME, [0.468, 0.815, s * 0.055], [0.68, 0.362, s * 0.06], 0.024, 8); // fork
    addLimb(f, BIKE_FRAME, [-0.265, 0.8, s * 0.045], [-0.68, 0.362, s * 0.045], 0.019, 8); // seat stay
    addLimb(f, BIKE_FRAME, [-0.1, 0.315, s * 0.05], [-0.68, 0.362, s * 0.05], 0.02, 8); // chain stay
  }

  // --- seat, chrome mudguards, rear rack with a rolled blanket ---
  addLimb(f, CHROME, [-0.268, 0.82, 0], [-0.3, 0.885, 0], 0.022, 8);
  addBox(f, SADDLE, 0.29, 0.07, 0.17, -0.3, 0.915, 0, 0.032);
  addTorus(f, '#c6bfb0', 0.405, 0.023, -0.68, 0.362, 0, 0, 0, 0.3, 2.7, 6, 22, 1, 1, 1.7);
  addTorus(f, '#c6bfb0', 0.405, 0.023, 0.68, 0.362, 0, 0, 0, 0.55, 2.3, 6, 22, 1, 1, 1.7);
  for (const s of [1, -1]) {
    addBox(f, STEEL_DIM, 0.62, 0.028, 0.028, -0.72, 0.832, s * 0.085, 0.01);
    addLimb(f, STEEL_DIM, [-0.62, 0.832, s * 0.085], [-0.68, 0.362, s * 0.065], 0.013, 6);
    addLimb(f, STEEL_DIM, [-0.985, 0.832, s * 0.085], [-0.68, 0.362, s * 0.065], 0.013, 6);
  }
  addBox(f, STEEL_DIM, 0.028, 0.024, 0.2, -0.5, 0.832, 0, 0.008);
  addBox(f, STEEL_DIM, 0.028, 0.024, 0.2, -0.94, 0.832, 0, 0.008);
  addCapsule(f, BUNDLE, 0.085, 0.26, -0.8, 0.935, 0, Math.PI / 2, 0, 0, 12);
  addTorus(f, ROPE_TAN, 0.089, 0.013, -0.735, 0.935, 0, 0, 0, 0, TAU, 6, 16);
  addTorus(f, ROPE_TAN, 0.089, 0.013, -0.865, 0.935, 0, 0, 0, 0, TAU, 6, 16);

  // --- drivetrain, handlebar, bell and front lamp ---
  addCyl(f, CHROME, 0.095, 0.095, 0.022, -0.1, 0.315, 0.062, Math.PI / 2, 0, 0, 18);
  addCyl(f, CHROME, 0.075, 0.075, 0.02, -0.68, 0.362, 0.06, Math.PI / 2, 0, 0, 14);
  addLimb(f, '#4a4642', [-0.1, 0.405, 0.068], [-0.68, 0.432, 0.068], 0.011, 6);
  addLimb(f, '#4a4642', [-0.1, 0.228, 0.068], [-0.68, 0.275, 0.068], 0.011, 6);
  addLimb(f, CHROME, [0.425, 1.04, 0], [0.405, 1.115, 0], 0.022, 8);
  addCyl(f, CHROME, 0.022, 0.022, 0.5, 0.405, 1.115, 0, Math.PI / 2, 0, 0, 10);
  addCapsule(f, '#2c211c', 0.031, 0.1, 0.405, 1.115, 0.205, Math.PI / 2, 0, 0, 8);
  addCapsule(f, '#2c211c', 0.031, 0.1, 0.405, 1.115, -0.205, Math.PI / 2, 0, 0, 8);
  addSphere(f, '#c9a227', 0.035, 0.42, 1.155, 0.11, 1, 1, 1, 10, 8);
  addBox(f, '#c9a227', 0.045, 0.012, 0.016, 0.435, 1.14, 0.11, 0.004);
  addLimb(f, CHROME, [0.455, 0.99, 0], [0.55, 1.0, 0], 0.018, 6);
  addCyl(f, CHROME, 0.055, 0.068, 0.09, 0.55, 1.0, 0, 0, 0, Math.PI / 2, 14);
  addSphere(f, '#fff0c4', 0.052, 0.598, 0.998, 0, 0.3, 1, 1, 12, 8);

  // --- rider in a matte cream kurta, leaning into the handlebar ---
  const riderSkin: PartList = [];
  pushPart(f, new THREE.CylinderGeometry(0.148, 0.188, 0.27, 12), KURTA_CREAM, -0.245, 0.945, 0, 0, 0, -0.44);
  addLimb(f, KURTA_CREAM, [-0.225, 1.005, 0], [-0.09, 1.24, 0], 0.128, 14);
  addLimb(f, KURTA_CREAM, [-0.088, 1.252, -0.142], [-0.088, 1.252, 0.142], 0.068, 10);
  addBox(f, KURTA_CREAM_TRIM, 0.016, 0.13, 0.036, 0.02, 1.225, 0, 0.005, 0, 0, -0.44);
  addTorus(f, KURTA_CREAM_TRIM, 0.064, 0.018, -0.052, 1.302, 0, Math.PI / 2, -0.38, 0, TAU, 6, 14);
  // Neck, refined head, sculpted crown/nape hair, ears, nose, neat mustache
  addCyl(riderSkin, SKIN, 0.039, 0.045, 0.078, -0.04, 1.33, 0, 0, 0, -0.28, 10);
  addSphere(riderSkin, SKIN, 0.094, -0.022, 1.422, 0, 0.98, 1.12, 0.89, 16, 12);
  addSphere(f, HAIR, 0.097, -0.034, 1.445, 0, 1.02, 0.84, 0.92, 14, 10);
  addSphere(f, HAIR, 0.072, -0.068, 1.408, 0, 0.78, 0.98, 0.95, 10, 8);
  addSphere(riderSkin, SKIN, 0.02, 0.074, 1.412, 0, 1.0, 0.95, 0.84, 10, 8);
  addBox(f, HAIR, 0.016, 0.018, 0.062, 0.067, 1.392, 0, 0.006);
  for (const s of [1, -1]) {
    addSphere(riderSkin, SKIN, 0.021, -0.024, 1.414, s * 0.083, 0.7, 1.0, 0.52, 8, 6);
    const shoulder: V3 = [-0.088, 1.252, s * 0.148];
    const elbow: V3 = [0.13, 1.13, s * 0.245];
    const hand: V3 = [0.405, 1.115, s * 0.19];
    addLimb(f, KURTA_CREAM, shoulder, elbow, 0.052, 8);
    addTorus(f, KURTA_CREAM_TRIM, 0.051, 0.009, 0.118, 1.137, s * 0.24, 0.45, -0.45 * s, 0.5, TAU, 5, 12);
    addLimb(riderSkin, SKIN, elbow, hand, 0.039, 8);
    addSphere(riderSkin, SKIN, 0.04, hand[0], hand[1], hand[2], 0.95, 0.85, 1.1, 10, 8);
  }

  const frameMesh = meshFrom(f, mats.matte, 'bike-frame-rider');
  frameMesh.receiveShadow = true;
  const riderSkinMesh = meshFrom(riderSkin, mats.skin, 'bike-rider-skin');
  riderSkinMesh.receiveShadow = true;

  const wheelGeo = createBikeWheelGeometry();
  const rearWheel = new THREE.Mesh(wheelGeo, mats.detail);
  rearWheel.name = 'bike-rear-wheel';
  rearWheel.position.set(-0.68, 0.362, 0);
  rearWheel.receiveShadow = true;
  const frontWheel = new THREE.Mesh(wheelGeo, mats.detail);
  frontWheel.name = 'bike-front-wheel';
  frontWheel.position.set(0.68, 0.362, 0);
  frontWheel.receiveShadow = true;

  const legGeo = createBikeLegGeometry();
  const nearLeg = new THREE.Mesh(legGeo, mats.matte);
  nearLeg.name = 'bike-leg-near';
  nearLeg.position.set(-0.225, 0.985, 0.108);
  nearLeg.receiveShadow = true;
  const farLeg = new THREE.Mesh(legGeo, mats.matte);
  farLeg.name = 'bike-leg-far';
  farLeg.position.set(-0.225, 0.985, -0.108);
  farLeg.receiveShadow = true;

  root.add(frameMesh, riderSkinMesh, rearWheel, frontWheel, nearLeg, farLeg);
  return { root, rearWheel, frontWheel, nearLeg, farLeg };
}

// ---------------------------------------------------------------------------
// Gliding bird flock (single InstancedMesh, 5 instances, one draw call)
// ---------------------------------------------------------------------------

interface BirdSpec {
  rx: number;
  rz: number;
  phase: number;
  yOff: number;
  scale: number;
  rollAmp: number;
  ph2: number;
}

const FLOCK: readonly BirdSpec[] = [
  { rx: 11.4, rz: 4.2, phase: 0.1, yOff: 0.42, scale: 0.92, rollAmp: 0.16, ph2: 0.3 },
  { rx: 12.9, rz: 5.0, phase: 0.52, yOff: 0.05, scale: 0.84, rollAmp: 0.12, ph2: 1.7 },
  { rx: 10.1, rz: 3.5, phase: 0.95, yOff: 0.85, scale: 0.78, rollAmp: 0.2, ph2: 2.9 },
  { rx: 13.7, rz: 4.7, phase: 1.36, yOff: -0.15, scale: 0.88, rollAmp: 0.14, ph2: 4.1 },
  { rx: 9.2, rz: 3.9, phase: 1.78, yOff: 0.6, scale: 0.73, rollAmp: 0.18, ph2: 5.2 },
];

const FLOCK_OMEGA = 0.115;
const FLOCK_BASE_Y = 16.05;

function createBirdGeometry(): THREE.BufferGeometry {
  const geos: PartList = [];
  pushRaw(geos, new THREE.SphereGeometry(1, 10, 6), trsMatrix(0, 0, 0, 0, 0, 0, 0.43, 0.095, 0.1));
  pushRaw(geos, new THREE.SphereGeometry(1, 10, 6), trsMatrix(0.41, 0.035, 0, 0, 0, 0, 0.095, 0.075, 0.075));
  pushRaw(geos, new THREE.ConeGeometry(0.035, 0.17, 6), trsMatrix(0.56, 0.02, 0, 0, 0, -Math.PI / 2));
  pushRaw(geos, new THREE.SphereGeometry(1, 8, 5), trsMatrix(-0.46, 0.012, 0, 0, 0, 0, 0.27, 0.022, 0.16));
  pushRaw(geos, new THREE.SphereGeometry(1, 8, 5), trsMatrix(-0.56, 0.018, 0, 0, 0, 0, 0.17, 0.018, 0.26));

  // Swept gull wings with a gentle dihedral kink; +X is forward, +Z right.
  for (const s of [1, -1]) {
    const pts: number[] = [
      0.3, 0.02, s * 0.07,
      0.22, 0.1, s * 0.48,
      0.03, 0.065, s * 1.05,
      -0.13, 0.05, s * 0.98,
      -0.18, 0.1, s * 0.46,
      -0.27, 0.02, s * 0.07,
    ];
    const tris = [0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4];
    const positions = new Float32Array(tris.length * 3);
    for (let i = 0; i < tris.length; i++) {
      const src = tris[i]! * 3;
      const dst = i * 3;
      positions[dst] = pts[src]!;
      positions[dst + 1] = pts[src + 1]!;
      positions[dst + 2] = pts[src + 2]!;
    }
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    wing.computeVertexNormals();
    pushRaw(geos, wing);
  }
  return mergedGeometry(geos, 'bird-geometry');
}

// ---------------------------------------------------------------------------
// Rowboat hull (lofted wooden shell, painted gunwale, lighter interior)
// ---------------------------------------------------------------------------

const HULL_STATIONS = 24;
const HULL_ROWS = 10;
const HULL_HALF_L = 1.75;
const HULL_HALF_B = 0.66;
const HULL_TOP = 0.42;
const HULL_RISE = 0.1;
const HULL_DEPTH = 0.64;
const HULL_THICK = 0.055;

function hullShape(xi: number): number {
  const a = Math.pow(Math.abs(xi), 2.5);
  return Math.max(0.045, Math.pow(Math.max(0, 1 - a), 0.62));
}

function buildHullShell(inner: boolean): THREE.BufferGeometry {
  const N = HULL_STATIONS;
  const cols = HULL_ROWS + 1;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const cPaint = new THREE.Color(HULL_PAINT);
  const cPaintDark = new THREE.Color(HULL_PAINT_DARK);
  const cInnerTop = new THREE.Color(HULL_INNER_TOP);
  const cInnerKeel = new THREE.Color(HULL_INNER_KEEL);
  const cWoodTop = new THREE.Color(HULL_WOOD_TOP);
  const cWoodKeel = new THREE.Color(HULL_WOOD_KEEL);
  const cTmp = new THREE.Color();

  for (const s of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const xi = -1 + (2 * i) / N;
      const x = xi * HULL_HALF_L;
      const sh = hullShape(xi);
      const wOut = HULL_HALF_B * sh;
      const topY = HULL_TOP + HULL_RISE * xi * xi;
      const keelOut = topY - HULL_DEPTH * (0.52 + 0.48 * sh);
      const thick = HULL_THICK * (0.4 + 0.6 * sh);
      const w = inner ? Math.max(0.012, wOut - thick) : wOut;
      const keel = inner ? keelOut + 0.06 : keelOut;
      for (let j = 0; j < cols; j++) {
        const t = j / HULL_ROWS;
        const z = s * w * Math.pow(Math.cos(t * Math.PI * 0.5), 0.72);
        const y = topY - (topY - keel) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.88);
        pos.push(x, y, z);
        if (inner) {
          cTmp.copy(cInnerTop).lerp(cInnerKeel, Math.min(1, t * 1.12));
        } else if (j === 0) {
          cTmp.copy(cPaint);
        } else if (j === 1) {
          cTmp.copy(cPaintDark);
        } else {
          cTmp.copy(cWoodTop).lerp(cWoodKeel, (t - 0.1) / 0.9);
        }
        col.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < HULL_ROWS; j++) {
        const a = base + i * cols + j;
        const b = base + (i + 1) * cols + j;
        const c = base + (i + 1) * cols + j + 1;
        const d = base + i * cols + j + 1;
        idx.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

function buildGunwaleGeometry(): THREE.BufferGeometry {
  const N = HULL_STATIONS;
  const pos: number[] = [];
  const col: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const cOuter = new THREE.Color(HULL_PAINT);
  const cInner = new THREE.Color('#a8503a');
  for (const s of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const xi = -1 + (2 * i) / N;
      const x = xi * HULL_HALF_L;
      const sh = hullShape(xi);
      const wOut = HULL_HALF_B * sh;
      const wIn = Math.max(0.012, wOut - HULL_THICK * (0.4 + 0.6 * sh));
      const topY = HULL_TOP + HULL_RISE * xi * xi + 0.004;
      pos.push(x, topY, s * wOut, x, topY, s * wIn);
      col.push(cOuter.r, cOuter.g, cOuter.b, cInner.r, cInner.g, cInner.b);
      nrm.push(0, 1, 0, 0, 1, 0);
    }
    for (let i = 0; i < N; i++) {
      const a = base + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (s > 0) idx.push(a, c, b, a, d, c);
      else idx.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// ---------------------------------------------------------------------------
// Flowing red scarf tail (2-vertex ribbon strip updated analytically)
// ---------------------------------------------------------------------------

const SCARF_SEGMENTS = 10;
const SCARF_LENGTH = 0.86;

function createScarfGeometry(): { geo: THREE.BufferGeometry; positions: Float32Array } {
  const rows = SCARF_SEGMENTS + 1;
  const positions = new Float32Array(rows * 6);
  const colors = new Float32Array(rows * 6);
  const idx: number[] = [];
  const cRoot = new THREE.Color(SCARF_BRIGHT);
  const cTip = new THREE.Color(SCARF_DEEP);
  const c = new THREE.Color();
  for (let i = 0; i < rows; i++) {
    const s = i / SCARF_SEGMENTS;
    c.copy(cRoot).lerp(cTip, s);
    for (let k = 0; k < 2; k++) {
      const o = (i * 2 + k) * 3;
      colors[o] = c.r;
      colors[o + 1] = c.g;
      colors[o + 2] = c.b;
    }
  }
  for (let i = 0; i < SCARF_SEGMENTS; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(idx);
  return { geo, positions };
}

// Per-row constants for the scarf ribbon, computed once at module load so the
// animation tick has no Math.pow calls or per-frame allocations.
const SCARF_ROWS = SCARF_SEGMENTS + 1;
const SCARF_ROW_X: number[] = [];
const SCARF_ROW_Y_BASE: number[] = [];
const SCARF_ROW_Y_ENV: number[] = [];
const SCARF_ROW_Y_PHASE: number[] = [];
const SCARF_ROW_Z_BASE: number[] = [];
const SCARF_ROW_Z_ENV: number[] = [];
const SCARF_ROW_Z_PHASE: number[] = [];
const SCARF_ROW_T_BASE: number[] = [];
const SCARF_ROW_T_ENV: number[] = [];
const SCARF_ROW_T_PHASE: number[] = [];
const SCARF_ROW_HW: number[] = [];
for (let i = 0; i < SCARF_ROWS; i++) {
  const s = i / SCARF_SEGMENTS;
  SCARF_ROW_X.push(s * SCARF_LENGTH);
  SCARF_ROW_Y_BASE.push(0.045 * Math.sin(s * Math.PI) - 0.235 * s * s);
  SCARF_ROW_Y_ENV.push(0.105 * Math.pow(s, 0.8));
  SCARF_ROW_Y_PHASE.push(s * 5.0);
  SCARF_ROW_Z_BASE.push(0.09 * s);
  SCARF_ROW_Z_ENV.push(0.13 * Math.pow(s, 0.85));
  SCARF_ROW_Z_PHASE.push(s * 3.7 + 0.5);
  SCARF_ROW_T_BASE.push(0.25 + 0.5 * s);
  SCARF_ROW_T_ENV.push(0.9 * Math.pow(s, 0.7));
  SCARF_ROW_T_PHASE.push(s * 4.4 + 0.2);
  SCARF_ROW_HW.push(0.105 * (1 - 0.42 * s));
}

function updateScarf(positions: Float32Array, t: number): void {
  for (let i = 0; i < SCARF_ROWS; i++) {
    const x = SCARF_ROW_X[i]!;
    const yc = SCARF_ROW_Y_BASE[i]! + SCARF_ROW_Y_ENV[i]! * Math.sin(SCARF_ROW_Y_PHASE[i]! - t * 4.3);
    const zc = SCARF_ROW_Z_BASE[i]! + SCARF_ROW_Z_ENV[i]! * Math.sin(SCARF_ROW_Z_PHASE[i]! - t * 2.8);
    const twist = SCARF_ROW_T_BASE[i]! + SCARF_ROW_T_ENV[i]! * Math.sin(SCARF_ROW_T_PHASE[i]! - t * 3.5);
    const hw = SCARF_ROW_HW[i]!;
    const wy = Math.cos(twist) * hw;
    const wz = Math.sin(twist) * hw;
    const o = i * 6;
    positions[o] = x;
    positions[o + 1] = yc + wy;
    positions[o + 2] = zc + wz;
    positions[o + 3] = x;
    positions[o + 4] = yc - wy;
    positions[o + 5] = zc - wz;
  }
}

// ---------------------------------------------------------------------------
// Soft wake ribbons on the water plane (local y = 0, yaw 0 = heading +X)
// ---------------------------------------------------------------------------

function createWakeGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const addStrip = (
    fn: (t: number) => { x: number; zc: number; hw: number },
    steps: number,
  ): void => {
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const p = fn(i / steps);
      pos.push(p.x, 0, p.zc - p.hw, p.x, 0, p.zc + p.hw);
    }
    for (let i = 0; i < steps; i++) {
      const a = base + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, b, d, a, d, c);
    }
  };
  for (const s of [1, -1]) {
    addStrip((t) => ({
      x: 0.55 - 3.3 * t,
      zc: s * (0.7 + 0.88 * Math.pow(t, 1.08)),
      hw: 0.03 + 0.085 * t,
    }), 12);
  }
  addStrip((t) => ({
    x: -1.78 - 1.2 * t,
    zc: 0,
    hw: 0.035 + 0.16 * t * (1.15 - 0.55 * t),
  }), 8);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Rowboat assembly: hull, boatman, scarf, oars and wake
// ---------------------------------------------------------------------------

const OAR_HANDLE_LEN = 0.84;
const OAR_TIP_LEN = 1.02;
const OAR_BASE_YAW = 0.65;
const OAR_BASE_PITCH = -0.71;
const OAR_LOCK_X = -0.45;
const OAR_LOCK_Y = 0.47;
const OAR_LOCK_Z = 0.6;

interface BoatRig {
  root: THREE.Group;
  wake: THREE.Mesh;
  boatman: THREE.Group;
  scarfGeo: THREE.BufferGeometry;
  scarfPositions: Float32Array;
  nearOar: THREE.Group;
  farOar: THREE.Group;
}

function createOarGeometry(): THREE.BufferGeometry {
  const parts: PartList = [];
  const shaftLen = OAR_HANDLE_LEN + OAR_TIP_LEN;
  const shaftMid = (OAR_TIP_LEN - OAR_HANDLE_LEN) / 2;
  addCyl(parts, '#b98a55', 0.026, 0.03, shaftLen, shaftMid, 0, 0, 0, 0, -Math.PI / 2, 10);
  addCyl(parts, '#5a3a22', 0.04, 0.043, 0.22, -(OAR_HANDLE_LEN - 0.11), 0, 0, 0, 0, -Math.PI / 2, 10);
  addCyl(parts, ROPE_TAN, 0.048, 0.048, 0.11, 0, 0, 0, 0, 0, -Math.PI / 2, 10);
  addBox(parts, '#d9b37b', 0.4, 0.03, 0.2, 0.82, 0, 0, 0.013);
  addBox(parts, '#b98a55', 0.34, 0.016, 0.035, 0.82, 0.022, 0, 0.006);
  return mergedGeometry(parts, 'boat-oar');
}

function createBoat(mats: LifeMaterials): BoatRig {
  const root = new THREE.Group();
  root.name = 'rowboat';

  // --- hull ---
  const hp: PartList = [];
  pushPreColored(hp, buildHullShell(false));
  pushPreColored(hp, buildHullShell(true));
  pushPreColored(hp, buildGunwaleGeometry());
  addBox(hp, THWART_WOOD, 0.24, 0.05, 1.14, -0.42, 0.275, 0, 0.016);
  addBox(hp, THWART_WOOD, 0.24, 0.05, 1.1, 0.62, 0.29, 0, 0.016);
  addBox(hp, '#a27346', 0.44, 0.045, 0.5, 1.22, 0.36, 0, 0.018);
  addTorus(hp, ROPE_TAN, 0.09, 0.028, 1.22, 0.415, 0, Math.PI / 2, 0, 0, TAU, 7, 16);
  addTorus(hp, ROPE_TAN, 0.06, 0.026, 1.22, 0.447, 0, Math.PI / 2, 0, 0, TAU, 7, 14);
  for (const s of [1, -1]) {
    addBox(hp, '#3d3a36', 0.09, 0.035, 0.055, OAR_LOCK_X, 0.452, s * 0.585, 0.012);
    addCyl(hp, '#3d3a36', 0.02, 0.024, 0.09, OAR_LOCK_X, 0.49, s * 0.585, 0, 0, 0, 8);
  }
  const hullMesh = meshFrom(hp, mats.wood, 'boat-hull');
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // --- standing boatman (local origin at his feet) ---
  const mp: PartList = [];
  addBox(mp, SKIN_DARK, 0.24, 0.065, 0.105, -0.03, 0.035, 0.105, 0.025);
  addBox(mp, SKIN_DARK, 0.24, 0.065, 0.105, -0.03, 0.035, -0.105, 0.025);
  addLimb(mp, DHOTI, [-0.01, 0.15, 0.1], [-0.005, 0.8, 0.065], 0.092, 10);
  addLimb(mp, DHOTI, [-0.01, 0.15, -0.1], [-0.005, 0.8, -0.065], 0.092, 10);
  addBox(mp, DHOTI, 0.27, 0.26, 0.35, 0, 0.87, 0, 0.08);
  addLimb(mp, KURTA_SAFFRON, [0, 0.98, 0], [-0.015, 1.245, 0], 0.15, 14);
  addSphere(mp, KURTA_SAFFRON, 0.158, 0.004, 1.08, 0, 1.02, 0.95, 1.0, 14, 10);
  addBox(mp, '#e6d3ae', 0.014, 0.19, 0.04, -0.148, 1.17, 0, 0.006);
  for (const s of [1, -1]) {
    addLimb(mp, KURTA_SAFFRON, [0, 1.285, s * 0.15], [-0.16, 1.17, s * 0.3], 0.064, 10);
    addLimb(mp, SKIN, [-0.16, 1.17, s * 0.3], [0.075, 1.065, s * 0.205], 0.046, 10);
    addSphere(mp, SKIN, 0.052, 0.075, 1.06, s * 0.205, 1, 1, 1, 10, 8);
    addSphere(mp, SKIN, 0.028, -0.005, 1.515, s * 0.112, 0.7, 1, 0.55, 8, 6);
  }
  addLimb(mp, SKIN, [0, 1.33, 0], [-0.005, 1.43, 0], 0.06, 10);
  addSphere(mp, SKIN, 0.12, -0.01, 1.515, 0, 0.96, 1.06, 0.93, 16, 12);
  addSphere(mp, SKIN, 0.028, -0.125, 1.505, 0, 1, 1, 1, 10, 8);
  addSphere(mp, HAIR, 0.122, 0, 1.53, 0, 1.0, 0.82, 0.96, 14, 10);
  addSphere(mp, TOPI, 0.128, -0.005, 1.605, 0, 1.0, 0.64, 1.0, 16, 10);
  addCyl(mp, TOPI_BAND, 0.131, 0.133, 0.035, -0.005, 1.582, 0, 0, 0, 0, 16);
  addTorus(mp, '#c92d26', 0.13, 0.048, -0.005, 1.375, 0, Math.PI / 2, 0, 0, TAU, 8, 18);
  addSphere(mp, '#c92d26', 0.06, 0.125, 1.36, 0.04, 1, 1, 1, 10, 8);
  const manMesh = meshFrom(mp, mats.matte, 'boatman');
  manMesh.receiveShadow = true;

  const boatman = new THREE.Group();
  boatman.name = 'boatman-group';
  boatman.position.set(-1.03, -0.065, 0);
  boatman.add(manMesh);

  const scarf = createScarfGeometry();
  const scarfMesh = new THREE.Mesh(scarf.geo, mats.scarf);
  scarfMesh.name = 'boatman-scarf';
  scarfMesh.position.set(0.14, 1.365, 0.04);
  scarfMesh.frustumCulled = false;
  boatman.add(scarfMesh);
  updateScarf(scarf.positions, 0);
  root.add(boatman);

  // --- oars (pivot groups at the rowlocks) ---
  const oarGeo = createOarGeometry();
  const makeOar = (side: number): THREE.Group => {
    const group = new THREE.Group();
    group.name = 'boat-oar';
    const mesh = new THREE.Mesh(oarGeo, mats.detail);
    mesh.name = 'boat-oar-mesh';
    mesh.receiveShadow = true;
    group.add(mesh);
    group.position.set(OAR_LOCK_X, OAR_LOCK_Y, side * OAR_LOCK_Z);
    root.add(group);
    return group;
  };
  const nearOar = makeOar(1);
  const farOar = makeOar(-1);

  // --- wake (separate world-space mesh so it never tilts or bobs with the hull) ---
  const wake = new THREE.Mesh(createWakeGeometry(), mats.wake);
  wake.name = 'boat-wake';
  wake.renderOrder = 1;

  return {
    root,
    wake,
    boatman,
    scarfGeo: scarf.geo,
    scarfPositions: scarf.positions,
    nearOar,
    farOar,
  };
}

// ---------------------------------------------------------------------------
// Public builder
// ---------------------------------------------------------------------------

export function buildLife(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'bihar-ambient-life';

  const mats = createMaterials();
  const auto = createAutoRickshaw(mats);
  const bike = createBicycle(mats);
  const boat = createBoat(mats);

  const birdMesh = new THREE.InstancedMesh(createBirdGeometry(), mats.bird, FLOCK.length);
  birdMesh.name = 'gliding-birds';
  birdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  birdMesh.frustumCulled = false;
  birdMesh.castShadow = false;
  birdMesh.receiveShadow = false;

  root.add(auto, bike.root, birdMesh, boat.root, boat.wake);
  parent.add(root);

  // Timing (seconds) and fade margins (normalised path fraction).
  const AUTO_PERIOD = 17.0;
  const AUTO_START = 0.1;
  const BIKE_PERIOD = 21.5;
  const BIKE_START = 0.6;
  const BOAT_PERIOD = 34.0;
  const BOAT_START = 0.22;
  const VEHICLE_FADE = 3.2 / PATH_LENGTH;
  const BOAT_FADE = 2.7 / BOAT_RANGE;

  const birdDummy = new THREE.Object3D();
  const birdInstanceMatrix = birdMesh.instanceMatrix;
  const scarfPositionAttr = boat.scarfGeo.getAttribute('position') as THREE.BufferAttribute;

  const update = (timeSeconds: number): void => {
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;

    // ---- Auto-rickshaw: far lane (z = 0.4), heading +X from -33 to 31 ----
    const autoU = wrap01(t / AUTO_PERIOD + AUTO_START);
    const autoFade = edgeFade(autoU, VEHICLE_FADE);
    auto.position.set(
      PATH_MIN_X + autoU * PATH_LENGTH,
      -0.011 + 0.007 * Math.sin(t * 7.7) + 0.004 * Math.sin(t * 12.3 + 0.9),
      AUTO_LANE_Z,
    );
    auto.rotation.set(
      0.006 * Math.sin(t * 5.1 + 0.8),
      0.006 * Math.sin(t * 0.9 + 0.3),
      0.004 * Math.sin(t * 4.3),
    );
    auto.scale.setScalar(Math.max(autoFade, 1e-4));
    auto.visible = autoFade > 0.002;

    // ---- Cyclist: near lane (z = 1.6), heading -X (root yaw = PI) ----
    const bikeU = wrap01(t / BIKE_PERIOD + BIKE_START);
    const bikeFade = edgeFade(bikeU, VEHICLE_FADE);
    const bikeTravel = bikeU * PATH_LENGTH;
    const wheelAngle = -bikeTravel / BIKE_WHEEL_RADIUS;
    const crank = (bikeTravel / 1.6) * TAU;
    bike.root.position.set(
      PATH_MAX_X - bikeTravel,
      -0.002 + 0.002 * Math.sin(t * 8.3),
      BIKE_LANE_Z,
    );
    bike.root.rotation.set(
      0.014 * Math.sin(crank),
      Math.PI + 0.014 * Math.sin(t * 0.55 + 1.0),
      0.022 + 0.02 * Math.sin(t * 1.3 + 0.4),
    );
    bike.root.scale.setScalar(Math.max(bikeFade, 1e-4));
    bike.root.visible = bikeFade > 0.002;
    bike.rearWheel.rotation.z = wheelAngle;
    bike.frontWheel.rotation.z = wheelAngle;
    bike.nearLeg.rotation.z = 0.06 + 0.36 * Math.sin(crank);
    bike.farLeg.rotation.z = 0.06 + 0.36 * Math.sin(crank + Math.PI);

    // ---- Five dark birds gliding in a loose formation around y = 16 ----
    const cx = -0.8 + 1.6 * Math.sin(t * 0.043 + 0.4);
    const cz = 1.0 + 0.7 * Math.sin(t * 0.031 + 1.1);
    for (let i = 0; i < FLOCK.length; i++) {
      const spec = FLOCK[i]!;
      const theta = t * FLOCK_OMEGA + spec.phase;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const x = cx + spec.rx * ct;
      const z = cz + spec.rz * st;
      const y = FLOCK_BASE_Y + spec.yOff + 0.28 * Math.sin(2 * theta + spec.ph2) + 0.1 * Math.sin(t * 0.5 + spec.ph2);
      const vx = -spec.rx * FLOCK_OMEGA * st;
      const vz = spec.rz * FLOCK_OMEGA * ct;
      const yaw = Math.atan2(-vz, vx);
      const pitch = 0.05 * Math.cos(2 * theta + spec.ph2);
      const roll = 0.21 + spec.rollAmp * Math.sin(2 * theta + spec.ph2) + 0.06 * Math.sin(t * 0.37 + spec.ph2);
      birdDummy.position.set(x, y, z);
      birdDummy.rotation.set(pitch, yaw, roll, 'YXZ');
      birdDummy.scale.setScalar(spec.scale * (1 + 0.02 * Math.sin(t * 0.9 + spec.ph2)));
      birdDummy.updateMatrix();
      birdMesh.setMatrixAt(i, birdDummy.matrix);
    }
    birdInstanceMatrix.needsUpdate = true;

    // ---- Rowboat with boatman in a red scarf: y = -0.55, z = 33, x -26..22 ----
    const boatU = wrap01(t / BOAT_PERIOD + BOAT_START);
    const boatFade = edgeFade(boatU, BOAT_FADE);
    const boatX = BOAT_MIN_X + boatU * BOAT_RANGE;
    const phase = t * 1.55 + 0.35;
    const bobPhase = Math.sin(t * 1.7);
    const bob = 0.022 * bobPhase + 0.008 * Math.sin(t * 2.9 + 0.8);
    const yaw = 0.012 * Math.sin(t * 0.6) + 0.006 * Math.sin(t * 1.7 + 1.0);
    const pitchBoat = 0.012 * Math.sin(t * 1.3 + 0.5) + 0.004 * Math.sin(phase * 2);
    const rollBoat = 0.02 * Math.sin(t * 1.1 + 0.3) - 0.012 * Math.cos(phase);
    const boatScale = Math.max(boatFade, 1e-4);
    boat.root.position.set(boatX, WATER_Y + bob, BOAT_Z);
    boat.root.rotation.set(rollBoat, yaw, pitchBoat, 'YXZ');
    boat.root.scale.setScalar(boatScale);
    boat.root.visible = boatFade > 0.002;

    // Standing boatman leans into each stroke; scarf tail flutters behind.
    boat.boatman.rotation.set(0.012 * Math.sin(phase), 0, -0.075 * Math.cos(phase) + 0.018 * bobPhase);
    updateScarf(boat.scarfPositions, t);
    scarfPositionAttr.needsUpdate = true;

    // Oars sweep toward the bow on the drive, then lift and feather on recovery.
    const sweep = 0.25 * Math.sin(phase);
    const lift = 0.24 * Math.max(0, -Math.cos(phase));
    const oarPitch = OAR_BASE_PITCH + lift;
    const steer = OAR_BASE_YAW - sweep;
    boat.nearOar.rotation.set(0, -steer, oarPitch);
    boat.farOar.rotation.set(0, steer, oarPitch);

    // Wake lies flat on the river plane, independent of hull bobbing.
    boat.wake.position.set(boatX, WATER_Y + 0.018, BOAT_Z);
    boat.wake.rotation.set(0, yaw, 0);
    boat.wake.scale.set(boatScale, 1, boatScale);
    boat.wake.visible = boatFade > 0.002;
  };

  update(0);
  return update;
}
