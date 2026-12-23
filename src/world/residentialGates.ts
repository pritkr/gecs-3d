import * as THREE from 'three';
import { GeometryBatcher, mulberry32 } from './campusGeometry';
import { getHostelTextures } from './hostelTextures';

interface SignSpec {
  readonly title: string;
  readonly subtitle: string;
  readonly bgHex: string;
  readonly borderHex: string;
  readonly accentHex: string;
  readonly titleHex: string;
  readonly subHex: string;
  readonly width: number;
  readonly height: number;
}

interface GateConfig {
  readonly rootName: string;
  readonly seed: number;
  readonly z: number;
  readonly totalWidth: number;
  readonly clearOpening: number;
  readonly mainPierW: number;
  readonly mainPierH: number;
  readonly mainPierD: number;
  readonly endPierW: number;
  readonly endPierH: number;
  readonly endPierD: number;
  readonly midPierX: number | null;
  readonly dwarfWallH: number;
  readonly wallT: number;
  readonly railH: number;
  readonly signWallEndX: number;
  readonly signWallH: number;
  readonly leafW: number;
  readonly leafH: number;
  readonly leafOpenAngleRad: number;
  readonly leafStyle: 'girls-arched' | 'faculty-modern';
  readonly pathW: number;
  readonly pathBackZ: number;
  readonly pathFrontZ: number;
  readonly sign: SignSpec;
  readonly accentHex: number;
  readonly wallCreamHex: number;
  readonly copingHex: number;
  readonly steelHex: number;
  readonly brassHex: number;
  readonly hasInnerWingReturn: boolean;
  readonly innerReturnDepth: number;
  readonly hasOverheadHeader?: boolean;
  readonly dampPlinthHex?: number;
  readonly pierCapHex?: number;
  readonly overheadSign?: SignSpec;
  readonly enclosure?: {
    readonly rearZ: number;
    readonly sideBays: number;
    readonly rearBays: number;
    readonly leftLawnBackZ: number;
    readonly rightLawnBackZ: number;
  };
}

const GIRLS_CONFIG: GateConfig = {
  rootName: 'girls-hostel-gate',
  seed: 6109,
  z: 10.7,
  totalWidth: 21.8,
  clearOpening: 4.10,
  mainPierW: 0.74,
  mainPierH: 3.60,
  mainPierD: 0.64,
  endPierW: 0.56,
  endPierH: 2.08,
  endPierD: 0.54,
  midPierX: -6.56,
  dwarfWallH: 0.72,
  wallT: 0.30,
  railH: 0.98,
  signWallEndX: 6.52,
  signWallH: 1.88,
  leafW: 1.98,
  leafH: 1.92,
  leafOpenAngleRad: 1.36, // ~78° inward (-Z): bold wrought-iron presence while clearing kerbs (±1.52) & steps (z=7.94)
  leafStyle: 'girls-arched',
  pathW: 2.76,
  pathBackZ: 7.12, // tucks under hostel portico steps (z=7.94..6.94)
  pathFrontZ: 11.15, // meets east service lane edge (x=32.85) cleanly
  sign: {
    title: 'GIRLS’ HOSTEL',
    subtitle: 'GOVT. ENGINEERING COLLEGE, SHEIKHPURA',
    bgHex: '#4f1b24',
    borderHex: '#f1e7d2',
    accentHex: '#d8b46c',
    titleHex: '#fffaf0',
    subHex: '#ebd6b0',
    width: 3.16,
    height: 0.72,
  },
  overheadSign: {
    title: 'GIRLS’ HOSTEL',
    subtitle: 'GOVT. ENGINEERING COLLEGE, SHEIKHPURA',
    bgHex: '#4a1821',
    borderHex: '#f5ecd9',
    accentHex: '#e0ba68',
    titleHex: '#fffcf4',
    subHex: '#f0dcb7',
    width: 3.42,
    height: 0.54,
  },
  hasOverheadHeader: true,
  accentHex: 0x84333d,
  wallCreamHex: 0xf1eadb,
  copingHex: 0xc9bfad,
  dampPlinthHex: 0x5c554f,
  pierCapHex: 0x9c9489,
  steelHex: 0x181e24,
  brassHex: 0xd8b25f,
  hasInnerWingReturn: false,
  innerReturnDepth: 0,
  enclosure: {
    rearZ: -9.15,
    sideBays: 5,
    rearBays: 5,
    leftLawnBackZ: 7.10,
    rightLawnBackZ: 7.93,
  },
};

const FACULTY_CONFIG: GateConfig = {
  rootName: 'faculty-quarters-gate',
  seed: 7213,
  z: 7.85,
  totalWidth: 12.0,
  clearOpening: 3.50,
  mainPierW: 0.64,
  mainPierH: 2.58,
  mainPierD: 0.58,
  endPierW: 0.50,
  endPierH: 1.94,
  endPierD: 0.50,
  midPierX: null,
  dwarfWallH: 0.66,
  wallT: 0.28,
  railH: 0.92,
  signWallEndX: 5.75,
  signWallH: 1.76,
  leafW: 1.68,
  leafH: 1.76,
  leafOpenAngleRad: 1.52, // ~87° inward (-Z), clears porch columns (±1.47) & pond walkway (+Z)
  leafStyle: 'faculty-modern',
  pathW: 2.38,
  pathBackZ: 6.72, // tucks under faculty steps (z=6.84)
  pathFrontZ: 8.46, // meets pond walkway cleanly (local z=8.1)
  sign: {
    title: 'FACULTY QUARTERS',
    subtitle: 'GOVT. ENGINEERING COLLEGE, SHEIKHPURA',
    bgHex: '#1f2d3a',
    borderHex: '#f0e8d6',
    accentHex: '#d5b268',
    titleHex: '#fffcf4',
    subHex: '#d9d2c0',
    width: 2.94,
    height: 0.66,
  },
  accentHex: 0x8e2f36,
  wallCreamHex: 0xf0e9da,
  copingHex: 0xc8beac,
  steelHex: 0x20272e,
  brassHex: 0xc9a55b,
  hasInnerWingReturn: false,
  innerReturnDepth: 0,
};

