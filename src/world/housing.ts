import * as THREE from 'three';
import { GeometryBatcher, mulberry32 } from './campusGeometry';
import { getHostelTextures } from './hostelTextures';

const GROUND_Y = 0.06;
const PLINTH_Y = 0.38;

/**
 * Adds a box rotated around its local Y first and then tilted around its local X
 * (Euler order 'YXZ') so sloped RCC chhajjas always pitch outward downward on every facade.
 */
function addTiltedBox(
  batch: GeometryBatcher,
  bucket: string,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  tiltX: number,
  color?: number,
  worldUvScale?: number,
): void {
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, rotY, 0, 'YXZ'));
  mat.compose(new THREE.Vector3(x, y, z), quat, new THREE.Vector3(1, 1, 1));
  const opts: Parameters<GeometryBatcher['add']>[2] = { matrix: mat };
  if (color !== undefined) opts.color = color;
  if (worldUvScale !== undefined) opts.worldUvScale = worldUvScale;
  batch.add(bucket, new THREE.BoxGeometry(sx, sy, sz), opts);
}

/**
 * Adds a plinth box whose vertical UV spans strictly [0, 1] from bottom to top while
 * horizontal UV scales proportionally to wall length so rising-damp peaks never stretch.
 */
function addPlinthBox(
  batch: GeometryBatcher,
  bucket: string,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
  uScale = 0.52,
  color?: number,
): void {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const pos = g.getAttribute('position');
  const norm = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  const halfY = sy * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      // Top/bottom caps sample the dry upper margin of the damp texture
      uv.setXY(i, px * uScale, 0.94);
    } else {
      const v = Math.max(0.01, Math.min(0.99, (py + halfY) / sy));
      const u = nx >= nz ? pz * uScale : px * uScale;
      uv.setXY(i, u, v);
    }
  }
  uv.needsUpdate = true;
  const opts: Parameters<GeometryBatcher['add']>[2] = { pos: [x, y, z] };
  if (color !== undefined) opts.color = color;
  batch.add(bucket, g, opts);
}

/**
 * Seamless 256×256 stucco/concrete micro-bump map for crisp golden-hour grazing relief
 * on dead-matte lime plaster, RCC chhajjas, and exposed concrete plinths.
 */
function createPlasterBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    const rng = mulberry32(5209);
    for (let i = 0; i < 120; i++) {
      const v = rng() > 0.5 ? 148 : 108;
      ctx.fillStyle = `rgba(${v},${v},${v},0.17)`;
      ctx.beginPath();
      ctx.ellipse(
        rng() * size,
        rng() * size,
        12 + rng() * 28,
        6 + rng() * 14,
        (rng() - 0.5) * 0.45,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(102 + rng() * 52);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rng() * size), Math.floor(rng() * size), rng() > 0.7 ? 2 : 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Seamless linear roughness map strictly clamped inside [0.88, 0.96] (bytes 224–245)
 * guaranteeing dead-matte warm-cream and pastel terracotta plaster under grazing sun.
 */
function createMattePlasterRoughnessMap(seed: number, base = 0.92): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rng = mulberry32(seed);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const wave =
          Math.sin((x / size) * Math.PI * 4) * Math.cos((y / size) * Math.PI * 4) * 0.012 +
          Math.sin(((x + y) / size) * Math.PI * 6) * 0.008;
        const grain = (rng() - 0.5) * 0.036;
        const r = Math.max(0.88, Math.min(0.96, base + wave + grain));
        const b = Math.round(r * 255);
        const idx = (y * size + x) * 4;
        data[idx] = b;
        data[idx + 1] = b;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Procedural capillary rising-damp plinth texture pair (sRGB albedo + linear roughness + bump).
 * Horizontal axis repeats seamlessly; vertical axis clamps so v = 0 sits flush at ground splash
 * zone (dark damp concrete + olive moss specks) rising irregularly to dry concrete + efflorescence.
 */
function createDampPlinthTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const actx = albedoCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');

  if (actx && rctx && bctx) {
    const aImg = actx.createImageData(size, size);
    const rImg = rctx.createImageData(size, size);
    const bImg = bctx.createImageData(size, size);
    const rng = mulberry32(5347);

    // Precompute smooth periodic horizontal capillary tide-line profile
    const tide = new Float32Array(size);
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;
    const p3 = rng() * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const theta = (x / size) * Math.PI * 2;
      const h =
        0.44 +
        0.13 * Math.sin(theta * 2 + p1) +
        0.09 * Math.sin(theta * 5 + p2) +
        0.05 * Math.cos(theta * 11 + p3) +
        0.03 * Math.sin(theta * 19 + p1 * 0.5);
      tide[x] = Math.max(0.22, Math.min(0.76, h));
    }

    for (let y = 0; y < size; y++) {
      // Flip canvas row so v = 0 (bottom of plinth) corresponds to y = size - 1
      const v = 1 - y / (size - 1);
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const tLine = tide[x] ?? 0.44;
        const noise = (rng() - 0.5) * 2;

        // Smooth capillary damp factor (1 at bottom splash zone, 0 above tide mark)
        const distFromTide = v - tLine;
        const damp = Math.max(0, Math.min(1, 1 - (distFromTide + 0.08) / 0.24));
        const splash = Math.max(0, Math.min(1, 1 - v / 0.22));
        // Subtle pale salt efflorescence halo hovering right along the drying boundary
        const efflo = Math.exp(-Math.pow((distFromTide - 0.045) / 0.055, 2));

        // Base dry grey-taupe masonry concrete (high-value carrier modulated by vertex color)
        let cr = 204 + noise * 11;
        let cg = 201 + noise * 11;
        let cb = 192 + noise * 10;

        // Capillary darkening & slight cool mineral shift
        const darkMul = 1 - damp * 0.34 - splash * 0.16;
        cr *= darkMul;
        cg *= darkMul * (1 + splash * 0.03);
        cb *= darkMul * (1 - splash * 0.04);

        // Pale mineral efflorescence salt crust
        if (efflo > 0.08) {
          const eAmt = efflo * (0.14 + Math.max(0, noise) * 0.08);
          cr += (242 - cr) * eAmt;
          cg += (238 - cg) * eAmt;
          cb += (226 - cb) * eAmt;
        }

        // Ground-edge olive moss/algae flecks
        if (v < 0.26 && rng() > 0.80 + v * 0.55) {
          const mAmt = 0.28 * (1 - v / 0.28);
          cr = cr * (1 - mAmt) + 84 * mAmt;
          cg = cg * (1 - mAmt) + 98 * mAmt;
          cb = cb * (1 - mAmt) + 66 * mAmt;
        }

        // Horizontal formwork seam line near upper lip
        if (y === 18 || y === 19) {
          cr *= 0.84;
          cg *= 0.84;
          cb *= 0.84;
        }

        aImg.data[idx] = Math.max(0, Math.min(255, Math.round(cr)));
        aImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(cg)));
        aImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(cb)));
        aImg.data[idx + 3] = 255;

        // Roughness: wet lower band drops slightly (~0.62–0.74), dry upper plinth matte (0.90–0.96)
        const rough = Math.max(
          0.56,
          Math.min(0.96, 0.93 - damp * 0.19 - splash * 0.09 + efflo * 0.04 + noise * 0.025),
        );
        const rb = Math.round(rough * 255);
        rImg.data[idx] = rb;
        rImg.data[idx + 1] = rb;
        rImg.data[idx + 2] = rb;
        rImg.data[idx + 3] = 255;

        // Pitted masonry bump
        const bump = Math.max(
          0,
          Math.min(255, Math.round(128 + noise * 28 - splash * 14 + efflo * 18)),
        );
        bImg.data[idx] = bump;
        bImg.data[idx + 1] = bump;
        bImg.data[idx + 2] = bump;
        bImg.data[idx + 3] = 255;
      }
    }

    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    bctx.putImageData(bImg, 0, 0);

    // Subtle vertical rainwater streak marks
    for (let i = 0; i < 24; i++) {
      const sx = rng() * size;
      const sw = 1.5 + rng() * 3.5;
      const sh = size * (0.28 + rng() * 0.56);
      actx.fillStyle = `rgba(48, 46, 40, ${(0.04 + rng() * 0.06).toFixed(3)})`;
      actx.fillRect(sx, 0, sw, sh);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
}

