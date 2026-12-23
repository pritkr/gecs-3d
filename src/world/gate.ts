import * as THREE from 'three';
import { mergeStaticGroup } from './batch';

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TextureTriple {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

interface GateMaterials {
  wallIvory: THREE.MeshStandardMaterial;
  flatIvory: THREE.MeshStandardMaterial;
  roofWhite: THREE.MeshStandardMaterial;
  roofDeckLeft: THREE.MeshStandardMaterial;
  roofDeckRight: THREE.MeshStandardMaterial;
  redBand: THREE.MeshStandardMaterial;
  copingStone: THREE.MeshStandardMaterial;
  plinthStone: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  walkway: THREE.MeshStandardMaterial;
  gateMaroon: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  concretePole: THREE.MeshStandardMaterial;
  doorWood: THREE.MeshStandardMaterial;
  windowCavity: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  meterPanel: THREE.MeshStandardMaterial;
  sign: THREE.MeshStandardMaterial;
  noticeBlue: THREE.MeshStandardMaterial;
  securityPlate: THREE.MeshStandardMaterial;
  gateBrass: THREE.MeshStandardMaterial;
  globe: THREE.MeshStandardMaterial;
  insulator: THREE.MeshStandardMaterial;
  drainPipe: THREE.MeshStandardMaterial;
  dampGuard: THREE.MeshStandardMaterial;
  windowInterior: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
}

interface GateSharedGeoms {
  brassOrbSmall: THREE.SphereGeometry;
  spearTipTall: THREE.CylinderGeometry;
  spearTipShort: THREE.CylinderGeometry;
  spearCollar: THREE.CylinderGeometry;
  railCollar: THREE.BoxGeometry;
}

type Pt2 = readonly [number, number]; // [x, z] in gate-local meters

function makeCanvas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  return canvas;
}

function canvasToTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = 8;
  return tex;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  isColor = true,
): THREE.CanvasTexture {
  return canvasToTexture(
    makeCanvas(width, height, draw),
    isColor,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping,
  );
}

/**
 * Paired warm ivory lime-washed concrete plaster textures:
 * bottom edge carries restrained dust/splash darkening, top under frieze carries subtle streaks.
 */
function createIvoryWallTextures(): TextureTriple {
  const rand = createRng(8101);
  const size = 256;
  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0.0, '#cfc5b2');
    baseGrad.addColorStop(0.10, '#dfd7c5');
    baseGrad.addColorStop(0.24, '#e6dfd0');
    baseGrad.addColorStop(0.72, '#e4dccb');
    baseGrad.addColorStop(0.89, '#cfc4af');
    baseGrad.addColorStop(1.0, '#b3a68e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 56; i += 1) {
      const lighter = rand() > 0.46;
      ctx.fillStyle = lighter ? 'rgba(252, 247, 238, 0.16)' : 'rgba(148, 136, 118, 0.14)';
      ctx.beginPath();
      ctx.ellipse(
        rand() * w,
        rand() * h,
        18 + rand() * 46,
        9 + rand() * 24,
        (rand() - 0.5) * 0.45,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    for (let i = 0; i < 5200; i += 1) {
      const d = Math.round((rand() - 0.5) * 24);
      const r = 224 + d;
      ctx.fillStyle = `rgba(${r}, ${r - 7}, ${r - 20}, 0.26)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), rand() > 0.68 ? 2 : 1, 1);
    }

    // Subtle rain runoff streaks descending from roof/frieze overhang
    for (let i = 0; i < 34; i += 1) {
      const sx = rand() * w;
      const len = 22 + rand() * 78;
      const sg = ctx.createLinearGradient(0, 0, 0, len);
      sg.addColorStop(0, `rgba(98, 86, 70, ${0.12 + rand() * 0.10})`);
      sg.addColorStop(1, 'rgba(98, 86, 70, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, 0, 1.5 + rand() * 5.0, len);
    }

    // Subtle damp/splash weathering climbing from the plinth line
    for (let i = 0; i < 40; i += 1) {
      const bx = rand() * w;
      const bh = 20 + rand() * 56;
      const bg = ctx.createLinearGradient(0, h, 0, h - bh);
      bg.addColorStop(0, `rgba(88, 76, 60, ${0.16 + rand() * 0.12})`);
      bg.addColorStop(1, 'rgba(88, 76, 60, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(bx, h - bh, 6 + rand() * 20, bh);
    }
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i += 1) {
      const v = rand() > 0.5 ? 142 : 114;
      ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 16 + rand() * 34, 8 + rand() * 18, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 6200; i += 1) {
      const v = Math.floor(100 + rand() * 58);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), rand() > 0.62 ? 2 : 1, 1);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    const rg = ctx.createLinearGradient(0, 0, 0, h);
    rg.addColorStop(0.0, '#f4f4f4');
    rg.addColorStop(0.20, '#e6e6e6');
    rg.addColorStop(0.72, '#e8e8e8');
    rg.addColorStop(1.0, '#fafafa');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i += 1) {
      const v = Math.floor(218 + rand() * 36);
      ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bumpMap: canvasToTexture(bumpCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: canvasToTexture(roughCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

/**
 * Tileable flat concrete/plaster texture tinted smoothly by base Hex.
 */
function createFlatPlasterTextures(seed: number, baseHex: string, speckStrength = 16, grime = 0.08): TextureTriple {
  const rand = createRng(seed);
  const size = 256;
  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i += 1) {
      const light = rand() > 0.48;
      ctx.fillStyle = light
        ? `rgba(${Math.min(255, br + 16)},${Math.min(255, bg + 15)},${Math.min(255, bb + 14)},${grime * 1.1})`
        : `rgba(${Math.max(0, br - 36)},${Math.max(0, bg - 34)},${Math.max(0, bb - 32)},${grime * 1.1})`;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 18 + rand() * 44, 12 + rand() * 30, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3800; i += 1) {
      const d = Math.round((rand() - 0.5) * speckStrength);
      ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, br + d))},${Math.max(0, Math.min(255, bg + d))},${Math.max(0, Math.min(255, bb + d))},0.24)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3800; i += 1) {
      const v = Math.floor(110 + rand() * 36);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#efefef';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i += 1) {
      const v = Math.floor(220 + rand() * 34);
      ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true),
    bumpMap: canvasToTexture(bumpCanvas, false),
    roughnessMap: canvasToTexture(roughCanvas, false),
  };
}

/**
 * Weathered concrete flat-roof deck texture (matching bright white left roof & weathered right roof in drone photos).
 */
function createRoofDeckTextures(seed: number, baseHex: string, patchHex: string, patchAlpha: number): TextureTriple {
  const rand = createRng(seed);
  const size = 256;
  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle rain-stain patches toward drains/corners
    for (let i = 0; i < 34; i += 1) {
      ctx.fillStyle = patchHex;
      ctx.globalAlpha = (0.35 + rand() * 0.65) * patchAlpha;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 18 + rand() * 52, 14 + rand() * 44, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fine concrete grit
    for (let i = 0; i < 4200; i += 1) {
      const dark = rand() > 0.5;
      ctx.fillStyle = dark ? 'rgba(92,86,78,0.14)' : 'rgba(248,246,242,0.14)';
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i += 1) {
      const v = Math.floor(104 + rand() * 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i += 1) {
      const v = Math.floor(210 + rand() * 42);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true),
    bumpMap: canvasToTexture(bumpCanvas, false),
    roughnessMap: canvasToTexture(roughCanvas, false),
  };
}

/**
 * Dressed sandstone/concrete coping texture with subtle ashlar joints.
 */
function createStoneCopingTextures(): TextureTriple {
  const rand = createRng(8263);
  const size = 256;
  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#cec3ae';
    ctx.fillRect(0, 0, w, h);
    const slabs = 4;
    const sw = w / slabs;
    for (let i = 0; i < slabs; i += 1) {
      const tint = Math.round((rand() - 0.5) * 18);
      ctx.fillStyle = `rgba(${206 + tint}, ${196 + tint}, ${176 + tint}, 0.62)`;
      ctx.fillRect(i * sw + 2, 0, sw - 4, h);
      // Subtle weathered bevel highlight & recessed mortar seam
      ctx.fillStyle = 'rgba(238, 231, 218, 0.24)';
      ctx.fillRect(i * sw + 2, 0, 2, h);
      ctx.fillStyle = 'rgba(84, 76, 64, 0.52)';
      ctx.fillRect(i * sw, 0, 2, h);
      // Faint moisture/dust halo around slab joint
      const jg = ctx.createLinearGradient(i * sw, 0, i * sw + 12, 0);
      jg.addColorStop(0, 'rgba(92, 82, 68, 0.16)');
      jg.addColorStop(1, 'rgba(92, 82, 68, 0)');
      ctx.fillStyle = jg;
      ctx.fillRect(i * sw, 0, 12, h);
    }
    for (let i = 0; i < 4400; i += 1) {
      const d = Math.round((rand() - 0.5) * 30);
      const c = 198 + d;
      ctx.fillStyle = `rgba(${c}, ${c - 9}, ${c - 22}, 0.26)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), rand() > 0.62 ? 2 : 1, 1);
    }
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = '#383838';
      ctx.fillRect((w / 4) * i, 0, 2, h);
      ctx.fillStyle = '#a2a2a2';
      ctx.fillRect((w / 4) * i + 2, 0, 2, h);
    }
    for (let i = 0; i < 4000; i += 1) {
      const v = Math.floor(102 + rand() * 56);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = '#f8f8f8';
      ctx.fillRect((w / 4) * i, 0, 4, h);
    }
    for (let i = 0; i < 2200; i += 1) {
      const v = Math.floor(214 + rand() * 40);
      ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true),
    bumpMap: canvasToTexture(bumpCanvas, false),
    roughnessMap: canvasToTexture(roughCanvas, false),
  };
}

/**
 * Weathered concrete/masonry plinth texture.
 */