function createSignTexture(spec: SignSpec): THREE.CanvasTexture {
  const w = 1024;
  const h = Math.round((w * spec.height) / spec.width);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich satin enamel/granite plaque background
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, spec.bgHex);
    grad.addColorStop(1, '#14191e');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 1;
    ctx.fillRect(0, 0, w, h);

    // Subtle solid coat over gradient so hue stays true and rich
    ctx.globalAlpha = 0.80;
    ctx.fillStyle = spec.bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    // Crisp outer border & warm gold inner hairline frame
    ctx.strokeStyle = spec.borderHex;
    ctx.lineWidth = Math.max(6, Math.round(h * 0.036));
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.strokeStyle = spec.accentHex;
    ctx.lineWidth = Math.max(3, Math.round(h * 0.015));
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Corner mounting bolts
    const boltOffset = 38;
    ctx.fillStyle = spec.accentHex;
    for (const [bx, by] of [
      [boltOffset, boltOffset],
      [w - boltOffset, boltOffset],
      [boltOffset, h - boltOffset],
      [w - boltOffset, h - boltOffset],
    ] as const) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Large high-contrast uppercase title
    const titleSize = Math.round(h * 0.42);
    ctx.font = `700 ${titleSize}px "Space Grotesk", "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillText(spec.title, w * 0.5 + 2, h * 0.44 + 3);
    ctx.fillStyle = spec.titleHex;
    ctx.fillText(spec.title, w * 0.5, h * 0.44);

    // Thin divider rule beneath title
    ctx.fillStyle = spec.accentHex;
    ctx.fillRect(w * 0.14, h * 0.69, w * 0.72, Math.max(2, Math.round(h * 0.012)));

    // Crisp institution sub-line
    const subSize = Math.round(h * 0.135);
    ctx.font = `600 ${subSize}px "IBM Plex Mono", "Helvetica Neue", Arial, sans-serif`;
    ctx.fillStyle = spec.subHex;
    ctx.fillText(spec.subtitle, w * 0.5, h * 0.815);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createPaverTexture(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = mulberry32(seed);
    // Warm mortar joints
    ctx.fillStyle = '#aba190';
    ctx.fillRect(0, 0, w, h);

    const rows = 10;
    const cols = 6;
    const rw = w / cols;
    const rh = h / rows;
    const gap = 3;

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : rw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const x = c * rw + offset + gap * 0.5;
        const y = r * rh + gap * 0.5;
        const bw = rw - gap;
        const bh = rh - gap;
        const tone = (rng() - 0.5) * 18;
        const isBorderBand = (r === 0 || r === 9) && rng() > 0.35;
        const red = Math.round((isBorderBand ? 186 : 212) + tone);
        const green = Math.round((isBorderBand ? 148 : 204) + tone * 0.9);
        const blue = Math.round((isBorderBand ? 132 : 189) + tone * 0.8);
        ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        ctx.fillRect(x, y, bw, bh);

        // Subtle stone top highlight
        ctx.fillStyle = 'rgba(255, 250, 240, 0.14)';
        ctx.fillRect(x, y, bw, 3);
      }
    }

    // Fine aggregate mineral grain
    for (let i = 0; i < 1600; i++) {
      const light = rng() > 0.48;
      ctx.fillStyle = light ? 'rgba(255,252,244,0.10)' : 'rgba(98,88,72,0.10)';
      ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const pad = t * 24;
      const alpha = (1 - t) * (1 - t) * 0.14;
      ctx.fillStyle = `rgba(22, 18, 12, ${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, 10 + (1 - t) * 14);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createForecourtGrassTexture(seed: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = mulberry32(seed);
    ctx.fillStyle = '#6f9246';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 8 + rng() * 26;
      const ry = 6 + rng() * 20;
      const t = rng();
      ctx.fillStyle =
        t < 0.42
          ? 'rgba(138, 166, 84, 0.24)'
          : t < 0.78
            ? 'rgba(84, 118, 52, 0.22)'
            : 'rgba(154, 162, 102, 0.14)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(176, 198, 116, 0.18)' : 'rgba(56, 84, 34, 0.16)';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function addShadowQuad(
  parent: THREE.Object3D,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI * 0.5;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 2;
  parent.add(m);
}

function addMasonryPier(
  batch: GeometryBatcher,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  cfg: GateConfig,
  withLantern: boolean,
): void {
  const plinthH = 0.42;
  const neckY = h - 0.30;
  const footingHex = cfg.dampPlinthHex ?? 0x8e8679;
  const waterTableHex = cfg.pierCapHex ?? cfg.copingHex;

  // Damp splash footing sunk slightly below y=0 (zero floating seam), crimson-terracotta dado & water-table cap
  batch.addBox('concreteGrey', w + 0.14, 0.14, d + 0.14, cx, 0.05, cz, {
    color: footingHex,
    worldUvScale: 0.4,
  });
  batch.addBox('terracotta', w + 0.06, plinthH, d + 0.06, cx, 0.12 + plinthH * 0.5, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.45,
  });
  const waterTableH = 0.048;
  batch.addBox('graniteCap', w + 0.09, waterTableH, d + 0.09, cx, 0.12 + plinthH + waterTableH * 0.5, cz, {
    color: waterTableHex,
    worldUvScale: 0.45,
  });

  // Main warm cream masonry shaft
  const shaftBaseY = 0.12 + plinthH + waterTableH;
  const shaftH = neckY - shaftBaseY;
  const shaftCy = shaftBaseY + shaftH * 0.5;
  batch.addBox('ivoryConcrete', w, shaftH, d, cx, shaftCy, cz, {
    color: cfg.wallCreamHex,
    worldUvScale: 0.36,
  });

  // Subtle architectural trim panels on front/rear (+Z/-Z) faces
  const panelW = w * 0.62;
  const panelH = Math.max(0.45, shaftH * 0.72);
  for (const sz of [-1, 1]) {
    batch.addBox('ivoryConcrete', panelW, panelH, 0.04, cx, shaftCy, cz + sz * (d * 0.5 + 0.006), {
      color: 0xdfd5c2,
      worldUvScale: 0.45,
    });
    // Crisp terracotta vertical accent strip inside main gate pier panels
    if (withLantern) {
      batch.addBox('terracotta', panelW * 0.28, panelH - 0.16, 0.025, cx, shaftCy, cz + sz * (d * 0.5 + 0.022), {
        color: cfg.accentHex,
        worldUvScale: 0.45,
      });
    }
  }

  // Crimson collar band + stepped granite/stone capital
  batch.addBox('terracotta', w + 0.08, 0.09, d + 0.08, cx, neckY + 0.045, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.45,
  });
  batch.addBox('graniteCap', w + 0.16, 0.10, d + 0.16, cx, neckY + 0.14, cz, {
    color: cfg.copingHex,
    worldUvScale: 0.45,
  });
  batch.addBox('graniteCap', w + 0.04, 0.08, d + 0.04, cx, neckY + 0.23, cz, {
    color: 0xd6cdbc,
    worldUvScale: 0.45,
  });

  // Warm post-top globe lantern on dark bronze pedestal
  if (withLantern) {
    const topY = neckY + 0.27;
    batch.addBox('darkMetal', 0.24, 0.06, 0.24, cx, topY + 0.03, cz, { color: cfg.steelHex });
    batch.addCylinder('darkMetal', 0.065, 0.095, 0.16, 8, cx, topY + 0.14, cz, { color: cfg.steelHex });
    batch.addCylinder('brass', 0.095, 0.095, 0.03, 10, cx, topY + 0.225, cz, { color: cfg.brassHex });
    batch.addSphere('globe', 0.165, 12, 10, cx, topY + 0.37, cz, { color: 0xfff1cc });
    batch.addCylinder('darkMetal', 0.02, 0.11, 0.06, 8, cx, topY + 0.54, cz, { color: cfg.steelHex });
    batch.addSphere('brass', 0.032, 8, 6, cx, topY + 0.585, cz, { color: cfg.brassHex });
  }
}

function addRailingBay(
  batch: GeometryBatcher,
  x0: number,
  x1: number,
  cz: number,
  cfg: GateConfig,
): void {
  const span = x1 - x0;
  const cx = (x0 + x1) * 0.5;
  const plinthH = 0.22;
  const dwarfH = cfg.dwarfWallH;

  // Damp splash masonry footing (sunk slightly below y=0) + crimson skirt + cream dwarf wall + coping
  const footingHex = cfg.dampPlinthHex ?? 0x90887b;
  batch.addBox('concreteGrey', span, 0.12, cfg.wallT + 0.08, cx, 0.04, cz, {
    color: footingHex,
    worldUvScale: 0.4,
  });
  batch.addBox('terracotta', span, plinthH, cfg.wallT + 0.03, cx, 0.10 + plinthH * 0.5, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.45,
  });
  const bodyH = dwarfH - (0.10 + plinthH);
  batch.addBox('ivoryConcrete', span, bodyH, cfg.wallT, cx, 0.10 + plinthH + bodyH * 0.5, cz, {
    color: cfg.wallCreamHex,
    worldUvScale: 0.36,
  });
  batch.addBox('graniteCap', span + 0.04, 0.075, cfg.wallT + 0.10, cx, dwarfH + 0.0375, cz, {
    color: cfg.copingHex,
    worldUvScale: 0.45,
  });

  // Painted dark steel open railings seated on the coping
  const railBaseY = dwarfH + 0.075;
  const railTopY = railBaseY + cfg.railH;
  const barThickness = 0.032;

  batch.addBox('darkMetal', span, 0.042, 0.052, cx, railBaseY + 0.09, cz, { color: cfg.steelHex });
  batch.addBox('darkMetal', span, 0.042, 0.052, cx, railTopY - 0.15, cz, { color: cfg.steelHex });
  batch.addBox('darkMetal', span, 0.048, 0.062, cx, railTopY, cz, { color: cfg.steelHex });

  const spacing = 0.22;
  const count = Math.max(4, Math.floor(span / spacing));
  for (let i = 1; i < count; i++) {
    const px = x0 + (i / count) * span;
    batch.addBox('darkMetal', barThickness, cfg.railH + 0.06, barThickness, px, railBaseY + (cfg.railH + 0.06) * 0.5, cz, {
      color: cfg.steelHex,
    });
    // Crisp brass/steel spear finial tip in its matching PBR material bucket
    const isBrass = i % 2 === 0;
    batch.addCylinder(isBrass ? 'brass' : 'darkMetal', 0.004, 0.024, 0.085, 4, px, railTopY + 0.07, cz, {
      color: isBrass ? cfg.brassHex : cfg.steelHex,
    });
    // Subtle decorative horizontal brass ring between upper rails
    if (!isBrass && i + 1 < count) {
      batch.add('brass', new THREE.TorusGeometry(0.068, 0.012, 6, 12), {
        pos: [px + span / (count * 2), railTopY - 0.075, cz],
        color: cfg.brassHex,
      });
    }
  }
}

