import * as THREE from 'three';
import { GeometryBatcher, mulberry32 } from './campusGeometry';
import { buildBoysBackFacade, buildBoysFrontFacade, createBoysBlueGlassTexture } from './boysFacade';
import { getHostelTextures, type HostelId, type HostelTextureSet } from './hostelTextures';

export type { HostelId };

const GROUND_Y = 0.06;
const PLINTH_Y = 0.42;
const FLOOR_H = 1.96; // 4 storeys (G+3) directly matching realdrone2.png!
const FLOORS = 4;
const ROOF_Y = PLINTH_Y + FLOOR_H * FLOORS; // 8.26
const PARAPET_TOP = 8.98;

interface HostelSpec {
  id: HostelId;
  seed: number;
  outerW: number;
  outerD: number;
  wingThick: number;
  accentHex: number;
  ivoryHex: number;
  mumtyOffset: Array<[number, number]>;
  tankOffset: [number, number];
  solarStrips: Array<{
    cx: number;
    cz: number;
    cols: number;
    rows: number;
    rotY?: number;
  }>;
  bikeCount: number;
  cycleCount: number;
}

const HOSTEL_SPECS: Record<HostelId, HostelSpec> = {
  // South-West big rectangular courtyard hostel (matched to gecsat.png)
  boys1: {
    id: 'boys1',
    seed: 1011,
    outerW: 16.4,
    outerD: 13.0,
    wingThick: 2.95,
    accentHex: 0xc65e4c,
    ivoryHex: 0xf1e6cf,
    mumtyOffset: [
      [-6.65, -4.95],
      [6.65, 4.95],
    ],
    tankOffset: [3.45, 5.05],
    solarStrips: [
      // Sparse edge PV strips matching shkDrone11.png / satellite
      { cx: -1.6, cz: -5.05, cols: 5, rows: 1 },
      { cx: 6.72, cz: -1.25, cols: 4, rows: 1, rotY: Math.PI * 0.5 },
    ],
    bikeCount: 6,
    cycleCount: 3,
  },
  // South-East big rectangular courtyard hostel (matched to gecsat.png)
  boys2: {
    id: 'boys2',
    seed: 2027,
    outerW: 16.4,
    outerD: 13.0,
    wingThick: 2.95,
    accentHex: 0xbc5646,
    ivoryHex: 0xeee2c9,
    mumtyOffset: [
      [-6.65, 4.95],
      [6.65, -4.95],
    ],
    tankOffset: [4.05, -5.05],
    solarStrips: [
      // Sparse edge PV strips matching shkDrone11.png / satellite
      { cx: -1.6, cz: -5.05, cols: 5, rows: 1 },
      { cx: -6.72, cz: -1.25, cols: 4, rows: 1, rotY: Math.PI * 0.5 },
    ],
    bikeCount: 5,
    cycleCount: 4,
  },
  // East pond-side rectangular courtyard hostel (matched to gecsat.png — bold N & S solar ribbons!)
  girls: {
    id: 'girls',
    seed: 3049,
    outerW: 15.6,
    outerD: 12.6,
    wingThick: 2.85,
    accentHex: 0x84333d,
    ivoryHex: 0xede6d3,
    mumtyOffset: [
      [-6.3, 0.0],
      [6.3, 0.0],
    ],
    tankOffset: [4.65, -4.92],
    solarStrips: [
      // Prominent full-length north (-Z) & south (+Z) solar panel ribbons
      { cx: -1.45, cz: -4.92, cols: 8, rows: 1 },
      { cx: 0.0, cz: 4.92, cols: 10, rows: 1 },
      // Shorter east & west side strips flanking center mumties
      { cx: -6.36, cz: -2.55, cols: 2, rows: 1, rotY: Math.PI * 0.5 },
      { cx: 6.36, cz: 2.55, cols: 2, rows: 1, rotY: Math.PI * 0.5 },
    ],
    bikeCount: 3,
    cycleCount: 4,
  },
};

const CLOTH_COLORS = [0xebe3d2, 0x4b6482, 0x8e564e, 0x5f7360, 0xc9b48a, 0x62707a, 0x9c6e6a, 0x465568] as const;
const RAILING_COLORS: Record<HostelId, number> = {
  boys1: 0x3d4e56,
  boys2: 0x425158,
  girls: 0x48535d,
};
const STUDENT_TOPS = [0xd95f3b, 0x2d7b82, 0xe8a838, 0x3b5b92, 0xf2e4c8, 0x8f3445, 0x5c8c50] as const;
const STUDENT_BOTTOMS = [0x2a3444, 0x363b42, 0x1f2836, 0x4c4844] as const;
const BIKE_COLORS = [0xc93b2b, 0x1e3f66, 0x262a2e, 0xd8d8d4, 0x2d6a4f, 0xd96e2c] as const;

function pick<T>(arr: readonly T[], rng: () => number): T {
  const i = Math.floor(rng() * arr.length) % arr.length;
  return arr[i] as T;
}

