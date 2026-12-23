import * as THREE from 'three';
import {
  composeMatrix,
  createGhatMaterials,
  makeRng,
  MeshCollector,
  sampleCatenary,
  type GhatMaterials,
} from './ghat-kit';
import {
  addDauraBasket,
  addDevotee,
  addKalashaPot,
  addMarigoldGarland,
  addSugarcaneBundle,
  type BlossomBuckets,
} from './ghat-props';

const ISLAND_RX = 11.95;
const ISLAND_RZ = 9.95;
const OUTER_WATER_Y = -0.55;

// Elongated stadium bathing channel (inspired by real Ratoiya Chhath Ghat footage)
// Straight parallel sides span 2 * HALF_STRAIGHT = 9.3, total water length = 14.6, width = 5.3.
const POND_CX = 0;
const POND_CZ = 0.85;
const HALF_STRAIGHT = 4.65;
const CHANNEL_R = 2.65;
const POND_WATER_Y = -0.26; // recessed smoothly below island rim y=0.16..0.18

interface FloatingDiya {
  baseX: number;
  baseZ: number;
  ampX: number;
  ampZ: number;
  speed: number;
  phase: number;
  scale: number;
}

interface CrowdMember {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  isWading: boolean;
  hasSoop: boolean;
  isFemale: boolean;
  outfitColor: number;
  trimColor: number;
  headWrapColor: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D canvas context');
  return [c, ctx];
}

/**
 * Generates ordered [x, z] contour vertices for an elongated stadium (capsule) shape
 * centered at (0, 0) with straight parallel sides along X.
 */