function addRailingBayZ(
  batch: GeometryBatcher,
  cx: number,
  z0: number,
  z1: number,
  cfg: GateConfig,
): void {
  const span = z1 - z0;
  const cz = (z0 + z1) * 0.5;
  const plinthH = 0.22;
  const dwarfH = cfg.dwarfWallH;

  const footingHex = cfg.dampPlinthHex ?? 0x90887b;
  batch.addBox('concreteGrey', cfg.wallT + 0.08, 0.12, span, cx, 0.04, cz, {
    color: footingHex,
    worldUvScale: 0.4,
  });
  batch.addBox('terracotta', cfg.wallT + 0.03, plinthH, span, cx, 0.10 + plinthH * 0.5, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.45,
  });
  const bodyH = dwarfH - (0.10 + plinthH);
  batch.addBox('ivoryConcrete', cfg.wallT, bodyH, span, cx, 0.10 + plinthH + bodyH * 0.5, cz, {
    color: cfg.wallCreamHex,
    worldUvScale: 0.36,
  });
  batch.addBox('graniteCap', cfg.wallT + 0.10, 0.075, span + 0.04, cx, dwarfH + 0.0375, cz, {
    color: cfg.copingHex,
    worldUvScale: 0.45,
  });

  const railBaseY = dwarfH + 0.075;
  const railTopY = railBaseY + cfg.railH;
  const barThickness = 0.032;

  batch.addBox('darkMetal', 0.052, 0.042, span, cx, railBaseY + 0.09, cz, { color: cfg.steelHex });
  batch.addBox('darkMetal', 0.052, 0.042, span, cx, railTopY - 0.15, cz, { color: cfg.steelHex });
  batch.addBox('darkMetal', 0.062, 0.048, span, cx, railTopY, cz, { color: cfg.steelHex });

  const spacing = 0.22;
  const count = Math.max(4, Math.floor(span / spacing));
  for (let i = 1; i < count; i++) {
    const pz = z0 + (i / count) * span;
    batch.addBox('darkMetal', barThickness, cfg.railH + 0.06, barThickness, cx, railBaseY + (cfg.railH + 0.06) * 0.5, pz, {
      color: cfg.steelHex,
    });
    const isBrass = i % 2 === 0;
    batch.addCylinder(isBrass ? 'brass' : 'darkMetal', 0.004, 0.024, 0.085, 4, cx, railTopY + 0.07, pz, {
      color: isBrass ? cfg.brassHex : cfg.steelHex,
    });
    if (!isBrass && i + 1 < count) {
      batch.add('brass', new THREE.TorusGeometry(0.068, 0.012, 6, 12), {
        pos: [cx, railTopY - 0.075, pz + span / (count * 2)],
        rot: [0, Math.PI * 0.5, 0],
        color: cfg.brassHex,
      });
    }
  }
}

function addSignWallBay(
  batch: GeometryBatcher,
  root: THREE.Group,
  x0: number,
  x1: number,
  cz: number,
  cfg: GateConfig,
): void {
  const span = x1 - x0;
  const cx = (x0 + x1) * 0.5;
  const wallH = cfg.signWallH;
  const plinthH = 0.34;
  const frontZ = cz + cfg.wallT * 0.5;

  // Solid damp masonry footing, crimson base band, cream wall mass, sandstone cap coping
  const footingHex = cfg.dampPlinthHex ?? 0x8e8679;
  batch.addBox('concreteGrey', span, 0.12, cfg.wallT + 0.10, cx, 0.04, cz, {
    color: footingHex,
    worldUvScale: 0.4,
  });
  batch.addBox('terracotta', span, plinthH, cfg.wallT + 0.05, cx, 0.10 + plinthH * 0.5, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.42,
  });
  const bodyH = wallH - (0.10 + plinthH);
  const bodyCy = 0.10 + plinthH + bodyH * 0.5;
  batch.addBox('ivoryConcrete', span, bodyH, cfg.wallT, cx, bodyCy, cz, {
    color: cfg.wallCreamHex,
    worldUvScale: 0.34,
  });
  // Recessed cream plaster panel frame around plaque
  batch.addBox('ivoryConcrete', span - 0.24, bodyH - 0.20, 0.032, cx, bodyCy, frontZ + 0.012, {
    color: 0xe3dac7,
    worldUvScale: 0.4,
  });
  // Crimson top frieze + dressed sandstone coping overhang
  batch.addBox('terracotta', span + 0.02, 0.075, cfg.wallT + 0.04, cx, wallH + 0.0375, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.45,
  });
  batch.addBox('graniteCap', span + 0.08, 0.09, cfg.wallT + 0.14, cx, wallH + 0.12, cz, {
    color: cfg.copingHex,
    worldUvScale: 0.45,
  });

  // Prominent high-contrast enamel/granite wall sign plaque
  const sw = Math.min(cfg.sign.width, span - 0.34);
  const sh = cfg.sign.height;
  const signY = Math.max(1.16, bodyCy + 0.04);

  // Dark bronze/steel bezel housing projecting cleanly off the cream wall
  batch.addBox('darkMetal', sw + 0.10, sh + 0.10, 0.06, cx, signY, frontZ + 0.038, {
    color: cfg.steelHex,
  });
  batch.addBox('brass', sw + 0.04, sh + 0.04, 0.03, cx, signY, frontZ + 0.063, {
    color: cfg.brassHex,
  });

  // Subtle architectural hood light bar crowning the plaque
  batch.addBox('darkMetal', sw * 0.56, 0.038, 0.15, cx, signY + sh * 0.5 + 0.11, frontZ + 0.085, {
    color: cfg.steelHex,
  });
  batch.addBox('globe', sw * 0.48, 0.016, 0.04, cx, signY + sh * 0.5 + 0.088, frontZ + 0.125, {
    color: 0xffeec2,
  });

  const signTex = createSignTexture(cfg.sign);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.28,
    metalness: 0.18,
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signMat);
  signMesh.name = `${cfg.rootName}-sign`;
  signMesh.position.set(cx, signY, frontZ + 0.090);
  signMesh.castShadow = false;
  signMesh.receiveShadow = true;
  root.add(signMesh);
}

/**
 * Builds the bold overhead entrance header beam, double-sided illuminated signboard,
 * and wrought-iron cresting arch spanning directly between the two main gate piers.
 */