function createMaterials(tex: HostelTextureSet, id: HostelId) {
  return {
    concreteGrey: new THREE.MeshStandardMaterial({
      map: tex.concreteGrey,
      bumpMap: tex.concreteGrey ?? null,
      bumpScale: 0.028,
      roughness: 0.97,
      metalness: 0.0,
      envMapIntensity: 0.28,
      vertexColors: true,
    }),
    ivoryConcrete: new THREE.MeshStandardMaterial({
      map: tex.ivoryConcrete,
      roughnessMap: tex.ivoryRoughness ?? null,
      bumpMap: tex.ivoryRoughness ?? null,
      bumpScale: 0.022,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.35,
      vertexColors: true,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      map: tex.terracotta,
      roughnessMap: tex.terracottaRoughness ?? null,
      bumpMap: tex.terracottaRoughness ?? null,
      bumpScale: 0.026,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.36,
      vertexColors: true,
    }),
    windowGrille: new THREE.MeshPhysicalMaterial({
      map: tex.windowGrille,
      emissive: new THREE.Color(0xffc278),
      emissiveMap: tex.windowEmissive ?? null,
      emissiveIntensity: 0.30,
      roughness: 0.09,
      metalness: 0.30,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.54,
      reflectivity: 0.96,
      envMapIntensity: 1.50,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      roughness: 0.34,
      metalness: 0.72,
      envMapIntensity: 1.10,
      vertexColors: true,
    }),
    solarPanel: new THREE.MeshPhysicalMaterial({
      map: tex.solarPanel,
      roughness: 0.18,
      metalness: 0.32,
      clearcoat: 0.92,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.20,
    }),
    props: new THREE.MeshStandardMaterial({
      roughness: 0.44,
      metalness: 0.38,
      envMapIntensity: 0.85,
      vertexColors: true,
    }),
    clothes: new THREE.MeshStandardMaterial({
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
    students: new THREE.MeshStandardMaterial({
      roughness: 0.82,
      metalness: 0.0,
      envMapIntensity: 0.45,
      vertexColors: true,
    }),
    court: new THREE.MeshStandardMaterial({
      map: tex.courtByHostel[id],
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.50,
    }),
    net: new THREE.MeshStandardMaterial({
      map: tex.netTexture,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    sign: new THREE.MeshStandardMaterial({
      map: tex.signByHostel[id],
      roughness: 0.58,
      metalness: 0.04,
      envMapIntensity: 0.65,
    }),
    foliage: new THREE.MeshStandardMaterial({
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.45,
      flatShading: true,
      vertexColors: true,
    }),
    warmGlow: new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: new THREE.Color(0xffab4b),
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.0,
    }),
    blueGlass: new THREE.MeshPhysicalMaterial({
      map: createBoysBlueGlassTexture(),
      roughness: 0.05,
      metalness: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      ior: 1.54,
      reflectivity: 1.0,
      envMapIntensity: 1.65,
    }),
    darkWindow: new THREE.MeshPhysicalMaterial({
      color: 0x101c2a,
      roughness: 0.05,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      ior: 1.54,
      reflectivity: 1.0,
      envMapIntensity: 1.65,
      vertexColors: true,
    }),
  };
}

/** Places a recessed masonry window with stone sill, jamb reveals, lintel head shadow & optional hood. */
function addGrilleWindow(
  batch: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  ivoryCol: number,
  accentCol: number,
  hasHood = true,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Recessed tinted clearcoated glass pane sitting deep inside the plaster opening
  batch.add('windowGrille', new THREE.PlaneGeometry(w, h), { pos: p(0, 0, 0.014), rot });

  // Crisp recessed dark metallic window frame + center mullion & transom bar
  const frameHex = 0x2c363e;
  batch.addBox('darkMetal', 0.022, h, 0.022, ...p(0, 0, 0.026), { rot, color: frameHex });
  batch.addBox('darkMetal', w, 0.020, 0.020, ...p(0, h * 0.16, 0.026), { rot, color: frameHex });
  for (const sx of [-1, 1]) {
    batch.addBox('darkMetal', 0.020, h, 0.024, ...p(sx * (w * 0.5 - 0.010), 0, 0.026), { rot, color: frameHex });
  }
  for (const sy of [-1, 1]) {
    batch.addBox('darkMetal', w, 0.020, 0.024, ...p(0, sy * (h * 0.5 - 0.010), 0.026), { rot, color: frameHex });
  }

  // Soft interior reveal shadow liners (strongest under lintel head, subtler along jambs)
  batch.addBox('ivoryConcrete', w + 0.01, 0.028, 0.070, ...p(0, h * 0.5 + 0.014, 0.050), {
    rot,
    color: 0x867c6e,
    worldUvScale: 0.48,
  });
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.026, h + 0.028, 0.068, ...p(sx * (w * 0.5 + 0.013), 0.014, 0.049), {
      rot,
      color: 0xaba190,
      worldUvScale: 0.48,
    });
  }

  // Proud plaster reveal jambs & lintel head molding creating real recessed window depth
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.042, h + 0.056, 0.082, ...p(sx * (w * 0.5 + 0.042), 0.010, 0.043), {
      rot,
      color: ivoryCol,
      worldUvScale: 0.45,
    });
  }
  batch.addBox('ivoryConcrete', w + 0.14, 0.052, 0.098, ...p(0, h * 0.5 + 0.054, 0.051), {
    rot,
    color: ivoryCol,
    worldUvScale: 0.45,
  });

  // Projecting weathered stone/concrete sill + front rain-drip nosing & underside throat shadow
  batch.addBox('concreteGrey', w + 0.16, 0.044, 0.132, ...p(0, -h * 0.5 - 0.021, 0.068), {
    rot,
    color: 0xb0a79a,
    worldUvScale: 0.45,
  });
  // Crisp front drip-lip nosing hanging along outer underside edge of sill
  batch.addBox('concreteGrey', w + 0.16, 0.018, 0.020, ...p(0, -h * 0.5 - 0.052, 0.124), {
    rot,
    color: 0x948b7e,
    worldUvScale: 0.46,
  });
  // Recessed throat shadow groove tucked behind the drip lip
  batch.addBox('concreteGrey', w + 0.13, 0.016, 0.088, ...p(0, -h * 0.5 - 0.051, 0.052), {
    rot,
    color: 0x5c554b,
    worldUvScale: 0.48,
  });
  // Soft vertical wall shadow band beneath sill overhang
  batch.addBox('ivoryConcrete', w + 0.12, 0.026, 0.014, ...p(0, -h * 0.5 - 0.072, 0.009), {
    rot,
    color: 0x82796b,
    worldUvScale: 0.45,
  });

  if (hasHood) {
    // Sloped masonry chhajja sunshade overhang with crisp drip lip & cast shadow line
    batch.addBox('terracotta', w + 0.24, 0.058, 0.26, ...p(0, h * 0.5 + 0.105, 0.125), {
      rot: [0.14, rotY, 0],
      color: accentCol,
      worldUvScale: 0.5,
    });
    // Front drip-edge fascia lip on chhajja
    batch.addBox('ivoryConcrete', w + 0.25, 0.036, 0.024, ...p(0, h * 0.5 + 0.072, 0.248), {
      rot,
      color: 0xe3dac6,
      worldUvScale: 0.48,
    });
    // Darkened soffit drip shadow directly under chhajja root
    batch.addBox('ivoryConcrete', w + 0.20, 0.032, 0.018, ...p(0, h * 0.5 + 0.076, 0.011), {
      rot,
      color: 0x766c5e,
      worldUvScale: 0.48,
    });
  }
}

/** Thin painted Indian institutional mild-steel railing with slender rails, balusters & anchor posts. */
function addPaintedRailing(
  batch: GeometryBatcher,
  cx: number,
  slabTopY: number,
  cz: number,
  length: number,
  rotY: number,
  paintHex: number,
  opts: { height?: number; balusterSpacing?: number; hasCurb?: boolean; curbHex?: number } = {},
): void {
  const height = opts.height ?? 0.72;
  const spacing = opts.balusterSpacing ?? 0.28;
  const hasCurb = opts.hasCurb ?? true;
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    slabTopY + ly,
    cz - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Low concrete rainwater curb/upstand with cap bevel anchoring the railing stanchions
  const baseBarY = hasCurb ? 0.076 : 0.0;
  if (hasCurb) {
    batch.addBox('concreteGrey', length, 0.060, 0.065, ...p(0, 0.030, 0), {
      rot,
      color: opts.curbHex ?? 0xa8a196,
      worldUvScale: 0.45,
    });
    batch.addBox('concreteGrey', length + 0.012, 0.016, 0.080, ...p(0, 0.068, 0), {
      rot,
      color: 0xb8b0a3,
      worldUvScale: 0.46,
    });
  }

  // Two-tier tubular top handrail: broader grip cap over subtle recessed neck collar
  batch.addBox('darkMetal', length, 0.024, 0.048, ...p(0, height + 0.006, 0), { rot, color: paintHex });
  batch.addBox('darkMetal', length - 0.016, 0.014, 0.028, ...p(0, height - 0.013, 0), { rot, color: 0x263137 });
  // Mid & lower painted tie rails (stepped depths prevent coplanar overlap with balusters)
  batch.addBox('darkMetal', length - 0.02, 0.020, 0.024, ...p(0, baseBarY + (height - baseBarY) * 0.55, 0), {
    rot,
    color: paintHex,
  });
  batch.addBox('darkMetal', length - 0.02, 0.020, 0.024, ...p(0, baseBarY + 0.095, 0), {
    rot,
    color: paintHex,
  });

  // Slender vertical balusters & sturdier anchor stanchions with steel baseplate shoes
  const railSpan = height - baseBarY;
  const count = Math.max(2, Math.round(length / spacing));
  const step = length / count;
  for (let i = 0; i <= count; i++) {
    const lx = -length * 0.5 + i * step;
    const isPost = i === 0 || i === count || i === Math.floor(count * 0.5);
    const thick = isPost ? 0.030 : 0.014;
    batch.addBox('darkMetal', thick, railSpan, thick, ...p(lx, baseBarY + railSpan * 0.5, 0), {
      rot,
      color: paintHex,
    });
    if (isPost) {
      batch.addBox('darkMetal', thick + 0.024, 0.012, thick + 0.024, ...p(lx, baseBarY + 0.006, 0), {
        rot,
        color: 0x22292f,
      });
    }
  }
}

