import { tapriKitchen } from './tapriFood';
import {
  buildTapriRearExtension,
  buildUnifiedShopShell,
  createShopExteriorMaterials,
  SHOP_AWNING_BACK_Y,
  SHOP_AWNING_BACK_Z,
  SHOP_AWNING_FRONT_Y,
  SHOP_AWNING_FRONT_Z,
  SHOP_SIGN_Y,
  SHOP_SIGN_Z,
  SHOP_W,
  SHOP_WALL_TOP_Y,
} from './shopExterior';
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

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createNoisyBumpTexture(
  width: number,
  height: number,
  seed: number,
  opts: {
    streakX?: number;
    streakY?: number;
    speckleCount?: number;
    plankCount?: number;
    weaveStep?: number;
    ringStep?: number;
  },
): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeCanvasTexture(
    width,
    height,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      if (opts.plankCount) {
        const pw = w / opts.plankCount;
        for (let i = 0; i < opts.plankCount; i += 1) {
          const v = 112 + Math.round((rand() - 0.5) * 28);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(i * pw, 0, pw, h);
          ctx.fillStyle = '#363636';
          ctx.fillRect(i * pw, 0, 2, h);
        }
      }

      if (opts.ringStep) {
        for (let y = 0; y < h; y += opts.ringStep) {
          const v = 104 + Math.round(rand() * 48);
          ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
          ctx.fillRect(0, y, w, Math.max(1, opts.ringStep * 0.45));
        }
      }

      if (opts.weaveStep) {
        const step = opts.weaveStep;
        for (let y = 0; y < h; y += step) {
          ctx.fillStyle = (Math.floor(y / step) % 2 === 0) ? 'rgba(205,205,205,0.28)' : 'rgba(62,62,62,0.28)';
          ctx.fillRect(0, y, w, step * 0.5);
        }
        for (let x = 0; x < w; x += step) {
          ctx.fillStyle = (Math.floor(x / step) % 2 === 0) ? 'rgba(210,210,210,0.26)' : 'rgba(64,64,64,0.26)';
          ctx.fillRect(x, 0, step * 0.5, h);
        }
      }

      if (opts.streakX) {
        for (let i = 0; i < opts.streakX; i += 1) {
          const v = rand() > 0.5 ? 168 : 88;
          ctx.fillStyle = `rgba(${v},${v},${v},${0.08 + rand() * 0.14})`;
          ctx.fillRect(rand() * w, rand() * h, 14 + rand() * 38, 1.5 + rand() * 1.5);
        }
      }

      if (opts.streakY) {
        for (let i = 0; i < opts.streakY; i += 1) {
          const v = rand() > 0.5 ? 166 : 86;
          ctx.fillStyle = `rgba(${v},${v},${v},${0.08 + rand() * 0.14})`;
          ctx.fillRect(rand() * w, rand() * h, 1.5 + rand() * 1.5, 16 + rand() * 44);
        }
      }

      const speckles = opts.speckleCount ?? 900;
      for (let i = 0; i < speckles; i += 1) {
        const v = rand() > 0.5 ? 178 : 74;
        ctx.fillStyle = `rgba(${v},${v},${v},${0.08 + rand() * 0.14})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    THREE.NoColorSpace,
  );
}

function createTimberTexture(seed: number, baseRgb: readonly [number, number, number]): THREE.CanvasTexture {
  const rand = createRng(seed);
  const [br, bg, bb] = baseRgb;
  return makeCanvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = `rgb(${br},${bg},${bb})`;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic wood grain fibers
    for (let y = 0; y < h; y += 2) {
      const wave = Math.sin(y * 0.19) * 8;
      const d = Math.round((rand() - 0.5) * 18 + wave * 0.45);
      ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, br + d))},${Math.max(0, Math.min(255, bg + d - 2))},${Math.max(0, Math.min(255, bb + d - 4))},${0.2 + rand() * 0.2})`;
      ctx.fillRect(0, y, w, 2);
    }

    // Two subtle plank seams
    ctx.fillStyle = 'rgba(34, 20, 10, 0.34)';
    ctx.fillRect(0, h * 0.33, w, 1.8);
    ctx.fillRect(0, h * 0.67, w, 1.8);

    // Tiny weathered knot & edge scuffs
    for (let i = 0; i < 3; i += 1) {
      const kx = 28 + rand() * (w - 56);
      const ky = 16 + rand() * (h - 32);
      ctx.strokeStyle = 'rgba(42, 24, 12, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 9 + rand() * 6, 3.5 + rand() * 2, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function createBrushedMetalTexture(seed: number, baseRgb: readonly [number, number, number]): THREE.CanvasTexture {
  const rand = createRng(seed);
  const [br, bg, bb] = baseRgb;
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = `rgb(${br},${bg},${bb})`;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 1.5) {
      const light = rand() > 0.48;
      ctx.fillStyle = light
        ? `rgba(255,255,255,${0.04 + rand() * 0.08})`
        : `rgba(54,58,64,${0.04 + rand() * 0.08})`;
      ctx.fillRect(0, y, w, 1.2);
    }
    for (let i = 0; i < 12; i += 1) {
      const px = rand() * w;
      const py = rand() * h;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 16);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(255,248,236,0.08)' : 'rgba(62,56,48,0.09)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 16, py - 16, 32, 32);
    }
  });
}

/* -------------------------------------------------------------------------- */
/*  Procedural Textures                                                       */
/* -------------------------------------------------------------------------- */

function createGroundPadTexture(): THREE.CanvasTexture {
  const rand = createRng(7103);
  return makeCanvasTexture(320, 224, (ctx, w, h) => {
    ctx.fillStyle = '#aba08b';
    ctx.fillRect(0, 0, w, h);

    // Subtle concrete & packed-earth grain
    for (let i = 0; i < 4800; i += 1) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const d = Math.round((rand() - 0.5) * 30);
      const r = 166 + d;
      ctx.fillStyle = `rgba(${r}, ${r - 12}, ${r - 28}, 0.24)`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Worn footpath dust darkening around bench and front counter
    const footGrad = ctx.createRadialGradient(w * 0.42, h * 0.7, 10, w * 0.42, h * 0.7, 92);
    footGrad.addColorStop(0, 'rgba(92, 74, 54, 0.22)');
    footGrad.addColorStop(1, 'rgba(92, 74, 54, 0)');
    ctx.fillStyle = footGrad;
    ctx.fillRect(0, 0, w, h);

    // Damp wash stain near stall side corner
    ctx.fillStyle = 'rgba(72, 62, 50, 0.16)';
    ctx.beginPath();
    ctx.ellipse(w * 0.36, h * 0.36, 48, 30, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Hairline concrete crack near right side
    ctx.strokeStyle = 'rgba(68, 58, 46, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.68, h * 0.24);
    ctx.lineTo(w * 0.72, h * 0.44);
    ctx.lineTo(w * 0.77, h * 0.52);
    ctx.stroke();

    // Faint chai drop speckles near bench
    for (let i = 0; i < 24; i += 1) {
      ctx.fillStyle = `rgba(98, 60, 32, ${0.12 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.arc(w * (0.28 + rand() * 0.28), h * (0.58 + rand() * 0.22), 1 + rand() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createWeatheredTealWoodTexture(): THREE.CanvasTexture {
  const rand = createRng(7309);
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2f6972';
    ctx.fillRect(0, 0, w, h);

    // Plank seams & subtle vertical color variation
    const planks = 6;
    const pw = w / planks;
    for (let i = 0; i < planks; i += 1) {
      const shift = Math.round((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${47 + shift}, ${105 + shift}, ${114 + shift})`;
      ctx.fillRect(i * pw, 0, pw, h);
      ctx.fillStyle = 'rgba(18, 40, 44, 0.35)';
      ctx.fillRect(i * pw, 0, 2, h);
    }

    // Brush grain & slight paint wear
    for (let i = 0; i < 420; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(84, 146, 152, 0.14)' : 'rgba(22, 48, 52, 0.16)';
      ctx.fillRect(x, y, 2, 14 + rand() * 34);
    }

    // Lower splash/dust weathering
    const dust = ctx.createLinearGradient(0, h * 0.65, 0, h);
    dust.addColorStop(0, 'rgba(110, 88, 62, 0)');
    dust.addColorStop(1, 'rgba(110, 88, 62, 0.36)');
    ctx.fillStyle = dust;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);

    // Tiny pale chipped wood flecks near edges
    for (let i = 0; i < 36; i += 1) {
      const ex = rand() < 0.5 ? rand() * 18 : w - rand() * 18;
      const ey = rand() * h;
      ctx.fillStyle = 'rgba(148, 112, 74, 0.45)';
      ctx.fillRect(ex, ey, 3 + rand() * 5, 2 + rand() * 4);
    }
  });
}

