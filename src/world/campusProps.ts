import * as THREE from 'three';
import { addCanopyCluster, type GeometryBatcher } from './campusGeometry';

function pick<T>(arr: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * arr.length) % arr.length;
  return arr[idx] as T;
}

/** Raised concrete stand with ribbed matte-black/white Sintex-style cylindrical roof water tanks. */
export function addRoofTankBank(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  count: number,
  rotY = 0,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    baseY + ly,
    cz - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  const spanX = count * 0.92 + 0.30;
  const plinthH = 0.36;

  // Stepped concrete deck slab with subtle overhanging coping lip
  batch.addBox('concreteGrey', spanX + 0.06, 0.055, 1.08, ...p(0, plinthH + 0.027, 0), {
    rot,
    color: 0xb5b0a6,
    worldUvScale: 0.5,
  });
  batch.addBox('concreteGrey', spanX, 0.075, 1.00, ...p(0, plinthH - 0.032, 0), {
    rot,
    color: 0x9b968e,
    worldUvScale: 0.5,
  });

  // Grounded stone piers with wider damp-concrete base footings flush on baseY
  for (const lx of [-spanX * 0.42, spanX * 0.42]) {
    batch.addBox('concreteGrey', 0.24, 0.055, 0.96, ...p(lx, 0.0275, 0), {
      rot,
      color: 0x6f6b64,
      worldUvScale: 0.6,
    });
    batch.addBox('concreteGrey', 0.16, plinthH - 0.06, 0.88, ...p(lx, 0.055 + (plinthH - 0.06) * 0.5, 0), {
      rot,
      color: 0x86827a,
      worldUvScale: 0.6,
    });
  }

  // Steel cross-bracing tie bar between piers
  batch.addBox('darkMetal', spanX * 0.84, 0.032, 0.032, ...p(0, plinthH * 0.52, 0.34), {
    rot,
    color: 0x454c52,
  });

  // Front horizontal outlet manifold header pipe
  if (count > 1) {
    const spanPipes = (count - 1) * 0.88 + 0.16;
    batch.addCylinder('brass', 0.024, 0.024, spanPipes, 8, ...p(0, 0.16, 0.34), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0xbac2c8,
    });
  }

  const deckTopY = plinthH + 0.055;
  for (let i = 0; i < count; i++) {
    const lx = -((count - 1) * 0.88) * 0.5 + i * 0.88;
    const isWhite = count >= 3 && i === count - 1;
    const bodyCol = isWhite ? 0xe4dfd5 : 0x22272c;
    const ribCol = isWhite ? 0xc8c2b7 : 0x171b1f;
    const r = i % 2 === 0 ? 0.34 : 0.31;
    const h = i % 2 === 0 ? 0.82 : 0.72;
    const ty = deckTopY + h * 0.5;

    // Anti-slip rubber base ring seated flush on concrete deck
    batch.addCylinder('bark', r + 0.015, r + 0.018, 0.028, 14, ...p(lx, deckTopY + 0.014, 0), {
      color: 0x2d2b29,
    });

    // Main ribbed cylindrical shell
    batch.addCylinder('props', r, r, h, 14, ...p(lx, ty, 0), { color: bodyCol });
    for (const ry of [-0.24, 0, 0.24]) {
      batch.addCylinder('props', r + 0.022, r + 0.022, 0.048, 14, ...p(lx, ty + ry, 0), { color: ribCol });
    }

    // Tapered shoulder crown & threaded lid collar
    batch.addCylinder('props', r * 0.86, r, 0.055, 14, ...p(lx, deckTopY + h + 0.026, 0), {
      color: bodyCol,
    });
    batch.addCylinder('props', r * 0.50, r * 0.56, 0.075, 12, ...p(lx, deckTopY + h + 0.082, 0), {
      color: ribCol,
    });
    // Tiny lid latch handle
    batch.addBox('brass', 0.09, 0.018, 0.028, ...p(lx, deckTopY + h + 0.125, 0), {
      rot,
      color: 0xc29e5a,
    });

    // Brass tank outlet collar & vertical downpipe into manifold
    batch.addCylinder('brass', 0.036, 0.036, 0.03, 8, ...p(lx + 0.12, deckTopY + 0.10, r - 0.01), {
      rot: [Math.PI * 0.5, rotY, 0],
      color: 0xc29f5e,
    });
    batch.addCylinder('brass', 0.022, 0.022, deckTopY + 0.10, 8, ...p(lx + 0.12, (deckTopY + 0.10) * 0.5, 0.34), {
      color: 0xbac2c8,
    });
    // Shutoff gate valve collar (satin painted metal/plastic)
    batch.addCylinder('props', 0.036, 0.036, 0.016, 8, ...p(lx + 0.12, 0.24, 0.37), {
      rot: [Math.PI * 0.5, rotY, 0],
      color: 0x9c242d,
    });
  }
}

