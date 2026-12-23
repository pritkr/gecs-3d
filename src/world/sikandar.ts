import * as THREE from 'three';
import { mergeStaticGroup } from './batch';
import {
  buildUnifiedShopShell,
  createShopExteriorMaterials,
  SHOP_AWNING_BACK_Y,
  SHOP_AWNING_BACK_Z,
  SHOP_AWNING_FRONT_Y,
  SHOP_AWNING_FRONT_Z,
  SHOP_SIGN_Y,
  SHOP_SIGN_Z,
  SHOP_W,
} from './shopExterior';

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d') ?? null;
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function createPlasterTextures(seed: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rand = createRng(seed);
  const map = makeTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#e6dfd1';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 18 + rand() * 52;
        const shade = 224 + Math.round((rand() - 0.5) * 26);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${shade}, ${shade - 3}, ${shade - 9}, 0.16)`);
        g.addColorStop(1, `rgba(${shade}, ${shade - 3}, ${shade - 9}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 900; i++) {
        const v = rand() > 0.5 ? 255 : 196;
        ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 6}, ${0.04 + rand() * 0.06})`;
        ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.5, 1 + rand() * 2);
      }
    },
    true,
    2,
    1.5,
  );
  const bumpMap = makeTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const lw = 14 + rand() * 34;
        const lh = 4 + rand() * 12;
        const v = 108 + Math.round(rand() * 44);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.18)`;
        ctx.fillRect(x, y, lw, lh);
      }
      for (let i = 0; i < 1200; i++) {
        const v = 88 + Math.round(rand() * 82);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.25)`;
        ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
      }
    },
    false,
    2,
    1.5,
  );
  return { map, bumpMap };
}

function createFloorTextures(seed: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rand = createRng(seed);
  const map = makeTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d1cbc0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 16 + rand() * 48;
        const v = 198 + Math.round((rand() - 0.5) * 44);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${v}, ${v - 2}, ${v - 6}, 0.18)`);
        g.addColorStop(1, `rgba(${v}, ${v - 2}, ${v - 6}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 1400; i++) {
        const v = 148 + Math.round(rand() * 90);
        ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 5}, ${0.08 + rand() * 0.1})`;
        ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.2, 1 + rand() * 2.2);
      }
    },
    true,
    3,
    2,
  );
  const bumpMap = makeTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        const v = 76 + Math.round(rand() * 106);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.32)`;
        ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.4, 1 + rand() * 2.4);
      }
    },
    false,
    3,
    2,
  );
  return { map, bumpMap };
}

function createTeakTextures(seed: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rand = createRng(seed);
  const map = makeTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#ebe2d7';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const wave = Math.sin(y * 0.08) * 10;
        const v = 210 + Math.round(wave + (rand() - 0.5) * 28);
        ctx.fillStyle = `rgba(${v}, ${v - 14}, ${v - 26}, ${0.22 + rand() * 0.18})`;
        ctx.fillRect(0, y, w, 1 + rand() * 2.2);
      }
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(110, 72, 46, ${0.05 + rand() * 0.08})`;
        ctx.fillRect(0, rand() * h, w, 1 + rand() * 3);
      }
    },
    true,
    1.5,
    1,
  );
  const bumpMap = makeTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const v = 104 + Math.round(Math.sin(y * 0.11) * 18 + (rand() - 0.5) * 32);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.45)`;
        ctx.fillRect(0, y, w, 1.5);
      }
    },
    false,
    1.5,
    1,
  );
  return { map, bumpMap };
}

function createBrushedMetalBump(seed: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        const v = 110 + Math.round((rand() - 0.5) * 36);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.45)`;
        ctx.fillRect(0, y, w, 1);
      }
    },
    false,
    2,
    1,
  );
}

function createFabricBump(seed: number): THREE.CanvasTexture {
  const rand = createRng(seed);
  return makeTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#7e7e7e';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const check = ((x + y) >> 1) & 1;
          const v = (check ? 142 : 108) + Math.round((rand() - 0.5) * 16);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    false,
    4,
    4,
  );
}

function createCopierLcdTexture(): THREE.CanvasTexture {
  return makeTexture(
    256,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#74b5b1';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#386361';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#183735';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('READY  A4', 18, 40);
      ctx.font = 'bold 22px monospace';
      ctx.fillText('100%  QTY:01', 18, 72);
    },
    true,
  );
}

function createContactShadowTexture(): THREE.CanvasTexture {
  return makeTexture(
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0, 'rgba(38, 30, 22, 0.42)');
      g.addColorStop(0.55, 'rgba(42, 34, 25, 0.20)');
      g.addColorStop(1, 'rgba(42, 34, 25, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    true,
  );
}

