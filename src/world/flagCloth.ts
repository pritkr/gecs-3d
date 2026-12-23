import * as THREE from 'three';
import { createCanvas, finalizeTexture } from './campusSurfaces';

export function createIndianFlagTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 682; // Exact 3:2 Indian National Flag ratio (Flag Code of India)
  const [canvas, ctx] = createCanvas(W, H);
  const bandH = H / 3;

  // Authentic Flag Code of India dyes (rich Kesari saffron, warm khadi white, deep India green)
  const bands: ReadonlyArray<{ color: string; shade: string }> = [
    { color: '#ff671f', shade: '#e85814' }, // India Saffron (Kesari)
    { color: '#f6f3ec', shade: '#e8e2d5' }, // Khadi Cotton White (avoids clipping in ACES)
    { color: '#046a38', shade: '#03562d' }, // India Green
  ];

  bands.forEach((b, index) => {
    const y0 = Math.round(index * bandH);
    const y1 = Math.round((index + 1) * bandH);
    const h = y1 - y0;
    const grad = ctx.createLinearGradient(0, y0, W, y1);
    grad.addColorStop(0, b.shade);
    grad.addColorStop(0.28, b.color);
    grad.addColorStop(0.75, b.color);
    grad.addColorStop(1, b.shade);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, W, h);
  });

  // Subtle horizontal dye seam softening between bands
  ctx.fillStyle = 'rgba(40, 28, 16, 0.08)';
  ctx.fillRect(0, Math.round(bandH) - 1, W, 2);
  ctx.fillRect(0, Math.round(bandH * 2) - 1, W, 2);

  // Ashoka Chakra — centered in the white band, diameter = 3/4 of white band height
  const cx = W * 0.5;
  const cy = H * 0.5;
  const outerR = bandH * 0.375;
  const rimThick = outerR * 0.115;
  const midR = outerR - rimThick * 0.5;
  const hubR = outerR * 0.185;
  const innerRimR = outerR - rimThick;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#06038d';
  ctx.strokeStyle = '#06038d';

  // Outer navy wheel rim
  ctx.lineWidth = rimThick;
  ctx.beginPath();
  ctx.arc(0, 0, midR, 0, Math.PI * 2);
  ctx.stroke();

  // Central hub disc
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fill();

  // 24 lotus-petal tapered spokes + 24 inner-rim semicircles between spokes
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 24);
    ctx.beginPath();
    ctx.moveTo(hubR * 0.85, -rimThick * 0.18);
    ctx.lineTo(hubR + (innerRimR - hubR) * 0.32, -rimThick * 0.42);
    ctx.lineTo(innerRimR + 0.5, 0);
    ctx.lineTo(hubR + (innerRimR - hubR) * 0.32, rimThick * 0.42);
    ctx.lineTo(hubR * 0.85, rimThick * 0.18);
    ctx.closePath();
    ctx.fill();

    // Small pearl dot nestled on the inner rim midway between adjacent spokes
    ctx.rotate(Math.PI / 24);
    ctx.beginPath();
    ctx.arc(innerRimR - rimThick * 0.05, 0, rimThick * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Hand-spun Khadi cotton warp & weft grain across the entire cloth
  for (let x = 0; x < W; x += 2) {
    const slub = ((x * 37) % 11) / 11;
    ctx.fillStyle = x % 4 === 0 ? `rgba(52,36,20,${0.03 + slub * 0.04})` : 'rgba(255,252,244,0.035)';
    ctx.fillRect(x, 0, 1, H);
  }
  for (let y = 0; y < H; y += 2) {
    const slub = ((y * 53) % 13) / 13;
    ctx.fillStyle = y % 4 === 0 ? `rgba(46,32,18,${0.025 + slub * 0.035})` : 'rgba(255,252,244,0.03)';
    ctx.fillRect(0, y, W, 1);
  }

  // Natural gentle cloth fold shading from hoist to fly edge
  const foldGrad = ctx.createLinearGradient(0, 0, W, 0);
  foldGrad.addColorStop(0.0, 'rgba(30,22,12,0.12)');
  foldGrad.addColorStop(0.05, 'rgba(255,252,240,0.05)');
  foldGrad.addColorStop(0.35, 'rgba(0,0,0,0.0)');
  foldGrad.addColorStop(0.65, 'rgba(255,250,235,0.04)');
  foldGrad.addColorStop(1.0, 'rgba(26,18,10,0.10)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, W, H);

  // Reinforced white cotton canvas hoist sleeve along the flagpole edge + stitching + brass grommets
  const sleeveW = 28;
  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(0, 0, sleeveW, H);
  ctx.fillStyle = 'rgba(72, 54, 34, 0.22)';
  ctx.fillRect(sleeveW - 2, 0, 2, H);
  ctx.strokeStyle = 'rgba(92, 70, 44, 0.42)';
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sleeveW - 6, 4);
  ctx.lineTo(sleeveW - 6, H - 4);
  ctx.stroke();
  ctx.setLineDash([]);

  // Brass grommets top & bottom on hoist sleeve
  for (const gy of [36, H - 36]) {
    ctx.fillStyle = '#b98f3f';
    ctx.beginPath();
    ctx.arc(sleeveW * 0.46, gy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b2d18';
    ctx.beginPath();
    ctx.arc(sleeveW * 0.46, gy, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Narrow double-stitched hem along top, bottom, and fly edge
  ctx.strokeStyle = 'rgba(55,38,24,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sleeveW + 1, 6, W - sleeveW - 7, H - 12);
  ctx.strokeStyle = 'rgba(255,250,240,0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sleeveW + 3, 10, W - sleeveW - 13, H - 20);

  return finalizeTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}