/**
 * Soft rounded-rectangle contact shadow texture grounding plinth edges, threshold steps,
 * scooter tyres, and rooftop water-tank sleepers onto their supporting planes.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const pad = t * 24;
      const r = 10 + (1 - t) * 18;
      const alpha = (1 - t) * (1 - t) * 0.14;
      ctx.fillStyle = `rgba(22, 18, 13, ${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, r);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function addContactShadow(
  parent: THREE.Object3D,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
): void {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  parent.add(mesh);
}

/**
 * Deep recessed residential window with reveal liners, outer cream casing, projecting stone sill,
 * metallic mullion + MS security grille bars, and sloped RCC chhajja sunshade with drip shadow.
 * (x, y, z) lies on the outer host surface; normal faces rotY (0 = +Z).
 */
function addWindow(
  batch: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY: number,
  opts: {
    hasChhajja?: boolean;
    chhajjaDepth?: number;
    chhajjaColor?: number;
    surroundColor?: number;
  } = {},
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  const surroundCol = opts.surroundColor ?? 0xf0e9da;
  const sillCol = 0xd7d0c0;
  const revealDepth = 0.085;
  const jambT = 0.055;
  const headT = 0.055;
  const frameInset = 0.020;
  const glassZ = 0.018;

  // Inner dark shadow reveal liner giving deep oblique recess feel
  batch.addBox('darkMetal', w, 0.022, revealDepth, ...p(0, h * 0.5 - 0.011, revealDepth * 0.5 + 0.004), {
    rot,
    color: 0x1c2024,
  });
  batch.addBox('darkMetal', w, 0.018, revealDepth, ...p(0, -h * 0.5 + 0.009, revealDepth * 0.5 + 0.004), {
    rot,
    color: 0x15181c,
  });
  batch.addBox('darkMetal', 0.022, h - 0.04, revealDepth, ...p(-w * 0.5 + 0.011, 0, revealDepth * 0.5 + 0.004), {
    rot,
    color: 0x22262b,
  });
  batch.addBox('darkMetal', 0.022, h - 0.04, revealDepth, ...p(w * 0.5 - 0.011, 0, revealDepth * 0.5 + 0.004), {
    rot,
    color: 0x22262b,
  });

  // Recessed clearcoated tinted glazing seated cleanly inside reveal (zero Z-fighting)
  const paneW = Math.max(0.12, w - 0.048);
  const paneH = Math.max(0.12, h - 0.048);
  batch.add('windowGrille', new THREE.PlaneGeometry(paneW, paneH), {
    pos: p(0, 0, glassZ),
    rot,
  });

  // Crisp metallic inner sash frame + center vertical mullion + horizontal transom bar
  const mullionZ = glassZ + 0.018;
  batch.addBox('darkMetal', 0.026, paneH, 0.026, ...p(0, 0, mullionZ), {
    rot,
    color: 0x2c343c,
  });
  batch.addBox('darkMetal', paneW, 0.022, 0.022, ...p(0, paneH * 0.18, mullionZ - 0.002), {
    rot,
    color: 0x333c44,
  });
  // Fine horizontal MS security grille bars catching golden-hour edge glints
  for (const gy of [-paneH * 0.30, -paneH * 0.06, paneH * 0.34]) {
    batch.addBox('darkMetal', paneW - 0.02, 0.011, 0.011, ...p(0, gy, glassZ + 0.036), {
      rot,
      color: 0x454f58,
    });
  }
  // Vertical grille tie rods
  for (const gx of [-paneW * 0.26, paneW * 0.26]) {
    batch.addBox('darkMetal', 0.010, paneH - 0.02, 0.010, ...p(gx, 0, glassZ + 0.039), {
      rot,
      color: 0x3f4851,
    });
  }

  // Outer matte cream plaster surround jambs & head lintel (proud of host surface)
  const casingZ = revealDepth * 0.5 + 0.018;
  batch.addBox('trimPlaster', jambT, h, revealDepth * 0.85, ...p(-w * 0.5 - jambT * 0.5 + frameInset * 0.2, 0, casingZ), {
    rot,
    color: surroundCol,
    worldUvScale: 0.45,
  });
  batch.addBox('trimPlaster', jambT, h, revealDepth * 0.85, ...p(w * 0.5 + jambT * 0.5 - frameInset * 0.2, 0, casingZ), {
    rot,
    color: surroundCol,
    worldUvScale: 0.45,
  });
  // Lintel slightly wider & prouder so corners never Z-fight with jambs
  batch.addBox('trimPlaster', w + jambT * 2 + 0.04, headT, revealDepth * 0.96, ...p(0, h * 0.5 + headT * 0.5, casingZ + 0.008), {
    rot,
    color: surroundCol,
    worldUvScale: 0.45,
  });

  // Projecting weathered stone sill with outer nosing lip & recessed drip shadow throat beneath
  const sillW = w + jambT * 2 + 0.09;
  const sillH = 0.048;
  const sillD = 0.14;
  batch.addBox('concreteGrey', sillW, sillH, sillD, ...p(0, -h * 0.5 - sillH * 0.5, sillD * 0.5 + 0.006), {
    rot,
    color: sillCol,
    worldUvScale: 0.5,
  });
  // Crisp outer sill nose projection catching grazing sunlight
  batch.addBox('concreteGrey', sillW + 0.036, 0.024, 0.032, ...p(0, -h * 0.5 - sillH * 0.5 - 0.012, sillD + 0.014), {
    rot,
    color: 0xe3dccb,
    worldUvScale: 0.5,
  });
  // Recessed dark undercut drip-shadow groove directly beneath outer sill nose
  batch.addBox('darkMetal', sillW - 0.01, 0.015, 0.024, ...p(0, -h * 0.5 - sillH - 0.008, sillD - 0.028), {
    rot,
    color: 0x2f2c27,
  });
  batch.addBox('darkMetal', sillW - 0.04, 0.016, 0.018, ...p(0, -h * 0.5 - sillH - 0.008, 0.012), {
    rot,
    color: 0x3b3832,
  });

  // Sloped RCC chhajja sunshade with fascia drip nosing, shadowed soffit & corbel brackets
  if (opts.hasChhajja !== false) {
    const cDepth = opts.chhajjaDepth ?? 0.26;
    const cWidth = w + 0.26;
    const cThick = 0.048;
    const baseY = h * 0.5 + headT + 0.042;
    const cColor = opts.chhajjaColor ?? 0x999388;

    // Sloped weathered top RCC slab ('YXZ' pitches outward-downward on every facade)
    addTiltedBox(
      batch,
      'concreteGrey',
      cWidth,
      cThick,
      cDepth,
      ...p(0, baseY, cDepth * 0.5 + 0.005),
      rotY,
      0.18,
      cColor,
      0.45,
    );
    // Crisp front fascia drip edge lip
    addTiltedBox(
      batch,
      'trimPlaster',
      cWidth + 0.02,
      0.056,
      0.036,
      ...p(0, baseY - Math.sin(0.18) * (cDepth * 0.5) - 0.012, cDepth + 0.002),
      rotY,
      0.18,
      0xe7dfd0,
      0.5,
    );
    // Darkened soffit strip immediately underneath casting realistic drip shadow
    addTiltedBox(
      batch,
      'concreteGrey',
      cWidth - 0.04,
      0.016,
      cDepth - 0.05,
      ...p(0, baseY - 0.028, cDepth * 0.45 + 0.005),
      rotY,
      0.18,
      0x4e4a44,
    );
    // Crisp wall-hugging drip shadow band just beneath the chhajja rear edge
    batch.addBox('darkMetal', cWidth - 0.06, 0.028, 0.010, ...p(0, baseY - 0.032, 0.008), {
      rot,
      color: 0x3a3630,
    });
    // Twin angled RCC corbel brackets supporting the chhajja
    for (const bx of [-w * 0.38, w * 0.38]) {
      batch.addBox('trimPlaster', 0.048, 0.092, cDepth * 0.62, ...p(bx, baseY - 0.060, cDepth * 0.30 + 0.008), {
        rot,
        color: 0xd9d2c4,
        worldUvScale: 0.5,
      });
    }
  }
}

