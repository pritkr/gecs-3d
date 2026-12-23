import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FIELD_W = 16;
const FIELD_D = 28;

// Northern Cricket Oval (16x17 zone, centered at local (0, 0, -5.5), pitch along Z)
const CRICKET_CX = 0;
const CRICKET_CZ = -5.5;
const OVAL_RX = 7.42;
const OVAL_RZ = 8.08;
const PITCH_W = 1.68;
const PITCH_L = 6.9;
const BOWLER_STUMP_Z = CRICKET_CZ - 3.12; // -8.62 (north end)
const STRIKER_STUMP_Z = CRICKET_CZ + 3.12; // -2.38 (south end)
const BOWLER_CREASE_Z = BOWLER_STUMP_Z + 0.44;
const STRIKER_CREASE_Z = STRIKER_STUMP_Z - 0.44;
const STRIKER_START_Z = STRIKER_CREASE_Z - 0.18;

// Southern Volleyball Court (fits cleanly in z = 4.2..13.8, oriented along X, net along Z)
const VB_CX = 0;
const VB_CZ = 8.95;
const VB_L = 10.6; // X span
const VB_W = 5.9; // Z span
const VB_POST_Z = 3.42; // +/- from VB_CZ => z = 5.53 .. 12.37

const GROUND_TOP_Y = 0.03;

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iy: number): number {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

function fbm2D(x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function ellipseWear(wx: number, wz: number, cx: number, cz: number, rx: number, rz: number): number {
  const dx = (wx - cx) / rx;
  const dz = (wz - cz) / rz;
  const d = Math.sqrt(dx * dx + dz * dz);
  return 1 - smoothstep(0.18, 1.0, d);
}

function rectDist(wx: number, wz: number, cx: number, cz: number, hw: number, hd: number): number {
  const dx = Math.max(Math.abs(wx - cx) - hw, 0);
  const dz = Math.max(Math.abs(wz - cz) - hd, 0);
  const outside = Math.sqrt(dx * dx + dz * dz);
  if (outside > 0) return outside;
  return Math.max(Math.abs(wx - cx) - hw, Math.abs(wz - cz) - hd);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D canvas context');
  return [c, ctx];
}

function w2c(wx: number, wz: number, cw: number, ch: number): [number, number] {
  return [((wx + FIELD_W * 0.5) / FIELD_W) * cw, ((wz + FIELD_D * 0.5) / FIELD_D) * ch];
}

/**
 * Draw a softly feathered, hand-poured Indian lime/chalk (`chuna`) stroke
 * with natural dust halo, micro-wobble, and subtle foot-traffic gaps.
 */
function drawChalkPolyline(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  width: number,
  alpha: number,
  rng: () => number,
  gapChance = 0.08,
  rctx?: CanvasRenderingContext2D,
): void {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft spilled-lime dusty halo
  ctx.strokeStyle = `rgba(228, 218, 194, ${(alpha * 0.34).toFixed(3)})`;
  ctx.lineWidth = width * 2.15;
  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i]![0], points[i]![1]);
  }
  ctx.stroke();

  // Slightly broken, hand-wobbled chalk segments
  for (let i = 0; i < points.length - 1; i++) {
    if (rng() < gapChance) continue;
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[i + 1]!;
    const segAlpha = alpha * (0.76 + rng() * 0.24);
    ctx.strokeStyle = `rgba(241, 235, 220, ${segAlpha.toFixed(3)})`;
    ctx.lineWidth = width * (0.82 + rng() * 0.34);
    ctx.beginPath();
    ctx.moveTo(x0 + (rng() - 0.5) * 0.8, y0 + (rng() - 0.5) * 0.8);
    ctx.lineTo(x1 + (rng() - 0.5) * 0.8, y1 + (rng() - 0.5) * 0.8);
    ctx.stroke();
  }
  ctx.restore();

  // High-matte roughness pass so chalk/lime boundary lines never catch specular sheen
  if (rctx) {
    rctx.save();
    rctx.lineCap = 'round';
    rctx.lineJoin = 'round';
    rctx.strokeStyle = 'rgba(252, 252, 252, 0.88)';
    rctx.lineWidth = width * 1.45;
    rctx.beginPath();
    rctx.moveTo(points[0]![0], points[0]![1]);
    for (let i = 1; i < points.length; i++) {
      rctx.lineTo(points[i]![0], points[i]![1]);
    }
    rctx.stroke();
    rctx.restore();
  }
}

function drawChalkLine(
  ctx: CanvasRenderingContext2D,
  rctx: CanvasRenderingContext2D,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  cw: number,
  ch: number,
  width: number,
  alpha: number,
  rng: () => number,
  gapChance = 0.08,
): void {
  const [ax, ay] = w2c(x0, z0, cw, ch);
  const [bx, by] = w2c(x1, z1, cw, ch);
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(4, Math.round(dist / 10));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([lerp(ax, bx, t), lerp(ay, by, t)]);
  }
  drawChalkPolyline(ctx, pts, width, alpha, rng, gapChance);

  // Chalk powder stays strictly high-matte (~0.98)
  rctx.save();
  rctx.lineCap = 'round';
  rctx.lineJoin = 'round';
  rctx.strokeStyle = 'rgba(252, 252, 252, 0.88)';
  rctx.lineWidth = width * 1.45;
  rctx.beginPath();
  rctx.moveTo(ax, ay);
  rctx.lineTo(bx, by);
  rctx.stroke();
  rctx.restore();
}

/**
 * Combined high-resolution (1024x1792, 64 px/m isotropic) ground texture
 * for the 16x28 GEC Sheikhpura sports plot with organic alpha-feathered edges
 * that melt seamlessly into the surrounding campus lawn.
 *
 * Palette grounded in igdroneview.png:
 * - Sun-bleached patchy Bihar maidan olive-green & dry straw-olive turf
 * - Subtle sandy/alkali worn spots & bowler/keeper/fielder wear corridors
 * - Warm curved ochre beaten-earth divider footpath (no harsh cut-off ends)
 * - Compacted rolled tan alluvial clay cricket pitch with crisp-yet-natural creases
 * - Dusty sandy-loam volleyball court pad with irregular grassy perimeter & worn zones
 */
function createGroundTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const cw = 1024;
  const ch = 1792;
  const [c, ctx] = makeCanvas(cw, ch);
  const [bc, bctx] = makeCanvas(cw, ch);
  const [rc, rctx] = makeCanvas(cw, ch);
  const rng = makeRng(202607);

  // Base smooth pixel-field synthesis at 256x448 (16 px/m), bilinearly scaled to 1024x1792
  const nw = 256;
  const nh = 448;
  const [nc, nctx] = makeCanvas(nw, nh);
  const [nbc, nbctx] = makeCanvas(nw, nh);
  const [nrc, nrctx] = makeCanvas(nw, nh);
  const cImg = nctx.createImageData(nw, nh);
  const bImg = nbctx.createImageData(nw, nh);
  const rImg = nrctx.createImageData(nw, nh);
  const cd = cImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  // Bihar Gangetic alluvial maidan & sandy-loam palette sampled from igdroneview.png
  const cLush = [90, 122, 54] as const;       // deeper olive-meadow pocket
  const cMaidan = [122, 146, 68] as const;    // sunlit muted olive-meadow green (dominant)
  const cSunStraw = [158, 166, 90] as const;  // sun-warmed straw-olive variation
  const cDryBuff = [182, 170, 118] as const;  // thin parched grass over alluvial soil
  const cPaleSand = [212, 198, 164] as const; // subtle pale alkali/sandy spot (like igdroneview)
  const cLoam = [164, 126, 84] as const;      // authentic Bihar sandy-loam midtone
  const cEarth = [178, 138, 92] as const;     // warm dusty ochre-brown packed earth
  const cEarthLite = [206, 176, 130] as const;// sun-baked compacted silt/loam center
  const cEarthDark = [134, 100, 62] as const; // damp/foot-scuffed alluvial shoulder
  const cPitchEdge = [172, 142, 92] as const; // dry turf-to-sandy-loam fringe

  const hvl = VB_L * 0.5;
  const hvw = VB_W * 0.5;

  for (let py = 0; py < nh; py++) {
    const wz = lerp(-FIELD_D * 0.5, FIELD_D * 0.5, py / (nh - 1));
    for (let px = 0; px < nw; px++) {
      const wx = lerp(-FIELD_W * 0.5, FIELD_W * 0.5, px / (nw - 1));

      // Multi-scale organic field noise
      const nMacro = fbm2D(wx * 0.24 + 4.1, wz * 0.24 - 2.3, 3);
      const nPatch = fbm2D(wx * 0.58 - 7.2, wz * 0.58 + 5.7, 3);
      const nFine = fbm2D(wx * 1.9 + 13.4, wz * 1.9 - 8.1, 2);
      const nEdge = fbm2D(wx * 0.85 + 2.5, wz * 0.85 + 9.2, 2);

      // 1. Base patchy worn Bihar maidan turf
      let r = lerp(cLush[0], cMaidan[0], smoothstep(0.24, 0.72, nMacro));
      let g = lerp(cLush[1], cMaidan[1], smoothstep(0.24, 0.72, nMacro));
      let b = lerp(cLush[2], cMaidan[2], smoothstep(0.24, 0.72, nMacro));

      const strawMix = smoothstep(0.38, 0.82, nPatch * 0.75 + nMacro * 0.35) * 0.68;
      r = lerp(r, cSunStraw[0], strawMix);
      g = lerp(g, cSunStraw[1], strawMix);
      b = lerp(b, cSunStraw[2], strawMix);

      const buffMix = smoothstep(0.58, 0.9, nPatch) * 0.48;
      r = lerp(r, cDryBuff[0], buffMix);
      g = lerp(g, cDryBuff[1], buffMix);
      b = lerp(b, cDryBuff[2], buffMix);

      // Subtle pale alkali/sandy speckles near northern/outer edges (matches igdroneview.png)
      const ovalDist = Math.hypot((wx - CRICKET_CX) / OVAL_RX, (wz - CRICKET_CZ) / OVAL_RZ);
      const alkaliZone = smoothstep(0.66, 1.05, ovalDist) * (1 - smoothstep(1.1, 1.38, ovalDist));
      const alkaliPatch = smoothstep(0.66, 0.86, nPatch * 0.7 + nFine * 0.3) * alkaliZone * 0.52;
      r = lerp(r, cPaleSand[0], alkaliPatch);
      g = lerp(g, cPaleSand[1], alkaliPatch);
      b = lerp(b, cPaleSand[2], alkaliPatch);

      let bump = 128 + (nFine - 0.5) * 46 + (nPatch - 0.5) * 26;
      let rough = lerp(226, 244, strawMix * 0.65 + buffMix * 0.35) + (nFine - 0.5) * 10;

      // 2. Very subtle mowing sheen inside cricket oval (NOT stark stripes!)
      if (ovalDist < 1.03) {
        const ovalMask = 1 - smoothstep(0.95, 1.03, ovalDist);
        // Extremely gentle directional tint along Z for slight cared-for maidan feel
        const mowWave = Math.sin(wx * 2.55) * 0.5 + 0.5;
        const mowShift = (mowWave - 0.5) * 0.068 * ovalMask * (1 - strawMix * 0.4);
        r *= 1 + mowShift * 0.9;
        g *= 1 + mowShift * 1.1;
        b *= 1 + mowShift * 0.7;

        // Slight sun-worn dry outfield around boundary edge
        const outerDry = smoothstep(0.72, 1.0, ovalDist) * (0.28 + nPatch * 0.25);
        r = lerp(r, cDryBuff[0], outerDry);
        g = lerp(g, cDryBuff[1], outerDry);
        b = lerp(b, cDryBuff[2], outerDry);
      }

      // 3. Organic cricket player wear patches (bowler run-up, keeper, fielders, kit bag edge)
      const wearAmount = Math.max(
        ellipseWear(wx, wz, 0.48, BOWLER_STUMP_Z - 1.55, 0.85, 2.05) * 0.58, // bowler run-up
        ellipseWear(wx, wz, 0.0, STRIKER_STUMP_Z + 1.05, 1.15, 0.95) * 0.44, // wicketkeeper stance
        ellipseWear(wx, wz, -2.85, -5.8, 1.1, 0.85) * 0.28, // square leg
        ellipseWear(wx, wz, 3.1, -6.2, 1.05, 0.85) * 0.26, // cover / point
        ellipseWear(wx, wz, -2.5, -9.2, 1.0, 0.85) * 0.24, // mid-on
        ellipseWear(wx, wz, 2.7, -9.4, 1.0, 0.85) * 0.24, // mid-off
        ellipseWear(wx, wz, -4.9, -2.7, 1.55, 1.1) * 0.36, // fine leg wear
        ellipseWear(wx, wz, 5.0, -3.1, 1.6, 1.15) * 0.36, // deep cover wear
        ellipseWear(wx, wz, -6.5, -1.75, 1.25, 1.0) * 0.48, // kit bag corner
        ellipseWear(wx, wz, -6.55, -10.65, 1.45, 1.65) * 0.46, // spectator bench wear
        ellipseWear(wx, wz, 5.9, -11.15, 1.25, 0.95) * 0.34, // scoreboard edge
      );
      if (wearAmount > 0.001) {
        const wNoise = wearAmount * (0.62 + nPatch * 0.52);
        const wm = clamp01(wNoise);
        // Bihar sandy-loam transition: dry buff rim -> warm sandy loam -> compacted damp clay core
        const rimMix = smoothstep(0.05, 0.42, wm);
        const coreMix = smoothstep(0.38, 0.88, wm);
        const sr = lerp(lerp(cPitchEdge[0], cLoam[0], rimMix), cEarthDark[0], coreMix * 0.55);
        const sg = lerp(lerp(cPitchEdge[1], cLoam[1], rimMix), cEarthDark[1], coreMix * 0.55);
        const sb = lerp(lerp(cPitchEdge[2], cLoam[2], rimMix), cEarthDark[2], coreMix * 0.55);
        r = lerp(r, sr, wm * 0.72);
        g = lerp(g, sg, wm * 0.72);
        b = lerp(b, sb, wm * 0.72);
        rough = lerp(rough, 245 - coreMix * 6, wm * 0.65);
        bump -= wm * 18;
      }

      // Authentic multi-stage Bihar sandy-loam transition around the rolled pitch perimeter
      const pDist =
        rectDist(wx, wz, CRICKET_CX, CRICKET_CZ, PITCH_W * 0.5, PITCH_L * 0.5) +
        (nEdge - 0.5) * 0.24;
      if (pDist < 1.15) {
        const outerFringe = (1 - smoothstep(0.08, 1.15, pDist)) * (0.58 + nPatch * 0.26);
        const loamCollar = (1 - smoothstep(-0.08, 0.48, pDist)) * (0.72 + nFine * 0.22);
        // Stage 1: parched straw-buff turf thinning out
        r = lerp(r, cPitchEdge[0], outerFringe * 0.78);
        g = lerp(g, cPitchEdge[1], outerFringe * 0.78);
        b = lerp(b, cPitchEdge[2], outerFringe * 0.78);
        // Stage 2: warm crumbly alluvial sandy-loam collar meeting the rolled clay strip
        r = lerp(r, lerp(cLoam[0], cEarth[0], nFine * 0.45), loamCollar * 0.88);
        g = lerp(g, lerp(cLoam[1], cEarth[1], nFine * 0.45), loamCollar * 0.88);
        b = lerp(b, lerp(cLoam[2], cEarth[2], nFine * 0.45), loamCollar * 0.88);
        rough = lerp(rough, 242, outerFringe * 0.55);
        bump = lerp(bump, 124 + (nFine - 0.5) * 38, loamCollar * 0.7);
      }

      // 4. Warm dusty ochre footpath divider (curved slightly, feathered ends & shoulders)
      const pathCenterZ = 3.56 + Math.sin(wx * 0.22 + 0.5) * 0.16;
      const pathHalfW = 0.68 + (nEdge - 0.5) * 0.26;
      const pathDist = Math.abs(wz - pathCenterZ) - pathHalfW;
      // Taper gently toward side edges so it never cuts off sharply against lawn
      const pathEndFade = 1 - smoothstep(5.4, 7.65, Math.abs(wx));
      const pathMask = (1 - smoothstep(-0.22, 0.62, pathDist)) * pathEndFade;
      if (pathMask > 0.001) {
        const centerWear = 1 - smoothstep(0.0, pathHalfW * 0.9, Math.abs(wz - pathCenterZ));
        const pr = lerp(cEarthDark[0], cEarthLite[0], 0.35 + centerWear * 0.45 + (nFine - 0.5) * 0.16);
        const pg = lerp(cEarthDark[1], cEarthLite[1], 0.35 + centerWear * 0.45 + (nFine - 0.5) * 0.16);
        const pb = lerp(cEarthDark[2], cEarthLite[2], 0.35 + centerWear * 0.45 + (nFine - 0.5) * 0.16);
        r = lerp(r, pr, pathMask * 0.94);
        g = lerp(g, pg, pathMask * 0.94);
        b = lerp(b, pb, pathMask * 0.94);
        bump = lerp(bump, 122 + (nFine - 0.5) * 34, pathMask);
        rough = lerp(rough, 245, pathMask * 0.85);
      }

      // Secondary subtle beaten desire-path from cricket south-west edge to footpath
      const linkDist = Math.abs((wx + 5.1) + (wz - 1.2) * 0.35) - (0.36 + (nEdge - 0.5) * 0.14);
      const linkZMask = smoothstep(-2.4, -0.5, wz) * (1 - smoothstep(2.9, 3.8, wz));
      const linkMask = (1 - smoothstep(-0.1, 0.42, linkDist)) * linkZMask * 0.62;
      if (linkMask > 0.001) {
        r = lerp(r, cEarth[0], linkMask);
        g = lerp(g, cEarth[1], linkMask);
        b = lerp(b, cEarth[2], linkMask);
        rough = lerp(rough, 243, linkMask);
      }

      // 5. Southern Volleyball Court sandy-loam pad (organic border, NO hard rectangle!)
      const vbPadDist =
        rectDist(wx, wz, VB_CX, VB_CZ, hvl + 0.55, hvw + 0.58) + (nEdge - 0.5) * 0.48;
      const vbMask = 1 - smoothstep(-0.18, 0.95, vbPadDist);
      if (vbMask > 0.001) {
        const vbInner = 1 - smoothstep(-0.15, 0.55, rectDist(wx, wz, VB_CX, VB_CZ, hvl, hvw));
        const vbRim = smoothstep(0.0, 0.85, vbPadDist + 0.22);
        // Compacted sandy-loam court tone with silty lightness near middle and loamy perimeter
        let vr = lerp(cLoam[0], cEarthLite[0], 0.26 + vbInner * 0.34 + (nPatch - 0.5) * 0.26);
        let vg = lerp(cLoam[1], cEarthLite[1], 0.26 + vbInner * 0.34 + (nPatch - 0.5) * 0.26);
        let vb = lerp(cLoam[2], cEarthLite[2], 0.26 + vbInner * 0.34 + (nPatch - 0.5) * 0.26);
        vr = lerp(vr, cPitchEdge[0], vbRim * 0.28);
        vg = lerp(vg, cPitchEdge[1], vbRim * 0.28);
        vb = lerp(vb, cPitchEdge[2], vbRim * 0.28);

        // Darker foot-scuffed landing & serving aprons
        const vbWear = Math.max(
          ellipseWear(wx, wz, -1.25, VB_CZ + 0.5, 1.85, 2.25) * 0.48,
          ellipseWear(wx, wz, 1.25, VB_CZ + 0.45, 1.85, 2.25) * 0.48,
          ellipseWear(wx, wz, -3.95, VB_CZ, 1.75, 2.55) * 0.44,
          ellipseWear(wx, wz, 3.95, VB_CZ, 1.75, 2.55) * 0.44,
          ellipseWear(wx, wz, 0.0, VB_CZ, 0.85, 3.4) * 0.32,
          ellipseWear(wx, wz, -5.8, VB_CZ - 0.2, 1.05, 1.8) * 0.36, // west serving apron
          ellipseWear(wx, wz, 5.8, VB_CZ + 0.2, 1.05, 1.8) * 0.36,  // east serving apron
        );
        vr = lerp(vr, cEarthDark[0], vbWear * 0.65);
        vg = lerp(vg, cEarthDark[1], vbWear * 0.65);
        vb = lerp(vb, cEarthDark[2], vbWear * 0.65);

        r = lerp(r, vr, vbMask);
        g = lerp(g, vg, vbMask);
        b = lerp(b, vb, vbMask);
        bump = lerp(bump, 128 + (nFine - 0.5) * 42 - vbWear * 14, vbMask);
        rough = lerp(rough, 246 - vbInner * 6, vbMask);
      }

      // Soft organic grass tint variation for visual richness
      const micro = 1 + (nFine - 0.5) * 0.085;
      r = Math.min(255, Math.max(0, r * micro));
      g = Math.min(255, Math.max(0, g * micro));
      b = Math.min(255, Math.max(0, b * micro));

      // 6. Seamless alpha feathering at outer plot perimeter (no boxy edge!)
      const edgeX = FIELD_W * 0.5 - Math.abs(wx);
      const edgeZ = FIELD_D * 0.5 - Math.abs(wz);
      const edgeMin = Math.min(edgeX, edgeZ) + (nEdge - 0.5) * 0.85;
      let alpha = smoothstep(0.05, 1.75, edgeMin);
      // Guarantee full crispness inside cricket oval (including rope/chalk), footpath center & volleyball court
      const coreKeep = Math.max(
        1 - smoothstep(1.01, 1.09, ovalDist),
        vbMask * 0.98,
        pathMask * 0.92,
      );
      alpha = Math.max(alpha, coreKeep);
      // Slight soft fade right at the very outer 0.2m lip so zero clipping seams appear
      alpha *= smoothstep(0.0, 0.2, Math.min(edgeX, edgeZ));

      const idx = (py * nw + px) * 4;
      cd[idx] = Math.round(r);
      cd[idx + 1] = Math.round(g);
      cd[idx + 2] = Math.round(b);
      cd[idx + 3] = Math.round(clamp01(alpha) * 255);

      const bv = Math.round(Math.min(255, Math.max(0, bump)));
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      const rv = Math.round(Math.min(255, Math.max(0, rough)));
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  nctx.putImageData(cImg, 0, 0);
  nbctx.putImageData(bImg, 0, 0);
  nrctx.putImageData(rImg, 0, 0);

  // Upscale smoothly to full 1024x1792 canvas
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(nc, 0, 0, cw, ch);

  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(nbc, 0, 0, cw, ch);

  rctx.imageSmoothingEnabled = true;
  rctx.imageSmoothingQuality = 'high';
  rctx.drawImage(nrc, 0, 0, cw, ch);

  // --- HIGH-RESOLUTION DETAIL PASS (64 px/m) ---
  // Preserve the organic alpha-feathered edge while painting all crisp turf, pitch & chalk details
  ctx.globalCompositeOperation = 'source-atop';
  const [ocx, ocy] = w2c(CRICKET_CX, CRICKET_CZ, cw, ch);
  const orx = (OVAL_RX / FIELD_W) * cw;
  const ory = (OVAL_RZ / FIELD_D) * ch;

  // Fine organic grass-blade ticks across turf zones (skipped inside pitch/vb/path)
  ctx.save();
  for (let i = 0; i < 6500; i++) {
    const wx = (rng() - 0.5) * (FIELD_W - 0.8);
    const wz = (rng() - 0.5) * (FIELD_D - 0.8);
    if (rectDist(wx, wz, CRICKET_CX, CRICKET_CZ, PITCH_W * 0.52, PITCH_L * 0.52) < 0) continue;
    if (rectDist(wx, wz, VB_CX, VB_CZ, hvl + 0.45, hvw + 0.45) < 0) continue;
    if (Math.abs(wz - 3.56) < 0.72) continue;

    const [gx, gy] = w2c(wx, wz, cw, ch);
    const ang = (rng() - 0.5) * Math.PI;
    const len = 2.4 + rng() * 4.5;
    const tone = rng();
    ctx.strokeStyle =
      tone > 0.7
        ? 'rgba(196, 194, 128, 0.24)'
        : tone > 0.34
          ? 'rgba(116, 140, 64, 0.26)'
          : 'rgba(68, 86, 38, 0.24)';
    ctx.lineWidth = 0.85 + rng() * 0.65;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
    ctx.stroke();

    if (i % 2 === 0) {
      bctx.fillStyle = tone > 0.5 ? 'rgba(182, 182, 182, 0.16)' : 'rgba(82, 82, 82, 0.16)';
      bctx.fillRect(gx, gy, 1.8, 1.8);
    }
  }
  ctx.restore();

  // Subtle pale alkali/dry-dust irregular specks on outer turf (matches igdroneview.png)
  ctx.save();
  for (let i = 0; i < 160; i++) {
    const wx = (rng() - 0.5) * (FIELD_W - 1.4);
    const wz = -13.2 + rng() * 15.2;
    const od = Math.hypot((wx - CRICKET_CX) / OVAL_RX, (wz - CRICKET_CZ) / OVAL_RZ);
    if (od < 0.58 || od > 1.08) continue;
    const [sx, sy] = w2c(wx, wz, cw, ch);
    ctx.fillStyle = rng() > 0.4 ? 'rgba(206, 196, 152, 0.18)' : 'rgba(166, 146, 102, 0.16)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6 + rng() * 20, 4 + rng() * 14, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- SOFT AMBIENT CONTACT SHADOW RIGHT UNDER THE BRAIDED BOUNDARY ROPE ---
  ctx.save();
  ctx.strokeStyle = 'rgba(42, 48, 26, 0.34)';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.ellipse(ocx, ocy, orx, ory, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle hand-poured boundary chalk line peeking beneath the rope
  const boundaryPts: Array<[number, number]> = [];
  const bSegs = 96;
  for (let i = 0; i <= bSegs; i++) {
    const a = (i / bSegs) * Math.PI * 2;
    boundaryPts.push([ocx + Math.cos(a) * orx, ocy + Math.sin(a) * ory]);
  }
  drawChalkPolyline(ctx, boundaryPts, 3.6, 0.62, rng, 0.14, rctx);

  // Dashed 30-yard inner fielding circle (subtle worn chalk)
  const innerSegs = 28;
  for (let i = 0; i < innerSegs; i++) {
    const a0 = (i / innerSegs) * Math.PI * 2;
    const a1 = ((i + 0.48) / innerSegs) * Math.PI * 2;
    const pts: Array<[number, number]> = [];
    for (let s = 0; s <= 4; s++) {
      const a = lerp(a0, a1, s / 4);
      pts.push([ocx + Math.cos(a) * orx * 0.56, ocy + Math.sin(a) * ory * 0.56]);
    }
    drawChalkPolyline(ctx, pts, 3.0, 0.54, rng, 0.06, rctx);
  }

  // --- COMPACTED ALLUVIAL CLAY CRICKET PITCH STRIP (no box hiding it!) ---
  const [pl, pt] = w2c(-PITCH_W * 0.5, CRICKET_CZ - PITCH_L * 0.5, cw, ch);
  const [pr, pb] = w2c(PITCH_W * 0.5, CRICKET_CZ + PITCH_L * 0.5, cw, ch);
  const pw = pr - pl;
  const ph = pb - pt;

  ctx.save();
  // Outer dry-straw & Bihar sandy-loam feathered skirt blending turf onto rolled clay
  const outerSkirt = ctx.createRadialGradient(
    pl + pw * 0.5,
    pt + ph * 0.5,
    Math.min(pw, ph) * 0.36,
    pl + pw * 0.5,
    pt + ph * 0.5,
    Math.max(pw, ph) * 0.62,
  );
  outerSkirt.addColorStop(0, 'rgba(174, 138, 92, 0.58)');
  outerSkirt.addColorStop(0.7, 'rgba(168, 136, 88, 0.36)');
  outerSkirt.addColorStop(1, 'rgba(168, 142, 92, 0.0)');
  ctx.fillStyle = outerSkirt;
  ctx.beginPath();
  ctx.roundRect(pl - 20, pt - 22, pw + 40, ph + 44, 24);
  ctx.fill();

  ctx.fillStyle = 'rgba(166, 128, 84, 0.46)';
  ctx.beginPath();
  ctx.roundRect(pl - 9, pt - 11, pw + 18, ph + 22, 14);
  ctx.fill();

  // Rolled packed warm tan alluvial clay base
  ctx.fillStyle = '#c69a67';
  ctx.beginPath();
  ctx.roundRect(pl, pt, pw, ph, 9);
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(pl, pt, pw, ph, 9);
  ctx.clip();

  // Longitudinal heavy-roller bands (alternating light/compacted sheen along Z)
  for (let i = 0; i < 8; i++) {
    const bw = pw / 8;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(224, 194, 148, 0.24)' : 'rgba(168, 130, 86, 0.16)';
    ctx.fillRect(pl + bw * i, pt, bw + 1, ph);
  }

  // Warm sun-baked tan center corridor grading to richer moist alluvial edges
  const corridorGrad = ctx.createLinearGradient(pl, 0, pr, 0);
  corridorGrad.addColorStop(0, 'rgba(142, 108, 68, 0.32)');
  corridorGrad.addColorStop(0.14, 'rgba(182, 146, 102, 0.24)');
  corridorGrad.addColorStop(0.32, 'rgba(224, 198, 154, 0.34)');
  corridorGrad.addColorStop(0.5, 'rgba(234, 210, 168, 0.44)');
  corridorGrad.addColorStop(0.68, 'rgba(224, 198, 154, 0.34)');
  corridorGrad.addColorStop(0.86, 'rgba(182, 146, 102, 0.24)');
  corridorGrad.addColorStop(1, 'rgba(142, 108, 68, 0.32)');
  ctx.fillStyle = corridorGrad;
  ctx.fillRect(pl, pt, pw, ph);

  // Subtle longitudinal moisture & rolled-soil variation patches
  const moisturePatches: Array<[number, number, number, number, string]> = [
    [-0.36, CRICKET_CZ - 1.4, 26, 76, 'rgba(138, 102, 64, 0.18)'],
    [0.42, CRICKET_CZ + 0.6, 22, 64, 'rgba(134, 98, 60, 0.16)'],
    [0.05, CRICKET_CZ - 0.35, 34, 88, 'rgba(236, 214, 174, 0.18)'], // warm dry center
    [-0.18, CRICKET_CZ + 1.85, 24, 52, 'rgba(144, 108, 68, 0.15)'],
  ];
  for (const [wx, wz, rx, ry, col] of moisturePatches) {
    const [mx, my] = w2c(wx, wz, cw, ch);
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, Math.max(rx, ry));
    mg.addColorStop(0, col);
    mg.addColorStop(1, 'rgba(144, 108, 68, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine compacted-clay silt texture & rolled longitudinal striations
  for (let i = 0; i < 65; i++) {
    const lx = pl + rng() * pw;
    const ly = pt + rng() * ph;
    const len = 18 + rng() * 52;
    ctx.strokeStyle =
      rng() > 0.45 ? 'rgba(232, 208, 168, 0.16)' : 'rgba(138, 104, 66, 0.14)';
    ctx.lineWidth = 0.8 + rng() * 0.9;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + (rng() - 0.5) * 2.5, ly + len);
    ctx.stroke();
  }

  // Subtle alluvial desiccation hairline cracks
  ctx.strokeStyle = 'rgba(116, 84, 50, 0.24)';
  ctx.lineWidth = 1.0;
  for (let i = 0; i < 48; i++) {
    const cx = pl + 6 + rng() * (pw - 12);
    const cy = pt + 12 + rng() * (ph - 24);
    const mx = cx + (rng() - 0.5) * 12;
    const my = cy + (rng() - 0.5) * 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(mx, my);
    ctx.lineTo(mx + (rng() - 0.5) * 10, my + (rng() - 0.5) * 9);
    ctx.stroke();
  }

  // Layered worn bowler landing, good-length rough & batter crease footmarks
  const scuffSpots: Array<[number, number, number, number, number]> = [
    [-0.24, BOWLER_STUMP_Z + 0.52, 16, 28, 0.42], // bowler front-foot landing left
    [0.24, BOWLER_STUMP_Z + 0.58, 16, 30, 0.4],   // bowler landing right
    [-0.18, BOWLER_STUMP_Z + 0.95, 11, 20, 0.3],  // bowler follow-through
    [0.14, BOWLER_STUMP_Z + 1.24, 12, 22, 0.28],
    [0.06, STRIKER_STUMP_Z - 1.52, 21, 28, 0.38], // good-length bounce rough
    [-0.16, STRIKER_STUMP_Z - 1.15, 15, 22, 0.28],
    [0.15, STRIKER_STUMP_Z - 0.56, 15, 22, 0.38], // batter off-side stance rut
    [-0.15, STRIKER_STUMP_Z - 0.56, 14, 20, 0.34],// batter leg-side stance rut
    [0.02, STRIKER_STUMP_Z - 0.44, 10, 12, 0.3],  // batter guard bat-tap mark
    [0.0, BOWLER_STUMP_Z, 18, 13, 0.32],
    [0.0, STRIKER_STUMP_Z, 18, 13, 0.32],
  ];
  for (const [wx, wz, rx, ry, a] of scuffSpots) {
    const [sx, sy] = w2c(wx, wz, cw, ch);
    const rot = (rng() - 0.5) * 0.35;
    // Slight lighter kicked-up sandy-silt dust rim around rut
    const rimGrad = ctx.createRadialGradient(sx, sy, Math.min(rx, ry) * 0.45, sx, sy, Math.max(rx, ry) * 1.22);
    rimGrad.addColorStop(0, 'rgba(218, 190, 146, 0.0)');
    rimGrad.addColorStop(0.65, `rgba(218, 190, 146, ${(a * 0.45).toFixed(3)})`);
    rimGrad.addColorStop(1, 'rgba(218, 190, 146, 0.0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx * 1.22, ry * 1.22, rot, 0, Math.PI * 2);
    ctx.fill();

    // Darker compacted footmark trough
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, Math.max(rx, ry));
    sg.addColorStop(0, `rgba(108, 76, 44, ${a})`);
    sg.addColorStop(0.62, `rgba(128, 92, 54, ${(a * 0.55).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(128, 92, 54, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();

    // Fine cleat / boot scrape scratches inside the mark
    ctx.strokeStyle = `rgba(92, 62, 34, ${(a * 0.45).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    for (let s = 0; s < 3; s++) {
      const ox = (rng() - 0.5) * rx * 0.8;
      const oy = (rng() - 0.5) * ry * 0.6;
      ctx.beginPath();
      ctx.moveTo(sx + ox, sy + oy - 4);
      ctx.lineTo(sx + ox + (rng() - 0.5) * 3, sy + oy + 5);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Rolled packed-dirt pitch stays matte (~0.925 roughness) with subtle scuffed dust variation
  rctx.save();
  rctx.fillStyle = 'rgb(234, 234, 234)';
  rctx.beginPath();
  rctx.roundRect(pl + 4, pt + 4, pw - 8, ph - 8, 8);
  rctx.fill();
  for (const [wx, wz, rx, ry] of scuffSpots) {
    const [sx, sy] = w2c(wx, wz, cw, ch);
    const rg = rctx.createRadialGradient(sx, sy, 2, sx, sy, Math.max(rx, ry));
    rg.addColorStop(0, 'rgba(249, 249, 249, 0.82)');
    rg.addColorStop(1, 'rgba(249, 249, 249, 0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    rctx.fill();
  }
  rctx.restore();

  bctx.save();
  bctx.fillStyle = 'rgba(132, 132, 132, 0.58)';
  bctx.beginPath();
  bctx.roundRect(pl + 4, pt + 4, pw - 8, ph - 8, 8);
  bctx.fill();
  for (const [wx, wz, rx, ry] of scuffSpots) {
    const [sx, sy] = w2c(wx, wz, cw, ch);
    const bg = bctx.createRadialGradient(sx, sy, 2, sx, sy, Math.max(rx, ry));
    bg.addColorStop(0, 'rgba(78, 78, 78, 0.55)');
    bg.addColorStop(1, 'rgba(132, 132, 132, 0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
  }
  bctx.restore();

  // Crisp hand-chalked bowling, popping & return creases (fully readable!)
  for (const [sz, cz] of [
    [BOWLER_STUMP_Z, BOWLER_CREASE_Z],
    [STRIKER_STUMP_Z, STRIKER_CREASE_Z],
  ] as const) {
    drawChalkLine(ctx, rctx, -0.72, sz, 0.72, sz, cw, ch, 3.6, 0.92, rng, 0.04);                 // bowling crease
    drawChalkLine(ctx, rctx, -0.98, cz, 0.98, cz, cw, ch, 4.0, 0.95, rng, 0.03);                 // popping crease
    drawChalkLine(ctx, rctx, -0.72, sz - 0.25, -0.72, sz + 0.52, cw, ch, 3.3, 0.88, rng, 0.04); // left return
    drawChalkLine(ctx, rctx, 0.72, sz - 0.25, 0.72, sz + 0.52, cw, ch, 3.3, 0.88, rng, 0.04);   // right return
  }

  // --- VOLLEYBALL COURT SUBTLE CHALK LINES & SOFT NET AO ---
  // Soft shadow strip right beneath the net centerline
  const [nx0, ny0] = w2c(0, VB_CZ - VB_POST_Z, cw, ch);
  const [nx1, ny1] = w2c(0, VB_CZ + VB_POST_Z, cw, ch);
  ctx.save();
  ctx.strokeStyle = 'rgba(66, 52, 34, 0.22)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(nx0, ny0);
  ctx.lineTo(nx1, ny1);
  ctx.stroke();
  ctx.restore();

  drawChalkLine(ctx, rctx, -hvl, VB_CZ - hvw, hvl, VB_CZ - hvw, cw, ch, 4.0, 0.64, rng, 0.11); // north sideline
  drawChalkLine(ctx, rctx, -hvl, VB_CZ + hvw, hvl, VB_CZ + hvw, cw, ch, 4.0, 0.64, rng, 0.11); // south sideline
  drawChalkLine(ctx, rctx, -hvl, VB_CZ - hvw, -hvl, VB_CZ + hvw, cw, ch, 4.0, 0.64, rng, 0.12); // west baseline
  drawChalkLine(ctx, rctx, hvl, VB_CZ - hvw, hvl, VB_CZ + hvw, cw, ch, 4.0, 0.64, rng, 0.12);   // east baseline
  drawChalkLine(ctx, rctx, 0, VB_CZ - hvw, 0, VB_CZ + hvw, cw, ch, 3.4, 0.54, rng, 0.16);       // center line
  drawChalkLine(ctx, rctx, -1.85, VB_CZ - hvw, -1.85, VB_CZ + hvw, cw, ch, 2.9, 0.52, rng, 0.14); // west attack
  drawChalkLine(ctx, rctx, 1.85, VB_CZ - hvw, 1.85, VB_CZ + hvw, cw, ch, 2.9, 0.52, rng, 0.14);   // east attack

  // Fine mineral soil/sand pebbles across footpaths, pitch, and volleyball court
  for (let i = 0; i < 4200; i++) {
    const gx = rng() * cw;
    const gy = rng() * ch;
    const r = 0.9 + rng() * 1.6;
    const light = rng() > 0.48;
    ctx.fillStyle = light ? 'rgba(238, 224, 192, 0.14)' : 'rgba(56, 48, 30, 0.13)';
    ctx.fillRect(gx, gy, r, r);
    bctx.fillStyle = light ? 'rgba(204, 204, 204, 0.24)' : 'rgba(58, 58, 58, 0.24)';
    bctx.fillRect(gx, gy, r, r);
  }

  ctx.globalCompositeOperation = 'source-over';

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bc);
  bump.anisotropy = 4;
  bump.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.anisotropy = 4;
  roughness.needsUpdate = true;

  return { map, bump, roughness };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(18, 22, 12, 0.94)');
  g.addColorStop(0.32, 'rgba(22, 26, 14, 0.62)');
  g.addColorStop(0.68, 'rgba(26, 30, 16, 0.20)');
  g.addColorStop(1, 'rgba(26, 30, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createRopeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 32);
  ctx.fillStyle = '#ddd3bc';
  ctx.fillRect(0, 0, 128, 32);
  ctx.strokeStyle = 'rgba(148, 134, 108, 0.55)';
  ctx.lineWidth = 4;
  for (let x = -32; x < 160; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 32);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(246, 240, 226, 0.45)';
  ctx.lineWidth = 2;
  for (let x = -28; x < 160; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 32);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 1);
  tex.needsUpdate = true;
  return tex;
}

function createScoreboardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#183638';
  ctx.fillRect(0, 0, 256, 128);
  // Subtle wood-board horizontal streaks
  ctx.fillStyle = 'rgba(255, 244, 218, 0.04)';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 256, 7);
  }
  ctx.strokeStyle = '#e6dac0';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#e6b858';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GEC SHEIKHPURA XI', 128, 28);

  ctx.fillStyle = '#f2ecdc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('142 / 4', 82, 74);
  ctx.font = 'bold 22px monospace';
  ctx.fillText('OV 18.2', 194, 68);

  ctx.fillStyle = '#a8c8be';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('TARGET 156   LAST 4 · 6 · 1', 128, 106);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNetTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 96);
  ctx.clearRect(0, 0, 256, 96);
  ctx.strokeStyle = 'rgba(228, 220, 202, 0.86)';
  ctx.lineWidth = 2.0;
  for (let x = 0; x <= 256; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, 90);
    ctx.stroke();
  }
  for (let y = 10; y <= 90; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ece5d4';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillStyle = '#1f5e62';
  ctx.fillRect(0, 2, 256, 2);
  ctx.fillStyle = '#d8ceba';
  ctx.fillRect(0, 88, 256, 5);
  ctx.fillStyle = '#b93f32';
  ctx.fillRect(16, 0, 4, 92);
  ctx.fillRect(236, 0, 4, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVolleyballTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 64);
  ctx.fillStyle = '#ebe4d2';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#205f64';
  ctx.fillRect(0, 0, 42, 32);
  ctx.fillRect(64, 32, 42, 32);
  ctx.fillStyle = '#d99632';
  ctx.fillRect(42, 18, 26, 28);
  // Subtle panel seams
  ctx.strokeStyle = 'rgba(42, 36, 28, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(42, 64);
  ctx.moveTo(68, 0);
  ctx.lineTo(68, 64);
  ctx.moveTo(0, 32);
  ctx.lineTo(128, 32);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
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

class StaticBatcher {
  private buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean; renderOrder: number }
  >();

  add(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrix?: THREE.Matrix4,
    cast = true,
    receive = true,
    renderOrder = 0,
  ): void {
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
      b = { geos: [], cast, receive, renderOrder };
      this.buckets.set(mat, b);
    }
    b.geos.push(g);
    geo.dispose();
  }

  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
    cast = true,
    receive = true,
  ): void {
    this.add(new THREE.BoxGeometry(w, h, d), mat, mat4(x, y, z, rx, ry, rz), cast, receive);
  }

  cyl(
    rt: number,
    rb: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    ry = 0,
    rz = 0,
    cast = true,
    receive = true,
  ): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, segs), mat, mat4(x, y, z, rx, ry, rz), cast, receive);
  }

  shadow(
    x: number,
    z: number,
    w: number,
    d: number,
    mat: THREE.Material,
    rotY = 0,
    y = GROUND_TOP_Y + 0.008,
  ): void {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI * 0.5);
    this.add(geo, mat, mat4(x, y, z, 0, rotY, 0), false, false, 2);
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
        if (b.renderOrder !== 0) m.renderOrder = b.renderOrder;
        parent.add(m);
      }
      if (b.geos.length > 1) {
        for (const g of b.geos) g.dispose();
      }
    }
    this.buckets.clear();
  }
}

