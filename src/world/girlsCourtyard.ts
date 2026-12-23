import * as THREE from 'three';
import { mergeStaticGroup } from './batch.ts';

/* ------------------------------------------------------------------ */
/*  Deterministic PRNG & Math Helpers                                 */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function bell(t: number, center: number, halfWidth: number, cycle: number): number {
  let d = Math.abs(t - center);
  if (d > cycle * 0.5) d = cycle - d;
  if (d >= halfWidth) return 0;
  const k = 1 - d / halfWidth;
  return k * k * (3 - 2 * k);
}

function catenaryY(x: number, halfSpan: number, edgeY: number, sag: number): number {
  const nx = Math.max(-1, Math.min(1, x / halfSpan));
  return edgeY - sag * (1 - nx * nx);
}

/* ------------------------------------------------------------------ */
/*  Procedural Canvas Textures                                        */
/* ------------------------------------------------------------------ */

function makeShadowAlphaTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Three.js alphaMap reads the green channel (white = opaque, black = transparent)
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.06,
      size * 0.5,
      size * 0.5,
      size * 0.5,
    );
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.55, '#8c8c8c');
    grad.addColorStop(1.0, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function makeGroundTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (ctx) {
    const rng = mulberry32(4109);

    // Coordinate mapping for PlaneGeometry(10.0, 7.4) rotated -PI/2 around X:
    //   nx = (x + 5.0) / 10.0   (0.16..0.84 is open court between -X steps & +X curb)
    //   ny = (z + 3.7) / 7.4    (0.30 is -Z steps edge, 0.50 is net z=0, 0.85 is +Z edge)
    const toNx = (x: number) => (x + 5.0) / 10.0;
    const toNy = (z: number) => (z + 3.7) / 7.4;

    // 1. Clean warm sunlit sandy earth base matching real videos
    ctx.fillStyle = '#d4c096';
    ctx.fillRect(0, 0, size, size);
    if (bCtx) {
      bCtx.fillStyle = '#606060';
      bCtx.fillRect(0, 0, size, size);
    }

    // 2. Broad sunlit dry dust & sandy-loam soil tonal mottling
    for (let i = 0; i < 760; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 16 + rng() * 72;
      const ry = 10 + rng() * 52;
      const rot = rng() * Math.PI;
      const tone = rng();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle =
        tone < 0.28
          ? 'rgba(168, 134, 86, 0.24)'
          : tone < 0.56
            ? 'rgba(218, 198, 152, 0.26)'
            : tone < 0.80
              ? 'rgba(148, 118, 74, 0.18)'
              : 'rgba(186, 166, 122, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Smooth value noise field for organic feathery grass island masks
    const gridN = 32;
    const noiseGrid = new Float32Array(gridN * gridN);
    for (let i = 0; i < noiseGrid.length; i++) noiseGrid[i] = rng();
    const sampleNoise = (u: number, v: number): number => {
      const gx = ((u * gridN) % gridN + gridN) % gridN;
      const gy = ((v * gridN) % gridN + gridN) % gridN;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const x1 = (x0 + 1) % gridN;
      const y1 = (y0 + 1) % gridN;
      const fx = gx - x0;
      const fy = gy - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const a = noiseGrid[y0 * gridN + x0]!;
      const b = noiseGrid[y0 * gridN + x1]!;
      const c = noiseGrid[y1 * gridN + x0]!;
      const d = noiseGrid[y1 * gridN + x1]!;
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    };
    const fbm = (u: number, v: number): number =>
      sampleNoise(u * 0.5, v * 0.5) * 0.55 +
      sampleNoise(u * 1.15, v * 1.15) * 0.30 +
      sampleNoise(u * 2.4, v * 2.4) * 0.15;

    // Lush organic grass islands positioned in the visible courtyard interior
    const grassIslands = [
      // Prominent foreground-right dense lush mat (girls-badminton.png lower right)
      { x: 1.95, z: 1.85, rx: 1.45, rz: 0.92, d: 1.0 },
      { x: 0.85, z: 2.35, rx: 1.05, rz: 0.62, d: 0.88 },
      // Foreground-left lush mat (girls-badminton.png lower left)
      { x: -1.85, z: 1.65, rx: 1.35, rz: 0.95, d: 0.96 },
      { x: -0.95, z: 2.35, rx: 0.95, rz: 0.56, d: 0.82 },
      // Center foreground creeping edge patch
      { x: -0.15, z: 2.15, rx: 0.85, rz: 0.44, d: 0.72 },
      // Mid-left border along -X colonnade plinth
      { x: -2.65, z: 0.15, rx: 0.85, rz: 1.45, d: 0.92 },
      { x: -2.55, z: -0.95, rx: 0.95, rz: 0.65, d: 0.82 },
      // Far -Z border strip right in front of the concrete steps
      { x: -1.35, z: -1.25, rx: 1.25, rz: 0.45, d: 0.86 },
      { x: 0.35, z: -1.28, rx: 1.20, rz: 0.42, d: 0.74 },
      { x: 2.15, z: -1.18, rx: 1.15, rz: 0.52, d: 0.86 },
      // Right +X border near brick curb and clotheslines
      { x: 2.68, z: 0.32, rx: 0.82, rz: 1.25, d: 0.90 },
      // Smaller scattered tufts between worn lanes for natural mottled look
      { x: -1.45, z: 0.42, rx: 0.58, rz: 0.42, d: 0.62 },
      { x: 1.32, z: 0.38, rx: 0.56, rz: 0.40, d: 0.60 },
      { x: 0.08, z: -0.35, rx: 0.62, rz: 0.36, d: 0.45 },
      { x: -0.68, z: -0.38, rx: 0.45, rz: 0.28, d: 0.40 },
    ];

    // Clear foot-traffic worn sandy ellipses (center rally lane, player feet & net poles)
    const wornPatches = [
      { x: 0.15, z: 0.78, rx: 1.55, rz: 0.92, s: 0.95 }, // main sunlit sandy foreground center
      { x: -0.78, z: 1.28, rx: 0.68, rz: 0.52, s: 0.92 }, // pink player station
      { x: 0.62, z: 1.02, rx: 0.72, rz: 0.55, s: 0.95 }, // beige player station
      { x: 1.40, z: 1.56, rx: 0.60, rz: 0.45, s: 0.82 }, // teal player station
      { x: -0.22, z: -0.62, rx: 0.78, rz: 0.55, s: 0.90 }, // tiedye central play zone
      { x: -1.08, z: -0.96, rx: 0.56, rz: 0.44, s: 0.84 }, // sage player station
      { x: 0.76, z: -0.98, rx: 0.62, rz: 0.46, s: 0.88 }, // yellow player station
      { x: 0.0, z: 0.05, rx: 1.15, rz: 0.48, s: 0.68 }, // under-net cross lane
      { x: -2.28, z: 0.0, rx: 0.44, rz: 0.38, s: 0.90 }, // left net post base
      { x: 2.28, z: 0.0, rx: 0.44, rz: 0.38, s: 0.90 }, // right net post base
    ];

    const grassDensityAt = (nx: number, ny: number): number => {
      const wx = nx * 10.0 - 5.0;
      const wz = ny * 7.4 - 3.7;
      let g = 0;
      for (const z of grassIslands) {
        const dx = (wx - z.x) / z.rx;
        const dz = (wz - z.z) / z.rz;
        const dist2 = dx * dx + dz * dz;
        if (dist2 < 1.35) {
          const k = 1 - Math.sqrt(dist2) / 1.16;
          g = Math.max(g, smoothstep(0, 1, k) * z.d);
        }
      }
      // Subtle courtyard outer margin stays mossy/grassy under curb
      const n = fbm(nx * 2.3 + 0.13, ny * 2.3 + 0.27);
      g = clamp01(g + (n - 0.52) * 0.62 * (g > 0.05 ? 1 : 0.42));

      // Carve crisp natural foot-traffic sandy wear patches
      for (const w of wornPatches) {
        const dx = (wx - w.x) / w.rx;
        const dz = (wz - w.z) / w.rz;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < 1.0) {
          const wear = smoothstep(1.0, 0.28, d) * w.s;
          g *= 1 - wear * 0.92;
        }
      }
      return clamp01(g);
    };

    // 3. Soft darker damp soil halo where grass transitions into sand
    const cell = 12;
    for (let py = 0; py < size; py += cell) {
      for (let px = 0; px < size; px += cell) {
        const nx = (px + cell * 0.5) / size;
        const ny = (py + cell * 0.5) / size;
        const g = grassDensityAt(nx, ny);
        if (g > 0.04 && g <= 0.32) {
          // Feathered edge-turf loam transition between bare sand and dense grass
          const r = cell * (0.75 + rng() * 0.65);
          const edgeA = clamp01((g - 0.04) * 1.15);
          ctx.fillStyle = `rgba(104, 116, 48, ${(edgeA * 0.34).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(
            px + rng() * cell,
            py + rng() * cell,
            r * 1.25,
            r * 0.85,
            rng() * Math.PI,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        if (g > 0.08) {
          const r = cell * (0.95 + rng() * 0.85);
          ctx.fillStyle = `rgba(120, 102, 58, ${(g * 0.34).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(
            px + rng() * cell,
            py + rng() * cell,
            r * 1.2,
            r * 0.95,
            rng() * Math.PI,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        if (g > 0.24) {
          const r = cell * (0.85 + rng() * 0.7);
          const pick = rng();
          const a = clamp01((g - 0.18) * 0.92);
          ctx.fillStyle =
            pick < 0.35
              ? `rgba(62, 114, 34, ${a.toFixed(3)})`
              : pick < 0.72
                ? `rgba(82, 138, 42, ${(a * 0.95).toFixed(3)})`
                : `rgba(48, 92, 26, ${(a * 0.92).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(
            px + rng() * cell,
            py + rng() * cell,
            r * 1.18,
            r * 0.86,
            rng() * Math.PI,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          if (bCtx) {
            bCtx.fillStyle = `rgba(165, 165, 165, ${(a * 0.45).toFixed(3)})`;
            bCtx.beginPath();
            bCtx.ellipse(px + cell * 0.5, py + cell * 0.5, r, r * 0.85, 0, 0, Math.PI * 2);
            bCtx.fill();
          }
        }
      }
    }

    // 4. Compacted pale sunlit sand highlights across foot-traffic court lanes
    for (const w of wornPatches) {
      const cx = toNx(w.x) * size;
      const cy = toNy(w.z) * size;
      const rx = (w.rx / 10.0) * size;
      const ry = (w.rz / 7.4) * size;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, `rgba(222, 200, 152, ${(0.34 * w.s).toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(204, 178, 126, ${(0.18 * w.s).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(204, 178, 126, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Fine sand grit, tiny pebbles & dry dust speckles over worn soil
    for (let i = 0; i < 6500; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const nx = x / size;
      const ny = y / size;
      const g = grassDensityAt(nx, ny);
      if (g > 0.65 && rng() < 0.72) continue;
      const p = rng();
      ctx.fillStyle =
        p < 0.35
          ? 'rgba(136, 110, 68, 0.42)'
          : p < 0.74
            ? 'rgba(232, 214, 172, 0.42)'
            : 'rgba(168, 146, 102, 0.34)';
      const s = 1.0 + rng() * 2.1;
      ctx.fillRect(x, y, s, s * (0.75 + rng() * 0.45));
      if (bCtx && rng() < 0.5) {
        bCtx.fillStyle = p < 0.5 ? 'rgba(130,130,130,0.45)' : 'rgba(72,72,72,0.45)';
        bCtx.fillRect(x, y, s, s);
      }
    }

    // 6. Dense fine grass blade texture radiating naturally across grass patches & edges
    ctx.lineCap = 'round';
    if (bCtx) bCtx.lineCap = 'round';
    const bladeColors = [
      'rgba(44, 92, 24, 0.84)',
      'rgba(62, 118, 34, 0.84)',
      'rgba(86, 146, 42, 0.80)',
      'rgba(112, 166, 54, 0.74)',
      'rgba(136, 174, 62, 0.64)',
      'rgba(154, 142, 68, 0.54)', // occasional dry golden straw blade
    ];
    for (let i = 0; i < 20000; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const nx = x / size;
      const ny = y / size;
      const g = grassDensityAt(nx, ny);
      // Draw lush blades inside grass zones + sparse stray creeping tufts near edges
      if (rng() > g * 0.96 + 0.03) continue;
      const ang = rng() * Math.PI * 2;
      const len = (2.8 + rng() * 6.8) * (0.55 + g * 0.65);
      const cIdx =
        rng() < 0.08
          ? 5
          : Math.min(4, Math.floor(rng() * (g > 0.55 ? 4.2 : 5)));
      ctx.strokeStyle = bladeColors[cIdx]!;
      ctx.lineWidth = 0.85 + rng() * 0.95;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();

      if (bCtx && i % 2 === 0) {
        bCtx.strokeStyle = cIdx < 2 ? 'rgba(225,225,225,0.55)' : 'rgba(250,250,250,0.45)';
        bCtx.lineWidth = 1.0;
        bCtx.beginPath();
        bCtx.moveTo(x, y);
        bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        bCtx.stroke();
      }
    }

    // 7. Vibrant clean painted court boundary & service lines (under net at z=0)
    const courtLeft = toNx(-2.12) * size;
    const courtRight = toNx(2.12) * size;
    const courtBack = toNy(-1.32) * size;
    const courtFront = toNy(1.72) * size;
    const courtMidY = toNy(0.0) * size;
    const courtW = courtRight - courtLeft;
    const courtH = courtFront - courtBack;
    const insetX = courtW * 0.085;
    const serviceNear = toNy(0.76) * size;
    const serviceFar = toNy(-0.68) * size;
    const centerX = toNx(0.0) * size;
    const strokeCourt = (outerW: number, innerW: number) => {
      ctx.lineWidth = outerW;
      ctx.strokeRect(courtLeft, courtBack, courtW, courtH);
      ctx.lineWidth = innerW;
      ctx.beginPath();
      ctx.moveTo(courtLeft + insetX, courtBack);
      ctx.lineTo(courtLeft + insetX, courtFront);
      ctx.moveTo(courtRight - insetX, courtBack);
      ctx.lineTo(courtRight - insetX, courtFront);
      // Center net line & short service lines
      ctx.moveTo(courtLeft, courtMidY);
      ctx.lineTo(courtRight, courtMidY);
      ctx.moveTo(courtLeft, serviceNear);
      ctx.lineTo(courtRight, serviceNear);
      ctx.moveTo(courtLeft, serviceFar);
      ctx.lineTo(courtRight, serviceFar);
      // Center service divider lines
      ctx.moveTo(centerX, courtBack);
      ctx.lineTo(centerX, serviceFar);
      ctx.moveTo(centerX, serviceNear);
      ctx.lineTo(centerX, courtFront);
      ctx.stroke();
    };
    ctx.save();
    ctx.lineJoin = 'miter';
    // Subtle crisp edge halo so bright painted lines pop cleanly on sunlit sand
    ctx.strokeStyle = 'rgba(72, 58, 38, 0.20)';
    strokeCourt(11.5, 8.5);
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.98)';
    strokeCourt(8.5, 5.5);
    ctx.restore();

    // 8. Subtle contact darkening along steps/curb perimeter so walls sit grounded
    const topFade = ctx.createLinearGradient(0, toNy(-1.55) * size, 0, toNy(-1.05) * size);
    topFade.addColorStop(0, 'rgba(62, 52, 34, 0.30)');
    topFade.addColorStop(1, 'rgba(62, 52, 34, 0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, toNy(-1.6) * size, size, (toNy(-1.0) - toNy(-1.6)) * size);

    const leftFade = ctx.createLinearGradient(toNx(-3.55) * size, 0, toNx(-2.95) * size, 0);
    leftFade.addColorStop(0, 'rgba(62, 52, 34, 0.28)');
    leftFade.addColorStop(1, 'rgba(62, 52, 34, 0)');
    ctx.fillStyle = leftFade;
    ctx.fillRect(toNx(-3.6) * size, 0, (toNx(-2.9) - toNx(-3.6)) * size, size);

    const rightFade = ctx.createLinearGradient(toNx(3.4) * size, 0, toNx(2.85) * size, 0);
    rightFade.addColorStop(0, 'rgba(62, 52, 34, 0.26)');
    rightFade.addColorStop(1, 'rgba(62, 52, 34, 0)');
    ctx.fillStyle = rightFade;
    ctx.fillRect(toNx(2.85) * size, 0, (toNx(3.5) - toNx(2.85)) * size, size);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

function makeStuccoTexture(baseHex: string, seed: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = mulberry32(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Smooth isotropic trowel & mineral stucco mottling (zero vertical streak stripes)
    for (let i = 0; i < 480; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 10 + rng() * 28;
      const ry = 8 + rng() * 24;
      const rot = rng() * Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle =
        rng() < 0.5 ? 'rgba(255,244,216,0.032)' : 'rgba(116,86,44,0.028)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fine sand-plaster micro grain
    for (let i = 0; i < 1400; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle =
        rng() < 0.5 ? 'rgba(255,248,228,0.032)' : 'rgba(98,74,40,0.030)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 8;
  return tex;
}

function makeNetMeshTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.92)';
    ctx.lineWidth = 1.65;
    const step = 10;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Crisp thicker side/top/bottom canvas tape reinforcement
    ctx.fillStyle = 'rgba(248, 248, 244, 0.99)';
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 5, w, 5);
    ctx.fillRect(0, 0, 4, h);
    ctx.fillRect(w - 4, 0, 4, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3.2, 1);
  tex.anisotropy = 8;
  return tex;
}

function makeVolleyballTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich Mikasa-style yellow base matching girls-badminton.png
    ctx.fillStyle = '#f2c422';
    ctx.fillRect(0, 0, w, h);

    // Curved swirling navy-blue panels
    ctx.fillStyle = '#1b3166';
    const stripes = [
      { y: 0.16, amp: 0.08, h: 0.17, phase: 0.0 },
      { y: 0.50, amp: 0.12, h: 0.19, phase: 1.8 },
      { y: 0.84, amp: 0.08, h: 0.16, phase: 3.4 },
    ];
    for (const s of stripes) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const u = x / w;
        const y = (s.y + Math.sin(u * Math.PI * 2 + s.phase) * s.amp) * h;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = w; x >= 0; x -= 8) {
        const u = x / w;
        const y = (s.y + s.h + Math.sin(u * Math.PI * 2 + s.phase) * s.amp) * h;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Diagonal curved panel divider bands in crisp white + bright gold edge
    ctx.lineCap = 'round';
    for (let p = 0; p < 3; p++) {
      const xStart = (p / 3) * w;
      ctx.strokeStyle = '#f5f4ee';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 6) {
        const v = y / h;
        const x = (xStart + Math.sin(v * Math.PI * 1.6 + p * 2.1) * 68 + w) % w;
        if (y === 0) ctx.moveTo(x, y);
        else {
          const prevX =
            (xStart + Math.sin(((y - 6) / h) * Math.PI * 1.6 + p * 2.1) * 68 + w) %
            w;
          if (Math.abs(x - prevX) < w * 0.5) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }

    // Thin outer seam circles near poles for classic volleyball read
    ctx.strokeStyle = '#f5f4ee';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.14);
    ctx.lineTo(w, h * 0.14);
    ctx.moveTo(0, h * 0.86);
    ctx.lineTo(w, h * 0.86);
    ctx.stroke();

    // Subtle dark emblem mark on yellow panel
    ctx.fillStyle = '#1b3166';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('V', w * 0.25, h * 0.44);
    ctx.fillText('V', w * 0.72, h * 0.44);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeStairwellGlassTexture(): THREE.CanvasTexture {
  const w = 160;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp reflective sky-blue tinted glass matching real videos
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#6ba0d0');
    grad.addColorStop(0.28, '#386898');
    grad.addColorStop(0.65, '#21426a');
    grad.addColorStop(1, '#122640');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp diagonal & vertical sky reflection streak
    const skyRef = ctx.createLinearGradient(0, 0, w * 0.78, 0);
    skyRef.addColorStop(0, 'rgba(220, 240, 255, 0.48)');
    skyRef.addColorStop(0.36, 'rgba(180, 218, 252, 0.22)');
    skyRef.addColorStop(1, 'rgba(20, 35, 60, 0.0)');
    ctx.fillStyle = skyRef;
    ctx.fillRect(8, 0, w * 0.78, h);

    // Faint diagonal interior stair flight silhouettes behind glass
    ctx.strokeStyle = 'rgba(208, 216, 224, 0.22)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(12, 195);
    ctx.lineTo(w - 16, 120);
    ctx.moveTo(12, 345);
    ctx.lineTo(w - 16, 265);
    ctx.moveTo(12, 470);
    ctx.lineTo(w - 16, 405);
    ctx.stroke();

    // Subtle inner concrete landing slabs
    ctx.fillStyle = 'rgba(220, 224, 230, 0.14)';
    ctx.fillRect(0, 178, w, 12);
    ctx.fillRect(0, 342, w, 12);

    // Dark steel mullions (3 tall stacked panes like the photo)
    ctx.fillStyle = '#0f1824';
    ctx.fillRect(0, 170, w, 8);
    ctx.fillRect(0, 336, w, 8);
    ctx.fillRect(0, 0, 7, h);
    ctx.fillRect(w - 7, 0, 7, h);
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 7, w, 7);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTieDyeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Vibrant pink/magenta/yellow tie-dye matching center player in photo
    ctx.fillStyle = '#ef3c7f';
    ctx.fillRect(0, 0, size, size);
    const blobs = [
      { x: 0.28, y: 0.28, r: 0.34, c: '#ffe04d' },
      { x: 0.65, y: 0.62, r: 0.30, c: '#ff7d40' },
      { x: 0.50, y: 0.38, r: 0.22, c: '#fff8ee' },
      { x: 0.18, y: 0.72, r: 0.28, c: '#ff2f73' },
      { x: 0.80, y: 0.22, r: 0.24, c: '#ff4f94' },
    ];
    for (const b of blobs) {
      const g = ctx.createRadialGradient(
        b.x * size,
        b.y * size,
        2,
        b.x * size,
        b.y * size,
        b.r * size,
      );
      g.addColorStop(0, b.c);
      g.addColorStop(1, 'rgba(239,60,127,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSageKurtaTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6f8f5e';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(236, 240, 226, 0.38)';
    ctx.lineWidth = 2;
    for (let y = 8; y < size; y += 16) {
      for (let x = 8; x < size; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x + 4, y);
        ctx.lineTo(x, y + 4);
        ctx.lineTo(x - 4, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Player Rig Builder (Original College Students, height ~1.42m)     */
/* ------------------------------------------------------------------ */

interface PlayerSpec {
  id: string;
  x: number;
  z: number;
  baseYaw: number;
  scale: number;
  skinHex: string;
  topMat: THREE.Material;
  bottomHex: string;
  shoeHex: string;
  hairHex: string;
  kurtaLength: number; // 0 = tee/shirt, 0.22..0.34 = kurta skirt
  sleeveLength: 'short' | 'long';
  ponytailStyle: 'high' | 'low' | 'mid' | 'braid';
  lanyardHex: string;
}

interface PlayerRig {
  spec: PlayerSpec;
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  ponytailPivot: THREE.Group;
  lShoulder: THREE.Group;
  lElbow: THREE.Group;
  rShoulder: THREE.Group;
  rElbow: THREE.Group;
  lHip: THREE.Group;
  lKnee: THREE.Group;
  rHip: THREE.Group;
  rKnee: THREE.Group;
  shadow: THREE.Mesh;
}

function buildStudent(
  spec: PlayerSpec,
  shared: {
    sphere: THREE.SphereGeometry;
    cyl: THREE.CylinderGeometry;
    box: THREE.BoxGeometry;
    shadowMat: THREE.MeshBasicMaterial;
  },
): PlayerRig {
  const root = new THREE.Group();
  root.name = `student-${spec.id}`;
  root.userData['dynamic'] = true;
  root.position.set(spec.x, 0, spec.z);
  root.rotation.y = spec.baseYaw;

  const s = spec.scale / 1.42;

  const skinMat = new THREE.MeshStandardMaterial({
    color: spec.skinHex,
    roughness: 0.68,
    metalness: 0.02,
  });
  const bottomMat = new THREE.MeshStandardMaterial({
    color: spec.bottomHex,
    roughness: 0.86,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: spec.shoeHex,
    roughness: 0.78,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: spec.hairHex,
    roughness: 0.62,
  });
  const lanyardMat = new THREE.MeshStandardMaterial({
    color: spec.lanyardHex,
    roughness: 0.6,
  });
  const badgeMat = new THREE.MeshStandardMaterial({
    color: '#ecebe6',
    roughness: 0.55,
  });

  // Soft ground shadow oval tracking jumps
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.28 * s, 16),
    shared.shadowMat,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  shadow.userData['dynamic'] = true;
  root.add(shadow);

  const body = new THREE.Group();
  body.scale.setScalar(s);
  root.add(body);

  // Pelvis base at y = 0.70 (total height ~1.42m)
  const pelvis = new THREE.Mesh(shared.box, bottomMat);
  pelvis.scale.set(0.24, 0.11, 0.15);
  pelvis.position.y = 0.70;
  pelvis.castShadow = true;
  body.add(pelvis);

  // Legs (articulated hips & knees)
  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.072, 0.68, 0);
    body.add(hip);

    const thigh = new THREE.Mesh(shared.cyl, bottomMat);
    thigh.scale.set(0.056, 0.31, 0.056);
    thigh.position.y = -0.155;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.31, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(shared.cyl, bottomMat);
    shin.scale.set(0.044, 0.31, 0.044);
    shin.position.y = -0.155;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Mesh(shared.cyl, skinMat);
    ankle.scale.set(0.032, 0.05, 0.032);
    ankle.position.y = -0.32;
    knee.add(ankle);

    const shoe = new THREE.Mesh(shared.box, shoeMat);
    shoe.scale.set(0.078, 0.052, 0.165);
    shoe.position.set(0, -0.344, 0.042);
    shoe.castShadow = true;
    knee.add(shoe);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Torso pivot
  const torso = new THREE.Group();
  torso.position.set(0, 0.73, 0);
  body.add(torso);

  const chest = new THREE.Mesh(shared.cyl, spec.topMat);
  chest.scale.set(0.145, 0.42, 0.105);
  chest.position.y = 0.22;
  chest.castShadow = true;
  torso.add(chest);

  const shoulders = new THREE.Mesh(shared.sphere, spec.topMat);
  shoulders.scale.set(0.168, 0.072, 0.102);
  shoulders.position.y = 0.41;
  shoulders.castShadow = true;
  torso.add(shoulders);

  // Optional flared kurta hem
  if (spec.kurtaLength > 0) {
    const hem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.195, spec.kurtaLength, 12),
      spec.topMat,
    );
    hem.position.y = 0.04 - spec.kurtaLength * 0.48;
    hem.scale.set(1, 1, 0.72);
    hem.castShadow = true;
    torso.add(hem);
  }

  // College ID lanyard + card
  const strapL = new THREE.Mesh(shared.box, lanyardMat);
  strapL.scale.set(0.011, 0.22, 0.008);
  strapL.position.set(-0.028, 0.31, 0.095);
  strapL.rotation.z = -0.22;
  torso.add(strapL);

  const strapR = new THREE.Mesh(shared.box, lanyardMat);
  strapR.scale.set(0.011, 0.22, 0.008);
  strapR.position.set(0.028, 0.31, 0.095);
  strapR.rotation.z = 0.22;
  torso.add(strapR);

  const badge = new THREE.Mesh(shared.box, badgeMat);
  badge.scale.set(0.045, 0.06, 0.009);
  badge.position.set(0, 0.185, 0.105);
  torso.add(badge);

  // Neck + Head + Hair + Swinging Ponytail
  const neck = new THREE.Mesh(shared.cyl, skinMat);
  neck.scale.set(0.042, 0.085, 0.042);
  neck.position.y = 0.465;
  torso.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0);
  torso.add(headPivot);

  const head = new THREE.Mesh(shared.sphere, skinMat);
  head.scale.set(0.095, 0.108, 0.098);
  head.castShadow = true;
  headPivot.add(head);

  // Hair cap covering crown, sides & back
  const hairCrown = new THREE.Mesh(shared.sphere, hairMat);
  hairCrown.scale.set(0.102, 0.112, 0.105);
  hairCrown.position.set(0, 0.018, -0.015);
  hairCrown.castShadow = true;
  headPivot.add(hairCrown);

  // Minimalist dark eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1412' });
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(shared.sphere, eyeMat);
    eye.scale.set(0.012, 0.010, 0.009);
    eye.position.set(side * 0.032, 0.010, 0.091);
    headPivot.add(eye);
  }

  // Articulated ponytail / braid pivot
  const ponytailPivot = new THREE.Group();
  const ptY =
    spec.ponytailStyle === 'high'
      ? 0.068
      : spec.ponytailStyle === 'mid'
        ? 0.012
        : -0.038;
  ponytailPivot.position.set(0, ptY, -0.098);
  headPivot.add(ponytailPivot);

  const hairTie = new THREE.Mesh(
    shared.sphere,
    new THREE.MeshStandardMaterial({ color: spec.lanyardHex, roughness: 0.7 }),
  );
  hairTie.scale.set(0.036, 0.032, 0.032);
  ponytailPivot.add(hairTie);

  const tailLen =
    spec.ponytailStyle === 'braid' ? 0.28 : spec.ponytailStyle === 'low' ? 0.22 : 0.24;
  const tailGeo = new THREE.CylinderGeometry(
    spec.ponytailStyle === 'braid' ? 0.028 : 0.036,
    spec.ponytailStyle === 'braid' ? 0.014 : 0.018,
    tailLen,
    8,
  );
  const tail = new THREE.Mesh(tailGeo, hairMat);
  tail.position.set(0, -tailLen * 0.45, -0.032);
  tail.rotation.x = 0.28;
  tail.castShadow = true;
  ponytailPivot.add(tail);

  // Arms (articulated shoulders & elbows)
  const buildArm = (
    side: -1 | 1,
  ): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.165, 0.405, 0);
    torso.add(shoulder);

    const upperLen = 0.24;
    const upperMat = spec.sleeveLength === 'long' ? spec.topMat : skinMat;
    const upperSleeve = new THREE.Mesh(shared.cyl, spec.topMat);
    upperSleeve.scale.set(0.044, spec.sleeveLength === 'long' ? 0.24 : 0.13, 0.044);
    upperSleeve.position.y = spec.sleeveLength === 'long' ? -0.12 : -0.065;
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    if (spec.sleeveLength === 'short') {
      const upperSkin = new THREE.Mesh(shared.cyl, skinMat);
      upperSkin.scale.set(0.036, 0.13, 0.036);
      upperSkin.position.y = -0.18;
      upperSkin.castShadow = true;
      shoulder.add(upperSkin);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperLen, 0);
    shoulder.add(elbow);

    const foreLen = 0.23;
    const forearm = new THREE.Mesh(shared.cyl, upperMat);
    forearm.scale.set(0.033, foreLen, 0.033);
    forearm.position.y = -foreLen * 0.5;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(shared.sphere, skinMat);
    hand.scale.set(0.034, 0.046, 0.025);
    hand.position.y = -foreLen - 0.024;
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  return {
    spec,
    root,
    body,
    torso,
    headPivot,
    ponytailPivot,
    lShoulder: leftArm.shoulder,
    lElbow: leftArm.elbow,
    rShoulder: rightArm.shoulder,
    rElbow: rightArm.elbow,
    lHip: leftLeg.hip,
    lKnee: leftLeg.knee,
    rHip: rightLeg.hip,
    rKnee: rightLeg.knee,
    shadow,
  };
}

/* ------------------------------------------------------------------ */
/*  Volleyball Rally Choreography                                     */
/* ------------------------------------------------------------------ */

type ContactType = 'bump' | 'set' | 'spike';

interface RallyLeg {
  startTime: number;
  endTime: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  arcLift: number; // extra height added at midpoint u=0.5
  fromPlayer: string;
  toPlayer: string;
  fromType: ContactType;
  toType: ContactType;
  spinSpeed: THREE.Vector3;
}

const NET_Z = 0;
const NET_HALF_SPAN = 2.28;
const NET_EDGE_TOP_Y = 1.94;
const NET_TOP_SAG = 0.14; // center top tape y = 1.80m
const NET_HEIGHT = 0.62;

// Exact contact points matching articulated player stations inside x ∈ [-1.2, +0.9]
const CONTACT = {
  pinkBump: new THREE.Vector3(-0.78, 0.90, 1.02),
  beigeSet: new THREE.Vector3(0.62, 1.66, 0.94),
  yellowBump: new THREE.Vector3(0.76, 0.90, -0.82),
  sageSet: new THREE.Vector3(-1.08, 1.64, -0.94),
  tiedyeSpike: new THREE.Vector3(-0.22, 2.04, -0.58),
} as const;

const RALLY_LEGS: RallyLeg[] = [
  {
    startTime: 0.0,
    endTime: 1.50,
    start: CONTACT.pinkBump.clone(),
    end: CONTACT.beigeSet.clone(),
    arcLift: 1.18,
    fromPlayer: 'pink',
    toPlayer: 'beige',
    fromType: 'bump',
    toType: 'set',
    spinSpeed: new THREE.Vector3(3.2, 1.4, -2.0),
  },
  {
    startTime: 1.50,
    endTime: 3.00,
    start: CONTACT.beigeSet.clone(),
    end: CONTACT.yellowBump.clone(),
    arcLift: 1.38, // crosses net at y ≈ 2.66m
    fromPlayer: 'beige',
    toPlayer: 'yellow',
    fromType: 'set',
    toType: 'bump',
    spinSpeed: new THREE.Vector3(-2.6, 1.8, 1.2),
  },
  {
    startTime: 3.00,
    endTime: 4.40,
    start: CONTACT.yellowBump.clone(),
    end: CONTACT.sageSet.clone(),
    arcLift: 1.14,
    fromPlayer: 'yellow',
    toPlayer: 'sage',
    fromType: 'bump',
    toType: 'set',
    spinSpeed: new THREE.Vector3(2.8, -1.6, 2.2),
  },
  {
    startTime: 4.40,
    endTime: 5.65,
    start: CONTACT.sageSet.clone(),
    end: CONTACT.tiedyeSpike.clone(),
    arcLift: 0.80,
    fromPlayer: 'sage',
    toPlayer: 'tiedye',
    fromType: 'set',
    toType: 'spike',
    spinSpeed: new THREE.Vector3(-1.8, 1.0, 2.5),
  },
  {
    startTime: 5.65,
    endTime: 7.05,
    start: CONTACT.tiedyeSpike.clone(),
    end: CONTACT.pinkBump.clone(),
    arcLift: 0.86, // fast spike crossing net clearly above 1.80m
    fromPlayer: 'tiedye',
    toPlayer: 'pink',
    fromType: 'spike',
    toType: 'bump',
    spinSpeed: new THREE.Vector3(8.5, 0.8, 1.5),
  },
];

const RALLY_CYCLE = 7.05;
// Hero frame at t = 0 shows the high yellow/navy ball right above center net
// mid-cross during Leg 1 (near setter -> far yellow bump), evoking girls-badminton.png
const HERO_TIME_OFFSET = 2.24;

/* ------------------------------------------------------------------ */
/*  Main Courtyard Builder                                            */
/* ------------------------------------------------------------------ */

export function buildGirlsCourtyard(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'girls-courtyard-root';
  parent.add(root);

  const staticGroup = new THREE.Group();
  staticGroup.name = 'girls-courtyard-static';
  root.add(staticGroup);

  const dynamicGroup = new THREE.Group();
  dynamicGroup.name = 'girls-courtyard-dynamic';
  dynamicGroup.userData['dynamic'] = true;
  root.add(dynamicGroup);

  /* ---------------- Shared Textures & Materials ---------------- */
  const GROUND_Y = 0.016; // sits cleanly above campus base slab/lawn (y=0.002) & AO skirt (y=0.011)
  const { map: groundTex, bumpMap: groundBumpTex } = makeGroundTextures();
  const shadowAlphaTex = makeShadowAlphaTexture();
  const tanWallTex = makeStuccoTexture('#e8cfc0', 101);
  const tanDarkTex = makeStuccoTexture('#c4a18e', 202);
  const roseBayTex = makeStuccoTexture('#b8766a', 303);
  const stairwellGlassTex = makeStairwellGlassTexture();
  const netMeshTex = makeNetMeshTexture();
  const ballTex = makeVolleyballTexture();
  const tieDyeTex = makeTieDyeTexture();
  const sageKurtaTex = makeSageKurtaTexture();

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundBumpTex,
    bumpScale: 0.022,
    roughness: 0.96,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const tanMat = new THREE.MeshStandardMaterial({
    map: tanWallTex,
    roughness: 0.97,
    metalness: 0.0,
  });
  const tanShadeMat = new THREE.MeshStandardMaterial({
    map: tanDarkTex,
    roughness: 0.97,
    metalness: 0.0,
  });
  const roseTerracottaMat = new THREE.MeshStandardMaterial({
    map: roseBayTex,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: '#f6f0e8',
    roughness: 0.96,
    metalness: 0.0,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#aa8e7c',
    roughness: 0.96,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#bab4a7',
    roughness: 0.92,
  });
  const stepRiserMat = new THREE.MeshStandardMaterial({
    color: '#9c968a',
    roughness: 0.94,
  });
  const brickCurbMat = new THREE.MeshStandardMaterial({
    color: '#a66a50',
    roughness: 0.94,
  });
  const doorWoodMat = new THREE.MeshStandardMaterial({
    color: '#3a2318',
    roughness: 0.82,
  });
  const windowDarkMat = new THREE.MeshStandardMaterial({
    color: '#203b59',
    roughness: 0.06,
    metalness: 0.65,
  });
  const stairwellGlassMat = new THREE.MeshStandardMaterial({
    map: stairwellGlassTex,
    roughness: 0.05,
    metalness: 0.60,
  });
  const maroonPostMat = new THREE.MeshStandardMaterial({
    color: '#5f2924',
    roughness: 0.56,
    metalness: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#c9d0d6',
    roughness: 0.28,
    metalness: 0.82,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#33383f',
    roughness: 0.5,
    metalness: 0.65,
  });
  const binTealMat = new THREE.MeshStandardMaterial({
    color: '#22a392',
    roughness: 0.46,
    metalness: 0.05,
  });
  const redExtMat = new THREE.MeshStandardMaterial({
    color: '#b8251e',
    roughness: 0.34,
    metalness: 0.28,
  });
  const plantPotMat = new THREE.MeshStandardMaterial({
    color: '#8e4a32',
    roughness: 0.9,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#3e6e2c',
    roughness: 0.82,
  });
  const wireMat = new THREE.MeshStandardMaterial({
    color: '#464a4f',
    roughness: 0.6,
    metalness: 0.7,
  });
  const netTapeMat = new THREE.MeshStandardMaterial({
    color: '#f8f8f5',
    roughness: 0.62,
    side: THREE.DoubleSide,
  });

  const applyWorldBoxUvs = (
    geo: THREE.BoxGeometry,
    w: number,
    h: number,
    d: number,
    uvScale: number,
  ): void => {
    const pos = geo.attributes['position'] as THREE.BufferAttribute;
    const norm = geo.attributes['normal'] as THREE.BufferAttribute;
    const uv = geo.attributes['uv'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (nx > 0.5) {
        uv.setXY(i, (z + d * 0.5) * uvScale, (y + h * 0.5) * uvScale);
      } else if (ny > 0.5) {
        uv.setXY(i, (x + w * 0.5) * uvScale, (z + d * 0.5) * uvScale);
      } else {
        uv.setXY(i, (x + w * 0.5) * uvScale, (y + h * 0.5) * uvScale);
      }
    }
    uv.needsUpdate = true;
  };

  const addBox = (
    target: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (mat === tanMat || mat === tanShadeMat || mat === roseTerracottaMat) {
      applyWorldBoxUvs(geo, w, h, d, 0.28);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    target.add(m);
    return m;
  };

  /* ---------------- 1. Ground & Low Brick Curb ---------------- */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 7.4), groundMat);
  ground.name = 'girls-courtyard-ground';
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, GROUND_Y, 0);
  ground.receiveShadow = true;
  staticGroup.add(ground);

  // Subtle low brick border curb / planter coping rim along building edges
  // (brick base + recessed drip groove + overhanging stone coping cap + corner pillar caps)
  addBox(staticGroup, 7.0, 0.082, 0.14, -1.5, 0.041, -1.48, brickCurbMat, false, true);
  addBox(staticGroup, 7.04, 0.016, 0.165, -1.5, 0.088, -1.48, stepRiserMat, false, true);
  addBox(staticGroup, 7.08, 0.036, 0.20, -1.5, 0.112, -1.48, plinthMat, true, true);
  addBox(staticGroup, 0.24, 0.142, 0.24, 2.0, 0.071, -1.48, plinthMat, true, true);

  addBox(staticGroup, 0.14, 0.082, 5.2, 3.38, 0.041, 0.92, brickCurbMat, false, true);
  addBox(staticGroup, 0.165, 0.016, 5.24, 3.38, 0.088, 0.92, stepRiserMat, false, true);
  addBox(staticGroup, 0.20, 0.036, 5.28, 3.38, 0.112, 0.92, plinthMat, true, true);
  addBox(staticGroup, 0.24, 0.142, 0.24, 3.38, 0.071, 3.52, plinthMat, true, true);

  addBox(staticGroup, 0.14, 0.082, 5.0, -3.48, 0.041, 0.78, brickCurbMat, false, true);
  addBox(staticGroup, 0.165, 0.016, 5.04, -3.48, 0.088, 0.78, stepRiserMat, false, true);
  addBox(staticGroup, 0.20, 0.036, 5.08, -3.48, 0.112, 0.78, plinthMat, true, true);
  addBox(staticGroup, 0.24, 0.142, 0.24, -3.48, 0.071, 3.28, plinthMat, true, true);

  /* ---------------- 2. -Z Back Wing (4-bay recessed colonnade) ---------------- */
  // Occupies x ∈ [-5.0, +2.0], z ∈ [-3.7, -2.15], y ∈ [0, 6.26]
  const backW = 7.0;
  const backCenterX = -1.5;

  // Plinth + 3 concrete steps running along base (z = -2.15 to -1.50)
  addBox(staticGroup, backW, 0.45, 1.52, backCenterX, 0.225, -2.94, plinthMat);
  for (let i = 0; i < 3; i++) {
    const sy = 0.45 - i * 0.15;
    const sz = -2.07 + i * 0.21;
    addBox(staticGroup, backW - 0.06, sy, 0.22, backCenterX, sy * 0.5, sz, plinthMat);
    // Darker riser strip shadow line
    addBox(
      staticGroup,
      backW - 0.06,
      0.04,
      0.02,
      backCenterX,
      sy - 0.13,
      sz + 0.115,
      stepRiserMat,
      false,
      true,
    );
  }

  // Recessed interior back wall (dark shaded warm tan, stays strictly inside z=-3.7)
  addBox(staticGroup, backW, 5.72, 0.18, backCenterX, 3.31, -3.56, tanShadeMat);

  // Shaded corridor ceilings (ground floor + upper floor)
  addBox(staticGroup, backW, 0.22, 1.48, backCenterX, 2.98, -2.86, ceilingMat);
  addBox(staticGroup, backW, 0.24, 1.48, backCenterX, 5.56, -2.86, ceilingMat);

  // Upper tan cornice / beam fascia + top coping lip + drip shadow bead (max y = 6.32 ≤ 6.5)
  addBox(staticGroup, backW, 0.72, 0.34, backCenterX, 5.90, -2.26, tanMat);
  addBox(staticGroup, backW + 0.04, 0.09, 0.44, backCenterX, 6.28, -2.24, ivoryMat);
  addBox(staticGroup, backW + 0.01, 0.028, 0.38, backCenterX, 6.224, -2.24, stepRiserMat, false, true);

  // Middle floor fascia beam
  addBox(staticGroup, backW, 0.32, 0.34, backCenterX, 3.06, -2.26, tanMat);

  // 5 structural piers defining 4 crisp recessed colonnade bays matching photo
  const bayPierXs = [-4.84, -3.17, -1.50, 0.17, 1.84];
  for (const px of bayPierXs) {
    // Full height warm tan front pier
    addBox(staticGroup, 0.32, 5.82, 0.34, px, 3.36, -2.26, tanMat);
    // Thin inner return cheek toward shaded gallery
    addBox(staticGroup, 0.26, 5.55, 0.22, px, 3.16, -2.48, tanShadeMat);
  }

  // Inside each of the 4 bays: upper ivory parapet, white sunshade strip, closed hostel doors
  const bayCenters = [-4.005, -2.335, -0.665, 1.005];
  const bayOpenW = 1.36;
  for (let b = 0; b < 4; b++) {
    const bx = bayCenters[b]!;
    // Upper recessed colonnade ivory parapet wall
    addBox(staticGroup, bayOpenW, 0.96, 0.16, bx, 3.68, -2.30, ivoryMat);
    // Thin parapet coping cap
    addBox(staticGroup, bayOpenW + 0.02, 0.06, 0.22, bx, 4.18, -2.30, ivoryMat);
    // Crisp white angled ground-floor chajja/sunshade strip
    const chajja = addBox(staticGroup, bayOpenW + 0.02, 0.07, 0.44, bx, 2.76, -2.02, ivoryMat);
    chajja.rotation.x = 0.22;

    // Ground floor closed dark wooden hostel door inside recessed back wall
    addBox(staticGroup, 0.86, 1.88, 0.08, bx, 1.40, -3.44, doorWoodMat);
    addBox(staticGroup, 0.98, 0.09, 0.12, bx, 2.38, -3.42, ivoryMat);

    // Upper floor recessed dark door + small high vent window
    addBox(staticGroup, 0.82, 1.65, 0.08, bx, 4.12, -3.44, doorWoodMat);
    addBox(staticGroup, 0.56, 0.34, 0.08, bx, 5.18, -3.44, windowDarkMat);
  }

  // Small potted plant on upper-left bay 0 parapet ledge (photo detail)
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 0.18, 10),
    plantPotMat,
  );
  pot.position.set(-4.35, 4.29, -2.30);
  pot.castShadow = true;
  staticGroup.add(pot);
  const potRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.112, 0.016, 6, 12),
    plantPotMat,
  );
  potRim.rotation.x = Math.PI / 2;
  potRim.position.set(-4.35, 4.38, -2.30);
  staticGroup.add(potRim);
  const potSoil = new THREE.Mesh(
    new THREE.CircleGeometry(0.098, 10),
    doorWoodMat,
  );
  potSoil.rotation.x = -Math.PI / 2;
  potSoil.position.set(-4.35, 4.375, -2.30);
  staticGroup.add(potSoil);
  const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafMat);
  shrub.position.set(-4.35, 4.46, -2.30);
  staticGroup.add(shrub);

  // Distinctive vertical light bracket/tube fixture above bay 1 (photo silhouette, max y=6.48)
  addBox(staticGroup, 0.04, 0.22, 0.28, -2.32, 6.38, -2.06, darkMetalMat);
  addBox(staticGroup, 0.22, 0.04, 0.14, -2.32, 6.46, -1.94, steelMat);
  addBox(staticGroup, 0.14, 0.52, 0.06, -2.32, 5.88, -2.04, ivoryMat);

  /* ---------------- 3. +X Stairwell Tower & Blue Vertical Glass Slit ---------------- */
  // Protruding muted rose/terracotta stairwell bay right next to bay 4: x ∈ [1.96, 4.98], z ∈ [-3.68, -1.80], y ∈ [0, 6.46]
  addBox(staticGroup, 3.02, 6.46, 1.88, 3.47, 3.23, -2.74, roseTerracottaMat);
  // Subtle crisp top trim lip + underside drip shadow (y = 6.48 ≤ 6.5)
  addBox(staticGroup, 3.06, 0.06, 1.92, 3.47, 6.45, -2.74, ivoryMat);
  addBox(staticGroup, 3.04, 0.024, 1.90, 3.47, 6.408, -2.74, stepRiserMat, false, true);

  // Iconic tall white-framed vertical BLUE stairwell slit on +Z face (clearly visible!)
  const slitX = 2.66;
  const slitZ = -1.78;
  // Bright ivory protruding frame box
  addBox(staticGroup, 0.96, 4.96, 0.18, slitX, 3.12, slitZ + 0.04, ivoryMat);
  // Dark blue recessed stairwell glass panes (with interior stair flight silhouettes)
  addBox(staticGroup, 0.72, 4.66, 0.06, slitX, 3.12, slitZ + 0.11, stairwellGlassMat, false, true);
  // Crisp projecting horizontal painted mullions proud of the stairwell glazing
  for (const my of [1.58, 3.12, 4.66]) {
    addBox(staticGroup, 0.74, 0.045, 0.07, slitX, my, slitZ + 0.135, darkMetalMat, false, true);
  }
  // Horizontal concrete slab sill + drip shadow crease under slit
  addBox(staticGroup, 1.08, 0.12, 0.30, slitX, 0.62, slitZ + 0.07, plinthMat);
  addBox(staticGroup, 1.04, 0.026, 0.24, slitX, 0.548, slitZ + 0.05, stepRiserMat, false, true);

  // Subtle side narrow slit on the -X face near courtyard corner as well
  addBox(staticGroup, 0.08, 4.50, 0.18, 1.94, 3.12, -1.96, ivoryMat);

  /* ---------------- 4. +X Right Wing (warm tan + upper laundry balcony + ground windows) ---------------- */
  // Occupies x ∈ [3.46, 4.98], z ∈ [-1.80, +3.65], y ∈ [0, 6.18]
  // Lower plinth strip
  addBox(staticGroup, 1.54, 0.42, 5.45, 4.22, 0.21, 0.92, plinthMat);
  // Ground floor warm tan wall facing -X
  addBox(staticGroup, 1.48, 2.74, 5.45, 4.25, 1.79, 0.92, tanMat);
  // Projecting tan mid-floor slab fascia band
  addBox(staticGroup, 1.66, 0.34, 5.45, 4.14, 3.24, 0.92, tanMat);
  // Upper floor recessed back wall + overhanging ceiling band
  addBox(staticGroup, 0.42, 2.66, 5.45, 4.78, 4.74, 0.92, tanShadeMat);
  addBox(staticGroup, 1.52, 0.34, 5.45, 4.23, 6.02, 0.92, tanMat);
  // Upper balcony ivory parapet wall (matches colorful laundry balcony in photo)
  addBox(staticGroup, 0.16, 0.88, 5.42, 3.52, 3.84, 0.92, ivoryMat);

  // Right wing ground-floor dark recessed windows + crisp ivory reveals, sills, drip shadow & mullions
  for (const wz of [-0.75, 0.95, 2.25]) {
    addBox(staticGroup, 0.08, 1.38, 0.94, 3.52, 1.82, wz, windowDarkMat);
    // Projecting sill + underside drip groove + top lintel header
    addBox(staticGroup, 0.22, 0.08, 1.10, 3.44, 1.12, wz, ivoryMat);
    addBox(staticGroup, 0.16, 0.024, 1.04, 3.46, 1.068, wz, stepRiserMat, false, true);
    addBox(staticGroup, 0.20, 0.08, 1.08, 3.45, 2.54, wz, ivoryMat);
    // Side reveal jambs
    for (const sz of [-1, 1] as const) {
      addBox(staticGroup, 0.14, 1.38, 0.065, 3.48, 1.82, wz + sz * 0.48, ivoryMat);
    }
    // Painted steel center vertical & horizontal mullions
    addBox(staticGroup, 0.045, 1.34, 0.042, 3.49, 1.82, wz, darkMetalMat, false, true);
    addBox(staticGroup, 0.042, 0.036, 0.92, 3.49, 1.94, wz, darkMetalMat, false, true);

    // Upper recessed dark windows behind balcony with projecting sill & mullion cross
    addBox(staticGroup, 0.08, 1.42, 0.94, 4.56, 4.86, wz, windowDarkMat);
    addBox(staticGroup, 0.16, 0.065, 1.04, 4.52, 4.14, wz, ivoryMat);
    addBox(staticGroup, 0.04, 1.38, 0.038, 4.52, 4.86, wz, darkMetalMat, false, true);
    addBox(staticGroup, 0.04, 0.032, 0.92, 4.52, 4.98, wz, darkMetalMat, false, true);
  }
  // White vertical pilaster trim separating bays
  for (const pz of [0.10, 1.62]) {
    addBox(staticGroup, 0.14, 2.74, 0.18, 3.48, 1.79, pz, ivoryMat);
  }

  // Visible exterior concrete corner stairs connecting ground up toward right verandah landing
  for (let i = 0; i < 6; i++) {
    const stepH = 0.18;
    addBox(
      staticGroup,
      0.56,
      stepH,
      0.24,
      3.16,
      stepH * 0.5 + i * stepH,
      1.92 + i * 0.22,
      plinthMat,
    );
  }
  addBox(staticGroup, 0.04, 0.92, 1.32, 2.90, 1.05, 2.48, darkMetalMat);

  /* ---------------- 5. -X Left Wing (matching 2-storey inward colonnade) ---------------- */
  // Occupies x ∈ [-4.98, -3.55], z ∈ [-2.15, +3.65], y ∈ [0, 6.24]
  addBox(staticGroup, 1.45, 0.45, 5.80, -4.27, 0.225, 0.75, plinthMat);
  addBox(staticGroup, 1.38, 0.30, 5.80, -4.27, 0.15, 0.75, plinthMat);
  addBox(staticGroup, 0.18, 5.72, 5.80, -4.89, 3.31, 0.75, tanShadeMat);
  addBox(staticGroup, 1.42, 0.22, 5.80, -4.27, 2.98, 0.75, ceilingMat);
  addBox(staticGroup, 1.42, 0.24, 5.80, -4.27, 5.56, 0.75, ceilingMat);
  addBox(staticGroup, 0.34, 0.72, 5.80, -3.66, 5.90, 0.75, tanMat);
  addBox(staticGroup, 0.44, 0.09, 5.80, -3.64, 6.28, 0.75, ivoryMat);
  addBox(staticGroup, 0.38, 0.028, 5.80, -3.64, 6.224, 0.75, stepRiserMat, false, true);
  addBox(staticGroup, 0.34, 0.32, 5.80, -3.66, 3.06, 0.75, tanMat);

  const leftPierZs = [-1.98, -0.15, 1.68, 3.48];
  for (const pz of leftPierZs) {
    addBox(staticGroup, 0.34, 5.82, 0.32, -3.66, 3.36, pz, tanMat);
  }
  const leftBayZs = [-1.065, 0.765, 2.58];
  for (const bz of leftBayZs) {
    addBox(staticGroup, 0.16, 0.96, 1.52, -3.68, 3.68, bz, ivoryMat);
    addBox(staticGroup, 0.22, 0.06, 1.54, -3.68, 4.18, bz, ivoryMat);
    const ch = addBox(staticGroup, 0.44, 0.07, 1.52, -3.40, 2.76, bz, ivoryMat);
    ch.rotation.z = -0.22;
    addBox(staticGroup, 0.08, 1.88, 0.86, -4.77, 1.40, bz, doorWoodMat);
    addBox(staticGroup, 0.08, 1.65, 0.82, -4.77, 4.12, bz, doorWoodMat);
  }

  /* ---------------- 6. +Z Front Wing (Clear passage x±1.35, y0..2.65!) ---------------- */
  // Keep x ∈ [-1.52, +1.52], y ∈ [0, 2.95] completely open!
  // Left flank colonnade bay: x ∈ [-4.98, -1.55], z ∈ [+2.78, +3.68]
  addBox(staticGroup, 3.43, 6.20, 0.90, -3.265, 3.10, 3.23, tanMat);
  addBox(staticGroup, 1.60, 0.92, 0.16, -2.55, 3.68, 2.84, ivoryMat);
  addBox(staticGroup, 0.92, 1.50, 0.08, -2.55, 1.42, 2.79, windowDarkMat);
  addBox(staticGroup, 1.06, 0.08, 0.20, -2.55, 0.66, 2.73, ivoryMat);
  addBox(staticGroup, 1.00, 0.024, 0.15, -2.55, 0.608, 2.74, stepRiserMat, false, true);
  addBox(staticGroup, 1.04, 0.08, 0.18, -2.55, 2.18, 2.74, ivoryMat);
  addBox(staticGroup, 0.042, 1.46, 0.045, -2.55, 1.42, 2.76, darkMetalMat, false, true);
  addBox(staticGroup, 0.90, 0.036, 0.042, -2.55, 1.54, 2.76, darkMetalMat, false, true);
  // Right flank colonnade bay: x ∈ [+1.55, +4.98], z ∈ [+2.78, +3.68]
  addBox(staticGroup, 3.43, 6.20, 0.90, 3.265, 3.10, 3.23, tanMat);
  addBox(staticGroup, 1.60, 0.92, 0.16, 2.55, 3.68, 2.84, ivoryMat);
  addBox(staticGroup, 0.92, 1.50, 0.08, 2.55, 1.42, 2.79, windowDarkMat);
  addBox(staticGroup, 1.06, 0.08, 0.20, 2.55, 0.66, 2.73, ivoryMat);
  addBox(staticGroup, 1.00, 0.024, 0.15, 2.55, 0.608, 2.74, stepRiserMat, false, true);
  addBox(staticGroup, 1.04, 0.08, 0.18, 2.55, 2.18, 2.74, ivoryMat);
  addBox(staticGroup, 0.042, 1.46, 0.045, 2.55, 1.42, 2.76, darkMetalMat, false, true);
  addBox(staticGroup, 0.90, 0.036, 0.042, 2.55, 1.54, 2.76, darkMetalMat, false, true);
  // Upper bridge spanning above the clear passage (y ∈ [3.00, 6.20], leaves y 0..3.00 wide open!)
  addBox(staticGroup, 3.16, 0.34, 0.86, 0, 3.17, 3.24, tanMat);
  addBox(staticGroup, 3.16, 0.94, 0.18, 0, 3.74, 2.90, ivoryMat);
  addBox(staticGroup, 3.16, 0.72, 0.86, 0, 5.84, 3.24, tanMat);
  addBox(staticGroup, 3.20, 0.09, 0.92, 0, 6.24, 3.24, ivoryMat);
  addBox(staticGroup, 3.18, 0.026, 0.88, 0, 6.182, 3.24, stepRiserMat, false, true);
  // Passage jamb trim posts at x = ±1.55 (outside required ±1.35 clear zone)
  addBox(staticGroup, 0.14, 2.98, 0.90, -1.55, 1.49, 3.23, ivoryMat);
  addBox(staticGroup, 0.14, 2.98, 0.90, 1.55, 1.49, 3.23, ivoryMat);

  /* ---------------- 7. Courtyard Props (Bin, Cooler, Extinguisher, Laundry) ---------------- */
  // Turquoise/teal plastic dustbin on -Z steps near bay 2/3 (exact match to photo!)
  const binGroup = new THREE.Group();
  binGroup.position.set(-0.88, 0.45, -1.96);
  const binBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.115, 0.38, 12),
    binTealMat,
  );
  binBody.position.y = 0.19;
  binBody.castShadow = true;
  binGroup.add(binBody);
  const binRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.142, 0.015, 8, 14),
    binTealMat,
  );
  binRim.rotation.x = Math.PI / 2;
  binRim.position.y = 0.38;
  binGroup.add(binRim);
  const binInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.128, 12),
    darkMetalMat,
  );
  binInner.rotation.x = -Math.PI / 2;
  binInner.position.y = 0.35;
  binGroup.add(binInner);
  staticGroup.add(binGroup);

  // Stainless steel hostel water cooler in shaded -Z bay 1 verandah (visible from court!)
  const coolerX = -2.84;
  const coolerZ = -2.88;
  addBox(staticGroup, 0.56, 1.06, 0.46, coolerX, 0.98, coolerZ, steelMat);
  addBox(staticGroup, 0.60, 0.06, 0.50, coolerX, 1.54, coolerZ, steelMat);
  addBox(staticGroup, 0.44, 0.18, 0.18, coolerX, 0.98, coolerZ + 0.18, darkMetalMat);
  // Two tiny chrome dispenser taps + legs
  for (const tx of [-0.11, 0.11]) {
    addBox(staticGroup, 0.03, 0.04, 0.07, coolerX + tx, 1.02, coolerZ + 0.22, steelMat);
  }
  addBox(staticGroup, 0.52, 0.12, 0.42, coolerX, 0.48, coolerZ, darkMetalMat);

  // Red fire extinguisher mounted on back-wing pier between bay 2 & 3 (facing camera)
  const extX = 0.17;
  const extZ = -2.06;
  const extCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.46, 12),
    redExtMat,
  );
  extCyl.position.set(extX, 1.38, extZ);
  extCyl.castShadow = true;
  staticGroup.add(extCyl);
  const extDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 12, 8),
    redExtMat,
  );
  extDome.position.set(extX, 1.61, extZ);
  staticGroup.add(extDome);
  addBox(staticGroup, 0.04, 0.09, 0.04, extX, 1.69, extZ, darkMetalMat);
  addBox(staticGroup, 0.12, 0.03, 0.03, extX + 0.04, 1.72, extZ, darkMetalMat);
  addBox(staticGroup, 0.08, 0.12, 0.01, extX, 1.40, extZ + 0.066, ivoryMat);
  // Wall mounting bracket
  addBox(staticGroup, 0.16, 0.04, 0.06, extX, 1.50, extZ - 0.05, darkMetalMat);

  // Clothesline wires (static) + animated breeze-swaying laundry garments (dynamic!)
  interface HangingCloth {
    pivot: THREE.Group;
    phase: number;
    amp: number;
  }
  const clothes: HangingCloth[] = [];

  const addLaundryRow = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    items: Array<{ frac: number; w: number; h: number; color: string; splitPants?: boolean }>,
  ): void => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, len, 6),
      wireMat,
    );
    wire.position.copy(start).add(end).multiplyScalar(0.5);
    wire.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    staticGroup.add(wire);

    const normalAngle = Math.atan2(dir.x, dir.z) + Math.PI * 0.5;
    items.forEach((it, idx) => {
      const p = new THREE.Vector3().lerpVectors(start, end, it.frac);
      const pivot = new THREE.Group();
      pivot.position.copy(p);
      pivot.rotation.y = normalAngle;
      pivot.userData['dynamic'] = true;

      const mat = new THREE.MeshStandardMaterial({
        color: it.color,
        roughness: 0.9,
        side: THREE.DoubleSide,
      });
      if (it.splitPants) {
        const waistband = new THREE.Mesh(
          new THREE.PlaneGeometry(it.w, it.h * 0.28),
          mat,
        );
        waistband.position.y = -it.h * 0.14;
        waistband.castShadow = true;
        pivot.add(waistband);
        for (const side of [-1, 1] as const) {
          const leg = new THREE.Mesh(
            new THREE.PlaneGeometry(it.w * 0.42, it.h * 0.72),
            mat,
          );
          leg.position.set(side * it.w * 0.25, -it.h * 0.62, 0);
          leg.castShadow = true;
          pivot.add(leg);
        }
      } else {
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(it.w, it.h), mat);
        cloth.position.y = -it.h * 0.5;
        cloth.castShadow = true;
        pivot.add(cloth);
      }

      dynamicGroup.add(pivot);
      clothes.push({
        pivot,
        phase: idx * 1.17 + p.x * 0.8 + p.z * 0.6,
        amp: 0.08 + (idx % 3) * 0.03,
      });
    });
  };

  // Upper right balcony colorful laundry (exact match to photo!)
  addLaundryRow(
    new THREE.Vector3(3.45, 4.34, -1.55),
    new THREE.Vector3(3.45, 4.34, 1.35),
    [
      { frac: 0.08, w: 0.30, h: 0.44, color: '#e9e6df' },
      { frac: 0.22, w: 0.28, h: 0.48, color: '#cb3f44' },
      { frac: 0.36, w: 0.24, h: 0.42, color: '#397b96' },
      { frac: 0.50, w: 0.32, h: 0.46, color: '#262b33' },
      { frac: 0.66, w: 0.26, h: 0.40, color: '#e2889b' },
      { frac: 0.82, w: 0.28, h: 0.44, color: '#d4b242' },
    ],
  );
  // Ground-floor right clothesline: dark trousers & bright red shirt (photo right edge!)
  addLaundryRow(
    new THREE.Vector3(3.16, 1.72, -1.35),
    new THREE.Vector3(3.16, 1.72, 0.85),
    [
      { frac: 0.24, w: 0.36, h: 0.64, color: '#1d1f24', splitPants: true },
      { frac: 0.48, w: 0.34, h: 0.54, color: '#b52224' },
      { frac: 0.72, w: 0.28, h: 0.44, color: '#334e6f' },
    ],
  );
  // Small laundry line inside upper -Z bay 1 (subtle photo detail)
  addLaundryRow(
    new THREE.Vector3(-2.90, 4.78, -3.12),
    new THREE.Vector3(-1.75, 4.78, -3.12),
    [
      { frac: 0.28, w: 0.28, h: 0.36, color: '#e8e4da' },
      { frac: 0.62, w: 0.24, h: 0.34, color: '#5c3c55' },
    ],
  );

  /* ---------------- 8. Maroon Posts & Sagging Fine White Mesh Net ---------------- */
  const antennaRedMat = new THREE.MeshStandardMaterial({
    color: '#d93025',
    roughness: 0.45,
    metalness: 0.15,
  });

  for (const side of [-1, 1] as const) {
    const px = side * NET_HALF_SPAN;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 2.08, 12),
      maroonPostMat,
    );
    post.position.set(px, 1.04, NET_Z);
    post.castShadow = true;
    staticGroup.add(post);

    // Ground concrete footing pad + bolted steel base plate + flanged collar + sleeve seated cleanly at GROUND_Y
    addBox(staticGroup, 0.24, 0.044, 0.24, px, GROUND_Y + 0.004, NET_Z, plinthMat, false, true);
    addBox(staticGroup, 0.145, 0.018, 0.145, px, GROUND_Y + 0.032, NET_Z, darkMetalMat, true, true);
    for (const bx of [-0.048, 0.048]) {
      for (const bz of [-0.048, 0.048]) {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6),
          steelMat,
        );
        bolt.position.set(px + bx, GROUND_Y + 0.046, NET_Z + bz);
        staticGroup.add(bolt);
      }
    }

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.072, 0.038, 12),
      darkMetalMat,
    );
    collar.position.set(px, GROUND_Y + 0.058, NET_Z);
    collar.castShadow = true;
    staticGroup.add(collar);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.040, 0.044, 0.19, 12),
      steelMat,
    );
    sleeve.position.set(px, GROUND_Y + 0.155, NET_Z);
    sleeve.castShadow = true;
    staticGroup.add(sleeve);

    const sleeveRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.041, 0.006, 6, 12),
      darkMetalMat,
    );
    sleeveRing.rotation.x = Math.PI / 2;
    sleeveRing.position.set(px, GROUND_Y + 0.252, NET_Z);
    staticGroup.add(sleeveRing);

    // Steel top cap
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.033, 0.034, 0.04, 12),
      steelMat,
    );
    topCap.position.set(px, 2.09, NET_Z);
    staticGroup.add(topCap);

    // Upper & lower steel tension brackets facing inward toward net
    for (const bracketY of [NET_EDGE_TOP_Y - 0.02, NET_EDGE_TOP_Y - NET_HEIGHT]) {
      const clampBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, 0.036, 12),
        steelMat,
      );
      clampBand.position.set(px, bracketY, NET_Z);
      staticGroup.add(clampBand);

      addBox(
        staticGroup,
        0.048,
        0.026,
        0.024,
        px - side * 0.032,
        bracketY,
        NET_Z,
        darkMetalMat,
        false,
        true,
      );

      const tieHook = new THREE.Mesh(
        new THREE.TorusGeometry(0.020, 0.005, 6, 12),
        steelMat,
      );
      tieHook.rotation.x = Math.PI / 2;
      tieHook.position.set(px - side * 0.048, bracketY, NET_Z);
      staticGroup.add(tieHook);
    }

    // Crisp vertical sideline tape + red/white striped fiberglass antenna
    const antX = side * 2.12;
    const antTopY = catenaryY(antX, NET_HALF_SPAN, NET_EDGE_TOP_Y, NET_TOP_SAG);
    const sideTape = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, NET_HEIGHT + 0.02, 0.008),
      netTapeMat,
    );
    sideTape.position.set(antX, antTopY - NET_HEIGHT * 0.5, NET_Z);
    staticGroup.add(sideTape);

    const antBaseY = antTopY - NET_HEIGHT;
    const antSegs = 8;
    const antSegH = (NET_HEIGHT + 0.42) / antSegs;
    for (let s = 0; s < antSegs; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, antSegH, 6),
        s % 2 === 0 ? antennaRedMat : netTapeMat,
      );
      seg.position.set(antX, antBaseY + (s + 0.5) * antSegH, NET_Z);
      staticGroup.add(seg);
    }
  }

  // Sagging fine white mesh net (curved catenary, alpha lattice texture, slight breeze ripple)
  const netSegX = 28;
  const netSegY = 6;
  const netGeo = new THREE.PlaneGeometry(NET_HALF_SPAN * 2, NET_HEIGHT, netSegX, netSegY);
  const netPos = netGeo.attributes['position'] as THREE.BufferAttribute;
  const netBaseV = new Float32Array(netPos.count);
  const netPhase = new Float64Array(netPos.count);
  for (let i = 0; i < netPos.count; i++) {
    const x = netPos.getX(i);
    const v = 0.5 - netPos.getY(i) / NET_HEIGHT; // 0 = top tape, 1 = bottom cord
    netBaseV[i] = v;
    netPhase[i] = x * 1.9 + v * 3.0;
    const topY = catenaryY(x, NET_HALF_SPAN, NET_EDGE_TOP_Y, NET_TOP_SAG);
    netPos.setY(i, topY - v * NET_HEIGHT);
  }
  netGeo.computeVertexNormals();
  const netMat = new THREE.MeshStandardMaterial({
    map: netMeshTex,
    transparent: true,
    opacity: 0.94,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
    roughness: 0.85,
  });
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.name = 'volleyball-net-mesh';
  netMesh.position.z = NET_Z;
  netMesh.userData['dynamic'] = true;
  dynamicGroup.add(netMesh);

  // Curved top white tape ribbon + stitched lower fold seam + bottom cord along exact catenary
  const topCurvePts: THREE.Vector3[] = [];
  const topSeamPts: THREE.Vector3[] = [];
  const botCurvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = -NET_HALF_SPAN + (i / 24) * NET_HALF_SPAN * 2;
    const ty = catenaryY(x, NET_HALF_SPAN, NET_EDGE_TOP_Y, NET_TOP_SAG);
    topCurvePts.push(new THREE.Vector3(x, ty, NET_Z));
    topSeamPts.push(new THREE.Vector3(x, ty - 0.028, NET_Z));
    botCurvePts.push(new THREE.Vector3(x, ty - NET_HEIGHT, NET_Z));
  }
  const topTapeGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(topCurvePts),
    28,
    0.026,
    6,
    false,
  );
  // Flatten Z without scaling Y so the tape tracks exact catenaryY (no upward drift from origin)
  topTapeGeo.scale(1, 1, 0.42);
  const topTape = new THREE.Mesh(topTapeGeo, netTapeMat);
  topTape.castShadow = true;
  staticGroup.add(topTape);

  // Subtle stitched dark hem bead beneath the white top tape for close-up crispness
  const topSeam = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topSeamPts), 28, 0.0045, 5, false),
    wireMat,
  );
  staticGroup.add(topSeam);

  // Tensioned grommet tie-cord collars anchoring top tape ends cleanly to each post hook
  for (const side of [-1, 1] as const) {
    const edgeX = side * NET_HALF_SPAN;
    const tieCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.072, 6),
      netTapeMat,
    );
    tieCord.rotation.z = Math.PI * 0.5;
    tieCord.position.set(edgeX - side * 0.024, NET_EDGE_TOP_Y - 0.01, NET_Z);
    staticGroup.add(tieCord);
  }

  const botCord = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botCurvePts), 24, 0.010, 6, false),
    netTapeMat,
  );
  staticGroup.add(botCord);

  // Merge all static architecture, plinths, curbs, props, posts & net tapes cleanly
  mergeStaticGroup(staticGroup, 'girls-courtyard');

  /* ---------------- 9. Animated Volleyball ('courtyard-volleyball') ---------------- */
  const ballRadius = 0.125;
  const ballMat = new THREE.MeshStandardMaterial({
    map: ballTex,
    roughness: 0.42,
    metalness: 0.02,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(ballRadius, 24, 18), ballMat);
  ball.name = 'courtyard-volleyball';
  ball.castShadow = true;
  ball.userData['dynamic'] = true;
  dynamicGroup.add(ball);

  const ballShadowMat = new THREE.MeshBasicMaterial({
    color: '#221a0f',
    alphaMap: shadowAlphaTex,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 16),
    ballShadowMat,
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.y = GROUND_Y + 0.004;
  ballShadow.userData['dynamic'] = true;
  dynamicGroup.add(ballShadow);

  /* ---------------- 10. Six Articulated Female College Students (~1.42m) ---------------- */
  const sharedStudent = {
    sphere: new THREE.SphereGeometry(1, 12, 10),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
    box: new THREE.BoxGeometry(1, 1, 1),
    shadowMat: new THREE.MeshBasicMaterial({
      color: '#221a0f',
      alphaMap: shadowAlphaTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  };

  const studentSpecs: PlayerSpec[] = [
    // Far side (-Z), facing +Z toward the net and camera
    {
      id: 'sage',
      x: -1.08,
      z: -1.02,
      baseYaw: 0.22,
      scale: 1.44,
      skinHex: '#b9835b',
      topMat: new THREE.MeshStandardMaterial({ map: sageKurtaTex, roughness: 0.85 }),
      bottomHex: '#283f5f',
      shoeHex: '#3a2b22',
      hairHex: '#181312',
      kurtaLength: 0.32,
      sleeveLength: 'short',
      ponytailStyle: 'low',
      lanyardHex: '#30497c',
    },
    {
      id: 'tiedye',
      x: -0.22,
      z: -0.74,
      baseYaw: 0.06,
      scale: 1.43,
      skinHex: '#c69168',
      topMat: new THREE.MeshStandardMaterial({ map: tieDyeTex, roughness: 0.8 }),
      bottomHex: '#17191e',
      shoeHex: '#e6c2be',
      hairHex: '#161110',
      kurtaLength: 0,
      sleeveLength: 'short',
      ponytailStyle: 'high',
      lanyardHex: '#e85b8e',
    },
    {
      id: 'yellow',
      x: 0.76,
      z: -1.08,
      baseYaw: -0.18,
      scale: 1.41,
      skinHex: '#a76f4a',
      topMat: new THREE.MeshStandardMaterial({ color: '#d7e320', roughness: 0.8 }),
      bottomHex: '#e7e7e2',
      shoeHex: '#7e5a3b',
      hairHex: '#15100f',
      kurtaLength: 0.34,
      sleeveLength: 'short',
      ponytailStyle: 'braid',
      lanyardHex: '#223e72',
    },
    // Near side (+Z), facing -Z toward the net (framed cleanly left/right so camera stays open!)
    {
      id: 'pink',
      x: -0.78,
      z: 1.28,
      baseYaw: Math.PI - 0.18,
      scale: 1.38,
      skinHex: '#c89268',
      topMat: new THREE.MeshStandardMaterial({ color: '#f2b8cb', roughness: 0.82 }),
      bottomHex: '#243652',
      shoeHex: '#e6b8bc',
      hairHex: '#1a1413',
      kurtaLength: 0,
      sleeveLength: 'long',
      ponytailStyle: 'mid',
      lanyardHex: '#334d7d',
    },
    {
      id: 'beige',
      x: 0.62,
      z: 1.02,
      baseYaw: Math.PI + 0.22,
      scale: 1.42,
      skinHex: '#b88058',
      topMat: new THREE.MeshStandardMaterial({ color: '#bd925c', roughness: 0.82 }),
      bottomHex: '#2d4b75',
      shoeHex: '#d5c7c2',
      hairHex: '#191311',
      kurtaLength: 0,
      sleeveLength: 'long',
      ponytailStyle: 'high',
      lanyardHex: '#2c4166',
    },
    {
      id: 'teal',
      x: 1.40,
      z: 1.56,
      baseYaw: Math.PI + 0.42,
      scale: 1.41,
      skinHex: '#b07852',
      topMat: new THREE.MeshStandardMaterial({ color: '#397b7f', roughness: 0.84 }),
      bottomHex: '#e8e5dc',
      shoeHex: '#2f2926',
      hairHex: '#171210',
      kurtaLength: 0.28,
      sleeveLength: 'short',
      ponytailStyle: 'low',
      lanyardHex: '#e08e26',
    },
  ];

  interface PlayerTick {
    rig: PlayerRig;
    isFar: boolean;
    isTiedye: boolean;
    specX: number;
    specZ: number;
    baseYaw: number;
    idleOffset: number;
    bumpTimes: number[];
    setTimes: number[];
    spikeTimes: number[];
    spikePrepTimes: number[];
  }

  // Precompute each player's static rally schedule once (no per-frame Map/leg scans)
  const playerTicks: PlayerTick[] = [];
  for (const spec of studentSpecs) {
    const rig = buildStudent(spec, sharedStudent);
    dynamicGroup.add(rig.root);
    const bumpTimes: number[] = [];
    const setTimes: number[] = [];
    const spikeTimes: number[] = [];
    const spikePrepTimes: number[] = [];
    const addContact = (time: number, type: ContactType): void => {
      if (type === 'bump') bumpTimes.push(time);
      else if (type === 'set') setTimes.push(time);
      else {
        spikeTimes.push(time);
        spikePrepTimes.push(time - 0.34);
      }
    };
    for (let i = 0; i < RALLY_LEGS.length; i++) {
      const leg = RALLY_LEGS[i]!;
      if (leg.fromPlayer === spec.id) addContact(leg.startTime, leg.fromType);
      if (leg.toPlayer === spec.id) addContact(leg.endTime, leg.toType);
    }
    playerTicks.push({
      rig,
      isFar: spec.z < 0,
      isTiedye: spec.id === 'tiedye',
      specX: spec.x,
      specZ: spec.z,
      baseYaw: spec.baseYaw,
      idleOffset: (spec.id.charCodeAt(0) % 7) * 0.9,
      bumpTimes,
      setTimes,
      spikeTimes,
      spikePrepTimes,
    });
  }

  /* ---------------- 11. Reduced-Motion Guard & Update Closure ---------------- */
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const { lerp, clamp } = THREE.MathUtils;
  const ballPos = new THREE.Vector3();
  const toBall = new THREE.Vector3();

  const applyPose = (p: PlayerTick, ct: number): void => {
    const { rig, isFar, specX, specZ, baseYaw } = p;
    const idlePhase = ct * 2.1 + p.idleOffset;

    // Default athletic volleyball ready stance
    let jumpY = 0;
    let bodyDip = Math.sin(idlePhase) * 0.018;
    let torsoPitch = 0.14;
    let torsoYaw = 0;
    let lKnee = 0.24;
    let rKnee = 0.24;
    let lHip = -0.18;
    let rHip = -0.18;
    let lShX = -0.45;
    let lShZ = -0.22;
    let rShX = -0.45;
    let rShZ = 0.22;
    let lElb = -0.58;
    let rElb = -0.58;
    let ponyPitch = 0.08 + Math.sin(idlePhase * 1.4) * 0.06;
    let stepZ = 0;

    // Compute exact contact intensities from rally schedule
    let bumpAmt = 0;
    let setAmt = 0;
    let spikePrep = 0;
    let spikeAir = 0;

    const { bumpTimes, setTimes, spikeTimes, spikePrepTimes } = p;
    for (let i = 0; i < bumpTimes.length; i++) {
      bumpAmt = Math.max(bumpAmt, bell(ct, bumpTimes[i]!, 0.56, RALLY_CYCLE));
    }
    for (let i = 0; i < setTimes.length; i++) {
      setAmt = Math.max(setAmt, bell(ct, setTimes[i]!, 0.58, RALLY_CYCLE));
    }
    for (let i = 0; i < spikeTimes.length; i++) {
      spikeAir = Math.max(spikeAir, bell(ct, spikeTimes[i]!, 0.44, RALLY_CYCLE));
    }
    for (let i = 0; i < spikePrepTimes.length; i++) {
      spikePrep = Math.max(spikePrep, bell(ct, spikePrepTimes[i]!, 0.36, RALLY_CYCLE));
    }

    // Subtle heroic anticipation for tie-dye player so she reads immediately in idle/hero frames
    if (p.isTiedye && spikeAir < 0.05 && spikePrep < 0.05) {
      const watchWave = smoothstep(1.2, 2.8, ct) * (1 - smoothstep(4.2, 5.1, ct));
      lShX -= watchWave * 0.25;
      rShX -= watchWave * 0.45;
      torsoPitch -= watchWave * 0.10;
      lKnee += watchWave * 0.12;
      rKnee += watchWave * 0.12;
    }

    // 1) Forearm Pass (Bump): low knees, clasped straight forearms angled forward-up
    if (bumpAmt > 0.001) {
      bodyDip -= 0.14 * bumpAmt;
      torsoPitch = lerp(torsoPitch, 0.36, bumpAmt);
      lHip = lerp(lHip, -0.52, bumpAmt);
      rHip = lerp(rHip, -0.44, bumpAmt);
      lKnee = lerp(lKnee, 0.72, bumpAmt);
      rKnee = lerp(rKnee, 0.62, bumpAmt);
      // Joined straight platform arms in front of torso
      lShX = lerp(lShX, -1.08, bumpAmt);
      rShX = lerp(rShX, -1.08, bumpAmt);
      lShZ = lerp(lShZ, 0.24, bumpAmt);
      rShZ = lerp(rShZ, -0.24, bumpAmt);
      lElb = lerp(lElb, -0.06, bumpAmt);
      rElb = lerp(rElb, -0.06, bumpAmt);
      stepZ += (isFar ? 0.12 : -0.12) * bumpAmt;
      ponyPitch += 0.28 * bumpAmt;
    }

    // 2) Overhead Set: arms raised high above forehead, slight elbow cup, knee extension
    if (setAmt > 0.001) {
      bodyDip -= 0.04 * setAmt;
      jumpY += 0.07 * setAmt;
      torsoPitch = lerp(torsoPitch, -0.10, setAmt);
      lHip = lerp(lHip, -0.22, setAmt);
      rHip = lerp(rHip, -0.14, setAmt);
      lKnee = lerp(lKnee, 0.32, setAmt);
      rKnee = lerp(rKnee, 0.26, setAmt);
      lShX = lerp(lShX, -2.55, setAmt);
      rShX = lerp(rShX, -2.55, setAmt);
      lShZ = lerp(lShZ, 0.18, setAmt);
      rShZ = lerp(rShZ, -0.18, setAmt);
      lElb = lerp(lElb, -0.52, setAmt);
      rElb = lerp(rElb, -0.52, setAmt);
      ponyPitch -= 0.22 * setAmt;
    }

    // 3) Jump Hit / Spike: crouch prep -> explosive leap -> overhead right-arm whip!
    if (spikePrep > 0.001) {
      bodyDip -= 0.16 * spikePrep;
      torsoPitch = lerp(torsoPitch, 0.34, spikePrep);
      lKnee = lerp(lKnee, 0.78, spikePrep);
      rKnee = lerp(rKnee, 0.78, spikePrep);
      lShX = lerp(lShX, 0.55, spikePrep);
      rShX = lerp(rShX, 0.65, spikePrep);
      lElb = lerp(lElb, -0.25, spikePrep);
      rElb = lerp(rElb, -0.25, spikePrep);
    }
    if (spikeAir > 0.001) {
      jumpY += 0.44 * spikeAir;
      torsoPitch = lerp(torsoPitch, -0.16, spikeAir);
      torsoYaw = -0.24 * spikeAir;
      // Right hitting arm whips overhead; left guide arm pulls slightly down
      rShX = lerp(rShX, -2.86, spikeAir);
      rShZ = lerp(rShZ, 0.12, spikeAir);
      rElb = lerp(rElb, -0.18, spikeAir);
      lShX = lerp(lShX, -1.65, spikeAir);
      lShZ = lerp(lShZ, -0.26, spikeAir);
      lElb = lerp(lElb, -0.45, spikeAir);
      // Tucked airborne volleyball legs
      lHip = lerp(lHip, 0.14, spikeAir);
      rHip = lerp(rHip, 0.28, spikeAir);
      lKnee = lerp(lKnee, 0.72, spikeAir);
      rKnee = lerp(rKnee, 0.88, spikeAir);
      stepZ += (isFar ? 0.16 : -0.16) * spikeAir;
      ponyPitch += 0.52 * spikeAir;
    }

    // Subtle lateral tracking sway following ball X
    const trackX = clamp((ballPos.x - specX) * 0.08, -0.14, 0.14);
    rig.root.position.set(specX + trackX, GROUND_Y, specZ + stepZ);
    rig.body.position.y = Math.max(-0.18, jumpY + bodyDip);

    // Shadow shrinks and softens during jump
    const sFactor = 1 / (1 + jumpY * 1.15);
    rig.shadow.scale.setScalar(sFactor);
    rig.shadow.position.y = 0.003;

    // Head tracks live volleyball position cleanly
    toBall.subVectors(ballPos, rig.root.position);
    const localAngle = Math.atan2(toBall.x, toBall.z) - baseYaw;
    const wrappedYaw = ((localAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    rig.headPivot.rotation.y = clamp(wrappedYaw, -0.78, 0.78);
    const distXZ = Math.max(0.4, Math.hypot(toBall.x, toBall.z));
    const lookPitch = -Math.atan2(toBall.y - (1.28 + rig.body.position.y), distXZ);
    rig.headPivot.rotation.x = clamp(lookPitch, -0.72, 0.28);

    rig.torso.rotation.x = torsoPitch;
    rig.torso.rotation.y = torsoYaw;
    rig.lHip.rotation.x = lHip;
    rig.rHip.rotation.x = rHip;
    rig.lKnee.rotation.x = lKnee;
    rig.rKnee.rotation.x = rKnee;
    rig.lShoulder.rotation.set(lShX, 0, lShZ);
    rig.rShoulder.rotation.set(rShX, 0, rShZ);
    rig.lElbow.rotation.x = lElb;
    rig.rElbow.rotation.x = rElb;
    rig.ponytailPivot.rotation.x = ponyPitch;
    rig.ponytailPivot.rotation.z = Math.sin(idlePhase * 1.7) * (0.10 + jumpY * 0.35);
  };

  const netCount = netPos.count;
  const clothCount = clothes.length;
  const playerCount = playerTicks.length;

  const update = (t: number): void => {
    const safeT = prefersReducedMotion ? 0 : t;
    const ct = ((safeT + HERO_TIME_OFFSET) % RALLY_CYCLE + RALLY_CYCLE) % RALLY_CYCLE;

    // 1. Evaluate active volleyball arc
    let activeLeg = RALLY_LEGS[0]!;
    for (let i = 0; i < RALLY_LEGS.length; i++) {
      const leg = RALLY_LEGS[i]!;
      if (ct >= leg.startTime && ct <= leg.endTime) {
        activeLeg = leg;
        break;
      }
    }
    const dur = Math.max(0.001, activeLeg.endTime - activeLeg.startTime);
    const u = clamp01((ct - activeLeg.startTime) / dur);

    ballPos.lerpVectors(activeLeg.start, activeLeg.end, u);
    ballPos.y += 4 * activeLeg.arcLift * u * (1 - u);
    ball.position.copy(ballPos);
    const spin = activeLeg.spinSpeed;
    ball.rotation.set(ct * spin.x, ct * spin.y, ct * spin.z);

    // Ball shadow scales inversely with height
    ballShadow.position.set(ballPos.x, GROUND_Y + 0.004, ballPos.z);
    const bShadowScale = 1 / (1 + Math.max(0, ballPos.y - 0.5) * 0.42);
    ballShadow.scale.setScalar(bShadowScale);

    // 2. Subtle breeze ripple in fine white net mesh (skipped under reduced motion: all Z stay 0)
    if (!prefersReducedMotion) {
      const netSwayT = safeT * 2.1;
      for (let i = 0; i < netCount; i++) {
        netPos.setZ(i, Math.sin(netSwayT + netPhase[i]!) * 0.012 * netBaseV[i]!);
      }
      netPos.needsUpdate = true;
    }

    // 3. Hanging laundry gentle courtyard breeze sway
    const clothSwayT = safeT * 1.65;
    for (let i = 0; i < clothCount; i++) {
      const c = clothes[i]!;
      c.pivot.rotation.x = prefersReducedMotion
        ? 0.04
        : Math.sin(clothSwayT + c.phase) * c.amp + 0.03;
    }

    // 4. Update all 6 volleyball players
    for (let i = 0; i < playerCount; i++) {
      applyPose(playerTicks[i]!, ct);
    }
  };

  // Apply hero frame immediately so initial render matches reference photo!
  update(0);

  return update;
}