function createPlinthStoneTextures(): TextureTriple {
  const rand = createRng(8317);
  const size = 256;
  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#968b7a');
    grad.addColorStop(0.45, '#807565');
    grad.addColorStop(0.80, '#62594a');
    grad.addColorStop(1.0, '#423b31');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const rows = 2;
    const rh = h / rows;
    for (let r = 0; r < rows; r += 1) {
      const offset = r % 2 === 0 ? 0 : 42;
      // Subtle block-to-block stone variation
      for (let bx = offset - 84; bx < w; bx += 84) {
        const tint = Math.round((rand() - 0.5) * 18);
        ctx.fillStyle = `rgba(${132 + tint}, ${123 + tint}, ${108 + tint}, 0.22)`;
        ctx.fillRect(bx + 2, r * rh + 2, 80, rh - 4);
      }
      ctx.fillStyle = 'rgba(48, 43, 36, 0.48)';
      ctx.fillRect(0, r * rh, w, 3);
      for (let bx = offset; bx < w; bx += 84) {
        ctx.fillRect(bx, r * rh, 3, rh);
      }
    }
    // Subtle ground splash & damp patches near base
    for (let i = 0; i < 36; i += 1) {
      const bh = 28 + rand() * 72;
      const dg = ctx.createLinearGradient(0, h, 0, h - bh);
      dg.addColorStop(0, `rgba(48, 44, 34, ${0.18 + rand() * 0.14})`);
      dg.addColorStop(1, 'rgba(48, 44, 34, 0)');
      ctx.fillStyle = dg;
      ctx.fillRect(rand() * w, h - bh, 10 + rand() * 26, bh);
    }
    // Fine mineral grit & subtle efflorescence flecks
    for (let i = 0; i < 4600; i += 1) {
      const d = Math.round((rand() - 0.5) * 34);
      const c = 128 + d;
      ctx.fillStyle = `rgba(${c}, ${c - 8}, ${c - 18}, 0.28)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, w, h);
    const rows = 2;
    const rh = h / rows;
    for (let r = 0; r < rows; r += 1) {
      const offset = r % 2 === 0 ? 0 : 42;
      ctx.fillStyle = '#3c3c3c';
      ctx.fillRect(0, r * rh, w, 3);
      for (let bx = offset; bx < w; bx += 84) {
        ctx.fillRect(bx, r * rh, 3, rh);
      }
    }
    for (let i = 0; i < 4400; i += 1) {
      const v = Math.floor(96 + rand() * 64);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    const rg = ctx.createLinearGradient(0, 0, 0, h);
    rg.addColorStop(0.0, '#ededed');
    rg.addColorStop(0.62, '#e2e2e2');
    rg.addColorStop(0.84, '#c4c4c4');
    rg.addColorStop(1.0, '#a6a6a6');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i += 1) {
      const v = Math.floor(196 + rand() * 56);
      ctx.fillStyle = `rgba(${v},${v},${v},0.36)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bumpMap: canvasToTexture(bumpCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: canvasToTexture(roughCanvas, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

/**
 * Dusky terracotta-red architectural band paint (matches GEC Sheikhpura gate bands & pilasters).
 */
function createRedBandTextures(): TextureTriple {
  return createFlatPlasterTextures(8429, '#984c40', 22, 0.12);
}

/**
 * Painted steel enamel for the deep maroon double gates & pedestrian gate.
 */
function createMaroonSteelTextures(): TextureTriple {
  const rand = createRng(8513);
  const size = 256;
  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#65201b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 48, 38, 0.11)' : 'rgba(42, 12, 10, 0.13)';
      ctx.fillRect(rand() * w, 0, 2 + rand() * 4, h);
    }
    for (let i = 0; i < 1800; i += 1) {
      const d = Math.round((rand() - 0.5) * 16);
      ctx.fillStyle = `rgba(${101 + d}, ${32 + Math.round(d * 0.4)}, ${27 + Math.round(d * 0.4)}, 0.24)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i += 1) {
      const v = Math.floor(114 + rand() * 26);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, 0, 2, h);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i += 1) {
      const v = Math.floor(182 + rand() * 68);
      ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
      ctx.fillRect(rand() * w, 0, 2 + rand() * 3, h);
    }
    for (let i = 0; i < 1600; i += 1) {
      const v = Math.floor(186 + rand() * 62);
      ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 3, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true),
    bumpMap: canvasToTexture(bumpCanvas, false),
    roughnessMap: canvasToTexture(roughCanvas, false),
  };
}

function createRoadApronTextures(): TextureTriple {
  const rand = createRng(8219);
  const size = 512;
  const colorCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#c4baa4';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 65; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(218, 210, 192, 0.14)' : 'rgba(154, 144, 126, 0.12)';
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 24 + rand() * 54, 18 + rand() * 44, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 8500; i += 1) {
      const d = Math.round((rand() - 0.5) * 26);
      const c = 192 + d;
      ctx.fillStyle = `rgba(${c}, ${c - 8}, ${c - 22}, 0.24)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), rand() > 0.7 ? 2 : 1, 2);
    }

    // Subtle tire wear tracks crossing Z
    for (const [cx, span] of [[0.24, 0.16], [0.64, 0.16]] as const) {
      const tg = ctx.createLinearGradient(w * cx, 0, w * (cx + span), 0);
      tg.addColorStop(0, 'rgba(118, 108, 90, 0)');
      tg.addColorStop(0.5, 'rgba(116, 106, 88, 0.11)');
      tg.addColorStop(1, 'rgba(118, 108, 90, 0)');
      ctx.fillStyle = tg;
      ctx.fillRect(w * cx, 0, w * span, h);
    }

    // Subtle concrete apron expansion joints
    ctx.fillStyle = 'rgba(114, 105, 90, 0.26)';
    ctx.fillRect(0, Math.floor(h * 0.34), w, 2);
    ctx.fillRect(0, Math.floor(h * 0.68), w, 2);
    ctx.fillRect(Math.floor(w * 0.52), 0, 2, h);

    // Painted subtle white stop stripe on outer approach side (+Z => bottom of canvas)
    ctx.fillStyle = 'rgba(238, 234, 224, 0.42)';
    ctx.fillRect(w * 0.08, h * 0.86, w * 0.84, 5);
  });

  const bumpCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#848484';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 7200; i += 1) {
      const v = Math.floor(108 + rand() * 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 1);
    }
  });

  const roughCanvas = makeCanvas(size, size, (ctx, w, h) => {
    ctx.fillStyle = '#ededed';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2800; i += 1) {
      const v = Math.floor(215 + rand() * 38);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }
  });

  return {
    map: canvasToTexture(colorCanvas, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    bumpMap: canvasToTexture(bumpCanvas, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
    roughnessMap: canvasToTexture(roughCanvas, false, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping),
  };
}

function createCollegeMonumentSignTexture(): THREE.CanvasTexture {
  const rand = createRng(8623);
  return makeCanvasTexture(1024, 340, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#6e231c');
    bg.addColorStop(0.45, '#5f1c17');
    bg.addColorStop(1.0, '#4a1410');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle enameled sheen band across the upper face
    const sheen = ctx.createLinearGradient(0, 0, w * 0.4, h);
    sheen.addColorStop(0.0, 'rgba(255, 240, 214, 0.08)');
    sheen.addColorStop(0.45, 'rgba(255, 240, 214, 0.02)');
    sheen.addColorStop(1.0, 'rgba(0, 0, 0, 0.08)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 2000; i += 1) {
      const a = 0.03 + rand() * 0.04;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,240,220,${a})` : `rgba(28,8,6,${a})`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), 2, 2);
    }

    ctx.strokeStyle = '#dfbe74';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    ctx.strokeStyle = '#f3ebd8';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    ctx.fillStyle = '#faf5e8';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOVERNMENT', w / 2, 102);
    ctx.fillText('ENGINEERING COLLEGE', w / 2, 174);

    ctx.fillStyle = '#edd086';
    ctx.font = 'bold 50px sans-serif';
    ctx.fillText('SHEIKHPURA', w / 2, 248);
  });
}

function createBlueNoticeTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 300, (ctx, w, h) => {
    ctx.fillStyle = '#f2f0ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2d579a';
    ctx.fillRect(10, 10, w - 20, h * 0.60);
    ctx.strokeStyle = '#1f3f72';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#eef4ff';
    ctx.fillRect(36, 42, w - 72, 16);
    ctx.fillRect(52, 76, w - 104, 12);
    ctx.fillRect(42, 106, w - 84, 10);
    ctx.fillRect(62, 132, w - 124, 10);

    ctx.fillStyle = '#334866';
    ctx.fillRect(34, 212, w - 68, 12);
    ctx.fillRect(46, 238, w - 92, 10);
    ctx.fillRect(58, 260, w - 116, 8);
  });
}

function createSecurityPlateTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 80, (ctx, w, h) => {
    ctx.fillStyle = '#6f2722';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e7ddc8';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#f4eee0';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SECURITY', w / 2, h / 2 + 2);
  });
}

function createWindowInteriorTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 96, (ctx, w, h) => {
    // Soft warm dim interior backing suggesting a subtly lit guard desk inside
    const grad = ctx.createRadialGradient(w * 0.52, h * 0.42, 4, w * 0.5, h * 0.5, w * 0.72);
    grad.addColorStop(0.0, '#6a5337');
    grad.addColorStop(0.45, '#3b2e21');
    grad.addColorStop(0.85, '#1e1915');
    grad.addColorStop(1.0, '#12100e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle interior horizontal shelf/ledge shadow silhouette near lower third
    ctx.fillStyle = 'rgba(14, 12, 10, 0.45)';
    ctx.fillRect(0, Math.floor(h * 0.72), w, Math.floor(h * 0.28));

    // Faint vertical interior blind/curtain folds at outer edges
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : w - 18;
      const cg = ctx.createLinearGradient(x0, 0, side === 0 ? 18 : w, 0);
      cg.addColorStop(side === 0 ? 0 : 1, 'rgba(16, 13, 10, 0.55)');
      cg.addColorStop(side === 0 ? 1 : 0, 'rgba(16, 13, 10, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(x0, 0, 18, h);
    }
  });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const steps = 16;
    for (let i = 0; i < steps; i += 1) {
      const t = i / (steps - 1);
      const pad = t * 28;
      const radius = 14 + (1 - t) * 18;
      const alpha = (1 - t) * (1 - t) * 0.14;
      ctx.fillStyle = `rgba(22, 18, 14, ${alpha.toFixed(4)})`;
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, radius);
      ctx.fill();
    }
  });
}

function createScaledBoxGeometry(w: number, h: number, d: number, tileSize = 1.6): THREE.BoxGeometry {
  const geom = new THREE.BoxGeometry(w, h, d);
  const uv = geom.getAttribute('uv');
  const dims: readonly [number, number][] = [
    [d / tileSize, h / tileSize],
    [d / tileSize, h / tileSize],
    [w / tileSize, d / tileSize],
    [w / tileSize, d / tileSize],
    [w / tileSize, h / tileSize],
    [w / tileSize, h / tileSize],
  ];
  for (let face = 0; face < 6; face += 1) {
    const [su, sv] = dims[face]!;
    for (let v = 0; v < 4; v += 1) {
      const idx = face * 4 + v;
      uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
    }
  }
  uv.needsUpdate = true;
  return geom;
}

function createVerticalWallBox(w: number, h: number, d: number, tileU = 2.0): THREE.BoxGeometry {
  const geom = new THREE.BoxGeometry(w, h, d);
  const uv = geom.getAttribute('uv');
  const dims: readonly [number, number][] = [
    [d / tileU, 1],
    [d / tileU, 1],
    [w / tileU, 0],
    [w / tileU, 0],
    [w / tileU, 1],
    [w / tileU, 1],
  ];
  for (let face = 0; face < 6; face += 1) {
    const [su, sv] = dims[face]!;
    for (let v = 0; v < 4; v += 1) {
      const idx = face * 4 + v;
      uv.setXY(idx, uv.getX(idx) * su, sv === 0 ? 0.55 : uv.getY(idx));
    }
  }
  uv.needsUpdate = true;
  return geom;
}

/**
 * Extrudes a 2D [x, z] polygon vertically from yBottom to yTop cleanly with mitered corners.
 */
function addPolygonPrism(
  parent: THREE.Object3D,
  pts: readonly Pt2[],
  yBottom: number,
  yTop: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  uvScale = 1.6,
): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: yTop - yBottom,
    bevelEnabled: false,
  });
  geom.rotateX(-Math.PI * 0.5);
  geom.translate(0, yBottom, 0);
  geom.computeVertexNormals();

  // World-space box-ish UV rescaling so textures stay meter-proportional
  const pos = geom.getAttribute('position');
  const norm = geom.getAttribute('normal');
  const uv = geom.getAttribute('uv');
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny > 0.6) {
      uv.setXY(i, x / uvScale, z / uvScale);
    } else if (nx > 0.6) {
      uv.setXY(i, z / uvScale, (y - yBottom) / Math.max(0.2, yTop - yBottom));
    } else {
      uv.setXY(i, x / uvScale, (y - yBottom) / Math.max(0.2, yTop - yBottom));
    }
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  geom.clearGroups();
  parent.add(mesh);
  return mesh;
}

function addMesh(
  parent: THREE.Object3D,
  geom: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  geom.clearGroups();
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function addBox(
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
  tileSize?: number,
): THREE.Mesh {
  const geom = tileSize ? createScaledBoxGeometry(w, h, d, tileSize) : new THREE.BoxGeometry(w, h, d);
  return addMesh(parent, geom, x, y, z, mat, castShadow, receiveShadow);
}

function addWallBox(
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
  tileU = 2.0,
): THREE.Mesh {
  return addMesh(parent, createVerticalWallBox(w, h, d, tileU), x, y, z, mat, castShadow, receiveShadow);
}

function addCylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  h: number,
  radialSegments: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  return addMesh(
    parent,
    new THREE.CylinderGeometry(rTop, rBottom, h, radialSegments),
    x,
    y,
    z,
    mat,
    castShadow,
    receiveShadow,
  );
}

function addContactShadow(
  parent: THREE.Object3D,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  rotY = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.rotation.z = -rotY;
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a vertical wall segment or trim band centered along the horizontal edge (x1,z1) -> (x2,z2),
 * optionally offset outward along the edge's right-hand normal (`+Z` when traveling `+X`).
 */
function addEdgeBand(
  parent: THREE.Object3D,
  p1: Pt2,
  p2: Pt2,
  yBottom: number,
  yTop: number,
  thickness: number,
  outwardOffset: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  verticalUv = false,
): THREE.Mesh {
  const dx = p2[0] - p1[0];
  const dz = p2[1] - p1[1];
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  // Outward normal facing +Z when moving from -X to +X
  const nx = -dz / len;
  const nz = dx / len;
  const cx = (p1[0] + p2[0]) * 0.5 + nx * outwardOffset;
  const cz = (p1[1] + p2[1]) * 0.5 + nz * outwardOffset;
  const h = yTop - yBottom;
  const geom = verticalUv
    ? createVerticalWallBox(len, h, thickness, 2.0)
    : createScaledBoxGeometry(len, h, thickness, 1.6);
  const mesh = addMesh(parent, geom, cx, yBottom + h * 0.5, cz, mat, castShadow, receiveShadow);
  mesh.rotation.y = -angle;
  return mesh;
}

/**
 * Offsets a simple polygon in [x, z] (CCW in shape space) by `offset` meters (+ outward, - inward).
 */
function offsetPolygon(pts: readonly Pt2[], offset: number): Pt2[] {
  const n = pts.length;
  const out: Pt2[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i + n - 1) % n]!;
    const curr = pts[i]!;
    const next = pts[(i + 1) % n]!;
    const d1x = curr[0] - prev[0];
    const d1z = curr[1] - prev[1];
    const l1 = Math.hypot(d1x, d1z) || 1;
    const u1x = d1x / l1;
    const u1z = d1z / l1;
    const n1x = -u1z;
    const n1z = u1x;

    const d2x = next[0] - curr[0];
    const d2z = next[1] - curr[1];
    const l2 = Math.hypot(d2x, d2z) || 1;
    const u2x = d2x / l2;
    const u2z = d2z / l2;
    const n2x = -u2z;
    const n2z = u2x;

    const a1x = curr[0] + n1x * offset;
    const a1z = curr[1] + n1z * offset;
    const a2x = curr[0] + n2x * offset;
    const a2z = curr[1] + n2z * offset;
    const denom = u1x * u2z - u1z * u2x;
    if (Math.abs(denom) < 1e-6) {
      out.push([a1x, a1z]);
    } else {
      const t = ((a2x - a1x) * u2z - (a2z - a1z) * u2x) / denom;
      out.push([a1x + u1x * t, a1z + u1z * t]);
    }
  }
  return out;
}

/**
 * Extrudes a seamless mitered hollow polygon ring (zero overlapping corner Z-fighting).
 */
function addHollowPolygonRing(
  parent: THREE.Object3D,
  outerPts: readonly Pt2[],
  innerPts: readonly Pt2[],
  yBottom: number,
  yTop: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  uvScale = 1.6,
): THREE.Mesh {
  const shape = new THREE.Shape();
  outerPts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = innerPts.length - 1; i >= 0; i -= 1) {
    const [x, z] = innerPts[i]!;
    if (i === innerPts.length - 1) hole.moveTo(x, -z);
    else hole.lineTo(x, -z);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: yTop - yBottom,
    bevelEnabled: false,
  });
  geom.rotateX(-Math.PI * 0.5);
  geom.translate(0, yBottom, 0);
  geom.computeVertexNormals();

  const pos = geom.getAttribute('position');
  const norm = geom.getAttribute('normal');
  const uv = geom.getAttribute('uv');
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny > 0.6) {
      uv.setXY(i, x / uvScale, z / uvScale);
    } else if (nx > 0.6) {
      uv.setXY(i, z / uvScale, (y - yBottom) / Math.max(0.15, yTop - yBottom));
    } else {
      uv.setXY(i, x / uvScale, (y - yBottom) / Math.max(0.15, yTop - yBottom));
    }
  }
  uv.needsUpdate = true;
  geom.clearGroups();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a raised parapet lip with a slight overhanging dressed-stone coping cap running seamlessly around `pts`.
 */
function addParapetLoop(
  parent: THREE.Object3D,
  pts: readonly Pt2[],
  yBottom: number,
  yTop: number,
  thickness: number,
  mat: THREE.Material,
  capMat?: THREE.Material,
): void {
  const inner = offsetPolygon(pts, -thickness);
  if (capMat) {
    const capH = Math.min(0.032, (yTop - yBottom) * 0.25);
    addHollowPolygonRing(parent, pts, inner, yBottom, yTop - capH, mat, true, true, 1.8);
    const capOuter = offsetPolygon(pts, 0.016);
    const capInner = offsetPolygon(pts, -(thickness + 0.014));
    addHollowPolygonRing(parent, capOuter, capInner, yTop - capH, yTop, capMat, true, true, 1.0);
  } else {
    addHollowPolygonRing(parent, pts, inner, yBottom, yTop, mat, true, true, 1.8);
  }
}

/**
 * Helper to create a group aligned with a wall edge (local +X along p1->p2, local +Z outward).
 */
function createEdgeFrame(p1: Pt2, p2: Pt2, t = 0.5, outwardOffset = 0): THREE.Group {
  const dx = p2[0] - p1[0];
  const dz = p2[1] - p1[1];
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const nx = -dz / len;
  const nz = dx / len;
  const g = new THREE.Group();
  g.position.set(p1[0] + dx * t + nx * outwardOffset, 0, p1[1] + dz * t + nz * outwardOffset);
  g.rotation.y = -angle;
  return g;
}

function buildApronAndCurbs(root: THREE.Group, mats: GateMaterials): void {
  // Main concrete road apron matching campus approach road height & tone
  addBox(root, 5.2, 0.044, 3.84, 0, 0.022, 0, mats.road, false, true);

  // Subtle beveled entry/exit transition lips so there is no sharp step against outer road
  for (const sz of [-1, 1]) {
    const lip = addBox(root, 5.2, 0.026, 0.14, 0, 0.013, sz * 1.93, mats.road, false, true);
    lip.rotation.x = sz * 0.14;
  }

  // Dedicated concrete walkway strip running through the covered pedestrian gate (x ∈ [-2.92, -1.64])
  addBox(root, 1.32, 0.058, 3.68, -2.28, 0.029, -0.02, mats.walkway, false, true, 1.2);
  // Crisp chamfered kerb edge between pedestrian path and vehicular carriageway
  addBox(root, 0.12, 0.09, 1.54, -1.60, 0.045, 1.12, mats.copingStone, false, true, 0.9);
  addBox(root, 0.12, 0.09, 1.52, -1.60, 0.045, -1.08, mats.copingStone, false, true, 0.9);

  // Right road kerb bordering the carriageway (kept cleanly outside wing plinth)
  addBox(root, 0.14, 0.10, 1.52, 2.26, 0.05, 1.12, mats.copingStone, false, true, 0.9);
  addBox(root, 0.14, 0.10, 0.46, 2.26, 0.05, -1.61, mats.copingStone, false, true, 0.9);

  // Crisp recessed dark steel gate wheel tracks & slide rail flush on the road apron (y = 0.044)
  // Wide recessed base channel plate under closed main double gate (x ∈ [-1.52, 2.08])
  addBox(root, 3.60, 0.008, 0.16, 0.28, 0.046, 0.14, mats.dampGuard, false, true);
  // Twin outer steel channel curb rails framing the recessed slide groove
  for (const rz of [-0.056, 0.056] as const) {
    addBox(root, 3.60, 0.012, 0.022, 0.28, 0.050, 0.14 + rz, mats.wroughtIron, false, true);
  }
  // Center raised wheel-running rail ridge (top at y = 0.055, meeting gate leaf wheels cleanly)
  addBox(root, 3.56, 0.011, 0.024, 0.28, 0.0495, 0.14, mats.wroughtIron, false, true);
  // Periodic flush tie-down anchor cleats along outer channel flanges
  for (let i = 0; i <= 6; i += 1) {
    const ax = -1.34 + i * 0.54;
    for (const rz of [-0.068, 0.068] as const) {
      addBox(root, 0.056, 0.006, 0.018, ax, 0.049, 0.14 + rz, mats.wroughtIron, false, true);
    }
  }
  // End wheel bumper stops near gate piers
  for (const sx of [-1.46, 2.02] as const) {
    addBox(root, 0.045, 0.024, 0.095, sx, 0.056, 0.14, mats.wroughtIron, true, true);
  }
  // Center drop-bolt receiver housing with subtle brass strike ring
  addBox(root, 0.15, 0.018, 0.16, 0.28, 0.052, 0.14, mats.wroughtIron, false, true);
  addCylinder(root, 0.022, 0.022, 0.006, 10, 0.28, 0.062, 0.14, mats.gateBrass, false, false);

  // Warm recessed ground uplight bezel housings flanking the main gate piers (Dandiya-night arrival)
  for (const [ux, uz] of [
    [-1.30, 0.44],
    [1.84, 0.44],
  ] as const) {
    // Outer flush wrought-iron bezel flange seated on road apron (y = 0.044)
    addCylinder(root, 0.102, 0.112, 0.016, 16, ux, 0.052, uz, mats.wroughtIron, false, true);
    // Raised brushed-brass trim ring collar
    addCylinder(root, 0.088, 0.094, 0.010, 16, ux, 0.062, uz, mats.gateBrass, false, true);
    // Recessed dark inner reflector well
    addCylinder(root, 0.068, 0.068, 0.008, 16, ux, 0.065, uz, mats.windowCavity, false, false);
    // Warm glowing recessed uplight lens
    addCylinder(root, 0.060, 0.060, 0.006, 16, ux, 0.068, uz, mats.globe, false, false);
    // Four tiny brass bezel mounting bolts
    for (let bi = 0; bi < 4; bi += 1) {
      const ang = (bi * Math.PI) * 0.5 + Math.PI * 0.25;
      addCylinder(
        root,
        0.007,
        0.007,
        0.008,
        6,
        ux + Math.cos(ang) * 0.078,
        0.068,
        uz + Math.sin(ang) * 0.078,
        mats.gateBrass,
        false,
        false,
      );
    }
  }
}

/**
 * Adds a maroon-framed barred horizontal observation window in local frame (outward = +Z).
 */
function buildObservationWindow(
  parent: THREE.Object3D,
  centerY: number,
  width: number,
  height: number,
  mats: GateMaterials,
): void {
  const frameT = 0.065;
  const frameD = 0.075;

  // Deep interior cavity with warm subtle backing plane recessed behind glazing
  addBox(parent, width, height, 0.036, 0, centerY, -0.022, mats.windowCavity, false, false);
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.03, height - 0.03), mats.windowInterior);
  backing.position.set(0, centerY, -0.003);
  parent.add(backing);

  // Reflective glazing layered cleanly proud of warm backing inside the recessed reveal
  addBox(parent, width - 0.04, height - 0.04, 0.012, 0, centerY, 0.008, mats.glass, false, false);

  // Inner dark recessed window reveal casing (gives crisp architectural depth at oblique angles)
  const revealT = 0.020;
  const revealD = 0.048;
  addBox(parent, width - 0.02, revealT, revealD, 0, centerY + height * 0.5 - revealT * 0.5, 0.012, mats.wroughtIron, false, false);
  addBox(parent, width - 0.02, revealT, revealD, 0, centerY - height * 0.5 + revealT * 0.5, 0.012, mats.wroughtIron, false, false);
  addBox(parent, revealT, height - 0.04, revealD, -width * 0.5 + revealT * 0.5, centerY, 0.012, mats.wroughtIron, false, false);
  addBox(parent, revealT, height - 0.04, revealD, width * 0.5 - revealT * 0.5, centerY, 0.012, mats.wroughtIron, false, false);

  // Bold maroon painted window frame surround (matches reference drone photo!)
  addBox(parent, width + frameT * 2, frameT, frameD, 0, centerY + height * 0.5 + frameT * 0.5, 0.024, mats.gateMaroon);
  addBox(parent, width + frameT * 2, frameT, frameD, 0, centerY - height * 0.5 - frameT * 0.5, 0.024, mats.gateMaroon);
  addBox(parent, frameT, height, frameD, -width * 0.5 - frameT * 0.5, centerY, 0.024, mats.gateMaroon);
  addBox(parent, frameT, height, frameD, width * 0.5 + frameT * 0.5, centerY, 0.024, mats.gateMaroon);

  // Narrow concrete sill lip + subtle top drip ledge with shadow reveal
  addBox(parent, width + 0.22, 0.045, 0.15, 0, centerY - height * 0.5 - frameT - 0.018, 0.052, mats.copingStone, true, true, 0.9);
  addBox(parent, width + 0.26, 0.048, 0.19, 0, centerY + height * 0.5 + frameT + 0.032, 0.066, mats.copingStone, true, true, 0.9);

  // Recessed vertical mullions + inner horizontal transom + slender outer security grille bars
  const vCount = 4;
  for (let i = 1; i < vCount; i += 1) {
    const gx = -width * 0.5 + (width / vCount) * i;
    const isCenter = i === 2;
    addBox(parent, isCenter ? 0.030 : 0.018, height - 0.02, 0.024, gx, centerY, 0.024, mats.gateMaroon, false, false);
  }
  // Inner center horizontal sash mullion
  addBox(parent, width - 0.02, 0.022, 0.022, 0, centerY, 0.024, mats.gateMaroon, false, false);

  // Slender wrought-iron horizontal security grille bars proud of mullions with end mounting lugs
  for (const gy of [-0.24, 0.24]) {
    addBox(parent, width - 0.01, 0.014, 0.014, 0, centerY + gy * height, 0.039, mats.wroughtIron, false, false);
    for (const sx of [-1, 1] as const) {
      addBox(parent, 0.022, 0.026, 0.020, sx * (width * 0.5 - 0.012), centerY + gy * height, 0.035, mats.wroughtIron, false, false);
    }
  }
}

/**
 * Builds one maroon barred steel gate leaf extending from local x=0 along `dir * width`.
 * Matches the clean 2-bay-per-leaf (4 bays total) maroon barred design in shkDrone15.png / shkDrone4.png.
 */
function buildMaroonBarredLeaf(
  parent: THREE.Object3D,
  width: number,
  bottomY: number,
  topY: number,
  dir: 1 | -1,
  bays: 1 | 2,
  barsPerBay: number,
  mats: GateMaterials,
  geoms: GateSharedGeoms,
): void {
  const leafH = topY - bottomY;
  const cx = dir * (width * 0.5);
  const frameD = 0.048;
  const stileT = 0.068;
  const topRailH = 0.072;
  const botRailH = 0.078;

  // Heavy perimeter maroon steel frame (stiles span cleanly between rails to prevent corner Z-fighting)
  const innerH = leafH - topRailH - botRailH;
  const innerMidY = bottomY + botRailH + innerH * 0.5;
  addBox(parent, width, topRailH, frameD, cx, topY - topRailH * 0.5, 0, mats.gateMaroon);
  addBox(parent, width, botRailH, frameD, cx, bottomY + botRailH * 0.5, 0, mats.gateMaroon);
  addBox(parent, stileT, innerH, frameD, dir * (stileT * 0.5), innerMidY, 0, mats.gateMaroon);
  addBox(parent, stileT, innerH, frameD, dir * (width - stileT * 0.5), innerMidY, 0, mats.gateMaroon);

  // Subtle low kick band reinforcing the lower portion of the frame
  const kickTopY = bottomY + botRailH + 0.14;
  addBox(parent, width - stileT * 2, 0.14, 0.020, cx, bottomY + botRailH + 0.07, 0, mats.gateMaroon);
  addBox(parent, width - stileT * 2, 0.042, frameD - 0.006, cx, kickTopY, 0, mats.gateMaroon);

  // Interior vertical bay dividers & slender vertical see-through bars
  const innerStart = stileT;
  const innerSpan = width - stileT * 2;
  const bayW = innerSpan / bays;
  const barStartY = kickTopY + 0.021;
  const barSpanH = topY - topRailH - barStartY;
  const barMidY = barStartY + barSpanH * 0.5;
  const midRailY = barStartY + barSpanH * 0.48;
  const upperRailY = topY - topRailH - 0.15;

  for (let b = 0; b < bays; b += 1) {
    if (b > 0) {
      const divX = dir * (innerStart + bayW * b);
      addBox(parent, 0.064, innerH, frameD, divX, innerMidY, 0, mats.gateMaroon);
    }

    const bayLeft = innerStart + bayW * b;
    // Center & upper horizontal cross-tie bars inside each bay
    addBox(parent, bayW, 0.028, 0.028, dir * (bayLeft + bayW * 0.5), midRailY, 0, mats.gateMaroon);
    addBox(parent, bayW, 0.022, 0.024, dir * (bayLeft + bayW * 0.5), upperRailY, 0, mats.gateMaroon);

    // Closely spaced slender vertical maroon bars with forged cross-bar collars & spearhead finials
    for (let i = 1; i < barsPerBay; i += 1) {
      const bx = dir * (bayLeft + (bayW / barsPerBay) * i);
      addBox(parent, 0.020, barSpanH, 0.020, bx, barMidY, 0, mats.gateMaroon);

      // Small forged iron collars where verticals intersect cross-bars
      addMesh(parent, geoms.railCollar, bx, midRailY, 0, mats.wroughtIron, false, false);
      addMesh(parent, geoms.railCollar, bx, upperRailY, 0, mats.wroughtIron, false, false);

      // Wrought-iron spearhead cresting rising cleanly above the top rail (main & pedestrian gates)
      const isTall = i % 2 === 1;
      const scale = bays === 2 ? 1.0 : 0.72;
      const neckH = (isTall ? 0.076 : 0.048) * scale;
      addCylinder(parent, 0.0085 * scale, 0.010 * scale, neckH, 6, bx, topY + neckH * 0.5, 0, mats.wroughtIron, true, false);
      addMesh(parent, geoms.spearCollar, bx, topY + 0.008, 0, bays === 2 && isTall && (i === 1 || i === Math.floor(barsPerBay / 2) || i === barsPerBay - 1) ? mats.gateBrass : mats.wroughtIron, false, false);
      const tipMesh = addMesh(
        parent,
        isTall ? geoms.spearTipTall : geoms.spearTipShort,
        bx,
        topY + neckH + (isTall ? 0.028 : 0.021) * scale,
        0,
        mats.wroughtIron,
        true,
        false,
      );
      if (bays !== 2) tipMesh.scale.setScalar(scale);
    }
  }

  // Warm brushed-brass finial caps crowning the gate stiles (and bay divider on main leaves)
  const capXs = bays === 2 ? [stileT * 0.5, width - stileT * 0.5, width * 0.5] : [stileT * 0.5, width - stileT * 0.5];
  for (const fx of capXs) {
    const cxPos = dir * fx;
    addCylinder(parent, 0.024, 0.028, 0.022, 8, cxPos, topY + 0.011, 0, mats.wroughtIron, true, false);
    addCylinder(parent, 0.026, 0.026, 0.010, 10, cxPos, topY + 0.026, 0, mats.gateBrass, false, false);
    const finial = new THREE.Mesh(geoms.brassOrbSmall, mats.gateBrass);
    finial.position.set(cxPos, topY + 0.046, 0);
    finial.castShadow = true;
    parent.add(finial);
  }

  // Hinge wrap straps & forged dark-iron barrel pins at x = 0 with brass cap washers
  for (const hy of [bottomY + 0.28, topY - 0.28]) {
    addBox(parent, 0.12, 0.042, frameD + 0.014, dir * 0.055, hy, 0, mats.wroughtIron);
    addCylinder(parent, 0.022, 0.022, 0.062, 8, 0, hy, 0, mats.wroughtIron);
    addCylinder(parent, 0.024, 0.024, 0.010, 8, 0, hy + 0.036, 0, mats.gateBrass, false, false);
  }

  // Meeting-stile central latch plate: beveled wrought-iron housing, brass escutcheon, slide-bolt keeper & handles
  const latchX = dir * (width - 0.088);
  addBox(parent, 0.11, 0.24, frameD + 0.018, latchX, midRailY, 0, mats.wroughtIron);
  // Subtle recessed inner brass plate & raised latch bar on both faces
  for (const hz of [-1, 1]) {
    addBox(parent, 0.048, 0.11, 0.008, latchX, midRailY - 0.015, hz * (frameD * 0.5 + 0.012), mats.gateBrass, false, false);
    // Horizontal slide-bolt hasp extending slightly toward the meeting seam
    addBox(parent, 0.095, 0.024, 0.010, dir * (width - 0.042), midRailY + 0.055, hz * (frameD * 0.5 + 0.014), mats.wroughtIron, false, false);
    addBox(parent, 0.016, 0.145, 0.016, dir * (width - 0.082), midRailY, hz * 0.056, mats.wroughtIron, false, false);
    // Handle boss washers
    addCylinder(parent, 0.014, 0.014, 0.012, 8, dir * (width - 0.082), midRailY + 0.062, hz * 0.044, mats.gateBrass, false, false);
    addCylinder(parent, 0.014, 0.014, 0.012, 8, dir * (width - 0.082), midRailY - 0.062, hz * 0.044, mats.gateBrass, false, false);
  }
  const boltBottomY = bays === 2 ? 0.062 : bottomY + 0.02;
  const boltTopY = bottomY + 0.54;
  addCylinder(
    parent,
    0.009,
    0.009,
    boltTopY - boltBottomY,
    6,
    dir * (width - 0.06),
    (boltTopY + boltBottomY) * 0.5,
    -0.036,
    mats.wroughtIron,
    false,
    false,
  );
  // Drop-bolt guide collars
  for (const gy of [bottomY + 0.18, bottomY + 0.42]) {
    addBox(parent, 0.028, 0.018, 0.026, dir * (width - 0.06), gy, -0.034, mats.wroughtIron, false, false);
  }

  // Small steel support wheel under outer meeting corner of wide main leaves, seated flush on track top (y = 0.055)
  if (bays === 2) {
    const wx = dir * (width - 0.15);
    addBox(parent, 0.048, 0.030, 0.034, wx, 0.090, 0, mats.wroughtIron, false, false);
    const wheel = addCylinder(parent, 0.022, 0.022, 0.022, 10, wx, 0.077, 0, mats.wroughtIron, false, false);
    wheel.rotation.x = Math.PI * 0.5;
  }
}

/**
 * Left side: splayed ivory guardhouse + covered pedestrian entry bay under a single continuous flat white roof.
 * Matched to shkDrone15.png / shkDrone4.png.
 */
function buildLeftGuardhouseComplex(root: THREE.Group, mats: GateMaterials, geoms: GateSharedGeoms): void {
  // Guardhouse enclosed room footprint (west to east inner wall at x = -2.92)
  // CCW in [x, -z] shape space corresponds to CW visually? Let's define in [x, z] order traveling around +Z front:
  const roomPoly: readonly Pt2[] = [
    [-5.00, -1.60], // back-west
    [-5.00, 0.86],  // front-west
    [-4.60, 0.86],  // front flat return corner
    [-3.02, 0.26],  // splayed inner front corner
    [-2.92, 0.26],  // east front jamb corner
    [-2.92, -1.60], // back-east
  ];

  // Full roof polygon spanning guardhouse + covered pedestrian gate opening (x up to -1.52)
  const roofPoly: readonly Pt2[] = [
    [-5.08, -1.68],
    [-5.08, 0.94],
    [-4.58, 0.94],
    [-3.00, 0.34],
    [-1.44, 0.34],
    [-1.44, -1.68],
  ];

  // Grounding contact shadow beneath guardhouse + covered pedestrian bay
  addContactShadow(root, 4.2, 3.3, -3.28, 0.008, -0.35, mats.contactShadow);

  // Stepped damp stone/concrete base plinth with damp-guard base molding, projecting footing & cap course
  const plinthPoly: readonly Pt2[] = [
    [-5.07, -1.66],
    [-5.07, 0.93],
    [-4.58, 0.93],
    [-3.00, 0.33],
    [-2.86, 0.33],
    [-2.86, -1.66],
  ];
  addPolygonPrism(root, offsetPolygon(plinthPoly, 0.046), -0.04, 0.062, mats.dampGuard, true, true, 1.2);
  addPolygonPrism(root, offsetPolygon(plinthPoly, 0.032), 0.062, 0.105, mats.plinthStone, true, true, 1.2);
  addPolygonPrism(root, plinthPoly, 0.105, 0.215, mats.plinthStone, true, true, 1.3);
  addPolygonPrism(root, offsetPolygon(plinthPoly, 0.014), 0.215, 0.248, mats.copingStone, true, true, 1.0);

  // Ivory plastered main room volume (single seamless prism up to roof soffit)
  addPolygonPrism(root, roomPoly, 0.24, 2.285, mats.wallIvory, true, true, 1.8);

  // Red horizontal dado stripe along lower wall & continuous upper terracotta-red frieze band
  for (let i = 0; i < roomPoly.length; i += 1) {
    const p1 = roomPoly[i]!;
    const p2 = roomPoly[(i + 1) % roomPoly.length]!;
    addEdgeBand(root, p1, p2, 0.24, 0.36, 0.030, 0.014, mats.redBand, false, true);
    addEdgeBand(root, p1, p2, 2.04, 2.28, 0.036, 0.016, mats.redBand, false, true);
  }

  // Vertical terracotta-red corner pilasters framing the guardhouse corners
  for (const [px, pz, pw, pd] of [
    [-4.96, 0.84, 0.20, 0.20],
    [-4.60, 0.85, 0.19, 0.19],
    [-2.96, 0.24, 0.20, 0.22],
    [-4.96, -1.56, 0.20, 0.20],
    [-2.96, -1.56, 0.20, 0.20],
  ] as const) {
    addBox(root, pw, 2.06, pd, px, 0.24 + 1.03, pz, mats.redBand, true, true, 1.2);
  }

  // Covered pedestrian bay piers (open walkthrough between x = -2.92 and x = -1.64!)
  // East main gate pier (supports left side of main vehicular gate & covered bay roof)
  addBox(root, 0.45, 0.068, 0.51, -1.64, 0.022, 0.14, mats.dampGuard, true, true, 1.0);
  addBox(root, 0.42, 0.095, 0.48, -1.64, 0.090, 0.14, mats.plinthStone, true, true, 1.0);
  addBox(root, 0.36, 0.105, 0.42, -1.64, 0.175, 0.14, mats.plinthStone, true, true, 1.0);
  addBox(root, 0.39, 0.034, 0.45, -1.64, 0.237, 0.14, mats.copingStone, true, true, 0.9);
  addWallBox(root, 0.30, 2.06, 0.34, -1.64, 0.24 + 1.03, 0.14, mats.wallIvory, true, true, 1.4);
  // Red pilaster wrapping front/sides of left main gate pier
  addBox(root, 0.22, 2.06, 0.04, -1.64, 0.24 + 1.03, 0.315, mats.redBand, false, true, 1.1);
  addBox(root, 0.04, 2.06, 0.22, -1.48, 0.24 + 1.03, 0.14, mats.redBand, false, true, 1.1);
  // Crisp stepped cornice/coping collar crowning left main gate pier
  addBox(root, 0.36, 0.048, 0.40, -1.64, 1.945, 0.14, mats.redBand, false, true, 1.0);
  addBox(root, 0.42, 0.044, 0.46, -1.64, 1.992, 0.14, mats.copingStone, true, true, 0.9);

  // Rear east corner pier supporting back of the covered pedestrian roof
  addBox(root, 0.45, 0.068, 0.45, -1.64, 0.022, -1.44, mats.dampGuard, true, true, 1.0);
  addBox(root, 0.42, 0.095, 0.42, -1.64, 0.090, -1.44, mats.plinthStone, true, true, 1.0);
  addBox(root, 0.36, 0.105, 0.36, -1.64, 0.175, -1.44, mats.plinthStone, true, true, 1.0);
  addBox(root, 0.39, 0.034, 0.39, -1.64, 0.237, -1.44, mats.copingStone, true, true, 0.9);
  addWallBox(root, 0.30, 2.06, 0.30, -1.64, 0.24 + 1.03, -1.44, mats.wallIvory, true, true, 1.4);
  addBox(root, 0.22, 2.06, 0.04, -1.64, 0.24 + 1.03, -1.60, mats.redBand, false, true, 1.1);
  // Crisp stepped cornice/coping collar crowning rear east pier
  addBox(root, 0.36, 0.048, 0.36, -1.64, 1.945, -1.44, mats.redBand, false, true, 1.0);
  addBox(root, 0.42, 0.044, 0.42, -1.64, 1.992, -1.44, mats.copingStone, true, true, 0.9);

  // Continuous front, east & rear lintel beams spanning cleanly between piers (zero pier-face Z-fighting)
  addBox(root, 1.13, 0.285, 0.32, -2.355, 2.1425, 0.14, mats.wallIvory, true, true, 1.4);
  addBox(root, 1.364, 0.24, 0.044, -2.178, 2.16, 0.321, mats.redBand, false, true, 1.2);
  // Clean overhead fascia framing & soffit reveal over covered pedestrian entry
  addBox(root, 1.14, 0.032, 0.37, -2.355, 2.008, 0.14, mats.copingStone, false, true, 0.9);
  addBox(root, 1.39, 0.030, 0.056, -2.178, 2.275, 0.334, mats.copingStone, false, true, 0.9);
  addBox(root, 1.13, 0.285, 0.30, -2.355, 2.1425, -1.44, mats.wallIvory, true, true, 1.4);
  addBox(root, 1.364, 0.24, 0.044, -2.178, 2.16, -1.606, mats.redBand, false, true, 1.2);
  addBox(root, 1.14, 0.032, 0.35, -2.355, 2.008, -1.44, mats.copingStone, false, true, 0.9);
  addBox(root, 0.30, 0.285, 1.26, -1.64, 2.1425, -0.66, mats.wallIvory, true, true, 1.4);
  addBox(root, 0.044, 0.24, 1.971, -1.474, 2.16, -0.6425, mats.redBand, false, true, 1.2);

  // Flat white overhanging roof slab + crisp fascia drip lip + inset weathered roof deck + parapet & coping cap
  addPolygonPrism(root, roofPoly, 2.28, 2.46, mats.roofWhite, true, true, 1.8);
  addPolygonPrism(root, offsetPolygon(roofPoly, 0.018), 2.272, 2.306, mats.copingStone, false, true, 1.0);
  addPolygonPrism(root, offsetPolygon(roofPoly, -0.105), 2.46, 2.49, mats.roofDeckLeft, false, true, 2.2);
  addParapetLoop(root, roofPoly, 2.46, 2.62, 0.11, mats.roofWhite, mats.copingStone);

  // Small modest corner bulkhead/cap lamp perched squarely on left parapet coping (matching drone highlight)
  addCylinder(root, 0.06, 0.075, 0.05, 8, -1.56, 2.645, 0.285, mats.wroughtIron, true, false);
  addCylinder(root, 0.066, 0.066, 0.014, 10, -1.56, 2.675, 0.285, mats.gateBrass, false, false);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mats.globe);
  lamp.position.set(-1.56, 2.735, 0.285);
  root.add(lamp);
  addCylinder(root, 0.008, 0.022, 0.024, 8, -1.56, 2.812, 0.285, mats.gateBrass, false, false);

  // Splayed front observation window facing down the incoming approach road
  const frontEdgeA: Pt2 = [-4.60, 0.86];
  const frontEdgeB: Pt2 = [-3.02, 0.26];
  const winFrame = createEdgeFrame(frontEdgeA, frontEdgeB, 0.50, 0.004);
  buildObservationWindow(winFrame, 1.32, 0.96, 0.64, mats);
  // Crisp small SECURITY enamel plate mounted on a solid brass-trimmed iron backing (zero Z-fighting)
  addBox(winFrame, 0.56, 0.20, 0.016, 0, 1.87, 0.006, mats.wroughtIron, false, false);
  addBox(winFrame, 0.54, 0.18, 0.010, 0, 1.87, 0.016, mats.gateBrass, false, false);
  const secPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.16), mats.securityPlate);
  secPlate.position.set(0, 1.87, 0.029);
  winFrame.add(secPlate);
  root.add(winFrame);

  // Secondary pedestrian-facing inner observation window on x = -2.92 (facing +X into walkthrough)
  const sideWinFrame = new THREE.Group();
  sideWinFrame.position.set(-2.916, 0, -0.58);
  sideWinFrame.rotation.y = Math.PI * 0.5;
  buildObservationWindow(sideWinFrame, 1.32, 0.68, 0.58, mats);
  root.add(sideWinFrame);

  // Rear campus-facing modest cabin door + open perimeter stone frame + rain hood + grounded step
  const doorX = -4.02;
  const doorZ = -1.60;
  // Separate lintel & jambs so the wood door leaf and brass handle are never occluded by a solid stone block
  addBox(root, 0.80, 0.065, 0.088, doorX, 0.24 + 1.675, doorZ - 0.036, mats.copingStone, true, true, 1.0);
  addBox(root, 0.06, 1.64, 0.082, doorX - 0.37, 0.24 + 0.82, doorZ - 0.036, mats.copingStone, true, true, 1.0);
  addBox(root, 0.06, 1.64, 0.082, doorX + 0.37, 0.24 + 0.82, doorZ - 0.036, mats.copingStone, true, true, 1.0);
  addBox(root, 0.68, 1.62, 0.036, doorX, 0.24 + 0.81, doorZ - 0.022, mats.doorWood, false, true, 1.0);
  addBox(root, 0.46, 0.56, 0.014, doorX, 0.24 + 0.44, doorZ - 0.047, mats.gateMaroon, false, true);
  addBox(root, 0.46, 0.58, 0.014, doorX, 0.24 + 1.15, doorZ - 0.047, mats.gateMaroon, false, true);
  addBox(root, 0.024, 0.11, 0.022, doorX + 0.22, 0.24 + 0.82, doorZ - 0.056, mats.gateBrass, false, false);
  addBox(root, 0.94, 0.05, 0.25, doorX, 0.24 + 1.75, doorZ - 0.115, mats.copingStone, true, true, 0.9);
  addBox(root, 0.88, 0.14, 0.26, doorX, 0.07, doorZ - 0.16, mats.plinthStone, true, true, 0.9);

  // Modest rainwater downpipe neatly tucked at outer west-rear corner (clears plinth cleanly)
  addCylinder(root, 0.028, 0.028, 2.38, 8, -5.105, 1.19, -1.52, mats.drainPipe, true, true);
  addCylinder(root, 0.036, 0.040, 0.09, 8, -5.105, 0.035, -1.52, mats.drainPipe, false, true);
  for (const py of [0.68, 1.54]) {
    addBox(root, 0.11, 0.03, 0.07, -5.045, py, -1.52, mats.wroughtIron, false, false);
  }

  // Maroon barred double-leaf pedestrian gate slightly ajar inward (matches shkDrone15.png!)
  const pedLeft = new THREE.Group();
  pedLeft.position.set(-2.82, 0, 0.14);
  pedLeft.rotation.y = 0.22;
  buildMaroonBarredLeaf(pedLeft, 0.48, 0.11, 1.58, 1, 1, 5, mats, geoms);
  root.add(pedLeft);

  const pedRight = new THREE.Group();
  pedRight.position.set(-1.82, 0, 0.14);
  pedRight.rotation.y = -0.58;
  buildMaroonBarredLeaf(pedRight, 0.48, 0.11, 1.58, -1, 1, 5, mats, geoms);
  root.add(pedRight);
}

/**
 * Right side: narrow red-pilaster security/panel bay + splayed ivory flat-roofed wall monument wing.
 * Matched to shkDrone15.png / shkDrone4.png.
 */
function buildRightMonumentComplex(root: THREE.Group, mats: GateMaterials): void {
  const wingPoly: readonly Pt2[] = [
    [2.04, -1.35], // back-west
    [2.04, 0.26],  // front-west main gate pier edge
    [3.02, 0.26],  // end of narrow bay / start of splay
    [4.98, 0.94],  // outer front splay corner
    [5.38, 0.94],  // outer straight return corner
    [5.38, -1.35], // back-east
  ];

  const roofPoly: readonly Pt2[] = [
    [1.96, -1.43],
    [1.96, 0.34],
    [3.00, 0.34],
    [4.96, 1.02],
    [5.46, 1.02],
    [5.46, -1.43],
  ];

  const plinthPoly: readonly Pt2[] = [
    [1.99, -1.40],
    [1.99, 0.32],
    [3.00, 0.32],
    [4.97, 1.00],
    [5.44, 1.00],
    [5.44, -1.40],
  ];

  addContactShadow(root, 4.1, 3.0, 3.72, 0.008, -0.20, mats.contactShadow);

  // Grounded stepped damp stone plinth with damp-guard base molding, projecting footing & cap course
  addPolygonPrism(root, offsetPolygon(plinthPoly, 0.046), -0.04, 0.062, mats.dampGuard, true, true, 1.2);
  addPolygonPrism(root, offsetPolygon(plinthPoly, 0.032), 0.062, 0.105, mats.plinthStone, true, true, 1.2);
  addPolygonPrism(root, plinthPoly, 0.105, 0.215, mats.plinthStone, true, true, 1.3);
  addPolygonPrism(root, offsetPolygon(plinthPoly, 0.014), 0.215, 0.248, mats.copingStone, true, true, 1.0);

  // Ivory plastered masonry body
  addPolygonPrism(root, wingPoly, 0.24, 2.20, mats.wallIvory, true, true, 1.8);

  // Continuous horizontal lower dado band & upper terracotta-red frieze band
  for (let i = 0; i < wingPoly.length; i += 1) {
    const p1 = wingPoly[i]!;
    const p2 = wingPoly[(i + 1) % wingPoly.length]!;
    addEdgeBand(root, p1, p2, 0.24, 0.36, 0.030, 0.014, mats.redBand, false, true);
    addEdgeBand(root, p1, p2, 1.98, 2.20, 0.036, 0.016, mats.redBand, false, true);
  }

  // Vertical terracotta-red corner pilasters framing the main gate pier, narrow bay & splayed wall
  for (const [px, pz, pw, pd] of [
    [2.11, 0.24, 0.19, 0.22],
    [2.97, 0.24, 0.18, 0.22],
    [4.96, 0.92, 0.18, 0.18],
    [5.35, 0.92, 0.16, 0.18],
    [5.35, -1.32, 0.18, 0.18],
    [2.11, -1.32, 0.18, 0.18],
  ] as const) {
    addBox(root, pw, 1.98, pd, px, 0.24 + 0.99, pz, mats.redBand, true, true, 1.2);
  }
  // Crisp cornice/coping cap collar crowning the right main gate pier
  addBox(root, 0.28, 0.046, 0.30, 2.11, 1.955, 0.24, mats.copingStone, true, true, 0.9);

  // Flat white overhanging roof slab + crisp fascia drip lip + inset weathered concrete roof deck + parapet & coping cap
  addPolygonPrism(root, roofPoly, 2.18, 2.36, mats.roofWhite, true, true, 1.8);
  addPolygonPrism(root, offsetPolygon(roofPoly, 0.018), 2.172, 2.206, mats.copingStone, false, true, 1.0);
  addPolygonPrism(root, offsetPolygon(roofPoly, -0.105), 2.36, 2.39, mats.roofDeckRight, false, true, 2.0);
  addParapetLoop(root, roofPoly, 2.36, 2.52, 0.11, mats.roofWhite, mats.copingStone);

  // Small modest corner roof lamp perched squarely on the right parapet coping (mirrors left corner lamp)
  addCylinder(root, 0.06, 0.075, 0.05, 8, 2.08, 2.545, 0.285, mats.wroughtIron, true, false);
  addCylinder(root, 0.066, 0.066, 0.014, 10, 2.08, 2.575, 0.285, mats.gateBrass, false, false);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mats.globe);
  lamp.position.set(2.08, 2.635, 0.285);
  root.add(lamp);
  addCylinder(root, 0.008, 0.022, 0.024, 8, 2.08, 2.712, 0.285, mats.gateBrass, false, false);

  // Narrow inner recessed arched-top electrical/security panel door (single seamless extruded face — zero Z-fighting)
  const panelX = 2.54;
  const panelZ = 0.259;
  const archShape = new THREE.Shape();
  archShape.moveTo(-0.22, 0.36);
  archShape.lineTo(0.22, 0.36);
  archShape.lineTo(0.22, 1.62);
  archShape.absarc(0, 1.62, 0.22, 0, Math.PI, false);
  archShape.lineTo(-0.22, 0.36);
  const archGeom = new THREE.ExtrudeGeometry(archShape, { depth: 0.032, bevelEnabled: false, curveSegments: 14 });
  archGeom.clearGroups();
  addMesh(root, archGeom, panelX, 0, panelZ, mats.meterPanel, false, true);
  // Dark recessed inner meter window & small steel latch handle
  addBox(root, 0.24, 0.36, 0.018, panelX, 1.40, panelZ + 0.031, mats.windowCavity, false, false);
  addBox(root, 0.024, 0.10, 0.022, panelX + 0.13, 1.02, panelZ + 0.038, mats.gateBrass, false, false);
  // White plinth molding band under panel
  addBox(root, 0.54, 0.04, 0.06, panelX, 0.38, panelZ + 0.026, mats.flatIvory, false, true);

  // Splayed front monument signboard ("GOVERNMENT ENGINEERING COLLEGE / SHEIKHPURA") with brass trim & clean offsets
  const splayA: Pt2 = [3.02, 0.26];
  const splayB: Pt2 = [4.98, 0.94];
  const signFrame = createEdgeFrame(splayA, splayB, 0.50, 0.002);
  addBox(signFrame, 1.58, 0.54, 0.044, 0, 1.18, 0.020, mats.flatIvory, true, true, 1.0);
  addBox(signFrame, 1.50, 0.48, 0.020, 0, 1.18, 0.044, mats.wroughtIron, false, false);
  addBox(signFrame, 1.48, 0.468, 0.010, 0, 1.18, 0.056, mats.gateBrass, false, false);
  const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.44), mats.sign);
  frontSign.position.set(0, 1.18, 0.065);
  signFrame.add(frontSign);
  for (const [bx, by] of [[-0.69, 1.375], [0.69, 1.375], [-0.69, 0.985], [0.69, 0.985]] as const) {
    const stud = addCylinder(signFrame, 0.009, 0.009, 0.012, 8, bx, by, 0.068, mats.gateBrass, false, false);
    stud.rotation.x = Math.PI * 0.5;
  }

  // Subtle brass crest / emblem medallion mounted on monument pillar face above signboard
  const medY = 1.72;
  const medBack = addCylinder(signFrame, 0.155, 0.162, 0.018, 24, 0, medY, 0.012, mats.wroughtIron, true, true);
  medBack.rotation.x = Math.PI * 0.5;
  const medRim = addCylinder(signFrame, 0.144, 0.148, 0.014, 24, 0, medY, 0.024, mats.gateBrass, true, false);
  medRim.rotation.x = Math.PI * 0.5;
  const medField = addCylinder(signFrame, 0.122, 0.122, 0.010, 24, 0, medY, 0.030, mats.gateMaroon, false, true);
  medField.rotation.x = Math.PI * 0.5;
  // Inner brass emblem collar & subtle 8-point crest relief
  const medRing = addCylinder(signFrame, 0.088, 0.088, 0.008, 20, 0, medY, 0.035, mats.gateBrass, false, false);
  medRing.rotation.x = Math.PI * 0.5;
  const medCore = addCylinder(signFrame, 0.064, 0.064, 0.009, 20, 0, medY, 0.037, mats.gateMaroon, false, false);
  medCore.rotation.x = Math.PI * 0.5;
  for (let ri = 0; ri < 4; ri += 1) {
    const ray = addBox(signFrame, 0.014, 0.11, 0.008, 0, medY, 0.042, mats.gateBrass, false, false);
    ray.rotation.z = (ri * Math.PI) / 4;
  }
  const medBoss = addCylinder(signFrame, 0.024, 0.028, 0.014, 12, 0, medY, 0.045, mats.gateBrass, false, false);
  medBoss.rotation.x = Math.PI * 0.5;
  for (let mi = 0; mi < 4; mi += 1) {
    const ang = (mi * Math.PI) * 0.5;
    const mStud = addCylinder(
      signFrame,
      0.007,
      0.007,
      0.010,
      8,
      Math.cos(ang) * 0.133,
      medY + Math.sin(ang) * 0.133,
      0.034,
      mats.gateBrass,
      false,
      false,
    );
    mStud.rotation.x = Math.PI * 0.5;
  }
  root.add(signFrame);

  // Restrained campus-facing wall panel on -Z face (butt-joined cleanly at corners — zero Z-fighting)
  addBox(root, 1.92, 0.04, 0.028, 3.72, 1.62, -1.365, mats.flatIvory, false, true);
  addBox(root, 1.92, 0.04, 0.028, 3.72, 0.62, -1.365, mats.flatIvory, false, true);
  addBox(root, 0.04, 0.96, 0.028, 2.78, 1.12, -1.365, mats.flatIvory, false, true);
  addBox(root, 0.04, 0.96, 0.028, 4.66, 1.12, -1.365, mats.flatIvory, false, true);
}

/**
 * Outer perimeter wall end piers (aligned to PERIMETER_WALL at x = ±5.72, z = -0.05)
 * and clean ivory stub walls joining both wings to the compound wall.
 */
function buildPerimeterJoins(root: THREE.Group, mats: GateMaterials): void {
  // End piers matched to collegeGround.ts compound wall height (wallH = 1.65, pier top ~1.99)
  for (const sx of [-1, 1] as const) {
    const px = sx * 5.72;
    const pz = -0.05;
    addContactShadow(root, 1.05, 1.05, px, 0.008, pz, mats.contactShadow);
    // Stepped damp masonry footing with damp-guard base band & plinth cap (outer edge within coping bounds)
    addWallBox(root, 0.71, 0.075, 0.71, px, 0.018, pz, mats.dampGuard, true, true, 1.0);
    addWallBox(root, 0.68, 0.125, 0.68, px, 0.095, pz, mats.plinthStone, true, true, 1.0);
    addWallBox(root, 0.63, 0.16, 0.63, px, 0.21, pz, mats.plinthStone, true, true, 1.0);
    addBox(root, 0.66, 0.036, 0.66, px, 0.308, pz, mats.copingStone, true, true, 0.9);
    addWallBox(root, 0.56, 1.54, 0.56, px, 0.32 + 0.77, pz, mats.wallIvory, true, true, 1.2);
    // Crisp terracotta necking collar & stepped cornice drip lip beneath stone cap
    addBox(root, 0.59, 0.095, 0.59, px, 1.80, pz, mats.redBand, false, true, 1.1);
    addBox(root, 0.64, 0.026, 0.64, px, 1.854, pz, mats.copingStone, false, true, 0.9);
    addBox(root, 0.68, 0.12, 0.68, px, 1.92, pz, mats.copingStone, true, true, 0.9);
    // Subtle warm brushed-brass finial crowning each outer masonry pier
    addBox(root, 0.24, 0.032, 0.24, px, 1.996, pz, mats.copingStone, true, true, 0.9);
    addCylinder(root, 0.048, 0.068, 0.032, 10, px, 2.028, pz, mats.wroughtIron, true, false);
    addCylinder(root, 0.054, 0.054, 0.012, 10, px, 2.050, pz, mats.gateBrass, false, false);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mats.gateBrass);
    orb.position.set(px, 2.102, pz);
    orb.castShadow = true;
    root.add(orb);
  }

  // Left stub wall joining west end pier (-5.72) to guardhouse west wall (-5.00)
  const leftW = 0.76;
  const leftCx = -5.36;
  const sz = -0.05;
  addContactShadow(root, leftW + 0.25, 0.84, leftCx, 0.008, sz, mats.contactShadow);
  addWallBox(root, leftW, 0.36, 0.50, leftCx, 0.14, sz, mats.plinthStone, true, true, 1.0);
  addWallBox(root, leftW, 1.32, 0.38, leftCx, 0.32 + 0.66, sz, mats.wallIvory, true, true, 1.2);
  addBox(root, leftW + 0.04, 0.12, 0.48, leftCx, 1.70, sz, mats.copingStone, true, true, 0.9);

  // Subtle small blue/white institutional notice plaque on brass-trimmed backing frame (zero Z-fighting)
  addBox(root, 0.46, 0.53, 0.016, leftCx - 0.02, 1.12, sz + 0.19 + 0.006, mats.wroughtIron, false, false);
  addBox(root, 0.44, 0.51, 0.010, leftCx - 0.02, 1.12, sz + 0.19 + 0.016, mats.gateBrass, false, false);
  const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.49), mats.noticeBlue);
  notice.position.set(leftCx - 0.02, 1.12, sz + 0.19 + 0.026);
  root.add(notice);

  // Short right stub wall joining right wing east face (+5.38) to east end pier (+5.72)
  const rightCx = 5.55;
  addWallBox(root, 0.38, 0.36, 0.50, rightCx, 0.14, sz, mats.plinthStone, true, true, 1.0);
  addWallBox(root, 0.38, 1.32, 0.38, rightCx, 0.32 + 0.66, sz, mats.wallIvory, true, true, 1.2);
  addBox(root, 0.42, 0.12, 0.48, rightCx, 1.70, sz, mats.copingStone, true, true, 0.9);
}

function addThinWire(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  radius: number,
  mat: THREE.Material,
): void {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const geom = new THREE.TubeGeometry(curve, 12, radius, 5, false);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
}

/**
 * Slender utility poles flanking outer left & right wings (strictly inside 12x4 footprint),
 * matched closely to shkDrone15.png & shkDrone4.png without cluttering center Admin sightline.
 */
function buildUtilityPoles(root: THREE.Group, mats: GateMaterials): void {
  // 1. Right thin dark steel pole standing just in front of the right splayed monument wing
  const rx = 4.46;
  const rz = 1.34;
  addCylinder(root, 0.08, 0.10, 0.18, 8, rx, 0.05, rz, mats.concretePole, true, true);
  addCylinder(root, 0.062, 0.068, 0.024, 8, rx, 0.152, rz, mats.wroughtIron, true, false);
  addCylinder(root, 0.028, 0.044, 4.90, 8, rx, 2.45, rz, mats.wroughtIron, true, true);
  // Small cross-arm bracket & two tiny porcelain insulators
  addBox(root, 0.46, 0.032, 0.032, rx, 4.58, rz, mats.wroughtIron, true, false);
  for (const ix of [-0.18, 0.18]) {
    addCylinder(root, 0.018, 0.022, 0.055, 6, rx + ix, 4.62, rz, mats.insulator, false, false);
  }
  // Small wall service box & slender drop cable curving cleanly to right wing parapet corner
  addBox(root, 0.10, 0.16, 0.07, rx, 2.55, rz - 0.04, mats.meterPanel, false, false);
  addThinWire(
    root,
    new THREE.Vector3(rx - 0.18, 4.62, rz),
    new THREE.Vector3(4.92, 2.52, 0.98),
    0.16,
    0.009,
    mats.wroughtIron,
  );
  addThinWire(
    root,
    new THREE.Vector3(rx + 0.18, 4.62, rz),
    new THREE.Vector3(5.32, 2.52, 0.96),
    0.18,
    0.009,
    mats.wroughtIron,
  );

  // 2. Left shorter spun-concrete distribution pole with tiny steel cross-arm & 3 insulators
  const lcx = -4.18;
  const lcz = 1.56;
  addCylinder(root, 0.08, 0.10, 0.16, 8, lcx, 0.04, lcz, mats.plinthStone, true, true);
  addCylinder(root, 0.036, 0.052, 3.55, 8, lcx, 1.775, lcz, mats.concretePole, true, true);
  addBox(root, 0.56, 0.036, 0.036, lcx, 3.30, lcz, mats.wroughtIron, true, false);
  for (const ix of [-0.24, 0, 0.24]) {
    addCylinder(root, 0.018, 0.024, 0.058, 6, lcx + ix, 3.35, lcz, mats.insulator, false, false);
  }

  // 3. Left taller thin steel stay pole slightly west with delicate angled guy wire to ground peg
  const lsx = -5.18;
  const lsz = 1.42;
  addCylinder(root, 0.075, 0.095, 0.16, 8, lsx, 0.04, lsz, mats.concretePole, true, true);
  addCylinder(root, 0.026, 0.040, 4.65, 8, lsx, 2.325, lsz, mats.wroughtIron, true, true);
  addBox(root, 0.36, 0.030, 0.030, lsx, 4.35, lsz, mats.wroughtIron, true, false);
  for (const ix of [-0.14, 0.14]) {
    addCylinder(root, 0.016, 0.020, 0.050, 6, lsx + ix, 4.39, lsz, mats.insulator, false, false);
  }
  // Grounded anchor peg & thin angled stay wire anchored cleanly inside footprint edge
  addCylinder(root, 0.022, 0.028, 0.14, 8, -5.64, 0.03, 1.66, mats.wroughtIron, true, true);
  addThinWire(
    root,
    new THREE.Vector3(lsx - 0.02, 4.05, lsz + 0.02),
    new THREE.Vector3(-5.64, 0.06, 1.66),
    0.0,
    0.007,
    mats.wroughtIron,
  );
  // Subtle wire spanning between left twin poles (never crossing the central gate opening)
  addThinWire(
    root,
    new THREE.Vector3(lsx + 0.14, 4.39, lsz),
    new THREE.Vector3(lcx - 0.24, 3.35, lcz),
    0.18,
    0.008,
    mats.wroughtIron,
  );
  addThinWire(
    root,
    new THREE.Vector3(lsx - 0.14, 4.39, lsz),
    new THREE.Vector3(-5.02, 2.62, 0.90),
    0.14,
    0.008,
    mats.wroughtIron,
  );
}

/**
 * Builds the GEC Sheikhpura main entrance gate (matched closely to shkDrone15.png & shkDrone4.png).
 * Footprint: 12 wide (X) x 4 deep (Z), grounded at y = 0, outer approach facing +Z.
 * Left splayed ivory guardhouse with terracotta-red bands & flat white roof covering pedestrian gate;
 * center 4-bay maroon barred double gate with no overhead arch; right splayed wall monument;
 * thin flanking utility poles at outer wings preserving camera clearances.
 */
export function buildGate(parent: THREE.Group): void {
  const root = new THREE.Group();
  root.name = 'gec-main-gate';
  parent.add(root);

  const wallTex = createIvoryWallTextures();
  const flatIvoryTex = createFlatPlasterTextures(8147, '#e6dfd0', 14, 0.06);
  const roofWhiteTex = createFlatPlasterTextures(8171, '#edeae2', 12, 0.05);
  const roofDeckLeftTex = createRoofDeckTextures(8191, '#eae7e1', '#b8b1a7', 0.16);
  const roofDeckRightTex = createRoofDeckTextures(8209, '#c7c0b7', '#8d857b', 0.30);
  const redBandTex = createRedBandTextures();
  const copingTex = createStoneCopingTextures();
  const plinthTex = createPlinthStoneTextures();
  const roadTex = createRoadApronTextures();
  const walkwayTex = createFlatPlasterTextures(8291, '#ccc3b0', 22, 0.12);
  const maroonSteelTex = createMaroonSteelTextures();

  const mats: GateMaterials = {
    wallIvory: new THREE.MeshStandardMaterial({
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: wallTex.roughnessMap,
      roughness: 0.97,
      metalness: 0.0,
    }),
    flatIvory: new THREE.MeshStandardMaterial({
      map: flatIvoryTex.map,
      bumpMap: flatIvoryTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: flatIvoryTex.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
    }),
    roofWhite: new THREE.MeshStandardMaterial({
      map: roofWhiteTex.map,
      bumpMap: roofWhiteTex.bumpMap,
      bumpScale: 0.016,
      roughnessMap: roofWhiteTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
    roofDeckLeft: new THREE.MeshStandardMaterial({
      map: roofDeckLeftTex.map,
      bumpMap: roofDeckLeftTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: roofDeckLeftTex.roughnessMap,
      roughness: 0.98,
      metalness: 0.0,
    }),
    roofDeckRight: new THREE.MeshStandardMaterial({
      map: roofDeckRightTex.map,
      bumpMap: roofDeckRightTex.bumpMap,
      bumpScale: 0.032,
      roughnessMap: roofDeckRightTex.roughnessMap,
      roughness: 0.99,
      metalness: 0.0,
    }),
    redBand: new THREE.MeshStandardMaterial({
      map: redBandTex.map,
      bumpMap: redBandTex.bumpMap,
      bumpScale: 0.022,
      roughnessMap: redBandTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
    copingStone: new THREE.MeshStandardMaterial({
      map: copingTex.map,
      bumpMap: copingTex.bumpMap,
      bumpScale: 0.034,
      roughnessMap: copingTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.0,
    }),
    plinthStone: new THREE.MeshStandardMaterial({
      map: plinthTex.map,
      bumpMap: plinthTex.bumpMap,
      bumpScale: 0.046,
      roughnessMap: plinthTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
    road: new THREE.MeshStandardMaterial({
      map: roadTex.map,
      bumpMap: roadTex.bumpMap,
      bumpScale: 0.026,
      roughnessMap: roadTex.roughnessMap,
      roughness: 0.97,
      metalness: 0.0,
    }),
    walkway: new THREE.MeshStandardMaterial({
      map: walkwayTex.map,
      bumpMap: walkwayTex.bumpMap,
      bumpScale: 0.024,
      roughnessMap: walkwayTex.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
    }),
    gateMaroon: new THREE.MeshStandardMaterial({
      map: maroonSteelTex.map,
      bumpMap: maroonSteelTex.bumpMap,
      bumpScale: 0.014,
      roughnessMap: maroonSteelTex.roughnessMap,
      roughness: 0.28,
      metalness: 0.78,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      color: 0x191c22,
      roughness: 0.21,
      metalness: 0.90,
    }),
    concretePole: new THREE.MeshStandardMaterial({
      color: 0xaaa295,
      roughness: 0.95,
      metalness: 0.0,
    }),
    doorWood: new THREE.MeshStandardMaterial({
      color: 0x4f3225,
      roughness: 0.76,
      metalness: 0.02,
    }),
    windowCavity: new THREE.MeshStandardMaterial({
      color: 0x0f1317,
      roughness: 1.0,
      metalness: 0.0,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x1c313f,
      roughness: 0.06,
      metalness: 0.88,
    }),
    meterPanel: new THREE.MeshStandardMaterial({
      color: 0x44474d,
      roughness: 0.32,
      metalness: 0.72,
    }),
    sign: new THREE.MeshStandardMaterial({
      map: createCollegeMonumentSignTexture(),
      roughness: 0.22,
      metalness: 0.38,
    }),
    noticeBlue: new THREE.MeshStandardMaterial({
      map: createBlueNoticeTexture(),
      roughness: 0.28,
      metalness: 0.14,
    }),
    securityPlate: new THREE.MeshStandardMaterial({
      map: createSecurityPlateTexture(),
      roughness: 0.22,
      metalness: 0.36,
    }),
    gateBrass: new THREE.MeshStandardMaterial({
      color: 0xd4a952,
      roughness: 0.22,
      metalness: 0.93,
    }),
    globe: new THREE.MeshStandardMaterial({
      color: 0xf6eed6,
      emissive: 0xffd592,
      emissiveIntensity: 0.36,
      roughness: 0.24,
      metalness: 0.04,
    }),
    insulator: new THREE.MeshStandardMaterial({
      color: 0xded8ce,
      roughness: 0.18,
      metalness: 0.06,
    }),
    drainPipe: new THREE.MeshStandardMaterial({
      color: 0x52504c,
      roughness: 0.44,
      metalness: 0.48,
    }),
    dampGuard: new THREE.MeshStandardMaterial({
      color: 0x3e3b37,
      roughness: 0.90,
      metalness: 0.04,
    }),
    windowInterior: new THREE.MeshStandardMaterial({
      map: createWindowInteriorTexture(),
      emissive: 0xd9a86c,
      emissiveIntensity: 0.16,
      roughness: 0.95,
      metalness: 0.0,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  };

  const sharedGeoms: GateSharedGeoms = {
    brassOrbSmall: new THREE.SphereGeometry(0.022, 10, 8),
    spearTipTall: new THREE.CylinderGeometry(0.002, 0.015, 0.056, 4),
    spearTipShort: new THREE.CylinderGeometry(0.002, 0.013, 0.042, 4),
    spearCollar: new THREE.CylinderGeometry(0.013, 0.013, 0.012, 8),
    railCollar: new THREE.BoxGeometry(0.030, 0.034, 0.032),
  };

  // 1. Concrete entrance apron, pedestrian walkway strip & kerbs
  buildApronAndCurbs(root, mats);

  // 2. Left splayed ivory guardhouse with red bands, flat white roof & covered pedestrian gate
  buildLeftGuardhouseComplex(root, mats, sharedGeoms);

  // 3. Right narrow security panel bay + splayed flat-roofed wall monument
  buildRightMonumentComplex(root, mats);

  // 4. Outer compound wall end piers & stub walls connecting seamlessly to PERIMETER_WALL
  buildPerimeterJoins(root, mats);

  // 5. Center 4-bay maroon barred double vehicular gate (closed, recessed slightly, NO overhead arch)
  const leftLeaf = new THREE.Group();
  leftLeaf.position.set(-1.44, 0, 0.14);
  buildMaroonBarredLeaf(leftLeaf, 1.70, 0.10, 1.66, 1, 2, 9, mats, sharedGeoms);
  root.add(leftLeaf);

  const rightLeaf = new THREE.Group();
  rightLeaf.position.set(2.00, 0, 0.14);
  buildMaroonBarredLeaf(rightLeaf, 1.70, 0.10, 1.66, -1, 2, 9, mats, sharedGeoms);
  root.add(rightLeaf);

  // Subtle soft contact shadow line beneath closed double gate leaves
  addContactShadow(root, 3.54, 0.34, 0.28, 0.0455, 0.14, mats.contactShadow);

  // 6. Slender utility poles flanking left & right outer wings
  buildUtilityPoles(root, mats);

  mergeStaticGroup(root);
}