interface MiniMats {
  skin: THREE.Material;
  hair: THREE.Material;
  dark: THREE.Material;
  ivory: THREE.Material;
  teal: THREE.Material;
  saffron: THREE.Material;
  vermilion: THREE.Material;
  wood: THREE.Material;
  helmet: THREE.Material;
  contactShadow: THREE.Material;
  airShadow: THREE.Material;
}

function addCricketerStatic(
  b: StaticBatcher,
  m: MiniMats,
  x: number,
  z: number,
  rotY: number,
  jersey: THREE.Material,
  trousers: THREE.Material,
  role: 'fielder' | 'keeper' | 'umpire' | 'nonstriker' | 'spectator',
  scale = 1,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + (lx * c + lz * s) * scale,
    ly * scale,
    z + (-lx * s + lz * c) * scale,
  ];

  const isSeated = role === 'spectator';
  const crouch = role === 'keeper' ? -0.18 : isSeated ? -0.22 : 0;
  const hasPads = role === 'keeper' || role === 'nonstriker';

  // Grounded contact shadow directly beneath feet / bench seat
  const shSize = (isSeated ? 0.72 : role === 'keeper' ? 0.84 : 0.78) * scale;
  b.shadow(x, z, shSize, shSize * 0.9, m.contactShadow, rotY);

  // Legs + optional cricket pads
  for (const side of [-1, 1]) {
    const lzOff = isSeated ? 0.14 : 0;
    const [fx, fy, fz] = wp(side * 0.12, 0.06, lzOff);
    b.box(0.095 * scale, 0.08 * scale, 0.18 * scale, fx, fy, fz, m.dark, 0, rotY);
    const [lx, ly, lz] = wp(side * 0.12, 0.32 + crouch * 0.45, lzOff * 0.5);
    b.cyl(0.062 * scale, 0.052 * scale, (0.48 + crouch * 0.5) * scale, 6, lx, ly, lz, trousers, isSeated ? 0.7 : 0, rotY);
    if (hasPads) {
      const [pdx, pdy, pdz] = wp(side * 0.12, 0.28 + crouch * 0.4, 0.065);
      b.box(0.115 * scale, 0.38 * scale, 0.065 * scale, pdx, pdy, pdz, m.ivory, 0, rotY);
    }
  }
  // Pelvis & torso
  const [px, py, pz] = wp(0, 0.6 + crouch, 0);
  b.box(0.32 * scale, 0.2 * scale, 0.2 * scale, px, py, pz, trousers, 0, rotY);
  const [tx, ty, tz] = wp(0, 0.91 + crouch, role === 'keeper' ? 0.06 : 0);
  b.box(0.34 * scale, 0.42 * scale, 0.21 * scale, tx, ty, tz, jersey, role === 'keeper' ? 0.24 : 0, rotY);

  // Head + helmet/hat/hair
  const [hx, hy, hz] = wp(0, 1.26 + crouch, role === 'keeper' ? 0.12 : 0);
  b.add(new THREE.SphereGeometry(0.12 * scale, 8, 6), m.skin, mat4(hx, hy, hz));
  if (role === 'nonstriker') {
    const [hmx, hmy, hmz] = wp(0, 1.3 + crouch, -0.01);
    b.add(new THREE.SphereGeometry(0.132 * scale, 8, 6), m.helmet, mat4(hmx, hmy, hmz));
  } else if (role === 'umpire') {
    const [bmx, bmy, bmz] = wp(0, 1.33, 0);
    b.cyl(0.24 * scale, 0.26 * scale, 0.035 * scale, 10, bmx, bmy, bmz, m.ivory);
    b.cyl(0.11 * scale, 0.13 * scale, 0.11 * scale, 8, bmx, bmy + 0.06 * scale, bmz, m.ivory);
  } else {
    const [hrx, hry, hrz] = wp(0, 1.31 + crouch, role === 'keeper' ? 0.1 : -0.01);
    b.add(new THREE.SphereGeometry(0.118 * scale, 7, 5), m.hair, mat4(hrx, hry, hrz));
  }

  // Arms
  for (const side of [-1, 1]) {
    const [ax, ay, az] = wp(side * 0.2, role === 'keeper' ? 0.8 + crouch : 0.89 + crouch, role === 'keeper' ? 0.2 : 0.03);
    b.cyl(
      0.04 * scale,
      0.046 * scale,
      0.32 * scale,
      5,
      ax,
      ay,
      az,
      m.skin,
      role === 'keeper' ? 1.1 : role === 'fielder' ? 0.35 : 0.1,
      rotY,
      side * 0.15,
    );
  }
  // Non-striker bat
  if (role === 'nonstriker') {
    const [bx, by, bz] = wp(0.24, 0.44, 0.08);
    b.box(0.095 * scale, 0.48 * scale, 0.04 * scale, bx, by, bz, m.wood, 0.05, rotY, -0.08);
    const [bhx, bhy, bhz] = wp(0.25, 0.72, 0.09);
    b.cyl(0.02 * scale, 0.02 * scale, 0.24 * scale, 5, bhx, bhy, bhz, m.dark, 0.05, rotY, -0.08);
  }
}