/** Exterior rainwater downpipe with parapet scupper, collector hopper, wall clamps & splash block. */
function addRainDownpipe(
  batch: GeometryBatcher,
  wallX: number,
  wallZ: number,
  rotY: number,
  roofY: number,
  groundY: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    wallX + lx * cos + lz * sin,
    ly,
    wallZ - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];
  const pipeHex = 0x8f9498; // Muted institutional painted grey PVC/iron
  const fitHex = 0x5c646a; // Darker bracket/hopper fittings

  // Recessed scupper cutout on outer parapet face + projecting stub spout
  batch.addBox('darkMetal', 0.15, 0.12, 0.025, ...p(0, roofY + 0.14, 0.008), { rot, color: 0x383430 });
  batch.addBox('props', 0.11, 0.09, 0.11, ...p(0, roofY + 0.14, 0.055), { rot, color: fitHex });

  // Collector hopper box at top of downpipe
  const pipeTop = roofY + 0.02;
  const hopperY = pipeTop + 0.05;
  batch.addBox('props', 0.16, 0.16, 0.14, ...p(0, hopperY, 0.08), { rot, color: fitHex });
  batch.addBox('props', 0.19, 0.025, 0.17, ...p(0, hopperY + 0.08, 0.085), { rot, color: 0x6f777d });

  // Vertical rainwater pipe (offset slightly proud of wall face)
  const pipeBottom = groundY + 0.16;
  const pipeH = pipeTop - pipeBottom;
  batch.addCylinder('props', 0.042, 0.042, pipeH, 6, ...p(0, pipeBottom + pipeH * 0.5, 0.075), {
    color: pipeHex,
  });

  // Wall-mounted bracket collars anchored along every floor level
  for (let fl = 1; fl <= FLOORS; fl++) {
    const cy = Math.min(pipeTop - 0.18, PLINTH_Y + fl * FLOOR_H - 0.14);
    batch.addCylinder('props', 0.054, 0.054, 0.032, 6, ...p(0, cy, 0.075), { color: fitHex });
    batch.addBox('props', 0.09, 0.03, 0.055, ...p(0, cy, 0.03), { rot, color: fitHex });
  }
  batch.addCylinder('props', 0.054, 0.054, 0.032, 6, ...p(0, pipeBottom + 0.22, 0.075), { color: fitHex });
  batch.addBox('props', 0.09, 0.03, 0.055, ...p(0, pipeBottom + 0.22, 0.03), { rot, color: fitHex });

  // Angled rainwater shoe elbow + compact ground splash block seated on apron
  batch.addCylinder('props', 0.044, 0.040, 0.16, 6, ...p(0, groundY + 0.12, 0.125), {
    rot: [0.68, rotY, 0],
    color: fitHex,
  });
  batch.addBox('concreteGrey', 0.24, 0.038, 0.26, ...p(0, groundY + 0.019, 0.15), {
    rot,
    color: 0x948d82,
    worldUvScale: 0.6,
  });
}

/** Subtle draped laundry hung on a sheltered balcony drying line (restrained everyday hostel life). */
function addShelteredLaundry(
  batch: GeometryBatcher,
  cx: number,
  lineY: number,
  cz: number,
  rotY: number,
  span: number,
  rng: () => number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    lineY + ly,
    cz - lx * sin + lz * cos,
  ];
  batch.addBox('darkMetal', span, 0.010, 0.010, ...p(0, 0, 0), { rot: [0, rotY, 0], color: 0x454e54 });

  const pieces = rng() > 0.45 ? 2 : 1;
  for (let i = 0; i < pieces; i++) {
    const lx = pieces === 1 ? (rng() - 0.5) * span * 0.35 : -0.24 + i * 0.48 + (rng() - 0.5) * 0.08;
    const w = 0.28 + rng() * 0.14;
    const h = 0.28 + rng() * 0.18;
    const [px, py, pz] = p(lx, 0, 0);
    addDryingCloth(batch, px, py, pz, rotY, w, h, pick(CLOTH_COLORS, rng));
  }
}

/** Adds draped colorful drying clothes hanging from a balcony rail or rooftop line. */
function addDryingCloth(
  batch: GeometryBatcher,
  x: number,
  topY: number,
  z: number,
  rotY: number,
  w: number,
  h: number,
  color: number,
): void {
  const g = new THREE.PlaneGeometry(w, h, 2, 2);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    if (py < 0) {
      // Gentle drape curve at bottom hem
      pos.setZ(i, pos.getZ(i) + 0.045);
    }
  }
  g.computeVertexNormals();
  batch.add('clothes', g, { pos: [x, topY - h * 0.5, z], rot: [0, rotY, 0], color });
}

/** Minimalist grounded hostel student figure. */
function addHostelStudent(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  rng: () => number,
): void {
  const s = 0.94 + rng() * 0.12;
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * s * cos + lz * s * sin,
    baseY + ly * s,
    z - lx * s * sin + lz * s * cos,
  ];
  const topCol = pick(STUDENT_TOPS, rng);
  const botCol = pick(STUDENT_BOTTOMS, rng);
  const skinCol = pick([0xc9966f, 0xb68158, 0xd4a57c] as const, rng);

  batch.addCylinder('students', 0.046 * s, 0.038 * s, 0.34 * s, 6, ...p(-0.052, 0.17, 0.02), { color: botCol });
  batch.addCylinder('students', 0.046 * s, 0.038 * s, 0.34 * s, 6, ...p(0.052, 0.17, -0.02), { color: botCol });
  batch.addCylinder('students', 0.098 * s, 0.115 * s, 0.30 * s, 7, ...p(0, 0.46, 0), { color: topCol });
  batch.addSphere('students', 0.088 * s, 7, 6, ...p(0, 0.70, 0), { color: skinCol });
  batch.addSphere('students', 0.092 * s, 7, 5, ...p(0, 0.73, -0.015), {
    scale: [1, 0.84, 1.05],
    color: 0x1d1816,
  });
}

/** Compact parked commuter motorcycle. */
function addHostelBike(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  tankColor: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    baseY + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];
  for (const lz of [-0.31, 0.31]) {
    batch.addCylinder('props', 0.15, 0.15, 0.064, 9, ...p(0, 0.15, lz), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0x1f2326,
    });
  }
  batch.addBox('props', 0.13, 0.18, 0.40, ...p(0, 0.24, 0), { rot, color: 0x3a4046 });
  batch.addBox('props', 0.16, 0.13, 0.28, ...p(0, 0.38, 0.08), { rot: [-0.1, rotY, 0], color: tankColor });
  batch.addBox('props', 0.15, 0.068, 0.30, ...p(0, 0.36, -0.20), { rot, color: 0x22262a });
  batch.addBox('props', 0.30, 0.025, 0.025, ...p(0, 0.50, 0.20), { rot, color: 0x2c3238 });
}

/** Compact parked hostel bicycle. */
function addHostelCycle(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  frameColor: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    baseY + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];
  for (const lz of [-0.28, 0.28]) {
    batch.addCylinder('props', 0.16, 0.16, 0.03, 9, ...p(0, 0.16, lz), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0x252a2f,
    });
  }
  batch.addBox('props', 0.03, 0.034, 0.44, ...p(0, 0.32, 0), { rot, color: frameColor });
  batch.addBox('props', 0.03, 0.26, 0.03, ...p(0, 0.28, -0.07), { rot: [0.16, rotY, 0], color: frameColor });
  batch.addBox('props', 0.03, 0.32, 0.03, ...p(0, 0.32, 0.21), { rot: [-0.2, rotY, 0], color: frameColor });
  batch.addBox('props', 0.22, 0.02, 0.02, ...p(0, 0.47, 0.18), { rot, color: 0x3b4248 });
}

/** Rooftop solar panel strip following gecsat.png plans. */
function addRoofSolarStrip(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  cols: number,
  rows: number,
  rotY = 0,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    baseY + ly,
    cz - lx * sin + lz * cos,
  ];
  const pw = 1.02;
  const ph = 1.38;
  const gapX = 0.08;
  const gapZ = 0.24;
  const tilt = 0.32;

  for (let r = 0; r < rows; r++) {
    const rz = -((rows - 1) * (ph * Math.cos(tilt) + gapZ)) * 0.5 + r * (ph * Math.cos(tilt) + gapZ);
    const totalW = cols * pw + (cols - 1) * gapX;
    batch.addBox('props', totalW - 0.1, 0.045, 0.045, ...p(0, 0.34, rz), {
      rot: [0, rotY, 0],
      color: 0x5c6670,
    });
    for (let c = 0; c < cols; c++) {
      const lx = -((cols - 1) * (pw + gapX)) * 0.5 + c * (pw + gapX);
      batch.addBox('props', pw, 0.04, ph, ...p(lx, 0.38, rz), {
        rot: [tilt, rotY, 0],
        color: 0xaab4bc,
      });
      batch.add('solarPanel', new THREE.PlaneGeometry(pw - 0.05, ph - 0.05), {
        pos: p(lx, 0.38 + Math.cos(tilt) * 0.028, rz + Math.sin(tilt) * 0.028),
        rot: [-Math.PI * 0.5 + tilt, rotY, 0],
      });
      batch.addCylinder('props', 0.022, 0.022, 0.25, 5, ...p(lx, 0.125, rz + 0.42), { color: 0x67727b });
      batch.addCylinder('props', 0.022, 0.022, 0.54, 5, ...p(lx, 0.27, rz - 0.42), { color: 0x67727b });
      // Seated concrete footing pads anchoring solar rack legs to roof slab
      batch.addBox('concreteGrey', 0.16, 0.045, 0.16, ...p(lx, 0.0225, rz + 0.42), {
        rot: [0, rotY, 0],
        color: 0x767067,
        worldUvScale: 0.7,
      });
      batch.addBox('concreteGrey', 0.16, 0.045, 0.16, ...p(lx, 0.0225, rz - 0.42), {
        rot: [0, rotY, 0],
        color: 0x767067,
        worldUvScale: 0.7,
      });
    }
  }
}

