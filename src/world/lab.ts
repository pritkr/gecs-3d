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
  repeatX = 1,
  repeatY = 1,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

function makeDataTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  return makeCanvasTexture(width, height, draw, repeatX, repeatY, THREE.NoColorSpace);
}

function createKhakiTanTexture(): THREE.CanvasTexture {
  const rand = createRng(4109);
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    // Matte warm sand / cream-ochre stucco base
    ctx.fillStyle = '#d4be92';
    ctx.fillRect(0, 0, w, h);
    // Broad trowel plaster clouds for natural matte stucco breakup
    for (let i = 0; i < 160; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 10 + rand() * 24;
      const ry = 8 + rand() * 18;
      const light = rand() > 0.5;
      ctx.fillStyle = light ? 'rgba(232, 214, 174, 0.09)' : 'rgba(176, 150, 102, 0.09)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine mineral sand-plaster grain
    for (let i = 0; i < 6400; i += 1) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const d = Math.round((rand() - 0.5) * 18);
      const r = Math.max(0, Math.min(255, 212 + d));
      const g = Math.max(0, Math.min(255, 190 + d));
      const b = Math.max(0, Math.min(255, 146 + d));
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.24)`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle vertical rain-wash streaks from upper parapet
    for (let i = 0; i < 28; i += 1) {
      const x = rand() * w;
      const sw = 2 + rand() * 6;
      const sh = 36 + rand() * 110;
      const streak = ctx.createLinearGradient(0, 0, 0, sh);
      streak.addColorStop(0, 'rgba(116, 94, 58, 0.08)');
      streak.addColorStop(1, 'rgba(116, 94, 58, 0)');
      ctx.fillStyle = streak;
      ctx.fillRect(x, 0, sw, sh);
    }
    // Lower damp-course grounding gradient
    const grad = ctx.createLinearGradient(0, h * 0.68, 0, h);
    grad.addColorStop(0, 'rgba(110, 88, 54, 0)');
    grad.addColorStop(1, 'rgba(110, 88, 54, 0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  });
}

function createStuccoBumpTexture(): THREE.CanvasTexture {
  const rand = createRng(4133);
  return makeDataTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 7200; i += 1) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const v = Math.round(92 + rand() * 72);
      ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }
    for (let i = 0; i < 110; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const v = rand() > 0.5 ? 168 : 96;
      ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.12)`;
      ctx.fillRect(x, y, 6 + rand() * 14, 2 + rand() * 4);
    }
  });
}

function createTrimTexture(): THREE.CanvasTexture {
  const rand = createRng(4157);
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    // Darker mustard-ochre pilasters, cornice bands, and boxed window surrounds
    ctx.fillStyle = '#b28f4e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i += 1) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const d = Math.round((rand() - 0.5) * 16);
      const r = Math.max(0, Math.min(255, 178 + d));
      const g = Math.max(0, Math.min(255, 143 + d));
      const b = Math.max(0, Math.min(255, 78 + d));
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.24)`;
      ctx.fillRect(x, y, 2, 2);
    }
    const edge = ctx.createLinearGradient(0, 0, 0, h);
    edge.addColorStop(0, 'rgba(248, 232, 192, 0.09)');
    edge.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    edge.addColorStop(1, 'rgba(92, 68, 30, 0.12)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
  });
}

function createInfillPanelTexture(): THREE.CanvasTexture {
  const rand = createRng(4177);
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    // Faded lavender-blue / slate-blue painted stucco infill panel
    ctx.fillStyle = '#7d8ca8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 64; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 8 + rand() * 18;
      const ry = 6 + rand() * 14;
      const light = rand() > 0.5;
      ctx.fillStyle = light ? 'rgba(156, 168, 196, 0.08)' : 'rgba(84, 96, 122, 0.08)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 2000; i += 1) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const d = Math.round((rand() - 0.5) * 14);
      const r = Math.max(0, Math.min(255, 125 + d));
      const g = Math.max(0, Math.min(255, 140 + d));
      const b = Math.max(0, Math.min(255, 168 + d));
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.24)`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle top shadow under window sill
    const topAo = ctx.createLinearGradient(0, 0, 0, h * 0.22);
    topAo.addColorStop(0, 'rgba(34, 42, 60, 0.22)');
    topAo.addColorStop(1, 'rgba(34, 42, 60, 0)');
    ctx.fillStyle = topAo;
    ctx.fillRect(0, 0, w, h * 0.22);
  });
}

function createPlinthTexture(): THREE.CanvasTexture {
  const rand = createRng(4189);
  return makeCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      // Damp mottled concrete plinth base
      ctx.fillStyle = '#858279';
      ctx.fillRect(0, 0, w, h);
      // Broad damp mottling clouds
      for (let i = 0; i < 90; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const rx = 12 + rand() * 28;
        const ry = 8 + rand() * 20;
        const damp = rand() > 0.42;
        ctx.fillStyle = damp ? 'rgba(54, 52, 44, 0.16)' : 'rgba(168, 164, 152, 0.1)';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Horizontal masonry/cast-concrete aggregate texture
      for (let i = 0; i < 4200; i += 1) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const d = Math.round((rand() - 0.5) * 26);
        const r = Math.max(0, Math.min(255, 133 + d));
        const g = Math.max(0, Math.min(255, 130 + d));
        const b = Math.max(0, Math.min(255, 121 + d));
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.28)`;
        ctx.fillRect(x, y, 2, 2);
      }
      // Rising-damp waterline stains along the bottom third
      for (let i = 0; i < 24; i += 1) {
        const x = rand() * w;
        const rw = 8 + rand() * 22;
        const rh = h * (0.22 + rand() * 0.34);
        const stain = ctx.createLinearGradient(0, h - rh, 0, h);
        stain.addColorStop(0, 'rgba(40, 38, 30, 0)');
        stain.addColorStop(1, 'rgba(34, 32, 24, 0.22)');
        ctx.fillStyle = stain;
        ctx.fillRect(x, h - rh, rw, rh);
      }
      // Subtle top drip lip highlight and bottom splash-back weathering
      ctx.fillStyle = 'rgba(202, 198, 186, 0.16)';
      ctx.fillRect(0, 0, w, 6);
      const splash = ctx.createLinearGradient(0, h * 0.3, 0, h);
      splash.addColorStop(0, 'rgba(38, 36, 30, 0)');
      splash.addColorStop(1, 'rgba(28, 26, 20, 0.52)');
      ctx.fillStyle = splash;
      ctx.fillRect(0, h * 0.3, w, h * 0.7);
      // Crisp vertical expansion joints
      ctx.strokeStyle = 'rgba(46, 41, 32, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
    },
    4,
    1,
  );
}

function createConcreteTexture(): THREE.CanvasTexture {
  const rand = createRng(4211);
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#c4bfb4';
      ctx.fillRect(0, 0, w, h);
      // Subtle per-slab tonal variation
      const hw = w / 2;
      const hh = h / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(0, 0, hw, hh);
      ctx.fillStyle = 'rgba(60,55,48,0.04)';
      ctx.fillRect(hw, 0, hw, hh);
      ctx.fillStyle = 'rgba(60,55,48,0.02)';
      ctx.fillRect(0, hh, hw, hh);
      ctx.fillStyle = 'rgba(255,255,255,0.02)';
      ctx.fillRect(hw, hh, hw, hh);
      // Fine aggregate speckle
      for (let i = 0; i < 4200; i += 1) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const d = Math.round((rand() - 0.5) * 24);
        const c = 194 + d;
        ctx.fillStyle = `rgba(${c}, ${c - 3}, ${c - 8}, 0.24)`;
        ctx.fillRect(x, y, 2, 2);
      }
      // Crisp expansion joint lines with subtle bevel highlight
      ctx.strokeStyle = 'rgba(68, 64, 58, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.beginPath();
      ctx.moveTo(hw, 0);
      ctx.lineTo(hw, h);
      ctx.moveTo(0, hh);
      ctx.lineTo(w, hh);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 238, 228, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hw + 2, 0);
      ctx.lineTo(hw + 2, h);
      ctx.moveTo(0, hh + 2);
      ctx.lineTo(w, hh + 2);
      ctx.stroke();
    },
    3,
    2,
  );
}

function createRampTexture(): THREE.CanvasTexture {
  const rand = createRng(4241);
  return makeCanvasTexture(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#b6a59b';
      ctx.fillRect(0, 0, w, h);
      // Broom-finish anti-slip scoring lines
      for (let y = 0; y < h; y += 6) {
        ctx.fillStyle = 'rgba(72, 62, 56, 0.14)';
        ctx.fillRect(0, y, w, 1.5);
        ctx.fillStyle = 'rgba(235, 226, 218, 0.12)';
        ctx.fillRect(0, y + 1.5, w, 1);
      }
      for (let i = 0; i < 2400; i += 1) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const d = Math.round((rand() - 0.5) * 20);
        const r = Math.max(0, Math.min(255, 182 + d));
        const g = Math.max(0, Math.min(255, 165 + d));
        const b = Math.max(0, Math.min(255, 155 + d));
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.22)`;
        ctx.fillRect(x, y, 2, 2);
      }
    },
    2,
    1,
  );
}

