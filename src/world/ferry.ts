import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WATER_Y = -0.55;
const HULL_LENGTH = 8.0;
const HULL_BEAM = 2.86;
const HULL_DRAFT = 0.28; // extends slightly below WATER_Y
const HULL_FREEBOARD = 0.96; // above WATER_Y

const PAL = {
  cream: 0xf6ead4,
  creamWarm: 0xeedcc0,
  vermilion: 0xd9382a,
  vermilionDark: 0xa8261d,
  teal: 0x166b70,
  tealDark: 0x0e464a,
  tealBright: 0x3ea6a0,
  woodDeck: 0x7e4628,
  woodDark: 0x4b2817,
  brass: 0xe4a928,
  rubber: 0x222024,
  iron: 0x30363b,
  white: 0xfcf8ef,
  flame: 0xffe484,
  flameCore: 0xfffce6,
  windowGlow: 0xffd27a,
  portRed: 0xff4a3d,
  stbdGreen: 0x4be096,
  foam: 0xf2f7f5,
  saffron: 0xf28c28,
} as const;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D canvas context');
  return [c, ctx];
}

function createDeckTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#7e4628';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 16; i++) {
    const y = i * 8;
    ctx.fillStyle = i % 2 === 0 ? '#8a4e2e' : '#743f23';
    ctx.fillRect(0, y + 1, 256, 6);
    ctx.fillStyle = '#422214';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNameplateTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 48);
  ctx.fillStyle = '#0e464a';
  ctx.fillRect(0, 0, 256, 48);
  ctx.strokeStyle = '#e4a928';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 42);
  ctx.fillStyle = '#fcf6e8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GANGA RANI', 128, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWakeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  // Soft V-wake fading aft (-X)
  const g1 = ctx.createLinearGradient(256, 64, 0, 64);
  g1.addColorStop(0, 'rgba(242, 249, 248, 0.58)');
  g1.addColorStop(0.45, 'rgba(210, 236, 235, 0.28)');
  g1.addColorStop(1, 'rgba(210, 236, 235, 0.0)');
  ctx.fillStyle = g1;

  ctx.beginPath();
  ctx.moveTo(250, 46);
  ctx.quadraticCurveTo(130, 22, 6, 4);
  ctx.lineTo(14, 24);
  ctx.quadraticCurveTo(135, 42, 250, 56);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(250, 82);
  ctx.quadraticCurveTo(130, 106, 6, 124);
  ctx.lineTo(14, 104);
  ctx.quadraticCurveTo(135, 86, 250, 72);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes['normal']) g.computeVertexNormals();
  if (!g.attributes['uv']) {
    const n = (g.attributes['position'] as THREE.BufferAttribute).count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  }
  raw.dispose();
  return g;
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