/** Sintex ribbed rooftop water tank bank on raised concrete platform with PVC outlet manifold. */
function addHostelTanks(batch: GeometryBatcher, cx: number, baseY: number, cz: number): void {
  // Base plinth apron + damp contact skirt seated flush on roof slab
  batch.addBox('concreteGrey', 2.26, 0.04, 1.06, cx, baseY + 0.02, cz, {
    color: 0x625c53,
    worldUvScale: 0.55,
  });
  batch.addBox('concreteGrey', 2.15, 0.10, 0.96, cx, baseY + 0.38, cz, {
    color: 0x8d877e,
    worldUvScale: 0.5,
  });
  // Thin drip shadow directly beneath tank platform slab
  batch.addBox('concreteGrey', 2.10, 0.025, 0.90, cx, baseY + 0.32, cz, {
    color: 0x5d574e,
    worldUvScale: 0.55,
  });
  for (const dx of [-0.88, 0.88]) {
    batch.addBox('concreteGrey', 0.18, 0.30, 0.84, cx + dx, baseY + 0.19, cz, {
      color: 0x6b655d,
      worldUvScale: 0.6,
    });
  }
  const tankXs: Array<[number, number]> = [
    [-0.56, 0x24292e],
    [0.05, 0x24292e],
    [0.64, 0xd8d1c2],
  ];
  for (const [dx, col] of tankXs) {
    const tx = cx + dx;
    const ribCol = col === 0xd8d1c2 ? 0xc0b7a4 : 0x181c20;
    batch.addCylinder('props', 0.28, 0.28, 0.78, 14, tx, baseY + 0.82, cz, { color: col });
    // Five crisp horizontal blow-molded stiffening ribs
    for (const ry of [0.56, 0.69, 0.82, 0.95, 1.08]) {
      batch.addCylinder('props', 0.296, 0.296, 0.028, 14, tx, baseY + ry, cz, { color: ribCol });
    }
    // Stepped tank shoulder dome + threaded neck & lid cap
    batch.addCylinder('props', 0.22, 0.285, 0.055, 14, tx, baseY + 1.225, cz, { color: col });
    batch.addCylinder('props', 0.145, 0.165, 0.06, 12, tx, baseY + 1.275, cz, { color: 0x1b2024 });
    batch.addCylinder('props', 0.162, 0.162, 0.024, 12, tx, baseY + 1.312, cz, { color: 0x2d3339 });
    // Tank outlet stub pipe & brass/dark isolation valve feeding the manifold
    batch.addCylinder('props', 0.026, 0.026, 0.12, 6, tx, baseY + 0.50, cz + 0.30, {
      rot: [Math.PI * 0.5, 0, 0],
      color: 0xbac2c8,
    });
    batch.addBox('darkMetal', 0.058, 0.052, 0.058, tx, baseY + 0.50, cz + 0.35, {
      color: 0x8f6b36,
    });
  }
  // Common horizontal PVC outlet manifold header pipe tying all 3 tanks
  batch.addCylinder('props', 0.028, 0.028, 1.36, 8, cx + 0.04, baseY + 0.50, cz + 0.35, {
    rot: [0, 0, Math.PI * 0.5],
    color: 0xc2c9cf,
  });
  // Overhead fill-line header rail across top shoulders
  batch.addCylinder('props', 0.020, 0.020, 1.26, 6, cx + 0.04, baseY + 1.16, cz - 0.22, {
    rot: [0, 0, Math.PI * 0.5],
    color: 0x9aa4ac,
  });
  // Supply drop riser from manifold down into roof slab with seated collar flange
  batch.addCylinder('props', 0.030, 0.030, 0.48, 8, cx + 0.72, baseY + 0.26, cz + 0.35, {
    color: 0xb0b8bf,
  });
  batch.addCylinder('concreteGrey', 0.075, 0.088, 0.035, 8, cx + 0.72, baseY + 0.045, cz + 0.35, {
    color: 0x676158,
  });
}