/** South-tilted solar PV panel array mounted on galvanized steel struts (featured prominently in aerial drone shots). */
export function addSolarArray(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  cols: number,
  rows: number,
  rotY = 0,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    baseY + ly,
    cz - lx * sin + lz * cos,
  ];
  const pw = 0.74;
  const ph = 0.98;
  const gapX = 0.10;
  const gapZ = 0.26;
  const tilt = 0.36;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let r = 0; r < rows; r++) {
    const rz = -((rows - 1) * (ph * cosT + gapZ)) * 0.5 + r * (ph * cosT + gapZ);
    const totalW = cols * pw + (cols - 1) * gapX;

    // Galvanized twin purlin cross-rails
    batch.addBox('brass', totalW - 0.08, 0.036, 0.036, ...p(0, 0.27, rz + 0.24), {
      rot: [0, rotY, 0],
      color: 0x9aa4ac,
    });
    batch.addBox('brass', totalW - 0.08, 0.036, 0.036, ...p(0, 0.44, rz - 0.24), {
      rot: [0, rotY, 0],
      color: 0x9aa4ac,
    });

    for (let c = 0; c < cols; c++) {
      const lx = -((cols - 1) * (pw + gapX)) * 0.5 + c * (pw + gapX);

      // Brushed aluminum backing tray + raised perimeter frame lip
      batch.addBox('brass', pw, 0.038, ph, ...p(lx, 0.39, rz), {
        rot: [tilt, rotY, 0],
        color: 0xc8cfd6,
      });

      // Solar cell face cleanly offset above tray along tilted normal (zero Z-fighting)
      const panelFace = new THREE.PlaneGeometry(pw - 0.055, ph - 0.055);
      batch.add('solarPanel', panelFace, {
        pos: p(lx, 0.39 + cosT * 0.023, rz + sinT * 0.023),
        rot: [-Math.PI * 0.5 + tilt, rotY, 0],
      });

      // Subtle dark junction box under lower edge
      batch.addBox('darkMetal', 0.12, 0.03, 0.08, ...p(lx, 0.39 - cosT * 0.028, rz - sinT * 0.028), {
        rot: [tilt, rotY, 0],
        color: 0x2a2f35,
      });

      // Concrete ballast footing blocks flush on baseY for front and rear legs
      batch.addBox('concreteGrey', 0.12, 0.055, 0.12, ...p(lx, 0.0275, rz + 0.30), {
        rot: [0, rotY, 0],
        color: 0x7e7a72,
      });
      batch.addBox('concreteGrey', 0.12, 0.055, 0.12, ...p(lx, 0.0275, rz - 0.30), {
        rot: [0, rotY, 0],
        color: 0x7e7a72,
      });

      // Front and rear galvanized legs anchored into ballast pads
      batch.addCylinder('brass', 0.02, 0.022, 0.22, 6, ...p(lx, 0.165, rz + 0.30), { color: 0x8e98a1 });
      batch.addCylinder('brass', 0.02, 0.022, 0.45, 6, ...p(lx, 0.28, rz - 0.30), { color: 0x8e98a1 });
      // Diagonal brace strut
      batch.addBox('brass', 0.022, 0.022, 0.62, ...p(lx, 0.28, rz), {
        rot: [-0.34, rotY, 0],
        color: 0x828c95,
      });
    }
  }
}

/** Wall-mounted split-AC outdoor unit. */
export function addAcUnit(
  batch: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  rotY: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const place = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Powder-coated wall mounting L-brackets
  for (const bx of [-0.19, 0.19]) {
    batch.addBox('darkMetal', 0.028, 0.026, 0.22, ...place(bx, -0.193, 0.11), { rot, color: 0x454c52 });
    batch.addBox('darkMetal', 0.028, 0.14, 0.024, ...place(bx, -0.25, 0.012), { rot, color: 0x454c52 });
  }

  // Painted steel outdoor condenser shell + slightly overhanging top cap
  batch.addBox('props', 0.54, 0.36, 0.22, ...place(0, 0, 0.11), { rot, color: 0xe6e2d8 });
  batch.addBox('props', 0.556, 0.022, 0.236, ...place(0, 0.185, 0.112), { rot, color: 0xd9d4c9 });

  // Recessed dark fan shroud ring & inner impeller hub
  batch.addCylinder('darkMetal', 0.125, 0.125, 0.032, 12, ...place(-0.08, 0, 0.225), {
    rot: [Math.PI * 0.5, rotY, 0],
    color: 0x242a2f,
  });
  batch.addCylinder('brass', 0.032, 0.032, 0.038, 8, ...place(-0.08, 0, 0.228), {
    rot: [Math.PI * 0.5, rotY, 0],
    color: 0x626b73,
  });
  // Fan protective horizontal grille slats
  for (const gy of [-0.075, -0.025, 0.025, 0.075]) {
    batch.addBox('darkMetal', 0.23, 0.01, 0.012, ...place(-0.08, gy, 0.244), { rot, color: 0x3a4147 });
  }

  // Painted side service valve cover & brass port cap
  batch.addBox('props', 0.055, 0.11, 0.06, ...place(0.285, -0.06, 0.09), { rot, color: 0xc8c3b8 });
  batch.addCylinder('brass', 0.014, 0.014, 0.04, 6, ...place(0.295, -0.06, 0.09), {
    rot: [0, rotY, Math.PI * 0.5],
    color: 0xc49f59,
  });
}