function addOverheadHeader(
  batch: GeometryBatcher,
  root: THREE.Group,
  cz: number,
  cfg: GateConfig,
): void {
  const clearSpan = cfg.clearOpening;
  const beamW = clearSpan + 0.08; // embeds 0.04m into each pier shaft so zero seam
  const neckY = cfg.mainPierH - 0.30; // 3.30 on GIRLS_CONFIG
  const beamBotY = 2.68; // generous clearance above hostel passage (y=2.65)
  const beamBodyTopY = neckY;
  const beamBodyH = beamBodyTopY - beamBotY;
  const beamD = 0.44;
  const friezeH = 0.09;
  const copingH = 0.09;
  const copingTopY = beamBodyTopY + friezeH + copingH;

  // Lower wrought-iron soffit tie flange anchoring pier-to-pier
  batch.addBox('darkMetal', beamW + 0.04, 0.06, beamD + 0.06, 0, beamBotY + 0.03, cz, {
    color: cfg.steelHex,
  });
  // Solid masonry lintel body matching the main piers
  batch.addBox('ivoryConcrete', beamW, beamBodyH - 0.06, beamD, 0, beamBotY + 0.06 + (beamBodyH - 0.06) * 0.5, cz, {
    color: cfg.wallCreamHex,
    worldUvScale: 0.34,
  });
  // Continuous crimson header frieze band aligned with main pier collar bands
  batch.addBox('terracotta', beamW + 0.02, friezeH, beamD + 0.06, 0, beamBodyTopY + friezeH * 0.5, cz, {
    color: cfg.accentHex,
    worldUvScale: 0.45,
  });
  // Projecting dressed stone cornice coping overhang
  batch.addBox('graniteCap', beamW + 0.08, copingH, beamD + 0.14, 0, beamBodyTopY + friezeH + copingH * 0.5, cz, {
    color: cfg.copingHex,
    worldUvScale: 0.45,
  });

  // Pier-face dark steel gusset brackets reinforcing underside beam seats
  for (const sx of [-1, 1]) {
    const innerX = sx * (clearSpan * 0.5);
    batch.addBox('darkMetal', 0.16, 0.18, 0.12, innerX - sx * 0.08, beamBotY - 0.09, cz, {
      color: cfg.steelHex,
    });
    batch.addBox('brass', 0.045, 0.045, 0.15, innerX - sx * 0.09, beamBotY - 0.11, cz, {
      color: cfg.brassHex,
    });
  }

  // Double-sided high-contrast overhead signboard (readable from road AND courtyard)
  if (cfg.overheadSign) {
    const sw = Math.min(cfg.overheadSign.width, clearSpan - 0.44);
    const sh = cfg.overheadSign.height;
    const signY = beamBotY + 0.06 + (beamBodyH - 0.06) * 0.52;
    const signTex = createSignTexture(cfg.overheadSign);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.24,
      metalness: 0.20,
    });

    for (const sz of [-1, 1]) {
      const faceZ = cz + sz * (beamD * 0.5);
      // Dark steel bezel -> brushed brass frame -> enamel plaque (clean 13mm steps, zero Z-fighting)
      batch.addBox('darkMetal', sw + 0.16, sh + 0.12, 0.055, 0, signY, faceZ + sz * 0.028, {
        color: cfg.steelHex,
      });
      batch.addBox('brass', sw + 0.08, sh + 0.06, 0.032, 0, signY, faceZ + sz * 0.052, {
        color: cfg.brassHex,
      });
      // Architectural hood light fixture illuminating the overhead plaque
      batch.addBox('darkMetal', sw * 0.62, 0.036, 0.15, 0, signY + sh * 0.5 + 0.11, faceZ + sz * 0.082, {
        color: cfg.steelHex,
      });
      batch.addBox('globe', sw * 0.54, 0.016, 0.042, 0, signY + sh * 0.5 + 0.088, faceZ + sz * 0.122, {
        color: 0xffeec2,
      });

      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signMat);
      plaque.name = `${cfg.rootName}-overhead-sign-${sz > 0 ? 'front' : 'rear'}`;
      plaque.position.set(0, signY, faceZ + sz * 0.082);
      if (sz < 0) plaque.rotation.y = Math.PI;
      plaque.castShadow = false;
      plaque.receiveShadow = true;
      root.add(plaque);
    }
  }

  // Handcrafted arched wrought-iron cresting crowning the header coping
  const archHalfSpan = clearSpan * 0.42; // 1.72m
  const archPeakRise = 0.38;
  const segs = 12;
  const mat = new THREE.Matrix4();
  const zAxis = new THREE.Vector3(0, 0, 1);

  const archCurveY = (x: number): number => {
    const t = Math.min(1, Math.abs(x) / archHalfSpan);
    return copingTopY + 0.12 + (1 - t * t) * archPeakRise;
  };

  // Segmented top arch bar + base flat bar + slender intermediate verticals & brass finials
  batch.addBox('darkMetal', archHalfSpan * 2 + 0.08, 0.036, 0.044, 0, copingTopY + 0.08, cz, {
    color: cfg.steelHex,
  });
  for (let i = 0; i < segs; i++) {
    const x0 = -archHalfSpan + (i / segs) * archHalfSpan * 2;
    const x1 = -archHalfSpan + ((i + 1) / segs) * archHalfSpan * 2;
    const y0 = archCurveY(x0);
    const y1 = archCurveY(x1);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const q = new THREE.Quaternion().setFromAxisAngle(zAxis, ang);
    mat.compose(new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, cz), q, new THREE.Vector3(1, 1, 1));
    batch.add('darkMetal', new THREE.BoxGeometry(len + 0.015, 0.038, 0.044), {
      matrix: mat,
      color: cfg.steelHex,
    });
  }

  for (let i = 0; i <= segs; i++) {
    const x = -archHalfSpan + (i / segs) * archHalfSpan * 2;
    const topY = archCurveY(x);
    const h = topY - copingTopY;
    batch.addBox('darkMetal', 0.028, h, 0.028, x, copingTopY + h * 0.5, cz, {
      color: cfg.steelHex,
    });
    const isCenter = i === segs / 2;
    const isBrass = isCenter || i % 2 === 0;
    if (isCenter) {
      // Prominent central brass spire finial
      batch.addSphere('brass', 0.048, 10, 8, x, topY + 0.05, cz, { color: cfg.brassHex });
      batch.addCylinder('brass', 0.005, 0.032, 0.14, 6, x, topY + 0.15, cz, { color: cfg.brassHex });
    } else if (isBrass) {
      batch.addCylinder('brass', 0.004, 0.022, 0.09, 4, x, topY + 0.045, cz, { color: cfg.brassHex });
    }
    if (i < segs && i % 2 === 1) {
      const mx = x + archHalfSpan / segs;
      const my = (archCurveY(x) + archCurveY(x + (archHalfSpan * 2) / segs)) * 0.5 - 0.10;
      if (my > copingTopY + 0.14) {
        batch.add('brass', new THREE.TorusGeometry(0.052, 0.010, 6, 12), {
          pos: [mx, my, cz],
          color: cfg.brassHex,
        });
      }
    }
  }
}

/**
 * Builds one open double-leaf wrought steel gate leaf hinged at (hingeX, hingeZ),
 * swinging inward toward -Z by `openAngleRad` so the central path stays wide open.
 */
