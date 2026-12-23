import * as THREE from 'three';

export interface WorkshopPropKit {
  readonly FLOOR: number;
  readonly WALL_H: number;
  readonly DESK_TOP: number;
  box: (mat: string, w: number, h: number, d: number, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => void;
  rbox: (mat: string, w: number, h: number, d: number, r: number, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => void;
  cyl: (mat: string, rt: number, rb: number, h: number, x: number, y: number, z: number, seg?: number, rx?: number, ry?: number, rz?: number) => void;
  cone: (mat: string, r: number, h: number, x: number, y: number, z: number, seg?: number, rx?: number, ry?: number, rz?: number) => void;
  sph: (mat: string, r: number, x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, ws?: number, hs?: number) => void;
  tor: (mat: string, R: number, r: number, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number, arc?: number) => void;
  lathe: (mat: string, profile: ReadonlyArray<readonly [number, number]>, x: number, y: number, z: number, seg?: number) => void;
  tube: (mat: string, pts: ReadonlyArray<readonly [number, number, number]>, radius: number, segs?: number, closed?: boolean) => void;
  cylBetween: (mat: string, a: readonly [number, number, number], b: readonly [number, number, number], radius: number, seg?: number) => void;
  push: (mat: string, geo: THREE.BufferGeometry, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number, sx?: number, sy?: number, sz?: number) => void;
  withBase: (x: number, y: number, z: number, rx: number, ry: number, rz: number, fn: () => void) => void;
  addLed: (x: number, y: number, z: number, color: number, sx?: number, sy?: number, sz?: number, mode?: 0 | 1 | 2 | 3, speed?: number, phase?: number) => void;
  localToWorld: (baseX: number, baseY: number, baseZ: number, yaw: number, lx: number, ly: number, lz: number) => THREE.Vector3;
}

const TAU = Math.PI * 2;

function rngFrom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Draws an immediate golden-hour Chhath Ghat panorama over the Ganga onto a
 * 3:1 canvas, then asynchronously swaps in /art/ghat.svg (pixel-crisp) when
 * running in a browser where public/art/ghat.svg is reachable.
 */
export function createGangaArtTexture(): THREE.CanvasTexture {
  const W = 480;
  const H = 160;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich dusk-sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    sky.addColorStop(0.0, '#1e1330');
    sky.addColorStop(0.32, '#622750');
    sky.addColorStop(0.62, '#c85b42');
    sky.addColorStop(0.88, '#f5a542');
    sky.addColorStop(1.0, '#ffe48f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H * 0.62);

    // Sun disc + golden reflection halo
    const sunX = W * 0.64;
    const sunY = H * 0.44;
    const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 66);
    halo.addColorStop(0, 'rgba(255, 244, 180, 0.95)');
    halo.addColorStop(0.35, 'rgba(255, 178, 72, 0.45)');
    halo.addColorStop(1, 'rgba(255, 130, 50, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H * 0.7);
    ctx.fillStyle = '#fff0a4';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 17, 0, TAU);
    ctx.fill();

    // Distant ghat temple shikharas & arched pavilions on left
    ctx.fillStyle = '#2a1529';
    ctx.fillRect(0, H * 0.48, 128, H * 0.16);
    const drawShikhara = (cx: number, baseY: number, w: number, h: number): void => {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.5, baseY);
      ctx.quadraticCurveTo(cx - w * 0.4, baseY - h * 0.6, cx, baseY - h);
      ctx.quadraticCurveTo(cx + w * 0.4, baseY - h * 0.6, cx + w * 0.5, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(cx - 1.5, baseY - h - 7, 3, 7);
    };
    drawShikhara(32, H * 0.48, 22, 42);
    drawShikhara(64, H * 0.48, 18, 34);
    drawShikhara(98, H * 0.48, 16, 26);

    // Opposite shore band on right
    ctx.fillStyle = '#331c2e';
    ctx.fillRect(360, H * 0.55, 120, H * 0.08);
    drawShikhara(424, H * 0.55, 14, 24);

    // Ganga river surface
    const river = ctx.createLinearGradient(0, H * 0.61, 0, H);
    river.addColorStop(0.0, '#3a6c74');
    river.addColorStop(0.32, '#29656b');
    river.addColorStop(1.0, '#143339');
    ctx.fillStyle = river;
    ctx.fillRect(0, H * 0.61, W, H * 0.39);

    // Warm shimmer path across river
    for (let i = 0; i < 20; i += 1) {
      const y = H * 0.63 + i * 3;
      const rw = 16 + i * 3.8;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 222, 130, 0.58)' : 'rgba(255, 166, 70, 0.42)';
      ctx.fillRect(sunX - rw * 0.5 + Math.sin(i * 1.4) * 5, y, rw, 1.8);
    }

    // Ghat steps descending on left-foreground
    for (let s = 0; s < 5; s += 1) {
      ctx.fillStyle = s % 2 === 0 ? '#5c3128' : '#7a402c';
      ctx.fillRect(0, H * 0.63 + s * 10, 125 - s * 12, 9);
      ctx.fillStyle = 'rgba(255, 188, 92, 0.25)';
      ctx.fillRect(0, H * 0.63 + s * 10, 125 - s * 12, 1.5);
    }

    // Floating wooden country boat silhouette
    ctx.fillStyle = '#140b18';
    ctx.beginPath();
    ctx.moveTo(205, 118);
    ctx.quadraticCurveTo(234, 126, 266, 116);
    ctx.lineTo(258, 124);
    ctx.lineTo(212, 124);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(226, 108, 4, 10);
    ctx.beginPath();
    ctx.arc(228, 106, 2.5, 0, TAU);
    ctx.fill();

    // Glowing floating Chhath diyas
    const diyas: ReadonlyArray<readonly [number, number]> = [
      [112, 122], [148, 130], [176, 126], [198, 138], [248, 136],
      [292, 128], [332, 134], [374, 124], [412, 132], [134, 144],
      [268, 146], [352, 144],
    ];
    for (const [dx, dy] of diyas) {
      ctx.fillStyle = 'rgba(255, 184, 64, 0.35)';
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff0a4';
      ctx.fillRect(dx - 1.5, dy - 1.5, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  // Upgrade seamlessly with the real public/art/ghat.svg in browsers
  if (typeof Image !== 'undefined' && typeof window !== 'undefined') {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const c2 = canvas.getContext('2d');
      if (!c2) return;
      c2.imageSmoothingEnabled = false;
      c2.clearRect(0, 0, W, H);
      c2.drawImage(img, 0, 0, W, H);
      tex.needsUpdate = true;
    };
    img.src = '/art/ghat.svg';
  }

  return tex;
}

/** Warm perforated birch pegboard texture with soft grain and crisp holes. */
export function createPegboardTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 384;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#d7b689');
    grad.addColorStop(1, '#c39c6d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle wood grain
    const rand = rngFrom(8821);
    for (let i = 0; i < 42; i += 1) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 86, 44, 0.14)' : 'rgba(255, 232, 198, 0.16)';
      ctx.lineWidth = 1 + rand() * 1.5;
      const y = rand() * H;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(W * 0.33, y + (rand() - 0.5) * 8, W * 0.66, y + (rand() - 0.5) * 8, W, y);
      ctx.stroke();
    }

