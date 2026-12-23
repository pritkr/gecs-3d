import * as THREE from 'three';

const TAU = Math.PI * 2;

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('workshopPosters: 2D canvas context unavailable');
  return { canvas, ctx };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function toPosterTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Original 4:5 screenprint poster: vivid pink beveled & engraved soap bar
 * with debossed "FIGHT CLUB" typography on a gritty dark-teal halftone field.
 */
export function createFightClubPosterTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const { canvas, ctx } = makeCanvas(W, H);
  const rand = makeRng(199901);

  // Dark teal petrol base gradient
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.47, 36, W * 0.5, H * 0.5, 460);
  bg.addColorStop(0.0, '#165860');
  bg.addColorStop(0.45, '#0e3f46');
  bg.addColorStop(0.82, '#08272c');
  bg.addColorStop(1.0, '#04171b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Diagonal vintage halftone dot screen (dense at edges, open behind soap)
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.rotate(Math.PI * 0.25);
  const step = 11;
  for (let gy = -460; gy <= 460; gy += step) {
    for (let gx = -460; gx <= 460; gx += step) {
      const wx = gx * Math.SQRT1_2 - gy * Math.SQRT1_2 + W * 0.5;
      const wy = gx * Math.SQRT1_2 + gy * Math.SQRT1_2 + H * 0.5;
      if (wx < -12 || wx > W + 12 || wy < -12 || wy > H + 12) continue;
      const dx = (wx - W * 0.5) / (W * 0.5);
      const dy = (wy - H * 0.47) / (H * 0.52);
      const dist = Math.hypot(dx, dy);
      const jitter = (rand() - 0.5) * 0.9;
      const r = Math.min(4.7, Math.max(0.8, 0.8 + dist * 3.1 + jitter * 0.5));
      ctx.fillStyle = dist > 0.72 ? 'rgba(3, 16, 19, 0.58)' : 'rgba(6, 26, 30, 0.34)';
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // Secondary pale cyan-teal halftone glow halo framing the center
  ctx.save();
  for (let i = 0; i < 160; i += 1) {
    const a = rand() * TAU;
    const rad = 115 + rand() * 145;
    const hx = W * 0.5 + Math.cos(a) * rad * 1.05;
    const hy = H * 0.48 + Math.sin(a) * rad * 0.82;
    const dr = 1.2 + rand() * 2.1;
    ctx.fillStyle = `rgba(92, 200, 196, ${0.06 + rand() * 0.1})`;
    ctx.beginPath();
    ctx.arc(hx, hy, dr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Soft hot-pink silkscreen glow behind the soap bar
  const aura = ctx.createRadialGradient(W * 0.5, H * 0.49, 45, W * 0.5, H * 0.49, 255);
  aura.addColorStop(0.0, 'rgba(255, 76, 152, 0.34)');
  aura.addColorStop(0.55, 'rgba(232, 36, 120, 0.10)');
  aura.addColorStop(1.0, 'rgba(232, 36, 120, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  // Subtle gritty ink-roll bands across the background
  for (let i = 0; i < 28; i += 1) {
    const y = rand() * H;
    const h = 1 + rand() * 6;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(3, 18, 22, 0.16)' : 'rgba(130, 225, 220, 0.045)';
    ctx.fillRect(0, y, W, h);
  }

  // Crisp warm-cream silkscreen inner border + corner registration marks
  ctx.strokeStyle = 'rgba(244, 232, 208, 0.56)';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = 'rgba(255, 118, 180, 0.62)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  for (const [cx, cy] of [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]] as const) {
    ctx.strokeStyle = 'rgba(244, 232, 208, 0.78)';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy);
    ctx.lineTo(cx + 5.5, cy);
    ctx.moveTo(cx, cy - 5.5);
    ctx.lineTo(cx, cy + 5.5);
    ctx.stroke();
  }

  // Top minimal editorial kicker
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(2, 12, 15, 0.72)';
  ctx.font = '700 17px "Courier New", Courier, monospace';
  ctx.fillText('FIRST RULE  ·  NO. 01', W * 0.5 + 1, 63);
  ctx.fillStyle = '#f7ebd4';
  ctx.fillText('FIRST RULE  ·  NO. 01', W * 0.5, 62);
  ctx.fillStyle = '#ff6ab0';
  ctx.fillRect(W * 0.5 - 70, 82, 140, 2.5);

  // Subtle decorative star crosses flanking upper/lower center
  const drawCross = (x: number, y: number, s: number, col: string): void => {
    ctx.fillStyle = col;
    ctx.fillRect(x - s, y - 1, s * 2, 2);
    ctx.fillRect(x - 1, y - s, 2, s * 2);
  };
  drawCross(72, 134, 6, 'rgba(255, 140, 192, 0.65)');
  drawCross(442, 488, 7, 'rgba(255, 140, 192, 0.6)');
  drawCross(68, 496, 5, 'rgba(130, 225, 220, 0.45)');

  // Vivid pink beveled & engraved soap bar (tilted for poster punch)
  const soapW = 392;
  const soapH = 248;
  const soapR = 72;
  ctx.save();
  ctx.translate(W * 0.5, H * 0.49);
  ctx.rotate(-0.185);

  // Deep cast shadow on the teal wall
  ctx.fillStyle = 'rgba(2, 12, 15, 0.62)';
  roundRectPath(ctx, -soapW * 0.5 + 14, -soapH * 0.5 + 38, soapW, soapH, soapR);
  ctx.fill();

  // Extruded 3D thickness edge of the soap bar
  const edgeGrad = ctx.createLinearGradient(-soapW * 0.5, -soapH * 0.5, soapW * 0.5, soapH * 0.5 + 26);
  edgeGrad.addColorStop(0.0, '#c8206c');
  edgeGrad.addColorStop(0.35, '#a81557');
  edgeGrad.addColorStop(0.7, '#7e0c3f');
  edgeGrad.addColorStop(1.0, '#5a072c');
  ctx.fillStyle = edgeGrad;
  roundRectPath(ctx, -soapW * 0.5, -soapH * 0.5 + 26, soapW, soapH, soapR);
  ctx.fill();

  // Subtle side bevel crease highlight along the lower thickness
  ctx.strokeStyle = 'rgba(255, 140, 192, 0.25)';
  ctx.lineWidth = 3;
  roundRectPath(ctx, -soapW * 0.5 + 2, -soapH * 0.5 + 14, soapW - 4, soapH, soapR - 1);
  ctx.stroke();

  // Outer raised chamfer lip
  const rimGrad = ctx.createLinearGradient(-soapW * 0.5, -soapH * 0.5, soapW * 0.5, soapH * 0.5);
  rimGrad.addColorStop(0.0, '#ffb8d8');
  rimGrad.addColorStop(0.35, '#ff7ab5');
  rimGrad.addColorStop(0.75, '#e8297c');
  rimGrad.addColorStop(1.0, '#b5145a');
  ctx.fillStyle = rimGrad;
  roundRectPath(ctx, -soapW * 0.5, -soapH * 0.5, soapW, soapH, soapR);
  ctx.fill();

  // Main vivid pink soap top face
  const facePad = 10;
  const faceGrad = ctx.createLinearGradient(-soapW * 0.45, -soapH * 0.45, soapW * 0.45, soapH * 0.45);
  faceGrad.addColorStop(0.0, '#ff68ab');
  faceGrad.addColorStop(0.42, '#f53b8b');
  faceGrad.addColorStop(0.8, '#dc2071');
  faceGrad.addColorStop(1.0, '#bc145c');
  ctx.fillStyle = faceGrad;
  roundRectPath(
    ctx,
    -soapW * 0.5 + facePad,
    -soapH * 0.5 + facePad,
    soapW - facePad * 2,
    soapH - facePad * 2,
    soapR - 8,
  );
  ctx.fill();

  // Soft glossy sheen band clipped to soap face
  ctx.save();
  roundRectPath(
    ctx,
    -soapW * 0.5 + facePad,
    -soapH * 0.5 + facePad,
    soapW - facePad * 2,
    soapH - facePad * 2,
    soapR - 8,
  );
  ctx.clip();
  const sheen = ctx.createLinearGradient(-180, -140, 120, 90);
  sheen.addColorStop(0.0, 'rgba(255, 224, 238, 0.34)');
  sheen.addColorStop(0.34, 'rgba(255, 210, 232, 0.08)');
  sheen.addColorStop(0.38, 'rgba(255, 210, 232, 0)');
  sheen.addColorStop(1.0, 'rgba(90, 8, 44, 0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-soapW * 0.5, -soapH * 0.5, soapW, soapH);

  // Subtle carved halftone grit across the soap surface
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 215, 235, 0.08)' : 'rgba(90, 6, 44, 0.10)';
    ctx.fillRect(-soapW * 0.5 + rand() * soapW, -soapH * 0.5 + rand() * soapH, 1.5 + rand() * 3, 1.5 + rand() * 2);
  }
  ctx.restore();

  // Recessed engraved pill groove around the lettering
  const grooveInset = 24;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(110, 10, 54, 0.72)';
  roundRectPath(
    ctx,
    -soapW * 0.5 + grooveInset - 1.5,
    -soapH * 0.5 + grooveInset - 1.5,
    soapW - grooveInset * 2,
    soapH - grooveInset * 2,
    soapR - 20,
  );
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 198, 224, 0.62)';
  ctx.lineWidth = 2.5;
  roundRectPath(
    ctx,
    -soapW * 0.5 + grooveInset + 1.5,
    -soapH * 0.5 + grooveInset + 1.5,
    soapW - grooveInset * 2,
    soapH - grooveInset * 2,
    soapR - 20,
  );
  ctx.stroke();

  // Debossed/engraved "FIGHT / CLUB" wordmark pressed into the soap
  const drawEngraved = (text: string, y: number, font: string): void => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Lower-right lip catchlight
    ctx.fillStyle = 'rgba(255, 224, 239, 0.92)';
    ctx.fillText(text, 2.5, y + 2.6);
    // Upper-left recessed wall shadow
    ctx.fillStyle = '#540527';
    ctx.fillText(text, -2.8, y - 2.6);
    // Carved inner depression
    ctx.fillStyle = '#8f0c47';
    ctx.fillText(text, 0, y);
    // Crisp dark stamped inner core line so text pops from afar
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(72, 4, 34, 0.78)';
    ctx.strokeText(text, 0, y);
  };

  drawEngraved('FIGHT', -36, '900 84px "Impact", "Arial Black", "Trebuchet MS", sans-serif');
  drawEngraved('CLUB', 40, '900 88px "Impact", "Arial Black", "Trebuchet MS", sans-serif');

  // Molded horizontal bar accents flanking "FIGHT CLUB"
  ctx.fillStyle = '#6a0833';
  ctx.fillRect(-52, -85, 104, 3);
  ctx.fillStyle = 'rgba(255, 206, 229, 0.72)';
  ctx.fillRect(-50, -82, 104, 2);

  ctx.fillStyle = '#6a0833';
  ctx.fillRect(-40, 86, 80, 3);
  ctx.fillStyle = 'rgba(255, 206, 229, 0.72)';
  ctx.fillRect(-38, 89, 80, 2);

  ctx.restore();

  // Translucent floating soap bubbles (original graphic touch)
  const bubbles: ReadonlyArray<readonly [number, number, number]> = [
    [412, 198, 22],
    [438, 166, 10],
    [388, 162, 7],
    [104, 412, 16],
    [82, 384, 8],
  ];
  for (const [bx, by, br] of bubbles) {
    const bGrad = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.1, bx, by, br);
    bGrad.addColorStop(0.0, 'rgba(255, 240, 248, 0.45)');
    bGrad.addColorStop(0.55, 'rgba(255, 128, 188, 0.12)');
    bGrad.addColorStop(0.88, 'rgba(130, 240, 232, 0.35)');
    bGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.62)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 252, 0.85)';
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.34, by - br * 0.34, br * 0.24, br * 0.14, -0.6, 0, TAU);
    ctx.fill();
  }

  // Bottom bold cream display caption with clean backing band for high contrast
  ctx.fillStyle = 'rgba(3, 18, 22, 0.78)';
  ctx.fillRect(30, 528, W - 60, 80);
  ctx.fillStyle = '#ff6ab0';
  ctx.fillRect(W * 0.5 - 110, 528, 220, 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#faf0dc';
  ctx.font = '800 22px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText('PAPER STREET SOAP CO.', W * 0.5, 556);
  ctx.fillStyle = '#ff80bc';
  ctx.font = '700 13.5px "Courier New", Courier, monospace';
  ctx.fillText('100% HANDMADE  ·  LIMITED SILKSCREEN', W * 0.5, 586);

  // Subtle vintage paper speckle & ink-grain pass (kept light so typography stays crisp)
  for (let i = 0; i < 1900; i += 1) {
    const px = rand() * W;
    const py = rand() * H;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 240, 224, 0.055)' : 'rgba(2, 12, 14, 0.095)';
    ctx.fillRect(px, py, 1 + rand() * 2.2, 1 + rand() * 1.8);
  }

  // Crisp outer edge shade for clean separation against a mounted frame
  ctx.strokeStyle = 'rgba(2, 10, 12, 0.82)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  return toPosterTexture(canvas);
}