/** Clean modern white/silver compact SUV/hatchback parked at campus forecourt (seen in both reference photos). */
export function addCampusCar(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  rotY: number,
  bodyColor = 0xf0ede6,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    baseY + ly,
    cz - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Dark matte underbody rocker sill
  batch.addBox('bark', 1.14, 0.06, 2.28, ...p(0, 0.20, 0), { rot, color: 0x202428 });
  // Lower body shell
  batch.addBox('props', 1.18, 0.39, 2.38, ...p(0, 0.42, 0), { rot, color: bodyColor });
  // Cabin greenhouse
  batch.addBox('props', 1.04, 0.36, 1.32, ...p(0, 0.77, -0.14), { rot, color: bodyColor });
  // Dark tinted windshield / side glass wrap
  batch.addBox('darkMetal', 1.07, 0.24, 1.16, ...p(0, 0.77, -0.14), { rot, color: 0x1a242e });
  batch.addBox('darkMetal', 0.94, 0.236, 1.35, ...p(0, 0.77, -0.14), { rot, color: 0x1a242e });
  // Brushed aluminum roof rails
  for (const lx of [-0.43, 0.43]) {
    batch.addBox('brass', 0.04, 0.032, 1.16, ...p(lx, 0.966, -0.14), { rot, color: 0xc2c8ce });
  }
  // Wing side mirrors
  for (const lx of [-0.62, 0.62]) {
    batch.addBox('props', 0.12, 0.07, 0.09, ...p(lx, 0.64, 0.36), { rot, color: bodyColor });
  }
  // Dark lower bumpers & front brushed grille slats
  batch.addBox('bark', 1.16, 0.13, 0.12, ...p(0, 0.25, 1.18), { rot, color: 0x24282c });
  batch.addBox('bark', 1.16, 0.13, 0.12, ...p(0, 0.25, -1.18), { rot, color: 0x24282c });
  for (const gy of [0.36, 0.41]) {
    batch.addBox('brass', 0.50, 0.018, 0.04, ...p(0, gy, 1.19), { rot, color: 0xc6ccd2 });
  }
  // Subtle satin painted license plates
  batch.addBox('props', 0.34, 0.075, 0.025, ...p(0, 0.26, 1.245), { rot, color: 0xf4f2eb });
  batch.addBox('props', 0.34, 0.075, 0.025, ...p(0, 0.34, -1.245), { rot, color: 0xf4f2eb });
  // Taillights & headlights
  for (const lx of [-0.42, 0.42]) {
    batch.addBox('props', 0.22, 0.10, 0.04, ...p(lx, 0.49, -1.19), { rot, color: 0xa61c28 });
    batch.addBox('warmGlow', 0.22, 0.085, 0.04, ...p(lx, 0.47, 1.19), { rot });
  }
  // 4 wheels seated flush at y = baseY with alloy rims & center lug caps
  for (const lx of [-0.57, 0.57]) {
    for (const lz of [-0.74, 0.74]) {
      batch.addCylinder('bark', 0.20, 0.20, 0.14, 14, ...p(lx, 0.20, lz), {
        rot: [0, rotY, Math.PI * 0.5],
        color: 0x1c1f22,
      });
      batch.addCylinder('brass', 0.12, 0.12, 0.148, 10, ...p(lx, 0.20, lz), {
        rot: [0, rotY, Math.PI * 0.5],
        color: 0xc6ccd0,
      });
      batch.addCylinder('darkMetal', 0.045, 0.045, 0.156, 8, ...p(lx, 0.20, lz), {
        rot: [0, rotY, Math.PI * 0.5],
        color: 0x363c42,
      });
    }
  }
}

/** Stylized miniature Indian commuter motorcycle / scooter. */
export function addMotorcycle(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  tankColor: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    baseY + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Tires seated flush on baseY with alloy rims
  for (const lz of [-0.33, 0.33]) {
    batch.addCylinder('bark', 0.15, 0.15, 0.068, 12, ...p(0, 0.15, lz), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0x1e2226,
    });
    batch.addCylinder('brass', 0.08, 0.08, 0.076, 8, ...p(0, 0.15, lz), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0xc0c6cc,
    });
  }
  // Engine crankcase & cooling fin core
  batch.addBox('darkMetal', 0.14, 0.18, 0.40, ...p(0, 0.25, 0), { rot, color: 0x2c3238 });
  // Exhaust muffler pipe along right side
  batch.addCylinder('brass', 0.026, 0.032, 0.44, 8, ...p(0.095, 0.20, -0.18), {
    rot: [Math.PI * 0.48, rotY, 0],
    color: 0xc8ced4,
  });
  // Sculpted fuel tank & front/rear mudguard fenders
  batch.addBox('props', 0.18, 0.14, 0.30, ...p(0, 0.39, 0.08), {
    rot: [-0.12, rotY, 0],
    color: tankColor,
  });
  batch.addBox('props', 0.09, 0.04, 0.22, ...p(0, 0.32, 0.33), { rot: [0.22, rotY, 0], color: tankColor });
  batch.addBox('darkMetal', 0.095, 0.04, 0.22, ...p(0, 0.33, -0.34), { rot: [-0.25, rotY, 0], color: 0x262b30 });
  // Padded saddle seat + brushed rear grab rail
  batch.addBox('bark', 0.16, 0.07, 0.32, ...p(0, 0.37, -0.21), { rot, color: 0x212529 });
  batch.addBox('brass', 0.17, 0.02, 0.08, ...p(0, 0.405, -0.37), { rot, color: 0xc0c6cc });
  // Twin front chrome fork tubes
  for (const lx of [-0.048, 0.048]) {
    batch.addCylinder('brass', 0.016, 0.016, 0.40, 6, ...p(lx, 0.34, 0.27), {
      rot: [-0.26, rotY, 0],
      color: 0xc4cad0,
    });
  }
  // Handlebars & brass headlamp bezel
  batch.addBox('darkMetal', 0.34, 0.026, 0.026, ...p(0, 0.52, 0.21), { rot, color: 0x282e33 });
  batch.addCylinder('darkMetal', 0.058, 0.048, 0.05, 8, ...p(0, 0.45, 0.29), {
    rot: [Math.PI * 0.5, rotY, 0],
    color: 0x282e33,
  });
  batch.addSphere('warmGlow', 0.048, 7, 6, ...p(0, 0.45, 0.315));
}

