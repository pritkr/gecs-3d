import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Indian Railways 63385 Kiul -> Sheikhpura -> Nawadah -> Gaya Electric MEMU Local.
 * Livery matched to authentic Eastern/East Central Railway MEMU references (incl. shkigtwo.png):
 *  - Lower royal-blue skirt with subtle track-dust weathering
 *  - Cream / pale-yellow body sides with crimson & cerulean stripes
 *  - Vivid warning-yellow Driving Motor Coach (DMC) cab ends with red/blue V-chevron bumper
 *  - Readable destination boards: "63385 · गया / GAYA" (no clock times)
 *  - Detailed 2-axle bogies, flanged steel wheels, underframe equipment, recessed barred windows,
 *    subtle passenger silhouettes, sliding passenger doors, corrugated roof & diamond pantograph.
 *
 * Local frame: centered on x=0, z=0, wheels bottom y=0, total length ~17.4, width 1.36.
 * Cab nose heading -X (West toward Nawadah / Gaya).
 */

const CAR_W = 1.34;
const WHEEL_R = 0.16;
const FLOOR_Y = 0.36;
const BODY_H = 1.46;
const ROOF_TOP_Y = FLOOR_Y + BODY_H + 0.14; // ~1.96
const PANTO_TOP_Y = 3.59; // railTop 0.26 + 3.59 = 3.85 (meets OHE contact wire)

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('gayaLocal: 2D canvas unavailable');
  return [c, ctx];
}

function createSideLiveryTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  // Upper cream-ivory body
  ctx.fillStyle = '#f2e6c0';
  ctx.fillRect(0, 0, 512, 160);
  // Roof gutter trim
  ctx.fillStyle = '#8b949c';
  ctx.fillRect(0, 0, 512, 10);
  // Cerulean upper stripe
  ctx.fillStyle = '#1d6ab5';
  ctx.fillRect(0, 10, 512, 16);
  // Cream window band
  ctx.fillStyle = '#f4e9c8';
  ctx.fillRect(0, 26, 512, 66);
  // Bold crimson/vermilion waist band
  ctx.fillStyle = '#c82d26';
  ctx.fillRect(0, 92, 512, 14);
  // Bright yellow accent pinstripe
  ctx.fillStyle = '#f0bc24';
  ctx.fillRect(0, 106, 512, 6);
  // Deep royal-blue lower skirt
  ctx.fillStyle = '#1b4b8c';
  ctx.fillRect(0, 112, 512, 48);

  // Subtle weathered dust gradient along bottom skirt edge
  const dust = ctx.createLinearGradient(0, 128, 0, 160);
  dust.addColorStop(0, 'rgba(130, 104, 72, 0)');
  dust.addColorStop(1, 'rgba(116, 88, 60, 0.42)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 128, 512, 32);

  // 2 dark sliding door pockets with chrome split line
  for (const dx of [108, 354]) {
    ctx.fillStyle = '#25394c';
    ctx.fillRect(dx, 26, 48, 126);
    ctx.strokeStyle = '#c5cdd4';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx + 1, 27, 46, 124);
    ctx.beginPath();
    ctx.moveTo(dx + 24, 27);
    ctx.lineTo(dx + 24, 151);
    ctx.stroke();
    // Tiny door windows
    ctx.fillStyle = '#334e63';
    ctx.fillRect(dx + 6, 36, 13, 34);
    ctx.fillRect(dx + 29, 36, 13, 34);
  }

  // Recessed passenger windows with vertical steel safety bars & subtle silhouettes
  const winXs = [18, 60, 174, 218, 262, 306, 420, 462];
  for (let i = 0; i < winXs.length; i++) {
    const wx = winXs[i]!;
    ctx.fillStyle = '#233847';
    ctx.fillRect(wx, 34, 34, 42);
    // Warm subtle passenger interior glow + dark head silhouette
    ctx.fillStyle = 'rgba(255, 212, 136, 0.34)';
    ctx.fillRect(wx + 2, 36, 30, 38);
    if (i % 2 === 0 || i === 5) {
      ctx.fillStyle = '#1b2026';
      ctx.beginPath();
      ctx.arc(wx + 12 + (i % 3) * 4, 54, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(wx + 6 + (i % 3) * 4, 60, 12, 16);
    }
    // Classic MEMU vertical steel safety bars
    ctx.fillStyle = '#b9c4cc';
    ctx.fillRect(wx + 10, 34, 2, 42);
    ctx.fillRect(wx + 22, 34, 2, 42);
    ctx.strokeStyle = '#9aa6b0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx, 34, 34, 42);
  }

  // Tiny authentic stenciled "63385" near skirt edge
  ctx.fillStyle = '#f2e8cc';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('63385', 256, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Iconic yellow MEMU cab face with red & blue V-chevron nose stripe (shkigtwo.png!). */
function createCabFrontTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 280);
  // Vivid warning-yellow front panel
  ctx.fillStyle = '#f2be26';
  ctx.fillRect(0, 0, 256, 280);

  // Subtle top destination brow
  ctx.fillStyle = '#1d1c1a';
  ctx.fillRect(28, 12, 200, 38);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('63385 गया GAYA', 128, 31);

  // Twin recessed cab windshields with protective steel mesh grille
  for (const wx of [26, 146]) {
    ctx.fillStyle = '#1b2b36';
    ctx.fillRect(wx, 68, 84, 64);
    ctx.strokeStyle = '#2d2d30';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, 68, 84, 64);
    // Mesh bars
    ctx.strokeStyle = 'rgba(200, 206, 212, 0.55)';
    ctx.lineWidth = 1.5;
    for (let y = 80; y < 132; y += 10) {
      ctx.beginPath();
      ctx.moveTo(wx, y);
      ctx.lineTo(wx + 84, y);
      ctx.stroke();
    }
  }

  // Iconic bold Red & Royal-Blue V-chevron lower bumper stripes
  ctx.fillStyle = '#c82d26';
  ctx.beginPath();
  ctx.moveTo(0, 152);
  ctx.lineTo(128, 224);
  ctx.lineTo(256, 152);
  ctx.lineTo(256, 198);
  ctx.lineTo(128, 270);
  ctx.lineTo(0, 198);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1b4b8c';
  ctx.beginPath();
  ctx.moveTo(0, 198);
  ctx.lineTo(128, 270);
  ctx.lineTo(256, 198);
  ctx.lineTo(256, 280);
  ctx.lineTo(0, 280);
  ctx.closePath();
  ctx.fill();

  // Center unit number plate
  ctx.fillStyle = '#f8f2e0';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('63385', 128, 252);

  // Subtle grime near lower buffer beam
  const dust = ctx.createLinearGradient(0, 240, 0, 280);
  dust.addColorStop(0, 'rgba(60,44,30,0)');
  dust.addColorStop(1, 'rgba(60,44,30,0.36)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 240, 256, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Readable side destination board texture: "63385 · गया / GAYA" (no fixed clock times). */
function createDestBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 96);
  ctx.fillStyle = '#f7e58b';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 90);
  ctx.fillStyle = '#b62420';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('63385', 22, 48);
  ctx.fillStyle = '#1a1917';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('गया  /  GAYA', 312, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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

class LocalBatcher {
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

  box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(w, h, d), mat, mat4(x, y, z, rx, ry, rz));
  }

  cyl(rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, mat: THREE.Material, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, segs), mat, mat4(x, y, z, rx, ry, rz));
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

function addBogie(b: LocalBatcher, darkSteel: THREE.Material, wheelSteel: THREE.Material, cx: number): void {
  // Side frame beams
  for (const side of [-1, 1]) {
    b.box(1.18, 0.14, 0.08, cx, WHEEL_R + 0.06, side * 0.56, darkSteel);
    // Axle box coil springs
    for (const ax of [-0.42, 0.42]) {
      b.cyl(0.055, 0.055, 0.16, 6, cx + ax, WHEEL_R + 0.11, side * 0.56, wheelSteel);
    }
  }
  // Two flanged steel wheelsets resting cleanly on y = 0
  for (const ax of [-0.42, 0.42]) {
    b.cyl(0.032, 0.032, 1.06, 6, cx + ax, WHEEL_R, 0, darkSteel, Math.PI * 0.5);
    for (const side of [-1, 1]) {
      b.cyl(WHEEL_R, WHEEL_R, 0.08, 12, cx + ax, WHEEL_R, side * 0.47, wheelSteel, Math.PI * 0.5);
      // Inner flange lip
      b.cyl(WHEEL_R + 0.02, WHEEL_R + 0.02, 0.02, 10, cx + ax, WHEEL_R, side * 0.42, darkSteel, Math.PI * 0.5);
    }
  }
}

