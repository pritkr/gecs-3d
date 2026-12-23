import * as THREE from 'three';

/* -------------------------------------------------------------------------- */
/*  Shared dimensions for the unified roadside row (tapri + sikandar)         */
/*  Each unit spans local x in [-3.15, +3.15] (6.30 m center-to-center).      */
/* -------------------------------------------------------------------------- */

export const SHOP_HALF_W = 3.15;
export const SHOP_W = SHOP_HALF_W * 2; // 6.30
export const SHOP_BACK_Z = -2.0;
export const SHOP_FRONT_WALL_Z = 0.96; // outer face of front fascia pier
export const SHOP_FASCIA_Z = 0.97; // center of front mint/cream plaster fascia
export const SHOP_FASCIA_DEPTH = 0.16;
export const SHOP_FASCIA_FACE_Z = SHOP_FASCIA_Z + SHOP_FASCIA_DEPTH * 0.5; // +1.05
export const SHOP_WALL_TOP_Y = 3.24;
export const SHOP_ROOF_THICK = 0.16; // slab top = 3.40
export const SHOP_ROOF_TOP_Y = SHOP_WALL_TOP_Y + SHOP_ROOF_THICK; // 3.40
export const SHOP_FASCIA_BOTTOM_Y = 2.56;
export const SHOP_FASCIA_TOP_Y = 3.52;
export const SHOP_AWNING_BACK_Z = 0.94;
export const SHOP_AWNING_FRONT_Z = 2.02;
export const SHOP_AWNING_BACK_Y = 2.60;
export const SHOP_AWNING_FRONT_Y = 2.34;
export const SHOP_SIGN_Y = 3.06;
export const SHOP_SIGN_Z = SHOP_FASCIA_FACE_Z + 0.012; // 1.062

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTex(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  Shared Procedural PBR Textures (rustic Bihar roadside brick row)          */
/* -------------------------------------------------------------------------- */

function createBrickTexture(seed: number, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      // Pale weathered sandy-grey mortar bed
      ctx.fillStyle = '#9c907f';
      ctx.fillRect(0, 0, w, h);

      const rows = 12;
      const cols = 4;
      const rowH = h / rows;
      const colW = w / cols;
      const mortar = 3.0;

      for (let r = 0; r < rows; r += 1) {
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c += 1) {
          const bx = c * colW + offset + mortar * 0.5;
          const by = r * rowH + mortar * 0.5;
          const bw = colW - mortar;
          const bh = rowH - mortar;

          // Authentic uneven kiln-fired Bihar terracotta / dark clinker reds
          const tone = rand();
          let red: number;
          let green: number;
          let blue: number;
          if (tone < 0.14) {
            // Over-fired dark brown-red brick
            red = 112 + Math.round(rand() * 20);
            green = 56 + Math.round(rand() * 14);
            blue = 42 + Math.round(rand() * 10);
          } else if (tone < 0.34) {
            // Pale dusty sun-baked orange-brick
            red = 166 + Math.round(rand() * 18);
            green = 92 + Math.round(rand() * 16);
            blue = 64 + Math.round(rand() * 12);
          } else {
            // Classic rustic red-terracotta brick
            red = 144 + Math.round(rand() * 22);
            green = 71 + Math.round(rand() * 16);
            blue = 48 + Math.round(rand() * 12);
          }
          ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
          ctx.fillRect(bx, by, bw, bh);

          // Slight kiln edge variation & dusty highlight
          ctx.fillStyle = `rgba(255, 224, 196, ${0.04 + rand() * 0.08})`;
          ctx.fillRect(bx, by, bw, 2.2);
          ctx.fillStyle = `rgba(48, 22, 14, ${0.12 + rand() * 0.14})`;
          ctx.fillRect(bx, by + bh - 2.5, bw, 2.5);
        }
      }

      // Fine mineral speckle & light efflorescence patches
      for (let i = 0; i < 1100; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.fillStyle =
          rand() > 0.55 ? 'rgba(218, 206, 186, 0.11)' : 'rgba(54, 28, 18, 0.12)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Faint damp vertical stain streaks
      for (let i = 0; i < 6; i += 1) {
        const sx = rand() * w;
        const sw = 12 + rand() * 28;
        const sg = ctx.createLinearGradient(sx, 0, sx, h);
        sg.addColorStop(0, 'rgba(56, 42, 34, 0.18)');
        sg.addColorStop(0.5, 'rgba(56, 42, 34, 0.05)');
        sg.addColorStop(1, 'rgba(56, 42, 34, 0.14)');
        ctx.fillStyle = sg;
        ctx.fillRect(sx, 0, sw, h);
      }
    },
    repeatX,
    repeatY,
  );
}