function createServiceBoardTexture(): THREE.CanvasTexture {
  const rand = createRng(521);
  return makeTexture(
    256,
    340,
    (ctx, w, h) => {
      // Deep warm slate-indigo chalkboard base
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#1f2b38');
      bg.addColorStop(0.55, '#19232e');
      bg.addColorStop(1, '#141c26');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle chalk smudge mottling
      for (let i = 0; i < 20; i += 1) {
        const mx = rand() * w;
        const my = rand() * h;
        const mr = 18 + rand() * 44;
        const mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
        mg.addColorStop(0, `rgba(228, 226, 214, ${0.025 + rand() * 0.045})`);
        mg.addColorStop(1, 'rgba(228, 226, 214, 0)');
        ctx.fillStyle = mg;
        ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      }

      // Retro double chalk border
      ctx.strokeStyle = 'rgba(246, 228, 182, 0.72)';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = 'rgba(148, 184, 218, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(16, 16, w - 32, h - 32);

      // Header
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffdf95';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText('SERVICES', w / 2, 48);

      ctx.strokeStyle = 'rgba(255, 223, 149, 0.68)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 72);
      ctx.lineTo(w - 42, 72);
      ctx.stroke();

      // Clean chalk list (NO fabricated prices)
      const items = [
        '• Photocopy',
        '• Color Print',
        '• Spiral Binding',
        '• Lamination',
        '• ID / Passport',
        '• Scan & Typing',
      ];
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(244, 240, 228, 0.9)';
      ctx.font = '600 19px Georgia, serif';
      items.forEach((item, idx) => {
        const y = 108 + idx * 31;
        ctx.fillText(item, 30, y);
        ctx.fillStyle = 'rgba(244, 224, 178, 0.14)';
        ctx.fillRect(30, y + 14, w - 60, 1);
        ctx.fillStyle = 'rgba(244, 240, 228, 0.9)';
      });

      ctx.strokeStyle = 'rgba(255, 223, 149, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(48, 294);
      ctx.lineTo(w - 48, 294);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f2ca7e';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('QUICK SERVICE', w / 2, 312);
    },
    true,
  );
}