function buildStadiumPoints(
  halfStraight: number,
  radius: number,
  arcSegs = 16,
  straightSegs = 10,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  // Right semicircle (-PI/2 -> +PI/2)
  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI * 0.5 + (i / arcSegs) * Math.PI;
    pts.push([halfStraight + Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  // South (+Z) straight edge (+halfStraight -> -halfStraight)
  for (let i = 1; i < straightSegs; i++) {
    const t = i / straightSegs;
    pts.push([halfStraight * (1 - 2 * t), radius]);
  }
  // Left semicircle (+PI/2 -> +3*PI/2)
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI * 0.5 + (i / arcSegs) * Math.PI;
    pts.push([-halfStraight + Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  // North (-Z) straight edge (-halfStraight -> +halfStraight)
  for (let i = 1; i < straightSegs; i++) {
    const t = i / straightSegs;
    pts.push([-halfStraight * (1 - 2 * t), -radius]);
  }
  return pts;
}

/**
 * Samples a single point [x, z] and inward normal [nx, nz] along the stadium perimeter
 * by uniform arc-length fraction u in [0, 1).
 */
function sampleStadiumPerimeter(
  u: number,
  halfStraight: number,
  radius: number,
): { x: number; z: number; nx: number; nz: number } {
  const straightLen = halfStraight * 2;
  const arcLen = Math.PI * radius;
  const total = straightLen * 2 + arcLen * 2;
  let d = ((u % 1) + 1) % 1 * total;

  // 1. South (+Z) straight: +L -> -L
  if (d < straightLen) {
    return { x: halfStraight - d, z: radius, nx: 0, nz: -1 };
  }
  d -= straightLen;
  // 2. West semicircle: +PI/2 -> +3*PI/2
  if (d < arcLen) {
    const a = Math.PI * 0.5 + (d / arcLen) * Math.PI;
    return {
      x: -halfStraight + Math.cos(a) * radius,
      z: Math.sin(a) * radius,
      nx: -Math.cos(a),
      nz: -Math.sin(a),
    };
  }
  d -= arcLen;
  // 3. North (-Z) straight: -L -> +L
  if (d < straightLen) {
    return { x: -halfStraight + d, z: -radius, nx: 0, nz: 1 };
  }
  d -= straightLen;
  // 4. East semicircle: -PI/2 -> +PI/2
  const a = -Math.PI * 0.5 + (d / arcLen) * Math.PI;
  return {
    x: halfStraight + Math.cos(a) * radius,
    z: Math.sin(a) * radius,
    nx: -Math.cos(a),
    nz: -Math.sin(a),
  };
}

/**
 * Builds an extruded flat ring between two concentric stadium contours.
 */
function createStadiumRingGeometry(
  rIn: number,
  rOut: number,
  halfStraight: number,
  bottomY: number,
  topY: number,
  arcSegs = 18,
  straightSegs = 10,
): THREE.BufferGeometry {
  const outerPts = buildStadiumPoints(halfStraight, rOut, arcSegs, straightSegs);
  const innerPts = buildStadiumPoints(halfStraight, rIn, arcSegs, straightSegs);

  const outer = new THREE.Shape();
  for (let i = 0; i < outerPts.length; i++) {
    const [px, pz] = outerPts[i]!;
    if (i === 0) outer.moveTo(px, -pz);
    else outer.lineTo(px, -pz);
  }
  outer.closePath();

  const hole = new THREE.Path();
  for (let i = innerPts.length - 1; i >= 0; i--) {
    const [px, pz] = innerPts[i]!;
    if (i === innerPts.length - 1) hole.moveTo(px, -pz);
    else hole.lineTo(px, -pz);
  }
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: Math.max(0.02, topY - bottomY),
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, bottomY, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Reflective dusky-blue elongated channel water texture with deep twilight indigo core,
 * warm terracotta shoreline bounce, subtle sunset sky wash, and faint festive jhalar reflection.
 */
function createChannelWaterTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);

  // Depth gradient across the elongated bathing channel
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#3a2b3d');
  vGrad.addColorStop(0.14, '#24324d');
  vGrad.addColorStop(0.5, '#192c4a');
  vGrad.addColorStop(0.86, '#23324c');
  vGrad.addColorStop(1.0, '#3b2934');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm sunset glow smeared along the northern channel half
  const sky = ctx.createRadialGradient(w * 0.48, h * 0.22, 10, w * 0.48, h * 0.26, w * 0.42);
  sky.addColorStop(0, 'rgba(248, 174, 88, 0.34)');
  sky.addColorStop(0.45, 'rgba(182, 92, 98, 0.18)');
  sky.addColorStop(1, 'rgba(25, 43, 73, 0)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft vertical reflections of far-bank festive patterned light panels
  const panelXs = [0.16, 0.30, 0.44, 0.58, 0.72, 0.86];
  const panelCols = [
    'rgba(255, 92, 168, 0.22)',
    'rgba(255, 206, 86, 0.24)',
    'rgba(78, 224, 210, 0.22)',
  ];
  for (let i = 0; i < panelXs.length; i++) {
    const px = panelXs[i]! * w;
    const rg = ctx.createLinearGradient(0, 0, 0, h * 0.44);
    rg.addColorStop(0, panelCols[i % panelCols.length]!);
    rg.addColorStop(1, 'rgba(25, 43, 73, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - 18, 0, 36, h * 0.44);
  }

  // Warm terracotta-orange painted bank reflection band hugging top & bottom edges
  const topBank = ctx.createLinearGradient(0, 0, 0, h * 0.13);
  topBank.addColorStop(0, 'rgba(204, 78, 44, 0.36)');
  topBank.addColorStop(1, 'rgba(204, 78, 44, 0)');
  ctx.fillStyle = topBank;
  ctx.fillRect(0, 0, w, h * 0.13);

  const botBank = ctx.createLinearGradient(0, h, 0, h * 0.87);
  botBank.addColorStop(0, 'rgba(204, 78, 44, 0.34)');
  botBank.addColorStop(1, 'rgba(204, 78, 44, 0)');
  ctx.fillStyle = botBank;
  ctx.fillRect(0, h * 0.87, w, h * 0.13);

  // Delicate horizontal twilight ripples running along the channel length
  const rng = makeRng(90421);
  for (let i = 0; i < 140; i++) {
    const rx = rng() * w;
    const ry = rng() * h;
    const rw = 14 + rng() * 44;
    ctx.strokeStyle =
      rng() > 0.52 ? 'rgba(255, 212, 128, 0.15)' : 'rgba(130, 176, 218, 0.14)';
    ctx.lineWidth = 1 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(rx - rw * 0.5, ry);
    ctx.lineTo(rx + rw * 0.5, ry);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Animated broken-gold reflection streaks dancing along both elongated diya-lined banks.
 */
function createGoldReflectionTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);
  const rng = makeRng(44112);
  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < 170; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const sw = 10 + rng() * 38;
    const sh = 2 + rng() * 3.8;
    const edgeDist = Math.abs(y / h - 0.5) * 2;
    const alpha = edgeDist > 0.42 ? 0.34 + rng() * 0.34 : 0.14 + rng() * 0.18;
    const roll = rng();
    ctx.fillStyle =
      roll > 0.3
        ? `rgba(255, 206, 86, ${alpha})`
        : roll > 0.12
          ? `rgba(255, 146, 56, ${alpha})`
          : `rgba(255, 108, 168, ${alpha * 0.72})`;
    for (const ox of [-w, 0, w]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, y, sw * 0.5, sh * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Festive patterned vertical LED light panel textures (matching the bright patterned
 * vertical jhalar boards visible along real Ratoiya Chhath Ghat in rat3.png).
 */
function createFestiveLightPanelTexture(variant: 'diamond' | 'chevron'): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);

  // Dark lacquered frame backing so colored LED motifs pop crisply without washout
  ctx.fillStyle = variant === 'diamond' ? '#170f22' : '#121829';
  ctx.fillRect(0, 0, w, h);

  // Vertical chasing border LED rails
  const borderColors = ['#ffd95e', '#ff5ca8', '#52f0df', '#ff8c38'];
  for (let y = 10; y < h; y += 16) {
    const col = borderColors[Math.floor(y / 16) % borderColors.length]!;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(10, y, 4.2, 0, Math.PI * 2);
    ctx.arc(w - 10, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizontal golden divider bands
  ctx.fillStyle = '#f5b841';
  ctx.fillRect(18, 6, w - 36, 4);
  ctx.fillRect(18, h - 10, w - 36, 4);

  if (variant === 'diamond') {
    // Stacked glowing diamond medallions (magenta / cyan / emerald / warm gold)
    const rows = 4;
    const rh = (h - 24) / rows;
    const palette = ['#ff4fa3', '#46e6cf', '#ffcf48', '#54df6e'];
    for (let r = 0; r < rows; r++) {
      const cy = 12 + rh * (r + 0.5);
      const outer = palette[r % palette.length]!;
      const inner = palette[(r + 2) % palette.length]!;

      ctx.strokeStyle = outer;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, cy - rh * 0.4);
      ctx.lineTo(w * 0.8, cy);
      ctx.lineTo(w * 0.5, cy + rh * 0.4);
      ctx.lineTo(w * 0.2, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = inner;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, cy - rh * 0.22);
      ctx.lineTo(w * 0.67, cy);
      ctx.lineTo(w * 0.5, cy + rh * 0.22);
      ctx.lineTo(w * 0.33, cy);
      ctx.closePath();
      ctx.stroke();

      // Center warm lotus dot
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.arc(w * 0.5, cy, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Repeating festive chevron waves & starburst dots
    const colors = ['#ff7a36', '#4ef0e0', '#ffd452', '#ff549e', '#56e676'];
    for (let y = 24; y < h - 18; y += 22) {
      const col = colors[Math.floor(y / 22) % colors.length]!;
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(22, y + 10);
      ctx.lineTo(w * 0.5, y - 6);
      ctx.lineTo(w - 22, y + 10);
      ctx.stroke();

      ctx.fillStyle = '#fff4c2';
      for (const sx of [34, w * 0.5, w - 34]) {
        ctx.beginPath();
        ctx.arc(sx, y + 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle vertical specular glass sheen
  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Adds a curving Sheikhpura date palm (khajoor) tree with ringed trunk & arching fronds.
 */
function addPalmTree(
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  y: number,
  z: number,
  height: number,
  leanX: number,
  leanZ: number,
  seed: number,
): void {
  const pts = [
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(x + leanX * 0.35, y + height * 0.38, z + leanZ * 0.35),
    new THREE.Vector3(x + leanX * 0.8, y + height * 0.72, z + leanZ * 0.8),
    new THREE.Vector3(x + leanX, y + height, z + leanZ),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  mc.add(new THREE.TubeGeometry(curve, 12, 0.16, 7, false), mats.woodDark);
  for (let i = 1; i <= 5; i++) {
    const p = curve.getPoint(i * 0.16);
    mc.addCyl(0.2, 0.21, 0.08, 7, p.x, p.y, p.z, mats.sandstoneDark);
  }
  const crown = pts[3]!;
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2 + seed;
    mc.add(
      new THREE.SphereGeometry(0.13, 6, 5),
      mats.sandstoneWet,
      composeMatrix(crown.x + Math.cos(ca) * 0.18, crown.y - 0.12, crown.z + Math.sin(ca) * 0.18),
    );
  }
  for (let f = 0; f < 8; f++) {
    const fa = (f / 8) * Math.PI * 2 + seed * 0.7;
    const droop = f % 2 === 0 ? 0.82 : 0.45;
    const frondLen = 1.95 + (f % 3) * 0.28;
    const fg = new THREE.ConeGeometry(0.26, frondLen, 4);
    fg.scale(1.0, 1.0, 0.16);
    fg.translate(0, frondLen * 0.5, 0);
    mc.add(
      fg,
      f % 2 === 0 ? mats.foliageDeep : mats.leafDark,
      composeMatrix(crown.x, crown.y + 0.06, crown.z, droop, fa, 0.35),
    );
  }
}

/**
 * Adds a modest handcrafted Sheikhpura town home framing the far rear bank.
 */
function addVillageHome(
  mc: MeshCollector,
  mats: GhatMaterials,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rotY: number,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  withUpperRoom: boolean,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * c + lz * s,
    y + ly,
    z - lx * s + lz * c,
  ];

  mc.addBox(w, h, d, ...wp(0, h * 0.5, 0), wallMat, 0.04, rotY);
  mc.addBox(w + 0.18, 0.22, d + 0.18, ...wp(0, h + 0.11, 0), trimMat, 0.03, rotY);
  mc.addBox(0.68, 1.12, 0.12, ...wp(-w * 0.18, 0.56, d * 0.5 + 0.02), mats.woodDark, 0.01, rotY);
  mc.addBox(w * 0.9, 0.1, 0.72, ...wp(0, 1.44, d * 0.5 + 0.32), mats.clay, 0.02, rotY, 0.34);
  for (const wx of [w * 0.2, -w * 0.18]) {
    if (wx < 0 && h < 2.45) continue;
    const wy = wx < 0 ? h * 0.68 : 1.0;
    mc.addBox(0.52, 0.5, 0.08, ...wp(wx, wy, d * 0.5 + 0.02), mats.woodDark, 0, rotY);
    mc.addBox(0.4, 0.36, 0.095, ...wp(wx, wy, d * 0.5 + 0.025), mats.sanctumGlow, 0, rotY, 0, 0, {
      castShadow: false,
      receiveShadow: false,
    });
  }
  if (withUpperRoom) {
    mc.addBox(w * 0.44, 1.1, d * 0.52, ...wp(w * 0.16, h + 0.58, -d * 0.1), mats.ivoryPlaster, 0.03, rotY);
    mc.addBox(w * 0.48, 0.12, d * 0.56, ...wp(w * 0.16, h + 1.18, -d * 0.1), trimMat, 0.02, rotY);
    mc.addCyl(0.28, 0.28, 0.48, 10, ...wp(-w * 0.26, h + 0.4, -d * 0.16), mats.tealPaint);
  }
}

/**
 * Adds a curved festive bamboo toran arch wrapped with marigold blossoms.
 */
function addBambooArch(
  mc: MeshCollector,
  mats: GhatMaterials,
  buckets: BlossomBuckets,
  x: number,
  y: number,
  z: number,
  span: number,
  height: number,
  rotY: number,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz = 0) =>
    new THREE.Vector3(x + lx * c + lz * s, y + ly, z - lx * s + lz * c);

  const archPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const lx = (t - 0.5) * span;
    const ly = Math.sin(t * Math.PI) * height;
    archPts.push(wp(lx, ly));
  }
  const curve = new THREE.CatmullRomCurve3(archPts);
  mc.add(new THREE.TubeGeometry(curve, 18, 0.068, 6, false), mats.bamboo);

  for (const side of [-1, 1]) {
    const bp = wp(side * span * 0.5, 0);
    mc.addCyl(0.068, 0.08, 1.35, 6, bp.x, bp.y + 0.65, bp.z, mats.bamboo);
    mc.addCyl(0.095, 0.095, 0.14, 6, bp.x, bp.y + 0.95, bp.z, mats.vermilion);
    mc.addCyl(0.095, 0.095, 0.12, 6, bp.x, bp.y + 0.48, bp.z, mats.tealPaint);
  }

  addMarigoldGarland(mc, mats, buckets, archPts[1]!, archPts[13]!, -height * 0.25, 19, true);
  addMarigoldGarland(mc, mats, buckets, archPts[2]!, archPts[12]!, 0.44, 17, false);
}

/**
 * Adds a tall framed bamboo-and-LED festive vertical light panel (jhalar board).
 */
function addVerticalLightPanel(
  mc: MeshCollector,
  mats: GhatMaterials,
  root: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  width: number,
  height: number,
  panelMat: THREE.Material,
  name: string,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz = 0): [number, number, number] => [
    x + lx * c + lz * s,
    y + ly,
    z - lx * s + lz * c,
  ];
  // Twin supporting bamboo side posts rising slightly past the panel top
  for (const side of [-1, 1]) {
    mc.addCyl(0.044, 0.056, height + 0.85, 6, ...wp(side * (width * 0.5 + 0.05), (height + 0.85) * 0.5), mats.bamboo);
  }
  // Thin top/bottom mounting crossbars
  mc.addBox(width + 0.16, 0.08, 0.08, ...wp(0, height + 0.5, 0), mats.woodDark, 0, rotY);
  mc.addBox(width + 0.16, 0.08, 0.08, ...wp(0, 0.5, 0), mats.woodDark, 0, rotY);

  // Double-sided glowing patterned vertical panel mesh
  const panel = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.055), panelMat);
  panel.name = name;
  panel.position.set(x, y + 0.5 + height * 0.5, z);
  panel.rotation.y = rotY;
  root.add(panel);
}

/**
 * Builds the upgraded Ratoiya Chhath Ghat (Sheikhpura) diorama matching real
 * YouTube footage (rat2.png & rat3.png):
 * - Elongated stadium bathing channel (14.6 x 5.3) with parallel stepped banks.
 * - Bold reddish-orange painted masonry waterline bands on both sides & curved ends.
 * - Dense, instanced crowd of 130+ worshippers packing BOTH banks AND wading in the water.
 * - Tall bamboo poles, overhead pandal cloth strips, catenary bunting & fairy lights,
 *   and glowing patterned vertical LED light panels reflecting across the channel.
 * - Retains warm flickering stepped diyas, floating diyas & shimmering gold reflections.
 * - Modest Sheikhpura homes silhouette & khajoor palms behind the far embankment.
 */
export function buildRatoiya(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'ratoiya-ghat-diorama';
  parent.add(root);

  const mats = createGhatMaterials();
  const mc = new MeshCollector();
  const buckets: BlossomBuckets = {
    orange: [],
    yellow: [],
    vermilion: [],
    leaves: [],
    diyas: [],
  };

  // Authentic Ratoiya Chhath Ghat painted reddish-orange masonry waterline materials
  const redOrangeStepMat = new THREE.MeshStandardMaterial({
    color: 0xd45633,
    roughness: 0.72,
    metalness: 0.02,
  });
  const redOrangeWaterlineMat = new THREE.MeshStandardMaterial({
    color: 0xc23e23,
    roughness: 0.48,
    metalness: 0.04,
  });
  const redOrangeWetMat = new THREE.MeshStandardMaterial({
    color: 0x7e2b1c,
    roughness: 0.34,
    metalness: 0.06,
  });
  const grassBankMat = new THREE.MeshStandardMaterial({
    color: 0x5c7d3c,
    roughness: 0.94,
    metalness: 0.0,
  });
  const pandalClothMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead6,
    emissive: 0xffd088,
    emissiveIntensity: 0.24,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // --- 1. Sculpted Oval Island Base (24x20 footprint) with Elongated Stadium Cutout ---
  const islandShape = new THREE.Shape();
  const islandSegs = 56;
  for (let i = 0; i <= islandSegs; i++) {
    const a = (i / islandSegs) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3 + 0.5) * 0.015;
    const ix = Math.cos(a) * (ISLAND_RX - 0.25) * wob;
    const iy = -Math.sin(a) * (ISLAND_RZ - 0.25) * wob;
    if (i === 0) islandShape.moveTo(ix, iy);
    else islandShape.lineTo(ix, iy);
  }
  const holePts = buildStadiumPoints(HALF_STRAIGHT, CHANNEL_R + 0.35, 18, 10);
  const pondHole = new THREE.Path();
  for (let i = holePts.length - 1; i >= 0; i--) {
    const [px, pz] = holePts[i]!;
    const hx = POND_CX + px;
    const hy = -(POND_CZ + pz);
    if (i === holePts.length - 1) pondHole.moveTo(hx, hy);
    else pondHole.lineTo(hx, hy);
  }
  pondHole.closePath();
  islandShape.holes.push(pondHole);

  const islandGeo = new THREE.ExtrudeGeometry(islandShape, {
    depth: 0.92,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 1,
  });
  islandGeo.rotateX(-Math.PI * 0.5);
  islandGeo.translate(0, OUTER_WATER_Y - 0.24, 0);
  islandGeo.computeVertexNormals();
  mc.add(islandGeo, mats.sandstoneCarved);

  // Subtle wet dark shoreline skirt ring around outer water y=-0.55
  const wetSkirt = new THREE.Shape();
  for (let i = 0; i <= 52; i++) {
    const a = (i / 52) * Math.PI * 2;
    const x = Math.cos(a) * (ISLAND_RX - 0.02);
    const y = -Math.sin(a) * (ISLAND_RZ - 0.02);
    if (i === 0) wetSkirt.moveTo(x, y);
    else wetSkirt.lineTo(x, y);
  }
  const skirtHole = new THREE.Path();
  for (let i = 52; i >= 0; i--) {
    const a = (i / 52) * Math.PI * 2;
    const x = Math.cos(a) * (ISLAND_RX - 0.72);
    const y = -Math.sin(a) * (ISLAND_RZ - 0.65);
    if (i === 52) skirtHole.moveTo(x, y);
    else skirtHole.lineTo(x, y);
  }
  wetSkirt.holes.push(skirtHole);
  const skirtGeo = new THREE.ExtrudeGeometry(wetSkirt, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.024,
    bevelSegments: 1,
  });
  skirtGeo.rotateX(-Math.PI * 0.5);
  skirtGeo.translate(0, OUTER_WATER_Y - 0.24, 0);
  skirtGeo.computeVertexNormals();
  mc.add(skirtGeo, mats.sandstoneWet);

  // Grassy green outer embankment strips framing both sides behind the masonry ghat (as in rat2.png)
  const grassRing = createStadiumRingGeometry(
    CHANNEL_R + 2.15,
    CHANNEL_R + 3.05,
    HALF_STRAIGHT,
    0.14,
    0.19,
    18,
    10,
  );
  grassRing.translate(POND_CX, 0, POND_CZ);
  // Gently clamp grassy apron strictly inside island bounds
  const gPos = grassRing.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gz = gPos.getZ(i);
    const ef = Math.hypot(gx / (ISLAND_RX - 0.9), gz / (ISLAND_RZ - 0.9));
    if (ef > 1) {
      gPos.setX(i, gx / ef);
      gPos.setZ(i, gz / ef);
    }
  }
  grassRing.computeVertexNormals();
  mc.add(grassRing, grassBankMat, undefined, { castShadow: false, receiveShadow: true });

  // Solid deep channel bed below the recessed bathing water
  const bedPts = buildStadiumPoints(HALF_STRAIGHT, CHANNEL_R + 0.85, 18, 10);
  const bedShape = new THREE.Shape();
  for (let i = 0; i < bedPts.length; i++) {
    const [bx, bz] = bedPts[i]!;
    if (i === 0) bedShape.moveTo(POND_CX + bx, -(POND_CZ + bz));
    else bedShape.lineTo(POND_CX + bx, -(POND_CZ + bz));
  }
  bedShape.closePath();
  const bedGeo = new THREE.ShapeGeometry(bedShape, 1);
  bedGeo.rotateX(-Math.PI * 0.5);
  bedGeo.translate(0, POND_WATER_Y - 0.22, 0);
  bedGeo.computeVertexNormals();
  mc.add(bedGeo, mats.plumRecess, undefined, { castShadow: false, receiveShadow: true });

  // --- 2. Elongated Tiered Steps with Reddish-Orange Painted Waterline Bands ---
  const tiers: Array<[number, number, number, THREE.Material]> = [
    [CHANNEL_R + 1.07, 0.03, 0.19, mats.sandstoneTrim],
    [CHANNEL_R + 0.53, -0.1, 0.05, redOrangeStepMat],
    [CHANNEL_R + 0.03, -0.22, -0.08, redOrangeWaterlineMat],
    [CHANNEL_R - 0.41, -0.36, -0.21, redOrangeWetMat],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [rIn, botY, topY, mat] = tiers[i]!;
    const rOut = i === 0 ? CHANNEL_R + 1.63 : tiers[i - 1]![0];
    const ring = createStadiumRingGeometry(rIn, rOut, HALF_STRAIGHT, botY, topY, 18, 10);
    ring.translate(POND_CX, 0, POND_CZ);
    mc.add(ring, mat);
  }
  // Crisp painted reddish-orange coping curb encircling the upper bank lip (matching rat2.png)
  const rimBand = createStadiumRingGeometry(
    CHANNEL_R + 1.54,
    CHANNEL_R + 1.72,
    HALF_STRAIGHT,
    0.16,
    0.26,
    18,
    10,
  );
  rimBand.translate(POND_CX, 0, POND_CZ);
  mc.add(rimBand, redOrangeWaterlineMat);

  // Subtle low masonry parapet posts along both straight painted edges (visible in rat2.png)
  for (const side of [-1, 1]) {
    for (const px of [-4.2, -1.4, 1.4, 4.2]) {
      mc.addBox(0.24, 0.36, 0.24, px, 0.34, POND_CZ + side * (CHANNEL_R + 1.64), mats.ivoryPlaster, 0.02);
    }
  }

  // --- 3. Scores of Warm Flickering Diyas lining EVERY elongated stepped bank ---
  const rng = makeRng(202688);
  const diyaRings: Array<[number, number, number]> = [
    [CHANNEL_R + 1.32, 0.21, 38],
    [CHANNEL_R + 0.78, 0.07, 34],
    [CHANNEL_R + 0.28, -0.06, 30],
    [CHANNEL_R - 0.16, -0.19, 22],
  ];
  for (const [rad, dy, count] of diyaRings) {
    for (let i = 0; i < count; i++) {
      const u = i / count + (rng() - 0.5) * 0.008;
      const pt = sampleStadiumPerimeter(u, HALF_STRAIGHT, rad);
      buckets.diyas.push({
        x: POND_CX + pt.x,
        y: dy,
        z: POND_CZ + pt.z,
        scale: 0.76 + rng() * 0.22,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  // --- 4. Bamboo Entrance Toran Arch & Sugarcane Bundles ---
  addBambooArch(mc, mats, buckets, 0, 0.16, POND_CZ + CHANNEL_R + 1.85, 4.4, 3.25, 0);
  addBambooArch(mc, mats, buckets, -HALF_STRAIGHT - CHANNEL_R - 1.75, 0.16, POND_CZ, 3.1, 2.75, Math.PI * 0.5);

  const caneSpots: Array<[number, number, number]> = [
    [-2.75, 0.16, POND_CZ + CHANNEL_R + 1.4],
    [2.75, 0.16, POND_CZ + CHANNEL_R + 1.45],
    [HALF_STRAIGHT + CHANNEL_R + 1.65, 0.16, POND_CZ - 0.65],
    [-HALF_STRAIGHT - CHANNEL_R - 1.45, 0.16, POND_CZ - 1.65],
  ];
  for (let i = 0; i < caneSpots.length; i++) {
    const [cx, cy, cz] = caneSpots[i]!;
    addSugarcaneBundle(mc, mats, cx, cy, cz, 2.65, 5, i * 0.55);
  }

  // --- 5. Foreground Hero Devotees + Daura Baskets & Kalashas (close-up craft) ---
  const heroDevotees: Array<[number, number, number, THREE.Material, THREE.Material, 'soop' | 'namaskar' | 'kneel']> = [
    [-1.4, -0.2, 1, mats.vermilion, mats.turmericYellow, 'soop'],
    [-0.1, -0.2, 1, mats.raniMagenta, mats.ivoryCloth, 'soop'],
    [1.25, -0.2, 1, mats.tealBright, mats.marigoldOrange, 'soop'],
    [2.55, -0.09, 1, mats.roseCoral, mats.crimson, 'namaskar'],
    [-1.2, -0.2, -1, mats.marigoldOrange, mats.maroon, 'soop'],
    [1.15, -0.2, -1, mats.plumSari, mats.turmericYellow, 'soop'],
  ];
  for (const [hx, dy, side, sari, trim, pose] of heroDevotees) {
    const hz = POND_CZ + side * (dy <= -0.18 ? CHANNEL_R - 0.2 : CHANNEL_R + 0.34);
    const rotY = side > 0 ? Math.PI : 0;
    addDevotee(mc, mats, buckets, hx, dy, hz, rotY, sari, trim, pose, 0.94);
  }
  // Family carrying offerings on near front apron beside arch
  addDevotee(mc, mats, buckets, -1.95, 0.18, POND_CZ + CHANNEL_R + 2.4, -0.2, mats.saffronCloth, mats.tealPaint, 'kurta', 0.96);
  addDevotee(mc, mats, buckets, 1.9, 0.18, POND_CZ + CHANNEL_R + 2.35, 0.22, mats.tealPaint, mats.vermilion, 'daura', 0.94);

  addDauraBasket(mc, mats, buckets, -1.0, 0.19, POND_CZ + CHANNEL_R + 1.35, 0.94, true);
  addDauraBasket(mc, mats, buckets, 1.05, 0.19, POND_CZ + CHANNEL_R + 1.38, 0.88, true);
  addDauraBasket(mc, mats, buckets, HALF_STRAIGHT + CHANNEL_R + 1.25, 0.19, POND_CZ + 0.65, 0.9, true);
  addKalashaPot(mc, mats, -2.05, 0.19, POND_CZ + CHANNEL_R + 1.2, 0.86, true);
  addKalashaPot(mc, mats, 2.05, 0.19, POND_CZ + CHANNEL_R + 1.22, 0.86, true);

  // --- 6. Dense Instanced Crowd on BOTH Banks & Wading inside the Channel ---
  const crowd: CrowdMember[] = [];
  const sariPalette = [
    0xe03e2d, 0xd83276, 0xf2b929, 0xee7822, 0xe85d50, 0xa81f38,
    0x1d8a86, 0x7c2d6e, 0xf08ca8, 0xc94228, 0x2f6ba8, 0xf2dfd0,
  ];
  const kurtaPalette = [
    0xf2eee4, 0xd9e4ee, 0xe8b954, 0x2d5478, 0xc45832, 0x3b6e52,
    0x4b4658, 0xd97d36, 0x7a2b2b, 0x8ea4b8,
  ];
  const skinColor = 0xa96f4b;
  const hairColor = 0x1a1514;

  const isTooClose = (x: number, z: number, minD: number): boolean => {
    for (let i = 0; i < crowd.length; i++) {
      const m = crowd[i]!;
      if (Math.hypot(x - m.x, z - m.z) < minD) return true;
    }
    return false;
  };
  const insideIsland = (x: number, z: number, margin = 0.88): boolean =>
    Math.hypot(x / ISLAND_RX, z / ISLAND_RZ) <= margin;

  const pushCrowd = (x: number, y: number, z: number, rotY: number, isWading: boolean, minD = 0.56) => {
    if (!insideIsland(x, z, 0.87)) return;
    if (isTooClose(x, z, minD)) return;
    // Keep hero foreground devotees clear
    for (const [hx, dy, side] of heroDevotees) {
      const hz = POND_CZ + side * (dy <= -0.18 ? CHANNEL_R - 0.2 : CHANNEL_R + 0.34);
      if (Math.hypot(x - hx, z - hz) < 0.72) return;
    }
    const isFemale = rng() < (isWading ? 0.72 : 0.52);
    const outfitColor = isFemale
      ? sariPalette[Math.floor(rng() * sariPalette.length)]!
      : kurtaPalette[Math.floor(rng() * kurtaPalette.length)]!;
    const trimColor = sariPalette[Math.floor(rng() * sariPalette.length)]!;
    crowd.push({
      x,
      y,
      z,
      rotY: rotY + (rng() - 0.5) * 0.45,
      scale: 0.86 + rng() * 0.22,
      isWading,
      hasSoop: isWading && isFemale && rng() < 0.62,
      isFemale,
      outfitColor,
      trimColor,
      headWrapColor: isFemale ? outfitColor : hairColor,
    });
  };

  // A) Wading worshippers inside BOTH sides of the elongated channel (waist/knee-deep)
  for (let i = 0; i < 48; i++) {
    const u = i / 48 + (rng() - 0.5) * 0.008;
    const depthOffset = 0.42 + rng() * 0.55;
    const pt = sampleStadiumPerimeter(u, HALF_STRAIGHT, CHANNEL_R - depthOffset);
    const wx = POND_CX + pt.x;
    const wz = POND_CZ + pt.z;
    const rotY = Math.atan2(pt.nx, pt.nz);
    pushCrowd(wx, POND_WATER_Y - 0.14, wz, rotY, true, 0.62);
  }
  // Extra scattered wading bathers slightly further out along straight center (matching rat3.png)
  for (let i = 0; i < 16; i++) {
    const wx = (rng() - 0.5) * (HALF_STRAIGHT * 1.9);
    const side = rng() > 0.5 ? 1 : -1;
    const wz = POND_CZ + side * (CHANNEL_R - 1.05 - rng() * 0.68);
    pushCrowd(wx, POND_WATER_Y - 0.22, wz, side > 0 ? Math.PI : 0, true, 0.72);
  }

  // B) Dense shoulder-to-shoulder bank crowd on BOTH sides (lower step, red-orange ledge & upper terrace)
  const bankRows: Array<[number, number, number]> = [
    [CHANNEL_R + 0.88, 0.05, 42],  // Standing/gathering along painted red-orange step
    [CHANNEL_R + 1.42, 0.19, 46],  // Upper curb rim crowd
    [CHANNEL_R + 2.15, 0.19, 42],  // Outer grassy promenade crowd
    [CHANNEL_R + 2.75, 0.19, 32],  // Rear festival layer
  ];
  for (const [rad, by, count] of bankRows) {
    for (let i = 0; i < count; i++) {
      const u = i / count + (rng() - 0.5) * 0.01;
      const pt = sampleStadiumPerimeter(u, HALF_STRAIGHT, rad + (rng() - 0.5) * 0.22);
      const bx = POND_CX + pt.x;
      const bz = POND_CZ + pt.z;
      // Leave small opening straight under the front toran arch center so offerings read clearly
      if (Math.abs(bx) < 1.35 && bz > POND_CZ + CHANNEL_R + 1.15 && bz < POND_CZ + CHANNEL_R + 2.55) continue;
      // Slightly keep clear of foreground arch side pillars
      if (Math.abs(Math.abs(bx) - 2.2) < 0.45 && Math.abs(bz - (POND_CZ + CHANNEL_R + 1.85)) < 0.45) continue;
      const rotY = Math.atan2(pt.nx, pt.nz);
      pushCrowd(bx, by, bz, rotY, false, 0.54);
    }
  }

  // --- 7. Tall Bamboo Poles, Overhead Pandal Cloth, Festive Vertical Light Panels & Fairy Strings ---
  const panelDiamondTex = createFestiveLightPanelTexture('diamond');
  const panelChevronTex = createFestiveLightPanelTexture('chevron');
  const panelDiamondMat = new THREE.MeshStandardMaterial({
    map: panelDiamondTex,
    emissive: 0xffffff,
    emissiveMap: panelDiamondTex,
    emissiveIntensity: 1.15,
    roughness: 0.26,
    metalness: 0.1,
    toneMapped: false,
  });
  const panelChevronMat = new THREE.MeshStandardMaterial({
    map: panelChevronTex,
    emissive: 0xffffff,
    emissiveMap: panelChevronTex,
    emissiveIntensity: 1.15,
    roughness: 0.26,
    metalness: 0.1,
    toneMapped: false,
  });

  // Far bank (-Z): 6 dramatic vertical patterned light panels facing directly toward the camera!
  const farPanelXs = [-6.2, -3.7, -1.25, 1.25, 3.7, 6.2];
  const farPoleTops: THREE.Vector3[] = [];
  for (let i = 0; i < farPanelXs.length; i++) {
    const px = farPanelXs[i]!;
    const pz = POND_CZ - CHANNEL_R - 2.15;
    if (!insideIsland(px, pz, 0.9)) continue;
    addVerticalLightPanel(
      mc,
      mats,
      root,
      px,
      0.16,
      pz,
      0,
      0.7,
      2.35,
      i % 2 === 0 ? panelDiamondMat : panelChevronMat,
      `ratoiya-panel-far-${i}`,
    );
    farPoleTops.push(new THREE.Vector3(px, 0.16 + 3.2, pz));
  }

  // Horizontal overhead bamboo rafter & festive translucent pandal cloth canopy strip along far bank
  if (farPoleTops.length >= 2) {
    const first = farPoleTops[0]!;
    const last = farPoleTops[farPoleTops.length - 1]!;
    const spanLen = last.x - first.x;
    const midX = (first.x + last.x) * 0.5;
    mc.addBox(spanLen + 0.6, 0.09, 0.09, midX, first.y - 0.12, first.z, mats.bamboo);
    mc.addBox(spanLen + 0.8, 0.08, 1.35, midX, first.y + 0.02, first.z - 0.45, pandalClothMat, 0, 0, 0.08, 0, {
      castShadow: false,
      receiveShadow: false,
    });
  }

  // Near bank (+Z) outer flanks: 4 vertical patterned light panels angled slightly inward so center stays open!
  const nearPanelSpecs: Array<[number, number, number]> = [
    [-6.6, POND_CZ + CHANNEL_R + 2.05, 0.42],
    [-4.1, POND_CZ + CHANNEL_R + 2.45, 0.22],
    [4.1, POND_CZ + CHANNEL_R + 2.45, -0.22],
    [6.6, POND_CZ + CHANNEL_R + 2.05, -0.42],
  ];
  const nearPoleTops: THREE.Vector3[] = [];
  for (let i = 0; i < nearPanelSpecs.length; i++) {
    const [px, pz, yaw] = nearPanelSpecs[i]!;
    if (!insideIsland(px, pz, 0.9)) continue;
    addVerticalLightPanel(
      mc,
      mats,
      root,
      px,
      0.16,
      pz,
      yaw,
      0.66,
      2.2,
      i % 2 === 0 ? panelChevronMat : panelDiamondMat,
      `ratoiya-panel-near-${i}`,
    );
    nearPoleTops.push(new THREE.Vector3(px, 0.16 + 3.05, pz));
  }

  // Perimeter slender bamboo poles (including slightly tilted poles characteristic of rat3.png)
  const poleRingCount = 10;
  const ringPoleTops: THREE.Vector3[] = [];
  for (let i = 0; i < poleRingCount; i++) {
    const u = i / poleRingCount + 0.04;
    const pt = sampleStadiumPerimeter(u, HALF_STRAIGHT, CHANNEL_R + 2.55);
    const rx = POND_CX + pt.x;
    const rz = POND_CZ + pt.z;
    const clamp = Math.min(1, 0.88 / Math.hypot(rx / ISLAND_RX, rz / ISLAND_RZ));
    const px = rx * clamp;
    const pz = rz * clamp;
    const ph = 3.45 + (i % 3) * 0.28;
    const tilt = i % 3 === 0 ? 0.08 : i % 3 === 1 ? -0.06 : 0;
    mc.addCyl(0.052, 0.068, ph, 6, px, 0.16 + ph * 0.5, pz, mats.bamboo, tilt, 0, tilt * 0.6);
    mc.addCyl(0.075, 0.075, 0.12, 6, px, 0.16 + ph * 0.58, pz, i % 2 === 0 ? mats.vermilion : mats.tealPaint);
    ringPoleTops.push(new THREE.Vector3(px, 0.16 + ph, pz));
  }

  // Festive multi-color fairy light garlands & striped bunting pennants between perimeter poles
  const bulbAmber: THREE.Vector3[] = [];
  const bulbCoral: THREE.Vector3[] = [];
  const bulbTeal: THREE.Vector3[] = [];
  const addGarlandSpan = (p0: THREE.Vector3, p1: THREE.Vector3, sag: number, segs: number) => {
    const pts = sampleCatenary(p0, p1, sag, segs);
    const curve = new THREE.CatmullRomCurve3(pts);
    mc.add(new THREE.TubeGeometry(curve, segs, 0.014, 4, false), mats.woodDark, undefined, {
      castShadow: false,
      receiveShadow: false,
    });
    for (let j = 1; j < pts.length - 1; j++) {
      const pt = pts[j]!;
      if (j % 2 === 0) {
        const tri = new THREE.ConeGeometry(0.105, 0.23, 3);
        tri.scale(1, 1, 0.15);
        mc.add(
          tri,
          j % 4 === 0 ? mats.vermilion : mats.turmericYellow,
          composeMatrix(pt.x, pt.y - 0.12, pt.z, Math.PI, Math.atan2(p1.x - p0.x, p1.z - p0.z), 0),
          { castShadow: false, receiveShadow: false },
        );
      }
      const m = j % 3;
      if (m === 0) bulbAmber.push(pt);
      else if (m === 1) bulbCoral.push(pt);
      else bulbTeal.push(pt);
    }
  };
  for (let i = 0; i < ringPoleTops.length; i++) {
    addGarlandSpan(ringPoleTops[i]!, ringPoleTops[(i + 1) % ringPoleTops.length]!, 0.56, 12);
  }
  for (let i = 0; i < farPoleTops.length - 1; i++) {
    addGarlandSpan(farPoleTops[i]!, farPoleTops[i + 1]!, 0.34, 8);
  }
  if (nearPoleTops.length >= 2) {
    addGarlandSpan(nearPoleTops[0]!, nearPoleTops[1]!, 0.32, 7);
    if (nearPoleTops.length >= 4) {
      addGarlandSpan(nearPoleTops[2]!, nearPoleTops[3]!, 0.32, 7);
    }
  }

  // --- 8. Modest Sheikhpura Neighborhood Homes Silhouette & Palms in Rear (-Z) ---
  addVillageHome(mc, mats, -5.2, 0.16, -6.35, 3.2, 2.25, 2.0, 0.24, mats.sandstoneMain, mats.vermilion, false);
  addVillageHome(mc, mats, -1.4, 0.16, -7.1, 3.6, 2.8, 2.1, 0.05, mats.ivoryPlaster, mats.tealPaint, true);
  addVillageHome(mc, mats, 2.4, 0.16, -6.95, 3.4, 2.4, 2.05, -0.12, mats.sandstoneCarved, mats.maroon, false);
  addVillageHome(mc, mats, 5.7, 0.16, -6.05, 2.85, 2.1, 1.95, -0.32, mats.ivoryPlaster, mats.vermilion, false);

  addPalmTree(mc, mats, -9.1, 0.16, -3.6, 6.3, -0.75, 0.4, 0.2);
  addPalmTree(mc, mats, -4.0, 0.16, -7.8, 7.0, -0.38, -0.25, 1.4);
  addPalmTree(mc, mats, 0.6, 0.16, -8.3, 6.6, 0.6, -0.2, 2.7);
  addPalmTree(mc, mats, 4.8, 0.16, -7.5, 6.1, 0.68, 0.15, 3.9);
  addPalmTree(mc, mats, 9.0, 0.16, -3.3, 5.8, 0.72, 0.3, 5.1);

  mc.flush(root, 'ratoiya-static');

  // --- 9. Reflective Dusky Blue Elongated Channel Water + Broken Gold Reflections ---
  const waterPts = buildStadiumPoints(HALF_STRAIGHT, CHANNEL_R + 0.16, 18, 10);
  const waterShape = new THREE.Shape();
  for (let i = 0; i < waterPts.length; i++) {
    const [wx, wz] = waterPts[i]!;
    if (i === 0) waterShape.moveTo(wx, -wz);
    else waterShape.lineTo(wx, -wz);
  }
  waterShape.closePath();
  const waterGeo = new THREE.ShapeGeometry(waterShape, 1);
  waterGeo.rotateX(-Math.PI * 0.5);

  const halfLen = HALF_STRAIGHT + CHANNEL_R + 0.16;
  const halfWid = CHANNEL_R + 0.16;
  const wPos = waterGeo.attributes['position'] as THREE.BufferAttribute;
  const wUv = new Float32Array(wPos.count * 2);
  for (let i = 0; i < wPos.count; i++) {
    wUv[i * 2] = (wPos.getX(i) + halfLen) / (halfLen * 2);
    wUv[i * 2 + 1] = 1 - (wPos.getZ(i) + halfWid) / (halfWid * 2);
  }
  waterGeo.setAttribute('uv', new THREE.BufferAttribute(wUv, 2));
  waterGeo.computeVertexNormals();

  const channelTex = createChannelWaterTexture();
  const waterMat = new THREE.MeshStandardMaterial({
    map: channelTex,
    emissive: 0x1e2c4a,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.35,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'ratoiya-pokhar-water';
  waterMesh.position.set(POND_CX, POND_WATER_Y, POND_CZ);
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  const goldTex = createGoldReflectionTexture();
  const goldMat = new THREE.MeshStandardMaterial({
    map: goldTex,
    color: 0xffd268,
    emissive: 0xffae34,
    emissiveIntensity: 1.12,
    transparent: true,
    opacity: 0.58,
    roughness: 0.18,
    depthWrite: false,
    toneMapped: false,
  });
  const goldMesh = new THREE.Mesh(waterGeo.clone(), goldMat);
  goldMesh.name = 'ratoiya-gold-reflections';
  goldMesh.position.set(POND_CX, POND_WATER_Y + 0.012, POND_CZ);
  root.add(goldMesh);

  // --- 10. Instanced Dense Crowd Meshes (only 4 draw calls for 130+ worshippers!) ---
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  const bodyGeo = new THREE.CylinderGeometry(0.11, 0.175, 0.68, 7);
  bodyGeo.translate(0, 0.34, 0);
  const headGeo = new THREE.SphereGeometry(0.095, 7, 6);
  const wrapGeo = new THREE.SphereGeometry(0.105, 6, 5, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const soopGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.03, 6);

  const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.02 });
  const soopMat = new THREE.MeshStandardMaterial({ color: 0xdba246, roughness: 0.78, metalness: 0.02 });

  const crowdBodies = new THREE.InstancedMesh(bodyGeo, crowdMat, crowd.length);
  const crowdHeads = new THREE.InstancedMesh(headGeo, skinMat, crowd.length);
  const crowdWraps = new THREE.InstancedMesh(wrapGeo, crowdMat, crowd.length);
  crowdBodies.name = 'ratoiya-crowd-bodies';
  crowdHeads.name = 'ratoiya-crowd-heads';
  crowdWraps.name = 'ratoiya-crowd-wraps';
  crowdBodies.castShadow = true;
  crowdBodies.receiveShadow = true;

  const soopHolders: CrowdMember[] = [];
  for (let i = 0; i < crowd.length; i++) {
    const m = crowd[i]!;
    const bodyScaleY = m.isWading ? m.scale * 0.78 : m.scale;
    dummy.position.set(m.x, m.y, m.z);
    dummy.rotation.set(0, m.rotY, 0);
    dummy.scale.set(m.scale * (m.isFemale ? 1.04 : 0.96), bodyScaleY, m.scale * 0.94);
    dummy.updateMatrix();
    crowdBodies.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(m.outfitColor);
    crowdBodies.setColorAt(i, cTmp);

    const headY = m.y + 0.76 * bodyScaleY;
    dummy.position.set(m.x, headY, m.z);
    dummy.scale.setScalar(m.scale);
    dummy.updateMatrix();
    crowdHeads.setMatrixAt(i, dummy.matrix);

    dummy.position.set(m.x, headY + 0.015 * m.scale, m.z);
    dummy.updateMatrix();
    crowdWraps.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(m.headWrapColor);
    crowdWraps.setColorAt(i, cTmp);

    if (m.hasSoop) soopHolders.push(m);
  }
  crowdBodies.instanceMatrix.needsUpdate = true;
  crowdHeads.instanceMatrix.needsUpdate = true;
  crowdWraps.instanceMatrix.needsUpdate = true;
  if (crowdBodies.instanceColor) crowdBodies.instanceColor.needsUpdate = true;
  if (crowdWraps.instanceColor) crowdWraps.instanceColor.needsUpdate = true;
  root.add(crowdBodies, crowdHeads, crowdWraps);

  if (soopHolders.length > 0) {
    const crowdSoops = new THREE.InstancedMesh(soopGeo, soopMat, soopHolders.length);
    crowdSoops.name = 'ratoiya-crowd-soops';
    for (let i = 0; i < soopHolders.length; i++) {
      const m = soopHolders[i]!;
      const bodyScaleY = m.scale * 0.78;
      dummy.position.set(
        m.x + Math.sin(m.rotY) * 0.24 * m.scale,
        m.y + 0.56 * bodyScaleY,
        m.z + Math.cos(m.rotY) * 0.24 * m.scale,
      );
      dummy.rotation.set(0.18, m.rotY, 0);
      dummy.scale.set(m.scale, m.scale, m.scale * 0.78);
      dummy.updateMatrix();
      crowdSoops.setMatrixAt(i, dummy.matrix);
    }
    crowdSoops.instanceMatrix.needsUpdate = true;
    root.add(crowdSoops);
  }

  // --- 11. Instanced Diyas, Flickering Flames, Floating Channel Diyas, Marigolds & Fairy Bulbs ---
  const dCount = buckets.diyas.length;
  const bowlGeo = new THREE.CylinderGeometry(0.088, 0.052, 0.052, 8);
  const diyaBowls = new THREE.InstancedMesh(bowlGeo, mats.clay, dCount);
  diyaBowls.name = 'ratoiya-diya-bowls';
  diyaBowls.receiveShadow = true;
  const fGeo = new THREE.ConeGeometry(0.04, 0.15, 6);
  fGeo.translate(0, 0.068, 0);
  const diyaFlames = new THREE.InstancedMesh(fGeo, mats.flameCore, dCount);
  diyaFlames.name = 'ratoiya-diya-flames';
  for (let i = 0; i < dCount; i++) {
    const d = buckets.diyas[i]!;
    dummy.position.set(d.x, d.y + 0.024 * d.scale, d.z);
    dummy.rotation.set(0, d.phase, 0);
    dummy.scale.setScalar(d.scale);
    dummy.updateMatrix();
    diyaBowls.setMatrixAt(i, dummy.matrix);
    dummy.position.y = d.y + 0.042 * d.scale;
    dummy.updateMatrix();
    diyaFlames.setMatrixAt(i, dummy.matrix);
  }
  diyaBowls.instanceMatrix.needsUpdate = true;
  diyaFlames.instanceMatrix.needsUpdate = true;
  root.add(diyaBowls, diyaFlames);

  // Floating diyas drifting down the elongated bathing channel
  const floaters: FloatingDiya[] = [];
  for (let i = 0; i < 22; i++) {
    const u = i / 22 + (rng() - 0.5) * 0.02;
    const rad = CHANNEL_R * (0.3 + rng() * 0.36);
    const pt = sampleStadiumPerimeter(u, HALF_STRAIGHT * 0.88, rad);
    floaters.push({
      baseX: POND_CX + pt.x,
      baseZ: POND_CZ + pt.z,
      ampX: 0.18 + rng() * 0.16,
      ampZ: 0.08 + rng() * 0.1,
      speed: 0.45 + rng() * 0.5,
      phase: rng() * Math.PI * 2,
      scale: 0.92 + rng() * 0.28,
    });
  }
  const fBowls = new THREE.InstancedMesh(bowlGeo, mats.clay, floaters.length);
  fBowls.name = 'ratoiya-floating-bowls';
  const fFlames = new THREE.InstancedMesh(fGeo, mats.flameCore, floaters.length);
  fFlames.name = 'ratoiya-floating-flames';
  root.add(fBowls, fFlames);

  // Marigold garland blossoms
  const blossomGeo = new THREE.IcosahedronGeometry(0.082, 0);
  const addBlossoms = (pts: THREE.Vector3[], mat: THREE.Material, name: string) => {
    if (pts.length === 0) return;
    const im = new THREE.InstancedMesh(blossomGeo, mat, pts.length);
    im.name = name;
    for (let i = 0; i < pts.length; i++) {
      dummy.position.copy(pts[i]!);
      dummy.rotation.set(i * 0.4, i * 0.8, 0);
      dummy.scale.setScalar(0.95);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
  };
  addBlossoms(buckets.orange, mats.marigoldOrange, 'ratoiya-marigold-orange');
  addBlossoms(buckets.yellow, mats.turmericYellow, 'ratoiya-marigold-yellow');
  addBlossoms(buckets.vermilion, mats.vermilion, 'ratoiya-marigold-vermilion');

  // Striped multi-color festive fairy bulbs
  const bulbGeo = new THREE.SphereGeometry(0.068, 6, 5);
  const coralBulbMat = new THREE.MeshStandardMaterial({
    color: 0xff8060,
    emissive: 0xff5a36,
    emissiveIntensity: 1.04,
    toneMapped: false,
  });
  const tealBulbMat = new THREE.MeshStandardMaterial({
    color: 0x76f0e4,
    emissive: 0x3ec8bc,
    emissiveIntensity: 2.0,
    toneMapped: false,
  });
  const addBulbs = (pts: THREE.Vector3[], mat: THREE.Material, name: string) => {
    if (pts.length === 0) return;
    const im = new THREE.InstancedMesh(bulbGeo, mat, pts.length);
    im.name = name;
    for (let i = 0; i < pts.length; i++) {
      dummy.position.copy(pts[i]!);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
  };
  addBulbs(bulbAmber, mats.flameCore, 'ratoiya-bulbs-amber');
  addBulbs(bulbCoral, coralBulbMat, 'ratoiya-bulbs-coral');
  addBulbs(bulbTeal, tealBulbMat, 'ratoiya-bulbs-teal');

  // Zero-allocation animation updater
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();

  const animate = (t: number): void => {
    // Shimmering broken-gold reflections drifting gently along the elongated channel
    goldTex.offset.x = (t * 0.022) % 1;
    goldTex.offset.y = Math.sin(t * 0.45) * 0.03;
    goldMat.opacity = 0.5 + Math.sin(t * 1.9) * 0.1;

    // Gentle alternating glow pulse on the festive patterned vertical light panels
    panelDiamondMat.emissiveIntensity = 1.12 + Math.sin(t * 2.6) * 0.16;
    panelChevronMat.emissiveIntensity = 1.12 + Math.sin(t * 2.6 + Math.PI * 0.85) * 0.16;

    // Flickering warm stepped diyas
    for (let i = 0; i < dCount; i++) {
      const d = buckets.diyas[i]!;
      const fl = 1.0 + Math.sin(t * 7.5 + d.phase * 4.2) * 0.15 + Math.sin(t * 13.1 + d.phase * 6.8) * 0.07;
      _p.set(d.x, d.y + 0.042 * d.scale, d.z);
      _e.set(Math.sin(t * 4.1 + d.phase) * 0.1, d.phase, Math.cos(t * 3.7 + d.phase) * 0.09);
      _q.setFromEuler(_e);
      _s.set(d.scale * 0.96, d.scale * fl, d.scale * 0.96);
      _m.compose(_p, _q, _s);
      diyaFlames.setMatrixAt(i, _m);
    }
    diyaFlames.instanceMatrix.needsUpdate = true;

    // Gently drifting floating diyas inside the bathing channel
    for (let i = 0; i < floaters.length; i++) {
      const f = floaters[i]!;
      const fx = f.baseX + Math.sin(t * f.speed + f.phase) * f.ampX;
      const fz = f.baseZ + Math.cos(t * f.speed * 0.78 + f.phase) * f.ampZ;
      const fy = POND_WATER_Y + 0.015 + Math.sin(t * 2.1 + f.phase) * 0.012;
      _p.set(fx, fy, fz);
      _e.set(Math.sin(t * 1.6 + f.phase) * 0.06, f.phase, Math.cos(t * 1.4 + f.phase) * 0.06);
      _q.setFromEuler(_e);
      _s.setScalar(f.scale);
      _m.compose(_p, _q, _s);
      fBowls.setMatrixAt(i, _m);

      const ff = 1.0 + Math.sin(t * 8.4 + f.phase * 5.0) * 0.16;
      _p.y = fy + 0.042 * f.scale;
      _s.set(f.scale * 0.95, f.scale * ff, f.scale * 0.95);
      _m.compose(_p, _q, _s);
      fFlames.setMatrixAt(i, _m);
    }
    fBowls.instanceMatrix.needsUpdate = true;
    fFlames.instanceMatrix.needsUpdate = true;
  };

  animate(0);
  return animate;
}