function createRoofDeckTexture(): THREE.CanvasTexture {
  const rand = createRng(4273);
  return makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a39984';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i += 1) {
        const x = Math.floor(rand() * w);
        const y = Math.floor(rand() * h);
        const d = Math.round((rand() - 0.5) * 24);
        const c = 160 + d;
        ctx.fillStyle = `rgba(${c + 4}, ${c - 2}, ${c - 18}, 0.22)`;
        ctx.fillRect(x, y, 2, 2);
      }
      // Standing waterproof membrane seams
      ctx.strokeStyle = 'rgba(66, 60, 50, 0.2)';
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    },
    3,
    2,
  );
}

function createSolarPvTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0e1f3e';
    ctx.fillRect(0, 0, w, h);
    const cols = 12;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const tint = (r + c) % 2 === 0 ? 5 : -4;
        ctx.fillStyle = `rgb(${16 + tint}, ${38 + tint}, ${78 + tint})`;
        ctx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
        // Fine horizontal cell busbars
        ctx.fillStyle = 'rgba(170, 200, 232, 0.16)';
        ctx.fillRect(c * cw + 1, r * ch + ch * 0.34, cw - 2, 1);
        ctx.fillRect(c * cw + 1, r * ch + ch * 0.68, cw - 2, 1);
      }
    }
    ctx.strokeStyle = 'rgba(196, 218, 240, 0.56)';
    ctx.lineWidth = 1;
    for (let c = 1; c < cols; c += 1) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, h);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r += 1) {
      ctx.beginPath();
      ctx.moveTo(0, r * ch);
      ctx.lineTo(w, r * ch);
      ctx.stroke();
    }
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(205, 228, 255, 0.2)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(8, 18, 36, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  });
}

function createDarkShutterTexture(): THREE.CanvasTexture {
  const rand = createRng(4303);
  return makeCanvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#25282c';
    ctx.fillRect(0, 0, w, h);
    const slats = 28;
    const sh = h / slats;
    for (let i = 0; i < slats; i += 1) {
      const y = i * sh;
      const jitter = Math.round((rand() - 0.5) * 6);
      // Top bevel catch-light on rolled galvanized steel slat
      ctx.fillStyle = `rgb(${76 + jitter}, ${81 + jitter}, ${88 + jitter})`;
      ctx.fillRect(0, y, w, sh * 0.2);
      // Curved mid-face brushed sheen
      ctx.fillStyle = `rgb(${46 + jitter}, ${50 + jitter}, ${56 + jitter})`;
      ctx.fillRect(0, y + sh * 0.2, w, sh * 0.46);
      // Lower shadow turn & deep interlock groove
      ctx.fillStyle = `rgb(${24 + jitter}, ${27 + jitter}, ${31 + jitter})`;
      ctx.fillRect(0, y + sh * 0.66, w, sh * 0.16);
      ctx.fillStyle = '#0a0b0d';
      ctx.fillRect(0, y + sh * 0.82, w, sh * 0.18);
    }
    // Subtle brushed horizontal wear micro-scratches
    for (let i = 0; i < 90; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const len = 10 + rand() * 34;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(195, 204, 214, 0.05)' : 'rgba(8, 10, 12, 0.08)';
      ctx.fillRect(x, y, len, 1);
    }
    // Side guide-channel contact AO + subtle lower dust grounding
    const leftAo = ctx.createLinearGradient(0, 0, 14, 0);
    leftAo.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
    leftAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leftAo;
    ctx.fillRect(0, 0, 14, h);
    const rightAo = ctx.createLinearGradient(w - 14, 0, w, 0);
    rightAo.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rightAo.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = rightAo;
    ctx.fillRect(w - 14, 0, 14, h);
    const bottomDust = ctx.createLinearGradient(0, h * 0.8, 0, h);
    bottomDust.addColorStop(0, 'rgba(92, 82, 66, 0)');
    bottomDust.addColorStop(1, 'rgba(92, 82, 66, 0.28)');
    ctx.fillStyle = bottomDust;
    ctx.fillRect(0, h * 0.8, w, h * 0.2);
  });
}

function createShutterBumpTexture(): THREE.CanvasTexture {
  return makeDataTexture(64, 256, (ctx, w, h) => {
    const slats = 28;
    const sh = h / slats;
    for (let i = 0; i < slats; i += 1) {
      const y = i * sh;
      const g = ctx.createLinearGradient(0, y, 0, y + sh);
      g.addColorStop(0, '#c8c8c8');
      g.addColorStop(0.4, '#f8f8f8');
      g.addColorStop(0.74, '#606060');
      g.addColorStop(1, '#141414');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, sh);
    }
  });
}

function createShutterRoughnessTexture(): THREE.CanvasTexture {
  return makeDataTexture(64, 256, (ctx, w, h) => {
    const slats = 28;
    const sh = h / slats;
    for (let i = 0; i < slats; i += 1) {
      const y = i * sh;
      // Smooth metallic ridge highlights, rougher shadow interlocks
      ctx.fillStyle = '#444444';
      ctx.fillRect(0, y, w, sh * 0.34);
      ctx.fillStyle = '#626262';
      ctx.fillRect(0, y + sh * 0.34, w, sh * 0.38);
      ctx.fillStyle = '#bcbfc2';
      ctx.fillRect(0, y + sh * 0.72, w, sh * 0.28);
    }
    const bottomDust = ctx.createLinearGradient(0, h * 0.78, 0, h);
    bottomDust.addColorStop(0, 'rgba(180, 180, 180, 0)');
    bottomDust.addColorStop(1, 'rgba(205, 205, 205, 0.56)');
    ctx.fillStyle = bottomDust;
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
  });
}

function createGrilleWindowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(192, 192, (ctx, w, h) => {
    // Deep sapphire-slate tinted architectural glazing catching golden-hour sky
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#182b44');
    base.addColorStop(0.55, '#122030');
    base.addColorStop(1, '#0e161f');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // Warm golden horizon band near lower-middle glazing + sapphire zenith
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(92, 138, 196, 0.48)');
    grad.addColorStop(0.32, 'rgba(64, 98, 146, 0.24)');
    grad.addColorStop(0.56, 'rgba(218, 168, 108, 0.2)');
    grad.addColorStop(0.76, 'rgba(132, 104, 78, 0.16)');
    grad.addColorStop(1, 'rgba(14, 18, 24, 0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(6, 6, w - 12, h - 12);
    // Soft diagonal sky sheen stripe
    ctx.fillStyle = 'rgba(232, 206, 172, 0.08)';
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(w * 0.62, 0);
    ctx.lineTo(w * 0.34, h);
    ctx.closePath();
    ctx.fill();
    // Inner window sash shadow perimeter
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    // Subtle steel security-grille contact shadows
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.lineWidth = 7;
    for (const x of [w * 0.25, w * 0.5, w * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(x + 2, 0);
      ctx.lineTo(x + 2, h);
      ctx.stroke();
    }
    for (const y of [h * 0.33, h * 0.67]) {
      ctx.beginPath();
      ctx.moveTo(0, y + 2);
      ctx.lineTo(w, y + 2);
      ctx.stroke();
    }
    // Crisp brushed painted steel security grille bars + warm edge catch-light
    ctx.strokeStyle = '#404850';
    ctx.lineWidth = 5;
    for (const x of [w * 0.25, w * 0.5, w * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (const y of [h * 0.33, h * 0.67]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(205, 198, 184, 0.34)';
    ctx.lineWidth = 1.5;
    for (const x of [w * 0.25, w * 0.5, w * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(x - 1.5, 0);
      ctx.lineTo(x - 1.5, h);
      ctx.stroke();
    }
    for (const y of [h * 0.33, h * 0.67]) {
      ctx.beginPath();
      ctx.moveTo(0, y - 1.5);
      ctx.lineTo(w, y - 1.5);
      ctx.stroke();
    }
  });
}

function createGrilleRoughnessTexture(): THREE.CanvasTexture {
  return makeDataTexture(192, 192, (ctx, w, h) => {
    // Low roughness glossy glass panes
    ctx.fillStyle = '#202020';
    ctx.fillRect(0, 0, w, h);
    // Semi-matte painted steel frame & security grille bars
    ctx.strokeStyle = '#848484';
    ctx.lineWidth = 9;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.lineWidth = 6;
    for (const x of [w * 0.25, w * 0.5, w * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (const y of [h * 0.33, h * 0.67]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
}

function createWorkshopSignTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = '700 46px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(34, 28, 20, 0.66)';
    ctx.fillText('WORKSHOP', w / 2 + 2, h / 2 + 4);
    const metallic = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.78);
    metallic.addColorStop(0, '#f7f8fa');
    metallic.addColorStop(0.48, '#e3e4e0');
    metallic.addColorStop(1, '#c4c6c2');
    ctx.fillStyle = metallic;
    ctx.fillText('WORKSHOP', w / 2, h / 2 + 1);
  });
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
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a sloped cast-RCC chhajja (rain hood) with a front drip-edge lip and recessed shadow reveal.
 * Works on both +Z (dir = 1) and -Z (dir = -1) facades.
 */
function addSlopedChhajja(
  parent: THREE.Object3D,
  x: number,
  topBackY: number,
  wallZ: number,
  width: number,
  projection: number,
  dir: 1 | -1,
  trimMat: THREE.Material,
  shadowMat: THREE.Material,
  backThickness = 0.1,
  frontThickness = 0.055,
  drop = 0.075,
): void {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0, -backThickness);
  shape.lineTo(projection, -drop - frontThickness);
  shape.lineTo(projection, -drop);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  // Local +X -> projection, +Y -> up, +Z -> width. Rotate so extrusion runs along X.
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
  geo.translate(x, topBackY, wallZ);

  const slab = new THREE.Mesh(geo, trimMat);
  slab.castShadow = true;
  slab.receiveShadow = true;
  parent.add(slab);

  // Subtle dark soffit drip-groove shadow strip underneath the slab near the wall
  const grooveD = Math.min(0.08, projection * 0.25);
  addBox(
    parent,
    width - 0.04,
    0.025,
    grooveD,
    x,
    topBackY - backThickness - 0.012,
    wallZ + dir * (grooveD * 0.5 + 0.01),
    shadowMat,
    false,
    true,
  );
}

/**
 * Adds a deeply projecting buff-tan boxed window surround with recessed dark grille glazing,
 * real 3D brushed-steel mullions/sash, and a sloped RCC drip cap.
 * Works on both +Z (depth > 0) and -Z (depth < 0) facades.
 */
function addBoxedWindow(
  parent: THREE.Object3D,
  x: number,
  y: number,
  wallZ: number,
  w: number,
  h: number,
  signedDepth: number,
  frameThick: number,
  trimMat: THREE.Material,
  glassMat: THREE.Material,
  mullionMat: THREE.Material,
  shadowMat: THREE.Material,
): void {
  const dir: 1 | -1 = signedDepth >= 0 ? 1 : -1;
  const depth = Math.abs(signedDepth);
  const innerW = w - frameThick * 2;
  const innerH = h - frameThick * 2;
  // Recessed clearcoated dark grille glass pane sitting slightly outside the wall surface
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(innerW + 0.02, innerH + 0.02), glassMat);
  pane.position.set(x, y, wallZ + dir * 0.022);
  if (dir < 0) pane.rotation.y = Math.PI;
  parent.add(pane);

  // Crisp 3D dark steel sash & cross mullions casting subtle raking shadows on the glazing
  const mulZ = wallZ + dir * 0.045;
  addBox(parent, 0.028, innerH, 0.024, x, y, mulZ, mullionMat, false, true);
  addBox(parent, innerW, 0.026, 0.024, x, y + innerH * 0.14, mulZ, mullionMat, false, true);

  // Projecting 4-sided box hood frame (signature detail in realgeclab.png)
  const cz = wallZ + dir * depth * 0.5;
  addBox(parent, w, frameThick, depth, x, y + h * 0.5 - frameThick * 0.5, cz, trimMat);
  addBox(parent, w, frameThick, depth, x, y - h * 0.5 + frameThick * 0.5, cz, trimMat);
  addBox(parent, frameThick, innerH, depth, x - w * 0.5 + frameThick * 0.5, y, cz, trimMat);
  addBox(parent, frameThick, innerH, depth, x + w * 0.5 - frameThick * 0.5, y, cz, trimMat);

  // Thin sloped RCC chhajja cap on top of the boxed hood for golden-hour drip shadow
  addSlopedChhajja(
    parent,
    x,
    y + h * 0.5 + 0.048,
    wallZ,
    w + 0.08,
    depth + 0.08,
    dir,
    trimMat,
    shadowMat,
    0.048,
    0.032,
    0.032,
  );
  // Subtle underside drip shadow band beneath the sill
  addBox(parent, w - 0.04, 0.02, 0.06, x, y - h * 0.5 - 0.01, wallZ + dir * 0.03, shadowMat, false, true);
}

/**
 * Adds a tall vertical ground-floor window bay framed by projecting buff-tan fins,
 * with clearcoated dark security-grille glazing, 3D mullions, sloped hood cap, and a recessed slate-blue panel below.
 */
function addTallFramedBay(
  parent: THREE.Object3D,
  x: number,
  botY: number,
  topY: number,
  frontZ: number,
  w: number,
  frameThick: number,
  trimMat: THREE.Material,
  glassMat: THREE.Material,
  mullionMat: THREE.Material,
  shadowMat: THREE.Material,
  sidePilasterDepth = 0.24,
  transomGap = true,
  infillMat?: THREE.Material,
): void {
  const h = topY - botY;
  const cy = (botY + topY) * 0.5;
  const cz = frontZ + sidePilasterDepth * 0.5;
  // Projecting vertical cheek fins & top lintel hood
  addBox(parent, frameThick, h, sidePilasterDepth, x - w * 0.5 + frameThick * 0.5, cy, cz, trimMat);
  addBox(parent, frameThick, h, sidePilasterDepth, x + w * 0.5 - frameThick * 0.5, cy, cz, trimMat);
  addBox(parent, w, frameThick, sidePilasterDepth + 0.04, x, topY - frameThick * 0.5, cz + 0.02, trimMat);
  // Subtle sloped cap over the tall bay lintel
  addSlopedChhajja(
    parent,
    x,
    topY + 0.045,
    frontZ,
    w + 0.08,
    sidePilasterDepth + 0.1,
    1,
    trimMat,
    shadowMat,
    0.045,
    0.03,
    0.03,
  );

  // Upper dark grille window pane
  const innerW = w - frameThick * 2;
  const glassH = Math.min(1.18, h * 0.44);
  const glassTop = topY - frameThick - 0.14;
  if (transomGap) {
    // Narrow upper dark transom slot above mullion bar
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(innerW, 0.22), glassMat);
    slot.position.set(x, topY - frameThick - 0.11, frontZ + 0.022);
    parent.add(slot);
    addBox(parent, innerW + 0.02, 0.11, 0.12, x, glassTop - 0.12, frontZ + 0.06, trimMat);
  }
  const glassY = glassTop - 0.22 - glassH * 0.5;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(innerW, glassH), glassMat);
  pane.position.set(x, glassY, frontZ + 0.022);
  parent.add(pane);
  // Crisp 3D brushed dark-steel center mullion & transom bar
  addBox(parent, 0.026, glassH, 0.024, x, glassY, frontZ + 0.045, mullionMat, false, true);
  addBox(parent, innerW, 0.024, 0.024, x, glassY + glassH * 0.18, frontZ + 0.045, mullionMat, false, true);

  // Faded lavender-blue / slate-blue infill panel under the ground-floor window
  if (infillMat) {
    const sillY = glassY - glassH * 0.5;
    const infillH = sillY - botY - 0.06;
    if (infillH > 0.1) {
      addBox(parent, innerW + 0.02, 0.09, 0.14, x, sillY - 0.03, frontZ + 0.06, trimMat);
      addBox(parent, innerW, infillH, 0.04, x, botY + infillH * 0.5, frontZ + 0.03, infillMat, false, true);
    }
  }
}

/**
 * Adds a warm brass architectural wall sconce with glowing frosted glass lens.
 */
function addBrassSconce(
  parent: THREE.Object3D,
  x: number,
  y: number,
  wallZ: number,
  brassMat: THREE.Material,
  glowMat: THREE.Material,
): void {
  addBox(parent, 0.11, 0.18, 0.04, x, y, wallZ + 0.02, brassMat, false, true);
  addBox(parent, 0.13, 0.035, 0.12, x, y + 0.085, wallZ + 0.06, brassMat, false, true);
  addBox(parent, 0.09, 0.12, 0.08, x, y - 0.005, wallZ + 0.065, glowMat, false, false);
  addBox(parent, 0.11, 0.025, 0.1, x, y - 0.075, wallZ + 0.06, brassMat, false, true);
}

/**
 * Adds a low cast-concrete courtyard planter box with dark soil and soft matte foliage tufts,
 * seated flush on supportY.
 */
function addCourtyardPlanter(
  parent: THREE.Object3D,
  x: number,
  supportY: number,
  z: number,
  w: number,
  d: number,
  h: number,
  boxMat: THREE.Material,
  rimMat: THREE.Material,
  soilMat: THREE.Material,
  foliageMat: THREE.Material,
  seed: number,
): void {
  const rand = createRng(seed);
  // Base box flush on supportY
  addBox(parent, w, h, d, x, supportY + h * 0.5, z, boxMat, true, true);
  // Slight coping rim band at top
  addBox(parent, w + 0.06, 0.055, d + 0.06, x, supportY + h - 0.0275, z, rimMat, true, true);
  // Recessed dark soil bed sitting slightly proud of top inside rim
  addBox(parent, w - 0.12, 0.02, d - 0.12, x, supportY + h + 0.005, z, soilMat, false, true);

  const count = Math.max(3, Math.round(w * 2.6));
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const sx = x + THREE.MathUtils.lerp(-w * 0.34, w * 0.34, t) + (rand() - 0.5) * 0.06;
    const sz = z + (rand() - 0.5) * (d * 0.28);
    const r = 0.14 + rand() * 0.07;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), foliageMat);
    bush.scale.set(1.15, 0.78 + rand() * 0.28, 1.0 + rand() * 0.18);
    bush.position.set(sx, supportY + h + r * 0.58, sz);
    bush.rotation.set(rand() * 0.5, rand() * Math.PI, rand() * 0.5);
    bush.castShadow = true;
    bush.receiveShadow = true;
    parent.add(bush);
  }
}