    // Drilled pegboard grid with chamfered edge highlights
    const step = 24;
    for (let y = 18; y < H - 10; y += step) {
      for (let x = 20; x < W - 12; x += step) {
        // Soft outer chamfer recess
        ctx.fillStyle = 'rgba(92, 58, 28, 0.34)';
        ctx.beginPath();
        ctx.arc(x, y, 3.6, 0, TAU);
        ctx.fill();
        // Dark drilled cavity
        ctx.fillStyle = 'rgba(38, 22, 11, 0.88)';
        ctx.beginPath();
        ctx.arc(x, y, 2.55, 0, TAU);
        ctx.fill();
        // Lower-right rim catchlight
        ctx.fillStyle = 'rgba(255, 234, 198, 0.32)';
        ctx.beginPath();
        ctx.arc(x + 0.85, y + 0.95, 1.25, 0, TAU);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Adds rich, cohesive workshop furnishings filling every bare quadrant
 * without obscuring the hero CRT:
 * - Dual-bay walnut bookshelves on the left wall
 * - Birch pegboard, tools & rolling orange tool chest (front-left wall)
 * - Cozy chai & vintage transistor radio nook (front-left floor)
 * - Panoramic framed Ganga ghat art + floating shelf + wall clock (back-right wall)
 * - Framed retro workshop poster (back-left wall next to window)
 * - Tiny home lab server rack with blinking switch/NAS LEDs & coiled Ethernet cables (right)
 * - Teal swivel desk chair pulled slightly aside (zero CRT occlusion)
 * - Potted greenery (fiddle-leaf corner pot, striped ceramic palm, trailing shelf pothos)
 * - Slatted cable crate & wooden cable spool (front-right floor)
 */
export function buildWorkshopFurnishings(k: WorkshopPropKit): void {
  const { FLOOR, box, rbox, cyl, cone, sph, tor, lathe, tube, cylBetween, push, withBase, addLed, localToWorld } = k;
  const rand = rngFrom(202605);
  const BOOK_COLORS = ['bookRed', 'bookMustard', 'bookNavy', 'bookForest', 'bookTeal', 'bookCream', 'bookPlum', 'orangeDeep'] as const;

  const fillBookRow = (startX: number, endX: number, shelfTopY: number, zCenter: number, maxH: number): void => {
    let cursor = startX;
    while (cursor < endX - 0.16) {
      if (rand() < 0.08 && cursor < endX - 0.5) {
        // small gap
        cursor += 0.22 + rand() * 0.18;
        continue;
      }
      const thick = 0.16 + rand() * 0.16;
      if (cursor + thick > endX) break;
      const h = maxH * (0.64 + rand() * 0.34);
      const d = 0.72 + rand() * 0.2;
      const mat = BOOK_COLORS[Math.floor(rand() * BOOK_COLORS.length)] ?? 'bookNavy';
      const lean = cursor > endX - 0.55 && rand() < 0.38 ? -0.18 : 0;
      box(mat, thick - 0.012, h, d, cursor + thick * 0.5, shelfTopY + h * 0.5, zCenter + (0.04 - rand() * 0.08), 0, 0, lean);
      // subtle spine stripe & lower band
      box('creamShade', thick * 0.78, 0.04, 0.022, cursor + thick * 0.5, shelfTopY + h * 0.72, zCenter + d * 0.5 + 0.012, 0, 0, lean);
      box('brassDark', thick * 0.74, 0.022, 0.018, cursor + thick * 0.5, shelfTopY + h * 0.18, zCenter + d * 0.5 + 0.01, 0, 0, lean);
      cursor += thick + (lean !== 0 ? 0.06 : 0.012);
    }
  };

  /* ================================================================ */
  /*  A. LEFT WALL DUAL-BAY WALNUT BOOKSHELVES (x=-11.65, z=-8.6..1.8) */
  /* ================================================================ */

  const buildBookshelfBay = (cz: number): void => {
    // Facing +X into the room: local X = width along room Z, local Z = depth into room
    withBase(-11.72, FLOOR, cz, 0, Math.PI / 2, 0, () => {
      const W = 4.65;
      const H = 6.95;
      const D = 1.32;
      const T = 0.16;

      // Plinth base, recessed toe-kick & back panel
      box('woodDark', W + 0.1, 0.32, D + 0.08, 0, 0.16, 0.02);
      box('black', W - 0.16, 0.06, 0.04, 0, 0.03, D * 0.5 + 0.06);
      box('brassDark', W + 0.08, 0.035, 0.022, 0, 0.29, D * 0.5 + 0.065);
      box('woodDark', W - 0.1, H - 0.2, 0.09, 0, H * 0.5, -D * 0.5 + 0.05);

      // Left / right side panels + top crown molding
      box('woodMid', T, H, D, -W * 0.5 + T * 0.5, H * 0.5, 0);
      box('woodMid', T, H, D, W * 0.5 - T * 0.5, H * 0.5, 0);
      box('woodLight', W + 0.26, 0.18, D + 0.2, 0, H + 0.05, 0.06);
      box('brass', W + 0.12, 0.04, 0.05, 0, H - 0.05, D * 0.5 + 0.055);

      // 5 shelves with brass front pin accents
      const shelfYs = [0.34, 1.72, 3.05, 4.38, 5.66];
      for (const sy of shelfYs) {
        box('woodMid', W - T * 2, 0.12, D - 0.06, 0, sy, 0.02);
        box('woodLight', W - T * 2, 0.045, 0.04, 0, sy, D * 0.5);
        for (const sx of [-1, 1] as const) {
          cyl('brass', 0.028, 0.028, 0.03, sx * (W * 0.5 - T - 0.03), sy - 0.085, D * 0.5 - 0.12, 8, 0, 0, Math.PI / 2);
        }
      }

      // Shelf 1: woven rattan storage baskets with brass label frames
      for (const bx of [-1.2, 0.95] as const) {
        rbox('basket', 1.68, 0.92, 0.96, 0.06, bx, 0.86, 0.05);
        box('basketDark', 1.72, 0.1, 1.0, bx, 1.32, 0.05);
        box('basketDark', 1.7, 0.04, 0.03, bx, 0.66, 0.535);
        box('basketDark', 1.7, 0.04, 0.03, bx, 1.12, 0.535);
        box('brassDark', 0.52, 0.22, 0.03, bx, 0.95, 0.535);
        box('cream', 0.44, 0.16, 0.032, bx, 0.95, 0.548);
      }

      // Shelf 2: horizontal book stack + upright books + brass bookend
      fillBookRow(-W * 0.5 + 0.26, 0.35, 1.78, 0.02, 1.05);
      box('brass', 0.09, 0.72, 0.68, 0.48, 2.14, 0.05);
      box('bookRed', 1.15, 0.22, 0.86, 1.35, 1.89, 0.06, 0, 0.08, 0);
      box('bookCream', 1.06, 0.18, 0.78, 1.32, 2.09, 0.05, 0, -0.05, 0);
      box('bookTeal', 0.94, 0.17, 0.72, 1.36, 2.26, 0.06, 0, 0.06, 0);

      // Shelf 3: upright books + cassette stack + tiny ceramic orb
      fillBookRow(-W * 0.5 + 0.26, 1.05, 3.11, 0.04, 1.06);
      lathe('terracotta', [[0, 0], [0.22, 0], [0.3, 0.24], [0.22, 0.48], [0.1, 0.56], [0.12, 0.64], [0, 0.64]], 1.55, 3.11, 0.12, 14);

      // Shelf 4: books + small brass globe
      fillBookRow(-0.2, W * 0.5 - 0.28, 4.44, 0.02, 1.02);
      lathe('brassDark', [[0, 0], [0.26, 0], [0.22, 0.08], [0.06, 0.12], [0.06, 0.28], [0, 0.28]], -1.25, 4.44, 0.08, 12);
      sph('tealPaint', 0.34, -1.25, 4.98, 0.08, 1, 1, 1, 14, 10);
      tor('brass', 0.39, 0.03, -1.25, 4.98, 0.08, 0.3, 0.2, 0.4);

      // Shelf 5: mixed books + terracotta plant pot
      fillBookRow(-W * 0.5 + 0.28, 0.85, 5.72, 0.03, 0.96);
      box('bookNavy', 0.98, 0.18, 0.72, 1.48, 5.81, 0.06, 0, -0.1, 0);
      sph('duckYellow', 0.18, 1.48, 6.07, 0.06, 1.1, 0.9, 1.1, 10, 8);
    });
  };

  buildBookshelfBay(-6.15);
  buildBookshelfBay(-1.1);

  // Decorative terracotta planter & trailing vine on top of the bookshelf
  withBase(-11.68, FLOOR + 7.09, -2.55, 0, 0.2, 0, () => {
    lathe('terracotta', [[0, 0], [0.36, 0], [0.46, 0.62], [0.5, 0.72], [0.42, 0.72], [0.38, 0.16], [0, 0.16]], 0, 0, 0, 16);
    cyl('woodDark', 0.4, 0.4, 0.05, 0, 0.66, 0, 14);
    for (const [lx, ly, lz, lr, m] of [
      [0.05, 1.0, 0.0, 0.42, 'leafMid'],
      [0.38, 0.92, 0.22, 0.34, 'leafLight'],
      [-0.28, 0.94, -0.24, 0.36, 'leafDark'],
      [0.24, 0.88, -0.36, 0.32, 'leafOlive'],
    ] as const) {
      push(m, new THREE.SphereGeometry(lr, 8, 6), lx, ly, lz, 0.2, 0.4, 0.1, 1.1, 0.65, 0.9);
    }
    tube('stem', [[0.42, 0.68, 0.1], [0.68, 0.42, 0.22], [0.76, -0.18, 0.32], [0.68, -0.88, 0.24], [0.74, -1.45, 0.3]], 0.032, 24);
    for (const [vx, vy, vz] of [[0.68, 0.32, 0.25], [0.78, -0.25, 0.34], [0.7, -0.88, 0.28], [0.74, -1.42, 0.32]] as const) {
      push('leafLight', new THREE.SphereGeometry(0.24, 7, 5), vx, vy, vz, 0.3, 0.6, 0.2, 1.2, 0.24, 0.85);
    }
  });

  /* ================================================================ */
  /*  B. LEFT FRONT PEGBOARD, TOOLS & ROLLING TOOL CHEST               */
  /* ================================================================ */

  // Pegboard mounted on left wall facing +X
  withBase(-12.42, 5.55, 5.1, 0, Math.PI / 2, 0, () => {
    const pw = 4.5;
    const ph = 3.0;
    // Walnut frame + inner brass rabbet + perforated birch board
    rbox('woodDark', pw + 0.26, ph + 0.26, 0.14, 0.04, 0, 0, 0.02);
    box('brassDark', pw + 0.08, ph + 0.08, 0.04, 0, 0, 0.072);
    push('pegboardMat', new THREE.PlaneGeometry(pw, ph), 0, 0, 0.098);

    // Brass mounting pins
    for (const px of [-pw * 0.46, pw * 0.46] as const) {
      for (const py of [-ph * 0.44, ph * 0.44] as const) {
        cyl('brass', 0.058, 0.058, 0.05, px, py, 0.12, 12, Math.PI / 2, 0, 0);
        cyl('brassDark', 0.024, 0.024, 0.02, px, py, 0.148, 8, Math.PI / 2, 0, 0);
      }
    }

    // Row of 4 hanging screwdrivers (orange/teal handles with rubber bolsters & brass ferrules)
    for (let i = 0; i < 4; i += 1) {
      const tx = -1.78 + i * 0.34;
      cyl('steelDark', 0.018, 0.018, 0.12, tx, 1.02, 0.13, 8, Math.PI / 2, 0, 0);
      cyl(i % 2 === 0 ? 'orange' : 'tealPaint', 0.078, 0.07, 0.36, tx, 0.81, 0.165, 12);
      cyl('black', 0.082, 0.072, 0.08, tx, 0.6, 0.165, 12);
      cyl('brass', 0.044, 0.036, 0.06, tx, 0.54, 0.165, 10);
      cyl('chrome', 0.022, 0.019, 0.64, tx, 0.2, 0.165, 10);
      box('steelDark', 0.05, 0.06, 0.018, tx, -0.13, 0.165);
    }

    // Three chrome wrenches stepped in size with recessed jaw slots
    for (let i = 0; i < 3; i += 1) {
      const wx = -0.25 + i * 0.38;
      const wh = 1.05 - i * 0.16;
      cyl('steelDark', 0.016, 0.016, 0.1, wx, 0.96, 0.13, 8, Math.PI / 2, 0, 0);
      box('steel', 0.095, wh, 0.042, wx, 0.9 - wh * 0.5, 0.165);
      cyl('steel', 0.145, 0.145, 0.052, wx, 0.92, 0.165, 12, Math.PI / 2, 0, 0);
      cyl('charcoal', 0.058, 0.058, 0.06, wx, 0.95, 0.165, 10, Math.PI / 2, 0, 0);
      cyl('steel', 0.125, 0.125, 0.052, wx, 0.88 - wh, 0.165, 12, Math.PI / 2, 0, 0);
      cyl('charcoal', 0.048, 0.048, 0.06, wx, 0.84 - wh, 0.165, 10, Math.PI / 2, 0, 0);
    }

    // Claw hammer with matte rubber grip sleeve & steel striking face
    cyl('woodLight', 0.056, 0.05, 0.62, 1.05, 0.63, 0.165, 12);
    cyl('black', 0.064, 0.056, 0.48, 1.05, 0.08, 0.165, 12);
    box('charcoal', 0.48, 0.165, 0.14, 1.05, 0.95, 0.175);
    cyl('steel', 0.075, 0.07, 0.08, 0.78, 0.95, 0.175, 10, 0, 0, Math.PI / 2);

    // Masking tape ring + coiled orange jumper cable on steel peg hooks
    cyl('steelDark', 0.02, 0.02, 0.14, 1.72, 1.02, 0.135, 8, Math.PI / 2, 0, 0);
    tor('tape', 0.28, 0.075, 1.72, 0.78, 0.175, 0, 0, 0);
    cyl('steelDark', 0.02, 0.02, 0.16, 1.7, 0.26, 0.135, 8, Math.PI / 2, 0, 0);
    tor('orange', 0.24, 0.045, 1.68, 0.05, 0.185, 0, 0, 0);
    tor('tealPaint', 0.2, 0.04, 1.74, 0.02, 0.23, 0, 0, 0);

    // Lower rail with 4 colorful parts bins & brass label lips
    box('woodMid', 4.1, 0.12, 0.38, 0, -0.78, 0.22);
    box('brassDark', 4.12, 0.03, 0.03, 0, -0.73, 0.415);
    const binMats = ['orange', 'tealPaint', 'bookMustard', 'orangeDeep'] as const;
    for (let i = 0; i < 4; i += 1) {
      const bx = -1.35 + i * 0.9;
      rbox(binMats[i]!, 0.72, 0.52, 0.5, 0.04, bx, -1.02, 0.28);
      box('charcoal', 0.56, 0.18, 0.035, bx, -1.06, 0.53);
      box('cream', 0.46, 0.11, 0.02, bx, -1.06, 0.555);
    }
  });

  // Low rolling orange/charcoal workshop tool chest under the pegboard
  withBase(-11.2, FLOOR, 5.1, 0, Math.PI / 2, 0, () => {
    const cw = 3.9;
    const ch = 2.45;
    const cd = 1.65;
    // 4 caster wheels with steel fork brackets & matte rubber treads flush at y=0
    for (const wx of [-1.55, 1.55] as const) {
      for (const wz of [-0.55, 0.55] as const) {
        box('steelDark', 0.2, 0.12, 0.18, wx, 0.26, wz);
        cyl('black', 0.16, 0.16, 0.12, wx, 0.16, wz, 14, 0, 0, Math.PI / 2);
        cyl('chrome', 0.06, 0.06, 0.14, wx, 0.16, wz, 10, 0, 0, Math.PI / 2);
      }
    }
    rbox('orangeDeep', cw, ch - 0.3, cd, 0.06, 0, 0.3 + (ch - 0.3) * 0.5, 0);
    // Vertical matte corner bumper guards
    for (const cx of [-cw * 0.5, cw * 0.5] as const) {
      box('charcoal', 0.1, ch - 0.28, 0.1, cx, 0.3 + (ch - 0.3) * 0.5, cd * 0.5);
    }
    // Worktop steel tray rim + inset matte rubber mat
    box('steelDark', cw + 0.12, 0.1, cd + 0.12, 0, ch + 0.02, 0);
    box('black', cw - 0.08, 0.04, cd - 0.08, 0, ch + 0.08, 0);
    // 4 drawers with dark reveal shadows, brushed steel pulls & lock cylinder
    for (let d = 0; d < 4; d += 1) {
      const dy = 0.62 + d * 0.48;
      box('black', cw - 0.22, 0.4, 0.03, 0, dy, cd * 0.5 + 0.005);
      box('orange', cw - 0.26, 0.36, 0.055, 0, dy, cd * 0.5 + 0.032);
      box('chrome', 1.24, 0.05, 0.045, 0, dy + 0.065, cd * 0.5 + 0.088);
      for (const bx of [-0.56, 0.56] as const) {
        box('steelDark', 0.07, 0.07, 0.04, bx, dy + 0.065, cd * 0.5 + 0.068);
      }
    }
    cyl('brass', 0.055, 0.055, 0.04, 1.48, 2.06, cd * 0.5 + 0.065, 12, Math.PI / 2, 0, 0);
    // Soldering wire spool + brass oil can on top
    cyl('woodLight', 0.26, 0.26, 0.06, -1.1, ch + 0.13, 0.1, 16);
    cyl('steel', 0.19, 0.19, 0.32, -1.1, ch + 0.31, 0.1, 16);
    cyl('woodLight', 0.26, 0.26, 0.06, -1.1, ch + 0.49, 0.1, 16);
    cyl('brass', 0.22, 0.24, 0.36, 1.05, ch + 0.28, -0.15, 16);
    cyl('brassDark', 0.09, 0.11, 0.06, 1.05, ch + 0.48, -0.15, 12);
    cone('brassDark', 0.055, 0.28, 1.05, ch + 0.63, -0.15, 12);
    tor('brass', 0.12, 0.022, 0.82, ch + 0.32, -0.15, 0, 0, Math.PI * 0.5, Math.PI);
  });

  // Taped cardboard parcel box tucked between bookshelf and tool chest
  withBase(-10.75, FLOOR, 2.55, 0, 0.22, 0, () => {
    rbox('cardboard', 1.48, 1.12, 1.18, 0.03, 0, 0.56, 0);
    box('tape', 1.5, 0.02, 0.22, 0, 1.135, 0);
    box('tape', 0.22, 0.38, 0.02, 0, 0.94, 0.602);
    box('cream', 0.42, 0.26, 0.02, 0.36, 0.62, 0.602);
    box('charcoal', 0.28, 0.04, 0.015, 0.36, 0.68, 0.616);
    box('charcoal', 0.22, 0.025, 0.015, 0.36, 0.6, 0.616);
  });

  /* ================================================================ */
  /*  C. BACK WALL GALLERY: POSTER, PANORAMIC GANGA ART, SHELF, CLOCK  */
  /* ================================================================ */

  // Framed retro screen-print poster (uses prebuilt posterMat!) left of CRT
  withBase(-4.25, 6.85, -9.42, 0, 0, 0, () => {
    rbox('woodDark', 2.48, 3.04, 0.14, 0.03, 0, 0, 0.02);
    box('cream', 2.24, 2.8, 0.05, 0, 0, 0.075);
    push('posterMat', new THREE.PlaneGeometry(1.94, 2.46), 0, 0, 0.106);
  });

  // Thin physical gallery-framed Fight Club & Mr. Robot prints above CRT (unoccluded facing default camera)
  const hangThinFramedPoster = (
    cx: number,
    cy: number,
    frameMat: string,
    accentMat: string,
    artMat: string,
  ): void => {
    const outerW = 1.72;
    const outerH = 2.16;
    const rail = 0.068;
    const depth = 0.105;
    const artW = outerW - rail * 2;
    const artH = outerH - rail * 2;
    withBase(cx, cy, -9.49, 0, 0, 0, () => {
      // Backing board flush to brick wall
      box(frameMat, outerW - 0.02, outerH - 0.02, 0.04, 0, 0, 0.02);
      // Recessed artwork face
      push(artMat, new THREE.PlaneGeometry(artW, artH), 0, 0, 0.044);
      // 4 slim perimeter rails forming a true physical recessed frame
      box(frameMat, outerW, rail, depth, 0, (outerH - rail) * 0.5, depth * 0.5);
      box(frameMat, outerW, rail, depth, 0, -(outerH - rail) * 0.5, depth * 0.5);
      box(frameMat, rail, artH, depth, -(outerW - rail) * 0.5, 0, depth * 0.5);
      box(frameMat, rail, artH, depth, (outerW - rail) * 0.5, 0, depth * 0.5);
      // Tiny miter corner pin accents
      for (const sx of [-1, 1] as const) {
        for (const sy of [-1, 1] as const) {
          box(accentMat, 0.036, 0.036, 0.012, sx * (outerW * 0.5 - rail * 0.5), sy * (outerH * 0.5 - rail * 0.5), depth + 0.004);
        }
      }
    });
  };

  hangThinFramedPoster(-0.25, 8.70, 'charcoal', 'brass', 'fightClubPosterMat');
  hangThinFramedPoster(2.86, 8.70, 'black', 'steelDark', 'mrRobotPosterMat');

  // Panoramic framed Chhath Ghat art (exact 3:1 aspect matching public/art/ghat.svg)
  withBase(7.15, 7.25, -9.42, 0, 0, 0, () => {
    const aw = 5.4;
    const ah = 1.8;
    // Walnut museum frame + warm cream mat
    rbox('woodDark', aw + 0.86, ah + 0.84, 0.18, 0.04, 0, 0, 0.03);
    box('brassDark', aw + 0.62, ah + 0.6, 0.06, 0, 0, 0.096);
    box('cream', aw + 0.5, ah + 0.48, 0.05, 0, 0, 0.109);
    push('gangaArtMat', new THREE.PlaneGeometry(aw, ah), 0, 0, 0.14);

    // Classic brass gallery picture light bar above frame
    box('brassDark', 0.5, 0.16, 0.22, 0, ah * 0.5 + 0.56, 0.08);
    cylBetween('brass', [0, ah * 0.5 + 0.56, 0.16], [0, ah * 0.5 + 0.62, 0.58], 0.04, 10);
    cyl('brass', 0.095, 0.095, 2.55, 0, ah * 0.5 + 0.62, 0.6, 14, 0, 0, Math.PI / 2);
    cyl('glowWarm', 0.055, 0.055, 2.38, 0, ah * 0.5 + 0.54, 0.58, 10, 0, 0, Math.PI / 2);
  });

  // Floating walnut shelf under the Ganga art with parts bin, mini books & trailing pothos
  withBase(7.15, 4.95, -8.9, 0, 0, 0, () => {
    box('woodMid', 4.9, 0.18, 1.12, 0, 0, 0);
    box('woodLight', 4.92, 0.05, 0.04, 0, 0.06, 0.57);
    for (const bx of [-1.75, 1.75] as const) {
      box('brassDark', 0.12, 0.55, 0.08, bx, -0.34, -0.42);
      cylBetween('brass', [bx, -0.52, -0.4], [bx, -0.08, 0.42], 0.035, 8);
    }
    // Stacked books
    box('bookTeal', 1.15, 0.18, 0.78, -1.55, 0.18, 0.06, 0, 0.12, 0);
    box('bookMustard', 1.02, 0.16, 0.72, -1.52, 0.35, 0.05, 0, -0.06, 0);
    // Orange hardware bin
    rbox('orange', 0.92, 0.58, 0.68, 0.04, 0.1, 0.38, 0.04);
    box('charcoal', 0.7, 0.16, 0.04, 0.1, 0.36, 0.39);
    // Small potted succulent + trailing leaf
    lathe('ivoryBright', [[0, 0], [0.24, 0], [0.3, 0.46], [0.34, 0.52], [0.26, 0.52], [0, 0.12]], 1.68, 0.09, 0.06, 14);
    sph('leafLight', 0.28, 1.68, 0.66, 0.06, 1.25, 0.62, 1.1, 10, 7);
    sph('leafMid', 0.2, 1.9, 0.54, 0.22, 1.1, 0.35, 0.9, 8, 6);
  });

  // Round cream & brass workshop wall clock (back-right edge)
  withBase(11.35, 7.25, -9.38, 0, 0, 0, () => {
    cyl('brass', 0.88, 0.92, 0.2, 0, 0, 0.06, 24, Math.PI / 2, 0, 0);
    cyl('ivoryBright', 0.78, 0.78, 0.06, 0, 0, 0.14, 24, Math.PI / 2, 0, 0);
    for (let h = 0; h < 12; h += 1) {
      const a = (h / 12) * TAU;
      box('charcoal', 0.04, h % 3 === 0 ? 0.16 : 0.09, 0.03, Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.18, 0, 0, -a);
    }
    box('charcoal', 0.055, 0.42, 0.03, -0.14, 0.12, 0.19, 0, 0, 0.85);
    box('charcoal', 0.04, 0.56, 0.03, 0.16, 0.16, 0.2, 0, 0, -0.78);
    box('orange', 0.02, 0.6, 0.02, 0.06, -0.14, 0.21, 0, 0, -2.7);
    sph('brassDark', 0.06, 0, 0, 0.22);
  });

  /* ================================================================ */
  /*  D. HOME LAB SERVER RACK & COILED NETWORK CABLES (right side)     */
  /* ================================================================ */

  const rackX = 9.55;
  const rackZ = -4.25;
  const rackYaw = -0.32;

  withBase(rackX, FLOOR, rackZ, 0, rackYaw, 0, () => {
    const rw = 2.75;
    const rd = 2.3;
    const rh = 5.1;

    // Leveling feet
    for (const fx of [-1.18, 1.18] as const) {
      for (const fz of [-0.95, 0.95] as const) {
        cyl('brassDark', 0.12, 0.15, 0.16, fx, 0.08, fz, 10);
      }
    }

    // 4-post steel rack chassis
    rbox('charcoal', rw, 0.16, rd, 0.03, 0, 0.24, 0);
    rbox('charcoal', rw, 0.18, rd, 0.03, 0, rh + 0.06, 0);
    box('brass', rw + 0.04, 0.03, 0.05, 0, rh + 0.13, rd * 0.5 + 0.01);
    for (const px of [-rw * 0.5 + 0.11, rw * 0.5 - 0.11] as const) {
      for (const pz of [-rd * 0.5 + 0.11, rd * 0.5 - 0.11] as const) {
        box('slate', 0.18, rh - 0.12, 0.18, px, 0.24 + (rh - 0.12) * 0.5, pz);
      }
    }
    // Side perforated brace bars
    for (const side of [-1, 1] as const) {
      for (let by = 1.1; by <= 4.3; by += 1.05) {
        box('gunmetal', 0.06, 0.14, rd - 0.34, side * (rw * 0.5 - 0.08), by, 0);
      }
    }

    // Bottom 3U UPS unit
    rbox('black', rw - 0.34, 1.02, rd - 0.32, 0.03, 0, 0.86, 0);
    box('slate', 1.1, 0.52, 0.05, -0.5, 0.86, rd * 0.5 - 0.14);
    box('glowAmber', 0.42, 0.14, 0.03, 0.55, 1.02, rd * 0.5 - 0.14);

    // 4U NAS enclosure with 8 hot-swap drive caddies
    rbox('slate', rw - 0.34, 1.38, rd - 0.34, 0.03, 0, 2.15, 0);
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const cx = -0.82 + c * 0.55;
        const cy = 1.84 + r * 0.58;
        box('charcoal', 0.47, 0.46, 0.07, cx, cy, rd * 0.5 - 0.15);
        box('tealPaint', 0.1, 0.28, 0.04, cx + 0.15, cy, rd * 0.5 - 0.11);
      }
    }

    // 2U Linux compute server with vent slots & handles
    rbox('gunmetal', rw - 0.34, 0.72, rd - 0.34, 0.03, 0, 3.28, 0);
    for (let v = 0; v < 6; v += 1) {
      box('black', 0.14, 0.42, 0.05, -0.85 + v * 0.22, 3.28, rd * 0.5 - 0.14);
    }
    for (const hx of [-1.06, 1.06] as const) {
      box('chrome', 0.06, 0.46, 0.14, hx, 3.28, rd * 0.5 - 0.11);
    }

    // 1U Patch panel + 1U Managed switch
    box('charcoal', rw - 0.34, 0.4, rd - 0.42, 0, 3.92, -0.02);
    box('slate', rw - 0.34, 0.42, rd - 0.42, 0, 4.42, -0.02);
    const patchMats = ['orange', 'tealPaint', 'duckYellow', 'bookNavy'] as const;
    for (let p = 0; p < 8; p += 1) {
      const px = -0.84 + p * 0.24;
      box(patchMats[p % 4]!, 0.13, 0.18, 0.06, px, 3.92, rd * 0.5 - 0.18);
      // Curved patch jumper dropping neatly from patch panel to switch
      tube(patchMats[p % 4]!, [
        [px, 3.96, rd * 0.5 - 0.14],
        [px + 0.04, 4.18, rd * 0.5 + 0.12 + (p % 2) * 0.08],
        [px, 4.38, rd * 0.5 - 0.14],
      ], 0.022, 10);
    }

    // Top shelf: dual-antenna Wi-Fi router + tiny orange SBC mini-PC
    rbox('black', 1.15, 0.24, 0.72, 0.04, -0.55, rh + 0.27, 0.1);
    for (const ax of [-0.95, -0.15] as const) {
      cyl('charcoal', 0.025, 0.032, 0.92, ax, rh + 0.78, -0.14, 8);
    }
    rbox('orange', 0.68, 0.26, 0.52, 0.04, 0.7, rh + 0.28, 0.15);
    box('cream', 0.28, 0.04, 0.18, 0.7, rh + 0.42, 0.15);

    // Coiled network cables hanging neatly on the right side hooks
    for (const [hookZ, mat, R] of [[-0.45, 'orange', 0.34], [0.22, 'tealPaint', 0.38], [0.62, 'duckYellow', 0.28]] as const) {
      cyl('steel', 0.035, 0.035, 0.28, rw * 0.5 + 0.08, 3.55, hookZ, 8, 0, 0, Math.PI / 2);
      tor(mat, R, 0.042, rw * 0.5 + 0.18, 3.55 - R + 0.03, hookZ, 0, Math.PI / 2, 0);
      tor(mat, R * 0.88, 0.038, rw * 0.5 + 0.23, 3.55 - R + 0.03, hookZ, 0, Math.PI / 2, 0);
    }
  });

  // Animated rack LEDs transformed into world space
  for (let i = 0; i < 6; i += 1) {
    const p = localToWorld(rackX, FLOOR, rackZ, rackYaw, -0.78 + i * 0.31, 4.46, 0.98);
    addLed(p.x, p.y, p.z, i % 2 === 0 ? 0x8bffd2 : 0xffb35a, 0.07, 0.05, 0.03, 3, 5.4, i * 0.9);
  }
  for (let c = 0; c < 4; c += 1) {
    const p = localToWorld(rackX, FLOOR, rackZ, rackYaw, -0.82 + c * 0.55 - 0.12, 2.48, 1.03);
    addLed(p.x, p.y, p.z, 0x8bffd2, 0.055, 0.055, 0.025, 1, 2.8 + c * 0.7, c * 1.3);
  }
  {
    const p = localToWorld(rackX, FLOOR, rackZ, rackYaw, 0.82, 3.3, 1.02);
    addLed(p.x, p.y, p.z, 0xff6848, 0.065, 0.05, 0.03, 2, 2.4, 0.6);
  }

  // Braided floor Ethernet cable snake running from the rack to the desk power area
  tube('tealPaint', [
    [8.6, FLOOR + 0.16, -3.5],
    [7.2, FLOOR + 0.04, -2.9],
    [6.1, FLOOR + 0.04, -2.2],
    [4.8, FLOOR + 0.04, -1.6],
    [3.5, FLOOR + 0.04, -1.9],
  ], 0.065, 28);
  tube('orange', [
    [8.8, FLOOR + 0.12, -3.2],
    [7.4, FLOOR + 0.035, -2.5],
    [6.2, FLOOR + 0.035, -1.8],
    [4.9, FLOOR + 0.035, -1.25],
    [3.4, FLOOR + 0.035, -1.7],
  ], 0.052, 28);

  /* ================================================================ */
  /*  E. TEAL SWIVEL DESK CHAIR (pulled slightly left of CRT sightline) */
  /* ================================================================ */

  withBase(-2.35, FLOOR, 1.55, 0, 0.78, 0, () => {
    // 5-star charcoal base with chrome casters
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU;
      const tipX = Math.cos(a) * 1.18;
      const tipZ = Math.sin(a) * 1.18;
      cylBetween('charcoal', [0, 0.34, 0], [tipX, 0.22, tipZ], 0.075, 8);
      cyl('chrome', 0.065, 0.065, 0.1, tipX, 0.14, tipZ, 10);
      cyl('black', 0.12, 0.12, 0.09, tipX, 0.12, tipZ, 10, Math.PI / 2, a, 0);
    }
    // Pneumatic lift cylinder + brass collar
    cyl('chrome', 0.11, 0.13, 0.92, 0, 0.76, 0, 14);
    cyl('brass', 0.15, 0.15, 0.12, 0, 0.42, 0, 14);
    rbox('charcoal', 0.85, 0.14, 0.76, 0.03, 0, 1.24, 0);

    // Sculpted teal upholstered seat cushion
    rbox('fabricTeal', 1.88, 0.32, 1.82, 0.13, 0, 1.46, 0.04);
    box('brass', 1.62, 0.03, 1.56, 0, 1.31, 0.04);

    // Curved chrome spine & walnut-backed teal backrest
    tube('chrome', [[0, 1.32, -0.78], [0, 1.5, -1.06], [0, 2.25, -1.08]], 0.065, 16);
    rbox('woodMid', 1.72, 1.48, 0.14, 0.06, 0, 2.52, -1.02, -0.1, 0, 0);
    rbox('fabricTeal', 1.62, 1.38, 0.24, 0.1, 0, 2.52, -0.88, -0.1, 0, 0);

    // Compact curved armrests
    for (const side of [-1, 1] as const) {
      cylBetween('chrome', [side * 0.98, 1.42, -0.25], [side * 1.04, 2.02, -0.25], 0.05, 8);
      rbox('woodDark', 0.18, 0.09, 0.86, 0.03, side * 1.04, 2.06, -0.05);
    }
  });