function addVolleyballPlayer(
  b: StaticBatcher,
  m: MiniMats,
  x: number,
  z: number,
  rotY: number,
  jersey: THREE.Material,
  pose: 'ready' | 'spike' | 'block',
  jumpY = 0,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const wp = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * c + lz * s,
    ly + jumpY,
    z - lx * s + lz * c,
  ];
  const crouch = pose === 'ready' ? -0.12 : 0;

  // Grounded contact shadow (wider & softer when jumping!)
  if (jumpY > 0.02) {
    const spread = 0.88 + jumpY * 1.45;
    b.shadow(x, z, spread, spread * 0.92, m.airShadow, rotY);
  } else {
    b.shadow(x, z, 0.82, 0.76, m.contactShadow, rotY);
  }

  for (const side of [-1, 1]) {
    const [fx, fy, fz] = wp(side * 0.12, 0.06, 0);
    b.box(0.095, 0.08, 0.17, fx, fy, fz, m.dark, 0, rotY);
    const [lx, ly, lz] = wp(side * 0.12, 0.3 + crouch * 0.5, 0);
    b.cyl(0.058, 0.048, 0.44 + crouch * 0.5, 5, lx, ly, lz, m.skin, 0, rotY);
  }
  const [px, py, pz] = wp(0, 0.56 + crouch, 0);
  b.box(0.3, 0.2, 0.19, px, py, pz, m.dark, 0, rotY);
  const [tx, ty, tz] = wp(0, 0.86 + crouch, 0);
  b.box(0.32, 0.4, 0.2, tx, ty, tz, jersey, pose === 'ready' ? 0.2 : -0.1, rotY);
  const [hx, hy, hz] = wp(0, 1.2 + crouch, pose === 'ready' ? 0.06 : 0);
  b.add(new THREE.SphereGeometry(0.115, 7, 6), m.skin, mat4(hx, hy, hz));
  b.add(new THREE.SphereGeometry(0.112, 7, 5), m.hair, mat4(hx, hy + 0.04, hz - 0.01));

  for (const side of [-1, 1]) {
    const raised = pose === 'spike' || pose === 'block';
    const [ax, ay, az] = wp(side * 0.18, raised ? 1.18 : 0.82 + crouch, raised ? 0.06 : 0.18);
    b.cyl(0.04, 0.044, 0.36, 5, ax, ay, az, m.skin, raised ? -0.18 : 1.05, rotY, side * (raised ? -0.12 : 0.32));
  }
}