/**
 * Adds a subtle framed architectural louver vent with angled slats over a dark recess.
 */
function addLouverVent(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  facing: '+z' | '-z' | '+x' | '-x',
  frameMat: THREE.Material,
  bladeMat: THREE.Material,
  recessMat: THREE.Material,
): void {
  const vent = new THREE.Group();
  vent.position.set(x, y, z);
  if (facing === '-z') vent.rotation.y = Math.PI;
  else if (facing === '+x') vent.rotation.y = Math.PI * 0.5;
  else if (facing === '-x') vent.rotation.y = -Math.PI * 0.5;

  const frameT = 0.045;
  const depth = 0.065;
  addBox(vent, w - frameT * 0.5, h - frameT * 0.5, 0.025, 0, 0, 0.014, recessMat, false, true);
  addBox(vent, w, frameT, depth, 0, h * 0.5 - frameT * 0.5, depth * 0.5, frameMat, false, true);
  addBox(vent, w, frameT, depth, 0, -h * 0.5 + frameT * 0.5, depth * 0.5, frameMat, false, true);
  addBox(vent, frameT, h - frameT * 2, depth, -w * 0.5 + frameT * 0.5, 0, depth * 0.5, frameMat, false, true);
  addBox(vent, frameT, h - frameT * 2, depth, w * 0.5 - frameT * 0.5, 0, depth * 0.5, frameMat, false, true);

  const innerH = h - frameT * 2;
  const blades = Math.max(3, Math.round(innerH / 0.095));
  const bladeGeo = new THREE.BoxGeometry(w - frameT * 2 - 0.01, 0.018, 0.05);
  for (let i = 0; i < blades; i += 1) {
    const t = blades === 1 ? 0.5 : (i + 0.5) / blades;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, -innerH * 0.5 + innerH * t, 0.042);
    blade.rotation.x = 0.48;
    blade.castShadow = false;
    blade.receiveShadow = true;
    vent.add(blade);
  }
  parent.add(vent);
}

/**
 * Adds a detailed corrugated steel roller-shutter door with horizontal ribs, top roll drum housing,
 * steel U-guide channels with galvanized wear strips, base rubber seal, threshold plate, and brass locks.
 */
function addRollerShutterDoor(
  parent: THREE.Object3D,
  sx: number,
  deckY: number,
  frontZ: number,
  shutterW: number,
  shutterH: number,
  shutterMat: THREE.Material,
  guideMat: THREE.Material,
  metalMat: THREE.Material,
  brassMat: THREE.Material,
  trimMat: THREE.Material,
  recessMat: THREE.Material,
): void {
  const shutterY = deckY + shutterH * 0.5 - 0.12;
  const landingTop = deckY - 0.04;
  // Main corrugated curtain panel
  addBox(parent, shutterW, shutterH, 0.1, sx, shutterY, frontZ + 0.03, shutterMat);

  // Subtle 3D corrugated horizontal slat ribs catching raking golden-hour light
  const ribCount = 13;
  const ribBottom = landingTop + 0.14;
  const ribTop = deckY + shutterH - 0.24;
  const ribGeo = new THREE.BoxGeometry(shutterW - 0.03, 0.022, 0.018);
  for (let i = 0; i < ribCount; i += 1) {
    const t = i / (ribCount - 1);
    const rib = new THREE.Mesh(ribGeo, guideMat);
    rib.position.set(sx, THREE.MathUtils.lerp(ribBottom, ribTop, t), frontZ + 0.088);
    rib.castShadow = false;
    rib.receiveShadow = true;
    parent.add(rib);
  }

  // Top rolled shutter drum housing hood directly underneath the sloped RCC chhajja
  const hoodY = deckY + shutterH - 0.16;
  addBox(parent, shutterW + 0.18, 0.17, 0.22, sx, hoodY, frontZ + 0.1, guideMat, true, true);
  addBox(parent, shutterW + 0.2, 0.024, 0.24, sx, hoodY - 0.085, frontZ + 0.11, metalMat, false, true);
  addBox(parent, shutterW + 0.06, 0.02, 0.08, sx, hoodY - 0.098, frontZ + 0.06, recessMat, false, true);

  // Side steel guide channels with galvanized inner wear strips & mounting collar tabs
  for (const side of [-1, 1] as const) {
    const gx = sx + side * (shutterW * 0.5 + 0.02);
    addBox(parent, 0.085, shutterH + 0.06, 0.135, gx, shutterY, frontZ + 0.055, guideMat, true, true);
    addBox(
      parent,
      0.018,
      shutterH - 0.06,
      0.022,
      sx + side * (shutterW * 0.5 - 0.008),
      shutterY,
      frontZ + 0.115,
      metalMat,
      false,
      true,
    );
    for (const by of [landingTop + 0.35, landingTop + 1.05, landingTop + 1.72]) {
      addBox(
        parent,
        0.045,
        0.055,
        0.024,
        gx + side * 0.05,
        by,
        frontZ + 0.016,
        metalMat,
        false,
        true,
      );
    }
  }

  // Heavy bottom T-bar, rubber weather seal, and grounded steel threshold strip
  addBox(parent, shutterW + 0.02, 0.065, 0.048, sx, landingTop + 0.062, frontZ + 0.085, guideMat, false, true);
  addBox(parent, shutterW + 0.02, 0.024, 0.054, sx, landingTop + 0.018, frontZ + 0.085, recessMat, false, true);
  addBox(parent, shutterW + 0.22, 0.024, 0.26, sx, landingTop + 0.012, frontZ + 0.15, metalMat, false, true);

  // Brushed brass central T-handle lock plate & twin side slide-latch pockets
  addBox(parent, 0.12, 0.065, 0.022, sx, deckY + 0.28, frontZ + 0.095, brassMat, false, true);
  addBox(parent, 0.07, 0.018, 0.018, sx, deckY + 0.28, frontZ + 0.112, metalMat, false, true);
  addBox(parent, 0.06, 0.04, 0.018, sx - shutterW * 0.36, deckY + 0.18, frontZ + 0.094, brassMat, false, true);
  addBox(parent, 0.06, 0.04, 0.018, sx + shutterW * 0.36, deckY + 0.18, frontZ + 0.094, brassMat, false, true);

  // Sloped cast-RCC rain-hood chhajja over each shutter with drip groove
  addSlopedChhajja(
    parent,
    sx,
    deckY + shutterH + 0.015,
    frontZ,
    shutterW + 0.36,
    0.46,
    1,
    trimMat,
    recessMat,
    0.1,
    0.055,
    0.075,
  );
}