function createCounterWoodTexture(): THREE.CanvasTexture {
  const rand = createRng(7411);
  return makeCanvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#754e30';
    ctx.fillRect(0, 0, w, h);

    // Horizontal wood grain bands
    for (let y = 0; y < h; y += 3) {
      const a = 0.06 + rand() * 0.12;
      ctx.fillStyle = rand() > 0.5 ? `rgba(142, 98, 60, ${a})` : `rgba(52, 30, 16, ${a})`;
      ctx.fillRect(0, y, w, 2 + rand() * 2);
    }

    // Two plank joints
    ctx.fillStyle = 'rgba(42, 24, 12, 0.45)';
    ctx.fillRect(0, h * 0.34, w, 2);
    ctx.fillRect(0, h * 0.68, w, 2);

    // Authentic subtle chai kulhad ring stains
    for (let i = 0; i < 9; i += 1) {
      const rx = 28 + rand() * (w - 56);
      const ry = 18 + rand() * (h - 36);
      ctx.strokeStyle = `rgba(56, 28, 12, ${0.18 + rand() * 0.2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 7 + rand() * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function drawPaintedKulhadMotif(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // Hand-painted steaming kulhad silhouette
  ctx.fillStyle = '#7c281c';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(14, -8);
  ctx.lineTo(9, 16);
  ctx.lineTo(-9, 16);
  ctx.closePath();
  ctx.fill();
  // Rim highlight
  ctx.fillStyle = '#f2e0b4';
  ctx.fillRect(-15, -10, 30, 3.5);
  // Tiny cream decorative band
  ctx.fillStyle = '#e7b952';
  ctx.fillRect(-11, 2, 22, 3);
  // Two wavy steam strokes
  ctx.strokeStyle = '#7c281c';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const sx of [-5, 5]) {
    ctx.beginPath();
    ctx.moveTo(sx, -15);
    ctx.quadraticCurveTo(sx - 4, -22, sx + 1, -28);
    ctx.stroke();
  }
  ctx.restore();
}

function createChaiSignTexture(seed: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeCanvasTexture(640, 240, (ctx, w, h) => {
    // Sun-faded mustard-ochre painted tin base (slightly brighter up top, grimy below)
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ffdc62');
    bg.addColorStop(0.55, '#ffca39');
    bg.addColorStop(1, '#dfaa2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle hand-brushed horizontal paint texture
    for (let y = 0; y < h; y += 5) {
      const alpha = 0.05 + rand() * 0.08;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255, 240, 194, ${alpha})` : `rgba(148, 92, 20, ${alpha})`;
      ctx.fillRect(0, y, w, 2 + rand() * 3);
    }

    // Soft patchy sun-fade mottling
    for (let i = 0; i < 18; i += 1) {
      const mx = rand() * w;
      const my = rand() * h;
      const mr = 24 + rand() * 58;
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      mg.addColorStop(0, rand() > 0.5 ? 'rgba(250, 232, 178, 0.16)' : 'rgba(138, 76, 20, 0.12)');
      mg.addColorStop(1, 'rgba(138, 76, 20, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }

    // Hand-painted brick-red double border with slight organic stroke wobble
    const strokeWobblyRect = (
      x: number,
      y: number,
      rw: number,
      rh: number,
      color: string,
      lw: number,
      wobble: number,
    ): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const steps = 16;
      const addEdge = (x0: number, y0: number, x1: number, y1: number, first: boolean): void => {
        for (let s = first ? 0 : 1; s <= steps; s += 1) {
          const u = s / steps;
          const jx = (rand() - 0.5) * wobble;
          const jy = (rand() - 0.5) * wobble;
          const px = x0 + (x1 - x0) * u + jx;
          const py = y0 + (y1 - y0) * u + jy;
          if (first && s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      };
      addEdge(x, y, x + rw, y, true);
      addEdge(x + rw, y, x + rw, y + rh, false);
      addEdge(x + rw, y + rh, x, y + rh, false);
      addEdge(x, y + rh, x, y, false);
      ctx.closePath();
      ctx.stroke();
    };

    strokeWobblyRect(12, 12, w - 24, h - 24, '#7d241b', 11, 1.5);
    strokeWobblyRect(24, 24, w - 48, h - 48, '#f5ebd1', 3.5, 1.0);
    strokeWobblyRect(31, 31, w - 62, h - 62, '#9c3626', 2.5, 0.8);

    // Traditional small corner diamond motifs
    for (const [cx, cy] of [
      [44, 44],
      [w - 44, 44],
      [44, h - 44],
      [w - 44, h - 44],
    ] as const) {
      ctx.fillStyle = '#7d241b';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx, cy + 8);
      ctx.lineTo(cx - 8, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5ebd1';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flanked hand-painted steaming kulhad icons
    drawPaintedKulhadMotif(ctx, 81, h * 0.49, 0.92);
    drawPaintedKulhadMotif(ctx, w - 81, h * 0.49, 0.92);

    // Bold hand-lettered Hindi "गौतम जी की चाय" with crisp painted offset shadow
    const devanagariFont =
      '"Kohinoor Devanagari", "Noto Sans Devanagari", "Devanagari Sangam MN", "Mangal", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const paintLine = (text: string, y: number, width: number) => {
      ctx.font = `bold 96px ${devanagariFont}`;
      const ink = ctx.measureText(text);
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.scale(width / ink.width, 78 / (ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent));
      const baseline = (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2;
      ctx.fillStyle = '#ffe99b';
      ctx.fillText(text, -1, baseline - 2);
      ctx.fillStyle = '#52130e';
      ctx.fillText(text, 0, baseline);
      ctx.restore();
    };
    paintLine('गौतम जी', 75, 394);
    paintLine('की चाय', 165, 342);

    // Four rusted corner mounting nail/bolt spots + soft vertical rust drip streaks
    for (const [bx, by] of [
      [34, 24],
      [w - 34, 24],
      [34, h - 24],
      [w - 34, h - 24],
    ] as const) {
      // Rust bleed halo
      const halo = ctx.createRadialGradient(bx, by, 2, bx, by, 18);
      halo.addColorStop(0, 'rgba(98, 42, 22, 0.55)');
      halo.addColorStop(1, 'rgba(98, 42, 22, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();

      // Downward rain-rust streak from upper bolts
      if (by < h * 0.5) {
        const drip = ctx.createLinearGradient(bx, by, bx, by + 54);
        drip.addColorStop(0, 'rgba(104, 48, 24, 0.34)');
        drip.addColorStop(1, 'rgba(104, 48, 24, 0)');
        ctx.fillStyle = drip;
        ctx.fillRect(bx - 3, by + 2, 6, 54);
      }

      // Iron bolt head
      ctx.fillStyle = '#3b2c25';
      ctx.beginPath();
      ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#75665b';
      ctx.beginPath();
      ctx.arc(bx - 1.2, by - 1.2, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chipped paint & edge rust flecks (focused on edges so lettering stays crisp)
    for (let i = 0; i < 64; i += 1) {
      const edge = i % 4;
      let cx = rand() * w;
      let cy = rand() * h;
      if (edge === 0) cy = rand() * 20;
      else if (edge === 1) cy = h - rand() * 24;
      else if (edge === 2) cx = rand() * 22;
      else cx = w - rand() * 22;

      ctx.fillStyle = rand() > 0.38 ? 'rgba(96, 46, 26, 0.55)' : 'rgba(66, 54, 46, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 2 + rand() * 6, 1.5 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle rain-grime bottom band
    const grime = ctx.createLinearGradient(0, h - 38, 0, h);
    grime.addColorStop(0, 'rgba(72, 46, 20, 0)');
    grime.addColorStop(1, 'rgba(62, 38, 18, 0.28)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, h - 38, w, 38);

    // Very sparse micro paint-wear specs over face (keeps "गौतम जी की चाय" boldly readable)
    for (let i = 0; i < 28; i += 1) {
      ctx.fillStyle = 'rgba(232, 194, 108, 0.42)';
      ctx.fillRect(60 + rand() * (w - 120), 40 + rand() * (h - 90), 2 + rand() * 3, 2);
    }
  });
}

function createSnackPacketTexture(opts: {
  bgTop: string;
  bgBottom: string;
  accent: string;
  badge: string;
  stripe: string;
  label: string;
}): THREE.CanvasTexture {
  return makeCanvasTexture(128, 160, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, opts.bgTop);
    grad.addColorStop(1, opts.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Metallic foil crimp ridges top & bottom
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = 'rgba(20,20,20,0.22)';
    for (let x = 0; x < w; x += 6) {
      ctx.fillRect(x, 0, 2, 12);
      ctx.fillRect(x, h - 12, 2, 12);
    }

    // Diagonal brand ribbon band
    ctx.save();
    ctx.translate(w / 2, h * 0.42);
    ctx.rotate(-0.14);
    ctx.fillStyle = opts.accent;
    ctx.fillRect(-w * 0.65, -24, w * 1.3, 42);
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(-w * 0.65, -24, w * 1.3, 4);
    ctx.fillRect(-w * 0.65, 14, w * 1.3, 4);
    ctx.restore();

    // Central oval graphic badge (chips/snack bowl illusion)
    ctx.fillStyle = opts.badge;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.68, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff6dc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Little golden chip discs inside badge
    ctx.fillStyle = opts.stripe;
    for (const [cx, cy, r] of [
      [-14, 2, 9],
      [0, -4, 10],
      [14, 3, 9],
    ] as const) {
      ctx.beginPath();
      ctx.arc(w / 2 + cx, h * 0.68 + cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Price circle corner stamp ("₹5")
    ctx.fillStyle = '#fff9ea';
    ctx.beginPath();
    ctx.arc(w - 22, 28, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991e16';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₹5', w - 22, 29);

    // Bold short product label
    ctx.fillStyle = '#fffdf5';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(opts.label, w / 2, h * 0.42);

    // Glossy foil crinkle sheen
    const sheen = ctx.createLinearGradient(0, 0, w, 0);
    sheen.addColorStop(0.18, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.32, 'rgba(255,255,255,0.28)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  });
}

function createKulhadTexture(teaStained: boolean): THREE.CanvasTexture {
  const rand = createRng(teaStained ? 7517 : 7503);
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    // Remember LatheGeometry UV.y goes 0 at start (bottom center) -> 1 at inner bottom
    // Outer wall sits roughly around v = 0.08..0.55, rim around 0.55..0.64, inner wall 0.64..1.0
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0.0, '#9c5230');
    grad.addColorStop(0.35, '#b8663d');
    grad.addColorStop(0.58, '#c57246');
    grad.addColorStop(0.65, teaStained ? '#6a361b' : '#b25e37');
    grad.addColorStop(1.0, teaStained ? '#532610' : '#964b29');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle potter's wheel throwing rings
    for (let y = 0; y < h; y += 5) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(232, 166, 118, 0.14)' : 'rgba(78, 34, 16, 0.15)';
      ctx.fillRect(0, y, w, 2);
    }

    // Fine earthen kiln grain
    for (let i = 0; i < 650; i += 1) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(218, 152, 102, 0.16)' : 'rgba(62, 28, 14, 0.18)';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }

    if (teaStained) {
      // Dark amber tea stain ring around lip & outer drip streaks
      const rimBandY = h * 0.41;
      ctx.fillStyle = 'rgba(74, 34, 14, 0.55)';
      ctx.fillRect(0, rimBandY - 4, w, 12);
      for (let i = 0; i < 14; i += 1) {
        const dx = rand() * w;
        const dh = 10 + rand() * 34;
        const dg = ctx.createLinearGradient(dx, rimBandY + 4, dx, rimBandY + 4 + dh);
        dg.addColorStop(0, 'rgba(66, 30, 12, 0.52)');
        dg.addColorStop(1, 'rgba(66, 30, 12, 0)');
        ctx.fillStyle = dg;
        ctx.fillRect(dx, rimBandY + 4, 3 + rand() * 5, dh);
      }
    }
  });
}

function createAluminumKettleTexture(): THREE.CanvasTexture {
  const rand = createRng(7601);
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    // Heat-darkened soot-kissed bottom fading into brushed warm aluminum
    grad.addColorStop(0.0, '#4a4540');
    grad.addColorStop(0.14, '#7d776f');
    grad.addColorStop(0.26, '#b8bdc0');
    grad.addColorStop(0.75, '#c8ced2');
    grad.addColorStop(1.0, '#b6bcc1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Fine spun-aluminum horizontal brushing
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(255,255,255,${0.05 + rand() * 0.08})`
          : `rgba(60,64,68,${0.04 + rand() * 0.08})`;
      ctx.fillRect(0, y, w, 1.5);
    }

    // Subtle tea-amber heat tint patches near lower belly
    for (let i = 0; i < 10; i += 1) {
      const px = rand() * w;
      const py = h * (0.68 + rand() * 0.24);
      const rg = ctx.createRadialGradient(px, py, 2, px, py, 18);
      rg.addColorStop(0, 'rgba(116, 74, 38, 0.24)');
      rg.addColorStop(1, 'rgba(116, 74, 38, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(px - 18, py - 18, 36, 36);
    }
  });
}

function createBiscuitStackTexture(baseColor: string, edgeColor: string): THREE.CanvasTexture {
  const rand = createRng(7709);
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);
    // Horizontal layered stacked biscuits
    const layers = 11;
    const lh = h / layers;
    for (let i = 0; i < layers; i += 1) {
      const y = i * lh;
      const shade = (rand() - 0.5) * 16;
      ctx.fillStyle = shade > 0 ? `rgba(255,235,190,0.18)` : `rgba(88,48,18,0.18)`;
      ctx.fillRect(0, y, w, lh - 2);
      ctx.fillStyle = edgeColor;
      ctx.fillRect(0, y + lh - 2.2, w, 2.2);
    }
    // Subtle baked crumb speckles
    for (let i = 0; i < 350; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(92,48,16,0.2)' : 'rgba(255,228,176,0.16)';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });
}

function createJarLabelTexture(accent: string, text: string): THREE.CanvasTexture {
  return makeCanvasTexture(160, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f4ebd4';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = accent;
    ctx.fillRect(4, 4, w - 8, 12);
    ctx.fillStyle = '#3b2416';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h * 0.62);
  });
}

function createGamchhaTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    // Classic red & cream Indian checked cotton towel
    ctx.fillStyle = '#f0e5cc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(176, 44, 34, 0.78)';
    for (let i = 0; i < w; i += 24) {
      ctx.fillRect(i, 0, 8, h);
      ctx.fillRect(0, i, w, 8);
    }
    ctx.fillStyle = 'rgba(130, 26, 18, 0.55)';
    for (let i = 14; i < w; i += 24) {
      ctx.fillRect(i, 0, 3, h);
      ctx.fillRect(0, i, w, 3);
    }
  });
}

function createMenuBoardTexture(): THREE.CanvasTexture {
  const rand = createRng(8209);
  return makeCanvasTexture(256, 340, (ctx, w, h) => {
    // Deep warm slate-green chalkboard wash
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#22332c');
    bg.addColorStop(0.55, '#1b2a24');
    bg.addColorStop(1, '#15211c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle chalk-dust smudge mottling
    for (let i = 0; i < 22; i += 1) {
      const mx = rand() * w;
      const my = rand() * h;
      const mr = 18 + rand() * 44;
      const mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
      mg.addColorStop(0, `rgba(232, 224, 204, ${0.025 + rand() * 0.045})`);
      mg.addColorStop(1, 'rgba(232, 224, 204, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }

    // Crisp retro double chalk border
    ctx.strokeStyle = 'rgba(244, 224, 178, 0.72)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = 'rgba(218, 172, 92, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    // Small chalk header
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8d78e';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('CHAI TAPRI', w / 2, 46);

    // Subtle warm chalk underline divider
    ctx.strokeStyle = 'rgba(248, 215, 142, 0.68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 68);
    ctx.lineTo(w - 40, 68);
    ctx.stroke();

    // Small steaming cup chalk emblem
    ctx.strokeStyle = 'rgba(246, 238, 218, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(w / 2, 85, 4, 0, Math.PI * 2);
    ctx.stroke();

    // Clean chalk menu items (NO fabricated prices)
    const items = [
      '• Masala Chai',
      '• Kulhad Chai',
      '• Adrak Chai',
      '• Bun Maska',
      '• Samosa',
      '• Biscuit',
    ];
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(246, 240, 224, 0.9)';
    ctx.font = '600 20px Georgia, serif';
    items.forEach((item, idx) => {
      const y = 118 + idx * 30;
      ctx.fillText(item, 32, y);
      // Soft faint dotted chalk guide rule beneath each line
      ctx.fillStyle = 'rgba(244, 224, 178, 0.14)';
      ctx.fillRect(32, y + 14, w - 64, 1);
      ctx.fillStyle = 'rgba(246, 240, 224, 0.9)';
    });

    // Bottom retro flourish
    ctx.strokeStyle = 'rgba(248, 215, 142, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(52, 294);
    ctx.lineTo(w - 52, 294);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2c777';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('GARMA GARAM', w / 2, 312);
  });
}

function createSteamWispTexture(): THREE.CanvasTexture {
  const rand = createRng(7813);
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Soft multi-lobe curling wisp puff (pure warm-white RGB, smooth alpha falloff)
    const lobes = 7;
    for (let i = 0; i < lobes; i += 1) {
      const lx = w * 0.5 + (rand() - 0.5) * 34;
      const ly = h * 0.5 + (rand() - 0.5) * 38;
      const lr = 22 + rand() * 28;
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
      g.addColorStop(0, 'rgba(248, 244, 236, 0.34)');
      g.addColorStop(0.5, 'rgba(244, 240, 232, 0.14)');
      g.addColorStop(1, 'rgba(244, 240, 232, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/* -------------------------------------------------------------------------- */
/*  Custom Procedural Geometry Helpers                                        */
/* -------------------------------------------------------------------------- */

function createTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const u = i / tubularSegments;
    curve.getPointAt(u, p);
    n.copy(frames.normals[i]!);
    b.copy(frames.binormals[i]!);
    // Slight flare at the very pouring lip for realistic aluminum rolled edge
    const lipFlare = u > 0.9 ? (u - 0.9) * 0.032 : 0;
    const r = radiusStart + (radiusEnd - radiusStart) * u + lipFlare;

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);
      const vx = p.x + r * (cos * n.x + sin * b.x);
      const vy = p.y + r * (cos * n.y + sin * b.y);
      const vz = p.z + r * (cos * n.z + sin * b.z);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegments, u);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * stride + j;
      const bIdx = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Right-handed Frenet (T, N, B): swap winding so normals point outward
      indices.push(a, d, bIdx);
      indices.push(bIdx, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a pillowed foil snack packet with crimped flat top/bottom edges.
 * Oriented facing +Z.
 */
function createSnackPacketGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const geom = new THREE.BoxGeometry(w, h, d, 4, 5, 1);
  const pos = geom.attributes['position'] as THREE.BufferAttribute;
  const hw = w * 0.5;
  const hh = h * 0.5;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / hw; // -1..1
    const ny = y / hh; // -1..1
    // Crimp top and bottom edges flat, puff center nicely like a foil pouch
    const nyAbs = Math.abs(ny);
    const crimpY = nyAbs > 0.78 ? 0.14 : Math.cos(ny * Math.PI * 0.58);
    const puffX = Math.max(0.28, Math.cos(nx * Math.PI * 0.44));
    const scaleZ = Math.max(0.14, crimpY * puffX * 1.45);
    pos.setZ(i, z * scaleZ);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function createKulhadGeometry(scale = 1): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.032 * scale, 0.0),
    new THREE.Vector2(0.034 * scale, 0.006 * scale),
    new THREE.Vector2(0.041 * scale, 0.042 * scale),
    new THREE.Vector2(0.048 * scale, 0.08 * scale),
    new THREE.Vector2(0.052 * scale, 0.091 * scale),
    new THREE.Vector2(0.05 * scale, 0.096 * scale),
    new THREE.Vector2(0.044 * scale, 0.095 * scale),
    new THREE.Vector2(0.042 * scale, 0.082 * scale),
    new THREE.Vector2(0.031 * scale, 0.012 * scale),
    new THREE.Vector2(0.0, 0.012 * scale),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

function createGlassJarGeometry(radius: number, height: number): THREE.BufferGeometry {
  const neckR = radius * 0.78;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.86, 0.0),
    new THREE.Vector2(radius * 0.96, height * 0.05),
    new THREE.Vector2(radius, height * 0.12),
    new THREE.Vector2(radius, height * 0.78),
    new THREE.Vector2(radius * 0.94, height * 0.88),
    new THREE.Vector2(neckR, height * 0.93),
    new THREE.Vector2(neckR, height),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function createSteelSaucerGeometry(radius = 0.062): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.58, 0.0),
    new THREE.Vector2(radius * 0.72, 0.004),
    new THREE.Vector2(radius * 0.96, 0.014),
    new THREE.Vector2(radius, 0.016),
    new THREE.Vector2(radius * 0.94, 0.017),
    new THREE.Vector2(radius * 0.68, 0.007),
    new THREE.Vector2(0.0, 0.005),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

function createSteelCupGeometry(scale = 1): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.025 * scale, 0.0),
    new THREE.Vector2(0.027 * scale, 0.006 * scale),
    new THREE.Vector2(0.032 * scale, 0.052 * scale),
    new THREE.Vector2(0.036 * scale, 0.072 * scale),
    new THREE.Vector2(0.039 * scale, 0.076 * scale),
    new THREE.Vector2(0.035 * scale, 0.077 * scale),
    new THREE.Vector2(0.032 * scale, 0.068 * scale),
    new THREE.Vector2(0.024 * scale, 0.008 * scale),
    new THREE.Vector2(0.0, 0.008 * scale),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

/* -------------------------------------------------------------------------- */
/*  Assembly Helpers                                                          */
/* -------------------------------------------------------------------------- */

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
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function addGlassBiscuitJar(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    radius: number;
    height: number;
    glassMat: THREE.Material;
    glassRimMat: THREE.Material;
    fillMat: THREE.Material;
    lidMat: THREE.Material;
    fillRatio: number;
    labelMat?: THREE.Material;
    labelYaw?: number;
    candyMats?: THREE.Material[];
    seed?: number;
  },
): void {
  const g = new THREE.Group();
  g.position.set(opts.x, opts.y, opts.z);

  // Inner contents (opaque, merged statically)
  const fillH = opts.height * Math.max(0.32, Math.min(0.76, opts.fillRatio));
  if (opts.candyMats && opts.candyMats.length > 0) {
    const rand = createRng(opts.seed ?? 99);
    const count = 14;
    for (let i = 0; i < count; i += 1) {
      const ang = rand() * Math.PI * 2;
      const rad = rand() * opts.radius * 0.56;
      const cy = 0.02 + rand() * (fillH - 0.025);
      const mat = opts.candyMats[i % opts.candyMats.length]!;
      const piece = new THREE.Mesh(new THREE.SphereGeometry(opts.radius * 0.24, 7, 5), mat);
      piece.scale.set(1.2, 0.72, 0.9);
      piece.position.set(Math.cos(ang) * rad, cy, Math.sin(ang) * rad);
      piece.rotation.set(rand() * 2, rand() * 3, rand() * 2);
      g.add(piece);
    }
  } else {
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(opts.radius * 0.84, opts.radius * 0.84, fillH, 12),
      opts.fillMat,
    );
    inner.position.y = fillH * 0.5 + 0.012;
    g.add(inner);
    // Top biscuit silhouette cap slightly tilted for charming realism
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(opts.radius * 0.74, opts.radius * 0.78, 0.018, 10),
      opts.fillMat,
    );
    topCap.position.set(0.005, fillH + 0.02, -0.004);
    topCap.rotation.z = 0.08;
    g.add(topCap);
  }

  // Optional vintage cream paper belly-band label
  if (opts.labelMat) {
    const lblH = opts.height * 0.28;
    const lbl = new THREE.Mesh(
      new THREE.CylinderGeometry(
        opts.radius * 1.008,
        opts.radius * 1.008,
        lblH,
        12,
        1,
        true,
        -0.95,
        1.9,
      ),
      opts.labelMat,
    );
    lbl.position.y = opts.height * 0.44;
    lbl.rotation.y = opts.labelYaw ?? 0;
    g.add(lbl);
  }

  // Subtle translucent glass rim highlight ring at shoulder, base & neck lip so jar reads at distance
  const shoulderRing = new THREE.Mesh(
    new THREE.TorusGeometry(opts.radius * 0.96, 0.005, 5, 16),
    opts.glassRimMat,
  );
  shoulderRing.rotation.x = Math.PI * 0.5;
  shoulderRing.position.y = opts.height * 0.82;
  g.add(shoulderRing);
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(opts.radius * 0.88, 0.0045, 5, 16),
    opts.glassRimMat,
  );
  baseRing.rotation.x = Math.PI * 0.5;
  baseRing.position.y = 0.007;
  g.add(baseRing);
  const neckRing = new THREE.Mesh(
    new THREE.TorusGeometry(opts.radius * 0.78, 0.004, 5, 14),
    opts.glassRimMat,
  );
  neckRing.rotation.x = Math.PI * 0.5;
  neckRing.position.y = opts.height * 0.96;
  g.add(neckRing);

  // Clear blown-glass jar shell (transparent => skipped by mergeStaticGroup for clean sorting)
  const jarShell = new THREE.Mesh(createGlassJarGeometry(opts.radius, opts.height), opts.glassMat);
  jarShell.renderOrder = 2;
  g.add(jarShell);

  // Screw-on fluted painted tin/plastic cap lid
  const lidR = opts.radius * 0.86;
  const lidH = Math.max(0.045, opts.height * 0.17);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(lidR * 0.96, lidR, lidH, 14), opts.lidMat);
  lid.position.y = opts.height + lidH * 0.35;
  lid.castShadow = true;
  g.add(lid);
  const lidLip = new THREE.Mesh(
    new THREE.CylinderGeometry(lidR * 1.04, lidR * 1.04, lidH * 0.28, 14),
    opts.lidMat,
  );
  lidLip.position.y = opts.height + lidH * 0.02;
  g.add(lidLip);

  parent.add(g);
}

function addStylizedFigure(
  parent: THREE.Object3D,
  opts: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    shirtMat: THREE.Material;
    pantMat: THREE.Material;
    skinMat: THREE.Material;
    hairMat: THREE.Material;
    kulhadGeo?: THREE.BufferGeometry;
    propMat?: THREE.Material;
    chaiMat?: THREE.Material;
    backpackMat?: THREE.Material;
  },
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(opts.x, opts.y, opts.z);
  g.rotation.y = opts.yaw;

  const addHeldCup = (cx: number, cy: number, cz: number): void => {
    if (!opts.propMat) return;
    if (opts.kulhadGeo) {
      const cup = new THREE.Mesh(opts.kulhadGeo, opts.propMat);
      cup.position.set(cx, cy - 0.036, cz);
      g.add(cup);
      if (opts.chaiMat) {
        const tea = new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), opts.chaiMat);
        tea.rotation.x = -Math.PI * 0.5;
        tea.position.set(cx, cy + 0.024, cz);
        g.add(tea);
      }
    } else {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.072, 8), opts.propMat);
      cup.position.set(cx, cy, cz);
      g.add(cup);
    }
  };

  {
    // Standing legs, torso, arms, head
    addBox(g, 0.12, 0.62, 0.12, -0.09, 0.31, 0, opts.pantMat);
    addBox(g, 0.12, 0.62, 0.12, 0.09, 0.31, 0, opts.pantMat);
    addBox(g, 0.36, 0.54, 0.22, 0, 0.89, 0, opts.shirtMat);
    addBox(g, 0.1, 0.42, 0.1, -0.23, 0.86, 0.04, opts.shirtMat);
    const rArm = addBox(g, 0.1, 0.4, 0.1, 0.23, 0.9, 0.12, opts.shirtMat);
    rArm.rotation.x = -0.78;
    addHeldCup(0.23, 0.98, 0.3);
    if (opts.backpackMat) {
      addBox(g, 0.3, 0.38, 0.15, 0, 0.91, -0.18, opts.backpackMat);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), opts.skinMat);
    head.position.set(0, 1.3, 0);
    head.castShadow = true;
    g.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      opts.hairMat,
    );
    hair.position.set(0, 1.32, -0.01);
    g.add(hair);
  }

  parent.add(g);
  return g;
}

function buildBicycle(
  parent: THREE.Object3D,
  x: number,
  z: number,
  yaw: number,
  frameMat: THREE.Material,
  metalMat: THREE.Material,
  tireMat: THREE.Material,
  seatMat: THREE.Material,
): void {
  const bike = new THREE.Group();
  // Seat bottom of both tires cleanly flush on ground pad top (y = 0.06)
  // Tire outer radius = 0.33 + 0.038 = 0.368, lean sideways (rotation.x) on kickstand
  bike.position.set(x, 0.06 + 0.038, z);
  // Lean around the bike's local axle line so yaw cannot lift one wheel.
  bike.rotation.set(0.085, yaw, 0, 'YXZ');

  const wheelR = 0.33;
  // Front (+0.52) & rear (-0.52) tires + metallic rims/hubs
  for (const wx of [-0.52, 0.52]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.038, 8, 20), tireMat);
    tire.position.set(wx, wheelR, 0);
    tire.castShadow = true;
    bike.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.04, 0.016, 6, 18), metalMat);
    rim.position.set(wx, wheelR, 0);
    bike.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), metalMat);
    hub.rotation.x = Math.PI * 0.5;
    hub.position.set(wx, wheelR, 0);
    bike.add(hub);
  }

  // Classic diamond roadster steel frame
  const addTube = (len: number, px: number, py: number, rz: number, mat = frameMat): void => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 6), mat);
    t.position.set(px, py, 0);
    t.rotation.z = rz;
    t.castShadow = true;
    bike.add(t);
  };
  addTube(0.56, -0.26, 0.36, 1.48); // chainstay
  addTube(0.58, -0.31, 0.58, -0.78); // seatstay
  addTube(0.56, -0.06, 0.61, 0.25); // seat tube
  addTube(0.58, 0.14, 0.8, 1.48); // top tube
  addTube(0.68, 0.18, 0.58, -0.82); // down tube
  addTube(0.64, 0.44, 0.62, 0.24); // front fork

  // Handlebars & grips
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), metalMat);
  bar.rotation.x = Math.PI * 0.5;
  bar.position.set(0.36, 0.96, 0);
  bike.add(bar);
  for (const gz of [-0.23, 0.23]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 6), tireMat);
    grip.rotation.x = Math.PI * 0.5;
    grip.position.set(0.35, 0.96, gz);
    bike.add(grip);
  }

  // Brown leather saddle + rear carrier rack + kickstand resting nicely on pad
  addBox(bike, 0.26, 0.065, 0.14, -0.14, 0.92, 0, seatMat);
  addBox(bike, 0.38, 0.03, 0.18, -0.52, 0.72, 0, metalMat);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 5), metalMat);
  stand.position.set(-0.22, 0.16, 0.13);
  stand.rotation.x = -0.38;
  bike.add(stand);

  parent.add(bike);
}

/**
 * Builds the classic rounded-belly Indian roadside aluminum chai kettle with
 * curved tapered spout, rolled lid collar, bakelite knob, riveted handle ears,
 * and insulated bail handle. Returns the spout tip position in parent space.
 */
function buildAluminumKettle(
  parent: THREE.Object3D,
  x: number,
  stoveTopY: number,
  z: number,
  yaw: number,
  kettleMat: THREE.Material,
  darkMetalMat: THREE.Material,
  boreMat: THREE.Material,
): THREE.Vector3 {
  const kettle = new THREE.Group();
  kettle.position.set(x, stoveTopY, z);
  kettle.rotation.y = yaw;

  // Authentic spun-aluminum kettle body profile (y=0 sits flush on stove grate)
  const bodyPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.168, 0.025),
    new THREE.Vector2(0.184, 0.072), // widest lower belly
    new THREE.Vector2(0.178, 0.125),
    new THREE.Vector2(0.154, 0.185), // classic inward conical waist
    new THREE.Vector2(0.158, 0.193), // rolled strengthening bead
    new THREE.Vector2(0.144, 0.212),
    new THREE.Vector2(0.12, 0.232), // shoulder curve
    new THREE.Vector2(0.114, 0.252), // upright mouth collar
    new THREE.Vector2(0.122, 0.258), // rolled rim lip
    new THREE.Vector2(0.106, 0.258),
    new THREE.Vector2(0.102, 0.236),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 20), kettleMat);
  body.castShadow = true;
  body.receiveShadow = true;
  kettle.add(body);

  // Domed aluminum lid + insulated bakelite knob
  const lidPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.292),
    new THREE.Vector2(0.048, 0.289),
    new THREE.Vector2(0.092, 0.273),
    new THREE.Vector2(0.112, 0.256),
    new THREE.Vector2(0.104, 0.246),
  ];
  const lid = new THREE.Mesh(new THREE.LatheGeometry(lidPts, 16), kettleMat);
  lid.castShadow = true;
  kettle.add(lid);

  const knobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.028, 8), kettleMat);
  knobStem.position.y = 0.302;
  kettle.add(knobStem);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.017, 0.024, 10), darkMetalMat);
  knob.position.y = 0.32;
  kettle.add(knob);

  // Subtle belly seam bead & steam-vent pinhole on domed lid for close-up realism
  const bellyBead = new THREE.Mesh(new THREE.TorusGeometry(0.181, 0.004, 5, 22), kettleMat);
  bellyBead.rotation.x = Math.PI * 0.5;
  bellyBead.position.y = 0.095;
  kettle.add(bellyBead);
  const lidRimBead = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.0045, 5, 18), kettleMat);
  lidRimBead.rotation.x = Math.PI * 0.5;
  lidRimBead.position.y = 0.258;
  kettle.add(lidRimBead);
  const steamVent = new THREE.Mesh(new THREE.CircleGeometry(0.006, 8), boreMat);
  steamVent.rotation.x = -Math.PI * 0.5 + 0.26;
  steamVent.position.set(0.058, 0.285, 0.022);
  kettle.add(steamVent);

  // Graceful S-curved tapered aluminum spout jutting from lower belly (-X side)
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.155, 0.068, 0),
    new THREE.Vector3(-0.228, 0.094, 0),
    new THREE.Vector3(-0.278, 0.168, 0),
    new THREE.Vector3(-0.305, 0.238, 0),
    new THREE.Vector3(-0.348, 0.268, 0),
  ]);
  const spoutGeo = createTaperedTubeGeometry(spoutCurve, 14, 12, 0.044, 0.019);
  const spout = new THREE.Mesh(spoutGeo, kettleMat);
  spout.castShadow = true;
  kettle.add(spout);

  // Dark inner bore cap slightly recessed at spout tip so it reads hollow
  const tipPt = spoutCurve.getPointAt(1.0);
  const tipTan = spoutCurve.getTangentAt(1.0).normalize();
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.017, 10), boreMat);
  bore.position.copy(tipPt).addScaledVector(tipTan, -0.004);
  bore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tipTan);
  kettle.add(bore);

  // Small welded base flange collar where spout meets belly
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.032, 10), kettleMat);
  collar.position.set(-0.168, 0.072, 0);
  collar.rotation.z = 1.25;
  kettle.add(collar);

  // Riveted aluminum handle lugs/ears + arched bail wire + bakelite top grip
  for (const sx of [-0.142, 0.142]) {
    const ear = addBox(kettle, 0.022, 0.07, 0.04, sx, 0.228, 0, kettleMat);
    ear.rotation.z = sx < 0 ? 0.25 : -0.25;
    for (const ry of [0.214, 0.24]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 5), darkMetalMat);
      rivet.position.set(sx + (sx < 0 ? -0.011 : 0.011), ry, 0);
      kettle.add(rivet);
    }
  }
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.142, 0.254, 0),
    new THREE.Vector3(-0.16, 0.36, 0),
    new THREE.Vector3(-0.08, 0.425, 0),
    new THREE.Vector3(0.0, 0.436, 0),
    new THREE.Vector3(0.08, 0.425, 0),
    new THREE.Vector3(0.16, 0.36, 0),
    new THREE.Vector3(0.142, 0.254, 0),
  ]);
  const bail = new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 18, 0.0085, 6, false), darkMetalMat);
  bail.castShadow = true;
  kettle.add(bail);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.13, 10), darkMetalMat);
  grip.rotation.z = Math.PI * 0.5;
  grip.position.set(0, 0.436, 0);
  kettle.add(grip);

  parent.add(kettle);

  // Compute exact world/parent-space spout tip coordinates for fine rising steam
  const tipLocal = tipPt.clone().addScaledVector(tipTan, 0.012);
  tipLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  return tipLocal.add(new THREE.Vector3(x, stoveTopY, z));
}

/* -------------------------------------------------------------------------- */
/*  Main Builder                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Builds a handcrafted Indian campus roadside chai tapri (6 wide x 4 deep, front +Z).
 * Grounded at y = 0. Includes weathered corrugated canopy, worn hand-painted
 * Devanagari "गौतम जी की चाय" sign, colorful hanging foil snack strips, clear glass biscuit
 * jars with visible biscuits, tea-stained terracotta kulhads with masala chai,
 * accurate spun-aluminum kettle with curved tapered spout, fine rising steam,
 * gas stove & LPG cylinder, wooden bench, parked roadster bicycle, chaiwala,
 * and students.
 *
 * Returns a bounded animation updater for fine rising steam, subtle breeze sway
 * on hanging snack strips, burner flame flicker, and gentle idle life.
 */
export function buildTapri(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'campus-chai-tapri';
  parent.add(root);

  const staticGroup = new THREE.Group();
  staticGroup.name = 'tapri-static';
  root.add(staticGroup);

  /* ---- Materials ---- */
  const groundBumpTex = createNoisyBumpTexture(256, 256, 7111, { speckleCount: 3600 });
  const groundMat = new THREE.MeshStandardMaterial({
    map: createGroundPadTexture(),
    bumpMap: groundBumpTex,
    bumpScale: 0.012,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const tealBumpTex = createNoisyBumpTexture(256, 256, 7319, {
    plankCount: 6,
    streakY: 320,
    speckleCount: 900,
  });
  const tealWoodMat = new THREE.MeshStandardMaterial({
    map: createWeatheredTealWoodTexture(),
    bumpMap: tealBumpTex,
    bumpScale: 0.01,
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.48,
  });
  const creamBumpTex = createNoisyBumpTexture(256, 256, 7349, { speckleCount: 2200 });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xe6decb,
    bumpMap: creamBumpTex,
    bumpScale: 0.006,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.48,
  });
  const darkWoodTex = createTimberTexture(7381, [111, 73, 44]);
  const darkWoodBumpTex = createNoisyBumpTexture(256, 128, 7393, {
    streakX: 300,
    speckleCount: 700,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    bumpMap: darkWoodBumpTex,
    bumpScale: 0.009,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.48,
  });
  const counterBumpTex = createNoisyBumpTexture(256, 128, 7421, {
    streakX: 360,
    speckleCount: 800,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    map: createCounterWoodTexture(),
    bumpMap: counterBumpTex,
    bumpScale: 0.009,
    roughness: 0.87,
    metalness: 0.0,
    envMapIntensity: 0.52,
  });
  const lightWoodTex = createTimberTexture(7451, [162, 116, 69]);
  const lightWoodMat = new THREE.MeshStandardMaterial({
    map: lightWoodTex,
    bumpMap: darkWoodBumpTex,
    bumpScale: 0.009,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });
  const signTex = createChaiSignTexture(7901);
  const signBumpTex = createNoisyBumpTexture(320, 120, 7907, {
    streakX: 220,
    speckleCount: 1100,
  });
  const signFrontMat = new THREE.MeshStandardMaterial({
    map: signTex,
    bumpMap: signBumpTex,
    bumpScale: 0.004,
    emissive: 0xffd27a,
    emissiveMap: signTex,
    emissiveIntensity: 0.14,
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.65,
  });
  const extMats = createShopExteriorMaterials(0);
  const brushedMetalBumpTex = createNoisyBumpTexture(128, 128, 7591, {
    streakX: 420,
    speckleCount: 300,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture(7597, [206, 211, 216]),
    bumpMap: brushedMetalBumpTex,
    bumpScale: 0.003,
    roughness: 0.28,
    metalness: 0.86,
    envMapIntensity: 1.18,
  });
  const kettleMat = new THREE.MeshStandardMaterial({
    map: createAluminumKettleTexture(),
    bumpMap: brushedMetalBumpTex,
    bumpScale: 0.004,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.22,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262c32,
    roughness: 0.44,
    metalness: 0.62,
    envMapIntensity: 0.96,
  });
  const ironFrameMat = new THREE.MeshStandardMaterial({
    color: 0x453129,
    roughness: 0.76,
    metalness: 0.36,
    envMapIntensity: 0.7,
  });
  const boreMat = new THREE.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.96,
    metalness: 0.0,
  });
  const clayBumpTex = createNoisyBumpTexture(128, 128, 7529, {
    ringStep: 6,
    speckleCount: 1100,
  });
  const clayMat = new THREE.MeshStandardMaterial({
    map: createKulhadTexture(false),
    bumpMap: clayBumpTex,
    bumpScale: 0.007,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const stainedClayMat = new THREE.MeshStandardMaterial({
    map: createKulhadTexture(true),
    bumpMap: clayBumpTex,
    bumpScale: 0.007,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.44,
  });
  const chaiLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xad6431,
    roughness: 0.14,
    metalness: 0.02,
    envMapIntensity: 0.95,
  });
  const lpgBlueMat = new THREE.MeshStandardMaterial({
    color: 0x22668f,
    roughness: 0.36,
    metalness: 0.42,
    envMapIntensity: 1.0,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe3f1ee,
    roughness: 0.08,
    metalness: 0.08,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const glassRimMat = new THREE.MeshStandardMaterial({
    color: 0xf4fbfa,
    roughness: 0.12,
    metalness: 0.14,
    envMapIntensity: 1.2,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const biscuitGoldMat = new THREE.MeshStandardMaterial({
    map: createBiscuitStackTexture('#d99b44', '#8f5920'),
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const ruskToastMat = new THREE.MeshStandardMaterial({
    map: createBiscuitStackTexture('#b97638', '#6b3b18'),
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });
  const marieCreamMat = new THREE.MeshStandardMaterial({
    map: createBiscuitStackTexture('#e6cf98', '#b39056'),
    roughness: 0.89,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const jarRedMat = new THREE.MeshStandardMaterial({
    color: 0xb3382b,
    roughness: 0.42,
    metalness: 0.12,
    envMapIntensity: 0.85,
  });
  const jarLabelParleMat = new THREE.MeshStandardMaterial({
    map: createJarLabelTexture('#b3382b', 'BISCUIT'),
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const jarLabelRuskMat = new THREE.MeshStandardMaterial({
    map: createJarLabelTexture('#2d5a62', 'RUSK'),
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const candyMats = [0xd64a38, 0xe8b542, 0x4b997a, 0x5c7ec2, 0xe6843b].map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.32,
        metalness: 0.02,
      }),
  );
  const bikeGreenMat = new THREE.MeshStandardMaterial({
    color: 0x245646,
    roughness: 0.34,
    metalness: 0.52,
    envMapIntensity: 1.05,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xd95f3b,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.48,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdcb04e,
    roughness: 0.28,
    metalness: 0.84,
    envMapIntensity: 1.18,
  });
  const gamchhaBumpTex = createNoisyBumpTexture(128, 128, 7793, {
    weaveStep: 4,
    speckleCount: 400,
  });
  const gamchhaMat = new THREE.MeshStandardMaterial({
    map: createGamchhaTexture(),
    bumpMap: gamchhaBumpTex,
    bumpScale: 0.008,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.4,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb57c56,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1d1917,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0x8ae8ff,
    emissive: 0x26b6ff,
    emissiveIntensity: 0.82,
    roughness: 0.3,
    metalness: 0.0,
  });
  const flameTipMat = new THREE.MeshStandardMaterial({
    color: 0xffca6b,
    emissive: 0xff7b29,
    emissiveIntensity: 0.76,
    roughness: 0.3,
    metalness: 0.0,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffb347,
    emissiveIntensity: 0.9,
    roughness: 0.22,
    metalness: 0.0,
  });
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b0,
    emissive: 0xff9f38,
    emissiveIntensity: 0.82,
    roughness: 0.24,
    metalness: 0.0,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4f7841,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.45,
  });

  /* ---- 1. Packed-earth & concrete roadside base (6.30 x 4.06 to match unified brick row) ---- */
  addBox(staticGroup, SHOP_W, 0.06, 4.06, 0, 0.03, 0.03, groundMat, false, true);

  /* ---- 2. Unified rustic red brick store shell, flat concrete roof, mint fascia,
             sunbleached corrugated lean-to awning & L-shaped rear extension (-Z) ---- */
  buildUnifiedShopShell(staticGroup, extMats, {
    floorY: 0.06,
    sideWallThick: 0.26,
    includeFrontPoles: true,
    includeSideBrackets: true,
    includeLintelPier: true,
  });
  buildTapriRearExtension(staticGroup, extMats);

  // Physical corrugated tin awning ribs & subtle weathered front drip trim
  const awningDz = SHOP_AWNING_FRONT_Z - SHOP_AWNING_BACK_Z;
  const awningDy = SHOP_AWNING_BACK_Y - SHOP_AWNING_FRONT_Y;
  const awningSlopeLen = Math.hypot(awningDz, awningDy);
  const awningSlopeAngle = Math.atan2(awningDy, awningDz);
  const awningMidZ = (SHOP_AWNING_BACK_Z + SHOP_AWNING_FRONT_Z) * 0.5;
  const awningMidY = (SHOP_AWNING_BACK_Y + SHOP_AWNING_FRONT_Y) * 0.5;
  const ribGeo = new THREE.CylinderGeometry(0.013, 0.013, awningSlopeLen - 0.02, 5);
  const ribCount = 26;
  for (let i = 0; i < ribCount; i += 1) {
    const rx = -3.02 + (i / (ribCount - 1)) * 6.04;
    const rib = new THREE.Mesh(ribGeo, i % 4 === 0 ? ironFrameMat : extMats.awningSheet);
    rib.position.set(rx, awningMidY + 0.039, awningMidZ);
    rib.rotation.x = Math.PI * 0.5 + awningSlopeAngle;
    rib.scale.set(1.0, 1.0, 0.55);
    rib.castShadow = false;
    rib.receiveShadow = true;
    staticGroup.add(rib);
  }
  addBox(staticGroup, SHOP_W + 0.02, 0.022, 0.024, 0, SHOP_AWNING_FRONT_Y - 0.042, SHOP_AWNING_FRONT_Z + 0.012, ironFrameMat, false, true);
  for (const bx of [-2.96, -1.5, 0, 1.5, 2.96]) {
    addBox(staticGroup, 0.048, 0.052, 0.012, bx, SHOP_AWNING_FRONT_Y - 0.008, SHOP_AWNING_FRONT_Z + 0.021, darkMetalMat, false, false);
  }

  /* ---- 2b. Chai stall interior frame & counter ---- */
  const sx = -0.95;
  const sz = -0.78;
  // Back weathered plywood panel + short side privacy wings tucked inside brick bay
  addBox(staticGroup, 3.1, 2.25, 0.1, sx, 1.18, sz - 0.88, tealWoodMat);
  addBox(staticGroup, 3.1, 0.82, 0.12, sx, 1.9, sz - 0.86, creamMat);
  addBox(staticGroup, 0.1, 2.25, 1.68, sx - 1.5, 1.18, sz - 0.04, tealWoodMat);
  addBox(staticGroup, 0.1, 1.15, 0.9, sx + 1.5, 0.62, sz - 0.45, tealWoodMat);

  // Front counter base & overhanging chai-stained timber serving slab
  addBox(staticGroup, 2.98, 0.86, 0.72, sx, 0.49, sz + 0.38, tealWoodMat);
  addBox(staticGroup, 3.16, 0.09, 0.92, sx, 0.96, sz + 0.42, counterTopMat);
  // Brushed stainless steel L-edge counter trim wrapping front and side lips
  addBox(staticGroup, 3.185, 0.094, 0.016, sx, 0.961, sz + 0.884, metalMat, false, true);
  addBox(staticGroup, 3.185, 0.016, 0.046, sx, 1.004, sz + 0.869, metalMat, false, true);
  for (const side of [-1, 1] as const) {
    addBox(staticGroup, 0.016, 0.094, 0.935, sx + side * 1.584, 0.961, sz + 0.42, metalMat, false, true);
    addBox(staticGroup, 0.042, 0.016, 0.935, sx + side * 1.568, 1.004, sz + 0.42, metalMat, false, true);
  }
  for (const rx of [-1.42, -0.72, 0, 0.72, 1.42]) {
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), darkMetalMat);
    rivet.position.set(sx + rx, 0.961, sz + 0.894);
    staticGroup.add(rivet);
  }
  // Front thin wood lip molding under counter edge
  addBox(staticGroup, 3.04, 0.05, 0.04, sx, 0.895, sz + 0.76, darkWoodMat);

  // Interior timber stall posts reaching cleanly to concrete ceiling underside (no floating!)
  const postTopY = SHOP_WALL_TOP_Y;
  const postH = postTopY - 0.06;
  for (const px of [sx - 1.48, sx + 1.48]) {
    addBox(staticGroup, 0.085, postH, 0.085, px, 0.06 + postH * 0.5, sz - 0.84, darkWoodMat);
    addBox(staticGroup, 0.085, postH, 0.085, px, 0.06 + postH * 0.5, sz + 0.94, darkWoodMat);
  }
  // Timber header beam tying front posts & anchoring hanging snack rail
  addBox(staticGroup, 3.08, 0.075, 0.09, sx, 2.26, sz + 0.92, darkWoodMat);
  // Ceiling joists connecting front beam to rear wall for warm stall framing & bulb support
  for (const rx of [sx - 1.48, sx - 0.08, sx + 1.48]) {
    addBox(staticGroup, 0.065, 0.07, 1.84, rx, 2.34, sz + 0.04, darkWoodMat);
  }

  // Front hanging snack rail spanning between interior front posts
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.02, 8), darkMetalMat);
  rail.rotation.z = Math.PI * 0.5;
  rail.position.set(sx, 2.23, sz + 0.9);
  staticGroup.add(rail);

  const addBulbCage = (
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    height: number,
    withShade: boolean,
  ): void => {
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.34, radius * 0.4, height * 0.3, 8), darkMetalMat);
    socket.position.set(cx, cy + height * 0.56, cz);
    staticGroup.add(socket);
    if (withShade) {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.9, height * 0.56, 12, 1, true), darkMetalMat);
      shade.position.set(cx, cy + height * 0.36, cz);
      staticGroup.add(shade);
    }
    const midRing = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0038, 5, 14), ironFrameMat);
    midRing.rotation.x = Math.PI * 0.5;
    midRing.position.set(cx, cy, cz);
    staticGroup.add(midRing);
    const botRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.0036, 5, 12), ironFrameMat);
    botRing.rotation.x = Math.PI * 0.5;
    botRing.position.set(cx, cy - height * 0.46, cz);
    staticGroup.add(botRing);
    for (let i = 0; i < 4; i += 1) {
      const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, height * 0.96, 4), ironFrameMat);
      wire.position.set(cx + Math.cos(ang) * radius * 0.88, cy - height * 0.03, cz + Math.sin(ang) * radius * 0.88);
      wire.rotation.z = Math.cos(ang) * 0.14;
      wire.rotation.x = -Math.sin(ang) * 0.14;
      staticGroup.add(wire);
    }
  };

  // Hanging warm bulb cage fixture suspended from center joist over counter (Dandiya night glow)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 5), darkMetalMat);
  cord.position.set(sx - 0.08, 2.18, sz + 0.46);
  staticGroup.add(cord);
  addBulbCage(sx - 0.08, 1.98, sz + 0.46, 0.058, 0.11, true);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), bulbMat);
  bulb.position.set(sx - 0.08, 1.98, sz + 0.46);
  staticGroup.add(bulb);
  const counterLight = new THREE.PointLight(0xffb85c, 2.0, 5.8, 2);
  counterLight.position.set(sx - 0.08, 1.9, sz + 0.46);
  root.add(counterLight);

  // Flanking amber bulb cages hung from front header rail for warm Dandiya night corner glow
  for (const lx of [sx - 0.62, sx + 0.62]) {
    const lCord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5), darkMetalMat);
    lCord.position.set(lx, 2.16, sz + 0.9);
    staticGroup.add(lCord);
    addBulbCage(lx, 2.075, sz + 0.9, 0.044, 0.085, false);
    const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), lanternBulbMat);
    lBulb.position.set(lx, 2.075, sz + 0.9);
    staticGroup.add(lBulb);
  }

  // Worn painted Devanagari "गौतम जी की चाय" signboard mounted cleanly on mint/cream fascia above awning
  const signX = -0.35;
  const signY = SHOP_SIGN_Y;
  const signZ = SHOP_SIGN_Z + 0.032;
  addBox(staticGroup, 2.24, 0.82, 0.055, signX, signY, signZ, ironFrameMat);
  // Subtle bolted mounting cleats tying sign frame directly into the plaster fascia
  for (const mx of [signX - 0.92, signX + 0.92]) {
    addBox(staticGroup, 0.06, 0.62, 0.04, mx, signY, signZ - 0.03, ironFrameMat);
  }
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.76), signFrontMat);
  signFront.position.set(signX, signY, signZ + 0.03);
  staticGroup.add(signFront);

  /* ---- 3. Detailed hanging foil snack packet strips along front eaves ---- */
  const snackMats = [
    new THREE.MeshStandardMaterial({
      map: createSnackPacketTexture({
        bgTop: '#ea6c26',
        bgBottom: '#c2361c',
        accent: '#6f1812',
        badge: '#f5b63b',
        stripe: '#e8d084',
        label: 'MASALA',
      }),
      roughness: 0.28,
      metalness: 0.34,
      envMapIntensity: 1.2,
    }),
    new THREE.MeshStandardMaterial({
      map: createSnackPacketTexture({
        bgTop: '#f1c738',
        bgBottom: '#d9961c',
        accent: '#1f538c',
        badge: '#d96b27',
        stripe: '#f7e18d',
        label: 'SALTED',
      }),
      roughness: 0.28,
      metalness: 0.34,
      envMapIntensity: 1.2,
    }),
    new THREE.MeshStandardMaterial({
      map: createSnackPacketTexture({
        bgTop: '#48a45c',
        bgBottom: '#236e38',
        accent: '#18542c',
        badge: '#d4e2a8',
        stripe: '#e9c85d',
        label: 'PUDINA',
      }),
      roughness: 0.28,
      metalness: 0.34,
      envMapIntensity: 1.2,
    }),
    new THREE.MeshStandardMaterial({
      map: createSnackPacketTexture({
        bgTop: '#b82c2c',
        bgBottom: '#781818',
        accent: '#e2a332',
        badge: '#e9c15c',
        stripe: '#9e471a',
        label: 'BHUJIA',
      }),
      roughness: 0.28,
      metalness: 0.34,
      envMapIntensity: 1.2,
    }),
  ];
  // Darker accent strip font color fix isn't needed on crisp labels above; keep pudina vivid
  const packetGeo = createSnackPacketGeometry(0.19, 0.24, 0.044);

  // Hang strips neatly framing BOTH edges while keeping chaiwala & kettle sightlines open
  const stripSpecs: Array<{ x: number; z: number; count: number; matIdx: number; yaw: number }> = [
    { x: sx - 1.32, z: sz + 0.9, count: 4, matIdx: 0, yaw: 0.14 },
    { x: sx - 1.07, z: sz + 0.9, count: 3, matIdx: 1, yaw: -0.08 },
    { x: sx - 0.83, z: sz + 0.9, count: 3, matIdx: 2, yaw: 0.1 },
    { x: sx + 1.12, z: sz + 0.9, count: 3, matIdx: 1, yaw: -0.18 },
    { x: sx + 1.34, z: sz + 0.9, count: 4, matIdx: 3, yaw: -0.12 },
  ];

  const swayingStrips: Array<{ group: THREE.Group; phase: number; baseYaw: number }> = [];
  for (let s = 0; s < stripSpecs.length; s += 1) {
    const spec = stripSpecs[s]!;
    const strip = new THREE.Group();
    strip.position.set(spec.x, 2.22, spec.z);
    strip.rotation.y = spec.yaw;

    // Small wire hook over rail
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 4, 8, Math.PI * 1.4), darkMetalMat);
    hook.rotation.y = Math.PI * 0.5;
    hook.position.y = 0.01;
    strip.add(hook);

    const mat = snackMats[spec.matIdx]!;
    for (let i = 0; i < spec.count; i += 1) {
      const py = -0.14 - i * 0.215;
      const pkt = new THREE.Mesh(packetGeo, mat);
      pkt.position.set(0, py, (i % 2 === 0 ? 1 : -1) * 0.004);
      pkt.rotation.y = (i % 2 === 0 ? 0.05 : -0.06);
      pkt.castShadow = true;
      strip.add(pkt);

      // Perforated white-foil tear link between packets
      if (i < spec.count - 1) {
        const link = addBox(strip, 0.06, 0.03, 0.006, 0, py - 0.115, 0, creamMat, false, false);
        link.rotation.y = pkt.rotation.y;
      }
    }

    root.add(strip);
    swayingStrips.push({ group: strip, phase: s * 1.35, baseYaw: spec.yaw });
  }

  /* ---- 4. Rear shelf with clear glass biscuit jars & steel canisters ---- */
  addBox(staticGroup, 2.75, 0.06, 0.32, sx, 1.56, sz - 0.68, lightWoodMat);
  // Brushed stainless front edge lip & wall-mounted L-brackets
  addBox(staticGroup, 2.77, 0.026, 0.012, sx, 1.585, sz - 0.518, metalMat, false, false);
  for (const bx of [-1.1, 0, 1.1]) {
    addBox(staticGroup, 0.032, 0.14, 0.024, sx + bx, 1.48, sz - 0.82, ironFrameMat, false, false);
    addBox(staticGroup, 0.032, 0.022, 0.24, sx + bx, 1.522, sz - 0.71, ironFrameMat, false, false);
  }

  addGlassBiscuitJar(staticGroup, {
    x: sx - 1.02,
    y: 1.59,
    z: sz - 0.66,
    radius: 0.11,
    height: 0.29,
    glassMat,
    glassRimMat,
    fillMat: biscuitGoldMat,
    lidMat: jarRedMat,
    fillRatio: 0.72,
    labelMat: jarLabelParleMat,
  });
  addGlassBiscuitJar(staticGroup, {
    x: sx - 0.71,
    y: 1.59,
    z: sz - 0.66,
    radius: 0.1,
    height: 0.26,
    glassMat,
    glassRimMat,
    fillMat: ruskToastMat,
    lidMat: darkMetalMat,
    fillRatio: 0.68,
    labelMat: jarLabelRuskMat,
  });
  addGlassBiscuitJar(staticGroup, {
    x: sx - 0.4,
    y: 1.59,
    z: sz - 0.66,
    radius: 0.108,
    height: 0.28,
    glassMat,
    glassRimMat,
    fillMat: marieCreamMat,
    lidMat: jarRedMat,
    fillRatio: 0.62,
  });
  addGlassBiscuitJar(staticGroup, {
    x: sx - 0.06,
    y: 1.59,
    z: sz - 0.66,
    radius: 0.098,
    height: 0.24,
    glassMat,
    glassRimMat,
    fillMat: biscuitGoldMat,
    lidMat: lpgBlueMat,
    fillRatio: 0.66,
    candyMats,
    seed: 8011,
  });

  // Stainless steel tea-leaf / sugar / milk-powder canisters on right end of shelf
  for (const [cx, ch] of [
    [0.52, 0.26],
    [0.82, 0.23],
    [1.1, 0.2],
  ] as const) {
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, ch, 12), metalMat);
    tin.position.set(sx + cx, 1.59 + ch * 0.5, sz - 0.66);
    tin.castShadow = true;
    staticGroup.add(tin);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.032, 12), metalMat);
    cap.position.set(sx + cx, 1.59 + ch + 0.01, sz - 0.66);
    staticGroup.add(cap);
  }

  /* ---- 5. Front counter glass biscuit jars (visible clearly in closer view!) ---- */
  addGlassBiscuitJar(staticGroup, {
    x: sx - 0.55,
    y: 1.005,
    z: sz + 0.3,
    radius: 0.095,
    height: 0.23,
    glassMat,
    glassRimMat,
    fillMat: biscuitGoldMat,
    lidMat: jarRedMat,
    fillRatio: 0.72,
    labelMat: jarLabelParleMat,
    labelYaw: 0.25,
  });
  addGlassBiscuitJar(staticGroup, {
    x: sx - 0.32,
    y: 1.005,
    z: sz + 0.24,
    radius: 0.082,
    height: 0.195,
    glassMat,
    glassRimMat,
    fillMat: ruskToastMat,
    lidMat: darkMetalMat,
    fillRatio: 0.66,
    labelMat: jarLabelRuskMat,
    labelYaw: -0.18,
  });
  // Small front candy/toffee glass jar right near customer edge
  addGlassBiscuitJar(staticGroup, {
    x: sx + 0.24,
    y: 1.005,
    z: sz + 0.66,
    radius: 0.072,
    height: 0.155,
    glassMat,
    glassRimMat,
    fillMat: marieCreamMat,
    lidMat: jarRedMat,
    fillRatio: 0.74,
    candyMats,
    seed: 8059,
  });

  // Checkered red-and-cream cotton gamchha towel draped seamlessly over right counter edge
  const towelTop = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), gamchhaMat);
  towelTop.rotation.x = -Math.PI * 0.5;
  towelTop.position.set(sx + 1.32, 1.008, sz + 0.765);
  staticGroup.add(towelTop);
  const towelDrop = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), gamchhaMat);
  towelDrop.position.set(sx + 1.32, 0.89, sz + 0.886);
  towelDrop.rotation.x = -0.04;
  staticGroup.add(towelDrop);

  /* ---- 6. Mini LPG cylinder + gas stove burner + accurate aluminum kettle ---- */
  // Grounded circular foot ring seated flush on pad (y = 0.06)
  const lpgFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.156, 0.045, 16, 1, true), ironFrameMat);
  lpgFoot.position.set(sx + 1.15, 0.0825, sz + 0.16);
  lpgFoot.castShadow = true;
  staticGroup.add(lpgFoot);
  const lpgFootLip = new THREE.Mesh(new THREE.TorusGeometry(0.154, 0.008, 6, 18), darkMetalMat);
  lpgFootLip.rotation.x = Math.PI * 0.5;
  lpgFootLip.position.set(sx + 1.15, 0.066, sz + 0.16);
  staticGroup.add(lpgFootLip);
  const lpg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16), lpgBlueMat);
  lpg.position.set(sx + 1.15, 0.3, sz + 0.16);
  lpg.castShadow = true;
  staticGroup.add(lpg);
  // Center rolled weld seam & dome shoulder
  const lpgSeam = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.006, 5, 18), lpgBlueMat);
  lpgSeam.rotation.x = Math.PI * 0.5;
  lpgSeam.position.set(sx + 1.15, 0.3, sz + 0.16);
  staticGroup.add(lpgSeam);
  const lpgShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), lpgBlueMat);
  lpgShoulder.scale.set(1, 0.42, 1);
  lpgShoulder.position.set(sx + 1.15, 0.475, sz + 0.16);
  staticGroup.add(lpgShoulder);
  // LPG valve neck, brass regulator & protective shroud collar with rolled top ring
  const lpgRegulator = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.055, 10), brassMat);
  lpgRegulator.position.set(sx + 1.15, 0.56, sz + 0.16);
  staticGroup.add(lpgRegulator);
  const lpgCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.09, 0.1, 12, 1, true),
    lpgBlueMat,
  );
  lpgCollar.position.set(sx + 1.15, 0.56, sz + 0.16);
  staticGroup.add(lpgCollar);
  const lpgShroudRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.007, 5, 14), lpgBlueMat);
  lpgShroudRing.rotation.x = Math.PI * 0.5;
  lpgShroudRing.position.set(sx + 1.15, 0.61, sz + 0.16);
  staticGroup.add(lpgShroudRing);

  const stoveX = sx + 0.72;
  const stoveZ = sz + 0.42;
  // Curved rubber LPG hose rising from cylinder to rear of stove
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sx + 1.15, 0.56, sz + 0.16),
    new THREE.Vector3(sx + 1.18, 0.76, sz + 0.08),
    new THREE.Vector3(stoveX + 0.18, 0.96, stoveZ - 0.18),
    new THREE.Vector3(stoveX + 0.1, 1.03, stoveZ - 0.16),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.014, 6, false), orangeMat);
  staticGroup.add(hose);

  // Single-burner stainless/cast-iron gas stove
  addBox(staticGroup, 0.44, 0.065, 0.44, stoveX, 1.038, stoveZ, darkMetalMat);
  // Brass front rotary gas knob
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.032, 10), brassMat);
  knob.rotation.x = Math.PI * 0.5;
  knob.position.set(stoveX + 0.12, 1.038, stoveZ + 0.232);
  staticGroup.add(knob);
  // 4-prong iron pan-support grate + brass burner head
  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 5, 16), ironFrameMat);
  grateRing.rotation.x = Math.PI * 0.5;
  grateRing.position.set(stoveX, 1.084, stoveZ);
  staticGroup.add(grateRing);
  for (let i = 0; i < 4; i += 1) {
    const prong = addBox(staticGroup, 0.02, 0.016, 0.36, stoveX, 1.082, stoveZ, ironFrameMat, false, false);
    prong.rotation.y = (i * Math.PI) / 4;
  }
  const burnerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.02, 12), brassMat);
  burnerHead.position.set(stoveX, 1.076, stoveZ);
  staticGroup.add(burnerHead);

  // Crisp blue gas flame base + subtle warm amber outer shimmer
  const flameRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.086, 0.022, 12, 1, true), flameMat);
  flameRing.position.set(stoveX, 1.088, stoveZ);
  staticGroup.add(flameRing);
  const flameTipRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.096, 0.016, 12, 1, true),
    flameTipMat,
  );
  flameTipRing.position.set(stoveX, 1.092, stoveZ);
  staticGroup.add(flameTipRing);

  // Accurate spun-aluminum kettle with curved tapered spout resting on stove grate
  const kettleStoveTopY = 1.09;
  const spoutTip = buildAluminumKettle(
    staticGroup,
    stoveX,
    kettleStoveTopY,
    stoveZ,
    -0.36, // angled nicely so spout, dome lid & handle read cleanly in profile
    kettleMat,
    darkMetalMat,
    boreMat,
  );

  // Tiny steel saucer & milk tumbler beside stove for personal chaiwala detail
  const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.033, 0.11, 10), metalMat);
  tumbler.position.set(sx + 1.06, 1.06, sz + 0.38);
  staticGroup.add(tumbler);

  // Extra grounded tea-stall steel cups & saucers on the serving counter top (y = 1.005)
  const saucerGeo = createSteelSaucerGeometry(0.062);
  const steelCupGeo = createSteelCupGeometry(0.95);
  const addSteelCupSaucer = (
    cx: number,
    cz: number,
    opts: { filled?: boolean; stacked?: boolean } = {},
  ): void => {
    const saucer = new THREE.Mesh(saucerGeo, metalMat);
    saucer.position.set(cx, 1.005, cz);
    saucer.castShadow = true;
    saucer.receiveShadow = true;
    staticGroup.add(saucer);

    const cup = new THREE.Mesh(steelCupGeo, metalMat);
    cup.position.set(cx, 1.01, cz);
    cup.castShadow = true;
    staticGroup.add(cup);

    if (opts.filled) {
      const tea = new THREE.Mesh(new THREE.CircleGeometry(0.031, 12), chaiLiquidMat);
      tea.rotation.x = -Math.PI * 0.5;
      tea.position.set(cx, 1.074, cz);
      staticGroup.add(tea);
    }
    if (opts.stacked) {
      const topCup = new THREE.Mesh(steelCupGeo, metalMat);
      topCup.position.set(cx, 1.055, cz);
      topCup.rotation.y = 0.7;
      topCup.castShadow = true;
      staticGroup.add(topCup);
    }
  };
  addSteelCupSaucer(sx - 0.61, sz + 0.74, { filled: true });
  addSteelCupSaucer(sx + 0.44, sz + 0.74, { filled: true });
  addSteelCupSaucer(sx + 1.24, sz + 0.46, { stacked: true });

  // Compact painted wooden menu board mounted beside serving window on right front stall post
  const menuBoardTex = createMenuBoardTexture();
  const menuFaceMat = new THREE.MeshStandardMaterial({
    map: menuBoardTex,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.42,
  });
  const menuW = 0.42;
  const menuH = 0.55;
  const menuX = sx + 1.72;
  const menuY = 1.66;
  const menuZ = sz + 0.99;
  const menuFrame = new THREE.Group();
  menuFrame.position.set(menuX, menuY, menuZ);
  // Layered wooden backing + raised perimeter rails for crisp framed depth
  addBox(menuFrame, menuW, menuH, 0.024, 0, 0, 0, darkWoodMat);
  addBox(menuFrame, menuW + 0.02, 0.028, 0.038, 0, menuH * 0.5 - 0.01, 0.008, lightWoodMat);
  addBox(menuFrame, menuW + 0.02, 0.034, 0.056, 0, -menuH * 0.5 + 0.01, 0.016, lightWoodMat); // chalk ledge
  for (const fx of [-1, 1] as const) {
    addBox(menuFrame, 0.028, menuH, 0.038, fx * (menuW * 0.5 - 0.01), 0, 0.008, lightWoodMat);
  }
  // Tiny resting white chalk piece on bottom ledge
  const chalkStick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.068, 6), creamMat);
  chalkStick.rotation.z = Math.PI * 0.5;
  chalkStick.position.set(0.09, -menuH * 0.5 + 0.032, 0.032);
  menuFrame.add(chalkStick);
  // Corner brass rivets
  for (const rx of [-menuW * 0.5 + 0.018, menuW * 0.5 - 0.018]) {
    for (const ry of [-menuH * 0.5 + 0.018, menuH * 0.5 - 0.018]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), brassMat);
      rivet.position.set(rx, ry, 0.028);
      menuFrame.add(rivet);
    }
  }
  // Recessed chalkboard face (NO fabricated prices)
  const menuPlane = new THREE.Mesh(new THREE.PlaneGeometry(menuW - 0.05, menuH - 0.056), menuFaceMat);
  menuPlane.position.set(0, 0, 0.0135);
  menuFrame.add(menuPlane);
  staticGroup.add(menuFrame);
  // Iron mounting straps clamping menu board cleanly to right front stall post (x = sx + 1.48)
  for (const by of [menuY - 0.16, menuY + 0.16]) {
    addBox(staticGroup, 0.24, 0.026, 0.016, sx + 1.56, by, sz + 0.985, ironFrameMat);
    addBox(staticGroup, 0.105, 0.034, 0.105, sx + 1.48, by, sz + 0.94, ironFrameMat);
  }

  /* ---- 7. Tea-stained terracotta kulhads & steel serving tray ---- */
  const kulhadGeo = createKulhadGeometry(1.0);


  // Stacked pyramid of fresh unglazed kulhads on left side of counter
  const stackSpots: Array<[number, number, number, number]> = [
    [-1.18, 1.005, 0.56, 0.0],
    [-1.06, 1.005, 0.56, 0.8],
    [-0.94, 1.005, 0.56, 1.6],
    [-0.82, 1.005, 0.56, 2.3],
    [-1.12, 1.1, 0.56, 0.4],
    [-1.0, 1.1, 0.56, 1.2],
    [-0.88, 1.1, 0.56, 2.1],
    [-1.06, 1.195, 0.56, 0.9],
    [-0.94, 1.195, 0.56, 1.8],
    [-1.0, 1.29, 0.56, 0.3],
  ];
  for (const [kx, ky, kz, rot] of stackSpots) {
    const cup = new THREE.Mesh(kulhadGeo, clayMat);
    cup.position.set(sx + kx, ky, sz + kz);
    cup.rotation.y = rot;
    cup.castShadow = true;
    staticGroup.add(cup);
  }

  // Stainless steel rimmed serving tray with filled, tea-stained kulhads
  const trayX = sx - 0.18;
  const trayZ = sz + 0.504;
  addBox(staticGroup, 0.54, 0.016, 0.3, trayX, 1.013, trayZ, metalMat, false, true);
  addBox(staticGroup, 0.54, 0.022, 0.014, trayX, 1.028, trayZ - 0.143, metalMat, false, false);
  addBox(staticGroup, 0.54, 0.022, 0.014, trayX, 1.028, trayZ + 0.143, metalMat, false, false);
  addBox(staticGroup, 0.014, 0.022, 0.3, trayX - 0.263, 1.028, trayZ, metalMat, false, false);
  addBox(staticGroup, 0.014, 0.022, 0.3, trayX + 0.263, 1.028, trayZ, metalMat, false, false);

  const servedSpots: Array<[number, number]> = [
    [-0.14, -0.05],
    [0.02, -0.04],
    [-0.08, 0.06],
    [0.12, 0.05],
  ];
  const traySteamOrigins: THREE.Vector3[] = [];
  for (const [ox, oz] of servedSpots) {
    const cx = trayX + ox;
    const cz = trayZ + oz;
    const cup = new THREE.Mesh(kulhadGeo, stainedClayMat);
    cup.position.set(cx, 1.021, cz);
    cup.castShadow = true;
    staticGroup.add(cup);
    // Warm milky masala chai surface visible inside the kulhad mouth
    const teaDisc = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), chaiLiquidMat);
    teaDisc.rotation.x = -Math.PI * 0.5;
    teaDisc.position.set(cx, 1.1, cz);
    staticGroup.add(teaDisc);
    traySteamOrigins.push(new THREE.Vector3(cx, 1.12, cz));
  }

  /* ---- 8. Weathered wooden bench, stool, dustbin & potted tulsi ---- */
  const bx = -0.65;
  const bz = 1.12;
  addBox(staticGroup, 2.2, 0.08, 0.48, bx, 0.48, bz, lightWoodMat);
  for (const lx of [-0.88, 0.88]) {
    addBox(staticGroup, 0.08, 0.46, 0.42, bx + lx, 0.26, bz, darkWoodMat);
  }
  addBox(staticGroup, 1.9, 0.07, 0.08, bx, 0.22, bz, darkWoodMat);

  // One used tea-stained kulhad resting casually on end of wooden bench
  const benchCup = new THREE.Mesh(kulhadGeo, stainedClayMat);
  benchCup.position.set(bx + 0.78, 0.52, bz + 0.04);
  staticGroup.add(benchCup);

  // Plastic blue stool with molded seat lip & grounded rubber foot caps
  const stoolX = 0.95;
  const stoolZ = -0.35;
  const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.172, 0.042, 14), lpgBlueMat);
  stoolSeat.position.set(stoolX, 0.42, stoolZ);
  stoolSeat.castShadow = true;
  staticGroup.add(stoolSeat);
  const stoolLip = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.009, 6, 16), lpgBlueMat);
  stoolLip.rotation.x = Math.PI * 0.5;
  stoolLip.position.set(stoolX, 0.436, stoolZ);
  staticGroup.add(stoolLip);
  for (let i = 0; i < 4; i += 1) {
    const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    const lx = stoolX + Math.cos(ang) * 0.128;
    const lz = stoolZ + Math.sin(ang) * 0.128;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.34, 8), lpgBlueMat);
    leg.position.set(lx, 0.245, lz);
    leg.castShadow = true;
    staticGroup.add(leg);
    // Dark rubber foot cap seated flush on pad (y = 0.06)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.028, 8), darkMetalMat);
    cap.position.set(lx, 0.074, lz);
    staticGroup.add(cap);
  }
  const stoolBrace = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.009, 5, 16), lpgBlueMat);
  stoolBrace.rotation.x = Math.PI * 0.5;
  stoolBrace.position.set(stoolX, 0.18, stoolZ);
  staticGroup.add(stoolBrace);
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.36, 12), darkMetalMat);
  bin.position.set(0.95, 0.24, -1.25);
  staticGroup.add(bin);
  // Subtle hint of discarded kulhad peeking in the dustbin rim
  const tossed = new THREE.Mesh(kulhadGeo, stainedClayMat);
  tossed.position.set(0.94, 0.38, -1.25);
  tossed.rotation.set(0.85, 0.4, 0.3);
  staticGroup.add(tossed);

  // Potted tulsi shrub tucked cleanly at left corner
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10), clayMat);
  pot.position.set(-2.55, 0.2, 0.45);
  staticGroup.add(pot);
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), leafMat);
  foliage.position.set(-2.55, 0.52, 0.45);
  foliage.castShadow = true;
  staticGroup.add(foliage);

  /* ---- 9. Parked classic Indian roadster bicycle right of the stall ---- */
  buildBicycle(staticGroup, 1.92, 0.28, -0.52, bikeGreenMat, metalMat, darkMetalMat, darkWoodMat);

  /* ---- 10. Chaiwala behind counter + two students enjoying kulhad chai ---- */
  const chaiwala = addStylizedFigure(root, {
    x: sx + 0.15,
    y: 0.06,
    z: sz - 0.18,
    yaw: 0.1,
    shirtMat: creamMat,
    pantMat: darkMetalMat,
    skinMat,
    hairMat,
    propMat: metalMat,
  });

  const kitchen = tapriKitchen();
  kitchen.serve(staticGroup, sx, sz);
  const denim = new THREE.MeshStandardMaterial({ color: 0x354967 });
  const sage = new THREE.MeshStandardMaterial({ color: 0x478575 });
  const charcoal = new THREE.MeshStandardMaterial({ color: 0x202433 });
  const print = new THREE.MeshStandardMaterial({
    map: makeCanvasTexture(384, 112, (ctx, w, h) => {
      ctx.fillStyle = '#202433';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff5dc';
      ctx.textAlign = 'center';
      ctx.font = 'bold 62px sans-serif';
      ctx.fillText('FOSS Club', w / 2, 78, w - 12);
    }),
  });

  function friend(name: 'prit' | 'rohit', x: number, z: number, yaw: number) {
    const seated = name === 'prit';
    const body = new THREE.Group();
    body.name = name;
    body.position.set(x, 0.06, z);
    body.rotation.y = yaw;
    root.add(body);
    const shirt = seated ? sage : charcoal;
    const trousers = seated ? denim : creamMat;
    const shoulder = seated ? 0.95 : 1.18;
    function limb(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) {
      const delta = b.clone().sub(a);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 9), mat);
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      body.add(mesh);
    }
    const V = THREE.Vector3;
    addBox(body, 0.35, 0.51, 0.225, 0, shoulder - 0.18, 0, shirt);
    addBox(body, 0.32, 0.14, 0.24, 0, shoulder - 0.42, 0, trousers);
    if (!seated) {
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.305, 0.09), print);
      logo.position.set(0, shoulder - 0.103, 0.113);
      body.add(logo);
    }
    const head = new THREE.Group();
    head.position.set(0, shoulder + 0.08, 0);

    function oval(group: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), mat);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    }
    oval(head, 0, 0, 0, 0.067, 0.09, 0.07, skinMat);
    oval(head, 0, 0.151, 0, 0.141, 0.168, 0.14, skinMat);
    oval(head, 0, 0.244, -0.022, 0.153, 0.112, 0.15, hairMat);
    oval(head, seated ? 0.047 : -0.043, 0.265, 0.079, 0.108, seated ? 0.054 : 0.082, 0.073, hairMat);
    oval(head, 0, 0.13, 0.135, 0.021, 0.026, 0.02, skinMat);
    oval(head, 0, 0.086, 0.129, 0.033, 0.006, 0.005, hairMat);
    for (const side of [-1, 1]) {
      oval(head, side * 0.052, 0.166, 0.129, 0.012, 0.016, 0.008, hairMat);
      oval(head, side * 0.136, 0.135, 0, 0.023, 0.037, 0.026, skinMat);
      const knee = new V(side * 0.11, seated ? 0.53 : 0.38, seated ? 0.34 : side * 0.045);
      const foot = new V(side * 0.13, 0.063, knee.z + 0.035);
      limb(new V(side * 0.09, shoulder - 0.42, 0), knee, 0.071, trousers);
      limb(knee, foot, 0.061, trousers);
      addBox(body, 0.135, 0.081, 0.235, foot.x, 0.052, foot.z + 0.04, charcoal);
      addBox(body, 0.138, 0.022, 0.24, foot.x, 0.011, foot.z + 0.04, creamMat);
      const holding = side === (seated ? 1 : -1);
      const elbow = new V(side * 0.235, shoulder - 0.235, holding ? 0.124 : 0.057);
      const hand = holding
        ? new V(side * 0.14, shoulder - (seated ? 0 : 0.13), 0.262)
        : new V(side * 0.205, shoulder - (seated ? 0.36 : 0.49), seated ? 0.27 : 0.12);
      limb(new V(side * 0.168, shoulder, 0), elbow, 0.066, shirt);
      limb(elbow, hand, 0.045, seated ? sage : skinMat);
      oval(body, hand.x, hand.y, hand.z, 0.057, 0.055, 0.058, skinMat);
      if (!holding) continue;
      if (seated) {
        const cup = new THREE.Mesh(kulhadGeo, stainedClayMat);
        cup.name = 'chai';
        cup.position.set(0.087, shoulder, 0.242);
        body.add(cup);
        const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.006, 12), chaiLiquidMat);
        tea.position.copy(cup.position);
        tea.position.y += 0.082;
        body.add(tea);
      } else {
        kitchen.samosa(body, hand.x, hand.y + 0.043, hand.z);
      }
    }
    body.traverse((part) => {
      if (part instanceof THREE.Mesh) part.geometry.groups.length = 0;
    });
    mergeStaticGroup(body);
    mergeStaticGroup(head);
    body.add(head);
    head.name = name + '-head';
    return head;
  }
  const prit = friend('prit', -1.39, bz + 0.047, 0.64);
  const rohit = friend('rohit', 0.87, bz + 0.08, -0.62);

  // Merge all static opaque props (transparent glass shells & dynamic groups stay unmerged)
  mergeStaticGroup(staticGroup);

  /* ---- 11. Fine rising wispy steam sprites (kettle spout + faint kulhad wisps) ---- */
  const steamTex = createSteamWispTexture();
  interface SteamParticle {
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    origin: THREE.Vector3;
    phase: number;
    speed: number;
    rise: number;
    driftX: number;
    driftZ: number;
    baseScale: number;
    endScale: number;
    peakOpacity: number;
  }
  const steamParticles: SteamParticle[] = [];

  // Primary delicate rising plume from exact kettle spout tip (9 fine wisps)
  for (let i = 0; i < 9; i += 1) {
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xfbf8f1,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 4;
    root.add(sprite);
    steamParticles.push({
      sprite,
      mat,
      origin: spoutTip,
      phase: i / 9,
      speed: 0.34 + (i % 3) * 0.04,
      rise: 0.78 + (i % 2) * 0.14,
      driftX: -0.09 + (i % 3) * 0.06,
      driftZ: 0.02 + ((i + 1) % 3) * 0.03,
      baseScale: 0.085,
      endScale: 0.36 + (i % 3) * 0.05,
      peakOpacity: 0.42,
    });
  }

  // Subtle tiny wisps drifting off the hot filled kulhads on the serving tray (3 wisps)
  for (let i = 0; i < 3; i += 1) {
    const origin = traySteamOrigins[i % traySteamOrigins.length]!;
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xfaf5eb,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 4;
    root.add(sprite);
    steamParticles.push({
      sprite,
      mat,
      origin,
      phase: i * 0.33,
      speed: 0.28,
      rise: 0.34,
      driftX: 0.025,
      driftZ: 0.015,
      baseScale: 0.055,
      endScale: 0.19,
      peakOpacity: 0.24,
    });
  }

  /* ---- Bounded Animation Updater ---- */
  // Flatten per-frame lookups into cached structs (no per-tick allocations).
  interface SteamView {
    pos: THREE.Vector3;
    scale: THREE.Vector3;
    mat: THREE.SpriteMaterial;
    ox: number;
    oy: number;
    oz: number;
    phase: number;
    speed: number;
    rise: number;
    driftX: number;
    driftZ: number;
    baseScale: number;
    endScaleDelta: number;
    peakOpacity: number;
    curlPhaseX: number;
    curlPhaseZ: number;
    rotPhase: number;
  }
  const steamViews: SteamView[] = new Array(steamParticles.length);
  for (let i = 0; i < steamParticles.length; i += 1) {
    const p = steamParticles[i]!;
    steamViews[i] = {
      pos: p.sprite.position,
      scale: p.sprite.scale,
      mat: p.mat,
      ox: p.origin.x,
      oy: p.origin.y,
      oz: p.origin.z,
      phase: p.phase,
      speed: p.speed,
      rise: p.rise,
      driftX: p.driftX,
      driftZ: p.driftZ,
      baseScale: p.baseScale,
      endScaleDelta: p.endScale - p.baseScale,
      peakOpacity: p.peakOpacity,
      curlPhaseX: i * 1.55,
      curlPhaseZ: i * 1.25,
      rotPhase: i * 0.7,
    };
  }
  interface StripView {
    rot: THREE.Euler;
    phase: number;
    baseYaw: number;
  }
  const stripViews: StripView[] = new Array(swayingStrips.length);
  for (let i = 0; i < swayingStrips.length; i += 1) {
    const s = swayingStrips[i]!;
    stripViews[i] = { rot: s.group.rotation, phase: s.phase, baseYaw: s.baseYaw };
  }
  const chaiwalaRot = chaiwala.rotation;
  const pritRot = prit.rotation;
  const rohitRot = rohit.rotation;
  const steamCount = steamViews.length;
  const stripCount = stripViews.length;

  return (t: number): void => {
    for (let i = 0; i < steamCount; i += 1) {
      const p = steamViews[i]!;
      const u = (t * p.speed + p.phase) % 1;
      const curlX = Math.sin(t * 1.9 + p.curlPhaseX) * 0.055 * u;
      const curlZ = Math.cos(t * 1.5 + p.curlPhaseZ) * 0.04 * u;
      // Smooth upward acceleration then widening gentle curl
      const riseEase = u * (0.85 + 0.15 * u);
      p.pos.set(
        p.ox + p.driftX * u + curlX,
        p.oy + riseEase * p.rise,
        p.oz + p.driftZ * u + curlZ,
      );
      const scale = p.baseScale + p.endScaleDelta * Math.pow(u, 0.85);
      p.scale.set(scale, scale * 1.18, 1);
      // Crisp fade-in right out of spout, long silky dissipation
      p.mat.opacity = Math.sin(Math.pow(u, 0.72) * Math.PI) * p.peakOpacity;
      p.mat.rotation = p.rotPhase + u * 0.9;
    }

    // Gentle evening breeze sway on hanging snack packet strips
    for (let i = 0; i < stripCount; i += 1) {
      const s = stripViews[i]!;
      const rot = s.rot;
      rot.z = Math.sin(t * 1.15 + s.phase) * 0.032;
      rot.x = Math.cos(t * 0.85 + s.phase) * 0.018;
      rot.y = s.baseYaw + Math.sin(t * 0.6 + s.phase) * 0.03;
    }

    // Subtle alive gas burner flicker & warm evening bulb glow
    flameMat.emissiveIntensity = 0.98 + Math.sin(t * 8.4) * 0.10;
    flameTipMat.emissiveIntensity = 0.92 + Math.cos(t * 11.2) * 0.10;
    const bulbPulse = Math.sin(t * 2.7) * 0.04;
    bulbMat.emissiveIntensity = 1.04 + bulbPulse;
    lanternBulbMat.emissiveIntensity = 0.96 + Math.cos(t * 2.1) * 0.05;
    counterLight.intensity = 1.75 + bulbPulse * 1.1;

    // Gentle idle posture on chaiwala & standing student
    chaiwalaRot.y = 0.1 + Math.sin(t * 0.9) * 0.11;
    pritRot.y = 0.29 + 0.05 * Math.sin(t);
    pritRot.x = 0.08 + 0.065 * Math.sin(1.7 * t);
    rohitRot.y = -0.25 + 0.05 * Math.cos(t);
    rohitRot.x = 0.14 + 0.07 * Math.sin(2 * t);
  };
}