class FerryBatcher {
  private buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }
  >();

  add(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrix?: THREE.Matrix4,
    cast = true,
    receive = true,
  ): void {
    const g = normalizeGeo(geo);
    if (matrix) g.applyMatrix4(matrix);
    let b = this.buckets.get(mat);
    if (!b) {
      b = { geos: [], cast, receive };
      this.buckets.set(mat, b);
    }
    b.geos.push(g);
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
 * Computes half-beam width at normalized x in [-1, 1] (+1 = pointed bow, -1 = rounded stern).
 */
function hullHalfBeam(xn: number): number {
  if (xn >= 0) {
    // Graceful tapered river ferry bow
    return HULL_BEAM * 0.5 * Math.pow(Math.max(0, 1 - Math.pow(xn, 2.15)), 0.62);
  }
  // Fuller rounded stern
  return HULL_BEAM * 0.5 * Math.pow(Math.max(0, 1 - Math.pow(-xn, 3.0)), 0.45);
}

/**
 * Creates a solid closed 3D ferry hull slab extruded vertically with tapered bow & rounded stern.
 */
function createHullSectionGeometry(
  bottomY: number,
  topY: number,
  scaleX = 1,
  scaleZ = 1,
  bottomInset = 0,
): THREE.BufferGeometry {
  const segs = 22;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const xn = t * 2 - 1;
    const z = hullHalfBeam(xn) * scaleZ;
    pts.push(new THREE.Vector2(xn * HULL_LENGTH * 0.5 * scaleX, z));
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const xn = t * 2 - 1;
    const z = -hullHalfBeam(xn) * scaleZ;
    pts.push(new THREE.Vector2(xn * HULL_LENGTH * 0.5 * scaleX, z));
  }

  const shape = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: topY - bottomY,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: bottomInset > 0 ? 0.03 : 0.025,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, bottomY, 0);

  // Subtle inward chine taper near the lower waterline
  if (bottomInset > 0) {
    const pos = geo.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const frac = 1 - THREE.MathUtils.clamp((y - bottomY) / Math.max(0.01, topY - bottomY), 0, 1);
      pos.setZ(i, pos.getZ(i) * (1 - bottomInset * frac));
      pos.setX(i, pos.getX(i) * (1 - bottomInset * 0.25 * frac));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a vivid vermilion & ivory striped circular life ring mounted flush against a railing.
 */
function addLifeRing(
  b: FerryBatcher,
  redMat: THREE.Material,
  whiteMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0,
): void {
  const torus = new THREE.TorusGeometry(0.24, 0.068, 8, 16);
  b.add(torus, redMat, mat4(x, y, z, 0, rotY, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const band = new THREE.TorusGeometry(0.24, 0.074, 6, 4, 0.34);
    band.rotateZ(a - 0.17);
    b.add(band, whiteMat, mat4(x, y, z, 0, rotY, 0));
  }
}

/**
 * Builds an Indian miniature double-decker river ferry ("Ganga Rani") floating at water y = -0.55.
 * Length 8 units, cream / vermilion / teal palette with warm emissive lamps, glowing windows,
 * wheelhouse, smokestack with rising puffs, life rings, fluttering pennant & soft wake.
 * Glides gently back & forth along local x in [-13, 13] with smooth turnaround turns.
 */
export function buildFerry(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'ganga-ferry-root';
  parent.add(root);

  const boat = new THREE.Group();
  boat.name = 'ganga-ferry-vessel';
  root.add(boat);

  const deckTex = createDeckTexture();
  const plateTex = createNameplateTexture();
  const wakeTex = createWakeTexture();

  // Materials (compact set => low draw calls)
  const creamMat = new THREE.MeshStandardMaterial({ color: PAL.cream, roughness: 0.68, metalness: 0.04 });
  const vermilionMat = new THREE.MeshStandardMaterial({ color: PAL.vermilion, roughness: 0.56, metalness: 0.08 });
  const tealMat = new THREE.MeshStandardMaterial({ color: PAL.teal, roughness: 0.52, metalness: 0.12 });
  const tealDarkMat = new THREE.MeshStandardMaterial({ color: PAL.tealDark, roughness: 0.62, metalness: 0.12 });
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.84, metalness: 0.02 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: PAL.woodDark, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: PAL.brass, roughness: 0.28, metalness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: PAL.iron, roughness: 0.52, metalness: 0.62 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: PAL.rubber, roughness: 0.9 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: PAL.white, roughness: 0.72 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: PAL.windowGlow,
    emissive: PAL.windowGlow,
    emissiveIntensity: 1.04,
    roughness: 0.25,
    toneMapped: false,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: PAL.flameCore,
    emissive: PAL.flame,
    emissiveIntensity: 1.08,
    roughness: 0.2,
    toneMapped: false,
  });
  const portLightMat = new THREE.MeshStandardMaterial({
    color: PAL.portRed,
    emissive: PAL.portRed,
    emissiveIntensity: 1.06,
    toneMapped: false,
  });
  const stbdLightMat = new THREE.MeshStandardMaterial({
    color: PAL.stbdGreen,
    emissive: PAL.stbdGreen,
    emissiveIntensity: 1.06,
    toneMapped: false,
  });
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.55 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: PAL.saffron,
    emissive: PAL.vermilionDark,
    emissiveIntensity: 0.18,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: PAL.foam,
    emissive: 0xffe4b8,
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.34,
    roughness: 0.95,
    depthWrite: false,
  });

  const b = new FerryBatcher();

  // --- 1. Hull (keel just below waterline -> cream topsides -> vermilion & teal trim) ---
  const keelY = -HULL_DRAFT; // relative to WATER_Y = 0 inside boatGroup
  b.add(createHullSectionGeometry(keelY, 0.24, 1.0, 1.0, 0.14), tealDarkMat);
  b.add(createHullSectionGeometry(0.24, 0.42, 1.01, 1.01, 0), vermilionMat);
  b.add(createHullSectionGeometry(0.42, HULL_FREEBOARD, 1.0, 1.0, 0), creamMat);
  // Teal & vermilion gunwale rub rails
  b.add(createHullSectionGeometry(HULL_FREEBOARD - 0.08, HULL_FREEBOARD + 0.06, 1.018, 1.02, 0), tealMat);
  // Planked timber lower deck inset
  b.add(createHullSectionGeometry(HULL_FREEBOARD + 0.03, HULL_FREEBOARD + 0.09, 0.94, 0.92, 0), deckMat);

  const deckY = HULL_FREEBOARD + 0.09; // ~1.05 above water

  // Rubber tire fenders slung along port & starboard flanks
  for (const side of [-1, 1]) {
    for (const fx of [-2.4, -0.8, 0.8, 2.0]) {
      const fz = side * (hullHalfBeam(fx / (HULL_LENGTH * 0.5)) + 0.08);
      const tire = new THREE.TorusGeometry(0.2, 0.075, 6, 10);
      b.add(tire, rubberMat, mat4(fx, 0.46, fz, 0, 0, 0));
    }
  }
  // Bow anchor bollard & brass cleats
  b.cyl(0.085, 0.105, 0.34, 8, 3.25, deckY + 0.17, 0, ironMat);
  b.cyl(0.115, 0.115, 0.07, 8, 3.25, deckY + 0.34, 0, brassMat);
  b.cyl(0.06, 0.075, 0.24, 7, -3.25, deckY + 0.12, 0.65, brassMat);
  b.cyl(0.06, 0.075, 0.24, 7, -3.25, deckY + 0.12, -0.65, brassMat);

  // --- 2. Lower Passenger Cabin (deckY .. deckY + 1.48) ---
  const cabX = -0.35;
  const cabL = 4.9;
  const cabW = 2.18;
  const cabH = 1.46;
  const cabMidY = deckY + cabH * 0.5;
  b.box(cabL, cabH, cabW, cabX, cabMidY, 0, creamMat);
  // Vermilion lower dado skirt & teal upper fascia trim
  b.box(cabL + 0.05, 0.44, cabW + 0.05, cabX, deckY + 0.22, 0, vermilionMat);
  b.box(cabL + 0.08, 0.16, cabW + 0.08, cabX, deckY + cabH - 0.08, 0, tealMat);

  // Warm glowing side passenger windows framed in teal
  for (const side of [-1, 1]) {
    const wz = side * (cabW * 0.5 + 0.03);
    for (let i = 0; i < 5; i++) {
      const wx = cabX - 1.75 + i * 0.88;
      b.box(0.62, 0.58, 0.06, wx, deckY + 0.88, wz, tealDarkMat);
      b.box(0.5, 0.46, 0.075, wx, deckY + 0.88, wz, windowMat, 0, 0, 0, false, false);
    }
    // Lower cabin life rings on cabin bow flank
    addLifeRing(b, vermilionMat, whiteMat, cabX + cabL * 0.5 - 0.48, deckY + 0.88, side * (cabW * 0.5 + 0.1), 0);
  }
  // Aft boarding doorway framed in teal
  b.box(0.1, 1.08, 0.92, cabX - cabL * 0.5 - 0.02, deckY + 0.54, 0, tealDarkMat);
  b.box(0.11, 0.92, 0.72, cabX - cabL * 0.5 - 0.025, deckY + 0.54, 0, windowMat, 0, 0, 0, false, false);

  // Painted GANGA RANI nameboards on both flanks
  for (const side of [-1, 1]) {
    b.box(1.68, 0.3, 0.04, cabX, deckY + cabH + 0.02, side * (cabW * 0.5 + 0.18), plateMat);
  }

  // Twin side external ladders/stairways up to upper deck at stern
  for (const side of [-1, 1]) {
    const sz = side * 0.86;
    b.box(1.35, 0.09, 0.38, cabX - cabL * 0.5 - 0.46, deckY + 0.76, sz, tealMat, 0, 0, 0.78);
    b.cyl(0.024, 0.024, 1.48, 5, cabX - cabL * 0.5 - 0.46, deckY + 1.08, sz + side * 0.16, brassMat, 0, 0, 0.78);
  }

  // --- 3. Upper Open-Air Promenade Deck (deckY + 1.48) ---
  const upY = deckY + cabH + 0.06;
  const upL = 5.45;
  const upW = 2.48;
  b.box(upL, 0.12, upW, cabX + 0.12, upY, 0, creamMat);
  b.box(upL - 0.16, 0.05, upW - 0.16, cabX + 0.12, upY + 0.065, 0, deckMat);
  // Teal perimeter deck fascia edge
  b.box(upL + 0.08, 0.1, upW + 0.08, cabX + 0.12, upY + 0.01, 0, tealMat);

  // Wrap-around teal & cream railing + stanchions + life rings
  const railH = 0.52;
  const railTopY = upY + 0.08 + railH;
  const rxMin = cabX + 0.12 - upL * 0.5 + 0.06;
  const rxMax = cabX + 0.12 + upL * 0.5 - 0.06;
  const rzAbs = upW * 0.5 - 0.06;

  // Top & mid rails
  for (const side of [-1, 1]) {
    b.box(upL - 0.12, 0.06, 0.06, cabX + 0.12, railTopY, side * rzAbs, whiteMat);
    b.box(upL - 0.12, 0.04, 0.045, cabX + 0.12, railTopY - 0.24, side * rzAbs, tealMat);
    for (let i = 0; i <= 6; i++) {
      const sx = THREE.MathUtils.lerp(rxMin, rxMax, i / 6);
      b.cyl(0.025, 0.025, railH, 5, sx, upY + 0.08 + railH * 0.5, side * rzAbs, tealDarkMat);
    }
    // Iconic vermilion & white life rings mounted along upper railing!
    addLifeRing(b, vermilionMat, whiteMat, cabX - 1.35, upY + 0.36, side * (rzAbs + 0.08), 0);
    addLifeRing(b, vermilionMat, whiteMat, cabX + 1.15, upY + 0.36, side * (rzAbs + 0.08), 0);
  }
  for (const ex of [rxMin, rxMax]) {
    b.box(0.06, 0.06, upW - 0.12, ex, railTopY, 0, whiteMat);
    b.box(0.045, 0.04, upW - 0.12, ex, railTopY - 0.24, 0, tealMat);
  }

  // Wooden benches on aft open upper deck
  for (const side of [-1, 1]) {
    for (const bx of [-2.15, -1.35, -0.55]) {
      b.box(0.42, 0.07, 0.72, bx, upY + 0.32, side * 0.68, woodDarkMat);
      b.box(0.07, 0.26, 0.72, bx - 0.17, upY + 0.45, side * 0.68, woodDarkMat);
    }
  }

  // Curved vermilion-and-cream striped upper awning canopy over passenger promenade
  const canY = upY + 1.38;
  const canL = 3.55;
  const canX = cabX - 0.78;
  for (const sx of [-1.55, -0.45, 0.68]) {
    for (const side of [-1, 1]) {
      b.cyl(0.032, 0.036, 1.3, 6, canX + sx, upY + 0.72, side * (rzAbs - 0.04), tealMat);
    }
  }
  // Slightly arched roof canopy slats alternating vermilion & cream
  for (let s = 0; s < 5; s++) {
    const f = (s / 4) * 2 - 1;
    const z = f * (upW * 0.44);
    const archY = canY + (1 - f * f) * 0.18;
    b.box(canL, 0.075, upW * 0.24, canX, archY, z, s % 2 === 0 ? vermilionMat : creamMat, f * -0.14);
  }
  // Hanging glowing brass promenade lamps under awning eaves
  for (const side of [-1, 1]) {
    for (const lx of [-1.25, 0.05, 1.25]) {
      b.add(
        new THREE.SphereGeometry(0.085, 7, 5),
        lampMat,
        mat4(canX + lx, canY - 0.08, side * (upW * 0.46)),
        false,
        false,
      );
    }
  }

  // --- 4. Forward Raised Wheelhouse / Bridge ---
  const whX = 1.55;
  const whL = 1.65;
  const whW = 1.72;
  const whH = 1.32;
  const whY = upY + 0.08 + whH * 0.5;
  b.box(whL, whH, whW, whX, whY, 0, creamMat);
  b.box(whL + 0.05, 0.36, whW + 0.05, whX, upY + 0.26, 0, tealMat);
  // Warm wrap-around bridge windows
  b.box(0.08, 0.52, whW - 0.28, whX + whL * 0.5 + 0.01, whY + 0.18, 0, windowMat, 0, 0, 0, false, false);
  for (const side of [-1, 1]) {
    b.box(whL - 0.36, 0.5, 0.08, whX + 0.05, whY + 0.18, side * (whW * 0.5 + 0.01), windowMat, 0, 0, 0, false, false);
  }
  // Overhanging rounded wheelhouse roof brow in vermilion + teal
  const whRoofY = upY + 0.08 + whH;
  b.box(whL + 0.42, 0.12, whW + 0.36, whX + 0.08, whRoofY + 0.05, 0, vermilionMat);
  b.box(whL + 0.22, 0.08, whW + 0.18, whX + 0.06, whRoofY + 0.13, 0, creamMat);

  // Port (red) & Starboard (green) navigation lamps flanking wheelhouse brow
  b.add(new THREE.SphereGeometry(0.085, 7, 5), portLightMat, mat4(whX + 0.3, whRoofY + 0.16, -(whW * 0.5 + 0.16)), false, false);
  b.add(new THREE.SphereGeometry(0.085, 7, 5), stbdLightMat, mat4(whX + 0.3, whRoofY + 0.16, whW * 0.5 + 0.16), false, false);

  // Twin brass rooftop horn trumpets
  for (const hz of [-0.28, 0.28]) {
    b.cyl(0.075, 0.032, 0.34, 8, whX + 0.35, whRoofY + 0.28, hz, brassMat, 0, 0, -Math.PI * 0.5);
  }

  // --- 5. Smokestack Funnel (cream with vermilion & teal bands) ---
  const funX = -0.35;
  const funBaseY = canY + 0.12;
  b.cyl(0.32, 0.38, 1.05, 12, funX, funBaseY + 0.52, 0, creamMat, 0, 0, 0.08);
  b.cyl(0.34, 0.35, 0.26, 12, funX - 0.02, funBaseY + 0.72, 0, vermilionMat, 0, 0, 0.08);
  b.cyl(0.33, 0.34, 0.14, 12, funX - 0.04, funBaseY + 0.98, 0, tealDarkMat, 0, 0, 0.08);

  // --- 6. Forward Navigation Mast & Masthead Lantern ---
  const mastX = whX + 0.08;
  const mastTopY = whRoofY + 1.95;
  b.cyl(0.03, 0.052, 1.85, 7, mastX, whRoofY + 1.02, 0, brassMat);
  // Cross-yardarm
  b.cyl(0.022, 0.022, 1.12, 6, mastX, whRoofY + 1.48, 0, ironMat, Math.PI * 0.5, 0, 0);
  // Glowing amber masthead lantern
  b.add(new THREE.SphereGeometry(0.11, 8, 6), lampMat, mat4(mastX, mastTopY + 0.06, 0), false, false);
  // Warm bow & stern deck lantern globes
  b.add(new THREE.SphereGeometry(0.11, 8, 6), lampMat, mat4(3.48, deckY + 0.62, 0), false, false);
  b.cyl(0.026, 0.032, 0.56, 6, 3.48, deckY + 0.3, 0, brassMat);
  b.add(new THREE.SphereGeometry(0.1, 8, 6), lampMat, mat4(-3.45, deckY + 0.58, 0), false, false);
  b.cyl(0.026, 0.032, 0.52, 6, -3.45, deckY + 0.28, 0, brassMat);

  // Flush all static merged geometry inside `boat`
  b.flush(boat, 'ferry');

  // --- 7. Animated Saffron Triangular Pennant at Masthead ---
  const flagGeo = new THREE.PlaneGeometry(0.95, 0.38, 8, 2);
  const fPos = flagGeo.attributes['position'] as THREE.BufferAttribute;
  const fBaseX = new Float32Array(fPos.count);
  const fBaseY = new Float32Array(fPos.count);
  for (let i = 0; i < fPos.count; i++) {
    const u = (fPos.getX(i) + 0.475) / 0.95; // 0 at mast -> 1 at tip
    const x = -u * 0.95; // trail aft (-X)
    const y = fPos.getY(i) * (1 - u * 0.85);
    fPos.setXYZ(i, x, y, 0);
    fBaseX[i] = x;
    fBaseY[i] = y;
  }
  flagGeo.computeVertexNormals();
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.name = 'ferry-pennant';
  flagMesh.position.set(mastX, mastTopY - 0.14, 0);
  boat.add(flagMesh);

  // --- 8. Subtle Trailing V-Wake Foam Plane ---
  const wakeMat = new THREE.MeshStandardMaterial({
    map: wakeTex,
    color: PAL.foam,
    emissive: 0xd0e8e6,
    emissiveIntensity: 0.18,
    transparent: true,
    opacity: 0.58,
    roughness: 0.4,
    depthWrite: false,
  });
  const wakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.8), wakeMat);
  wakeMesh.name = 'ferry-wake';
  wakeMesh.rotation.x = -Math.PI * 0.5;
  wakeMesh.position.set(-5.8, 0.025, 0);
  boat.add(wakeMesh);

  // --- 9. Gentle Rising Smokestack Puffs (InstancedMesh) ---
  const puffCount = 6;
  const puffGeo = new THREE.SphereGeometry(0.18, 7, 6);
  const puffIm = new THREE.InstancedMesh(puffGeo, smokeMat, puffCount);
  puffIm.name = 'ferry-smoke-puffs';
  puffIm.castShadow = false;
  puffIm.receiveShadow = false;
  boat.add(puffIm);

  const _m = new THREE.Matrix4();
  const _pp = new THREE.Vector3();
  const _pq = new THREE.Quaternion();
  const _ps = new THREE.Vector3();

  // Gentle elongated patrol oval keeping the 8-unit ferry strictly inside local x in [-13, 13]
  const pathX = (angle: number) => Math.sin(angle) * 8.6;
  const pathZ = (angle: number) => Math.sin(angle * 2) * 1.15;

  const animate = (t: number): void => {
    const omega = 0.22;
    const theta = t * omega;
    const dt = 0.04;
    const x = pathX(theta);
    const z = pathZ(theta);
    const nx = pathX(theta + dt);
    const nz = pathZ(theta + dt);

    const heading = Math.atan2(-(nz - z), nx - x);
    boat.position.set(x, WATER_Y + Math.sin(t * 1.65) * 0.032, z);
    boat.rotation.y = heading;
    boat.rotation.z = Math.sin(t * 1.15) * 0.018;
    boat.rotation.x = Math.cos(t * 1.35 + 0.6) * 0.026;

    // Gentle breeze ripple on masthead pennant
    const pos = flagGeo.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const bx = fBaseX[i]!;
      const by = fBaseY[i]!;
      const u = Math.abs(bx) / 0.95;
      pos.setZ(i, Math.sin(t * 4.8 - u * 5.2) * 0.11 * u);
      pos.setY(i, by + Math.sin(t * 3.1 - u * 3.4) * 0.025 * u);
    }
    pos.needsUpdate = true;
    flagGeo.computeVertexNormals();

    // Subtle wake breathing
    wakeMat.opacity = 0.48 + Math.sin(t * 2.2) * 0.08;

    // Rising trailing steam puffs from the funnel
    for (let i = 0; i < puffCount; i++) {
      const cyc = (t * 0.45 + i / puffCount) % 1;
      _pp.set(
        funX - 0.05 - cyc * 1.9,
        funBaseY + 1.08 + cyc * 1.55,
        Math.sin(t * 1.7 + i * 1.3) * 0.12 * cyc,
      );
      const sc = Math.sin(cyc * Math.PI) * (0.75 + cyc * 1.85);
      _ps.setScalar(Math.max(0.01, sc));
      _m.compose(_pp, _pq, _ps);
      puffIm.setMatrixAt(i, _m);
    }
    puffIm.instanceMatrix.needsUpdate = true;
  };

  animate(0);
  return animate;
}