function addOpenGateLeaf(
  batch: GeometryBatcher,
  hingeX: number,
  hingeZ: number,
  side: -1 | 1, // -1 = left leaf (extends toward +X when closed), +1 = right leaf (extends toward -X when closed)
  cfg: GateConfig,
): void {
  const leafW = cfg.leafW;
  const leafH = cfg.leafH;
  const baseY = 0.14;
  // When closed, leaf direction is -side along X. Rotate inward toward -Z.
  const rotY = side === -1 ? cfg.leafOpenAngleRad : -cfg.leafOpenAngleRad;
  const dirX = -side;

  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));
  const hingePos = new THREE.Vector3(hingeX, 0, hingeZ);

  const addLocalBox = (
    bucket: string,
    sx: number,
    sy: number,
    sz: number,
    lx: number,
    ly: number,
    lz: number,
    color: number,
  ): void => {
    const worldP = new THREE.Vector3(lx * dirX, ly, lz).applyQuaternion(quat).add(hingePos);
    mat.compose(worldP, quat, new THREE.Vector3(1, 1, 1));
    batch.add(bucket, new THREE.BoxGeometry(sx, sy, sz), { matrix: mat, color });
  };

  const addLocalCyl = (
    bucket: string,
    rt: number,
    rb: number,
    h: number,
    segs: number,
    lx: number,
    ly: number,
    lz: number,
    color: number,
  ): void => {
    const worldP = new THREE.Vector3(lx * dirX, ly, lz).applyQuaternion(quat).add(hingePos);
    mat.compose(worldP, quat, new THREE.Vector3(1, 1, 1));
    batch.add(bucket, new THREE.CylinderGeometry(rt, rb, h, segs), { matrix: mat, color });
  };

  const addLocalRing = (
    bucket: string,
    radius: number,
    tube: number,
    lx: number,
    ly: number,
    lz: number,
    color: number,
  ): void => {
    const worldP = new THREE.Vector3(lx * dirX, ly, lz).applyQuaternion(quat).add(hingePos);
    mat.compose(worldP, quat, new THREE.Vector3(1, 1, 1));
    batch.add(bucket, new THREE.TorusGeometry(radius, tube, 6, 12), { matrix: mat, color });
  };

  // Fixed masonry hinge plates anchored flat against the inner pier face (zero floating rotated strap)
  const pierInnerX = side * (cfg.clearOpening * 0.5);
  for (const hy of [baseY + 0.30, baseY + leafH - 0.34]) {
    batch.addBox('darkMetal', 0.04, 0.11, 0.09, pierInnerX - side * 0.01, hy, hingeZ, {
      color: cfg.steelHex,
    });
    batch.addBox('brass', 0.045, 0.032, 0.055, pierInnerX - side * 0.025, hy, hingeZ, {
      color: cfg.brassHex,
    });
    addLocalCyl('brass', 0.036, 0.036, 0.14, 8, 0.0, hy, 0, cfg.brassHex);
  }

  // Outer hinge stile and meeting stile
  addLocalBox('darkMetal', 0.068, leafH, 0.068, 0.034, baseY + leafH * 0.5, 0, cfg.steelHex);
  const meetH = cfg.leafStyle === 'girls-arched' ? leafH + 0.24 : leafH;
  addLocalBox('darkMetal', 0.068, meetH, 0.068, leafW - 0.034, baseY + meetH * 0.5, 0, cfg.steelHex);

  // Solid bottom kick plate + lower & mid horizontal rails (inset width prevents stile edge Z-fighting)
  const kickH = 0.42;
  const kickColor = cfg.leafStyle === 'girls-arched' ? 0x12161b : 0x1a2126;
  addLocalBox('darkMetal', leafW - 0.06, kickH, 0.028, leafW * 0.5, baseY + kickH * 0.5 + 0.04, 0, kickColor);
  addLocalBox('darkMetal', leafW - 0.02, 0.056, 0.062, leafW * 0.5, baseY + 0.04, 0, cfg.steelHex);
  addLocalBox('darkMetal', leafW - 0.02, 0.052, 0.062, leafW * 0.5, baseY + kickH + 0.05, 0, cfg.steelHex);
  addLocalBox('darkMetal', leafW - 0.02, 0.046, 0.056, leafW * 0.5, baseY + leafH * 0.62, 0, cfg.steelHex);
  addLocalBox('darkMetal', leafW - 0.02, 0.052, 0.062, leafW * 0.5, baseY + leafH - 0.08, 0, cfg.steelHex);

  // Brass horizontal accent stripe on modern faculty gate; kick-panel trim & rivets on girls arched gate
  if (cfg.leafStyle === 'faculty-modern') {
    addLocalBox('brass', leafW - 0.14, 0.032, 0.044, leafW * 0.5, baseY + kickH + 0.15, 0, cfg.brassHex);
  } else {
    addLocalBox('brass', leafW - 0.16, 0.024, 0.038, leafW * 0.5, baseY + kickH * 0.5 + 0.04, 0, cfg.brassHex);
    // Curved wrought-iron arch top rail tying the rising pickets together
    const archSegs = 8;
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let s = 0; s < archSegs; s++) {
      const t0 = s / archSegs;
      const t1 = (s + 1) / archSegs;
      const x0 = t0 * leafW;
      const x1 = t1 * leafW;
      const y0 = baseY + leafH + Math.pow(t0, 1.4) * 0.24 - 0.02;
      const y1 = baseY + leafH + Math.pow(t1, 1.4) * 0.24 - 0.02;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const ang = Math.atan2(y1 - y0, x1 - x0) * dirX;
      const localMid = new THREE.Vector3(((x0 + x1) * 0.5) * dirX, (y0 + y1) * 0.5, 0);
      const localQ = new THREE.Quaternion().setFromAxisAngle(zAxis, ang);
      const worldP = localMid.applyQuaternion(quat).add(hingePos);
      const worldQ = quat.clone().multiply(localQ);
      mat.compose(worldP, worldQ, new THREE.Vector3(1, 1, 1));
      batch.add('darkMetal', new THREE.BoxGeometry(len + 0.015, 0.046, 0.060), { matrix: mat, color: cfg.steelHex });
    }
  }

  // Vertical square pickets with distinctive cresting
  const picketCount = cfg.leafStyle === 'girls-arched' ? 11 : 9;
  for (let i = 1; i < picketCount; i++) {
    const t = i / picketCount;
    const lx = t * leafW;
    const archRise = cfg.leafStyle === 'girls-arched' ? Math.pow(t, 1.4) * 0.24 : 0;
    const picketTop = baseY + leafH + archRise;
    const picketH = picketTop - (baseY + kickH + 0.04);
    addLocalBox('darkMetal', 0.030, picketH, 0.030, lx, baseY + kickH + 0.04 + picketH * 0.5, 0, cfg.steelHex);
    // Brass finial embedded 15mm into picket top (no floating seam) with collar ring
    if (i % 2 === 0) {
      addLocalCyl('brass', 0.026, 0.026, 0.020, 8, lx, picketTop - 0.005, 0, cfg.brassHex);
      addLocalCyl('brass', 0.004, 0.024, 0.095, 4, lx, picketTop + 0.035, 0, cfg.brassHex);
    } else {
      addLocalCyl('darkMetal', 0.004, 0.020, 0.075, 4, lx, picketTop + 0.025, 0, cfg.steelHex);
    }

    // Mid-band motif rings for crisp wrought-iron silhouette
    if (cfg.leafStyle === 'girls-arched' && i % 2 === 1 && i + 1 < picketCount) {
      addLocalRing('brass', 0.068, 0.012, lx + leafW / (picketCount * 2), baseY + leafH - 0.20, 0, cfg.brassHex);
    }
    if (cfg.leafStyle === 'faculty-modern' && i % 2 === 1 && i + 1 < picketCount) {
      addLocalBox('darkMetal', leafW / picketCount - 0.03, 0.024, 0.024, lx + leafW / (picketCount * 2), baseY + leafH - 0.24, 0, cfg.steelHex);
    }
  }

  // Curved brass pull handles + vertical cane drop-bolt anchored with guide brackets
  for (const hz of [-0.055, 0.055]) {
    addLocalCyl('brass', 0.014, 0.014, 0.34, 8, leafW - 0.16, baseY + 1.02, hz, cfg.brassHex);
    addLocalBox('brass', 0.025, 0.025, 0.05, leafW - 0.16, baseY + 1.18, hz * 0.5, cfg.brassHex);
    addLocalBox('brass', 0.025, 0.025, 0.05, leafW - 0.16, baseY + 0.86, hz * 0.5, cfg.brassHex);
  }
  addLocalCyl('darkMetal', 0.012, 0.012, 0.44, 6, leafW - 0.09, baseY + 0.22, -0.04, 0x3b444c);
  for (const by of [baseY + 0.10, baseY + 0.38]) {
    addLocalBox('brass', 0.032, 0.022, 0.055, leafW - 0.09, by, -0.02, cfg.brassHex);
  }
}