function addWickets(b: StaticBatcher, wood: THREE.Material, contactShadow: THREE.Material, x: number, z: number): void {
  b.shadow(x, z, 0.56, 0.28, contactShadow);
  for (const ox of [-0.14, 0, 0.14]) {
    b.cyl(0.022, 0.024, 0.64, 6, x + ox, 0.32, z, wood);
  }
  b.cyl(0.014, 0.014, 0.135, 5, x - 0.07, 0.652, z, wood, 0, 0, Math.PI * 0.5);
  b.cyl(0.014, 0.014, 0.135, 5, x + 0.07, 0.652, z, wood, 0, 0, Math.PI * 0.5);
}

/**
 * Rebuilt GEC Sheikhpura sports plot (16 x 28):
 * - Northern 16x17: unmistakable miniature CRICKET OVAL centered at (0, 0, -5.5) with
 *   pitch along Z, patchy Bihar maidan turf, chalk oval boundary + dusty braided rope,
 *   stumps & bails, helmeted/padded batters, running bowler, keeper, umpire, fielders,
 *   scoreboard, kit, spectators, grounded contact shadows, and animated looping delivery
 *   -> bat swing -> lofted red ball with soft shadow.
 * - Southern z=4.2..13.8: separate warm sandy-loam VOLLEYBALL court (no overlap) with net,
 *   posts, 6 players with contact shadows, and animated volleying ball + soft shadow.
 */