/** Slender miniature bicycle. */
export function addBicycle(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  frameColor: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    baseY + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  for (const lz of [-0.29, 0.29]) {
    batch.addCylinder('bark', 0.16, 0.16, 0.032, 12, ...p(0, 0.16, lz), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0x202428,
    });
    batch.addCylinder('brass', 0.035, 0.035, 0.04, 6, ...p(0, 0.16, lz), {
      rot: [0, rotY, Math.PI * 0.5],
      color: 0xc0c6cc,
    });
  }
  batch.addBox('darkMetal', 0.03, 0.032, 0.44, ...p(0, 0.33, 0), { rot, color: frameColor });
  batch.addBox('darkMetal', 0.03, 0.27, 0.03, ...p(0, 0.29, -0.07), { rot: [0.18, rotY, 0], color: frameColor });
  batch.addBox('darkMetal', 0.03, 0.32, 0.03, ...p(0, 0.33, 0.22), { rot: [-0.22, rotY, 0], color: frameColor });
  batch.addBox('brass', 0.24, 0.022, 0.022, ...p(0, 0.48, 0.19), { rot, color: 0xb6bec4 });
  batch.addBox('bark', 0.085, 0.032, 0.115, ...p(0, 0.42, -0.10), { rot, color: 0x2d2118 });
  // Slender rear luggage carrier rack
  batch.addBox('brass', 0.09, 0.014, 0.22, ...p(0, 0.35, -0.26), { rot, color: 0x9aa4ac });
}

/** Royal oiled-teak slatted wood & powder-coated cast-iron courtyard bench with brass accents. */
export function addBench(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    baseY + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Powder-coated cast-iron side leg frames seated flush on baseY
  for (const lx of [-0.50, 0.50]) {
    // Flared base foot pads with tiny brass anchor studs
    batch.addBox('darkMetal', 0.085, 0.026, 0.40, ...p(lx, 0.013, 0), { rot, color: 0x1e2328 });
    for (const lz of [-0.15, 0.15]) {
      batch.addCylinder('brass', 0.011, 0.011, 0.012, 6, ...p(lx, 0.032, lz), { color: 0xc9a359 });
    }
    // Front & rear cast-iron leg uprights + cross seat rail
    batch.addBox('darkMetal', 0.048, 0.27, 0.056, ...p(lx, 0.135, 0.13), { rot, color: 0x242a30 });
    batch.addBox('darkMetal', 0.048, 0.27, 0.056, ...p(lx, 0.135, -0.13), { rot, color: 0x242a30 });
    batch.addBox('darkMetal', 0.052, 0.046, 0.34, ...p(lx, 0.255, 0), { rot, color: 0x242a30 });
    // Gently reclined backrest upright
    batch.addBox('darkMetal', 0.05, 0.33, 0.052, ...p(lx, 0.41, -0.145), {
      rot: [-0.14, rotY, 0],
      color: 0x242a30,
    });
    // Graceful cast-iron armrest bar + front vertical scroll support
    batch.addBox('darkMetal', 0.048, 0.028, 0.31, ...p(lx, 0.39, -0.01), { rot, color: 0x242a30 });
    batch.addBox('darkMetal', 0.036, 0.125, 0.042, ...p(lx, 0.32, 0.12), { rot, color: 0x242a30 });
    // Brushed brass armrest finial knob
    batch.addSphere('brass', 0.022, 8, 6, ...p(lx, 0.40, 0.145), { color: 0xd0a95d });
  }

  // Lower cast-iron stretcher rail & central brushed brass medallion collar
  batch.addCylinder('darkMetal', 0.018, 0.018, 1.00, 8, ...p(0, 0.11, -0.02), {
    rot: [0, rotY, Math.PI * 0.5],
    color: 0x242a30,
  });
  batch.addCylinder('brass', 0.028, 0.028, 0.06, 8, ...p(0, 0.11, -0.02), {
    rot: [0, rotY, Math.PI * 0.5],
    color: 0xc9a359,
  });

  // Matte weathered teak wood seat slats (`bark` bucket contrasts cleanly with metallic iron & brass)
  const seatSlats = [
    { z: -0.105, c: 0x915a30 },
    { z: -0.035, c: 0x9e6436 },
    { z: 0.035, c: 0x945d32 },
    { z: 0.108, c: 0xa4693a },
  ] as const;
  for (const s of seatSlats) {
    batch.addBox('bark', 1.22, 0.036, 0.058, ...p(0, 0.285, s.z), { rot, color: s.c });
  }

  // Angled backrest teak slats with warm tonal variation
  const backSlats = [
    { y: 0.385, z: -0.125, c: 0x965e32 },
    { y: 0.455, z: -0.135, c: 0xa86c3b },
    { y: 0.525, z: -0.145, c: 0x9b6234 },
  ] as const;
  for (const s of backSlats) {
    batch.addBox('bark', 1.22, 0.056, 0.034, ...p(0, s.y, s.z), {
      rot: [-0.14, rotY, 0],
      color: s.c,
    });
  }

  // Brushed brass bolt heads at frame-to-slat joints
  for (const lx of [-0.50, 0.50]) {
    for (const s of seatSlats) {
      batch.addCylinder('brass', 0.0085, 0.0085, 0.008, 6, ...p(lx, 0.305, s.z), { color: 0xd0aa5e });
    }
    for (const s of backSlats) {
      batch.addCylinder('brass', 0.0085, 0.0085, 0.008, 6, ...p(lx, s.y, s.z + 0.02), {
        rot: [Math.PI * 0.5 - 0.14, rotY, 0],
        color: 0xd0aa5e,
      });
    }
  }
}