function addShrubCluster(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  height: number,
  rng: () => number,
  withFlowers: boolean,
  flowerHex: number,
): void {
  const leafPalette = [0x3d6b38, 0x4b7c3e, 0x5d8d47, 0x365d31] as const;
  const blobs = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < blobs; i++) {
    const ang = (i / blobs) * Math.PI * 2 + rng() * 0.5;
    const dist = radius * (0.2 + rng() * 0.45);
    const r = radius * (0.45 + rng() * 0.28);
    const col = leafPalette[Math.floor(rng() * leafPalette.length) % leafPalette.length] ?? 0x4b7c3e;
    batch.addSphere('foliage', r, 7, 5, cx + Math.cos(ang) * dist, baseY + height * (0.42 + rng() * 0.3), cz + Math.sin(ang) * dist, {
      scale: [1.1, (height / radius) * 0.65, 0.95],
      color: col,
    });
  }
  if (withFlowers) {
    const blooms = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < blooms; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = radius * (0.25 + rng() * 0.55);
      batch.addSphere('foliage', 0.055 + rng() * 0.025, 5, 4, cx + Math.cos(ang) * dist, baseY + height * (0.68 + rng() * 0.24), cz + Math.sin(ang) * dist, {
        color: flowerHex,
      });
    }
  }
}

function addPlanterBed(
  batch: GeometryBatcher,
  root: THREE.Group,
  x0: number,
  x1: number,
  cz: number,
  depth: number,
  height: number,
  shrubHeight: number,
  cfg: GateConfig,
  rng: () => number,
  shadowMat: THREE.Material,
  flowerHex: number,
): void {
  const span = x1 - x0;
  const cx = (x0 + x1) * 0.5;
  const shadowY = cfg.enclosure ? 0.027 : 0.019;
  addShadowQuad(root, span + 0.35, depth + 0.35, cx, shadowY, cz, shadowMat);

  // Neat dressed brick/stone planter kerb sunk below y=0 + framed terracotta rim enclosing visible dark soil
  batch.addBox('concreteGrey', span, height + 0.02, depth, cx, height * 0.5 - 0.01, cz, {
    color: 0xb9afa0,
    worldUvScale: 0.45,
  });
  const rimH = 0.05;
  const rimT = 0.095;
  const outerW = span + 0.05;
  const outerD = depth + 0.05;
  const rimCy = height + rimH * 0.5;
  for (const sz of [-1, 1]) {
    batch.addBox('terracotta', outerW, rimH, rimT, cx, rimCy, cz + sz * (outerD * 0.5 - rimT * 0.5), {
      color: cfg.accentHex,
      worldUvScale: 0.5,
    });
  }
  const innerD = outerD - rimT * 2;
  for (const sx of [-1, 1]) {
    batch.addBox('terracotta', rimT, rimH, innerD, cx + sx * (outerW * 0.5 - rimT * 0.5), rimCy, cz, {
      color: cfg.accentHex,
      worldUvScale: 0.5,
    });
  }
  batch.addBox('soil', outerW - rimT * 2, 0.025, innerD, cx, height + 0.0125, cz, {
    color: 0x4b3b2c,
  });

  // Low neatly clipped hedge & flowering accents (capped below sign bottom y so text stays 100% legible)
  const step = 0.72;
  const count = Math.max(2, Math.floor((span - 0.24) / step));
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const px = x0 + 0.34 + t * (span - 0.68);
    addShrubCluster(batch, px, height + 0.02, cz, 0.28 + rng() * 0.06, shrubHeight, rng, i % 2 === 0, flowerHex);
  }
}

function addOrnamentalColumnarTree(
  batch: GeometryBatcher,
  cx: number,
  cz: number,
  height: number,
  rng: () => number,
): void {
  batch.addCylinder('terracotta', 0.36, 0.30, 0.34, 10, cx, 0.17, cz, { color: 0x9c5545 });
  batch.addCylinder('soil', 0.32, 0.32, 0.024, 10, cx, 0.34, cz, { color: 0x4a3a2b });
  batch.addCylinder('soil', 0.055, 0.075, height * 0.32, 7, cx, 0.34 + height * 0.16, cz, { color: 0x5c4634 });

  // Layered conical Ashoka/cypress silhouette flanking the entrance piers
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const r = (0.38 - t * 0.18) * (0.94 + rng() * 0.12);
    const y = 0.34 + height * (0.34 + t * 0.52);
    batch.addCylinder('foliage', r * 0.35, r, height * 0.32, 8, cx, y, cz, {
      color: i % 2 === 0 ? 0x355f31 : 0x42703a,
    });
  }
}