/** Builds a courtyard-plan Indian institutional hostel matching GEC Sheikhpura satellite refs. */
export function buildHostel(parent: THREE.Group, id: HostelId): void {
  const spec = HOSTEL_SPECS[id];
  const tex = getHostelTextures();
  const mat = createMaterials(tex, id);
  const rng = mulberry32(spec.seed);
  const batch = new GeometryBatcher();

  const root = new THREE.Group();
  root.name = `gec-hostel-${id}`;
  parent.add(root);

  const { outerW, outerD, wingThick, accentHex, ivoryHex } = spec;
  const hw = outerW * 0.5;
  const hd = outerD * 0.5;
  const innerW = outerW - wingThick * 2;
  const innerD = outerD - wingThick * 2;
  const hiw = innerW * 0.5;
  const hid = innerD * 0.5;
  const bodyH = ROOF_Y - PLINTH_Y;
  const bodyCy = PLINTH_Y + bodyH * 0.5;
  const plinthH = PLINTH_Y - GROUND_Y;
  const plinthCy = GROUND_Y + plinthH * 0.5;

  const isBoys = id === 'boys1' || id === 'boys2';

  // ---- 1. Ground Concrete Pad (strictly inside ±9.5 × ±8.0, bottom at y = 0!) ----
  if (isBoys) {
    // Extend +Z apron edge to z=7.95 so the projecting z=7.80 portal & steps rest solidly on GROUND_Y
    const padD = outerD + 2.55; // 15.55 -> z = [-7.60, +7.95]
    batch.addBox('concreteGrey', outerW + 2.2, GROUND_Y, padD, 0, GROUND_Y * 0.5, 0.175, {
      color: 0xbcb3a3,
      worldUvScale: 0.18,
    });
  } else {
    batch.addBox('concreteGrey', outerW + 2.2, GROUND_Y, outerD + 2.2, 0, GROUND_Y * 0.5, 0, {
      color: 0xbcb3a3,
      worldUvScale: 0.18,
    });
  }

  // Inner courtyard concrete base slightly raised for crisp edge
  batch.addBox('concreteGrey', innerW + 0.08, 0.05, innerD + 0.08, 0, GROUND_Y + 0.025, 0, {
    color: 0xc2b9a8,
    worldUvScale: 0.25,
  });

  // ---- 2. Four Perimeter Hollow-Courtyard Wings (O-plan!) ----
  const addWingMass = (cx: number, cz: number, sx: number, sz: number): void => {
    batch.addBox('concreteGrey', sx + 0.08, plinthH, sz + 0.08, cx, plinthCy, cz, {
      color: 0x7a7368,
      worldUvScale: 0.3,
    });
    // Capillary rising-damp plinth skirt: dark wet contact fillet + muted damp-rise transition
    batch.addBox('concreteGrey', sx + 0.128, 0.058, sz + 0.128, cx, GROUND_Y + 0.029, cz, {
      color: 0x34302a,
      worldUvScale: 0.42,
    });
    batch.addBox('concreteGrey', sx + 0.108, 0.125, sz + 0.108, cx, GROUND_Y + 0.1205, cz, {
      color: 0x524c44,
      worldUvScale: 0.38,
    });
    // Underside shadow throat + plinth coping bevel lip transitioning into warm-cream plaster
    batch.addBox('concreteGrey', sx + 0.098, 0.020, sz + 0.098, cx, PLINTH_Y - 0.046, cz, {
      color: 0x3f3a34,
      worldUvScale: 0.42,
    });
    batch.addBox('concreteGrey', sx + 0.13, 0.036, sz + 0.13, cx, PLINTH_Y - 0.018, cz, {
      color: 0x978f82,
      worldUvScale: 0.42,
    });
    batch.addBox('ivoryConcrete', sx, bodyH, sz, cx, bodyCy, cz, {
      color: ivoryHex,
      worldUvScale: 0.24,
    });
    // Weathered grey-taupe concrete roof terrace slab (matches realdrone2.png)
    batch.addBox('concreteGrey', sx - 0.18, 0.06, sz - 0.18, cx, ROOF_Y + 0.03, cz, {
      color: 0x9c9589,
      worldUvScale: 0.22,
    });
  };
  // North (-Z) & South (+Z) wings run full width
  addWingMass(0, -(hid + wingThick * 0.5), outerW, wingThick);
  addWingMass(0, hid + wingThick * 0.5, outerW, wingThick);
  // West (-X) & East (+X) wings bridge between them
  addWingMass(-(hiw + wingThick * 0.5), 0, wingThick, innerD + 0.02);
  addWingMass(hiw + wingThick * 0.5, 0, wingThick, innerD + 0.02);

  const railHex = RAILING_COLORS[id];

  // Subtle cream horizontal floor-slab stringcourses with soft drip-shadow underside bands
  for (let fl = 1; fl <= FLOORS; fl++) {
    const fy = PLINTH_Y + fl * FLOOR_H;
    if (!isBoys) {
      batch.addBox('ivoryConcrete', outerW + 0.12, 0.08, wingThick + 0.12, 0, fy, -(hid + wingThick * 0.5), {
        color: 0xefe9d8,
        worldUvScale: 0.38,
      });
      batch.addBox('ivoryConcrete', outerW + 0.12, 0.08, wingThick + 0.12, 0, fy, hid + wingThick * 0.5, {
        color: 0xefe9d8,
        worldUvScale: 0.38,
      });
    }
    batch.addBox('ivoryConcrete', wingThick + 0.12, 0.08, outerD + 0.12, -(hiw + wingThick * 0.5), fy, 0, {
      color: 0xefe9d8,
      worldUvScale: 0.38,
    });
    batch.addBox('ivoryConcrete', wingThick + 0.12, 0.08, outerD + 0.12, hiw + wingThick * 0.5, fy, 0, {
      color: 0xefe9d8,
      worldUvScale: 0.38,
    });
    // Whisper-thin soffit shadow bands tucked below projecting slab edges
    if (!isBoys) {
      batch.addBox('ivoryConcrete', outerW + 0.04, 0.032, wingThick + 0.04, 0, fy - 0.056, -(hid + wingThick * 0.5), {
        color: 0x9f9686,
        worldUvScale: 0.42,
      });
      batch.addBox('ivoryConcrete', outerW + 0.04, 0.032, wingThick + 0.04, 0, fy - 0.056, hid + wingThick * 0.5, {
        color: 0x9f9686,
        worldUvScale: 0.42,
      });
    }
    batch.addBox('ivoryConcrete', wingThick + 0.04, 0.032, outerD + 0.04, -(hiw + wingThick * 0.5), fy - 0.056, 0, {
      color: 0x9f9686,
      worldUvScale: 0.42,
    });
    batch.addBox('ivoryConcrete', wingThick + 0.04, 0.032, outerD + 0.04, hiw + wingThick * 0.5, fy - 0.056, 0, {
      color: 0x9f9686,
      worldUvScale: 0.42,
    });
  }

  // ---- 3. Projecting Corner Bays (boys +Z corners replaced by tan stair towers in boysFacade.ts) ----
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (isBoys && sz === 1) continue;
      const cx = sx * (hw - 0.85);
      const cz = sz * (hd - 0.85);
      const cw = 2.45;
      const cd = 2.45;
      const bx = cx + sx * 0.18;
      const bz = cz + sz * 0.18;
      const faceZ = cz + sz * (cd * 0.5 + 0.20);
      batch.addBox('concreteGrey', cw, plinthH, cd, bx, plinthCy, bz, {
        color: 0x7e776c,
        worldUvScale: 0.3,
      });
      // Capillary rising-damp skirt + underside shadow throat + plinth bevel cap matching main wing plinths
      batch.addBox('concreteGrey', cw + 0.068, 0.058, cd + 0.068, bx, GROUND_Y + 0.029, bz, {
        color: 0x34302a,
        worldUvScale: 0.42,
      });
      batch.addBox('concreteGrey', cw + 0.044, 0.12, cd + 0.044, bx, GROUND_Y + 0.118, bz, {
        color: 0x524c44,
        worldUvScale: 0.38,
      });
      batch.addBox('concreteGrey', cw + 0.036, 0.020, cd + 0.036, bx, PLINTH_Y - 0.046, bz, {
        color: 0x3f3a34,
        worldUvScale: 0.42,
      });
      batch.addBox('concreteGrey', cw + 0.07, 0.036, cd + 0.07, bx, PLINTH_Y - 0.018, bz, {
        color: 0x989083,
        worldUvScale: 0.42,
      });
      batch.addBox('ivoryConcrete', cw, bodyH + 0.24, cd, bx, bodyCy + 0.12, bz, {
        color: ivoryHex,
        worldUvScale: 0.25,
      });
      // Deep dusty crimson vertical inset panel on front/back corner faces with reveal cheeks & top drip shadow
      batch.addBox('terracotta', 1.15, bodyH - 0.35, 0.06, bx, bodyCy + 0.06, faceZ, {
        color: isBoys ? 0xc45c4a : 0x7d262f,
        worldUvScale: 0.38,
      });
      for (const rx of [-1, 1]) {
        batch.addBox('ivoryConcrete', 0.06, bodyH - 0.31, 0.095, bx + rx * 0.605, bodyCy + 0.06, faceZ + sz * 0.012, {
          color: 0xe3dbc7,
          worldUvScale: 0.45,
        });
      }
      batch.addBox('ivoryConcrete', 1.24, 0.04, 0.088, bx, bodyCy + 0.06 + (bodyH - 0.35) * 0.5 + 0.02, faceZ + sz * 0.010, {
        color: 0x8f8576,
        worldUvScale: 0.45,
      });
      // Roof cap + subtle shadow line underneath cap overhang
      batch.addBox('ivoryConcrete', cw + 0.12, 0.14, cd + 0.12, bx, PARAPET_TOP - 0.08, bz, {
        color: 0xede7d6,
        worldUvScale: 0.4,
      });
      batch.addBox('ivoryConcrete', cw + 0.04, 0.036, cd + 0.04, bx, PARAPET_TOP - 0.168, bz, {
        color: 0x9b9282,
        worldUvScale: 0.45,
      });
    }
  }

  // ---- 4. Parapet Walls Around Outer & Courtyard Roof Edges ----
  const parH = PARAPET_TOP - ROOF_Y;
  const parY = ROOF_Y + parH * 0.5;
  const addParapet = (x: number, z: number, sx: number, sz: number): void => {
    batch.addBox('ivoryConcrete', sx, parH - 0.06, sz, x, parY - 0.03, z, {
      color: ivoryHex,
      worldUvScale: 0.32,
    });
    // Base weather/flashing fillet grounding parapet cleanly on terrace slab
    batch.addBox('concreteGrey', sx + 0.02, 0.065, sz + 0.02, x, ROOF_Y + 0.092, z, {
      color: 0x766e62,
      worldUvScale: 0.48,
    });
    // Projecting stone/concrete coping cap
    batch.addBox('concreteGrey', sx + 0.10, 0.075, sz + 0.10, x, PARAPET_TOP - 0.03, z, {
      color: 0x8b8376,
      worldUvScale: 0.45,
    });
    // Crisp recessed drip-groove shadow directly under coping overhang
    batch.addBox('ivoryConcrete', sx + 0.032, 0.034, sz + 0.032, x, PARAPET_TOP - 0.084, z, {
      color: 0x62594e,
      worldUvScale: 0.45,
    });
  };
  // Outer parapets
  addParapet(0, -hd + 0.12, outerW, 0.22);
  if (isBoys) {
    // Keep center gap clear behind the red frame's upper inset colonnade
    const segW = hw - 2.42;
    addParapet(-(2.42 + segW * 0.5), hd - 0.12, segW, 0.22);
    addParapet(2.42 + segW * 0.5, hd - 0.12, segW, 0.22);
  } else {
    addParapet(0, hd - 0.12, outerW, 0.22);
  }
  addParapet(-hw + 0.12, 0, 0.22, outerD);
  addParapet(hw - 0.12, 0, 0.22, outerD);
  // Inner courtyard parapets
  addParapet(0, -hid - 0.10, innerW + 0.22, 0.20);
  addParapet(0, hid + 0.10, innerW + 0.22, 0.20);
  addParapet(-hiw - 0.10, 0, 0.20, innerD);
  addParapet(hiw + 0.10, 0, 0.20, innerD);

  // ---- 5. Exterior Fenestration with Security Grilles, Terracotta Piers & Balconies ----
  const frontWinXs = [-4.6, -2.9, 2.9, 4.6];
  const backWinXs = [-4.6, -2.6, -0.85, 0.85, 2.6, 4.6];
  const sideWinZs = [-3.0, -1.0, 1.0, 3.0];

  for (let floor = 0; floor < FLOORS; floor++) {
    const fy = PLINTH_Y + floor * FLOOR_H;
    const wy = fy + 0.98;
    // South (+Z) front facade & North (-Z) back facade (boys rebuilt in boysFacade.ts)
    if (!isBoys) {
      for (const wx of frontWinXs) {
        addGrilleWindow(batch, wx, wy, hd, 0.88, 0.90, 0, ivoryHex, accentHex, true);
      }
      for (const wx of backWinXs) {
        addGrilleWindow(batch, wx, wy, -hd, 0.86, 0.90, Math.PI, ivoryHex, accentHex, true);
      }
    }
    // East (+X) & West (-X) exterior facades
    for (const wz of sideWinZs) {
      addGrilleWindow(batch, hw, wy, wz, 0.86, 0.90, Math.PI * 0.5, ivoryHex, accentHex, true);
      addGrilleWindow(batch, -hw, wy, wz, 0.86, 0.90, -Math.PI * 0.5, ivoryHex, accentHex, true);
    }

    // Projecting exterior balconies with thin painted railings, soffit shadows & limited sheltered student life
    if (floor > 0) {
      if (!isBoys) {
        for (const sx of [-1, 1]) {
          const bx = sx * 3.75;
          // Front balcony slab + soft underside soffit shadow + thin painted railing
          batch.addBox('concreteGrey', 3.0, 0.09, 0.58, bx, fy + 0.045, hd + 0.26, {
            color: 0xa29d94,
            worldUvScale: 0.4,
          });
          batch.addBox('concreteGrey', 2.94, 0.025, 0.50, bx, fy - 0.012, hd + 0.23, {
            color: 0x706960,
            worldUvScale: 0.4,
          });
          addPaintedRailing(batch, bx, fy + 0.09, hd + 0.515, 2.96, 0, railHex, { balusterSpacing: 0.27 });
          // Side end returns
          for (const ex of [-1, 1]) {
            addPaintedRailing(batch, bx + ex * 1.465, fy + 0.09, hd + 0.27, 0.50, Math.PI * 0.5, railHex, {
              balusterSpacing: 0.25,
              hasCurb: false,
            });
          }
          // Limited everyday signs of life tucked inside sheltered balcony (not hanging over the exterior rail)
          if (rng() > 0.62) {
            addShelteredLaundry(batch, bx + (rng() - 0.5) * 0.85, fy + 1.06, hd + 0.29, 0, 1.08, rng);
          } else if (floor === 1 && sx === 1) {
            // Small balcony potted plant seated cleanly inside the slab
            const px = bx + sx * 1.05;
            batch.addCylinder('terracotta', 0.095, 0.068, 0.14, 7, px, fy + 0.16, hd + 0.27, { color: accentHex });
            batch.addSphere('foliage', 0.11, 6, 5, px, fy + 0.29, hd + 0.27, {
              scale: [1.0, 0.9, 1.0],
              color: 0x5c8c48,
            });
          }
        }
      }
      // Side balconies on East (+X) and West (-X) center
      for (const sx of [-1, 1]) {
        const srot = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        batch.addBox('concreteGrey', 0.54, 0.09, 3.2, sx * (hw + 0.24), fy + 0.045, 0, {
          color: 0xa29d94,
          worldUvScale: 0.4,
        });
        batch.addBox('concreteGrey', 0.46, 0.025, 3.12, sx * (hw + 0.21), fy - 0.012, 0, {
          color: 0x706960,
          worldUvScale: 0.4,
        });
        addPaintedRailing(batch, sx * (hw + 0.475), fy + 0.09, 0, 3.16, srot, railHex, { balusterSpacing: 0.28 });
        for (const ez of [-1, 1]) {
          addPaintedRailing(batch, sx * (hw + 0.24), fy + 0.09, ez * 1.565, 0.48, 0, railHex, {
            balusterSpacing: 0.24,
            hasCurb: false,
          });
        }
        if (rng() > 0.68) {
          addShelteredLaundry(batch, sx * (hw + 0.27), fy + 1.04, (rng() - 0.5) * 0.95, srot, 1.04, rng);
        }
      }
    }
  }

  // ---- 5b. Exterior Rainwater Drainage (symmetrical downpipes clear of corner bays, windows & balconies) ----
  const pipeX = hw - 2.42;
  const pipeZ = hd - 2.40;
  if (!isBoys) {
    addRainDownpipe(batch, -pipeX, hd, 0, ROOF_Y, GROUND_Y);
    addRainDownpipe(batch, pipeX, hd, 0, ROOF_Y, GROUND_Y);
  }
  addRainDownpipe(batch, -pipeX, -hd, Math.PI, ROOF_Y, GROUND_Y);
  addRainDownpipe(batch, pipeX, -hd, Math.PI, ROOF_Y, GROUND_Y);
  addRainDownpipe(batch, -hw, -pipeZ, -Math.PI * 0.5, ROOF_Y, GROUND_Y);
  addRainDownpipe(batch, hw, pipeZ, Math.PI * 0.5, ROOF_Y, GROUND_Y);

  // Secondary rooftop parapet overflow scupper stubs on opposite side transitions
  for (const [sx, sz, srot] of [
    [-hw, pipeZ, -Math.PI * 0.5],
    [hw, -pipeZ, Math.PI * 0.5],
  ] as Array<[number, number, number]>) {
    batch.addBox('darkMetal', 0.13, 0.10, 0.025, sx + (sx > 0 ? 0.008 : -0.008), ROOF_Y + 0.14, sz, {
      rot: [0, srot, 0],
      color: 0x383430,
    });
    batch.addBox('props', 0.10, 0.075, 0.12, sx + (sx > 0 ? 0.06 : -0.06), ROOF_Y + 0.14, sz, {
      rot: [0, srot, 0],
      color: 0x6c747a,
    });
  }

  // ---- 6. Front Entrance Facade (+Z) & Boys Rear Facade (-Z) ----
  if (isBoys) {
    const facadeDims = {
      groundY: GROUND_Y,
      plinthY: PLINTH_Y,
      floorH: FLOOR_H,
      floors: FLOORS,
      roofY: ROOF_Y,
      parapetTop: PARAPET_TOP,
      outerW,
      outerD,
      wingThick,
    };
    buildBoysFrontFacade(batch, id, facadeDims);
    buildBoysBackFacade(batch, facadeDims);
  } else {
    const portW = 3.85;
    const portFrontZ = hd + 0.96;
    // Dusty terracotta rectangular portal frame
    batch.addBox('terracotta', portW, 0.54, 1.15, 0, 3.38, hd + 0.42, {
      color: accentHex,
      worldUvScale: 0.35,
    });
    for (const sx of [-1, 1]) {
      batch.addBox('terracotta', 0.36, 3.38 - GROUND_Y, 0.38, sx * (portW * 0.5 - 0.18), GROUND_Y + (3.38 - GROUND_Y) * 0.5, portFrontZ - 0.19, {
        color: accentHex,
        worldUvScale: 0.4,
      });
    }
    // White entrance fascia vertical pilasters framing lobby up to roofline
    for (const sx of [-1, 1]) {
      batch.addBox('terracotta', 0.36, bodyH + 0.28, 0.22, sx * 1.92, bodyCy + 0.14, hd + 0.06, {
        color: accentHex,
        worldUvScale: 0.38,
      });
    }
    // Upper-center stairwell glazing above entrance canopy (floors 1..3)
    for (let fl = 1; fl < FLOORS; fl++) {
      addGrilleWindow(batch, 0, PLINTH_Y + fl * FLOOR_H + 0.98, hd, 1.85, 0.96, 0, ivoryHex, accentHex, false);
    }
    // Recessed soffit ceiling under portico canopy (clear of warmGlow strip below)
    batch.addBox('ivoryConcrete', portW - 0.24, 0.016, 0.96, 0, 3.108, hd + 0.44, {
      color: 0x766c60,
      worldUvScale: 0.42,
    });
    // Recessed glass entry door framed with plaster jamb reveals & lintel shadow
    batch.add('windowGrille', new THREE.PlaneGeometry(1.75, 1.98), { pos: [0, PLINTH_Y + 1.0, hd + 0.016] });
    for (const sx of [-1, 1]) {
      batch.addBox('ivoryConcrete', 0.07, 2.02, 0.11, sx * 0.91, PLINTH_Y + 1.01, hd + 0.055, {
        color: ivoryHex,
        worldUvScale: 0.45,
      });
      batch.addBox('ivoryConcrete', 0.028, 1.98, 0.08, sx * 0.865, PLINTH_Y + 1.0, hd + 0.048, {
        color: 0xa29888,
        worldUvScale: 0.48,
      });
    }
    batch.addBox('ivoryConcrete', 1.90, 0.05, 0.11, 0, PLINTH_Y + 2.02, hd + 0.055, {
      color: ivoryHex,
      worldUvScale: 0.45,
    });
    batch.addBox('ivoryConcrete', 1.78, 0.03, 0.08, 0, PLINTH_Y + 1.98, hd + 0.048, {
      color: 0x82786a,
      worldUvScale: 0.48,
    });
    batch.addBox('warmGlow', 1.15, 0.04, 0.35, 0, 3.08, hd + 0.48);
    for (let s = 0; s < 3; s++) {
      const sh = plinthH / 3;
      batch.addBox('concreteGrey', 2.8, sh, 0.32, 0, GROUND_Y + (s + 0.5) * sh, hd + 0.82 - s * 0.28, {
        color: s % 2 === 0 ? 0x9e988e : 0x908a80,
        worldUvScale: 0.4,
      });
    }
    // Tiny exterior hostel sign plaque mounted cleanly on canopy fascia!
    batch.add('sign', new THREE.PlaneGeometry(2.85, 0.52), { pos: [0, 3.38, portFrontZ + 0.06] });
  }

  // ---- 7. Inner Courtyard Veranda Balconies, Windows & Laundry (4 crisp rows G+3!) ----
  for (let floor = 0; floor < FLOORS; floor++) {
    const fy = PLINTH_Y + floor * FLOOR_H;
    const wy = fy + 0.98;
    // Inner north & south corridor windows
    for (const wx of [-3.6, -1.8, 0, 1.8, 3.6]) {
      if (Math.abs(wx) <= hiw - 0.5) {
        addGrilleWindow(batch, wx, wy, -hid, 0.86, 0.88, 0, ivoryHex, accentHex, false);
        addGrilleWindow(batch, wx, wy, hid, 0.86, 0.88, Math.PI, ivoryHex, accentHex, false);
      }
    }
    // Inner east & west corridor windows
    for (const wz of [-2.1, 0, 2.1]) {
      if (Math.abs(wz) <= hid - 0.5) {
        addGrilleWindow(batch, -hiw, wy, wz, 0.82, 0.88, Math.PI * 0.5, ivoryHex, accentHex, false);
        addGrilleWindow(batch, hiw, wy, wz, 0.82, 0.88, -Math.PI * 0.5, ivoryHex, accentHex, false);
      }
    }
    // Inner corridor veranda ledges, thin painted railings & restrained sheltered laundry on Floors 1..3
    if (floor > 0) {
      const rw = innerW - 0.1;
      const rd = innerD - 0.1;
      batch.addBox('concreteGrey', rw, 0.09, 0.48, 0, fy + 0.045, -hid + 0.24, { color: 0xa49f96 });
      batch.addBox('concreteGrey', rw, 0.09, 0.48, 0, fy + 0.045, hid - 0.24, { color: 0xa49f96 });
      batch.addBox('concreteGrey', 0.48, 0.09, rd - 0.9, -hiw + 0.24, fy + 0.045, 0, { color: 0xa49f96 });
      batch.addBox('concreteGrey', 0.48, 0.09, rd - 0.9, hiw - 0.24, fy + 0.045, 0, { color: 0xa49f96 });
      // Deeper soffit occlusion shadows beneath inner veranda slabs
      batch.addBox('concreteGrey', rw - 0.04, 0.028, 0.44, 0, fy - 0.014, -hid + 0.22, { color: 0x5b544a });
      batch.addBox('concreteGrey', rw - 0.04, 0.028, 0.44, 0, fy - 0.014, hid - 0.22, { color: 0x5b544a });
      batch.addBox('concreteGrey', 0.44, 0.028, rd - 0.94, -hiw + 0.22, fy - 0.014, 0, { color: 0x5b544a });
      batch.addBox('concreteGrey', 0.44, 0.028, rd - 0.94, hiw - 0.22, fy - 0.014, 0, { color: 0x5b544a });
      // Subtle floor-wall skirting shadow grounding inner corridor walls on veranda slab
      batch.addBox('concreteGrey', rw - 0.08, 0.065, 0.022, 0, fy + 0.1225, -hid + 0.012, { color: 0x625b50 });
      batch.addBox('concreteGrey', rw - 0.08, 0.065, 0.022, 0, fy + 0.1225, hid - 0.012, { color: 0x625b50 });
      batch.addBox('concreteGrey', 0.022, 0.065, rd - 0.96, -hiw + 0.012, fy + 0.1225, 0, { color: 0x625b50 });
      batch.addBox('concreteGrey', 0.022, 0.065, rd - 0.96, hiw - 0.012, fy + 0.1225, 0, { color: 0x625b50 });

      addPaintedRailing(batch, 0, fy + 0.09, -hid + 0.455, rw - 0.9, 0, railHex, { balusterSpacing: 0.34 });
      addPaintedRailing(batch, 0, fy + 0.09, hid - 0.455, rw - 0.9, Math.PI, railHex, { balusterSpacing: 0.34 });
      addPaintedRailing(batch, -hiw + 0.455, fy + 0.09, 0, rd - 0.9, Math.PI * 0.5, railHex, { balusterSpacing: 0.34 });
      addPaintedRailing(batch, hiw - 0.455, fy + 0.09, 0, rd - 0.9, -Math.PI * 0.5, railHex, { balusterSpacing: 0.34 });

      // Limited everyday sheltered laundry tucked inside courtyard veranda lines
      if (rng() > 0.35) {
        addShelteredLaundry(batch, -2.0 + rng() * 1.1, fy + 1.06, -hid + 0.29, 0, 1.15, rng);
      }
      if (floor === 2 && rng() > 0.30) {
        addShelteredLaundry(batch, 1.5 + rng() * 1.1, fy + 1.06, hid - 0.29, Math.PI, 1.08, rng);
      }
    }
  }

  // ---- 8. Inner Courtyard Badminton Court (confirmed by college!) ----
  const courtW = Math.min(7.2, innerW - 2.4);
  const courtD = courtW * 0.5;
  batch.add('court', new THREE.PlaneGeometry(courtW, courtD), {
    pos: [0, GROUND_Y + 0.058, 0],
    rot: [-Math.PI * 0.5, 0, 0],
  });
  // Slender badminton net poles & translucent net mesh
  for (const sz of [-1, 1]) {
    batch.addCylinder('darkMetal', 0.025, 0.025, 0.92, 6, 0, GROUND_Y + 0.51, sz * (courtD * 0.42), {
      color: 0x283036,
    });
  }
  batch.add('net', new THREE.PlaneGeometry(courtD * 0.84, 0.34), {
    pos: [0, GROUND_Y + 0.78, 0],
    rot: [0, Math.PI * 0.5, 0],
  });

  // ---- 9. Rooftop Solar Arrays (exact satellite plans!), Stairhead Mumties & Water Tanks ----
  for (const strip of spec.solarStrips) {
    addRoofSolarStrip(batch, strip.cx, ROOF_Y + 0.06, strip.cz, strip.cols, strip.rows, strip.rotY ?? 0);
  }
  for (const [mx, mz] of spec.mumtyOffset) {
    // Front corners on boys hostels already terminate in tall symmetrical tan stair towers
    if (isBoys && mz > 0) continue;
    const doorDir = mz >= 0 ? -1 : 1;
    const doorZ = mz + doorDir * 1.075;
    batch.addBox('ivoryConcrete', 2.25, 1.92, 2.15, mx, ROOF_Y + 0.96, mz, {
      color: 0xe6dec7,
      worldUvScale: 0.3,
    });
    // Weathered grey flat concrete stairhead roof + drip shadow beneath overhang
    batch.addBox('concreteGrey', 2.38, 0.16, 2.28, mx, ROOF_Y + 1.96, mz, {
      color: 0x9b9489,
      worldUvScale: 0.38,
    });
    batch.addBox('ivoryConcrete', 2.28, 0.036, 2.18, mx, ROOF_Y + 1.862, mz, {
      color: 0x9c9282,
      worldUvScale: 0.45,
    });
    // Recessed stairhead door with thin frame reveal & lintel shadow
    batch.addBox('darkMetal', 0.68, 1.38, 0.04, mx, ROOF_Y + 0.69, doorZ + doorDir * 0.015, {
      color: 0x334047,
    });
    for (const dx of [-1, 1]) {
      batch.addBox('ivoryConcrete', 0.055, 1.44, 0.09, mx + dx * 0.365, ROOF_Y + 0.72, doorZ + doorDir * 0.035, {
        color: 0xe6dec7,
        worldUvScale: 0.45,
      });
    }
    batch.addBox('ivoryConcrete', 0.80, 0.06, 0.11, mx, ROOF_Y + 1.42, doorZ + doorDir * 0.045, {
      color: 0xebe3cf,
      worldUvScale: 0.45,
    });
    batch.addBox('ivoryConcrete', 0.70, 0.03, 0.08, mx, ROOF_Y + 1.38, doorZ + doorDir * 0.038, {
      color: 0x8a8072,
      worldUvScale: 0.48,
    });
    batch.addBox('concreteGrey', 0.82, 0.06, 0.24, mx, ROOF_Y + 0.09, doorZ + doorDir * 0.10, {
      color: 0xa29b8f,
      worldUvScale: 0.5,
    });
  }
  addHostelTanks(batch, spec.tankOffset[0], ROOF_Y + 0.06, spec.tankOffset[1]);

  // Subtle rooftop parapet vent pipes with seated base collars
  for (const [vx, vz] of [
    [-4.2, -5.8],
    [4.4, 5.8],
  ] as Array<[number, number]>) {
    batch.addCylinder('props', 0.055, 0.055, 0.52, 6, vx, ROOF_Y + 0.26, vz, { color: 0xaab2b7 });
    batch.addCylinder('concreteGrey', 0.095, 0.11, 0.04, 6, vx, ROOF_Y + 0.08, vz, { color: 0x706a62 });
  }

  // ---- 10. Parked Bikes, Bicycles, Tiny Planters & Grounded Students ----
  if (isBoys) {
    // Keep front forecourt open to match official photos; park vehicles tucked along the clear wing sides
    for (let i = 0; i < Math.min(3, spec.bikeCount); i++) {
      addHostelBike(batch, -hw - 0.52, GROUND_Y, -2.4 + i * 1.1, Math.PI * 0.5 + (rng() - 0.5) * 0.14, pick(BIKE_COLORS, rng));
    }
    for (let i = 0; i < Math.min(3, spec.cycleCount); i++) {
      addHostelCycle(batch, hw + 0.52, GROUND_Y, -2.2 + i * 1.0, -Math.PI * 0.5 + (rng() - 0.5) * 0.2, pick(BIKE_COLORS, rng));
    }
  } else {
    for (let i = 0; i < spec.bikeCount; i++) {
      const bx = -hw + 1.15 + i * 0.72;
      addHostelBike(batch, bx, GROUND_Y, hd + 0.65, 0.28 + (rng() - 0.5) * 0.14, pick(BIKE_COLORS, rng));
    }
    for (let i = 0; i < spec.cycleCount; i++) {
      const cx = hw - 1.15 - i * 0.62;
      addHostelCycle(batch, cx, GROUND_Y, hd + 0.72, -0.22 + (rng() - 0.5) * 0.2, pick(BIKE_COLORS, rng));
    }
    // Tiny terracotta entrance planter pots
    for (const sx of [-1, 1]) {
      const px = sx * 2.45;
      batch.addCylinder('terracotta', 0.24, 0.17, 0.30, 8, px, GROUND_Y + 0.15, hd + 0.78, { color: accentHex });
      batch.addSphere('foliage', 0.24, 7, 6, px, GROUND_Y + 0.44, hd + 0.78, {
        scale: [1.05, 0.85, 1.05],
        color: id === 'girls' ? 0x5c8c48 : 0x4b783c,
      });
    }
  }

  // Grounded students: courtyard badminton players + entrance + balconies!
  addHostelStudent(batch, -courtW * 0.34, GROUND_Y + 0.058, 0.35, Math.PI * 0.5, rng);
  addHostelStudent(batch, courtW * 0.32, GROUND_Y + 0.058, -0.45, -Math.PI * 0.5, rng);
  addHostelStudent(batch, -1.8, GROUND_Y + 0.05, hid - 0.9, 2.8, rng);
  addHostelStudent(batch, 2.2, GROUND_Y + 0.05, -hid + 0.9, 0.2, rng);
  if (isBoys) {
    // Clear of tan stair towers, ramp and ochre portal piers
    addHostelStudent(batch, -3.55, GROUND_Y, hd + 0.78, 2.6, rng);
    addHostelStudent(batch, -2.75, GROUND_Y, hd + 0.84, 1.5, rng);
    addHostelStudent(batch, 0.42, PLINTH_Y, hd + 0.52, -0.2, rng);
  } else {
    // Front entrance students
    addHostelStudent(batch, -0.65, GROUND_Y, hd + 1.02, 2.9, rng);
    addHostelStudent(batch, 0.85, GROUND_Y, hd + 0.95, -2.5, rng);
    addHostelStudent(batch, -2.85, GROUND_Y, hd + 0.72, 1.3, rng);
  }
  // Students hanging out on upper courtyard balconies
  addHostelStudent(batch, -2.6, PLINTH_Y + FLOOR_H + 0.09, -hid + 0.26, 0, rng);
  addHostelStudent(batch, 1.9, PLINTH_Y + FLOOR_H * 2 + 0.09, -hid + 0.26, 0.2, rng);

  // Build merged meshes (~14 draw calls total per hostel!)
  const addMerged = (
    bucket: string,
    material: THREE.Material,
    opts?: { castShadow?: boolean; receiveShadow?: boolean; name?: string },
  ): void => {
    const mesh = batch.buildMesh(bucket, material, opts);
    if (mesh) root.add(mesh);
  };

  addMerged('concreteGrey', mat.concreteGrey, { castShadow: true, receiveShadow: true, name: `hostel-${id}-concrete` });
  addMerged('ivoryConcrete', mat.ivoryConcrete, { castShadow: true, receiveShadow: true, name: `hostel-${id}-ivory` });
  addMerged('terracotta', mat.terracotta, { castShadow: true, receiveShadow: true, name: `hostel-${id}-terracotta` });
  addMerged('windowGrille', mat.windowGrille, { castShadow: false, receiveShadow: true, name: `hostel-${id}-windows` });
  addMerged('darkMetal', mat.darkMetal, { castShadow: true, receiveShadow: true, name: `hostel-${id}-metal` });
  addMerged('solarPanel', mat.solarPanel, { castShadow: true, receiveShadow: true, name: `hostel-${id}-solar` });
  addMerged('props', mat.props, { castShadow: true, receiveShadow: true, name: `hostel-${id}-props` });
  addMerged('clothes', mat.clothes, { castShadow: false, receiveShadow: true, name: `hostel-${id}-clothes` });
  addMerged('students', mat.students, { castShadow: true, receiveShadow: true, name: `hostel-${id}-students` });
  addMerged('court', mat.court, { castShadow: false, receiveShadow: true, name: `hostel-${id}-court` });
  addMerged('net', mat.net, { castShadow: false, receiveShadow: false, name: `hostel-${id}-net` });
  addMerged('sign', mat.sign, { castShadow: false, receiveShadow: true, name: `hostel-${id}-sign` });
  addMerged('foliage', mat.foliage, { castShadow: true, receiveShadow: true, name: `hostel-${id}-foliage` });
  addMerged('warmGlow', mat.warmGlow, { castShadow: false, receiveShadow: false, name: `hostel-${id}-glow` });
  addMerged('blueGlass', mat.blueGlass, { castShadow: false, receiveShadow: true, name: `hostel-${id}-blue-glass` });
  addMerged('darkWindow', mat.darkWindow, { castShadow: false, receiveShadow: true, name: `hostel-${id}-dark-window` });
}