/** Royal matte terracotta urn planter on a stone plinth with brass band and flowering layered shrub. */
export function addPlanterPot(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rng: () => number,
  scale = 1,
): void {
  const s = scale;
  // Square matte sandstone plinth pad seated flush on baseY
  batch.addBox('ivoryConcrete', 0.44 * s, 0.044 * s, 0.44 * s, x, baseY + 0.022 * s, z, {
    color: 0xdcd3c1,
    worldUvScale: 0.8,
  });
  const potBaseY = baseY + 0.044 * s;

  // Turned royal terracotta urn profile: foot ring, tapered body, shoulder, wide rolled rim
  batch.addCylinder('terracotta', 0.16 * s, 0.185 * s, 0.042 * s, 12, x, potBaseY + 0.021 * s, z, {
    color: 0x9e4730,
  });
  batch.addCylinder('terracotta', 0.235 * s, 0.155 * s, 0.22 * s, 12, x, potBaseY + 0.152 * s, z, {
    color: 0xb6563b,
  });
  // Brushed brass decorative waist collar
  batch.addCylinder('brass', 0.232 * s, 0.224 * s, 0.022 * s, 12, x, potBaseY + 0.228 * s, z, {
    color: 0xc9a359,
  });
  // Rolled upper terracotta rim lip
  batch.addCylinder('terracotta', 0.268 * s, 0.252 * s, 0.052 * s, 12, x, potBaseY + 0.285 * s, z, {
    color: 0xc05e42,
  });

  // Rich dark moist soil disc inside rim
  batch.addCylinder('bark', 0.228 * s, 0.218 * s, 0.02 * s, 10, x, potBaseY + 0.296 * s, z, {
    color: 0x3b2b1e,
  });

  // Lush layered foliage bush with natural asymmetry
  const bushGreens = [0x457537, 0x52843e, 0x3c6830, 0x629446] as const;
  const foliageBaseY = potBaseY + 0.39 * s;
  batch.addSphere('foliage', 0.195 * s, 8, 6, x, foliageBaseY, z, {
    scale: [1.08, 0.88, 1.08],
    color: pick(bushGreens, rng),
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.55;
    const rad = (0.095 + rng() * 0.03) * s;
    const dist = 0.115 * s;
    batch.addSphere(
      'foliage',
      rad,
      7,
      5,
      x + Math.cos(a) * dist,
      foliageBaseY + (rng() * 0.06 - 0.02) * s,
      z + Math.sin(a) * dist,
      {
        scale: [1.06, 0.85, 1.06],
        color: pick(bushGreens, rng),
      },
    );
  }

  // Royal marigold, rose, and jasmine floral accents nestled on outer foliage shoulders
  const blossomPalette = [0xf29f24, 0xe87a1d, 0xd8465d, 0xf7f1e1] as const;
  const accentCol = pick(blossomPalette, rng);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng() * 0.4;
    const dist = (0.125 + rng() * 0.045) * s;
    const by = foliageBaseY + (0.055 + rng() * 0.085) * s;
    batch.addSphere('foliage', 0.034 * s, 6, 5, x + Math.cos(a) * dist, by, z + Math.sin(a) * dist, {
      color: i % 2 === 0 ? accentCol : pick(blossomPalette, rng),
    });
  }
}