  /* ================================================================ */
  /*  F. COZY CHAI & VINTAGE RADIO CORNER (front-left floor)           */
  /* ================================================================ */

  // Round woven jute floor mat anchoring the chai nook
  cyl('basket', 3.05, 3.1, 0.045, -6.5, FLOOR + 0.024, 5.4, 28);
  tor('creamShade', 2.86, 0.028, -6.5, FLOOR + 0.048, 5.4, Math.PI / 2, 0, 0);
  tor('basketDark', 2.2, 0.02, -6.5, FLOOR + 0.048, 5.4, Math.PI / 2, 0, 0);

  // Round walnut side table on 3 splayed brass-tipped legs
  const tableX = -7.05;
  const tableZ = 5.15;
  const tableTop = FLOOR + 1.82;
  withBase(tableX, FLOOR, tableZ, 0, 0.4, 0, () => {
    cyl('woodMid', 1.56, 1.52, 0.16, 0, 1.74, 0, 28);
    tor('brass', 1.55, 0.03, 0, 1.75, 0, Math.PI / 2, 0, 0);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * TAU + 0.35;
      const topX = Math.cos(a) * 0.92;
      const topZ = Math.sin(a) * 0.92;
      const botX = Math.cos(a) * 1.24;
      const botZ = Math.sin(a) * 1.24;
      cylBetween('woodDark', [topX, 1.66, topZ], [botX, 0.02, botZ], 0.095, 10);
      cyl('brass', 0.105, 0.09, 0.18, botX, 0.09, botZ, 10);
    }

    // Vintage teal & cream transistor radio
    withBase(-0.42, 1.82, -0.32, 0, 0.25, 0, () => {
      rbox('tealPaint', 1.24, 0.78, 0.56, 0.08, 0, 0.39, 0);
      rbox('ivoryBright', 1.12, 0.64, 0.07, 0.04, 0, 0.4, 0.27);
      // Speaker grille slats
      for (let g = 0; g < 6; g += 1) {
        box('charcoal', 0.52, 0.035, 0.03, -0.22, 0.2 + g * 0.075, 0.315);
      }
      // Glowing amber dial window + brass tuning knobs
      box('glowAmber', 0.42, 0.2, 0.03, 0.28, 0.52, 0.315);
      cyl('brass', 0.085, 0.09, 0.09, 0.18, 0.24, 0.32, 12, Math.PI / 2, 0, 0);
      cyl('brass', 0.085, 0.09, 0.09, 0.4, 0.24, 0.32, 12, Math.PI / 2, 0, 0);
      // Carry handle & chrome whip antenna
      tor('woodDark', 0.32, 0.035, 0, 0.78, 0, 0, 0, 0, Math.PI);
      cylBetween('chrome', [-0.46, 0.76, -0.18], [-0.92, 1.72, -0.3], 0.018, 8);
      sph('chrome', 0.04, -0.92, 1.72, -0.3);
    });

    // Brass chai tray, teapot, 2 clay kulhads & biscuit tin
    withBase(0.42, 1.82, 0.36, 0, -0.35, 0, () => {
      cyl('brass', 0.78, 0.82, 0.06, 0, 0.03, 0, 22);
      // Mini brass kettle
      lathe('brass', [[0, 0], [0.22, 0], [0.3, 0.2], [0.26, 0.44], [0.16, 0.5], [0.18, 0.56], [0, 0.62]], -0.18, 0.06, -0.1, 16);
      cylBetween('brass', [0.06, 0.22, -0.1], [0.28, 0.48, -0.1], 0.045, 8);
      tor('woodDark', 0.18, 0.03, -0.44, 0.3, -0.1, 0, 0, Math.PI * 0.5, Math.PI);
      // Steam wisp
      tube('cream', [[-0.18, 0.7, -0.1], [-0.1, 0.9, -0.14], [-0.22, 1.08, -0.06]], 0.02, 12);
      // Two terracotta kulhads
      for (const [kx, kz] of [[0.32, 0.22], [-0.08, 0.42]] as const) {
        lathe('terracotta', [[0, 0], [0.1, 0], [0.15, 0.24], [0.125, 0.24], [0.08, 0.04], [0, 0.04]], kx, 0.06, kz, 12);
        cyl('woodDark', 0.125, 0.125, 0.02, kx, 0.23, kz, 10);
      }
      // Small red/gold biscuit tin
      cyl('bookRed', 0.24, 0.24, 0.22, 0.34, 0.17, -0.24, 14);
      cyl('brass', 0.25, 0.25, 0.04, 0.34, 0.28, -0.24, 14);
    });
  });

  // Glowing radio tuning LED pulse
  {
    const rp = localToWorld(tableX, tableTop, tableZ, 0.4, -0.34, 0.52, 0.04);
    addLed(rp.x, rp.y, rp.z, 0xffb35a, 0.09, 0.06, 0.03, 2, 1.7, 0.3);
  }

  // Plump terracotta & mustard floor pouf beside the chai table
  withBase(-4.65, FLOOR, 6.45, 0, 0.25, 0, () => {
    sph('fabricRust', 1.18, 0, 0.46, 0, 1.05, 0.48, 1.05, 20, 12);
    tor('fabricMustard', 1.12, 0.09, 0, 0.48, 0, Math.PI / 2, 0, 0);
    cyl('fabricMustard', 0.22, 0.22, 0.12, 0, 0.96, 0, 12);
  });

  /* ================================================================ */
  /*  G. POTTED GREENERY (front-left monstera + mid-right tall palm)   */
  /* ================================================================ */

  // Front-left sculpted fiddle-leaf / monstera plant in fluted terracotta pot
  withBase(-10.15, FLOOR, 7.65, 0, 0.45, 0, () => {
    lathe('terracotta', [[0, 0], [0.68, 0], [0.84, 0.3], [0.96, 1.24], [1.04, 1.38], [0.92, 1.44], [0.82, 1.34], [0.72, 0.25], [0, 0.25]], 0, 0, 0, 20);
    tor('terraDark', 0.97, 0.05, 0, 1.28, 0, Math.PI / 2, 0, 0);
    cyl('woodDark', 0.84, 0.84, 0.08, 0, 1.3, 0, 16);

    const leaves: ReadonlyArray<readonly [number, number, number, number, number, string]> = [
      [0.0, 2.75, 0.0, 0.82, 0.2, 'leafLight'],
      [0.72, 2.35, 0.42, 0.72, 1.1, 'leafMid'],
      [-0.68, 2.42, 0.34, 0.74, -0.9, 'leafMid'],
      [0.34, 2.15, -0.74, 0.68, 2.4, 'leafDark'],
      [-0.44, 2.08, -0.66, 0.7, -2.2, 'leafDark'],
      [0.86, 1.85, -0.15, 0.62, 1.6, 'leafOlive'],
      [-0.84, 1.9, -0.1, 0.64, -1.7, 'leafLight'],
      [0.08, 2.02, 0.82, 0.66, 0.1, 'leafLight'],
    ];
    for (const [lx, ly, lz, lr, yaw, mat] of leaves) {
      tube('stem', [[lx * 0.15, 1.32, lz * 0.15], [lx * 0.6, ly * 0.76, lz * 0.6], [lx, ly, lz]], 0.045, 10);
      push(mat, new THREE.SphereGeometry(lr, 9, 6), lx, ly, lz, 0.42, yaw, 0.1, 1.2, 0.24, 0.86);
    }
  });

  // Tall striped ceramic planter with feathery indoor palm (mid-right)
  withBase(10.55, FLOOR, 1.65, 0, -0.6, 0, () => {
    lathe('ivoryBright', [[0, 0], [0.58, 0], [0.76, 0.7], [0.74, 1.62], [0.68, 1.72], [0.58, 1.72], [0.56, 0.2], [0, 0.2]], 0, 0, 0, 20);
    for (const sy of [0.52, 0.96, 1.38] as const) {
      lathe('tealPaint', [[0.72, sy], [0.77, sy], [0.77, sy + 0.16], [0.72, sy + 0.16]], 0, 0, 0, 20);
    }
    cyl('woodDark', 0.6, 0.6, 0.08, 0, 1.62, 0, 16);

    for (let f = 0; f < 9; f += 1) {
      const a = (f / 9) * TAU + (rand() - 0.5) * 0.2;
      const topR = 0.95 + (f % 3) * 0.28;
      const topY = 3.25 + (f % 2) * 0.62;
      const tx = Math.cos(a) * topR;
      const tz = Math.sin(a) * topR;
      tube('stem', [[0, 1.65, 0], [tx * 0.45, topY * 0.78, tz * 0.45], [tx, topY, tz]], 0.04, 12);
      const frondMat = f % 3 === 0 ? 'leafLight' : f % 2 === 0 ? 'leafMid' : 'leafDark';
      push(frondMat, new THREE.SphereGeometry(0.68, 8, 5), tx, topY - 0.06, tz, 0.45, -a + Math.PI * 0.5, 0, 1.45, 0.18, 0.62);
    }
  });

  /* ================================================================ */
  /*  H. FRONT-RIGHT MAKER CRATE & CABLE SPOOL                         */
  /* ================================================================ */

  // Slatted walnut crate packed with coiled Cat6 network cables
  withBase(8.55, FLOOR, 5.75, 0, -0.34, 0, () => {
    const w = 2.6;
    const h = 1.45;
    const d = 1.95;
    box('woodDark', w, 0.1, d, 0, 0.05, 0);
    // Corner posts
    for (const px of [-w * 0.5 + 0.08, w * 0.5 - 0.08] as const) {
      for (const pz of [-d * 0.5 + 0.08, d * 0.5 - 0.08] as const) {
        box('woodDark', 0.14, h, 0.14, px, h * 0.5, pz);
      }
    }
    // Horizontal slats
    for (const sy of [0.34, 0.78, 1.22] as const) {
      box('woodLight', w, 0.24, 0.07, 0, sy, d * 0.5 - 0.035);
      box('woodLight', w, 0.24, 0.07, 0, sy, -d * 0.5 + 0.035);
      box('woodMid', 0.07, 0.24, d, w * 0.5 - 0.035, sy, 0);
      box('woodMid', 0.07, 0.24, d, -w * 0.5 + 0.035, sy, 0);
    }
    // Coiled orange, teal, yellow network cables peeking out the top
    tor('orange', 0.44, 0.09, -0.52, 1.05, 0.1, 0.4, 0.2, 0.3);
    tor('tealPaint', 0.46, 0.09, 0.48, 1.12, -0.05, -0.35, 0.5, -0.2);
    tor('duckYellow', 0.38, 0.075, 0.05, 1.26, 0.35, 0.8, 0.1, 0.2);
    // Label plate on front slat
    box('cream', 0.74, 0.26, 0.03, 0, 0.78, d * 0.5 + 0.02);
  });

  // Wooden cable spool resting on the front-right floor
  withBase(5.25, FLOOR, 6.55, 0, 0.5, 0, () => {
    cyl('woodLight', 0.92, 0.92, 0.12, 0, 0.06, 0, 22);
    cyl('charcoal', 0.72, 0.72, 0.78, 0, 0.5, 0, 22);
    for (let k = 0; k < 4; k += 1) {
      tor(k % 2 === 0 ? 'orange' : 'charcoal', 0.74, 0.055, 0, 0.24 + k * 0.16, 0, Math.PI / 2, 0, 0);
    }
    cyl('woodLight', 0.92, 0.92, 0.12, 0, 0.94, 0, 22);
    cyl('brass', 0.16, 0.16, 0.15, 0, 0.96, 0, 12);
    // Loose coil tail trailing off the spool
    tube('orange', [[0.72, 0.36, 0.25], [1.18, 0.12, 0.45], [1.55, 0.06, 0.15], [1.32, 0.06, -0.32]], 0.048, 16);
  });

  // Small extra brass/teal stool with a folded cloth & tiny cactus on far back-right floor
  withBase(10.8, FLOOR, -7.75, 0, 0.2, 0, () => {
    box('cardboardDark', 1.35, 1.05, 1.15, 0, 0.525, 0);
    box('tape', 1.37, 0.02, 0.2, 0, 1.055, 0);
    box('cardboard', 1.05, 0.72, 0.92, 0.05, 1.41, -0.05, 0, 0.35, 0);
  });
}