interface HousingBlockSpec {
  cx: number;
  cz: number;
  w: number;
  d: number;
  floors: number;
  floorH: number;
  redTowerMumty: boolean;
  mumtySide: 1 | -1;
}

/**
 * Matches the two real GEC Sheikhpura residential blocks in realdrone2.png:
 * 4 distinct window rows (G+3), warm cream lime-plaster walls with vertical muted-red strip
 * recesses, capillary rising-damp concrete plinths, recessed windows with sloped RCC chhajjas,
 * weathered grey-taupe concrete flat roof, crisp cream parapet with coping caps, and mumties.
 */
function addHousingBlock(
  batch: GeometryBatcher,
  root: THREE.Group,
  spec: HousingBlockSpec,
  rng: () => number,
  shadowMat: THREE.Material,
): void {
  const { cx, cz, w, d, floors, floorH, redTowerMumty, mumtySide } = spec;
  const roofY = PLINTH_Y + floors * floorH;
  const parapetTop = roofY + 0.54;

  const ivoryCol = 0xe5d7bc; // Dead-matte warm cream/tan lime plaster
  const creamTrimCol = 0xefe5d0; // Crisp pastel off-white casing & parapet
  const redCol = 0x923c3e; // Muted crimson-terracotta vertical strip accent
  const redShadowCol = 0x7b3033; // Deeper tone for reveal returns / base accents
  const mutedTerraCol = 0x9e5848; // Taller mumty muted terracotta
  const roofGreyCol = 0x918e87; // Weathered grey-taupe concrete roof deck
  const copingCol = 0x6b6a64; // Darkened weathered parapet coping stone
  const metalCol = 0x2a3137; // Painted dark steel railings & downpipes
  const brassCol = 0xb99652; // Satin brass door hardware

  const plinthH = PLINTH_Y - GROUND_Y;
  const bodyH = roofY - PLINTH_Y;
  const bodyCy = PLINTH_Y + bodyH * 0.5;
  const stripDepth = 0.08;
  const stripCenterOffset = 0.018; // Outer face sits cleanly at +0.058 past body wall
  const stripFaceZ = d * 0.5 + stripCenterOffset + stripDepth * 0.5;

  // Soft perimeter contact shadow grounding the plinth flush onto the apron
  addContactShadow(root, w + 0.58, d + 0.58, cx, GROUND_Y + 0.004, cz, shadowMat);

  // Capillary rising-damp concrete base plinth with clamped vertical UV
  addPlinthBox(batch, 'dampPlinth', w + 0.14, plinthH - 0.035, d + 0.14, cx, GROUND_Y + (plinthH - 0.035) * 0.5, cz, 0.54, 0x9d9991);
  // Projecting weathered plinth water-table coping ledge + subtle shadow groove beneath
  batch.addBox('concreteGrey', w + 0.22, 0.038, d + 0.22, cx, PLINTH_Y - 0.019, cz, {
    color: 0x7c7a74,
    worldUvScale: 0.45,
  });
  batch.addBox('darkMetal', w + 0.16, 0.014, d + 0.16, cx, PLINTH_Y - 0.044, cz, {
    color: 0x35332e,
  });

  // Main 4-storey warm cream dead-matte lime-plaster mass
  batch.addBox('ivoryConcrete', w, bodyH, d, cx, bodyCy, cz, {
    color: ivoryCol,
    worldUvScale: 0.25,
  });

  // Subtle horizontal RCC floor-slab stringcourse bands on cream walls (flush behind red strips)
  for (let floor = 1; floor < floors; floor++) {
    const bandY = PLINTH_Y + floor * floorH;
    batch.addBox('trimPlaster', w + 0.05, 0.085, d + 0.05, cx, bandY, cz, {
      color: 0xe6dcc8,
      worldUvScale: 0.35,
    });
    batch.addBox('darkMetal', w + 0.03, 0.014, d + 0.03, cx, bandY - 0.049, cz, {
      color: 0x454139,
    });
  }

  // Vertical muted-red architectural strip panels flanking center column (front +Z & back -Z)
  for (const sx of [-1, 1]) {
    const px = cx + sx * (w * 0.25);
    for (const sz of [1, -1]) {
      batch.addBox(
        'terracotta',
        1.24,
        bodyH - 0.08,
        stripDepth,
        px,
        bodyCy - 0.02,
        cz + sz * (d * 0.5 + stripCenterOffset),
        {
          color: redCol,
          worldUvScale: 0.35,
        },
      );
      // Thin shadow reveal trim framing each vertical strip's top drip cap
      batch.addBox(
        'concreteGrey',
        1.30,
        0.046,
        stripDepth + 0.04,
        px,
        roofY - 0.03,
        cz + sz * (d * 0.5 + stripCenterOffset + 0.012),
        { color: 0x7b7871 },
      );
    }
  }

  // Ground-storey muted-red corner pilasters matching realdrone2.png (cleanly proud of wall)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = cx + sx * (w * 0.5 - 0.22);
      const pz = cz + sz * (d * 0.5 - 0.22);
      batch.addBox(
        'terracotta',
        0.56,
        floorH * 1.15,
        0.56,
        px,
        PLINTH_Y + floorH * 0.575,
        pz,
        {
          color: redShadowCol,
          worldUvScale: 0.38,
        },
      );
      // Small weathered stone cap on top of each corner pilaster
      batch.addBox(
        'concreteGrey',
        0.60,
        0.045,
        0.60,
        px,
        PLINTH_Y + floorH * 1.15 + 0.0225,
        pz,
        { color: 0xd8d1c2 },
      );
    }
  }

  // Grounded +Z entrance threshold steps, deep recessed door, hardware & sloped RCC canopy
  const entryZ = cz + d * 0.5;
  const stepH = plinthH * 0.5;
  batch.addBox('concreteGrey', 1.72, stepH, 0.54, cx, GROUND_Y + stepH * 0.5, entryZ + 0.27, {
    color: 0x77756f,
    worldUvScale: 0.45,
  });
  batch.addBox('concreteGrey', 1.46, stepH - 0.01, 0.30, cx, GROUND_Y + stepH + (stepH - 0.01) * 0.5, entryZ + 0.15, {
    color: 0x87857e,
    worldUvScale: 0.45,
  });
  // Dark anti-slip step nosing strip
  batch.addBox('darkMetal', 1.72, 0.014, 0.025, cx, GROUND_Y + stepH - 0.004, entryZ + 0.535, {
    color: 0x3b3e42,
  });
  addContactShadow(root, 1.98, 0.72, cx, GROUND_Y + 0.005, entryZ + 0.32, shadowMat);

  // Recessed entrance door frame, dark-stained timber/steel panel & satin brass hardware
  const doorW = 1.02;
  const doorH = Math.min(1.42, floorH - 0.28);
  const doorReveal = 0.08;
  batch.addBox('darkMetal', doorW + 0.06, doorH + 0.06, doorReveal, cx, PLINTH_Y + doorH * 0.5, entryZ + doorReveal * 0.5, {
    color: 0x1e2226,
  });
  batch.addBox('trimPlaster', 0.075, doorH + 0.08, 0.095, cx - doorW * 0.5 - 0.038, PLINTH_Y + doorH * 0.5 + 0.01, entryZ + 0.048, {
    color: creamTrimCol,
  });
  batch.addBox('trimPlaster', 0.075, doorH + 0.08, 0.095, cx + doorW * 0.5 + 0.038, PLINTH_Y + doorH * 0.5 + 0.01, entryZ + 0.048, {
    color: creamTrimCol,
  });
  // Solid lower door leaf + clearcoated upper glazed transom pane
  const transomH = 0.28;
  const leafH = doorH - transomH - 0.02;
  batch.addBox('props', doorW - 0.04, leafH, 0.036, cx, PLINTH_Y + leafH * 0.5, entryZ + 0.030, {
    color: 0x4b3629,
  });
  batch.add('windowGrille', new THREE.PlaneGeometry(doorW - 0.06, transomH), {
    pos: [cx, PLINTH_Y + leafH + 0.02 + transomH * 0.5, entryZ + 0.032],
  });
  // Satin brass lever handle, escutcheon, kickplate & hinge knuckles
  batch.addBox('darkMetal', doorW - 0.08, 0.11, 0.008, cx, PLINTH_Y + 0.06, entryZ + 0.052, {
    color: 0x565c62,
  });
  batch.addBox('darkMetal', 0.024, 0.12, 0.012, cx + doorW * 0.34, PLINTH_Y + 0.58, entryZ + 0.052, {
    color: brassCol,
  });
  batch.addBox('darkMetal', 0.085, 0.018, 0.028, cx + doorW * 0.30, PLINTH_Y + 0.60, entryZ + 0.064, {
    color: brassCol,
  });
  for (const hy of [0.22, 0.58, 0.94]) {
    batch.addCylinder('darkMetal', 0.010, 0.010, 0.055, 6, cx - doorW * 0.46, PLINTH_Y + hy, entryZ + 0.052, {
      color: brassCol,
    });
  }

  // Sloped muted-red entrance canopy with shadowed underside soffit, drip lip & twin brackets
  const canopyY = PLINTH_Y + floorH - 0.08;
  addTiltedBox(batch, 'terracotta', 2.04, 0.12, 0.66, cx, canopyY, entryZ + 0.33, 0, 0.14, redCol, 0.4);
  addTiltedBox(batch, 'trimPlaster', 2.08, 0.08, 0.048, cx, canopyY - 0.045, entryZ + 0.65, 0, 0.14, creamTrimCol, 0.45);
  addTiltedBox(batch, 'concreteGrey', 1.96, 0.022, 0.56, cx, canopyY - 0.062, entryZ + 0.28, 0, 0.14, 0x4c4842);
  batch.addBox('darkMetal', 1.94, 0.036, 0.014, cx, canopyY - 0.065, entryZ + 0.010, { color: 0x38342e });
  for (const bx of [-0.74, 0.74]) {
    batch.addBox('terracotta', 0.09, 0.24, 0.42, cx + bx, canopyY - 0.15, entryZ + 0.21, {
      color: redShadowCol,
    });
  }

  // Weathered grey-taupe flat concrete roof + parapet walls + overhanging stone coping caps
  const parH = parapetTop - roofY;
  const parCy = roofY + parH * 0.5;
  const copingH = 0.065;
  const copingCy = parapetTop + copingH * 0.5;
  const parThick = 0.18;

  // Flat roof slab deck
  batch.addBox('concreteGrey', w - 0.36, 0.055, d - 0.36, cx, roofY + 0.0275, cz, {
    color: roofGreyCol,
    worldUvScale: 0.22,
  });
  // Shadow reveal drip groove underneath the roof cornice around entire perimeter
  batch.addBox('concreteGrey', w + 0.12, 0.065, d + 0.12, cx, roofY - 0.015, cz, {
    color: 0xd9d1c0,
    worldUvScale: 0.35,
  });
  batch.addBox('darkMetal', w + 0.06, 0.020, d + 0.06, cx, roofY - 0.056, cz, {
    color: 0x3f3b35,
  });

  // Non-overlapping cream parapet walls
  batch.addBox('ivoryConcrete', w, parH, parThick, cx, parCy, cz + d * 0.5 - parThick * 0.5, {
    color: creamTrimCol,
    worldUvScale: 0.3,
  });
  batch.addBox('ivoryConcrete', w, parH, parThick, cx, parCy, cz - d * 0.5 + parThick * 0.5, {
    color: creamTrimCol,
    worldUvScale: 0.3,
  });
  batch.addBox('ivoryConcrete', parThick, parH, d - parThick * 2, cx - w * 0.5 + parThick * 0.5, parCy, cz, {
    color: creamTrimCol,
    worldUvScale: 0.3,
  });
  batch.addBox('ivoryConcrete', parThick, parH, d - parThick * 2, cx + w * 0.5 - parThick * 0.5, parCy, cz, {
    color: creamTrimCol,
    worldUvScale: 0.3,
  });

  // Non-overlapping projecting parapet coping caps with dark drip shadow trim beneath
  const capW = 0.26;
  const frontBackCapZ = d * 0.5 - parThick * 0.5;
  const sideCapX = w * 0.5 - parThick * 0.5;
  const innerSpanD = d - parThick - capW; // Stops flush at front/back coping inner edge
  batch.addBox('concreteGrey', w + 0.08, copingH, capW, cx, copingCy, cz + frontBackCapZ, {
    color: copingCol,
    worldUvScale: 0.45,
  });
  batch.addBox('concreteGrey', w + 0.08, copingH, capW, cx, copingCy, cz - frontBackCapZ, {
    color: copingCol,
    worldUvScale: 0.45,
  });
  batch.addBox('concreteGrey', capW, copingH, innerSpanD, cx - sideCapX, copingCy, cz, {
    color: copingCol,
    worldUvScale: 0.45,
  });
  batch.addBox('concreteGrey', capW, copingH, innerSpanD, cx + sideCapX, copingCy, cz, {
    color: copingCol,
    worldUvScale: 0.45,
  });
  // Dark drip shadow lip directly under coping overhang (outer face & inner face)
  batch.addBox('darkMetal', w + 0.04, 0.018, 0.018, cx, parapetTop - 0.008, cz + d * 0.5 + 0.010, { color: 0x3b3933 });
  batch.addBox('darkMetal', w + 0.04, 0.018, 0.018, cx, parapetTop - 0.008, cz - d * 0.5 - 0.010, { color: 0x3b3933 });
  batch.addBox('darkMetal', 0.018, 0.018, d + 0.02, cx - w * 0.5 - 0.010, parapetTop - 0.008, cz, { color: 0x3b3933 });
  batch.addBox('darkMetal', 0.018, 0.018, d + 0.02, cx + w * 0.5 + 0.010, parapetTop - 0.008, cz, { color: 0x3b3933 });
  // Inner parapet coping drip shadow lips facing roof terrace
  const innerLipZ = d * 0.5 - parThick - 0.012;
  const innerLipX = w * 0.5 - parThick - 0.012;
  batch.addBox('darkMetal', w - parThick * 2 - 0.02, 0.016, 0.018, cx, parapetTop - 0.007, cz + innerLipZ, { color: 0x3b3933 });
  batch.addBox('darkMetal', w - parThick * 2 - 0.02, 0.016, 0.018, cx, parapetTop - 0.007, cz - innerLipZ, { color: 0x3b3933 });
  batch.addBox('darkMetal', 0.018, 0.016, d - parThick * 2 - 0.04, cx - innerLipX, parapetTop - 0.007, cz, { color: 0x3b3933 });
  batch.addBox('darkMetal', 0.018, 0.016, d - parThick * 2 - 0.04, cx + innerLipX, parapetTop - 0.007, cz, { color: 0x3b3933 });
  // Projecting weathered coping crown lip ridge catching golden-hour edge highlight
  const lipTopY = parapetTop + copingH + 0.009;
  batch.addBox('concreteGrey', w + 0.12, 0.018, 0.030, cx, lipTopY, cz + d * 0.5 + 0.032, { color: 0x86837c, worldUvScale: 0.45 });
  batch.addBox('concreteGrey', w + 0.12, 0.018, 0.030, cx, lipTopY, cz - d * 0.5 - 0.032, { color: 0x86837c, worldUvScale: 0.45 });
  batch.addBox('concreteGrey', 0.030, 0.018, d + 0.04, cx - w * 0.5 - 0.032, lipTopY, cz, { color: 0x86837c, worldUvScale: 0.45 });
  batch.addBox('concreteGrey', 0.030, 0.018, d + 0.04, cx + w * 0.5 + 0.032, lipTopY, cz, { color: 0x86837c, worldUvScale: 0.45 });

  // Stairhead mumty block (left block: cream & grey; right block: prominent taller red stairhead tower!)
  const mx = cx + mumtySide * 1.45;
  const mz = cz - 0.85;
  const mH = redTowerMumty ? 2.15 : 1.72;
  const mW = redTowerMumty ? 1.75 : 1.92;
  const mD = redTowerMumty ? 1.95 : 1.85;
  const mBodyH = mH - 0.14;
  addContactShadow(root, mW + 0.34, mD + 0.34, mx, roofY + 0.058, mz, shadowMat);
  // Damp concrete roof skirt collar around mumty base
  batch.addBox('concreteGrey', mW + 0.08, 0.12, mD + 0.08, mx, roofY + 0.11, mz, {
    color: 0x6c6b65,
    worldUvScale: 0.4,
  });
  batch.addBox(
    redTowerMumty ? 'terracotta' : 'ivoryConcrete',
    mW,
    mBodyH,
    mD,
    mx,
    roofY + 0.05 + mBodyH * 0.5,
    mz,
    {
      color: redTowerMumty ? mutedTerraCol : ivoryCol,
      worldUvScale: 0.35,
    },
  );
  // Overhanging mumty RCC roof slab + coping drip lip & drip soffit shadow
  batch.addBox('concreteGrey', mW + 0.16, 0.12, mD + 0.16, mx, roofY + mH - 0.06, mz, {
    color: roofGreyCol,
    worldUvScale: 0.35,
  });
  batch.addBox('concreteGrey', mW + 0.20, 0.020, 0.028, mx, roofY + mH - 0.118, mz + mD * 0.5 + 0.084, { color: 0x76736c });
  batch.addBox('concreteGrey', mW + 0.20, 0.020, 0.028, mx, roofY + mH - 0.118, mz - mD * 0.5 - 0.084, { color: 0x76736c });
  batch.addBox('concreteGrey', 0.028, 0.020, mD + 0.14, mx - mW * 0.5 - 0.084, roofY + mH - 0.118, mz, { color: 0x76736c });
  batch.addBox('concreteGrey', 0.028, 0.020, mD + 0.14, mx + mW * 0.5 + 0.084, roofY + mH - 0.118, mz, { color: 0x76736c });
  batch.addBox('darkMetal', mW + 0.08, 0.022, mD + 0.08, mx, roofY + mH - 0.132, mz, {
    color: 0x3b3832,
  });
  // Small mumty steel access door & louver vent facing center of roof
  const mDoorSide = -mumtySide;
  const mdx = mx + mDoorSide * (mW * 0.5 + 0.012);
  batch.addBox('darkMetal', 0.026, 0.88, 0.52, mdx, roofY + 0.54, mz, { color: 0x2f373e });
  batch.addBox('darkMetal', 0.018, 0.024, 0.07, mdx + mDoorSide * 0.018, roofY + 0.54, mz + 0.18, { color: brassCol });
  for (let lv = 0; lv < 3; lv++) {
    batch.addBox('darkMetal', 0.028, 0.032, 0.46, mx + mDoorSide * (mW * 0.5 + 0.010), roofY + mBodyH - 0.24 - lv * 0.065, mz, {
      color: 0x262c32,
    });
  }

  // Compact black ribbed Sintex water tank on masonry sleeper walls (opposite roof side)
  const tx = cx - mumtySide * 1.75;
  const tz = cz + 1.05;
  addContactShadow(root, 1.38, 0.98, tx, roofY + 0.058, tz, shadowMat);
  batch.addBox('concreteGrey', 1.15, 0.16, 0.78, tx, roofY + 0.13, tz, { color: 0x8f8a80, worldUvScale: 0.45 });
  // Bolted galvanized steel stand ring collar grounding tank onto sleeper slab
  batch.addCylinder('darkMetal', 0.282, 0.290, 0.046, 16, tx, roofY + 0.233, tz, { color: 0x3b4249 });
  for (let bi = 0; bi < 4; bi++) {
    const ang = (bi * Math.PI) / 2;
    batch.addBox(
      'darkMetal',
      0.044,
      0.032,
      0.044,
      tx + Math.cos(ang) * 0.282,
      roofY + 0.228,
      tz + Math.sin(ang) * 0.282,
      { color: 0x565e66 },
    );
  }
  batch.addCylinder('props', 0.25, 0.25, 0.62, 14, tx, roofY + 0.52, tz, { color: 0x21262b });
  // Stiffening ribs + shoulder collar + rimmed top lid + side outlet pipe
  for (const ry of [0.36, 0.52, 0.68]) {
    batch.addCylinder('props', 0.262, 0.262, 0.024, 14, tx, roofY + ry, tz, { color: 0x1a1e22 });
  }
  batch.addCylinder('darkMetal', 0.162, 0.172, 0.024, 12, tx, roofY + 0.822, tz, { color: 0x3a4047 });
  batch.addCylinder('props', 0.14, 0.14, 0.06, 12, tx, roofY + 0.85, tz, { color: 0x181c20 });
  batch.addCylinder('darkMetal', 0.018, 0.018, 0.34, 8, tx + mumtySide * 0.28, roofY + 0.32, tz, {
    color: 0x4b535a,
  });

  // Exterior galvanized rainwater downpipe with hopper box, wall straps & ground splash pad
  const pipeX = cx - mumtySide * (w * 0.5 + 0.055);
  const pipeZ = cz - d * 0.5 + 0.65;
  const pipeH = roofY - GROUND_Y - 0.14;
  batch.addCylinder('darkMetal', 0.036, 0.036, pipeH, 8, pipeX, GROUND_Y + 0.14 + pipeH * 0.5, pipeZ, {
    color: 0x3b434a,
  });
  batch.addBox('darkMetal', 0.14, 0.14, 0.16, pipeX, roofY - 0.06, pipeZ, { color: 0x343c43 });
  for (let sy = PLINTH_Y + 0.9; sy < roofY - 0.35; sy += 1.65) {
    batch.addBox('darkMetal', 0.12, 0.032, 0.09, pipeX + mumtySide * 0.01, sy, pipeZ, { color: 0x4f575f });
  }
  // Angled ground discharge elbow + small splash pad
  batch.addBox('darkMetal', 0.10, 0.065, 0.065, pipeX - mumtySide * 0.04, GROUND_Y + 0.13, pipeZ, { color: 0x363e45 });
  batch.addBox('concreteGrey', 0.28, 0.032, 0.28, pipeX - mumtySide * 0.06, GROUND_Y + 0.016, pipeZ, { color: 0x77756f });

  // 4 distinct stacked window rows across ALL 4 facades (exact match to realdrone2.png!)
  for (let floor = 0; floor < floors; floor++) {
    const fy = PLINTH_Y + floor * floorH;
    const wy = fy + floorH * 0.53;
    const winH = Math.min(0.86, floorH * 0.50);

    // Front (+Z) & Rear (-Z) windows inside the vertical red strip bays (seated flush on strip outer face)
    for (const dx of [-w * 0.25, w * 0.25]) {
      addWindow(batch, cx + dx, wy, cz + stripFaceZ, 0.72, winH, 0, {
        chhajjaDepth: 0.24,
        chhajjaColor: 0x8f8980,
      });
      addWindow(batch, cx + dx, wy, cz - stripFaceZ, 0.72, winH, Math.PI, {
        chhajjaDepth: 0.24,
        chhajjaColor: 0x8f8980,
      });
    }
    // Center bay windows (front upper floors + all rear floors)
    if (floor > 0) {
      addWindow(batch, cx, wy, cz + d * 0.5, 0.70, winH, 0, {
        chhajjaDepth: 0.25,
        chhajjaColor: 0x999286,
      });
    }
    addWindow(batch, cx, wy, cz - d * 0.5, 0.70, winH, Math.PI, {
      chhajjaDepth: 0.25,
      chhajjaColor: 0x999286,
    });

    // Side facades (+X, -X): 3 crisp narrow vertical window columns per row
    for (const dz of [-1.95, 0, 1.95]) {
      addWindow(batch, cx + w * 0.5, wy, cz + dz, 0.68, winH, Math.PI * 0.5, {
        chhajjaDepth: 0.24,
        chhajjaColor: 0x969084,
      });
      addWindow(batch, cx - w * 0.5, wy, cz + dz, 0.68, winH, -Math.PI * 0.5, {
        chhajjaDepth: 0.24,
        chhajjaColor: 0x969084,
      });
    }

    // Crisp metallic Juliet balcony railing with posts, balusters & sill ledge on upper center bay
    if (floor >= 1 && rng() > 0.35) {
      const railW = 1.16;
      const railH = 0.42;
      const railZ = cz + d * 0.5 + 0.16;
      const railBaseY = fy + 0.14;
      // Thin masonry mounting ledge under railing + crisp balcony slab drip edges
      batch.addBox('concreteGrey', railW + 0.08, 0.045, 0.20, cx, railBaseY - 0.022, cz + d * 0.5 + 0.10, {
        color: 0xd9d2c4,
      });
      // Front drip-edge nosing lip & recessed dark undercut shadow groove
      batch.addBox('concreteGrey', railW + 0.12, 0.022, 0.036, cx, railBaseY - 0.052, cz + d * 0.5 + 0.200, {
        color: 0x9b9488,
      });
      batch.addBox('darkMetal', railW + 0.04, 0.014, 0.020, cx, railBaseY - 0.049, cz + d * 0.5 + 0.164, {
        color: 0x3a3630,
      });
      // Side return drip edges along Juliet balcony slab flanks
      for (const sx of [-1, 1]) {
        batch.addBox('concreteGrey', 0.024, 0.020, 0.19, cx + sx * (railW * 0.5 + 0.046), railBaseY - 0.050, cz + d * 0.5 + 0.10, {
          color: 0x7c766b,
        });
      }
      // Top & bottom metallic rails
      batch.addBox('darkMetal', railW, 0.030, 0.030, cx, railBaseY + railH, railZ, { color: metalCol });
      batch.addBox('darkMetal', railW, 0.022, 0.022, cx, railBaseY + 0.08, railZ, { color: metalCol });
      // Side anchor return rails into facade wall
      for (const sx of [-1, 1]) {
        const px = cx + sx * (railW * 0.5 - 0.018);
        batch.addBox('darkMetal', 0.028, 0.028, 0.16, px, railBaseY + railH, cz + d * 0.5 + 0.08, { color: metalCol });
        batch.addBox('darkMetal', 0.022, 0.022, 0.16, px, railBaseY + 0.08, cz + d * 0.5 + 0.08, { color: metalCol });
        // Corner stanchion posts + anchor plates
        batch.addBox('darkMetal', 0.028, railH, 0.028, px, railBaseY + railH * 0.5, railZ, { color: metalCol });
        batch.addBox('darkMetal', 0.056, 0.056, 0.012, px, railBaseY + railH, cz + d * 0.5 + 0.006, { color: 0x454d54 });
      }
      // Vertical steel balusters
      for (let i = -3; i <= 3; i++) {
        batch.addBox('darkMetal', 0.014, railH - 0.08, 0.014, cx + i * 0.145, railBaseY + 0.08 + (railH - 0.08) * 0.5, railZ, {
          color: 0x3b444c,
        });
      }
    }
  }
}