/** Heritage royal cast-iron campus lamp post with stepped stone plinth, brass collars & crowned lantern. */
export function addLampPost(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  height = 2.45,
): void {
  // Stepped matte stone plinth seated flush on baseY
  batch.addCylinder('ivoryConcrete', 0.165, 0.18, 0.06, 8, x, baseY + 0.03, z, { color: 0xdcd3c1 });
  batch.addCylinder('concreteGrey', 0.128, 0.145, 0.045, 8, x, baseY + 0.082, z, { color: 0x878279 });

  // Flared powder-coated cast-iron pedestal base
  batch.addCylinder('darkMetal', 0.072, 0.112, 0.24, 10, x, baseY + 0.224, z, { color: 0x22272c });
  // Lower brushed brass collar ring
  batch.addCylinder('brass', 0.082, 0.086, 0.032, 10, x, baseY + 0.352, z, { color: 0xcba65c });

  // Tapered main shaft
  const shaftBot = baseY + 0.368;
  const shaftTop = baseY + height - 0.02;
  const shaftH = Math.max(0.2, shaftTop - shaftBot);
  batch.addCylinder('darkMetal', 0.036, 0.052, shaftH, 10, x, shaftBot + shaftH * 0.5, z, {
    color: 0x293036,
  });

  // Mid-shaft decorative brass astragal ring
  batch.addCylinder('brass', 0.055, 0.055, 0.028, 10, x, shaftBot + shaftH * 0.42, z, {
    color: 0xcba65c,
  });

  // Lantern capital & brass support cup
  batch.addCylinder('brass', 0.088, 0.048, 0.052, 10, x, shaftTop + 0.015, z, { color: 0xcfa95e });

  // Warm frosted lantern globe
  const globeY = baseY + height + 0.115;
  batch.addSphere('warmGlow', 0.118, 10, 8, x, globeY, z, { scale: [0.96, 1.08, 0.96] });

  // Four slender cast-iron lantern cage ribs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    batch.addCylinder(
      'darkMetal',
      0.008,
      0.008,
      0.22,
      6,
      x + Math.cos(a) * 0.112,
      globeY + 0.008,
      z + Math.sin(a) * 0.112,
      { color: 0x20252a },
    );
  }

  // Wide stepped heritage lantern hood cap & brushed brass finial spire
  batch.addCylinder('darkMetal', 0.042, 0.158, 0.068, 8, x, globeY + 0.145, z, { color: 0x20252a });
  batch.addCylinder('brass', 0.028, 0.048, 0.028, 8, x, globeY + 0.19, z, { color: 0xd2ad62 });
  batch.addSphere('brass', 0.024, 8, 6, x, globeY + 0.224, z, { color: 0xd8b468 });
}

const STUDENT_TOPS = [
  0xf2ede0, 0xd85c6b, 0x2d6b8a, 0xd96838, 0x3b4958, 0xe8b238, 0x4f7d48, 0x8f3445,
  0x5f7b8a, 0x6f825e, 0xc77d5c, 0x4b435c, 0xdfd3be, 0x2c5c5c,
] as const;
const STUDENT_BOTTOMS = [
  0x2a3444, 0x363b42, 0x1e2530, 0x44526a, 0x4c4844, 0x243347, 0x5c5346, 0x3c4a46,
] as const;
const STUDENT_SKINS = [0xd8a882, 0xc9966f, 0xb68158, 0xa8744e, 0x94623f, 0x7f5133] as const;
const STUDENT_HAIR = [0x161312, 0x1d1815, 0x261d18] as const;
const STUDENT_SHOES = [0x242322, 0x342820, 0x262c36, 0x4a4540, 0x58544e] as const;
const STUDENT_PACKS = [0x1e3c42, 0x7a242c, 0x2c4260, 0x3d4245, 0x4a523e, 0x5c4738] as const;