function createMintFasciaTexture(seed: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeCanvasTex(512, 128, (ctx, w, h) => {
    // Sun-faded mint / pale cream limewash plaster (matches drone photo fascia)
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#cfd8c4');
    base.addColorStop(0.28, '#dfe3d1');
    base.addColorStop(0.76, '#dadcc8');
    base.addColorStop(1, '#c3c4b0');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Soft patchy limewash mottling (faded mint vs warm cream)
    for (let i = 0; i < 38; i += 1) {
      const mx = rand() * w;
      const my = rand() * h;
      const mr = 20 + rand() * 58;
      const g = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      if (rand() > 0.45) {
        g.addColorStop(0, 'rgba(182, 206, 178, 0.24)');
        g.addColorStop(1, 'rgba(182, 206, 178, 0)');
      } else {
        g.addColorStop(0, 'rgba(232, 224, 198, 0.26)');
        g.addColorStop(1, 'rgba(232, 224, 198, 0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }

    // Fine sand-plaster grain
    for (let i = 0; i < 2400; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(248, 246, 232, 0.14)' : 'rgba(98, 96, 80, 0.12)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle rain drips from roof edge coping
    for (let i = 0; i < 24; i += 1) {
      const dx = rand() * w;
      const dh = 18 + rand() * 68;
      const dg = ctx.createLinearGradient(dx, 0, dx, dh);
      dg.addColorStop(0, `rgba(92, 84, 68, ${0.14 + rand() * 0.16})`);
      dg.addColorStop(1, 'rgba(92, 84, 68, 0)');
      ctx.fillStyle = dg;
      ctx.fillRect(dx, 0, 2 + rand() * 6, dh);
    }

    // Tiny rustic brick/mortar scuffs along lower edge & corners
    for (let i = 0; i < 16; i += 1) {
      const cx = i < 8 ? rand() * 34 : w - rand() * 34;
      const cy = h * (0.55 + rand() * 0.45);
      ctx.fillStyle = 'rgba(138, 86, 62, 0.28)';
      ctx.fillRect(cx, cy, 3 + rand() * 8, 2 + rand() * 5);
    }
  });
}

function createUnfinishedConcreteRoofTexture(seed: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeCanvasTex(320, 200, (ctx, w, h) => {
    // Pale sun-bleached unfinished poured RCC roof slab
    ctx.fillStyle = '#cfcac0';
    ctx.fillRect(0, 0, w, h);

    // Broad weathered trowel & rain-wash tonal patches
    for (let i = 0; i < 34; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 24 + rand() * 66;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      const dark = rand() > 0.48;
      g.addColorStop(0, dark ? 'rgba(132, 126, 116, 0.22)' : 'rgba(228, 224, 214, 0.24)');
      g.addColorStop(1, 'rgba(180, 174, 164, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Fine aggregate speckles
    for (let i = 0; i < 3200; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const shade = rand() > 0.5 ? 'rgba(240, 236, 226, 0.16)' : 'rgba(92, 88, 82, 0.14)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    // Dark moisture border along slab perimeter edges
    const edgeGradTop = ctx.createLinearGradient(0, 0, 0, 24);
    edgeGradTop.addColorStop(0, 'rgba(84, 78, 70, 0.34)');
    edgeGradTop.addColorStop(1, 'rgba(84, 78, 70, 0)');
    ctx.fillStyle = edgeGradTop;
    ctx.fillRect(0, 0, w, 24);

    const edgeGradBot = ctx.createLinearGradient(0, h - 24, 0, h);
    edgeGradBot.addColorStop(0, 'rgba(84, 78, 70, 0)');
    edgeGradBot.addColorStop(1, 'rgba(84, 78, 70, 0.3)');
    ctx.fillStyle = edgeGradBot;
    ctx.fillRect(0, h - 24, w, 24);

    // Subtle hairline shrinkage cracks
    ctx.strokeStyle = 'rgba(78, 72, 66, 0.24)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i += 1) {
      let cx = 40 + rand() * (w - 80);
      let cy = 20 + rand() * (h - 40);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s += 1) {
        cx += (rand() - 0.5) * 42;
        cy += (rand() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });
}

function createPaleCorrugatedAwningTexture(seed: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeCanvasTex(320, 160, (ctx, w, h) => {
    // Sunbleached pale corrugated galvanized/asbestos-tint sheet (matches drone photo!)
    ctx.fillStyle = '#d4d0c5';
    ctx.fillRect(0, 0, w, h);

    const ribs = 32;
    const rw = w / ribs;
    for (let i = 0; i < ribs; i += 1) {
      const grad = ctx.createLinearGradient(i * rw, 0, (i + 1) * rw, 0);
      grad.addColorStop(0.0, '#e3e0d6');
      grad.addColorStop(0.36, '#efece2');
      grad.addColorStop(0.62, '#b0ada2');
      grad.addColorStop(1.0, '#9e9a8f');
      ctx.fillStyle = grad;
      ctx.fillRect(i * rw, 0, rw + 0.6, h);
    }

    // Subtle horizontal sheet overlap seam
    const seamY = h * 0.54;
    ctx.fillStyle = 'rgba(84, 72, 58, 0.26)';
    ctx.fillRect(0, seamY, w, 2.5);
    ctx.fillStyle = 'rgba(244, 240, 230, 0.36)';
    ctx.fillRect(0, seamY + 2.5, w, 1.8);

    // Chalky sun-fade weathering speckles
    for (let i = 0; i < 1200; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const a = 0.04 + rand() * 0.08;
      ctx.fillStyle = rand() > 0.45 ? `rgba(248, 245, 236, ${a})` : `rgba(88, 82, 74, ${a})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Sparse faint rust streaks near bolts and front drip lip
    for (let i = 0; i < 24; i += 1) {
      const rx = rand() * w;
      const ry = rand() * h * 0.72;
      const rh = 16 + rand() * 48;
      const rg = ctx.createLinearGradient(rx, ry, rx, ry + rh);
      rg.addColorStop(0, `rgba(146, 88, 56, ${0.12 + rand() * 0.16})`);
      rg.addColorStop(1, 'rgba(146, 88, 56, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx, ry, 2 + rand() * 4.5, rh);
    }

    // Darkened dust line along bottom front edge
    const lip = ctx.createLinearGradient(0, h - 18, 0, h);
    lip.addColorStop(0, 'rgba(92, 82, 70, 0)');
    lip.addColorStop(1, 'rgba(84, 72, 60, 0.28)');
    ctx.fillStyle = lip;
    ctx.fillRect(0, h - 18, w, 18);
  });
}

/* -------------------------------------------------------------------------- */
/*  Shared Material Kit & Mesh Helpers                                        */
/* -------------------------------------------------------------------------- */

export interface ShopExteriorMats {
  readonly brickSide: THREE.MeshStandardMaterial;
  readonly brickBack: THREE.MeshStandardMaterial;
  readonly brickWing: THREE.MeshStandardMaterial;
  readonly mintFascia: THREE.MeshStandardMaterial;
  readonly concreteRoof: THREE.MeshStandardMaterial;
  readonly concreteEdge: THREE.MeshStandardMaterial;
  readonly plinth: THREE.MeshStandardMaterial;
  readonly awningSheet: THREE.MeshStandardMaterial;
  readonly steelPipe: THREE.MeshStandardMaterial;
  readonly darkIron: THREE.MeshStandardMaterial;
}

export function createShopExteriorMaterials(seedOffset = 0): ShopExteriorMats {
  const brickSideMap = createBrickTexture(9101 + seedOffset, 2, 2.2);
  const brickBackMap = createBrickTexture(9109 + seedOffset, 3.6, 2.2);
  const brickWingMap = createBrickTexture(9127 + seedOffset, 1.8, 1.8);
  const mintFasciaMap = createMintFasciaTexture(9203 + seedOffset);
  const concreteRoofMap = createUnfinishedConcreteRoofTexture(9307 + seedOffset);
  const awningMap = createPaleCorrugatedAwningTexture(9403 + seedOffset);

  return {
    brickSide: new THREE.MeshStandardMaterial({
      map: brickSideMap,
      bumpMap: brickSideMap,
      bumpScale: 0.018,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.38,
    }),
    brickBack: new THREE.MeshStandardMaterial({
      map: brickBackMap,
      bumpMap: brickBackMap,
      bumpScale: 0.018,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.38,
    }),
    brickWing: new THREE.MeshStandardMaterial({
      map: brickWingMap,
      bumpMap: brickWingMap,
      bumpScale: 0.018,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.36,
    }),
    mintFascia: new THREE.MeshStandardMaterial({
      map: mintFasciaMap,
      bumpMap: mintFasciaMap,
      bumpScale: 0.011,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.38,
    }),
    concreteRoof: new THREE.MeshStandardMaterial({
      map: concreteRoofMap,
      bumpMap: concreteRoofMap,
      bumpScale: 0.014,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.36,
    }),
    concreteEdge: new THREE.MeshStandardMaterial({
      color: 0xa8a194,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.36,
    }),
    plinth: new THREE.MeshStandardMaterial({
      color: 0x5a5248,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.42,
    }),
    awningSheet: new THREE.MeshStandardMaterial({
      map: awningMap,
      bumpMap: awningMap,
      bumpScale: 0.03,
      roughness: 0.36,
      metalness: 0.62,
      envMapIntensity: 1.42,
    }),
    steelPipe: new THREE.MeshStandardMaterial({
      color: 0x626970,
      roughness: 0.30,
      metalness: 0.86,
      envMapIntensity: 1.45,
    }),
    darkIron: new THREE.MeshStandardMaterial({
      color: 0x262423,
      roughness: 0.42,
      metalness: 0.78,
      envMapIntensity: 0.95,
    }),
  };
}

function putBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Adds the unified rustic masonry shell, flat unfinished light concrete roof,
 * faded mint/cream plaster front fascia, and sunbleached pale corrugated
 * sheet lean-to awning for one 6.30 m bay (local x in [-3.15, +3.15]).
 */
export function buildUnifiedShopShell(
  parent: THREE.Group,
  mats: ShopExteriorMats,
  opts: {
    floorY: number;
    sideWallThick: number;
    includeFrontPoles?: boolean;
    includeSideBrackets?: boolean;
    includeLintelPier?: boolean;
  },
): void {
  const { floorY, sideWallThick } = opts;
  const wallH = SHOP_WALL_TOP_Y - floorY;
  const wallCenterY = floorY + wallH * 0.5;
  const sideDepth = SHOP_FRONT_WALL_Z - SHOP_BACK_Z; // 2.96
  const sideCenterZ = (SHOP_FRONT_WALL_Z + SHOP_BACK_Z) * 0.5; // -0.52

  // 1. Rear exposed red brick wall (outer face z = -2.00)
  putBox(parent, SHOP_W, wallH, 0.2, 0, wallCenterY, SHOP_BACK_Z + 0.1, mats.brickBack);

  // 2. Exposed red brick side walls (outer faces x = +-3.15)
  for (const s of [-1, 1] as const) {
    const wallX = s * (SHOP_HALF_W - sideWallThick * 0.5);
    putBox(parent, sideWallThick, wallH, sideDepth, wallX, wallCenterY, sideCenterZ, mats.brickSide);

    // Subtle concrete/damp plinth skirt at base of outer side walls (strictly within +-3.15)
    putBox(
      parent,
      sideWallThick + 0.012,
      0.34,
      sideDepth + 0.03,
      wallX - s * 0.006,
      0.17,
      sideCenterZ,
      mats.plinth,
    );

    // Narrow front brick corner pilaster wrapping slightly under the mint fascia
    if (opts.includeLintelPier !== false) {
      putBox(
        parent,
        sideWallThick,
        SHOP_FASCIA_BOTTOM_Y - floorY,
        0.16,
        wallX,
        floorY + (SHOP_FASCIA_BOTTOM_Y - floorY) * 0.5,
        SHOP_FRONT_WALL_Z + 0.01,
        mats.brickSide,
      );
    }
  }

  // Rear concrete damp plinth base
  putBox(parent, SHOP_W, 0.34, 0.24, 0, 0.17, SHOP_BACK_Z + 0.08, mats.plinth);

  // 3. Flat unfinished light concrete roof slab + modest perimeter curb lip
  const roofDepth = 3.08; // z in [-2.06, +1.02]
  const roofCenterZ = -0.52;
  putBox(
    parent,
    SHOP_W,
    SHOP_ROOF_THICK,
    roofDepth,
    0,
    SHOP_WALL_TOP_Y + SHOP_ROOF_THICK * 0.5,
    roofCenterZ,
    mats.concreteRoof,
  );
  // Subtle concrete edge coping along rear & side edges (top y = 3.52, matches fascia)
  putBox(parent, SHOP_W, 0.12, 0.14, 0, SHOP_ROOF_TOP_Y + 0.06, SHOP_BACK_Z + 0.01, mats.concreteEdge);
  for (const s of [-1, 1] as const) {
    putBox(
      parent,
      0.14,
      0.12,
      roofDepth - 0.14,
      s * (SHOP_HALF_W - 0.07),
      SHOP_ROOF_TOP_Y + 0.06,
      roofCenterZ + 0.07,
      mats.concreteEdge,
    );
  }

  // 4. Faded mint/cream plaster front fascia band across full 6.30 m width
  const fasciaH = SHOP_FASCIA_TOP_Y - SHOP_FASCIA_BOTTOM_Y; // 0.96
  putBox(
    parent,
    SHOP_W,
    fasciaH,
    SHOP_FASCIA_DEPTH,
    0,
    SHOP_FASCIA_BOTTOM_Y + fasciaH * 0.5,
    SHOP_FASCIA_Z,
    mats.mintFascia,
  );
  // Subtle unfinished concrete drip coping along top of fascia
  putBox(
    parent,
    SHOP_W,
    0.055,
    SHOP_FASCIA_DEPTH + 0.06,
    0,
    SHOP_FASCIA_TOP_Y + 0.025,
    SHOP_FASCIA_Z + 0.02,
    mats.concreteEdge,
  );
  // Thin lower concrete lintel edge right above the lean-to awning rear lip
  putBox(
    parent,
    SHOP_W,
    0.05,
    SHOP_FASCIA_DEPTH + 0.04,
    0,
    SHOP_FASCIA_BOTTOM_Y - 0.01,
    SHOP_FASCIA_Z + 0.02,
    mats.concreteEdge,
  );

  // Subtle warm evening fascia coping strip accent (tucked inside coping lip, behind sign Z)
  const fasciaGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd2a6,
    emissive: 0xff9f52,
    emissiveIntensity: 0.48,
    roughness: 0.22,
    metalness: 0.08,
  });
  putBox(
    parent,
    SHOP_W - 0.28,
    0.02,
    0.016,
    0,
    SHOP_FASCIA_TOP_Y - 0.012,
    SHOP_FASCIA_FACE_Z + 0.008,
    fasciaGlowMat,
    false,
    false,
  );

  // 5. Connected sunbleached pale corrugated sheet lean-to awning facing road (+Z)
  const dz = SHOP_AWNING_FRONT_Z - SHOP_AWNING_BACK_Z; // 1.08
  const dy = SHOP_AWNING_BACK_Y - SHOP_AWNING_FRONT_Y; // 0.26
  const slopeLen = Math.hypot(dz, dy); // ~1.111
  const slopeAngle = Math.atan2(dy, dz); // ~0.236 rad
  const awningMidZ = (SHOP_AWNING_BACK_Z + SHOP_AWNING_FRONT_Z) * 0.5;
  const awningMidY = (SHOP_AWNING_BACK_Y + SHOP_AWNING_FRONT_Y) * 0.5;

  const sheet = putBox(
    parent,
    SHOP_W,
    0.036,
    slopeLen,
    0,
    awningMidY + 0.02,
    awningMidZ,
    mats.awningSheet,
  );
  sheet.rotation.x = slopeAngle;

  // Front pale drip lip / angle-iron trim
  putBox(
    parent,
    SHOP_W,
    0.065,
    0.026,
    0,
    SHOP_AWNING_FRONT_Y - 0.008,
    SHOP_AWNING_FRONT_Z + 0.005,
    mats.concreteEdge,
  );

  // Slim warm under-awning tube accent tucked beneath rear slope for evening storefront glow
  const underAwningGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4c4,
    emissive: 0xffb36b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.05,
  });
  putBox(
    parent,
    SHOP_W - 0.52,
    0.022,
    0.032,
    0,
    SHOP_AWNING_BACK_Y - 0.048,
    SHOP_AWNING_BACK_Z + 0.12,
    underAwningGlowMat,
    false,
    false,
  );

  // Slim steel purlins underneath the corrugated sheet
  for (const frac of [0.16, 0.52, 0.88] as const) {
    const pz = SHOP_AWNING_BACK_Z + dz * frac;
    const py = SHOP_AWNING_BACK_Y - dy * frac - 0.018;
    putBox(parent, SHOP_W - 0.08, 0.038, 0.038, 0, py, pz, mats.darkIron, false, false);
  }

  // Rafter bars along awning slope at outer edges & mid-span
  for (const rx of [-2.98, 0, 2.98] as const) {
    const rafter = putBox(parent, 0.036, 0.044, slopeLen - 0.04, rx, awningMidY - 0.018, awningMidZ, mats.darkIron, false, false);
    rafter.rotation.x = slopeAngle;
  }

  // Optional diagonal side braces anchored to outer brick pilasters
  if (opts.includeSideBrackets) {
    for (const s of [-1, 1] as const) {
      const brace = putBox(parent, 0.036, 0.04, 1.12, s * 2.96, 2.26, 1.44, mats.steelPipe);
      brace.rotation.x = -0.42;
    }
  }

  // Optional slim corner steel support poles (strictly at outer edges x = +-3.04)
  if (opts.includeFrontPoles) {
    const poleH = SHOP_AWNING_FRONT_Y - floorY - 0.02;
    const poleGeo = new THREE.CylinderGeometry(0.026, 0.028, poleH, 8);
    for (const s of [-1, 1] as const) {
      const pole = new THREE.Mesh(poleGeo, mats.steelPipe);
      pole.position.set(s * 3.04, floorY + poleH * 0.5, SHOP_AWNING_FRONT_Z - 0.07);
      pole.castShadow = true;
      pole.receiveShadow = true;
      parent.add(pole);
    }
  }
}

/**
 * Adds the modest L-shaped exposed red-brick rear extension behind tapri only
 * (extending toward local -Z from the outer gate-side half of tapri, x in [+0.35, +3.15]).
 */
export function buildTapriRearExtension(
  parent: THREE.Group,
  mats: ShopExteriorMats,
): void {
  const xMin = 0.35;
  const xMax = SHOP_HALF_W; // +3.15
  const w = xMax - xMin; // 2.80
  const cx = (xMin + xMax) * 0.5; // +1.75
  const zBack = -4.15;
  const zFront = SHOP_BACK_Z + 0.04; // slight tuck into rear wall for seamless joint
  const d = zFront - zBack; // 2.19
  const cz = (zBack + zFront) * 0.5; // -3.055
  const wallH = 2.66; // intentionally modest (lower than main shop 3.40 roof!)

  // Solid brick extension room shell (exposed red brick on outer faces)
  putBox(parent, w, wallH, d, cx, wallH * 0.5, cz, mats.brickWing);

  // Damp concrete plinth around rear extension base (strictly <= xMax)
  putBox(parent, w + 0.04, 0.28, d + 0.06, cx - 0.02, 0.14, cz - 0.01, mats.plinth);

  // Flat unfinished light concrete roof slab + low concrete coping rim
  const roofH = 0.14;
  putBox(parent, w + 0.08, roofH, d + 0.1, cx - 0.04, wallH + roofH * 0.5, cz - 0.02, mats.concreteRoof);
  putBox(parent, w + 0.06, 0.11, 0.12, cx - 0.03, wallH + roofH + 0.055, zBack + 0.01, mats.concreteEdge);
  putBox(parent, 0.12, 0.11, d + 0.06, xMin + 0.01, wallH + roofH + 0.055, cz - 0.02, mats.concreteEdge);
  putBox(parent, 0.12, 0.11, d + 0.06, xMax - 0.06, wallH + roofH + 0.055, cz - 0.02, mats.concreteEdge);

  // Modest recessed utility door + concrete lintel on the courtyard-facing (-X) side wall
  putBox(parent, 0.06, 1.88, 0.86, xMin - 0.01, 0.96, cz + 0.15, mats.darkIron, false, true);
  putBox(parent, 0.1, 0.12, 1.06, xMin - 0.02, 1.96, cz + 0.15, mats.concreteEdge);

  // Small concrete vent/louver opening + lintel on rear (-Z) face
  putBox(parent, 0.68, 0.42, 0.05, cx + 0.25, 1.96, zBack - 0.01, mats.darkIron, false, false);
  putBox(parent, 0.84, 0.1, 0.1, cx + 0.25, 2.22, zBack - 0.02, mats.concreteEdge);
}