function buildResidentialGate(parent: THREE.Group, cfg: GateConfig): void {
  const tex = getHostelTextures();
  const rng = mulberry32(cfg.seed);
  const batch = new GeometryBatcher();

  const root = new THREE.Group();
  root.name = cfg.rootName;
  parent.add(root);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const halfW = cfg.totalWidth * 0.5;
  const z = cfg.z;
  const mainPierX = cfg.clearOpening * 0.5 + cfg.mainPierW * 0.5;
  const endPierX = halfW - cfg.endPierW * 0.5;
  const shadowY = cfg.enclosure ? 0.027 : 0.019; // clears enclosure lawn top (y=0.022) cleanly

  // ---- 1. Coursed Stone Paving Path to Building Entrance Steps + Side Kerbs ----
  // Sits at y = 0.048 (above collegeGround.ts ribbon ~0.0085, tucking neatly under building pad y = 0.06)
  const pathLen = cfg.pathFrontZ - cfg.pathBackZ;
  const pathCz = (cfg.pathBackZ + cfg.pathFrontZ) * 0.5;
  const paverTex = createPaverTexture(cfg.seed + 37);
  paverTex.repeat.set(Math.max(1, Math.round(cfg.pathW * 0.8)), Math.max(1, Math.round(pathLen * 0.65)));

  const pathMat = new THREE.MeshStandardMaterial({
    map: paverTex,
    roughness: 0.92,
    metalness: 0.0,
  });
  const pathMesh = new THREE.Mesh(new THREE.BoxGeometry(cfg.pathW, 0.036, pathLen), pathMat);
  pathMesh.name = `${cfg.rootName}-paving`;
  pathMesh.position.set(0, 0.030, pathCz); // top y = 0.048
  pathMesh.receiveShadow = true;
  pathMesh.castShadow = false;
  root.add(pathMesh);

  // Raised limestone edging kerbs (sunk to y=-0.02) + recessed stone threshold bar under the gate opening
  for (const sx of [-1, 1]) {
    batch.addBox('concreteGrey', 0.14, 0.105, pathLen - 0.12, sx * (cfg.pathW * 0.5 + 0.07), 0.0325, pathCz, {
      color: 0xd1c7b6,
      worldUvScale: 0.45,
    });
  }
  batch.addBox('graniteCap', cfg.clearOpening + 0.24, 0.084, 0.46, 0, 0.022, z, {
    color: 0xb7ad9d,
    worldUvScale: 0.4,
  });
  batch.addBox('darkMetal', cfg.clearOpening - 0.04, 0.016, 0.055, 0, 0.066, z - 0.06, {
    color: 0x3b4248,
  });

  // ---- 2. Main Gate Piers (symmetrical flanking the open portal) + Optional Overhead Header ----
  for (const sx of [-1, 1]) {
    addShadowQuad(root, cfg.mainPierW + 0.9, cfg.mainPierD + 0.9, sx * mainPierX, shadowY, z, shadowMat);
    addMasonryPier(batch, sx * mainPierX, z, cfg.mainPierW, cfg.mainPierH, cfg.mainPierD, cfg, true);
  }
  if (cfg.hasOverheadHeader) {
    addOverheadHeader(batch, root, z, cfg);
  }

  // ---- 3. Outer End Piers ----
  for (const sx of [-1, 1]) {
    addShadowQuad(root, cfg.endPierW + 0.7, cfg.endPierD + 0.7, sx * endPierX, shadowY, z, shadowMat);
    addMasonryPier(batch, sx * endPierX, z, cfg.endPierW, cfg.endPierH, cfg.endPierD, cfg, false);
  }

  // ---- 4. Left Wing (-X): Open Cream Masonry Dwarf Wall + Dark Steel Railings ----
  const leftInnerX = -mainPierX - cfg.mainPierW * 0.5;
  const leftOuterX = -endPierX + cfg.endPierW * 0.5;
  if (cfg.midPierX !== null) {
    addShadowQuad(root, 0.48 + 0.65, 0.48 + 0.65, cfg.midPierX, shadowY, z, shadowMat);
    addMasonryPier(batch, cfg.midPierX, z, 0.48, cfg.endPierH - 0.08, 0.48, cfg, false);
    addShadowQuad(root, leftInnerX - (cfg.midPierX + 0.24) + 0.2, 0.9, (leftInnerX + cfg.midPierX + 0.24) * 0.5, shadowY, z, shadowMat);
    addRailingBay(batch, cfg.midPierX + 0.24, leftInnerX, z, cfg);
    addShadowQuad(root, cfg.midPierX - 0.24 - leftOuterX + 0.2, 0.9, (leftOuterX + cfg.midPierX - 0.24) * 0.5, shadowY, z, shadowMat);
    addRailingBay(batch, leftOuterX, cfg.midPierX - 0.24, z, cfg);
  } else {
    addShadowQuad(root, leftInnerX - leftOuterX + 0.2, 0.9, (leftOuterX + leftInnerX) * 0.5, shadowY, z, shadowMat);
    addRailingBay(batch, leftOuterX, leftInnerX, z, cfg);
  }

  // ---- 5. Right Wing (+X): Solid Masonry Sign Wall + High-Contrast Plaque (+ optional rail bay) ----
  const rightInnerX = mainPierX + cfg.mainPierW * 0.5;
  const rightOuterX = endPierX - cfg.endPierW * 0.5;
  const hasTrailingRail = cfg.signWallEndX < rightOuterX - 0.65;

  if (hasTrailingRail) {
    const signMidPierX = cfg.signWallEndX + 0.24;
    addShadowQuad(root, cfg.signWallEndX - rightInnerX + 0.2, 0.95, (rightInnerX + cfg.signWallEndX) * 0.5, shadowY, z, shadowMat);
    addSignWallBay(batch, root, rightInnerX, cfg.signWallEndX, z, cfg);

    addShadowQuad(root, 0.48 + 0.65, 0.48 + 0.65, signMidPierX, shadowY, z, shadowMat);
    addMasonryPier(batch, signMidPierX, z, 0.48, cfg.endPierH - 0.08, 0.48, cfg, false);

    addShadowQuad(root, rightOuterX - (signMidPierX + 0.24) + 0.2, 0.9, (signMidPierX + 0.24 + rightOuterX) * 0.5, shadowY, z, shadowMat);
    addRailingBay(batch, signMidPierX + 0.24, rightOuterX, z, cfg);
  } else {
    addShadowQuad(root, rightOuterX - rightInnerX + 0.2, 0.95, (rightInnerX + rightOuterX) * 0.5, shadowY, z, shadowMat);
    addSignWallBay(batch, root, rightInnerX, rightOuterX, z, cfg);
  }

  // ---- 6. Full Compound Enclosure (sides & rear) or short return wings ----
  if (cfg.enclosure) {
    const { rearZ, sideBays, rearBays, leftLawnBackZ, rightLawnBackZ } = cfg.enclosure;
    const midPierSize = 0.48;
    const midPierH = cfg.endPierH - 0.08;
    const innerEdge = cfg.wallT * 0.5;
    const frontInnerFaceZ = z - innerEdge;
    const kerbOuterX = cfg.pathW * 0.5 + 0.14;

    // Grassy forecourt flanking the paved entry path inside the compound front
    const grassTex = createForecourtGrassTexture(cfg.seed + 91);
    grassTex.repeat.set(3, 1.5);
    const grassMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.94,
      metalness: 0.0,
    });
    const lawnW = endPierX - innerEdge - kerbOuterX;
    for (const [sx, backZ] of [
      [-1, leftLawnBackZ],
      [1, rightLawnBackZ],
    ] as const) {
      const lawnD = frontInnerFaceZ - backZ;
      const lawnCx = sx * (kerbOuterX + lawnW * 0.5);
      const lawnCz = (backZ + frontInnerFaceZ) * 0.5;
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(lawnW, 0.016, lawnD), grassMat);
      lawn.name = `${cfg.rootName}-lawn-${sx < 0 ? 'left' : 'right'}`;
      lawn.position.set(lawnCx, 0.014, lawnCz); // top y = 0.022 (below path 0.048 & apron 0.055)
      lawn.receiveShadow = true;
      lawn.castShadow = false;
      root.add(lawn);
    }

    // Rear corner piers
    for (const sx of [-1, 1]) {
      addShadowQuad(root, cfg.endPierW + 0.7, cfg.endPierD + 0.7, sx * endPierX, shadowY, rearZ, shadowMat);
      addMasonryPier(batch, sx * endPierX, rearZ, cfg.endPierW, cfg.endPierH, cfg.endPierD, cfg, false);
    }

    // Side cement-and-metal walls with evenly spaced intermediate concrete piers
    const sideSpan = z - rearZ;
    for (const sx of [-1, 1]) {
      const wallX = sx * endPierX;
      for (let i = 1; i < sideBays; i++) {
        const pz = rearZ + (i / sideBays) * sideSpan;
        addShadowQuad(root, midPierSize + 0.6, midPierSize + 0.6, wallX, shadowY, pz, shadowMat);
        addMasonryPier(batch, wallX, pz, midPierSize, midPierH, midPierSize, cfg, false);
      }
      for (let i = 0; i < sideBays; i++) {
        const zStart = rearZ + (i / sideBays) * sideSpan + (i === 0 ? cfg.endPierD * 0.5 : midPierSize * 0.5);
        const zEnd = rearZ + ((i + 1) / sideBays) * sideSpan - (i === sideBays - 1 ? cfg.endPierD * 0.5 : midPierSize * 0.5);
        addShadowQuad(root, 0.9, zEnd - zStart + 0.2, wallX, shadowY, (zStart + zEnd) * 0.5, shadowMat);
        addRailingBayZ(batch, wallX, zStart, zEnd, cfg);
      }
    }

    // Rear cement-and-metal wall with evenly spaced intermediate concrete piers
    const rearSpan = endPierX * 2;
    for (let i = 1; i < rearBays; i++) {
      const px = -endPierX + (i / rearBays) * rearSpan;
      addShadowQuad(root, midPierSize + 0.6, midPierSize + 0.6, px, shadowY, rearZ, shadowMat);
      addMasonryPier(batch, px, rearZ, midPierSize, midPierH, midPierSize, cfg, false);
    }
    for (let i = 0; i < rearBays; i++) {
      const xStart = -endPierX + (i / rearBays) * rearSpan + (i === 0 ? cfg.endPierW * 0.5 : midPierSize * 0.5);
      const xEnd = -endPierX + ((i + 1) / rearBays) * rearSpan - (i === rearBays - 1 ? cfg.endPierW * 0.5 : midPierSize * 0.5);
      addShadowQuad(root, xEnd - xStart + 0.2, 0.9, (xStart + xEnd) * 0.5, shadowY, rearZ, shadowMat);
      addRailingBay(batch, xStart, xEnd, rearZ, cfg);
    }
  } else if (cfg.hasInnerWingReturn) {
    const retD = cfg.innerReturnDepth;
    const retCz = z - cfg.endPierD * 0.5 - retD * 0.5;
    for (const sx of [-1, 1]) {
      const rx = sx * endPierX;
      batch.addBox('concreteGrey', cfg.wallT + 0.06, 0.08, retD, rx, 0.04, retCz, { color: 0x90887b, worldUvScale: 0.4 });
      batch.addBox('terracotta', cfg.wallT + 0.03, 0.24, retD, rx, 0.20, retCz, { color: cfg.accentHex, worldUvScale: 0.45 });
      batch.addBox('ivoryConcrete', cfg.wallT, cfg.dwarfWallH - 0.32, retD, rx, 0.32 + (cfg.dwarfWallH - 0.32) * 0.5, retCz, {
        color: cfg.wallCreamHex,
        worldUvScale: 0.38,
      });
      batch.addBox('graniteCap', cfg.wallT + 0.08, 0.075, retD + 0.04, rx, cfg.dwarfWallH + 0.0375, retCz, {
        color: cfg.copingHex,
        worldUvScale: 0.45,
      });
      // Top steel return bar
      batch.addBox('darkMetal', 0.05, 0.042, retD, rx, cfg.dwarfWallH + 0.075 + cfg.railH, retCz, { color: cfg.steelHex });
      for (let i = 1; i <= 3; i++) {
        const bz = z - cfg.endPierD * 0.5 - (i / 4) * retD;
        batch.addBox('darkMetal', 0.03, cfg.railH, 0.03, rx, cfg.dwarfWallH + 0.075 + cfg.railH * 0.5, bz, {
          color: cfg.steelHex,
        });
      }
    }
  }

  // ---- 7. Open Double Steel Gate Leaves ----
  const hingeOffset = cfg.clearOpening * 0.5 - 0.03;
  const hingeZ = z - 0.06;
  addOpenGateLeaf(batch, -hingeOffset, hingeZ, -1, cfg);
  addOpenGateLeaf(batch, hingeOffset, hingeZ, 1, cfg);

  // ---- 8. Landscaping: Planter Beds, Low Flowering Hedges & Potted Ashoka Columns ----
  const flowerHex = cfg.leafStyle === 'girls-arched' ? 0xc94a63 : 0xd8a84e;
  if (cfg.enclosure) {
    // Keep roadside face strictly clear of the east service lane (x=32.85 / local z=11.15)
    // and place low border shrubs & Ashoka columns inside the grassy forecourt.
    for (const sx of [-1, 1]) {
      const tx = sx * (mainPierX + 0.85);
      const tz = z - 0.78;
      addShadowQuad(root, 0.95, 0.95, tx, shadowY, tz, shadowMat);
      addOrnamentalColumnarTree(batch, tx, tz, 1.85, rng);
      // Low flowering border shrubs flanking the approach outside open gate leaf swing arc
      addShrubCluster(batch, sx * (cfg.pathW * 0.5 + 1.18), 0.022, 8.72, 0.34, 0.48, rng, true, flowerHex);
      addShrubCluster(batch, sx * (cfg.pathW * 0.5 + 1.24), 0.022, 9.68, 0.30, 0.42, rng, false, 0xd9a7b2);
    }
    // Neat inside-wall low shrub beds tucked along front wing walls so forecourt grass stays open
    addPlanterBed(
      batch,
      root,
      leftOuterX + 0.35,
      leftInnerX - 1.35,
      z - cfg.wallT * 0.5 - 0.34,
      0.52,
      0.18,
      0.34,
      cfg,
      rng,
      shadowMat,
      flowerHex,
    );
    addPlanterBed(
      batch,
      root,
      rightInnerX + 1.35,
      rightOuterX - 0.35,
      z - cfg.wallT * 0.5 - 0.34,
      0.52,
      0.18,
      0.34,
      cfg,
      rng,
      shadowMat,
      flowerHex,
    );
  } else {
    // Front-left planter bed under railings
    addPlanterBed(
      batch,
      root,
      leftOuterX + 0.14,
      leftInnerX - 0.14,
      z + cfg.wallT * 0.5 + 0.40,
      0.66,
      0.22,
      0.44,
      cfg,
      rng,
      shadowMat,
      flowerHex,
    );
    // Front-right LOW planter bed below sign wall (keeps plaque text 100% unobstructed!)
    const signBedEndX = hasTrailingRail ? cfg.signWallEndX - 0.10 : rightOuterX - 0.14;
    addPlanterBed(
      batch,
      root,
      rightInnerX + 0.14,
      signBedEndX,
      z + cfg.wallT * 0.5 + 0.36,
      0.58,
      0.18,
      0.28, // top around y=0.48, way below sign bottom (~y=0.90)
      cfg,
      rng,
      shadowMat,
      flowerHex,
    );

    // Pair of sculpted potted columnar Ashoka trees flanking the courtyard threshold inside
    if (cfg.leafStyle === 'girls-arched') {
      for (const sx of [-1, 1]) {
        const tx = sx * (mainPierX + 0.72);
        const tz = z - 0.96;
        addShadowQuad(root, 1.0, 1.0, tx, 0.019, tz, shadowMat);
        addOrnamentalColumnarTree(batch, tx, tz, 1.85, rng);
      }
      // Subtle courtyard ground-side border shrubs flanking the paved approach
      for (const sx of [-1, 1]) {
        addShrubCluster(batch, sx * (cfg.pathW * 0.5 + 0.62), 0.0, 8.65, 0.38, 0.52, rng, true, 0xc94a63);
        addShrubCluster(batch, sx * (cfg.pathW * 0.5 + 0.62), 0.0, 9.75, 0.34, 0.44, rng, false, 0xd9a7b2);
      }
    } else {
      // Neat flanking low potted shrubs beside faculty gate (keeps porch clear)
      for (const sx of [-1, 1]) {
        const tx = sx * (endPierX - 0.12);
        const tz = z - 0.78;
        addShadowQuad(root, 0.85, 0.85, tx, 0.019, tz, shadowMat);
        addOrnamentalColumnarTree(batch, tx, tz, 1.55, rng);
      }
    }
  }

  // ---- 9. Merge Static Batches (shared hostel PBR textures -> low draw calls) ----
  const addMerged = (
    bucket: string,
    material: THREE.Material,
    opts: { castShadow?: boolean; receiveShadow?: boolean; name: string },
  ): void => {
    const m = batch.buildMesh(bucket, material, opts);
    if (m) root.add(m);
  };

  addMerged(
    'concreteGrey',
    new THREE.MeshStandardMaterial({
      map: tex.concreteGrey,
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-concrete` },
  );
  addMerged(
    'graniteCap',
    new THREE.MeshStandardMaterial({
      map: tex.concreteGrey,
      roughness: 0.62,
      metalness: 0.04,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-granite` },
  );
  addMerged(
    'ivoryConcrete',
    new THREE.MeshStandardMaterial({
      map: tex.ivoryConcrete,
      roughnessMap: tex.ivoryRoughness,
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-ivory` },
  );
  addMerged(
    'terracotta',
    new THREE.MeshStandardMaterial({
      map: tex.terracotta,
      roughnessMap: tex.terracottaRoughness,
      roughness: 0.94,
      metalness: 0.0,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-terracotta` },
  );
  addMerged(
    'darkMetal',
    new THREE.MeshStandardMaterial({
      roughness: 0.24,
      metalness: 0.86,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-steel` },
  );
  addMerged(
    'brass',
    new THREE.MeshStandardMaterial({
      roughness: 0.18,
      metalness: 0.94,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-brass` },
  );
  addMerged(
    'globe',
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.04,
      vertexColors: true,
    }),
    { castShadow: false, receiveShadow: false, name: `${cfg.rootName}-globes` },
  );
  addMerged(
    'foliage',
    new THREE.MeshStandardMaterial({
      roughness: 0.84,
      metalness: 0.0,
      vertexColors: true,
    }),
    { castShadow: true, receiveShadow: true, name: `${cfg.rootName}-foliage` },
  );
  addMerged(
    'soil',
    new THREE.MeshStandardMaterial({
      roughness: 0.96,
      metalness: 0.0,
      vertexColors: true,
    }),
    { castShadow: false, receiveShadow: true, name: `${cfg.rootName}-soil` },
  );
}

/**
 * Builds the gated compound enclosure attached to `girlsGroup`
 * (gate local z=10.7, side/rear concrete-and-metal walls around 19×16 hostel).
 */
export function buildGirlsGate(parent: THREE.Group): void {
  buildResidentialGate(parent, GIRLS_CONFIG);
}

/**
 * Builds the gated entrance attached to `facultyGroup` (local +Z, centered x=0, z=7.85, width=12).
 */
export function buildFacultyGate(parent: THREE.Group): void {
  buildResidentialGate(parent, FACULTY_CONFIG);
}