/** Stylized miniature college student. */
export function addStudent(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  rng: () => number,
  opts: { seated?: boolean; hasBackpack?: boolean; scale?: number; topColor?: number; bottomColor?: number } = {},
): void {
  const s = (opts.scale ?? 1) * (0.94 + rng() * 0.12);
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * s * cos + lz * s * sin,
    baseY + ly * s,
    z - lx * s * sin + lz * s * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  const topCol = opts.topColor ?? pick(STUDENT_TOPS, rng);
  const botCol = opts.bottomColor ?? pick(STUDENT_BOTTOMS, rng);
  const skinCol = pick(STUDENT_SKINS, rng);
  const hairCol = pick(STUDENT_HAIR, rng);
  const shoeCol = pick(STUDENT_SHOES, rng);
  const isKurta = rng() > 0.62;
  const hairFull = rng() > 0.55;
  const torsoTopR = isKurta ? 0.098 : 0.104;
  const torsoBotR = isKurta ? 0.102 : 0.086;
  const hairScale: [number, number, number] = hairFull ? [1.0, 0.96, 1.09] : [0.96, 0.85, 1.04];

  if (opts.seated) {
    for (const lx of [-0.06, 0.06]) {
      batch.addBox('bark', 0.056 * s, 0.03 * s, 0.102 * s, ...p(lx, 0.015, 0.175), { rot, color: shoeCol });
      batch.addCylinder('students', 0.042 * s, 0.033 * s, 0.22 * s, 6, ...p(lx, 0.13, 0.15), { color: botCol });
      batch.addCylinder('students', 0.044 * s, 0.046 * s, 0.2 * s, 6, ...p(lx, 0.255, 0.06), {
        rot: [Math.PI * 0.5, rotY, 0],
        color: botCol,
      });
    }
    batch.addCylinder('students', torsoTopR * s, torsoBotR * s, 0.28 * s, 8, ...p(0, 0.43, -0.02), { color: topCol });
    batch.addSphere('students', 0.092 * s, 8, 5, ...p(0, 0.555, -0.02), {
      scale: [1.34, 0.42, 0.8],
      color: topCol,
    });
    batch.addCylinder('students', 0.032 * s, 0.036 * s, 0.052 * s, 6, ...p(0, 0.592, -0.016), { color: skinCol });
    batch.addSphere('students', 0.078 * s, 8, 7, ...p(0, 0.665, -0.012), {
      scale: [0.92, 1.06, 0.98],
      color: skinCol,
    });
    batch.addSphere('students', 0.082 * s, 8, 6, ...p(0, 0.688, -0.026), {
      scale: hairScale,
      color: hairCol,
    });
    return;
  }

  const stride = rng() > 0.45 ? 0.045 : 0;
  batch.addCylinder('students', 0.044 * s, 0.033 * s, 0.31 * s, 6, ...p(-0.056, 0.175, stride), { color: botCol });
  batch.addCylinder('students', 0.044 * s, 0.033 * s, 0.31 * s, 6, ...p(0.056, 0.175, -stride), { color: botCol });
  // Grounded shoes flush on baseY
  batch.addBox('bark', 0.056 * s, 0.03 * s, 0.106 * s, ...p(-0.056, 0.015, stride + 0.022), {
    rot,
    color: shoeCol,
  });
  batch.addBox('bark', 0.056 * s, 0.03 * s, 0.106 * s, ...p(0.056, 0.015, -stride + 0.022), {
    rot,
    color: shoeCol,
  });
  batch.addCylinder('students', torsoTopR * s, torsoBotR * s, 0.29 * s, 8, ...p(0, 0.465, 0), { color: topCol });
  batch.addSphere('students', 0.092 * s, 8, 5, ...p(0, 0.595, 0), {
    scale: [1.34, 0.42, 0.8],
    color: topCol,
  });
  for (const lx of [-0.118, 0.118]) {
    batch.addCylinder('students', 0.029 * s, 0.023 * s, 0.225 * s, 5, ...p(lx, 0.465, 0), {
      rot: [lx > 0 ? -stride * 2.2 : stride * 2.2, rotY, lx > 0 ? -0.1 : 0.1],
      color: topCol,
    });
  }
  batch.addCylinder('students', 0.032 * s, 0.036 * s, 0.055 * s, 6, ...p(0, 0.63, 0), { color: skinCol });
  batch.addSphere('students', 0.078 * s, 8, 7, ...p(0, 0.705, 0), {
    scale: [0.92, 1.06, 0.98],
    color: skinCol,
  });
  batch.addSphere('students', 0.082 * s, 8, 6, ...p(0, 0.728, -0.014), {
    scale: hairScale,
    color: hairCol,
  });
  if (opts.hasBackpack ?? rng() > 0.48) {
    batch.addBox('students', 0.145 * s, 0.2 * s, 0.078 * s, ...p(0, 0.48, -0.105), {
      rot,
      color: pick(STUDENT_PACKS, rng),
    });
  }
}

/** Lush Indian Neem / Peepal shade tree with buttressed root base and branching crown. */
export function addNeemTree(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  height: number,
  rng: () => number,
): void {
  const trunkH = height * 0.48;
  const rBot = height * 0.048;

  // Main trunk + flared root buttress collar seated flush at baseY
  batch.addCylinder('bark', rBot * 0.62, rBot, trunkH, 8, x, baseY + trunkH * 0.5, z, { color: 0x674933 });
  batch.addCylinder('bark', rBot * 1.02, rBot * 1.52, trunkH * 0.14, 8, x, baseY + trunkH * 0.07, z, {
    color: 0x563c2a,
  });
  // Secondary angled upper limbs reaching into the crown
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rng() * 0.6;
    const limbLen = height * 0.22;
    batch.addCylinder(
      'bark',
      rBot * 0.24,
      rBot * 0.42,
      limbLen,
      6,
      x + Math.cos(a) * limbLen * 0.34,
      baseY + trunkH * 0.92 + limbLen * 0.30,
      z + Math.sin(a) * limbLen * 0.34,
      {
        rot: [Math.sin(a) * 0.58, 0, -Math.cos(a) * 0.58],
        color: 0x5d412d,
      },
    );
  }

  const deepGreens = [0x3b642c, 0x467233, 0x355b28] as const;
  const sunGreens = [0x5d8d42, 0x6e9d4b, 0x7ea851, 0x4f7f3a] as const;
  const canopyBase = baseY + trunkH + height * 0.14;
  // Upper sunlit central dome
  addCanopyCluster(
    batch,
    'foliage',
    x,
    canopyBase + height * 0.21,
    z,
    height * 0.27,
    pick(sunGreens, rng),
    rng,
    0.70,
  );
  // Outer shaded/lit asymmetric sub-clusters
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.38;
    const rad = height * (0.145 + rng() * 0.068);
    const dist = height * (0.175 + rng() * 0.065);
    const dy = (rng() - 0.18) * height * 0.19;
    const col = dy < 0 ? pick(deepGreens, rng) : pick(sunGreens, rng);
    addCanopyCluster(batch, 'foliage', x + Math.cos(a) * dist, canopyBase + dy, z + Math.sin(a) * dist, rad, col, rng, 0.74);
  }
}