/**
 * Adds a grounded, detailed parked commuter scooter between the two blocks (seen in realdrone2.png).
 */
function addParkedScooter(
  batch: GeometryBatcher,
  root: THREE.Group,
  x: number,
  z: number,
  yaw: number,
  shadowMat: THREE.Material,
): void {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    GROUND_Y + ly,
    z - lx * sin + lz * cos,
  ];
  const r = 0.14;
  addContactShadow(root, 0.44, 0.88, x, GROUND_Y + 0.005, z, shadowMat);

  // Rear & front rubber tyres with satin alloy hubs
  for (const lz of [-0.28, 0.28]) {
    batch.addCylinder('props', r, r, 0.068, 12, ...p(0, r, lz), {
      rot: [0, yaw, Math.PI * 0.5],
      color: 0x1b1f23,
    });
    batch.addCylinder('darkMetal', r * 0.52, r * 0.52, 0.074, 10, ...p(0, r, lz), {
      rot: [0, yaw, Math.PI * 0.5],
      color: 0x8e969e,
    });
  }
  // Curved painted body, floorboard, leg shield & front mudguard
  batch.addBox('props', 0.18, 0.20, 0.40, ...p(0, 0.31, -0.14), { rot: [0, yaw, 0], color: 0x2d6a4f });
  batch.addBox('props', 0.17, 0.045, 0.26, ...p(0, 0.19, 0.06), { rot: [0, yaw, 0], color: 0x22262a });
  batch.addBox('props', 0.16, 0.34, 0.09, ...p(0, 0.36, 0.22), { rot: [-0.24, yaw, 0], color: 0x2d6a4f });
  batch.addBox('props', 0.10, 0.04, 0.18, ...p(0, 0.27, 0.29), { rot: [0.16, yaw, 0], color: 0x2d6a4f });
  // Matte dark saddle, handlebar, headlamp lens & chrome kickstand
  batch.addBox('props', 0.16, 0.065, 0.36, ...p(0, 0.44, -0.11), { rot: [0, yaw, 0], color: 0x24282d });
  batch.addCylinder('darkMetal', 0.014, 0.014, 0.34, 8, ...p(0, 0.55, 0.18), {
    rot: [0, yaw, Math.PI * 0.5],
    color: 0x3b4248,
  });
  batch.addSphere('windowGrille', 0.042, 8, 6, ...p(0, 0.52, 0.24), { rot: [0, yaw, 0] });
  batch.addCylinder('darkMetal', 0.009, 0.009, 0.19, 6, ...p(-0.075, 0.09, -0.02), {
    rot: [0, yaw, 0.42],
    color: 0x5c646c,
  });
}