/**
 * Draws a custom geometric stencil-segmented glyph inside [x, y, w, h].
 * Distinct rectangular strokes + clean horizontal/vertical stencil cuts give
 * an authentic segmented tech-thriller display lockup without relying on fonts.
 */
function drawSegmentedGlyph(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  gap: number,
): void {
  const r = (gx: number, gy: number, gw: number, gh: number): void => {
    ctx.fillRect(x + gx, y + gy, gw, gh);
  };
  const midY = (h - t) * 0.5;
  switch (ch) {
    case 'M': {
      // Split legs + centered V notch
      r(0, 0, t, h);
      r(w - t, 0, t, h);
      r(t + gap, 0, (w * 0.5 - t - gap - gap * 0.5), t);
      r(w * 0.5 + gap * 0.5, 0, (w * 0.5 - t - gap - gap * 0.5), t);
      r((w - t) * 0.5, t + gap, t, h * 0.48 - t - gap);
      break;
    }
    case 'R': {
      r(0, 0, t, h * 0.48);
      r(0, h * 0.52, t, h * 0.48);
      r(t + gap, 0, w - t - gap, t);
      r(w - t, t + gap, t, midY - gap);
      r(t + gap, midY, w - t - gap - t * 0.2, t);
      // Angled segmented kick leg
      ctx.beginPath();
      ctx.moveTo(x + w * 0.44, y + midY + t + gap);
      ctx.lineTo(x + w * 0.44 + t * 1.15, y + midY + t + gap);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w - t * 1.15, y + h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'O': {
      r(0, 0, w, t);
      r(0, h - t, w, t);
      r(0, t + gap, t, h - (t + gap) * 2);
      r(w - t, t + gap, t, h - (t + gap) * 2);
      break;
    }
    case 'B': {
      r(0, 0, t, h * 0.48);
      r(0, h * 0.52, t, h * 0.48);
      r(t + gap, 0, w - t - gap - t * 0.2, t);
      r(t + gap, midY, w - t - gap - t * 0.1, t);
      r(t + gap, h - t, w - t - gap, t);
      r(w - t * 1.08, t + gap, t * 0.96, midY - t - gap * 1.2 + t * 0.35);
      r(w - t, midY + t + gap * 0.9, t, h - midY - t * 2 - gap * 1.8);
      break;
    }
    case 'T': {
      r(0, 0, w, t);
      r((w - t) * 0.5, t + gap, t, h - t - gap);
      break;
    }
    case '.': {
      r(0, h - t * 1.15, w, t * 1.15);
      break;
    }
    default:
      break;
  }
}

/**
 * Original 4:5 print poster: iconic red segmented "MR. ROBOT" typography
 * over a deep black negative-space hoodie silhouette with red terminal texture.
 */
export function createMrRobotPosterTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const { canvas, ctx } = makeCanvas(W, H);
  const rand = makeRng(201509);

  // Pitch-black to deep crimson terminal backdrop
  const bg = ctx.createRadialGradient(W * 0.5, 420, 26, W * 0.5, 360, 420);
  bg.addColorStop(0.0, '#4e080d');
  bg.addColorStop(0.42, '#220407');
  bg.addColorStop(0.78, '#0c0204');
  bg.addColorStop(1.0, '#040102');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Red CRT terminal code dump texture across the backdrop
  const snippets = [
    'root@fsociety:~# ./init --silent',
    'chmod 700 /etc/shadow && wipe',
    '0x7F 0x45 0x4C 0x46 0x02 0x01',
    '[OK] kernel.net.daemon online',
    'ssh -p 22022 ghost@127.0.0.1',
    '01100110 01110011 01101111 0110',
    'cat /dev/urandom | head -c 64',
    '>> SOCKET_OPEN  port=443  TLS',
    'ping -c 1 192.168.1.1  <1ms',
    'ADDR 0x004010A0  MOV EAX, 0x1',
    '[WARN] trace detected :: drop',
    'sudo systemctl mask telemetry',
    '45 63 6F 72 70 20 3A 3A 20 30',
    'ls -la /var/log/auth.log.0',
    'HELLO_FRIEND.BIN  SHA256 OK',
  ];
  ctx.font = '700 12px "Courier New", Courier, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  for (let row = 0; row < 40; row += 1) {
    const y = 10 + row * 16;
    const distFromGlow = Math.abs(y - 385) / 360;
    const behindLockup = y < 252 ? 0.55 : 1;
    const alpha = (Math.max(0.08, 0.34 - distFromGlow * 0.24) + (rand() - 0.5) * 0.04) * behindLockup;
    ctx.fillStyle = `rgba(235, 32, 42, ${alpha.toFixed(3)})`;
    const lineA = snippets[(row * 3) % snippets.length] ?? '';
    const lineB = snippets[(row * 3 + 7) % snippets.length] ?? '';
    ctx.fillText(`${lineA}  ${lineB}`, -12 + (row % 3) * 8, y);
  }

  // Dramatic crimson backlit circle behind the hoodie silhouette for strong negative space
  const backGlow = ctx.createRadialGradient(W * 0.5, 420, 48, W * 0.5, 420, 196);
  backGlow.addColorStop(0.0, 'rgba(255, 28, 38, 0.92)');
  backGlow.addColorStop(0.55, 'rgba(210, 16, 26, 0.58)');
  backGlow.addColorStop(0.84, 'rgba(130, 8, 16, 0.22)');
  backGlow.addColorStop(1.0, 'rgba(80, 4, 10, 0)');
  ctx.fillStyle = backGlow;
  ctx.fillRect(0, 210, W, 430);

  // Subtle horizontal glowing red terminal signal bars flanking the hood
  for (let i = 0; i < 18; i += 1) {
    const by = 274 + i * 16;
    const bw = 90 + rand() * 140;
    ctx.fillStyle = `rgba(255, 42, 52, ${0.14 + rand() * 0.18})`;
    ctx.fillRect(24, by, bw, 2 + (i % 3 === 0 ? 2 : 0));
    ctx.fillRect(W - 24 - bw * 0.85, by + 4, bw * 0.85, 2);
  }

  // Bold red backlit disc frame behind the black negative-space hoodie
  ctx.save();
  ctx.fillStyle = '#d91622';
  ctx.beginPath();
  ctx.arc(W * 0.5, 432, 148, 0, TAU);
  ctx.fill();
  // Crisp terminal horizontal slice gaps across the red disc
  ctx.fillStyle = '#080102';
  for (let sy = 300; sy <= 564; sy += 10) {
    ctx.fillRect(W * 0.5 - 156, sy, 312, 2.5);
  }
  ctx.restore();

  // Original minimal black negative-space hoodie silhouette (no face/photo)
  ctx.save();
  ctx.fillStyle = '#040203';
  ctx.beginPath();
  // Broad hunched shoulders curving up into the hood
  ctx.moveTo(42, H);
  ctx.lineTo(54, 578);
  ctx.quadraticCurveTo(64, 514, 128, 488);
  ctx.quadraticCurveTo(162, 474, 174, 444);
  // Left outer hood silhouette
  ctx.bezierCurveTo(156, 392, 162, 312, 212, 280);
  ctx.quadraticCurveTo(256, 256, 300, 280);
  // Right outer hood silhouette
  ctx.bezierCurveTo(350, 312, 356, 392, 338, 444);
  ctx.quadraticCurveTo(350, 474, 384, 488);
  ctx.quadraticCurveTo(448, 514, 458, 578);
  ctx.lineTo(470, H);
  ctx.closePath();
  ctx.fill();

  // Sharp crimson rim-light along hood edge & shoulder slopes
  ctx.strokeStyle = 'rgba(255, 78, 86, 0.94)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(128, 488);
  ctx.quadraticCurveTo(162, 474, 174, 444);
  ctx.bezierCurveTo(156, 392, 162, 312, 212, 280);
  ctx.quadraticCurveTo(256, 256, 300, 280);
  ctx.bezierCurveTo(350, 312, 356, 392, 338, 444);
  ctx.quadraticCurveTo(350, 474, 384, 488);
  ctx.stroke();

  // Inner hood fold arcs (pure shadow void inside — subtle crimson edge highlights)
  ctx.strokeStyle = 'rgba(218, 22, 32, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(202, 446);
  ctx.bezierCurveTo(186, 396, 194, 332, 232, 306);
  ctx.quadraticCurveTo(256, 292, 280, 306);
  ctx.bezierCurveTo(318, 332, 326, 396, 310, 446);
  ctx.stroke();

  // Collar V seam & subtle vertical hoodie drawstrings
  ctx.strokeStyle = 'rgba(235, 34, 44, 0.58)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(222, 468);
  ctx.lineTo(256, 512);
  ctx.lineTo(290, 468);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 58, 66, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(238, 492);
  ctx.quadraticCurveTo(234, 536, 236, 576);
  ctx.moveTo(274, 492);
  ctx.quadraticCurveTo(278, 530, 276, 566);
  ctx.stroke();
  ctx.fillStyle = '#ff444d';
  ctx.fillRect(233, 576, 6, 8);
  ctx.fillRect(273, 566, 6, 8);
  ctx.restore();

  // Iconic red segmented "MR." + "ROBOT" lockup across upper third
  const drawLockup = (fill: string, ox = 0, oy = 0, glow = 0): void => {
    ctx.save();
    if (glow > 0) {
      ctx.shadowColor = 'rgba(255, 22, 34, 0.85)';
      ctx.shadowBlur = glow;
    }
    ctx.fillStyle = fill;

    // Row 1: "MR."
    const t1 = 15;
    const g1 = 5;
    const h1 = 72;
    const y1 = 44 + oy;
    drawSegmentedGlyph(ctx, 'M', 142 + ox, y1, 86, h1, t1, g1);
    drawSegmentedGlyph(ctx, 'R', 244 + ox, y1, 70, h1, t1, g1);
    drawSegmentedGlyph(ctx, '.', 328 + ox, y1, 20, h1, t1, g1);

    // Row 2: "ROBOT"
    const t2 = 17;
    const g2 = 6;
    const h2 = 104;
    const y2 = 132 + oy;
    const widths: ReadonlyArray<readonly [string, number]> = [
      ['R', 74],
      ['O', 74],
      ['B', 74],
      ['O', 74],
      ['T', 74],
    ];
    let curX = 38 + ox;
    for (const [ch, gw] of widths) {
      drawSegmentedGlyph(ctx, ch, curX, y2, gw, h2, t2, g2);
      curX += gw + 18;
    }
    ctx.restore();
  };

  // Deep offset shadow + crisp primary signal-red segmented typography
  drawLockup('rgba(6, 1, 2, 0.88)', 4, 4, 0);
  drawLockup('rgba(120, 6, 12, 0.78)', 2.5, 2.5, 0);
  drawLockup('#f51c28', 0, 0, 12);
  // Crisp thin hot-red inner scan highlight slice on top half
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 44, W, 86);
  ctx.rect(0, 132, W, 18);
  ctx.clip();
  drawLockup('#ff5a62', 0, 0, 0);
  ctx.restore();

  // Horizontal glitch slice shift cutting cleanly through one thin band
  ctx.fillStyle = 'rgba(255, 66, 74, 0.92)';
  ctx.fillRect(24, 181, 148, 3);
  ctx.fillRect(320, 184, 166, 2.5);
  ctx.fillStyle = 'rgba(4, 1, 2, 0.9)';
  ctx.fillRect(0, 184, W, 2.5);

  // Full-frame crisp CRT horizontal scanlines (tuned to preserve legibility)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1.15);
  }

  // Footer terminal prompt strip
  ctx.fillStyle = 'rgba(5, 1, 2, 0.94)';
  ctx.fillRect(0, 592, W, 48);
  ctx.fillStyle = '#f01e2a';
  ctx.fillRect(20, 592, W - 40, 2.2);
  ctx.font = '700 16px "Courier New", Courier, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff5a62';
  ctx.fillText('> HELLO, FRIEND_', 26, 616);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(245, 92, 98, 0.9)';
  ctx.fillText('[ TTY0 · 127.0.0.1 ]', W - 26, 616);

  // Corner terminal registration brackets
  ctx.strokeStyle = 'rgba(255, 68, 76, 0.88)';
  ctx.lineWidth = 3;
  const br = 22;
  const pad = 18;
  const corners: ReadonlyArray<readonly [number, number, number, number]> = [
    [pad, pad, 1, 1],
    [W - pad, pad, -1, 1],
    [pad, H - pad - 44, 1, -1],
    [W - pad, H - pad - 44, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * br, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * br);
    ctx.stroke();
  }

  // Soft CRT corner vignette
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, 210, W * 0.5, H * 0.5, 430);
  vg.addColorStop(0.0, 'rgba(0,0,0,0)');
  vg.addColorStop(1.0, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Subtle matte print paper grain pass for richer ink contrast
  for (let i = 0; i < 1200; i += 1) {
    const px = rand() * W;
    const py = rand() * H;
    ctx.fillStyle = rand() > 0.55 ? 'rgba(255, 220, 220, 0.035)' : 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(px, py, 1 + rand() * 2.0, 1 + rand() * 1.6);
  }

  // Crisp outer edge border for clean separation against a mounted frame
  ctx.strokeStyle = 'rgba(4, 1, 2, 0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  return toPosterTexture(canvas);
}