/**
 * Builds the 3-car 63385 Kiul -> Sheikhpura -> Nawadah -> Gaya Electric MEMU Local.
 * Returns a THREE.Group centered at x=0, z=0 with wheels bottom at y=0, total length ~17.4.
 */
export function buildGayaLocal(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gaya-memu-63385';

  const sideTex = createSideLiveryTexture();
  const cabTex = createCabFrontTexture();
  const boardTex = createDestBoardTexture();

  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.52, metalness: 0.18 });
  const cabMat = new THREE.MeshStandardMaterial({ map: cabTex, roughness: 0.48, metalness: 0.16 });
  const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.52 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.56, metalness: 0.42 });
  const roofRibMat = new THREE.MeshStandardMaterial({ color: 0x7e8790, roughness: 0.62, metalness: 0.48 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2be26, roughness: 0.5, metalness: 0.14 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1b4b8c, roughness: 0.54, metalness: 0.2 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.62, metalness: 0.58 });
  const wheelSteelMat = new THREE.MeshStandardMaterial({ color: 0x5c6268, roughness: 0.42, metalness: 0.78 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.9 });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffce4,
    emissive: 0xffe8a0,
    emissiveIntensity: 2.2,
    toneMapped: false,
  });
  const markerRedMat = new THREE.MeshStandardMaterial({
    color: 0xff4638,
    emissive: 0xd82820,
    emissiveIntensity: 1.8,
    toneMapped: false,
  });

  const b = new LocalBatcher();

  const cars: Array<{ x: number; len: number; cabEnd: -1 | 0 | 1; hasPanto: boolean }> = [
    { x: -5.85, len: 5.5, cabEnd: -1, hasPanto: false },
    { x: 0.0, len: 5.4, cabEnd: 0, hasPanto: false },
    { x: 5.85, len: 5.5, cabEnd: 1, hasPanto: true },
  ];

  for (const car of cars) {
    const midY = FLOOR_Y + BODY_H * 0.5;
    // Inner solid car core
    b.box(car.len - 0.06, BODY_H, CAR_W - 0.04, car.x, midY, 0, blueMat);

    // Textured left & right side livery panels (+Z and -Z)
    b.add(new THREE.PlaneGeometry(car.len, BODY_H), sideMat, mat4(car.x, midY, CAR_W * 0.5));
    b.add(new THREE.PlaneGeometry(car.len, BODY_H), sideMat, mat4(car.x, midY, -CAR_W * 0.5, 0, Math.PI, 0));

    // Readable side destination boards ("63385 गया / GAYA")
    b.add(new THREE.PlaneGeometry(2.35, 0.36), boardMat, mat4(car.x, FLOOR_Y + 0.28, CAR_W * 0.5 + 0.015));
    b.add(new THREE.PlaneGeometry(2.35, 0.36), boardMat, mat4(car.x, FLOOR_Y + 0.28, -CAR_W * 0.5 - 0.015, 0, Math.PI, 0));

    // Arched corrugated steel roof + transverse ribs & rooftop air vents
    b.box(car.len + 0.04, 0.14, CAR_W + 0.04, car.x, FLOOR_Y + BODY_H + 0.07, 0, roofMat);
    b.box(car.len - 0.12, 0.08, CAR_W - 0.26, car.x, ROOF_TOP_Y + 0.03, 0, roofMat);
    for (let rx = -car.len * 0.4; rx <= car.len * 0.4; rx += 1.05) {
      b.box(0.18, 0.06, 0.42, car.x + rx, ROOF_TOP_Y + 0.09, 0, roofRibMat);
    }

    // Underframe chassis sill & battery / compressor equipment boxes
    b.box(car.len - 0.16, 0.16, CAR_W - 0.22, car.x, FLOOR_Y - 0.06, 0, darkSteelMat);
    b.box(1.5, 0.22, 0.85, car.x, FLOOR_Y - 0.12, 0, darkSteelMat);

    // Two detailed 2-axle bogies per car
    addBogie(b, darkSteelMat, wheelSteelMat, car.x - car.len * 0.3);
    addBogie(b, darkSteelMat, wheelSteelMat, car.x + car.len * 0.3);

    // Cab front fascia on both outer DMC ends (-X west cab facing Gaya, +X east cab facing Kiul)
    if (car.cabEnd !== 0) {
      const endX = car.x + car.cabEnd * (car.len * 0.5);
      const rotY = car.cabEnd === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      b.add(new THREE.PlaneGeometry(CAR_W, BODY_H), cabMat, mat4(endX + car.cabEnd * 0.02, midY, 0, 0, rotY, 0));
      // Rounded yellow roof brow & twin bumper buffers + cowcatcher guard
      b.box(0.14, 0.18, CAR_W + 0.04, endX + car.cabEnd * 0.04, FLOOR_Y + BODY_H + 0.04, 0, yellowMat);
      b.box(0.14, 0.2, CAR_W + 0.06, endX + car.cabEnd * 0.08, FLOOR_Y - 0.06, 0, darkSteelMat);
      // Warm cab headlight + red marker lamps
      b.add(
        new THREE.SphereGeometry(0.085, 7, 5),
        headLightMat,
        mat4(endX + car.cabEnd * 0.06, FLOOR_Y + BODY_H - 0.16, 0),
        false,
        false,
      );
      for (const mz of [-0.46, 0.46]) {
        b.add(
          new THREE.SphereGeometry(0.045, 6, 4),
          markerRedMat,
          mat4(endX + car.cabEnd * 0.05, FLOOR_Y + 0.36, mz),
          false,
          false,
        );
      }
    }

    // Diamond roof pantograph on East DMC reaching cleanly up to OHE wire height (y_local = 3.59)
    if (car.hasPanto) {
      const px = car.x - 0.45;
      const baseP = ROOF_TOP_Y + 0.08;
      // Insulator plinths
      for (const ix of [-0.42, 0.42]) {
        for (const iz of [-0.28, 0.28]) {
          b.cyl(0.04, 0.05, 0.14, 6, px + ix, baseP + 0.07, iz, roofRibMat);
        }
      }
      // Lower & upper diamond arms
      const armBase = baseP + 0.14;
      const armMid = (armBase + PANTO_TOP_Y) * 0.5;
      const hSpan = PANTO_TOP_Y - armBase;
      const armLen = Math.hypot(hSpan * 0.5, 0.55);
      const tilt = Math.atan2(0.55, hSpan * 0.5);
      for (const az of [-0.18, 0.18]) {
        b.cyl(0.02, 0.02, armLen, 5, px - 0.28, (armBase + armMid) * 0.5, az, darkSteelMat, 0, 0, tilt);
        b.cyl(0.02, 0.02, armLen, 5, px + 0.28, (armBase + armMid) * 0.5, az, darkSteelMat, 0, 0, -tilt);
        b.cyl(0.018, 0.018, armLen, 5, px - 0.28, (armMid + PANTO_TOP_Y) * 0.5, az, darkSteelMat, 0, 0, -tilt);
        b.cyl(0.018, 0.018, armLen, 5, px + 0.28, (armMid + PANTO_TOP_Y) * 0.5, az, darkSteelMat, 0, 0, tilt);
      }
      // Carbon collector bow strip meeting OHE contact wire
      b.box(0.14, 0.04, 0.94, px, PANTO_TOP_Y, 0, darkSteelMat);
    }
  }

  // Accordion rubber vestibule gangways connecting the 3 cars
  for (const gx of [-2.9, 2.9]) {
    b.box(0.46, BODY_H - 0.16, 0.88, gx, FLOOR_Y + BODY_H * 0.5, 0, rubberMat);
    b.box(0.12, BODY_H - 0.12, 0.92, gx - 0.12, FLOOR_Y + BODY_H * 0.5, 0, darkSteelMat);
    b.box(0.12, BODY_H - 0.12, 0.92, gx + 0.12, FLOOR_Y + BODY_H * 0.5, 0, darkSteelMat);
  }

  b.flush(group, 'memu63385');
  return group;
}