/** Graceful slender Indian campus Ashoka tree. */
export function addAshokaTree(
  batch: GeometryBatcher,
  x: number,
  baseY: number,
  z: number,
  height: number,
  rng: () => number,
): void {
  batch.addCylinder('bark', 0.07, 0.12, height * 0.36, 7, x, baseY + height * 0.18, z, { color: 0x5c412d });
  batch.addCylinder('bark', 0.11, 0.165, 0.14, 7, x, baseY + 0.07, z, { color: 0x4d3625 });
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = height * (0.155 * (1 - t * 0.58));
    const cy = baseY + height * (0.26 + t * 0.65);
    const col = i < 2 ? pick([0x36602b, 0x3e6b31], rng) : pick([0x4c7a38, 0x5b8b40, 0x679746], rng);
    addCanopyCluster(
      batch,
      'foliage',
      x + (rng() - 0.5) * 0.04,
      cy,
      z + (rng() - 0.5) * 0.04,
      r,
      col,
      rng,
      1.38,
    );
  }
}

/** Tasteful compact FOSS Club roll-up standee. */
export function addFossStandee(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  rotY: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    baseY + ly,
    cz - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Weighted brushed-aluminum cassette base + twin swing-out stabilizer feet flush on baseY
  batch.addBox('brass', 0.80, 0.078, 0.18, ...p(0, 0.039, 0), { rot, color: 0xc2c8cc });
  for (const lx of [-0.30, 0.30]) {
    batch.addBox('darkMetal', 0.055, 0.022, 0.34, ...p(lx, 0.011, 0), { rot, color: 0x31383e });
  }
  // End caps on cassette
  for (const lx of [-0.405, 0.405]) {
    batch.addBox('darkMetal', 0.024, 0.082, 0.19, ...p(lx, 0.041, 0), { rot, color: 0x262c32 });
  }
  // Tensioned rear mast pole with brass collar
  batch.addCylinder('brass', 0.026, 0.026, 0.035, 8, ...p(0, 0.095, -0.04), { color: 0x9aa4ac });
  batch.addCylinder('brass', 0.016, 0.016, 1.54, 8, ...p(0, 0.84, -0.04), { color: 0xb2bac0 });
  // Top snap rail with dark end caps
  batch.addBox('brass', 0.76, 0.04, 0.04, ...p(0, 1.60, 0), { rot, color: 0xc6ccd0 });
  for (const lx of [-0.388, 0.388]) {
    batch.addBox('darkMetal', 0.02, 0.044, 0.044, ...p(lx, 1.60, 0), { rot, color: 0x262c32 });
  }

  batch.add('fossStandee', new THREE.PlaneGeometry(0.72, 1.50), { pos: p(0, 0.84, 0.014), rot });
  batch.add('fossStandee', new THREE.PlaneGeometry(0.72, 1.50), {
    pos: p(0, 0.84, -0.014),
    rot: [0, rotY + Math.PI, 0],
  });
}

/** Tasteful small FOSS Club registration desk with laptops and clean front banner. */
export function addFossDesk(
  batch: GeometryBatcher,
  cx: number,
  baseY: number,
  cz: number,
  rotY: number,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    baseY + ly,
    cz - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];

  // Recessed dark toe-kick plinth seated flush on baseY
  batch.addBox('darkMetal', 1.42, 0.055, 0.62, ...p(0, 0.0275, 0), { rot, color: 0x10292e });
  // Main deep-teal satin painted counter cabinet
  batch.addBox('props', 1.48, 0.51, 0.68, ...p(0, 0.31, 0), { rot, color: 0x163d44 });
  // Subtle vertical brushed-brass corner pilasters
  for (const lx of [-0.742, 0.742]) {
    batch.addBox('brass', 0.022, 0.51, 0.028, ...p(lx, 0.31, 0.342), { rot, color: 0xc9a359 });
  }
  // Overhanging ivory stone countertop + thin brass edge trim
  batch.addBox('ivoryConcrete', 1.54, 0.055, 0.74, ...p(0, 0.59, 0), {
    rot,
    color: 0xf0e8d6,
    worldUvScale: 0.45,
  });
  batch.addBox('brass', 1.55, 0.014, 0.75, ...p(0, 0.562, 0), { rot, color: 0xc9a359 });

  batch.add('fossDeskBanner', new THREE.PlaneGeometry(1.38, 0.48), { pos: p(0, 0.295, 0.346), rot });

  // Pair of sleek laptops on the counter
  for (const lx of [-0.36, 0.32]) {
    const yaw = rotY + (lx < 0 ? 0.16 : -0.18);
    batch.addBox('darkMetal', 0.24, 0.016, 0.18, ...p(lx, 0.625, 0.03), { rot: [0, yaw, 0], color: 0x3b4248 });
    batch.addBox('darkMetal', 0.24, 0.16, 0.016, ...p(lx, 0.70, -0.052), { rot: [-0.25, yaw, 0], color: 0x262c32 });
    batch.add('warmGlow', new THREE.PlaneGeometry(0.205, 0.128), {
      pos: p(lx, 0.70, -0.038),
      rot: [-0.25, yaw, 0],
    });
  }
}