function createGlassJarGeo(radius: number, height: number): THREE.BufferGeometry {
  const neckR = radius * 0.78;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.86, 0.0),
    new THREE.Vector2(radius * 0.96, height * 0.06),
    new THREE.Vector2(radius, height * 0.14),
    new THREE.Vector2(radius, height * 0.78),
    new THREE.Vector2(radius * 0.93, height * 0.88),
    new THREE.Vector2(neckR, height * 0.94),
    new THREE.Vector2(neckR, height),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function board(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const rand = createRng(409);
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 320;
  const c = canvas.getContext('2d') ?? null;
  if (c) {
    const bg = c.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, '#18508f');
    bg.addColorStop(0.55, '#144780');
    bg.addColorStop(1, '#0f3664');
    c.fillStyle = bg;
    c.fillRect(0, 0, 2048, 320);
    // Subtle sun-fade highlight along top edge & weathered lower band.
    const sheen = c.createLinearGradient(0, 0, 0, 120);
    sheen.addColorStop(0, 'rgba(255, 232, 186, 0.14)');
    sheen.addColorStop(1, 'rgba(255, 232, 186, 0)');
    c.fillStyle = sheen;
    c.fillRect(0, 0, 2048, 120);

    c.strokeStyle = '#ffedbb';
    c.lineWidth = 7;
    c.strokeRect(16, 15, 2016, 290);
    c.strokeStyle = 'rgba(8, 34, 72, 0.42)';
    c.lineWidth = 3;
    c.strokeRect(24, 23, 2000, 274);

    c.textAlign = 'center';
    c.font = '900 176px "Arial Black", sans-serif';
    c.fillStyle = '#082654';
    c.fillText('SIKANDAR PHOTOCOPY', 1029, 179, 1920);
    c.fillStyle = '#fff1c4';
    c.fillText('SIKANDAR PHOTOCOPY', 1024, 172, 1920);
    c.font = 'bold 91px "Kohinoor Devanagari", sans-serif';
    c.fillStyle = '#082654';
    c.fillText('सिकंदर फोटो कॉपी', 1028, 280, 1150);
    c.fillStyle = '#fff1c4';
    c.fillText('सिकंदर फोटो कॉपी', 1024, 276, 1150);
    for (const x of [95, 1500]) c.fillRect(x, 244, 453, 5);
    for (let i = 0; i < 950; i++) {
      c.fillStyle = i % 2 ? '#f4dda51e' : '#12274728';
      c.fillRect((i * 719) % 2048, (i * 113) % 320, 2 + (i % 14), 1 + (i % 3));
    }
    // Fine edge dust & micro-scuffs near corners.
    for (let i = 0; i < 180; i++) {
      const edgeX = rand() < 0.5 ? rand() * 140 : 2048 - rand() * 140;
      const edgeY = rand() * 320;
      c.fillStyle = `rgba(34, 26, 20, ${0.06 + rand() * 0.1})`;
      c.fillRect(edgeX, edgeY, 2 + rand() * 8, 1 + rand() * 3);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = makeTexture(
    512,
    80,
    (ctx, w, h) => {
      ctx.fillStyle = '#6c6c6c';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 320; i++) {
        const v = 88 + Math.round(rand() * 84);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.25)`;
        ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 24, 1 + rand() * 4);
      }
    },
    false,
  );
  return { map, roughnessMap };
}

export function buildSikandar(parent: THREE.Group): void {
  const shop = new THREE.Group();
  shop.name = 'Sikandar Photocopy';

  const plasterTex = createPlasterTextures(311);
  const floorTex = createFloorTextures(317);
  const teakTex = createTeakTextures(331);
  const metalBump = createBrushedMetalBump(347);
  const fabricBump = createFabricBump(353);
  const shadowTex = createContactShadowTexture();
  const lcdTex = createCopierLcdTexture();

  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.04,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: plasterTex.map,
    bumpMap: plasterTex.bumpMap,
    bumpScale: 0.008,
    roughness: 0.94,
    metalness: 0.02,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.007,
    roughness: 0.95,
    metalness: 0.01,
  });
  const teakMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: teakTex.map,
    bumpMap: teakTex.bumpMap,
    bumpScale: 0.009,
    roughness: 0.78,
    metalness: 0.02,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: fabricBump,
    bumpScale: 0.005,
    roughness: 0.93,
    metalness: 0.0,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: metalBump,
    bumpScale: 0.004,
    roughness: 0.30,
    metalness: 0.82,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: metalBump,
    bumpScale: 0.003,
    roughness: 0.38,
    metalness: 0.68,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.09,
    metalness: 0.14,
  });
  const shadowDecalMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const ink = 0x253139, steel = 0x738385, paper = 0xfff9e4, ivory = 0xded8bd;
  const blue = 0x205583, teak = 0x845037, plaster = 0xd7bb8b;
  function part(
    g: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = paint,
  ) {
    g.clearGroups();
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    shop.add(m);
    return m;
  }
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = paint,
  ) {
    return part(new THREE.BoxGeometry(w, h, d), color, x, y, z, mat);
  }
  function oval(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = paint,
  ) {
    return part(new THREE.SphereGeometry(1, 12, 8).scale(w, h, d), color, x, y, z, mat);
  }

  // Unified rustic red brick shell, flat unfinished light concrete roof,
  // faded mint/cream plaster fascia, and sunbleached pale corrugated lean-to awning.
  const extMats = createShopExteriorMaterials(307);
  box(0x988a74, 0, -0.06, 0.03, SHOP_W, 0.12, 4.06, floorMat);
  buildUnifiedShopShell(shop, extMats, {
    floorY: 0,
    sideWallThick: 0.3,
    includeFrontPoles: true,
    includeSideBrackets: true,
    includeLintelPier: true,
  });

  // Physical corrugated tin awning ribs & subtle weathered front drip trim
  const awningDz = SHOP_AWNING_FRONT_Z - SHOP_AWNING_BACK_Z;
  const awningDy = SHOP_AWNING_BACK_Y - SHOP_AWNING_FRONT_Y;
  const awningSlopeLen = Math.hypot(awningDz, awningDy);
  const awningSlopeAngle = Math.atan2(awningDy, awningDz);
  const awningMidZ = (SHOP_AWNING_BACK_Z + SHOP_AWNING_FRONT_Z) * 0.5;
  const awningMidY = (SHOP_AWNING_BACK_Y + SHOP_AWNING_FRONT_Y) * 0.5;
  const ribGeo = new THREE.CylinderGeometry(0.013, 0.013, awningSlopeLen - 0.02, 5);
  for (let i = 0; i < 26; i += 1) {
    const rx = -3.02 + (i / 25) * 6.04;
    const rib = new THREE.Mesh(ribGeo, i % 4 === 0 ? darkMetalMat : extMats.awningSheet);
    rib.position.set(rx, awningMidY + 0.039, awningMidZ);
    rib.rotation.x = Math.PI * 0.5 + awningSlopeAngle;
    rib.scale.set(1.0, 1.0, 0.55);
    rib.receiveShadow = true;
    shop.add(rib);
  }
  box(0x4a433d, 0, SHOP_AWNING_FRONT_Y - 0.042, SHOP_AWNING_FRONT_Z + 0.012, SHOP_W + 0.02, 0.022, 0.024, darkMetalMat);
  for (const bx of [-2.96, -1.5, 0, 1.5, 2.96]) {
    box(ink, bx, SHOP_AWNING_FRONT_Y - 0.008, SHOP_AWNING_FRONT_Z + 0.021, 0.048, 0.052, 0.012, darkMetalMat);
  }

  // Hanging warm bulb cage fixtures beneath front awning eaves for Dandiya night
  const eaveBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffa842,
    emissiveIntensity: 0.98,
    roughness: 0.22,
    metalness: 0.0,
  });
  for (const lx of [-1.75, 1.75]) {
    const lz = 1.62;
    const topY = SHOP_AWNING_BACK_Y - awningDy * ((lz - SHOP_AWNING_BACK_Z) / awningDz);
    const bulbY = topY - 0.22;
    part(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 5), ink, lx, topY - 0.08, lz, darkMetalMat);
    part(new THREE.CylinderGeometry(0.018, 0.022, 0.032, 8), ink, lx, bulbY + 0.056, lz, darkMetalMat);
    const cageShade = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.05, 12, 1, true), darkMetalMat);
    cageShade.position.set(lx, bulbY + 0.04, lz);
    shop.add(cageShade);
    part(new THREE.TorusGeometry(0.048, 0.0038, 5, 14), 0x453129, lx, bulbY, lz, darkMetalMat).rotation.x = Math.PI * 0.5;
    part(new THREE.TorusGeometry(0.03, 0.0035, 5, 12), 0x453129, lx, bulbY - 0.042, lz, darkMetalMat).rotation.x = Math.PI * 0.5;
    for (let i = 0; i < 4; i += 1) {
      const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
      const wire = part(
        new THREE.CylinderGeometry(0.0026, 0.0026, 0.086, 4),
        0x453129,
        lx + Math.cos(ang) * 0.042,
        bulbY - 0.002,
        lz + Math.sin(ang) * 0.042,
        darkMetalMat,
      );
      wire.rotation.z = Math.cos(ang) * 0.14;
      wire.rotation.x = -Math.sin(ang) * 0.14;
    }
    const glowBulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), eaveBulbMat);
    glowBulb.position.set(lx, bulbY, lz);
    shop.add(glowBulb);
  }
  const eaveLight = new THREE.PointLight(0xffb862, 1.5, 4.8, 2);
  eaveLight.position.set(0, 2.18, 1.62);
  shop.add(eaveLight);

  // Interior painted plaster backing, damp course, shutter guides and rolled shutter.
  box(plaster, 0, 1.56, -1.79, 5.7, 3.12, 0.04, plasterMat);
  box(0x477577, 0, 0.35, -1.766, 5.66, 0.7, 0.016, plasterMat);
  box(0x3a5f61, 0, 0.706, -1.762, 5.66, 0.022, 0.024, plasterMat);
  for (const s of [-1, 1]) {
    box(plaster, s * 2.83, 1.56, -0.45, 0.04, 3.12, 2.74, plasterMat);
    box(0x477577, s * 2.825, 0.35, -0.45, 0.05, 0.7, 2.74, plasterMat);
    box(0x3a5f61, s * 2.82, 0.706, -0.45, 0.056, 0.022, 2.74, plasterMat);
    // Narrow pilaster tying steel shutter guides solidly to the outer brick side walls.
    box(plaster, s * 2.76, 1.28, 0.87, 0.18, 2.56, 0.16, plasterMat);
    box(ink, s * 2.66, 1.32, 0.89, 0.09, 2.64, 0.15, darkMetalMat);
    box(steel, s * 2.66, 1.32, 0.975, 0.045, 2.64, 0.025, metalMat);
    // Channel rivets along front shutter guide rails.
    for (let r = 0; r < 6; r++) {
      box(0x9ca9aa, s * 2.66, 0.3 + r * 0.42, 0.99, 0.018, 0.018, 0.008, metalMat);
    }
  }
  // Rolled shutter slats sized slightly below pitch (0.077 vs 0.079) to eliminate Z-fighting.
  box(0x1f282e, 0, 2.35, 0.85, 5.3, 0.48, 0.02, darkMetalMat);
  for (let i = 0; i < 6; i++) {
    box(0x899797, 0, 2.155 + i * 0.079, 0.87, 5.3, 0.077, 0.06, metalMat);
    box(steel, 0, 2.122 + i * 0.079, 0.91, 5.3, 0.014, 0.028, metalMat);
  }
  box(ink, 0, 2.101, 0.89, 5.3, 0.05, 0.1, darkMetalMat);
  for (const x of [-1.25, 1.25]) box(steel, x, 2.095, 0.946, 0.24, 0.018, 0.016, metalMat);

  // Blue shop signboard mounted cleanly on the faded mint/cream plaster fascia above awning.
  box(blue, 0, SHOP_SIGN_Y, SHOP_SIGN_Z + 0.012, 5.96, 0.86, 0.05, darkMetalMat);
  // Crisp perimeter metallic trim frame around the fascia signboard.
  box(0x9ea8a4, 0, SHOP_SIGN_Y + 0.432, SHOP_SIGN_Z + 0.036, 5.98, 0.024, 0.032, metalMat);
  box(0x9ea8a4, 0, SHOP_SIGN_Y - 0.432, SHOP_SIGN_Z + 0.036, 5.98, 0.024, 0.032, metalMat);
  box(0x9ea8a4, -2.98, SHOP_SIGN_Y, SHOP_SIGN_Z + 0.036, 0.026, 0.888, 0.032, metalMat);
  box(0x9ea8a4, 2.98, SHOP_SIGN_Y, SHOP_SIGN_Z + 0.036, 0.026, 0.888, 0.032, metalMat);
  for (const bx of [-2.88, 2.88]) {
    for (const by of [-0.36, 0.36]) {
      box(0xb5beb9, bx, SHOP_SIGN_Y + by, SHOP_SIGN_Z + 0.048, 0.028, 0.028, 0.014, metalMat);
    }
  }
  const boardTex = board();
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.86, 0.84),
    new THREE.MeshStandardMaterial({
      map: boardTex.map,
      roughnessMap: boardTex.roughnessMap,
      emissive: 0xffe8c2,
      emissiveMap: boardTex.map,
      emissiveIntensity: 0.26,
      roughness: 0.38,
      metalness: 0.14,
    }),
  );
  sign.position.set(0, SHOP_SIGN_Y, SHOP_SIGN_Z + 0.04);
  shop.add(sign);

  // Suspended interior fluorescent tube fixture.
  box(steel, 0, 2.43, -0.55, 1.58, 0.08, 0.12, metalMat);
  for (const x of [-0.76, 0.76]) box(ink, x, 2.385, -0.55, 0.04, 0.06, 0.06, darkMetalMat);
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 1.48, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffdfab,
      emissiveIntensity: 1.04,
      roughness: 0.22,
    }),
  );
  tube.rotation.z = Math.PI / 2;
  tube.position.set(0, 2.366, -0.55);
  shop.add(tube);
  for (const x of [-0.68, 0.68]) box(ink, x, 2.86, -0.55, 0.012, 0.8, 0.012, darkMetalMat);
  const light = new THREE.PointLight(0xffeed0, 3.4, 5.2, 2);
  light.position.set(0, 2.24, -0.55);
  shop.add(light);

  // Paper reams, coloured report covers and punched files.
  function stack(x: number, base: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      box(i % 2 ? ivory : paper, x, base + 0.024 + i * 0.049, z, 0.32, 0.048, 0.225, paperMat)
        .rotation.y = Math.sin(i * 7) * 0.065;
    }
  }
  const covers = [blue, 0xaa4938, 0x357464, 0xe1ac4f];
  for (const x of [-2.47, 0, 2.47]) box(teak, x, 1.08, -1.54, 0.06, 2.16, 0.5, teakMat);
  for (let row = 0; row < 5; row++) {
    const y = 0.33 + row * 0.45;
    box(teak, 0, y, -1.54, 5, 0.04, 0.51, teakMat);
    for (let i = 0; i < 6; i++) stack(-2.24 + i * 0.393, y + 0.02, -1.49, 2 + (i + row * 3) % 7);
    if (row === 4) continue;
    for (let i = 0; i < 22; i++) {
      const x = 0.14 + i * 0.104;
      box(covers[(i + row) % 4]!, x, y + 0.19, -1.48, 0.092, 0.34, 0.32, paperMat);
      box(paper, x, y + 0.24, -1.315, 0.062, 0.115, 0.012, paperMat);
      oval(steel, x, y + 0.09, -1.31, 0.017, 0.017, 0.006, metalMat);
    }
  }

  // Floor copier: drawers, recessed output, platen and hinged lid.
  const cx = -1.86;
  box(ink, cx, 0.38, 0.61, 0.84, 0.76, 0.75, darkMetalMat);
  for (let i = 0; i < 3; i++) {
    const y = 0.18 + i * 0.218;
    box(ivory, cx, y, 0.63, 0.86, 0.208, 0.77, paint);
    box(steel, cx, y + 0.043, 1.018, 0.33, 0.05, 0.018, metalMat);
  }
  box(ivory, -2.18, 0.88, 0.61, 0.22, 0.29, 0.75, paint);
  box(ink, cx, 0.88, 0.36, 0.84, 0.28, 0.27, darkMetalMat);
  stack(-1.76, 0.76, 0.85, 1);
  box(paper, cx, 1.08, 0.61, 0.94, 0.17, 0.82, paint);
  box(0x527a82, cx, 1.17, 0.61, 0.8, 0.015, 0.68, glassMat);
  box(paper, cx, 1.182, 0.64, 0.42, 0.012, 0.3, paperMat);
  box(ivory, cx, 1.39, 0.56, 0.92, 0.085, 0.8, paint).rotation.x = -0.48;
  box(ink, -1.65, 1.075, 1.067, 0.5, 0.14, 0.105, darkMetalMat);
  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.19, 0.084),
    new THREE.MeshStandardMaterial({
      map: lcdTex,
      emissive: 0x5fb8b4,
      emissiveMap: lcdTex,
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.06,
    }),
  );
  lcdScreen.position.set(-1.76, 1.075, 1.124);
  shop.add(lcdScreen);
  for (let i = 0; i < 9; i++) {
    box(
      ivory,
      -1.61 + (i % 3) * 0.034,
      1.044 + Math.floor(i / 3) * 0.032,
      1.124,
      0.024,
      0.021,
      0.01,
      paint,
    );
  }
  oval(
    0x49bd77,
    -1.46,
    1.07,
    1.125,
    0.032,
    0.032,
    0.012,
    new THREE.MeshStandardMaterial({
      color: 0x49bd77,
      emissive: 0x39e07c,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    }),
  );

  // Teak counter with recessed kickplate, cabinet fronts, metallic pulls & stainless edge trim.
  box(teak, 0.28, 0.46, 0.52, 2.84, 0.92, 0.68, teakMat);
  box(ink, 0.28, 0.055, 0.52, 2.86, 0.11, 0.7, darkMetalMat);
  for (const x of [-0.63, 0.28, 1.19]) {
    box(0xb47c4d, x, 0.51, 0.864, 0.85, 0.69, 0.02, teakMat);
    box(0xb8a378, x, 0.74, 0.881, 0.18, 0.022, 0.014, metalMat);
  }
  box(0x593c2c, 0.28, 0.96, 0.52, 3, 0.08, 0.82, teakMat);
  // Brushed stainless steel L-edge wrap on counter front and sides
  box(0xb8c0c4, 0.28, 0.961, 0.938, 3.024, 0.084, 0.016, metalMat);
  box(0xb8c0c4, 0.28, 1.001, 0.925, 3.024, 0.014, 0.04, metalMat);
  for (const side of [-1, 1] as const) {
    box(0xb8c0c4, 0.28 + side * 1.508, 0.961, 0.52, 0.016, 0.084, 0.836, metalMat);
    box(0xb8c0c4, 0.28 + side * 1.495, 1.001, 0.52, 0.038, 0.014, 0.836, metalMat);
  }
  for (const rx of [-1.32, -0.52, 0.28, 1.08, 1.88]) {
    oval(0x6d767a, rx, 0.961, 0.948, 0.006, 0.006, 0.004, darkMetalMat);
  }
  stack(-0.98, 1, 0.68, 4);

  // CRT, keyboard and comb binder.
  box(steel, 1.26, 1.046, 0.43, 0.39, 0.092, 0.34, metalMat);
  box(ivory, 1.26, 1.29, 0.42, 0.49, 0.41, 0.46, paint);
  box(ink, 1.26, 1.305, 0.655, 0.41, 0.31, 0.024, darkMetalMat);
  oval(0x30454e, 1.26, 1.305, 0.665, 0.201, 0.149, 0.022, glassMat);
  oval(
    0x4bd87e,
    1.44,
    1.135,
    0.669,
    0.01,
    0.01,
    0.006,
    new THREE.MeshStandardMaterial({
      color: 0x4bd87e,
      emissive: 0x39e07c,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
  );
  box(ivory, 1.26, 1.019, 0.8, 0.46, 0.038, 0.16, paint);
  for (let i = 0; i < 5; i++) box(steel, 1.26, 1.04, 0.748 + i * 0.026, 0.41, 0.007, 0.02, metalMat);
  box(blue, -0.42, 1.043, 0.54, 0.42, 0.086, 0.3, darkMetalMat);
  for (let i = 0; i < 18; i++) box(ink, -0.59 + i * 0.02, 1.107, 0.58, 0.009, 0.05, 0.05, metalMat);
  for (const x of [-0.61, -0.23]) box(steel, x, 1.2, 0.47, 0.02, 0.29, 0.02, metalMat);
  box(ink, -0.42, 1.345, 0.47, 0.42, 0.03, 0.03, darkMetalMat);

  // Compact painted wooden rate/service board mounted beside the serving window on right brick pier
  const boardTexMenu = createServiceBoardTexture();
  const boardMenuMat = new THREE.MeshStandardMaterial({
    map: boardTexMenu,
    roughness: 0.86,
    metalness: 0.02,
  });
  const mbW = 0.42;
  const mbH = 0.55;
  const mbX = 2.86;
  const mbY = 1.66;
  const mbZ = 1.07;
  // Iron mounting cleats tying board back cleanly into front brick pier (front face z = 1.05)
  for (const by of [mbY - 0.16, mbY + 0.16]) {
    box(ink, mbX + 0.12, by, 1.052, 0.16, 0.028, 0.024, darkMetalMat);
  }
  // Layered wooden frame + bottom chalk ledge + corner steel rivets
  box(teak, mbX, mbY, mbZ, mbW, mbH, 0.024, teakMat);
  box(0x9b6640, mbX, mbY + mbH * 0.5 - 0.01, mbZ + 0.008, mbW + 0.02, 0.028, 0.038, teakMat);
  box(0x9b6640, mbX, mbY - mbH * 0.5 + 0.01, mbZ + 0.016, mbW + 0.02, 0.034, 0.056, teakMat);
  for (const fx of [-1, 1] as const) {
    box(0x9b6640, mbX + fx * (mbW * 0.5 - 0.01), mbY, mbZ + 0.008, 0.028, mbH, 0.038, teakMat);
  }
  const chalkPiece = part(new THREE.CylinderGeometry(0.006, 0.006, 0.064, 6), paper, mbX + 0.08, mbY - mbH * 0.5 + 0.032, mbZ + 0.032, paperMat);
  chalkPiece.rotation.z = Math.PI * 0.5;
  for (const rx of [-mbW * 0.5 + 0.018, mbW * 0.5 - 0.018]) {
    for (const ry of [-mbH * 0.5 + 0.018, mbH * 0.5 - 0.018]) {
      oval(0xb5beb9, mbX + rx, mbY + ry, mbZ + 0.028, 0.006, 0.006, 0.004, metalMat);
    }
  }
  const mbPlane = new THREE.Mesh(new THREE.PlaneGeometry(mbW - 0.05, mbH - 0.056), boardMenuMat);
  mbPlane.position.set(mbX, mbY, mbZ + 0.0135);
  shop.add(mbPlane);

  // Display jar accents seated flush on the open serving counter top (y = 1.00)
  const clearJarMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2f0,
    roughness: 0.08,
    metalness: 0.08,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const jarRimMat = new THREE.MeshStandardMaterial({
    color: 0xf4fbfa,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const jarRand = createRng(613);
  const jarAccentColors = [0xd6533e, 0xe8b546, 0x3b8c7c, 0x3c6ca8, 0xd87f3a];
  const addCounterDisplayJar = (
    jx: number,
    jz: number,
    radius: number,
    height: number,
    lidColor: number,
  ): void => {
    // Colorful inner contents (opaque => merges cleanly)
    const fillH = height * 0.62;
    for (let i = 0; i < 12; i += 1) {
      const ang = jarRand() * Math.PI * 2;
      const rad = jarRand() * radius * 0.52;
      const cy = 1.02 + jarRand() * (fillH - 0.02);
      const piece = oval(
        jarAccentColors[i % jarAccentColors.length]!,
        jx + Math.cos(ang) * rad,
        cy,
        jz + Math.sin(ang) * rad,
        radius * 0.26,
        radius * 0.18,
        radius * 0.22,
        paint,
      );
      piece.rotation.set(jarRand() * 2, jarRand() * 3, jarRand() * 2);
    }
    // Subtle translucent rim highlight rings
    for (const ry of [0.006, height * 0.82, height * 0.96]) {
      const ringR = ry > height * 0.9 ? radius * 0.78 : ry < 0.01 ? radius * 0.88 : radius * 0.96;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.0038, 5, 14), jarRimMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(jx, 1.0 + ry, jz);
      ring.userData['noMerge'] = true;
      shop.add(ring);
    }
    // Clear blown-glass shell (transparent => skipped by mergeStaticGroup)
    const shell = new THREE.Mesh(createGlassJarGeo(radius, height), clearJarMat);
    shell.position.set(jx, 1.0, jz);
    shell.renderOrder = 2;
    shell.userData['noMerge'] = true;
    shop.add(shell);
    // Painted screw lid
    const lidR = radius * 0.86;
    const lidH = Math.max(0.028, height * 0.17);
    part(new THREE.CylinderGeometry(lidR * 0.96, lidR, lidH, 14), lidColor, jx, 1.0 + height + lidH * 0.35, jz, paint);
    part(new THREE.CylinderGeometry(lidR * 1.04, lidR * 1.04, lidH * 0.28, 14), lidColor, jx, 1.0 + height + lidH * 0.02, jz, paint);
  };
  addCounterDisplayJar(0.26, 0.36, 0.068, 0.175, blue);
  addCounterDisplayJar(0.44, 0.32, 0.056, 0.145, 0xaa4938);
  addCounterDisplayJar(-0.96, 0.32, 0.052, 0.13, ink);

  // Student looking down at ruled notes, backpack towards the street.
  const skin = 0x985a39, shirt = 0x67a7ab, denim = 0x344761;
  for (const s of [-1, 1]) {
    const x = 0.4 + s * 0.115;
    oval(ink, x, 0.058, 1.44, 0.084, 0.058, 0.158, fabricMat);
    part(new THREE.CylinderGeometry(0.103, 0.074, 0.81, 10), denim, x, 0.49, 1.49, fabricMat);
    oval(shirt, 0.4 + s * 0.208, 1.26, 1.45, 0.087, 0.15, 0.105, fabricMat);
    oval(skin, 0.4 + s * 0.216, 1.15, 1.309, 0.061, 0.06, 0.19, skinMat).rotation.x = 0.32;
    oval(skin, 0.4 + s * 0.163, 1.21, 1.155, 0.069, 0.046, 0.064, skinMat);
  }
  oval(shirt, 0.4, 1.125, 1.49, 0.245, 0.362, 0.168, fabricMat);
  oval(skin, 0.4, 1.54, 1.43, 0.135, 0.175, 0.15, skinMat);
  oval(0x241d1a, 0.4, 1.602, 1.456, 0.146, 0.137, 0.156, hairMat);
  oval(ink, 0.4, 1.163, 1.667, 0.207, 0.28, 0.122, fabricMat);
  oval(0x955133, 0.4, 1.095, 1.749, 0.17, 0.134, 0.067, fabricMat);
  box(paper, 0.4, 1.226, 1.113, 0.32, 0.018, 0.241, paperMat).rotation.x = 0.45;
  for (let i = 0; i < 7; i++) {
    box(blue, 0.4, 1.275 - i * 0.011, 1.04 + i * 0.023, 0.24 - (i % 3) * 0.03, 0.003, 0.004, paperMat);
  }

  // Waiting stool beside counter with molded rim & grounded rubber leg caps.
  const sx = 2.15;
  const sz = 1.18;
  part(new THREE.CylinderGeometry(0.175, 0.168, 0.04, 14), blue, sx, 0.43, sz, paint);
  part(new THREE.TorusGeometry(0.172, 0.009, 6, 16), 0x163d5e, sx, 0.445, sz, darkMetalMat).rotation.x = Math.PI * 0.5;
  for (let i = 0; i < 4; i += 1) {
    const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    const lx = sx + Math.cos(ang) * 0.125;
    const lz = sz + Math.sin(ang) * 0.125;
    part(new THREE.CylinderGeometry(0.016, 0.014, 0.4, 8), steel, lx, 0.22, lz, metalMat);
    part(new THREE.CylinderGeometry(0.019, 0.021, 0.028, 8), ink, lx, 0.014, lz, darkMetalMat);
  }
  part(new THREE.TorusGeometry(0.125, 0.008, 5, 16), steel, sx, 0.15, sz, metalMat).rotation.x = Math.PI * 0.5;

  // Soft radial AO contact-shadow decals seated flush above y = 0 with polygonOffset (zero Z-fighting).
  for (const [x, z, w, d] of [
    [0.4, 1.5, 0.88, 0.62],
    [cx, 0.61, 1.45, 1.3],
    [0.28, 0.52, 3.6, 1.28],
    [sx, sz, 0.56, 0.56],
  ] as const) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowDecalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, 0.003, z);
    decal.receiveShadow = true;
    decal.userData['noMerge'] = true;
    shop.add(decal);
  }

  mergeStaticGroup(shop);
  parent.add(shop);
}