/**
 * Builds the two compact south-east residential blocks of GEC Sheikhpura matching realdrone2.png.
 * Local footprint strictly inside x ∈ [-4.5, 4.5] (9w), z ∈ [-9.5, 9.5] (19d), y >= 0. Front +Z.
 */
export function buildHousing(parent: THREE.Group): void {
  const tex = getHostelTextures();
  const rng = mulberry32(5123);
  const batch = new GeometryBatcher();

  const root = new THREE.Group();
  root.name = 'gec-staff-housing';
  parent.add(root);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Shared concrete ground apron strictly inside 9 × 19 (bottom flush at y = 0)
  batch.addBox('concreteGrey', 8.9, GROUND_Y, 18.9, 0, GROUND_Y * 0.5, 0, {
    color: 0xb2afa8,
    worldUvScale: 0.22,
  });

  // Block 1 (taller 4-storey + raised stairhead feel from realdrone2.png top-left)
  addHousingBlock(
    batch,
    root,
    {
      cx: -0.35,
      cz: -4.45,
      w: 7.1,
      d: 6.9,
      floors: 4,
      floorH: 1.88, // main roof 7.90, parapet 8.44, mumty 9.62
      redTowerMumty: false,
      mumtySide: 1,
    },
    rng,
    shadowMat,
  );

  // Block 2 (slightly lower 4-storey with prominent tall red stairhead tower from realdrone2.png top-right)
  addHousingBlock(
    batch,
    root,
    {
      cx: 0.35,
      cz: 4.45,
      w: 7.1,
      d: 6.9,
      floors: 4,
      floorH: 1.66, // main roof 7.02, parapet 7.56, red mumty 9.17
      redTowerMumty: true,
      mumtySide: -1,
    },
    rng,
    shadowMat,
  );

  // Compact parked scooter tucked between the two blocks (seen in realdrone2.png!)
  addParkedScooter(batch, root, -2.49, 0.44, -0.20, shadowMat);

  const addMerged = (
    bucket: string,
    material: THREE.Material,
    opts: { castShadow?: boolean; receiveShadow?: boolean; name: string },
  ): void => {
    const m = batch.buildMesh(bucket, material, opts);
    if (m) root.add(m);
  };

  const stuccoBump = createPlasterBumpTexture();
  const ivoryRoughness = createMattePlasterRoughnessMap(5411, 0.93);
  const terraRoughness = createMattePlasterRoughnessMap(5443, 0.92);
  const dampPlinth = createDampPlinthTextures();

  addMerged(
    'dampPlinth',
    new THREE.MeshStandardMaterial({
      map: dampPlinth.map,
      bumpMap: dampPlinth.bumpMap,
      bumpScale: 0.048,
      roughnessMap: dampPlinth.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.32,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-damp-plinth',
    },
  );
  addMerged(
    'concreteGrey',
    new THREE.MeshStandardMaterial({
      map: tex.concreteGrey,
      bumpMap: stuccoBump,
      bumpScale: 0.040,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.22,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-concrete',
    },
  );
  addMerged(
    'ivoryConcrete',
    new THREE.MeshStandardMaterial({
      map: tex.ivoryConcrete,
      bumpMap: stuccoBump,
      bumpScale: 0.038,
      roughnessMap: ivoryRoughness,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.10,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-ivory',
    },
  );
  addMerged(
    'trimPlaster',
    new THREE.MeshStandardMaterial({
      map: tex.ivoryConcrete,
      bumpMap: stuccoBump,
      bumpScale: 0.030,
      roughnessMap: ivoryRoughness,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.12,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-trim',
    },
  );
  addMerged(
    'terracotta',
    new THREE.MeshStandardMaterial({
      map: tex.terracotta,
      bumpMap: stuccoBump,
      bumpScale: 0.034,
      roughnessMap: terraRoughness,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.12,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-terracotta',
    },
  );
  addMerged(
    'windowGrille',
    new THREE.MeshPhysicalMaterial({
      map: tex.windowGrille,
      emissive: new THREE.Color(0xffc278),
      emissiveMap: tex.windowEmissive,
      emissiveIntensity: 0.16,
      roughness: 0.05,
      metalness: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      ior: 1.52,
      envMapIntensity: 2.35,
    }),
    {
      castShadow: false,
      receiveShadow: true,
      name: 'housing-windows',
    },
  );
  addMerged(
    'darkMetal',
    new THREE.MeshStandardMaterial({
      roughness: 0.23,
      metalness: 0.85,
      envMapIntensity: 1.65,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-metal',
    },
  );
  addMerged(
    'props',
    new THREE.MeshStandardMaterial({
      roughness: 0.44,
      metalness: 0.36,
      envMapIntensity: 1.0,
      vertexColors: true,
    }),
    {
      castShadow: true,
      receiveShadow: true,
      name: 'housing-props',
    },
  );
}