export function buildField(parent: THREE.Group): (time: number) => void {
  const root = new THREE.Group();
  root.name = 'gec-cricket-and-volleyball-field';
  parent.add(root);

  const { map: groundMap, bump: groundBump, roughness: groundRough } = createGroundTextures();
  const contactTex = createContactShadowTexture();
  const ropeTex = createRopeTexture();
  const scoreTex = createScoreboardTexture();
  const netTex = createNetTexture();
  const vbBallTex = createVolleyballTexture();

  // Ground material: matte roughness map + organic alpha feathering into campus lawn
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundMap,
    bumpMap: groundBump,
    bumpScale: 0.036,
    roughnessMap: groundRough,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    map: ropeTex,
    roughness: 0.92,
    metalness: 0.0,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeae3d2, roughness: 0.86, metalness: 0.0 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x20666b, roughness: 0.86, metalness: 0.0 });
  const tealDarkMat = new THREE.MeshStandardMaterial({ color: 0x164448, roughness: 0.42, metalness: 0.12 });
  const steelPostMat = new THREE.MeshStandardMaterial({ color: 0x19494e, roughness: 0.36, metalness: 0.62 });
  const steelHardwareMat = new THREE.MeshStandardMaterial({ color: 0x2c343a, roughness: 0.38, metalness: 0.68 });
  const kitBagMat = new THREE.MeshStandardMaterial({ color: 0x18464a, roughness: 0.86, metalness: 0.02 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x17484c, roughness: 0.38, metalness: 0.08 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xd97324, roughness: 0.86, metalness: 0.0 });
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xba362c, roughness: 0.84, metalness: 0.0 });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xebe2ce, roughness: 0.88, metalness: 0.0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.88, metalness: 0.0 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc29258, roughness: 0.82, metalness: 0.0 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa46642, roughness: 0.72, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x201819, roughness: 0.82, metalness: 0.0 });
  const scoreMat = new THREE.MeshStandardMaterial({ map: scoreTex, roughness: 0.78, metalness: 0.0 });
  const redBallMat = new THREE.MeshStandardMaterial({ color: 0xb81d1c, roughness: 0.34, metalness: 0.04 });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const airShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const ballShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const vbShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const bowlerShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x8ea052,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mini: MiniMats = {
    skin: skinMat,
    hair: hairMat,
    dark: darkMat,
    ivory: ivoryMat,
    teal: tealMat,
    saffron: saffronMat,
    vermilion: vermilionMat,
    wood: woodMat,
    helmet: helmetMat,
    contactShadow: contactShadowMat,
    airShadow: airShadowMat,
  };

  // 1. Alpha-feathered 16x28 ground surface matching original top height (y = 0.03)
  const groundGeo = new THREE.PlaneGeometry(FIELD_W, FIELD_D);
  groundGeo.rotateX(-Math.PI * 0.5);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.name = 'field-ground';
  groundMesh.position.y = GROUND_TOP_Y;
  groundMesh.receiveShadow = true;
  groundMesh.castShadow = false;
  groundMesh.renderOrder = 1;
  root.add(groundMesh);

  const b = new StaticBatcher();

  // 2. Braided dusty linen oval boundary rope resting directly on the chalk boundary line
  const ropePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    ropePts.push(new THREE.Vector3(CRICKET_CX + Math.cos(a) * OVAL_RX, GROUND_TOP_Y + 0.032, CRICKET_CZ + Math.sin(a) * OVAL_RZ));
  }
  const ropeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts, true), 72, 0.036, 6, true);
  b.add(ropeGeo, ropeMat, undefined, true, true);

  // Boundary marker flags (alternating vermilion & saffron) around oval
  const flagCount = 10;
  for (let i = 0; i < flagCount; i++) {
    const a = (i / flagCount) * Math.PI * 2 + 0.15;
    const fx = CRICKET_CX + Math.cos(a) * (OVAL_RX + 0.22);
    const fz = CRICKET_CZ + Math.sin(a) * (OVAL_RZ + 0.22);
    b.shadow(fx, fz, 0.24, 0.24, contactShadowMat);
    b.cyl(0.018, 0.018, 0.56, 5, fx, 0.28, fz, whiteMat);
    b.box(0.24, 0.15, 0.02, fx + 0.12, 0.48, fz, i % 2 === 0 ? vermilionMat : saffronMat);
  }

  // 3. Two sets of 3 wooden stumps + bails along Z
  addWickets(b, woodMat, contactShadowMat, CRICKET_CX, BOWLER_STUMP_Z);
  addWickets(b, woodMat, contactShadowMat, CRICKET_CX, STRIKER_STUMP_Z);

  // 4. Static Cricketers: Non-striker, Keeper, Umpire & 6 Dispersed Fielders
  addCricketerStatic(b, mini, -0.72, BOWLER_CREASE_Z + 0.15, 0, ivoryMat, ivoryMat, 'nonstriker', 0.96);
  addCricketerStatic(b, mini, 0.0, STRIKER_STUMP_Z + 1.15, Math.PI, tealMat, darkMat, 'keeper', 0.96);
  addCricketerStatic(b, mini, -0.35, BOWLER_STUMP_Z - 1.1, 0.08, ivoryMat, darkMat, 'umpire', 0.98);

  const fielders: Array<[number, number, number]> = [
    [-2.8, -5.8, 1.35], // square leg
    [3.1, -6.2, -1.25], // cover / point
    [-2.5, -9.2, 0.72], // mid-on
    [2.7, -9.4, -0.68], // mid-off
    [4.9, -2.9, -2.4], // deep extra cover / long-off
    [-4.7, -2.6, 2.3], // fine leg / long-on
  ];
  for (const [fx, fz, fry] of fielders) {
    addCricketerStatic(b, mini, fx, fz, fry, tealMat, darkMat, 'fielder', 0.94);
  }

  // 5. Small Manual Wooden Scoreboard at North-East Boundary Edge
  const sbX = 6.2;
  const sbZ = -11.45;
  const sbRot = -0.68;
  const sbC = Math.cos(sbRot);
  const sbS = Math.sin(sbRot);
  const sbp = (lx: number, ly: number, lz: number): [number, number, number] => [
    sbX + lx * sbC + lz * sbS,
    ly,
    sbZ - lx * sbS + lz * sbC,
  ];
  b.shadow(sbX, sbZ, 2.55, 0.85, contactShadowMat, sbRot);
  for (const sx of [-0.95, 0.95]) {
    const [px, py, pz] = sbp(sx, 0.98, 0);
    b.cyl(0.055, 0.065, 1.96, 6, px, py, pz, woodMat);
  }
  b.box(2.25, 1.18, 0.14, ...sbp(0, 1.48, 0), tealDarkMat, 0, sbRot);
  b.box(2.08, 1.02, 0.04, ...sbp(0, 1.48, 0.08), scoreMat, 0, sbRot);
  b.box(2.42, 0.08, 0.36, ...sbp(0, 2.1, 0.05), vermilionMat, 0, sbRot);

  // 6. Spectators, Kit Bag & Spare Leaning Bats at Cricket Boundary Edge
  b.shadow(-6.95, -10.8, 0.92, 2.35, contactShadowMat, 0.58);
  b.box(0.52, 0.09, 2.1, -6.95, 0.42, -10.8, woodMat, 0, 0.58);
  b.box(0.42, 0.38, 0.14, -7.22, 0.19, -11.42, ivoryMat, 0, 0.58);
  b.box(0.42, 0.38, 0.14, -6.68, 0.19, -10.18, ivoryMat, 0, 0.58);
  addCricketerStatic(b, mini, -6.78, -10.9, 1.05, saffronMat, darkMat, 'spectator', 0.9);
  addCricketerStatic(b, mini, -6.48, -10.25, 1.08, vermilionMat, darkMat, 'spectator', 0.9);
  addCricketerStatic(b, mini, -5.85, -12.35, 0.65, tealMat, ivoryMat, 'fielder', 0.9); // standing spectator

  // Cricket kit bag & leaning willow bats near south-west boundary edge
  b.shadow(-6.45, -1.78, 1.45, 0.95, contactShadowMat, 0.42);
  b.box(0.95, 0.36, 0.42, -6.55, 0.2, -1.75, kitBagMat, 0, 0.42);
  b.box(0.28, 0.34, 0.36, -6.12, 0.19, -1.94, vermilionMat, 0, 0.42);
  b.box(0.1, 0.54, 0.04, -6.78, 0.275, -1.48, woodMat, 0.24, 0.4, -0.35);
  b.cyl(0.02, 0.02, 0.24, 5, -6.66, 0.595, -1.4, darkMat, 0.24, 0.4, -0.35);
  b.add(new THREE.SphereGeometry(0.125, 7, 6), ivoryMat, mat4(-6.35, 0.46, -1.72)); // spare helmet

  // --- SOUTHERN VOLLEYBALL COURT (z=4.2..13.8, NO overlap with cricket) ---
  for (const sz of [-1, 1]) {
    const pz = VB_CZ + sz * VB_POST_Z;
    b.shadow(0, pz, 0.78, 0.78, contactShadowMat);

    // Concrete mortar collar pad + crisp steel ground sleeve with flanged rim & lock pin
    b.cyl(0.24, 0.28, 0.09, 12, 0, 0.045, pz, ivoryMat);
    b.cyl(0.082, 0.086, 0.26, 10, 0, 0.16, pz, steelHardwareMat);
    b.cyl(0.104, 0.104, 0.028, 10, 0, 0.285, pz, steelHardwareMat);
    b.cyl(0.012, 0.012, 0.08, 6, 0.085, 0.21, pz, steelHardwareMat, 0, 0, Math.PI * 0.5);

    // Main tubular steel post rising cleanly out of sleeve
    b.cyl(0.056, 0.062, 2.18, 12, 0, 1.22, pz, steelPostMat);
    // Subtle height-band clamp rings matching net top (y=2.09), bottom (y=1.23) & guy collar (y=2.22)
    b.cyl(0.072, 0.072, 0.048, 10, 0, 2.09, pz, steelHardwareMat);
    b.cyl(0.072, 0.072, 0.044, 10, 0, 1.23, pz, steelHardwareMat);
    b.cyl(0.068, 0.068, 0.036, 10, 0, 2.22, pz, steelHardwareMat);

    // Top flanged cap & dome
    b.cyl(0.072, 0.078, 0.05, 10, 0, 2.315, pz, steelHardwareMat);
    b.add(new THREE.SphereGeometry(0.062, 10, 6), steelHardwareMat, mat4(0, 2.34, pz));

    // Inner-facing pulley bracket & grooved sheave wheel for the top tension cable
    b.box(0.046, 0.085, 0.13, 0, 2.15, pz - sz * 0.065, steelHardwareMat);
    b.cyl(0.052, 0.052, 0.028, 12, 0, 2.14, pz - sz * 0.105, steelHardwareMat, 0, 0, Math.PI * 0.5);
    b.cyl(0.014, 0.014, 0.06, 6, 0, 2.14, pz - sz * 0.105, darkMat, 0, 0, Math.PI * 0.5);

    // Tension crank / ratchet winch mounted on outer face of post
    b.box(0.085, 0.17, 0.075, 0, 1.05, pz + sz * 0.082, steelHardwareMat);
    b.cyl(0.048, 0.048, 0.088, 10, 0, 1.05, pz + sz * 0.125, steelHardwareMat, 0, 0, Math.PI * 0.5);
    b.cyl(0.064, 0.064, 0.014, 10, -0.044, 1.05, pz + sz * 0.125, darkMat, 0, 0, Math.PI * 0.5);
    b.cyl(0.064, 0.064, 0.014, 10, 0.044, 1.05, pz + sz * 0.125, darkMat, 0, 0, Math.PI * 0.5);
    // Winch crank arm & grip handle
    b.box(0.022, 0.022, 0.135, 0.068, 1.07, pz + sz * 0.165, steelHardwareMat, 0.35 * sz, 0, 0);
    b.cyl(0.016, 0.016, 0.09, 6, 0.105, 1.11, pz + sz * 0.22, darkMat, 0, 0, Math.PI * 0.5);
    // Vertical tension strap from winch drum up to the top cap/pulley collar
    b.cyl(0.009, 0.009, 1.1, 5, 0, 1.6, pz + sz * 0.105, steelHardwareMat);

    // Grounded guy-wire stakes with angled T-bars & turnbuckles
    for (const sx of [-1, 1]) {
      const ax = sx * 0.62;
      const az = pz + sz * 0.72;
      b.shadow(ax, az, 0.24, 0.24, contactShadowMat);
      const tiltX = -sz * 0.28;
      const tiltZ = sx * 0.24;
      b.cyl(0.018, 0.014, 0.22, 6, ax, 0.09, az, steelHardwareMat, tiltX, 0, tiltZ);
      b.box(0.075, 0.022, 0.022, ax, 0.16, az, steelHardwareMat, tiltX, 0, tiltZ);

      const anchor = new THREE.Vector3(ax, 0.07, az);
      const top = new THREE.Vector3(0, 2.22, pz);
      b.add(
        new THREE.TubeGeometry(new THREE.LineCurve3(anchor, top), 1, 0.01, 4, false),
        steelHardwareMat,
        undefined,
        false,
        false,
      );
      // Turnbuckle tensioner sleeve along lower third of guy-wire
      const tbPos = anchor.clone().lerp(top, 0.24);
      const tbDir = top.clone().sub(anchor).normalize();
      const tbQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tbDir);
      b.add(
        new THREE.CylinderGeometry(0.019, 0.019, 0.16, 6),
        steelHardwareMat,
        new THREE.Matrix4().compose(tbPos, tbQuat, new THREE.Vector3(1, 1, 1)),
        false,
        false,
      );
    }
  }

  // Taut steel top & bottom net cables following the exact net sag profile
  const cablePtsTop: THREE.Vector3[] = [];
  const cablePtsBot: THREE.Vector3[] = [];
  const cableSegs = 20;
  for (let i = 0; i <= cableSegs; i++) {
    const u = i / cableSegs;
    const cz = THREE.MathUtils.lerp(VB_CZ - VB_POST_Z, VB_CZ + VB_POST_Z, u);
    const sag = 0.11 * 4 * u * (1 - u);
    cablePtsTop.push(new THREE.Vector3(0, 2.09 - sag, cz));
    cablePtsBot.push(new THREE.Vector3(0, 1.23 - sag, cz));
  }
  b.add(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePtsTop), 24, 0.012, 5, false),
    steelHardwareMat,
    undefined,
    true,
    false,
  );
  b.add(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePtsBot), 24, 0.009, 5, false),
    steelHardwareMat,
    undefined,
    false,
    false,
  );

  // Red-and-white banded antenna rods along north & south sidelines
  const vbHalfW = VB_W * 0.5;
  for (const sz of [-1, 1]) {
    const az = VB_CZ + sz * vbHalfW;
    const uSide = (VB_POST_Z + sz * vbHalfW) / (VB_POST_Z * 2);
    const sagSide = 0.11 * 4 * uSide * (1 - uSide);
    const antBotY = 1.23 - sagSide;
    const antTopY = 2.09 - sagSide + 0.68;
    const stripeCount = 15;
    const segH = (antTopY - antBotY) / stripeCount;
    for (let s = 0; s < stripeCount; s++) {
      const sy = antBotY + (s + 0.5) * segH;
      b.cyl(0.011, 0.011, segH + 0.002, 6, 0.025, sy, az, s % 2 === 0 ? whiteMat : vermilionMat);
    }
    // Pocket sleeve clamps at top & bottom of net tape
    b.box(0.04, 0.075, 0.042, 0.012, 2.09 - sagSide - 0.02, az, whiteMat);
    b.box(0.04, 0.06, 0.042, 0.012, 1.23 - sagSide + 0.02, az, whiteMat);
  }
  // 6 Volleyball players (Team A -X teal, Team B +X saffron)
  addVolleyballPlayer(b, mini, -1.35, VB_CZ + 0.6, Math.PI * 0.5, tealMat, 'spike', 0.24);
  addVolleyballPlayer(b, mini, -3.95, VB_CZ - 1.5, Math.PI * 0.5 + 0.18, tealMat, 'ready');
  addVolleyballPlayer(b, mini, -3.85, VB_CZ + 1.65, Math.PI * 0.5 - 0.16, tealMat, 'ready');
  addVolleyballPlayer(b, mini, 1.32, VB_CZ + 0.48, -Math.PI * 0.5, saffronMat, 'block', 0.18);
  addVolleyballPlayer(b, mini, 3.9, VB_CZ - 1.4, -Math.PI * 0.5 - 0.16, saffronMat, 'ready');
  addVolleyballPlayer(b, mini, 3.98, VB_CZ + 1.55, -Math.PI * 0.5 + 0.18, saffronMat, 'ready');

  b.flush(root, 'field-static');

  // --- 7. Animated Striker Batter (steps & swings willow bat cleanly!) ---
  const striker = new THREE.Group();
  striker.name = 'cricket-striker';
  striker.position.set(0.06, 0, STRIKER_START_Z);
  striker.rotation.y = Math.PI; // facing north (-Z) toward bowler
  root.add(striker);

  const strikerShadowGeo = new THREE.PlaneGeometry(0.84, 0.78);
  strikerShadowGeo.rotateX(-Math.PI * 0.5);
  const strikerShadow = new THREE.Mesh(strikerShadowGeo, contactShadowMat);
  strikerShadow.name = 'cricket-striker-shadow';
  strikerShadow.position.y = GROUND_TOP_Y + 0.01;
  strikerShadow.renderOrder = 3;
  root.add(strikerShadow);

  const sbBatch = new StaticBatcher();
  for (const side of [-1, 1]) {
    sbBatch.box(0.1, 0.08, 0.19, side * 0.13, 0.05, 0, darkMat);
    sbBatch.cyl(0.064, 0.054, 0.5, 6, side * 0.13, 0.3, 0, ivoryMat);
    sbBatch.box(0.125, 0.42, 0.075, side * 0.13, 0.28, 0.07, whiteMat); // leg pads
  }
  sbBatch.box(0.34, 0.21, 0.22, 0, 0.62, 0, ivoryMat);
  sbBatch.box(0.37, 0.44, 0.22, 0, 0.94, 0.03, ivoryMat, 0.16);
  sbBatch.add(new THREE.SphereGeometry(0.125, 9, 7), skinMat, mat4(0, 1.3, 0.05));
  sbBatch.add(new THREE.SphereGeometry(0.14, 9, 7), helmetMat, mat4(0, 1.34, 0.04)); // helmet
  sbBatch.box(0.16, 0.08, 0.05, 0, 1.28, 0.17, steelHardwareMat); // helmet grille visor
  sbBatch.flush(striker, 'striker-body');

  // Bat & forearms pivot at shoulder height for readable crisp bat swing
  const batPivot = new THREE.Group();
  batPivot.name = 'cricket-bat-pivot';
  batPivot.position.set(0.05, 0.98, 0.12);
  striker.add(batPivot);
  const batBatch = new StaticBatcher();
  batBatch.cyl(0.042, 0.046, 0.32, 5, -0.14, -0.14, 0.14, skinMat, 0.85, 0, 0.35);
  batBatch.cyl(0.042, 0.046, 0.32, 5, 0.14, -0.14, 0.14, skinMat, 0.85, 0, -0.35);
  batBatch.cyl(0.024, 0.024, 0.28, 6, 0, -0.26, 0.26, darkMat, 0.25);
  batBatch.box(0.125, 0.56, 0.048, 0, -0.62, 0.32, woodMat, 0.25);
  batBatch.flush(batPivot, 'striker-bat');

  // --- 8. Animated Bowler (run-up along Z + looping arm windmill) ---
  const bowler = new THREE.Group();
  bowler.name = 'cricket-bowler';
  root.add(bowler);

  const bowlerShadowGeo = new THREE.PlaneGeometry(0.8, 0.76);
  bowlerShadowGeo.rotateX(-Math.PI * 0.5);
  const bowlerShadow = new THREE.Mesh(bowlerShadowGeo, bowlerShadowMat);
  bowlerShadow.name = 'cricket-bowler-shadow';
  bowlerShadow.position.y = GROUND_TOP_Y + 0.01;
  bowlerShadow.renderOrder = 3;
  root.add(bowlerShadow);

  const blBatch = new StaticBatcher();
  for (const side of [-1, 1]) {
    blBatch.box(0.1, 0.08, 0.18, side * 0.12, 0.05, 0, darkMat);
    blBatch.cyl(0.06, 0.05, 0.48, 6, side * 0.12, 0.3, 0, darkMat);
  }
  blBatch.box(0.32, 0.2, 0.2, 0, 0.61, 0, darkMat);
  blBatch.box(0.35, 0.43, 0.21, 0, 0.92, 0.02, saffronMat, 0.14);
  blBatch.add(new THREE.SphereGeometry(0.122, 8, 6), skinMat, mat4(0, 1.28, 0.04));
  blBatch.add(new THREE.SphereGeometry(0.12, 8, 6), hairMat, mat4(0, 1.32, 0.03));
  blBatch.flush(bowler, 'bowler-body');

  const bowlerArm = new THREE.Group();
  bowlerArm.name = 'bowler-arm';
  bowlerArm.position.set(0.24, 1.06, 0.02);
  bowler.add(bowlerArm);
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.44, 6), skinMat);
  armMesh.position.y = 0.2;
  armMesh.castShadow = true;
  bowlerArm.add(armMesh);

  // --- 9. Animated Red Leather Cricket Ball + Soft Radial Ground Shadow ---
  const cricketBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), redBallMat);
  cricketBall.name = 'cricket-ball';
  cricketBall.castShadow = true;
  root.add(cricketBall);

  const ballShadowGeo = new THREE.PlaneGeometry(0.46, 0.46);
  ballShadowGeo.rotateX(-Math.PI * 0.5);
  const ballShadow = new THREE.Mesh(ballShadowGeo, ballShadowMat);
  ballShadow.name = 'cricket-ball-shadow';
  ballShadow.position.y = GROUND_TOP_Y + 0.014;
  ballShadow.renderOrder = 3;
  root.add(ballShadow);

  // --- 10. Southern Volleyball Net & Animated Ball + Soft Radial Shadow ---
  const netLen = VB_POST_Z * 2;
  const netGeo = new THREE.PlaneGeometry(netLen, 0.86, 14, 3);
  const nPos = netGeo.attributes['position'] as THREE.BufferAttribute;
  const nBaseY = new Float32Array(nPos.count);
  const nU = new Float32Array(nPos.count);
  for (let i = 0; i < nPos.count; i++) {
    const u = (nPos.getX(i) + VB_POST_Z) / netLen;
    const y = nPos.getY(i) - 0.11 * 4 * u * (1 - u);
    nPos.setY(i, y);
    nBaseY[i] = y;
    nU[i] = u;
  }
  netGeo.computeVertexNormals();
  const netMesh = new THREE.Mesh(
    netGeo,
    new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  netMesh.name = 'volleyball-net';
  netMesh.rotation.y = Math.PI * 0.5;
  netMesh.position.set(0, 1.66, VB_CZ);
  netMesh.castShadow = true;
  netMesh.renderOrder = 4;
  root.add(netMesh);

  const vbBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 8),
    new THREE.MeshStandardMaterial({ map: vbBallTex, roughness: 0.68, metalness: 0.0 }),
  );
  vbBall.name = 'volleyball';
  vbBall.castShadow = true;
  root.add(vbBall);

  const vbShadowGeo = new THREE.PlaneGeometry(0.62, 0.62);
  vbShadowGeo.rotateX(-Math.PI * 0.5);
  const vbBallShadow = new THREE.Mesh(vbShadowGeo, vbShadowMat);
  vbBallShadow.name = 'volleyball-shadow';
  vbBallShadow.position.y = GROUND_TOP_Y + 0.014;
  vbBallShadow.renderOrder = 3;
  root.add(vbBallShadow);

  // --- 11. Instanced Grass Scrub Tufts around Plot Perimeter (tinted to Bihar turf) ---
  const rng = makeRng(7412);
  const tuftCount = 68;
  const tuftGeo = new THREE.ConeGeometry(0.1, 0.28, 4);
  tuftGeo.translate(0, 0.13, 0);
  const tuftIm = new THREE.InstancedMesh(tuftGeo, grassMat, tuftCount);
  tuftIm.name = 'field-scrub-tufts';
  tuftIm.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tintPalette = [
    new THREE.Color(0x889c54),
    new THREE.Color(0x9ca45f),
    new THREE.Color(0x748d44),
    new THREE.Color(0xb2ad74),
    new THREE.Color(0x68823c),
  ];
  for (let i = 0; i < tuftCount; i++) {
    const edge = i % 4;
    const gx = edge === 0 ? -7.65 + rng() * 0.55 : edge === 1 ? 7.1 + rng() * 0.55 : (rng() - 0.5) * 15;
    const gz = edge === 2 ? -13.6 + rng() * 0.7 : edge === 3 ? 13.0 + rng() * 0.65 : (rng() - 0.5) * 26.8;
    dummy.position.set(gx, 0.02, gz);
    dummy.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI * 2, (rng() - 0.5) * 0.2);
    const sc = 0.62 + rng() * 0.68;
    dummy.scale.set(sc * 1.35, sc * 0.88, sc * 0.85);
    dummy.updateMatrix();
    tuftIm.setMatrixAt(i, dummy.matrix);
    tuftIm.setColorAt(i, tintPalette[i % tintPalette.length]!);
  }
  tuftIm.instanceMatrix.needsUpdate = true;
  if (tuftIm.instanceColor) tuftIm.instanceColor.needsUpdate = true;
  root.add(tuftIm);

  const LOOP_SEC = 5.4;

  const animate = (time: number): void => {
    // --- A. Readable looping Cricket Delivery -> Bat Swing -> Lofted Ball + Shadow ---
    const u = (((time % LOOP_SEC) + LOOP_SEC) % LOOP_SEC) / LOOP_SEC;

    // 1) Bowler run-up & windmill arm
    let bz = -11.0;
    let armAngle = -0.3;
    if (u < 0.28) {
      const k = u / 0.28;
      bz = THREE.MathUtils.lerp(-11.0, BOWLER_CREASE_Z - 0.15, k);
      armAngle = -0.4 + k * Math.PI * 2.15;
    } else if (u < 0.48) {
      const k = (u - 0.28) / 0.2;
      bz = BOWLER_CREASE_Z - 0.15 + k * 0.55;
      armAngle = Math.PI * 1.75 + k * 0.65;
    } else if (u < 0.86) {
      bz = BOWLER_CREASE_Z + 0.4;
      armAngle = 2.4;
    } else {
      const k = (u - 0.86) / 0.14;
      bz = THREE.MathUtils.lerp(BOWLER_CREASE_Z + 0.4, -11.0, k);
      armAngle = THREE.MathUtils.lerp(2.4, -0.3, k);
    }
    const bowlerHop = u < 0.28 ? Math.abs(Math.sin(time * 11)) * 0.08 : 0;
    bowler.position.set(0.55, bowlerHop, bz);
    bowlerArm.rotation.x = armAngle;

    bowlerShadow.position.set(bowler.position.x, GROUND_TOP_Y + 0.01, bowler.position.z);
    bowlerShadow.scale.setScalar(1.0 + bowlerHop * 1.8);
    bowlerShadowMat.opacity = THREE.MathUtils.clamp(0.56 - bowlerHop * 1.4, 0.38, 0.56);

    // 2) Striker bat swing timed crisply to ball arrival at u=0.52
    let batRotX = -0.35;
    let batRotZ = 0.08;
    if (u >= 0.34 && u < 0.5) {
      const k = (u - 0.34) / 0.16;
      batRotX = THREE.MathUtils.lerp(-0.35, -1.05, k);
    } else if (u >= 0.5 && u < 0.62) {
      const k = (u - 0.5) / 0.12;
      batRotX = THREE.MathUtils.lerp(-1.05, 1.38, Math.sin(k * Math.PI * 0.5));
      batRotZ = THREE.MathUtils.lerp(0.08, -0.28, k);
    } else if (u >= 0.62 && u < 0.86) {
      const k = (u - 0.62) / 0.24;
      batRotX = THREE.MathUtils.lerp(1.38, -0.35, k);
      batRotZ = THREE.MathUtils.lerp(-0.28, 0.08, k);
    }
    batPivot.rotation.set(batRotX, 0, batRotZ);
    striker.position.z =
      STRIKER_START_Z + (u >= 0.44 && u < 0.72 ? Math.sin(((u - 0.44) / 0.28) * Math.PI) * -0.32 : 0);
    strikerShadow.position.set(striker.position.x, GROUND_TOP_Y + 0.01, striker.position.z);

    // 3) Red leather cricket ball trajectory & dynamic soft shadow
    let ballX = 0.79;
    let ballY = 1.25;
    let ballZ = bz;
    if (u < 0.28) {
      ballX = bowler.position.x + 0.24;
      ballY = 1.06 + Math.cos(armAngle) * 0.36;
      ballZ = bowler.position.z + Math.sin(armAngle) * 0.36;
    } else if (u < 0.52) {
      const k = (u - 0.28) / 0.24;
      ballX = THREE.MathUtils.lerp(0.45, 0.06, k);
      ballZ = THREE.MathUtils.lerp(BOWLER_CREASE_Z, STRIKER_CREASE_Z - 0.15, k);
      if (k < 0.68) {
        const t1 = k / 0.68;
        ballY = THREE.MathUtils.lerp(1.52, 0.1, t1 * t1);
      } else {
        const t2 = (k - 0.68) / 0.32;
        ballY = 0.1 + Math.sin(t2 * Math.PI * 0.62) * 0.72;
      }
    } else if (u < 0.88) {
      const k = (u - 0.52) / 0.36;
      ballX = THREE.MathUtils.lerp(0.06, 6.25, k);
      ballZ = THREE.MathUtils.lerp(STRIKER_CREASE_Z - 0.15, -7.85, k);
      ballY = 0.75 + 4 * k * (1 - k) * 3.45;
      if (k > 0.9) ballY = Math.max(0.1, ballY * (1 - (k - 0.9) * 8));
    } else {
      ballX = 6.25 + (u - 0.88) * 3.5;
      ballZ = -7.85;
      ballY = 0.1;
    }
    cricketBall.position.set(ballX, ballY, ballZ);
    cricketBall.rotation.set(time * 9, time * 5, 0);

    // Shadow sits directly beneath the lofted ball, growing softer/wider with height
    ballShadow.position.set(ballX, GROUND_TOP_Y + 0.014, ballZ);
    const shScale = 0.82 + ballY * 0.32;
    ballShadow.scale.setScalar(shScale);
    ballShadowMat.opacity = THREE.MathUtils.clamp(0.56 - ballY * 0.085, 0.16, 0.56);

    // --- B. Southern Volleyball Court animation ---
    const pos = netGeo.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const nu = nU[i]!;
      pos.setZ(i, Math.sin(time * 2.5 - nu * 5.0) * 0.045 * Math.sin(nu * Math.PI));
      pos.setY(i, nBaseY[i]!);
    }
    pos.needsUpdate = true;
    netGeo.computeVertexNormals();

    const vc = (time * 0.68) % 2;
    const ping = vc < 1 ? vc : 2 - vc;
    const vbX = THREE.MathUtils.lerp(-3.5, 3.5, ping);
    const vbY = 1.45 + 4 * ping * (1 - ping) * 1.95;
    const vbZ = VB_CZ + Math.sin(time * 1.05) * 1.15;
    vbBall.position.set(vbX, vbY, vbZ);
    vbBall.rotation.set(time * 2.8, time * 1.9, 0);

    vbBallShadow.position.set(vbX, GROUND_TOP_Y + 0.014, vbZ);
    vbBallShadow.scale.setScalar(0.85 + vbY * 0.24);
    vbShadowMat.opacity = THREE.MathUtils.clamp(0.46 - vbY * 0.075, 0.16, 0.44);
  };

  animate(0);
  return animate;
}