/**
 * Adds a horizontal-bar black tubular railing between two 3D points.
 */
function addRailSegment(
  parent: THREE.Object3D,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  mat: THREE.Material,
  height = 0.78,
  posts = 6,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.05) return;

  const horiz = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, horiz);

  const barGeo = new THREE.BoxGeometry(0.036, 0.036, len);
  for (const frac of [1.0, 0.66, 0.34]) {
    const bar = new THREE.Mesh(barGeo, mat);
    bar.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + height * frac, (z0 + z1) * 0.5);
    bar.rotation.order = 'YXZ';
    bar.rotation.y = yaw;
    bar.rotation.x = -pitch;
    parent.add(bar);
  }

  const count = Math.max(2, posts);
  const postGeo = new THREE.BoxGeometry(0.04, height + 0.02, 0.04);
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const post = new THREE.Mesh(postGeo, mat);
    post.position.set(
      THREE.MathUtils.lerp(x0, x1, t),
      THREE.MathUtils.lerp(y0, y1, t) + height * 0.5,
      THREE.MathUtils.lerp(z0, z1, t),
    );
    parent.add(post);
  }
}

/**
 * Builds the GEC Sheikhpura Engineering Workshop / Lab faithfully matching realgeclab.png.
 * Footprint: 18 wide (X) x 10 deep (Z), grounded at y = 0, front facing +Z.
 * Features the monochrome khaki-tan stucco facade with flat buff-tan parapet,
 * deeply boxed projecting square grille windows (1-1-3-3 rhythm), tall framed lower
 * window bays, dark twin roll-up shutter doors served by a long concrete ramp with
 * black tubular handrail, recessed right entry bay & taller vertical stair tower,
 * raised metallic WORKSHOP lettering, and rooftop solar PV arrays behind the parapet.
 */
export function buildLab(parent: THREE.Group, openGround?: (root: THREE.Group) => void): void {
  const root = new THREE.Group();
  root.name = 'gec-workshop-lab';
  parent.add(root);

  const stuccoBump = createStuccoBumpTexture();
  const tanMat = new THREE.MeshStandardMaterial({
    map: createKhakiTanTexture(),
    bumpMap: stuccoBump,
    bumpScale: 0.018,
    roughness: 0.94,
    metalness: 0.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: createTrimTexture(),
    bumpMap: stuccoBump,
    bumpScale: 0.012,
    roughness: 0.9,
    metalness: 0.0,
  });
  const infillPanelMat = new THREE.MeshStandardMaterial({
    map: createInfillPanelTexture(),
    bumpMap: stuccoBump,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0.0,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    map: createPlinthTexture(),
    bumpMap: stuccoBump,
    bumpScale: 0.024,
    roughness: 0.93,
    metalness: 0.0,
  });
  const dampBaseMat = new THREE.MeshStandardMaterial({
    color: 0x524f47,
    bumpMap: stuccoBump,
    bumpScale: 0.028,
    roughness: 0.96,
    metalness: 0.0,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: createConcreteTexture(),
    roughness: 0.94,
    metalness: 0.0,
  });
  const rampDeckMat = new THREE.MeshStandardMaterial({
    map: createRampTexture(),
    roughness: 0.92,
    metalness: 0.0,
  });
  const roofDeckMat = new THREE.MeshStandardMaterial({
    map: createRoofDeckTexture(),
    roughness: 0.92,
    metalness: 0.0,
  });
  const pvMat = new THREE.MeshPhysicalMaterial({
    map: createSolarPvTexture(),
    roughness: 0.18,
    metalness: 0.35,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.5,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xa2acb4,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a45c,
    roughness: 0.26,
    metalness: 0.86,
    envMapIntensity: 1.35,
  });
  const blackRailMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e22,
    roughness: 0.3,
    metalness: 0.84,
    envMapIntensity: 1.25,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    map: createDarkShutterTexture(),
    bumpMap: createShutterBumpTexture(),
    bumpScale: 0.035,
    roughnessMap: createShutterRoughnessTexture(),
    roughness: 1.0,
    metalness: 0.84,
    envMapIntensity: 1.28,
  });
  const grilleGlassMat = new THREE.MeshPhysicalMaterial({
    map: createGrilleWindowTexture(),
    roughnessMap: createGrilleRoughnessTexture(),
    roughness: 1.0,
    metalness: 0.58,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.95,
    envMapIntensity: 1.65,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x181613,
    roughness: 0.96,
    metalness: 0.0,
  });
  const entryDoorMat = new THREE.MeshStandardMaterial({
    color: 0x4b3829,
    roughness: 0.72,
    metalness: 0.0,
  });
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b3,
    emissive: 0xffb347,
    emissiveIntensity: 1.15,
    roughness: 0.22,
    metalness: 0.0,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f26,
    roughness: 0.96,
    metalness: 0.0,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x4e6c38,
    roughness: 0.9,
    metalness: 0.0,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: createWorkshopSignTexture(),
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.24,
    metalness: 0.86,
    envMapIntensity: 1.32,
  });

  // 1. Concrete pad & forecourt apron (exact 18 x 10 footprint)
  addBox(root, 18.0, 0.08, 10.0, 0, 0.04, 0, concreteMat, false, true);
  const padTop = 0.08;
  // Grounded apron perimeter curb edge trim & subtle concrete expansion joints (flush, no Z-fighting)
  addBox(root, 18.0, 0.016, 0.18, 0, padTop + 0.008, 4.91, dampBaseMat, false, true);
  addBox(root, 18.0, 0.016, 0.18, 0, padTop + 0.008, -4.91, dampBaseMat, false, true);
  addBox(root, 0.18, 0.016, 9.64, -8.91, padTop + 0.008, 0, dampBaseMat, false, true);
  addBox(root, 0.18, 0.016, 9.64, 8.91, padTop + 0.008, 0, dampBaseMat, false, true);
  for (const jx of [-5.85, -2.55, 1.35, 4.15, 6.15]) {
    addBox(root, 0.024, 0.004, 1.48, jx, padTop + 0.002, 4.08, darkRecessMat, false, true);
  }
  addBox(root, 17.6, 0.004, 0.024, 0, padTop + 0.002, 3.62, darkRecessMat, false, true);
  // Subtle storm-drain trench channel with galvanized grating bars across front forecourt
  const drainZ = 4.22;
  addBox(root, 14.4, 0.006, 0.24, 0, padTop + 0.003, drainZ, darkRecessMat, false, true);
  addBox(root, 14.46, 0.012, 0.032, 0, padTop + 0.006, drainZ - 0.13, metalMat, false, true);
  addBox(root, 14.46, 0.012, 0.032, 0, padTop + 0.006, drainZ + 0.13, metalMat, false, true);
  for (let gx = -7.0; gx <= 7.0; gx += 0.35) {
    addBox(root, 0.022, 0.01, 0.22, gx, padTop + 0.006, drainZ, metalMat, false, true);
  }
  // Low concrete safety bollard stops flanking bottom toe of ramp & right entry
  for (const [bx, bz] of [[1.56, 3.16], [5.88, 2.38]] as const) {
    addBox(root, 0.16, 0.04, 0.16, bx, padTop + 0.02, bz, dampBaseMat, false, true);
    addBox(root, 0.12, 0.48, 0.12, bx, padTop + 0.28, bz, trimMat, true, true);
    addBox(root, 0.128, 0.045, 0.128, bx, padTop + 0.46, bz, metalMat, false, true);
  }

  // Main monochrome tan workshop wing (X: -8.35..+4.15, Z: -4.1..+1.95)
  const mainW = 12.5;
  const mainCenterX = -2.1;
  const mainD = 6.05;
  const mainCenterZ = -1.075;
  const frontZ = 1.95;
  const backZ = -4.1;
  const plinthH = 0.56;
  const deckY = padTop + plinthH; // 0.64
  const wallTopY = 5.18;
  const parapetTopY = 5.88;
  const wallH = wallTopY - padTop;

  // Main building volume & flat parapet
  addBox(root, mainW, wallH, mainD, mainCenterX, padTop + wallH * 0.5, mainCenterZ, tanMat);
  // Crisp flat buff-tan parapet fascia band wrapping all 4 sides (non-overlapping corners to avoid Z-fighting)
  const paraH = parapetTopY - wallTopY; // 0.70
  addBox(root, mainW + 0.14, paraH, 0.26, mainCenterX, wallTopY + paraH * 0.5, frontZ - 0.08, trimMat);
  addBox(root, mainW + 0.14, paraH, 0.26, mainCenterX, wallTopY + paraH * 0.5, backZ + 0.08, trimMat);
  addBox(root, 0.26, paraH, mainD - 0.42, -8.35 + 0.08, wallTopY + paraH * 0.5, mainCenterZ, trimMat);
  addBox(root, 0.26, paraH, mainD - 0.42, 4.15 - 0.08, wallTopY + paraH * 0.5, mainCenterZ, trimMat);
  // Subtle overhanging parapet coping cap + dark soffit drip reveal & galvanized flashing lip
  addBox(root, mainW + 0.22, 0.055, 0.34, mainCenterX, parapetTopY + 0.0275, frontZ - 0.08, trimMat);
  addBox(root, mainW + 0.22, 0.055, 0.34, mainCenterX, parapetTopY + 0.0275, backZ + 0.08, trimMat);
  addBox(root, 0.34, 0.055, mainD - 0.5, -8.35 + 0.08, parapetTopY + 0.0275, mainCenterZ, trimMat);
  addBox(root, 0.34, 0.055, mainD - 0.5, 4.15 - 0.08, parapetTopY + 0.0275, mainCenterZ, trimMat);
  addBox(root, mainW + 0.26, 0.022, 0.036, mainCenterX, parapetTopY + 0.066, frontZ + 0.09, metalMat, false, true);
  addBox(root, mainW + 0.26, 0.022, 0.036, mainCenterX, parapetTopY + 0.066, backZ - 0.09, metalMat, false, true);
  addBox(root, 0.036, 0.022, mainD - 0.46, -8.35 - 0.09, parapetTopY + 0.066, mainCenterZ, metalMat, false, true);
  addBox(root, mainW + 0.16, 0.024, 0.04, mainCenterX, parapetTopY - 0.012, frontZ + 0.06, darkRecessMat, false, true);
  addBox(root, mainW + 0.16, 0.024, 0.04, mainCenterX, parapetTopY - 0.012, backZ - 0.06, darkRecessMat, false, true);
  addBox(root, 0.04, 0.024, mainD - 0.44, -8.35 - 0.06, parapetTopY - 0.012, mainCenterZ, darkRecessMat, false, true);
  // Subtle left-end architectural gable/eave overhang band to sharpen side silhouette
  addBox(root, 0.16, 0.14, mainD + 0.12, -8.35 - 0.06, 4.88, mainCenterZ, trimMat);
  addBox(root, 0.16, 0.14, mainD + 0.12, -8.35 - 0.06, 3.04, mainCenterZ, trimMat);
  // Recessed flat concrete roof deck
  addBox(root, mainW - 0.44, 0.08, mainD - 0.44, mainCenterX, wallTopY + 0.04, mainCenterZ, roofDeckMat, false, true);

  // Damp-course plinth skirt (non-overlapping outer shell) + basal moisture band & contact AO
  addBox(root, mainW + 0.1, 0.24, mainD + 0.08, mainCenterX, padTop + 0.12, mainCenterZ, plinthMat);
  addBox(root, mainW + 0.12, 0.065, mainD + 0.1, mainCenterX, padTop + 0.0325, mainCenterZ, dampBaseMat, false, true);
  addBox(root, mainW + 0.16, 0.012, 0.03, mainCenterX, padTop + 0.006, frontZ + 0.06, darkRecessMat, false, true);
  addBox(root, mainW + 0.16, 0.012, 0.03, mainCenterX, padTop + 0.006, backZ - 0.06, darkRecessMat, false, true);
  addBox(root, mainW + 0.14, 0.035, 0.08, mainCenterX, padTop + 0.2575, frontZ + 0.04, trimMat);
  addBox(root, mainW + 0.14, 0.035, 0.08, mainCenterX, padTop + 0.2575, backZ - 0.04, trimMat);
  addBox(root, 0.08, 0.035, mainD + 0.04, -8.35 - 0.04, padTop + 0.2575, mainCenterZ, trimMat);
  addBox(root, mainW + 0.18, 0.14, 0.2, mainCenterX, 3.04, frontZ + 0.06, trimMat);
  addBox(root, mainW + 0.18, 0.14, 0.2, mainCenterX, 4.88, frontZ + 0.06, trimMat);
  addBox(root, mainW + 0.18, 0.02, 0.06, mainCenterX, 2.96, frontZ + 0.04, darkRecessMat, false, true);
  addBox(root, mainW + 0.18, 0.02, 0.06, mainCenterX, 4.8, frontZ + 0.04, darkRecessMat, false, true);
  addBox(root, mainW + 0.18, 0.14, 0.2, mainCenterX, 3.04, backZ - 0.06, trimMat);
  addBox(root, mainW + 0.18, 0.14, 0.2, mainCenterX, 4.88, backZ - 0.06, trimMat);
  addBox(root, mainW + 0.18, 0.02, 0.06, mainCenterX, 2.96, backZ - 0.04, darkRecessMat, false, true);
  addBox(root, mainW + 0.18, 0.02, 0.06, mainCenterX, 4.8, backZ - 0.04, darkRecessMat, false, true);

  // Subtle louver vents along left (-X) side wall to detail the end elevation
  addLouverVent(root, -8.35, 4.25, -2.35, 1.05, 0.52, '-x', metalMat, blackRailMat, darkRecessMat);
  addLouverVent(root, -8.35, 4.25, 0.15, 1.05, 0.52, '-x', metalMat, blackRailMat, darkRecessMat);

  // Vertical structural pilasters & buff-tan rainwater downspout pipes along front facade
  for (const px of [-8.28, -5.85, -0.05, 4.02]) {
    addBox(root, 0.28, wallTopY - padTop + 0.04, 0.22, px, padTop + (wallTopY - padTop) * 0.5, frontZ + 0.08, trimMat);
  }
  // Rainwater downspouts tucked neatly inside left-mid and right-end bays with steel strap collars & splash blocks
  for (const dx of [-3.95, 3.84]) {
    addBox(root, 0.09, wallTopY - padTop, 0.09, dx, padTop + (wallTopY - padTop) * 0.5, frontZ + 0.12, trimMat);
    for (const cy of [1.2, 2.8, 4.4]) {
      addBox(root, 0.12, 0.035, 0.11, dx, cy, frontZ + 0.12, metalMat, false, true);
    }
  }
  // Splash block at base of -3.95 downspout sits on ramp landing top (deckY - 0.04), and 3.84 sits on padTop
  addBox(root, 0.24, 0.036, 0.34, -3.95, deckY - 0.04 + 0.018, frontZ + 0.26, dampBaseMat, false, true);
  addBox(root, 0.26, 0.04, 0.38, 3.84, padTop + 0.02, frontZ + 0.28, dampBaseMat, false, true);

  // 2. Right recessed entry bay (X: +4.15..+6.15) & taller vertical stair tower (X: +6.15..+8.25)
  const entryCenterX = 5.15;
  const entryTopY = 6.38;
  const entryFrontZ = 1.62; // Recessed slightly behind main facade!
  const entryD = entryFrontZ - backZ; // 5.72
  addBox(root, 2.0, entryTopY - padTop, entryD, entryCenterX, padTop + (entryTopY - padTop) * 0.5, (entryFrontZ + backZ) * 0.5, tanMat);
  // Damp-course plinth skirt wrapping entry bay front & rear (strictly within X: 4.15..6.15)
  addBox(root, 1.98, 0.24, 0.06, entryCenterX, padTop + 0.12, entryFrontZ + 0.03, plinthMat);
  addBox(root, 1.98, 0.065, 0.08, entryCenterX, padTop + 0.0325, entryFrontZ + 0.04, dampBaseMat, false, true);
  addBox(root, 1.98, 0.24, 0.06, entryCenterX, padTop + 0.12, backZ - 0.03, plinthMat);
  addBox(root, 1.98, 0.065, 0.08, entryCenterX, padTop + 0.0325, backZ - 0.04, dampBaseMat, false, true);
  // Subtle buff-tan upper band across entry bay + crisp roof coping overhang & louver vent
  addBox(root, 2.06, 0.42, 0.18, entryCenterX, 5.56, entryFrontZ + 0.04, trimMat);
  addBox(root, 2.06, 0.08, entryD + 0.14, entryCenterX, entryTopY + 0.04, (entryFrontZ + backZ) * 0.5, trimMat);
  addLouverVent(root, entryCenterX, 6.04, entryFrontZ, 0.92, 0.34, '+z', metalMat, blackRailMat, darkRecessMat);
  // Dark recessed entry doorway shadow alcove on ground floor + timber door with brass hardware + 2 wide concrete steps
  addBox(root, 0.96, 2.48, 0.36, 4.72, padTop + 0.28 + 1.24, entryFrontZ - 0.1, darkRecessMat, false, true);
  addBox(root, 0.84, 2.28, 0.06, 4.72, padTop + 0.28 + 1.14, entryFrontZ - 0.04, entryDoorMat, false, true);
  addBox(root, 0.84, 0.2, 0.02, 4.72, padTop + 0.28 + 0.1, entryFrontZ - 0.005, brassMat, false, true);
  addBox(root, 0.032, 0.34, 0.055, 5.02, padTop + 0.28 + 1.08, entryFrontZ + 0.015, brassMat, false, true);
  addBox(root, 1.32, 0.14, 0.42, 4.72, padTop + 0.07, entryFrontZ + 0.16, trimMat, false, true);
  addBox(root, 1.28, 0.14, 0.26, 4.72, padTop + 0.21, entryFrontZ + 0.05, trimMat, false, true);
  // Sloped RCC chhajja canopy over entry doorway & warm brass flanking sconce
  addSlopedChhajja(root, 4.72, padTop + 2.98, entryFrontZ, 1.56, 0.56, 1, trimMat, darkRecessMat, 0.11, 0.055, 0.085);
  addBrassSconce(root, 5.32, 2.42, entryFrontZ, brassMat, sconceGlowMat);
  // Small boxed meter/vent window beside doorway
  addBoxedWindow(root, 5.62, 1.82, entryFrontZ, 0.86, 0.64, 0.18, 0.1, trimMat, grilleGlassMat, blackRailMat, darkRecessMat);
  // Upper boxed square grille window centered above entry alcove
  addBoxedWindow(root, 5.15, 4.02, entryFrontZ, 1.12, 1.02, 0.28, 0.12, trimMat, grilleGlassMat, blackRailMat, darkRecessMat);

  // Tall projecting vertical stair tower at far right (+X)
  const towerX = 7.2;
  const towerW = 2.1;
  const towerFrontZ = 2.12; // Steps slightly forward of main facade
  const towerD = towerFrontZ - backZ; // 6.22
  const towerTopY = 6.72;
  addBox(root, towerW, towerTopY - padTop, towerD, towerX, padTop + (towerTopY - padTop) * 0.5, (towerFrontZ + backZ) * 0.5, tanMat);
  // Damp-course plinth skirt wrapping stair tower front & outer side (flush on padTop)
  addBox(root, towerW + 0.08, 0.24, towerD + 0.08, towerX, padTop + 0.12, (towerFrontZ + backZ) * 0.5, plinthMat);
  addBox(root, towerW + 0.12, 0.065, towerD + 0.12, towerX, padTop + 0.0325, (towerFrontZ + backZ) * 0.5, dampBaseMat, false, true);
  addBox(root, 0.08, 0.035, towerD + 0.04, towerX + towerW * 0.5 + 0.04, padTop + 0.2575, (towerFrontZ + backZ) * 0.5, trimMat);
  // Crisp flat cap, eave shadow reveal, flashing lip & thin vertical buff-tan corner pilasters framing tower
  addBox(root, towerW + 0.12, 0.16, 0.26, towerX, towerTopY - 0.14, towerFrontZ - 0.05, trimMat);
  addBox(root, towerW + 0.22, 0.16, towerD + 0.18, towerX, towerTopY + 0.08, (towerFrontZ + backZ) * 0.5, trimMat);
  addBox(root, towerW + 0.26, 0.022, towerD + 0.22, towerX, towerTopY + 0.171, (towerFrontZ + backZ) * 0.5, metalMat, false, true);
  addBox(root, towerW + 0.16, 0.024, 0.04, towerX, towerTopY - 0.012, towerFrontZ + 0.06, darkRecessMat, false, true);
  addBox(root, 0.04, 0.024, towerD + 0.12, towerX + towerW * 0.5 + 0.06, towerTopY - 0.012, (towerFrontZ + backZ) * 0.5, darkRecessMat, false, true);
  addBox(root, 0.22, towerTopY - padTop - 0.06, 0.22, towerX - towerW * 0.5 + 0.06, padTop + (towerTopY - padTop - 0.06) * 0.5, towerFrontZ + 0.04, trimMat);
  addBox(root, 0.22, towerTopY - padTop - 0.06, 0.22, towerX + towerW * 0.5 - 0.06, padTop + (towerTopY - padTop - 0.06) * 0.5, towerFrontZ + 0.04, trimMat);
  // Subtle louver vents on right (+X) stair tower side wall
  addLouverVent(root, towerX + towerW * 0.5, 5.85, -1.05, 0.88, 0.42, '+x', metalMat, blackRailMat, darkRecessMat);
  addLouverVent(root, towerX + towerW * 0.5, 3.65, -1.05, 0.88, 0.42, '+x', metalMat, blackRailMat, darkRecessMat);

  // Three vertically linked stair-landing windows in continuous buff-tan surround frame with 3D mullions & drip hoods
  const stWinW = 1.06;
  addBox(root, 0.14, 5.6, 0.2, towerX - stWinW * 0.5 - 0.05, padTop + 2.8, towerFrontZ + 0.06, trimMat);
  addBox(root, 0.14, 5.6, 0.2, towerX + stWinW * 0.5 + 0.05, padTop + 2.8, towerFrontZ + 0.06, trimMat);
  for (const wy of [1.45, 3.25, 5.05]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(stWinW - 0.04, 0.96), grilleGlassMat);
    pane.position.set(towerX, wy, towerFrontZ + 0.025);
    root.add(pane);
    addBox(root, 0.028, 0.94, 0.024, towerX, wy, towerFrontZ + 0.048, blackRailMat, false, true);
    addBox(root, stWinW - 0.04, 0.026, 0.024, towerX, wy + 0.12, towerFrontZ + 0.048, blackRailMat, false, true);
    addBox(root, stWinW + 0.24, 0.14, 0.22, towerX, wy + 0.52, towerFrontZ + 0.07, trimMat);
    addBox(root, stWinW + 0.24, 0.12, 0.2, towerX, wy - 0.51, towerFrontZ + 0.06, trimMat);
    addSlopedChhajja(root, towerX, wy + 0.635, towerFrontZ, stWinW + 0.3, 0.3, 1, trimMat, darkRecessMat, 0.048, 0.032, 0.032);
  }
  // Rainwater pipe along far-right corner with steel straps & concrete splash block
  addBox(root, 0.09, towerTopY - padTop - 0.04, 0.09, 8.16, padTop + (towerTopY - padTop - 0.04) * 0.5, towerFrontZ + 0.08, trimMat);
  for (const cy of [1.4, 3.2, 5.0]) {
    addBox(root, 0.12, 0.035, 0.11, 8.16, cy, towerFrontZ + 0.08, metalMat, false, true);
  }
  addBox(root, 0.26, 0.04, 0.36, 8.16, padTop + 0.02, towerFrontZ + 0.24, dampBaseMat, false, true);

  // 3. Upper-floor deeply boxed square grille windows (faithful 1 - 1 - 3 - 3 rhythm from realgeclab.png!)
  const upperWinY = 4.02;
  const upperWinSpecs: Array<{ x: number; w: number; h: number }> = [
    // Far left bay (1)
    { x: -7.15, w: 0.96, h: 0.96 },
    // Left-mid bay (1)
    { x: -4.95, w: 1.0, h: 0.96 },
    // Three grouped windows over twin shutter doors & WORKSHOP lettering
    { x: -3.15, w: 0.92, h: 0.96 },
    { x: -2.02, w: 0.92, h: 0.96 },
    { x: -0.9, w: 0.92, h: 0.96 },
    // Three wider spaced windows over right tall-framed bays
    { x: 0.8, w: 1.08, h: 0.98 },
    { x: 2.08, w: 1.08, h: 0.98 },
    { x: 3.32, w: 1.08, h: 0.98 },
  ];
  for (const win of upperWinSpecs) {
    addBoxedWindow(root, win.x, upperWinY, frontZ, win.w, win.h, 0.26, 0.11, trimMat, grilleGlassMat, blackRailMat, darkRecessMat);
  }
  // Subtle round exhaust vents above the rightmost 3 upper windows
  for (const vx of [0.8, 2.08, 3.32]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), darkRecessMat);
    vent.rotation.x = Math.PI * 0.5;
    vent.position.set(vx, 4.7, frontZ + 0.02);
    root.add(vent);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 6, 14), metalMat);
    rim.position.set(vx, 4.7, frontZ + 0.05);
    root.add(rim);
  }

  // Rear (-Z) matching boxed upper grille windows & subtle louver vents so 360° orbit reads cleanly
  for (const rx of [-7.0, -4.6, -2.2, 0.2, 2.6, 5.2]) {
    addBoxedWindow(root, rx, upperWinY, backZ, 1.0, 0.92, -0.22, 0.11, trimMat, grilleGlassMat, blackRailMat, darkRecessMat);
  }
  for (const rx of [-3.4, -0.9, 1.4]) {
    addLouverVent(root, rx, 4.62, backZ, 0.72, 0.28, '-z', metalMat, blackRailMat, darkRecessMat);
  }
  for (const rx of [-7.0, -4.6, -2.2, 0.2, 2.6]) {
    addBoxedWindow(root, rx, 1.88, backZ, 1.0, 1.02, -0.18, 0.1, trimMat, grilleGlassMat, blackRailMat, darkRecessMat);
    addBox(root, 0.82, 1.12, 0.04, rx, 0.78, backZ - 0.03, infillPanelMat, false, true);
  }

  // 4. Ground-floor twin dark roll-up shutter doors + tall framed bays (exact realgeclab.png layout!)
  // Far-left tall framed window bay
  addTallFramedBay(root, -7.25, padTop + 0.18, 2.75, frontZ, 1.05, 0.12, trimMat, grilleGlassMat, blackRailMat, darkRecessMat, 0.22, true, infillPanelMat);

  // Twin side-by-side dark charcoal roll-up shutter doors with 3D ribs, guide channels, threshold & chhajjas
  const shutterW = 1.38;
  const shutterH = 1.98;
  for (const sx of [-4.85, -3.22]) {
    addRollerShutterDoor(
      root,
      sx,
      deckY,
      frontZ,
      shutterW,
      shutterH,
      shutterMat,
      blackRailMat,
      metalMat,
      brassMat,
      trimMat,
      darkRecessMat,
    );
  }
  // Subtle warm brass wall sconce lighting the twin shutter landing
  addBrassSconce(root, -4.035, 2.52, frontZ, brassMat, sconceGlowMat);

  // Raised metallic WORKSHOP lettering directly on tan stucco between stringcourse and upper windows
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 0.36), signMat);
  signPlane.position.set(-2.3, 3.32, frontZ + 0.04);
  root.add(signPlane);

  // Two tall framed bays right of the twin shutters (behind upper end of ramp)
  for (const bx of [-1.92, -0.78]) {
    addTallFramedBay(root, bx, padTop + 0.18, 2.86, frontZ, 0.96, 0.11, trimMat, grilleGlassMat, blackRailMat, darkRecessMat, 0.22, true, infillPanelMat);
  }

  // Three prominent tall framed bays right of the central pilaster
  for (const bx of [0.8, 2.08, 3.32]) {
    addTallFramedBay(root, bx, padTop + 0.18, 2.86, frontZ, 1.08, 0.12, trimMat, grilleGlassMat, blackRailMat, darkRecessMat, 0.24, true, infillPanelMat);
  }

  // 5. Long accessible concrete ramp with crisp black horizontal tubular handrail
  // Flat upper landing in front of the twin shutter doors (X: -5.8..-2.55)
  const rampFrontZ = frontZ + 1.25; // +3.20
  const rampMidZ = (frontZ + rampFrontZ) * 0.5;
  const rampD = rampFrontZ - frontZ; // 1.25
  addBox(root, 3.25, plinthH - 0.04, rampD, -4.175, padTop + (plinthH - 0.04) * 0.5, rampMidZ, rampDeckMat, false, true);
  // Sloping wedge ramp running rightwards from X = -2.55 down to apron level at X = +1.35
  const rampShape = new THREE.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(3.9, 0);
  rampShape.lineTo(0, plinthH - 0.04);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: rampD, bevelEnabled: false });
  rampGeo.translate(-2.55, padTop, frontZ);
  const rampMesh = new THREE.Mesh(rampGeo, rampDeckMat);
  rampMesh.castShadow = true;
  rampMesh.receiveShadow = true;
  root.add(rampMesh);

  // Full black horizontal tubular handrail along top landing & sloped ramp front edge
  addRailSegment(root, -5.75, deckY - 0.04, rampFrontZ - 0.06, -2.55, deckY - 0.04, rampFrontZ - 0.06, blackRailMat, 0.78, 4);
  addRailSegment(root, -2.55, deckY - 0.04, rampFrontZ - 0.06, 1.35, padTop + 0.02, rampFrontZ - 0.06, blackRailMat, 0.78, 5);
  // Left end return guard rail
  addRailSegment(root, -5.75, deckY - 0.04, rampFrontZ - 0.06, -5.75, deckY - 0.04, frontZ + 0.12, blackRailMat, 0.78, 2);

  // Subtle flush courtyard planters framing the left bay & right stair tower (strictly inside 18x10 pad, clear of ramp/entry)
  addCourtyardPlanter(root, -7.25, padTop, 3.05, 1.65, 0.62, 0.44, plinthMat, trimMat, soilMat, foliageMat, 4391);
  addCourtyardPlanter(root, 7.2, padTop, 3.05, 1.65, 0.62, 0.44, plinthMat, trimMat, soilMat, foliageMat, 4421);

  // 6. Retained rooftop solar PV arrays mounted neatly behind the flat buff-tan parapet (2 rows x 3 columns)
  for (const rz of [-2.45, 0.15]) {
    for (const ax of [-5.8, -2.1, 1.6]) {
      const tilt = 0.22;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.06, 1.92), pvMat);
      panel.position.set(ax, wallTopY + 0.44, rz);
      panel.rotation.x = tilt;
      panel.castShadow = true;
      panel.receiveShadow = true;
      root.add(panel);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.04, 2.0), metalMat);
      frame.position.set(
        ax,
        wallTopY + 0.44 - Math.cos(tilt) * 0.05,
        rz + Math.sin(tilt) * 0.05,
      );
      frame.rotation.x = tilt;
      root.add(frame);

      for (const lx of [-1.2, 1.2]) {
        addBox(root, 0.08, 0.24, 0.08, ax + lx, wallTopY + 0.16, rz + 0.72, metalMat);
        addBox(root, 0.08, 0.62, 0.08, ax + lx, wallTopY + 0.35, rz - 0.72, metalMat);
      }
    }
  }

  // Merge all static meshes by material for low draw calls
  openGround?.(root);
  mergeStaticGroup(root);
}
