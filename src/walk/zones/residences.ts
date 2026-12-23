import { site, type Kit } from "../kit";
const boysWallPalette = ["#e0cba4", "#d8be95"],
  boysCorePalette = ["#b45340", "#a64a3a"],
  girlsWall = "#dcbba4",
  girlsCore = "#9e5856",
  girlsCompoundWall = "#e5d3c2",
  girlsSill = "#c7bdb3",
  girlsDampPlinth = "#6a6058",
  girlsShadowLip = "#8c8279",
  iron = "#282b30",
  lampGlow = "#fff0b8",
  staffWallPalette = ["#ede7dc", "#e6dfd3"],
  towerWall = "#e0c5a2",
  towerWing = "#b45340",
  white = "#f0e7d4",
  girlsWhite = "#f4ece2",
  staffWhite = "#f5f1e8",
  trim = "#d8d0c2",
  sillTone = "#c4bbb0",
  staffCoping = "#6c655d",
  plinthDark = "#4f4841",
  staffPlinthDark = "#433e39",
  staffPlinthCap = "#625a52",
  rail = "#34393c",
  downspout = "#6e7273",
  frameTone = "#353c42",
  boysGlassPalette = ["#1e3a5f", "#18304f", "#244269", "#142740"],
  girlsGlassPalette = ["#1f3b5c", "#18304c", "#26466b", "#152840"],
  staffGlassPalette = ["#233342", "#1c2a38", "#2a3c4c", "#172430"],
  pipeDark = "#2d3234",
  woodTone = "#67574a",
  brass = "#b39258",
  acBody = "#d9d6ce",
  acCap = "#b9b6ae",
  acGrille = "#383d42",
  warmLandingGlow = "#ffdca2",
  clothPalette = ["#b6c1c8", "#c8a996", "#8ea199", "#cfc3a8", "#9e8e96"],
  ladderSteel = "#2d3238",
  overflowPipe = "#4c5356",
  planterTerracotta = "#b86b4b",
  planterCement = "#9f978c",
  soilTone = "#4b3a2e",
  foliagePalette = ["#4b6b3e", "#5b7d48", "#3f5b35", "#65844e"],
  beaconGlow = "#ffd48a";
interface BayStyle {
  trim?: string;
  sill?: string;
  glass?: readonly string[];
  ac?: boolean;
  clothesline?: boolean;
}
function acUnit(b: Kit, x: number, y: number) {
  // Galvanized under-mount support bar, condenser casing, top cap & fan grille
  b.box(rail, x, y - 0.29, 0.16, 0.58, 0.04, 0.28, "steel");
  b.box(acBody, x, y, 0.19, 0.78, 0.54, 0.28, "paint");
  b.box(acCap, x, y + 0.285, 0.19, 0.81, 0.03, 0.3, "steel");
  b.pole(acGrille, x - 0.12, y - 0.01, 0.335, 0.4, 0.025, "steel", 0, Math.PI / 2);
}
function dryingClothes(
  b: Kit,
  x: number,
  y: number,
  z: number,
  width: number,
  seed: number,
  mountWall = false,
) {
  b.box(rail, x, y, z, width, 0.024, 0.024, "steel");
  if (mountWall) {
    for (const s of [-1, 1] as const)
      b.box(rail, x + s * (width / 2 - 0.04), y, z / 2, 0.028, 0.032, z, "steel");
  }
  const c1 = clothPalette[Math.floor(hash(seed * 73 + 3) * clothPalette.length)]!;
  const c2 = clothPalette[Math.floor(hash(seed * 43 + 17) * clothPalette.length)]!;
  const drop1 = 0.42 + hash(seed * 29 + 7) * 0.22;
  const w1 = 0.36 + hash(seed * 19 + 11) * 0.16;
  const off1 = -width * 0.2 + (hash(seed * 37 + 5) - 0.5) * 0.18;
  // Single double-sided garment volume wrapping the drying rail
  b.box(c1, x + off1, y - drop1 / 2 + 0.014, z, w1, drop1 + 0.028, 0.056, "paint");
  if (hash(seed * 61 + 23) > 0.45) {
    const drop2 = 0.34 + hash(seed * 11 + 29) * 0.18;
    const w2 = 0.32 + hash(seed * 31 + 2) * 0.14;
    const off2 = width * 0.22 + (hash(seed * 17 + 9) - 0.5) * 0.12;
    b.box(c2, x + off2, y - drop2 / 2 + 0.014, z, w2, drop2 + 0.028, 0.056, "paint");
  }
}
function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function terracePlanter(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  terracotta: boolean,
  seed: number,
) {
  const bodyTone = terracotta ? planterTerracotta : planterCement;
  const finish = terracotta ? "plaster" : "trim";
  // Grounded trough body, overhanging rim lip & dark potting soil bed
  k.box(bodyTone, x, y + 0.21, z, w, 0.42, d, finish);
  k.box(terracotta ? "#a35b3e" : sillTone, x, y + 0.45, z, w + 0.08, 0.06, d + 0.08, finish);
  k.box(soilTone, x, y + 0.435, z, w - 0.12, 0.05, d - 0.12, "earth");
  // Low leafy green accents spaced along the long axis
  const alongX = w >= d;
  const span = Math.max(w, d) - 0.36;
  const count = Math.max(2, Math.round(span / 0.56));
  for (let i = 0; i < count; i++) {
    const r = hash(seed * 41 + i * 19 + 7);
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const ox = alongX ? t * span : (r - 0.5) * 0.12;
    const oz = alongX ? (r - 0.5) * 0.12 : t * span;
    const leafW = 0.38 + r * 0.16;
    const leafH = 0.24 + hash(seed * 23 + i * 11) * 0.16;
    const leafD = 0.34 + hash(seed * 31 + i * 13) * 0.14;
    const tone = foliagePalette[Math.floor(hash(seed * 17 + i * 29) * foliagePalette.length)]!;
    k.leaf(tone, x + ox, y + 0.48 + leafH * 0.42, z + oz, leafW, leafH, leafD, r * Math.PI);
  }
}
function cornerBeacon(k: Kit, x: number, y: number, z: number) {
  // Tiny warm parapet/aviation corner beacon cap for soft Dandiya-night skyline sparkle
  k.pole(iron, x, y + 0.09, z, 0.14, 0.18, "steel");
  k.pole(beaconGlow, x, y + 0.25, z, 0.16, 0.14, "light");
}
function bays(
  k: Kit,
  w: number,
  floors: number,
  balcony = false,
  seed = 0,
  style: BayStyle = {},
) {
  const tColor = style.trim ?? white,
    sColor = style.sill ?? sillTone,
    gPalette = style.glass ?? boysGlassPalette;
  const n = Math.max(1, Math.floor(w / 3.1)),
    span = w / n;
  // Continuous horizontal floor-band string courses across full facade width
  for (let f = 1; f < floors; f++)
    k.box(trim, 0, f * 3.37, 0.04, w, 0.14, 0.1, "trim");
  // Continuous balcony slab and rails spanning recessed bays
  if (balcony && n > 4) {
    const balW = (n - 4) * span;
    const bc = Math.max(6, Math.round(balW / 0.62));
    for (let f = 0; f < floors; f++) {
      const y = f * 3.37;
      k.box(tColor, 0, y + 0.12, 0.99, balW, 0.24, 2);
      k.box(rail, 0, y + 1.24, 1.86, balW, 0.055, 0.065, "steel");
      k.box(rail, 0, y + 0.34, 1.86, balW, 0.04, 0.045, "steel");
      for (let j = 1; j < bc; j++) {
        const bx = (j / bc - 0.5) * balW;
        k.box(rail, bx, y + 0.79, 1.86, 0.024, 0.9, 0.024, "steel");
      }
      for (let si = 0; si <= n - 4; si++) {
        const sx = (si / (n - 4) - 0.5) * balW;
        k.pole(rail, sx, y + 0.75, 1.86, 0.05, 1.12, "steel");
      }
    }
  }
  for (let i = 0; i < n; i++) {
    const b = k.local((i + 0.5) * span - w / 2, 0, 0);
    const recessed = balcony && i >= 2 && i < n - 2;
    for (let f = 0; f < floors; f++) {
      const y = f * 3.37;
      const r = hash(seed * 31 + i * 17 + f * 7);
      const glassTone = gPalette[Math.floor(r * gPalette.length)]!;
      // Single backing reveal frame behind opaque glass (2mm gap prevents Z-fighting)
      b.box(tColor, 0, y + 1.77, 0.055, 2.32, 1.68, 0.11, "trim");
      b.box(glassTone, 0, y + 1.77, 0.122, 2.11, 1.48, 0.02, "glass");
      // Recessed mullion & slim horizontal transom bar
      b.box("#dcd6cb", 0, y + 1.77, 0.144, 0.062, 1.48, 0.024, "steel");
      b.box(frameTone, 0, y + 2.1, 0.142, 2.11, 0.045, 0.02, "steel");
      // Projecting drip sill & lintel hood
      b.box(sColor, 0, y + 0.985, 0.14, 2.42, 0.09, 0.28, "trim");
      b.box(tColor, 0, y + 2.69, 0.21, 2.44, 0.12, 0.62, "trim");
      // Subtle outdoor AC condenser units beside/below select staff & tower windows
      if (
        !recessed &&
        style.ac &&
        (floors === 1 || f >= 1) &&
        hash(r * 41 + 19) > 0.62
      ) {
        const ax = hash(r * 23 + 7) > 0.5 ? 0.62 : -0.62;
        const ay = floors === 1 ? y + 0.62 : y + 0.55;
        acUnit(b, ax, ay);
      }
      // Subtle hostel wall-mounted clothes-drying bar & muted towel/shirt accents
      if (!recessed && style.clothesline && f >= 1 && hash(r * 59 + 11) > 0.78) {
        dryingClothes(b, 0, y + 0.82, 0.34, 1.32, r * 101 + f * 13 + i, true);
      }
      // Balcony drying rail & occasional muted towel/shirt on upper levels
      if (recessed && f >= 1 && hash(r * 67 + 29) > 0.62) {
        dryingClothes(
          b,
          0,
          y + 1.1,
          1.68,
          span * 0.72,
          r * 83 + f * 7 + i,
          false,
        );
      }
    }
    b.box(
      tColor,
      -span / 2,
      1.685 * floors,
      0.18,
      0.24,
      floors * 3.37,
      recessed ? 3.65 : 0.49,
    );
    // Vertical expansion / downspout accent pipe with hopper & grounded splash pad
    if (i % 4 === 0) {
      const px = -span / 2 + 0.14;
      b.pole(
        downspout,
        px,
        1.685 * floors,
        0.22,
        0.075,
        floors * 3.37,
        "steel",
      );
      b.box(downspout, px, floors * 3.37 - 0.14, 0.22, 0.18, 0.22, 0.18, "steel");
      b.pole(downspout, px, 0.24, 0.3, 0.082, 0.24, "steel", 0, 0.85);
      b.box(sColor, px, 0.04, 0.42, 0.28, 0.08, 0.36, "trim");
    }
  }
}
function girlsHostelCompound(k: Kit, h: typeof site.hostel3) {
  const c = k.local(h.x, 0, h.z, h.yaw);
  // Asymmetric perimeter keeps all 4 corners inside the campus boundary while clearing stairwell sills.
  const westX = -26,
    eastX = 27,
    northZ = -22,
    southZ = 25;
  const gateHalf = 2.1; // 4.2 m clear passable entrance opening
  const pierW = 0.68;
  const pierX = gateHalf + pierW / 2; // ±2.44 m

  function wallRun(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    skipStartPier = false,
    skipEndPier = false,
  ) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const seg = c.local(
      (x1 + x2) / 2,
      0,
      (z1 + z2) / 2,
      Math.atan2(z1 - z2, x2 - x1),
    );
    // Warm dusty-peach/cream plaster panel above a damp concrete plinth.
    seg.box(girlsCompoundWall, 0, 1.09, 0, len, 1.78, 0.24);
    seg.box(plinthDark, 0, 0.16, 0, len + 0.04, 0.36, 0.34, "trim");
    seg.box(girlsSill, 0, 0.37, 0, len + 0.04, 0.06, 0.38, "trim");
    // Coping cap & dark vertical steel spike fencing along the top.
    seg.box(girlsWhite, 0, 2.06, 0, len + 0.12, 0.12, 0.44, "trim");
    seg.box(iron, 0, 2.22, 0, len, 0.04, 0.045, "steel");
    seg.box(iron, 0, 2.66, 0, len, 0.045, 0.045, "steel");
    // Spaced masonry piers with plinth bases and caps.
    const count = Math.max(1, Math.round(len / 4.6));
    const step = len / count;
    for (let i = 0; i <= count; i++) {
      if ((i === 0 && skipStartPier) || (i === count && skipEndPier)) continue;
      const px = -len / 2 + i * step;
      seg.box(plinthDark, px, 0.17, 0, 0.5, 0.38, 0.5, "trim");
      seg.box(girlsWhite, px, 1.24, 0, 0.4, 1.88, 0.4);
      seg.box(girlsWhite, px, 2.26, 0, 0.54, 0.1, 0.54, "trim");
    }
    for (let x = -len / 2 + 0.25; x < len / 2 - 0.2; x += 0.48) {
      const rem = ((x + len / 2) % step + step) % step;
      if (rem < 0.22 || step - rem < 0.22) continue;
      seg.box(iron, x, 2.51, 0, 0.032, 0.74, 0.032, "steel");
    }
    // Collider on wall segment only.
    seg.solid(0, 1.4, 0, len, 2.8, 0.34);
  }

  // Front (+Z) wing walls flanking the open 4.2 m entrance gate.
  wallRun(westX, southZ, -pierX - pierW / 2, southZ, false, true);
  wallRun(pierX + pierW / 2, southZ, eastX, southZ, true, false);
  // Side & rear walls.
  wallRun(eastX, southZ, eastX, northZ, true, false);
  wallRun(eastX, northZ, westX, northZ, true, true);
  wallRun(westX, northZ, westX, southZ, false, true);

  // Taller entrance gate piers with recessed accent panels, stepped caps & warm globe lamps.
  for (const s of [-1, 1] as const) {
    const sx = s * pierX;
    c.solid(sx, 1.65, southZ, pierW + 0.04, 3.3, pierW + 0.04);
    c.box(plinthDark, sx, 0.2, southZ, 0.8, 0.44, 0.8, "trim");
    c.box(girlsSill, sx, 0.45, southZ, 0.84, 0.06, 0.84, "trim");
    c.box(girlsWhite, sx, 1.72, southZ, pierW, 2.48, pierW);
    for (const fz of [-1, 1] as const)
      c.box(
        girlsCore,
        sx,
        1.72,
        southZ + fz * (pierW / 2 + 0.012),
        0.4,
        1.8,
        0.02,
        "plaster",
      );
    c.box(girlsSill, sx, 2.99, southZ, 0.78, 0.07, 0.78, "trim");
    c.box(girlsWhite, sx, 3.075, southZ, 0.88, 0.1, 0.88, "trim");
    c.box(girlsSill, sx, 3.165, southZ, 0.5, 0.08, 0.5, "trim");
    // Warm globe pillar lamp.
    c.pole(iron, sx, 3.245, southZ, 0.22, 0.08, "steel");
    c.pole(iron, sx, 3.34, southZ, 0.1, 0.12, "steel");
    c.pole(brass, sx, 3.41, southZ, 0.24, 0.03, "steel");
    c.pole(lampGlow, sx, 3.6, southZ, 0.36, 0.34, "light");
    c.pole(iron, sx, 3.78, southZ, 0.18, 0.03, "steel");
    c.pole(iron, sx, 3.82, southZ, 0.07, 0.06, "steel");
  }

  // Overhead wrought-iron portal frame, scrollwork frieze, dual-sided plaque & cambered arch.
  const beamYBot = 2.99;
  const beamYTop = 3.51;
  c.box(iron, 0, beamYBot, southZ, 4.38, 0.11, 0.24, "steel");
  c.box(brass, 0, 2.92, southZ, 4.22, 0.03, 0.16, "steel");
  c.box(iron, 0, beamYTop, southZ, 4.34, 0.11, 0.26, "steel");
  c.box(brass, 0, 3.58, southZ, 4.4, 0.035, 0.3, "steel");
  // Vertical end stiles anchoring the frieze cleanly inside the pier caps.
  for (const s of [-1, 1] as const) {
    c.box(iron, s * 1.94, 3.255, southZ, 0.07, 0.54, 0.22, "steel");
    c.pole(brass, s * 1.94, 3.635, southZ, 0.085, 0.08, "steel");
  }
  // Central contrasting header plaque visible from both road and courtyard.
  c.box(girlsCore, 0, 3.255, southZ, 1.98, 0.37, 0.108, "plaster");
  c.box(brass, 0, 3.45, southZ, 2.08, 0.03, 0.18, "steel");
  c.box(brass, 0, 3.06, southZ, 2.08, 0.03, 0.18, "steel");
  for (const s of [-1, 1] as const) {
    c.box(iron, s * 1.01, 3.255, southZ, 0.055, 0.41, 0.19, "steel");
    c.pole(brass, s * 1.01, 3.255, southZ, 0.08, 0.21, "steel", 0, Math.PI / 2);
  }
  c.sign("GIRLS HOSTEL", 0, 3.255, southZ + 0.082, 1.88, 0.3, 0, girlsWhite, girlsCore);
  c.sign(
    "GIRLS HOSTEL",
    0,
    3.255,
    southZ - 0.082,
    1.88,
    0.3,
    Math.PI,
    girlsWhite,
    girlsCore,
  );
  // Flanking wrought-iron vertical bars & diamond scrollwork wings.
  for (const s of [-1, 1] as const) {
    const cx = s * 1.475;
    c.box(iron, cx, 3.255, southZ, 0.87, 0.036, 0.04, "steel");
    for (const bx of [1.18, 1.38, 1.58, 1.78] as const)
      c.box(iron, s * bx, 3.255, southZ, 0.03, 0.41, 0.032, "steel");
    for (const tilt of [-1, 1] as const)
      c.box(iron, cx, 3.255, southZ, 0.86, 0.028, 0.036, "steel", 0, 0, tilt * 0.42);
    c.pole(brass, cx, 3.255, southZ, 0.09, 0.075, "steel", 0, Math.PI / 2);
  }
  // Crowning cambered double-chord wrought-iron arch with vertical pickets & apex finial.
  const archHalf = 1.68;
  const archBaseY = 3.595;
  const archRise = 0.56;
  const archSegs = 10;
  const archY = (ax: number) => archBaseY + archRise * (1 - (ax / archHalf) ** 2);
  for (let i = 0; i < archSegs; i++) {
    const x1 = -archHalf + (i / archSegs) * archHalf * 2;
    const x2 = -archHalf + ((i + 1) / archSegs) * archHalf * 2;
    const y1 = archY(x1);
    const y2 = archY(x2);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) + 0.02;
    const roll = Math.atan2(dy, dx);
    c.box(iron, (x1 + x2) / 2, (y1 + y2) / 2, southZ, len, 0.06, 0.08, "steel", 0, 0, roll);
    c.box(
      iron,
      (x1 + x2) / 2,
      (y1 + y2) / 2 - 0.13,
      southZ,
      len * 0.96,
      0.032,
      0.048,
      "steel",
      0,
      0,
      roll,
    );
  }
  for (const ax of [-1.26, -0.945, -0.63, -0.315, 0, 0.315, 0.63, 0.945, 1.26] as const) {
    const topY = archY(ax);
    const h = topY - archBaseY;
    c.box(iron, ax, archBaseY + h / 2, southZ, 0.028, h, 0.03, "steel");
    if (ax === -0.63 || ax === 0 || ax === 0.63)
      c.pole(brass, ax, topY - 0.065, southZ, 0.055, 0.058, "steel", 0, Math.PI / 2);
  }
  const apexY = archY(0);
  c.pole(iron, 0, apexY + 0.1, southZ, 0.04, 0.2, "steel");
  c.pole(brass, 0, apexY + 0.12, southZ, 0.1, 0.06, "steel", 0, Math.PI / 2);
  c.box(brass, 0, apexY + 0.23, southZ, 0.045, 0.1, 0.045, "steel");

  // Concrete entrance apron / threshold pad with flanking kerbs (no blocking collider).
  c.box(girlsSill, 0, 0.025, 23.96, 3.98, 0.05, 7.28, "paver");
  c.box(girlsShadowLip, 0, 0.032, southZ, 4.02, 0.064, 0.46, "trim");
  c.box(girlsSill, 0, 0.02, 27.62, 4.26, 0.04, 0.08, "trim");
  for (const jz of [21.8, 23.2, 26.3] as const)
    c.box(girlsDampPlinth, 0, 0.027, jz, 3.96, 0.054, 0.045, "trim");
  for (const s of [-1, 1] as const) {
    // Split kerbs around the gate pier plinths (z = 24.56..25.44) to avoid clipping.
    c.box(girlsWhite, s * 2.06, 0.05, 22.46, 0.14, 0.1, 4.2, "trim");
    c.box(girlsWhite, s * 2.06, 0.05, 26.52, 0.14, 0.1, 2.16, "trim");
  }

  // Open double-leaf wrought-iron gate swung open to frame the entrance (no collider across opening).
  const leafW = 2.02;
  for (const s of [-1, 1] as const) {
    const hingeX = s * (gateHalf - 0.04);
    const dir = -s; // left leaf extends +X from hinge, right leaf extends -X from hinge
    const leaf = c.local(hingeX, 0, southZ - 0.08, -dir * 0.95);
    // Outer hinge stile & inner meeting stile.
    leaf.box(iron, dir * 0.04, 1.28, 0, 0.06, 2.2, 0.06, "steel");
    leaf.box(iron, dir * (leafW - 0.04), 1.28, 0, 0.06, 2.2, 0.06, "steel");
    // Bottom, mid, and top horizontal rails.
    for (const ry of [0.22, 0.72, 1.56, 2.28])
      leaf.box(iron, dir * (leafW / 2), ry, 0, leafW, 0.055, 0.055, "steel");
    // Lower kick plate panel.
    leaf.box(rail, dir * (leafW / 2), 0.47, 0, leafW - 0.12, 0.45, 0.025, "steel");
    // Closely spaced vertical wrought-iron bars with spear tips.
    for (let bx = 0.22; bx < leafW - 0.12; bx += 0.2) {
      leaf.box(iron, dir * bx, 1.28, 0, 0.032, 2.04, 0.032, "steel");
      leaf.box(iron, dir * bx, 2.41, 0, 0.022, 0.1, 0.022, "steel");
    }
    // Brass latch handle on meeting stile & hinge barrels on pier side.
    leaf.box(brass, dir * (leafW - 0.14), 1.12, 0, 0.14, 0.06, 0.09, "steel");
    for (const hy of [0.58, 1.98])
      leaf.pole(iron, 0, hy, 0, 0.075, 0.16, "steel");
  }
}
export function homes(k: Kit) {
  const hostels = [site.hostel1, site.hostel2, site.hostel3];
  for (let hi = 0; hi < hostels.length; hi++) {
    const h = hostels[hi]!;
    const isGirls = h === site.hostel3;
    const wallTone = isGirls ? girlsWall : boysWallPalette[hi % boysWallPalette.length]!;
    const coreTone = isGirls ? girlsCore : boysCorePalette[hi % boysCorePalette.length]!;
    const trimTone = isGirls ? girlsWhite : white;
    const bayStyle: BayStyle = isGirls
      ? {
          trim: girlsWhite,
          sill: girlsSill,
          glass: girlsGlassPalette,
          clothesline: true,
        }
      : {
          trim: white,
          sill: sillTone,
          glass: boysGlassPalette,
          clothesline: true,
        };
    const coreGlass = isGirls ? "#1f3b5c" : "#193252";
    const b = k.local(h.x, 0, h.z, h.yaw);
    for (let i = 0; i < 4; i++) {
      const w = i % 2 ? h.d : h.w,
        d = i % 2 ? h.w : h.d;
      const sideTrim = i % 2 ? 16 : 0;
      const g = b.local(0, 0, 0, (i * Math.PI) / 2).local(0, 0, d / 2);
      g.box(wallTone, 0, 5, -4, w - sideTrim, 10.25, 8);
      g.solid(0, 5, -4, w, 10.25, 8);
      // Side wings span cleanly between front/back parapets to prevent corner overlap & Z-fighting
      g.box(trimTone, 0, 10.34, -4, i % 2 ? w - 16.17 : w + 0.06, 0.67, 8.17);
      // Roof coping trim
      g.box(sillTone, 0, 10.69, -4, i % 2 ? w - 16.29 : w + 0.16, 0.08, 8.29, "trim");
      g.box(isGirls ? "#827870" : "#807568", 0, 0.27, 0.1, w, 0.65, 0.27);
      g.box(bayStyle.sill!, 0, 0.61, 0.14, w + 0.04, 0.06, 0.31, "trim");
      g.box(plinthDark, 0, 0.1, 0.13, w + 0.06, 0.24, 0.34, "trim");
      if (isGirls) {
        // Articulated damp-weathered plinth splash band & lower parapet cornice ledge.
        g.box(girlsDampPlinth, 0, 0.38, 0.115, w + 0.02, 0.22, 0.29, "trim");
        g.box(girlsSill, 0, 10.02, -4, i % 2 ? w - 16.28 : w + 0.18, 0.08, 8.28, "trim");
        // Vertical masonry pilasters between bay pairs.
        const nBays = Math.max(1, Math.floor(w / 3.1));
        const baySpan = w / nBays;
        const coreCenter = w / 2 - 3;
        for (let bi = 0; bi <= nBays; bi += 2) {
          const px = bi * baySpan - w / 2;
          if (px > coreCenter - 3.05 && px < coreCenter + 3.05) continue;
          g.box(girlsWhite, px, 5.31, 0.06, 0.42, 9.34, 0.18, "trim");
        }
      }
      bays(g, w, 3, false, hi * 13 + i * 5 + 1, bayStyle);
      g.box(coreTone, w / 2 - 3, 5.92, 0.16, 5.48, 11.84, 1.66);
      g.box(plinthDark, w / 2 - 3, 0.1, 0.16, 5.62, 0.24, 1.8, "trim");
      if (isGirls || i !== 0)
        g.box(bayStyle.sill!, w / 2 - 3, 0.25, 0.16, 5.68, 0.06, 1.86, "trim");
      g.box(trimTone, w / 2 - 3, 11.93, -1.64, 5.81, 0.24, 5.56);
      g.box(sillTone, w / 2 - 3, 12.06, -1.64, 5.92, 0.07, 5.66, "trim");
      // Tiny warm corner beacon caps on the outer front corners of each hostel stair core
      for (const sx of [-1, 1] as const)
        cornerBeacon(g, w / 2 - 3 + sx * 2.72, 12.095, 0.95);
      // Painted signage & recessed double timber entrance doors on Boys Hostel 1 & 2 front cores
      if (!isGirls && i === 0) {
        const cx = w / 2 - 3;
        const hostelTitle = hi === 0 ? "BOYS HOSTEL 1" : "BOYS HOSTEL 2";
        // Ochre-cream fascia plaque mounted clearly above the entrance portal
        g.box("#d8a64d", cx, 3.36, 1.04, 3.64, 0.72, 0.12, "plaster");
        g.box(trimTone, cx, 3.74, 1.06, 3.76, 0.06, 0.16, "trim");
        g.box(iron, cx, 2.98, 1.06, 3.76, 0.05, 0.16, "steel");
        g.sign(hostelTitle, cx, 3.36, 1.125, 3.44, 0.56, 0, "#241812", "#f2dfaf");
        // Entrance door portal: flanking pilasters, transom glazing & double teak leaves
        g.box(iron, cx, 1.38, 1.02, 2.26, 2.66, 0.09, "steel");
        g.box("#1a324d", cx, 2.40, 1.065, 2.02, 0.42, 0.04, "glass");
        g.box(iron, cx, 2.18, 1.08, 2.12, 0.06, 0.06, "steel");
        for (const ds of [-1, 1] as const) {
          g.box(woodTone, cx + ds * 0.52, 1.12, 1.068, 0.96, 2.10, 0.06, "wood");
          g.box("#4d3e33", cx + ds * 0.52, 0.54, 1.098, 0.72, 0.68, 0.025, "wood");
          g.box("#4d3e33", cx + ds * 0.52, 1.54, 1.098, 0.72, 0.76, 0.025, "wood");
          g.box(brass, cx + ds * 0.12, 1.08, 1.115, 0.045, 0.28, 0.045, "steel");
        }
        g.box(iron, cx, 1.12, 1.088, 0.04, 2.12, 0.05, "steel");
        // Projecting porch canopy with warm soffit light & stepped stone threshold
        g.box(coreTone, cx, 2.86, 1.56, 3.24, 0.18, 1.24, "plaster");
        g.box(trimTone, cx, 2.96, 1.58, 3.34, 0.06, 1.30, "trim");
        g.box(lampGlow, cx, 2.75, 1.52, 0.88, 0.04, 0.22, "light");
        g.box(sillTone, cx, 0.06, 1.36, 2.82, 0.12, 0.84, "paver");
      }
      // Stairwell glazing sits proud of core front face (z=0.99) inside backing frame
      for (let j = 0; j < 3; j++) {
        const wy = 1.9 + j * 3.38;
        const wx = w / 2 - 3;
        g.box(trimTone, wx, wy - 0.02, 1.04, 1.72, 2.12, 0.1, "trim");
        g.box(bayStyle.sill!, wx, wy - 1.04, 1.1, 1.8, 0.09, 0.23, "trim");
        if (isGirls)
          g.box(girlsWhite, wx, wy + 1.21, 1.19, 2.04, 0.1, 0.44, "trim");
        g.box(coreGlass, wx, wy, 1.102, 1.51, 2, 0.02, "glass");
        // Warm stairwell landing glow bars (upper batten + mid-landing strip for Dandiya night)
        g.box(lampGlow, wx, wy + 0.94, 1.12, 0.86, 0.05, 0.016, "light");
        g.box(warmLandingGlow, wx, wy + 0.39, 1.12, 0.62, 0.036, 0.014, "light");
        g.box("#dcd6cb", wx, wy, 1.124, 0.055, 2, 0.024, "steel");
        g.box(frameTone, wx, wy + 0.35, 1.122, 1.51, 0.045, 0.02, "steel");
      }
      if (i % 2 === 0 || isGirls) {
        const sw = w - 12,
          sd = 6;
        g.solar(0, 10.72, -4, sw, sd);
        // Perimeter edge rails & corner row stanchions grounding the solar array cleanly
        for (const sz of [-1, 1] as const)
          g.box(rail, 0, 10.77, -4 + sz * (sd / 2 + 0.04), sw + 0.14, 0.08, 0.06, "steel");
        for (const sx of [-1, 1] as const) {
          g.box(rail, sx * (sw / 2 + 0.04), 10.77, -4, 0.06, 0.08, sd + 0.14, "steel");
          for (const rv of [-1.5, 1.5] as const)
            g.pole(rail, sx * (sw / 2), 10.86, -4 + rv, 0.075, 0.26, "steel");
        }
      }
      // Subtle terrace planter troughs along clear front hostel roof ledges (i = 0, 2)
      if (i % 2 === 0) {
        const ledgeZ = -0.4;
        terracePlanter(
          g,
          -7.5,
          10.73,
          ledgeZ,
          2.0,
          0.48,
          (hi + i) % 2 === 0,
          hi * 31 + i * 7 + 1,
        );
        if (i === 0)
          terracePlanter(
            g,
            1.5,
            10.73,
            ledgeZ,
            1.8,
            0.48,
            (hi + i) % 2 === 1,
            hi * 31 + i * 7 + 2,
          );
      }
    }
    if (isGirls) girlsHostelCompound(k, h);
  }
  const t = site.tower,
    b = k.local(t.x, 0, t.z, t.yaw);
  b.box(towerWall, 0, 8.44, -1, 28, 16.88, 20);
  b.solid(0, 8.44, -1, 28, 16.88, 20);
  b.box(plinthDark, 0, 0.1, -1, 28.44, 0.24, 20.44, "trim");
  b.box(sillTone, 0, 0.25, -1, 28.5, 0.06, 20.5, "trim");
  const towerStyle: BayStyle = { ac: true };
  bays(b.local(0, 0, 9), 28, 5, true, 101, towerStyle);
  bays(b.local(14, 0, -1, Math.PI / 2), 20, 5, false, 102, towerStyle);
  bays(b.local(-14, 0, -1, -Math.PI / 2), 20, 5, false, 103, towerStyle);
  bays(b.local(0, 0, -11, Math.PI), 28, 5, false, 104, towerStyle);
  b.box(white, 0, 17.18, -1, 28.53, 0.68, 20.43);
  // Roof parapet coping trim
  b.box(sillTone, 0, 17.54, -1, 28.68, 0.09, 20.58, "trim");
  b.box(boysWallPalette[0]!, -4, 18.72, -3, 8, 3.2, 7);
  b.box(white, -4, 20.36, -3, 8.32, 0.16, 7.32, "trim");
  // Subtle terrace planter troughs on the 5F tower penthouse terrace
  terracePlanter(b, -10.8, 17.585, 7.8, 2.2, 0.68, true, 501);
  terracePlanter(b, -5.2, 17.585, 7.8, 2.0, 0.68, false, 502);
  terracePlanter(b, 0.4, 17.585, 7.8, 2.2, 0.68, true, 503);
  terracePlanter(b, -11.6, 17.585, 1.4, 0.68, 2.0, false, 504);
  terracePlanter(b, -11.6, 17.585, -4.6, 0.68, 2.0, true, 505);
  // Warm parapet & aviation corner beacon caps on the 5F water tower penthouse & main parapet
  for (const bx of [-7.88, -0.12] as const)
    for (const bz of [-6.38, 0.38] as const)
      cornerBeacon(b, bx, 20.44, bz);
  for (const bx of [-13.92, 13.92] as const)
    for (const bz of [-10.88, 8.88] as const)
      cornerBeacon(b, bx, 17.585, bz);
  // Stairhead penthouse access ladder framing on east face
  for (const lz of [-3.22, -2.78] as const) {
    b.pole(ladderSteel, 0.18, 19.22, lz, 0.042, 3.36, "steel");
    b.box(ladderSteel, 0.06, 20.88, lz, 0.28, 0.038, 0.038, "steel");
  }
  for (let ry = 17.86; ry <= 20.32; ry += 0.36)
    b.box(ladderSteel, 0.18, ry, -3, 0.028, 0.028, 0.44, "steel");
  // Rooftop water tanks on structural stands with piping header & overflow pipes
  b.box(pipeDark, 8, 18.18, -2.55, 6.9, 0.09, 0.09, "steel");
  for (const x of [5, 8, 11]) {
    // Structural steel stand deck & 4 legs
    b.box(rail, x, 18.02, -4, 2.24, 0.08, 2.24, "steel");
    for (const [lx, lz] of [
      [-0.95, -0.95],
      [0.95, -0.95],
      [-0.95, 0.95],
      [0.95, 0.95],
    ] as const)
      b.pole(rail, x + lx, 17.72, -4 + lz, 0.08, 0.6, "steel");
    // Tank body & stepped top lid
    b.pole("#343430", x, 19.28, -4, 2.15, 2.43, "paint");
    b.pole("#262826", x, 20.54, -4, 2.2, 0.1, "paint");
    b.pole("#3d3f3c", x, 20.64, -4, 0.72, 0.12, "paint");
    // Outlet riser pipe to header manifold
    b.pole(pipeDark, x, 18.18, -2.75, 0.09, 0.45, "steel");
    b.pole(pipeDark, x, 17.8, -2.55, 0.085, 0.76, "steel");
    // Overflow stub pipe & vertical drop
    b.pole(overflowPipe, x + 0.52, 20.22, -2.84, 0.052, 0.42, "steel", 0, Math.PI / 2);
    b.pole(overflowPipe, x + 0.52, 18.93, -2.65, 0.048, 2.58, "steel");
  }
  // Shared steel access ladder climbing to rooftop water-tank deck
  for (const lx of [3.95, 4.35] as const)
    b.pole(ladderSteel, lx, 19.1, -2.66, 0.04, 3.1, "steel");
  for (let ry = 17.86; ry <= 20.42; ry += 0.36)
    b.box(ladderSteel, 4.15, ry, -2.66, 0.42, 0.026, 0.026, "steel");
  for (const [x, z, w, levels] of [
    [12.7, 7, 6.4, 2],
    [8.1, 8.7, 2.8, 1],
  ] as const) {
    const height = 3.51 * levels + 0.53;
    b.box(towerWing, x, height / 2, z, w, height, 8);
    b.solid(x, height / 2, z, w, height, 8);
    b.box(plinthDark, x, 0.1, z, w + 0.24, 0.24, 8.24, "trim");
    b.box(sillTone, x, 0.25, z, w + 0.3, 0.06, 8.3, "trim");
    b.box(white, x, height, z, w + 0.26, 0.18, 8.32);
    b.box(sillTone, x, height + 0.12, z, w + 0.36, 0.07, 8.42, "trim");
    bays(b.local(x, 0, z + 4), w, levels, false, Math.round(x * 10 + z), towerStyle);
  }
  // Framed recessed corridor doors with transoms, handles, continuous slab & landing glow bars
  for (let f = 0; f < 5; f++) {
    const dy = 3.37 * f;
    b.box(white, 0, 2.95 + dy, 10, 14, 0.16, 2.13);
    for (const x of [-5.25, -1.75, 1.75, 5.25]) {
      const dx = x - 0.73;
      b.box(white, dx, dy + 1.385, 9.21, 1.3, 2.73, 0.14, "trim");
      b.box(frameTone, dx, dy + 2.28, 9.3, 1.12, 0.06, 0.04, "steel");
      b.box(woodTone, dx, dy + 1.14, 9.3, 1.1, 2.22, 0.04, "wood");
      b.box(brass, dx + 0.39, dy + 1.06, 9.34, 0.13, 0.035, 0.04, "steel");
      b.box("#1c324a", dx, dy + 2.48, 9.295, 1.08, 0.34, 0.025, "glass");
      b.box(lampGlow, dx, dy + 2.8, 9.56, 0.72, 0.035, 0.06, "light");
    }
  }
  for (const x of [-13.65, 6.78]) {
    b.pole("#d1c7ae", x, 8.55, 9.39, 0.13, 17.1);
    for (let j = 0; j < 5; j++)
      b.pole(rail, x, 1.685 + 3.37 * j, 9.39, 0.17, 0.065);
  }
  const staffStyle: BayStyle = {
    trim: staffWhite,
    sill: staffCoping,
    glass: staffGlassPalette,
    ac: true,
  };
  const annexes = [site.staff1, site.staff2, site.shed, site.north];
  for (let ai = 0; ai < annexes.length; ai++) {
    const h = annexes[ai]!;
    const wallTone = staffWallPalette[ai % staffWallPalette.length]!;
    const b = k.local(h.x, 0, h.z, h.yaw),
      levels = h.w > 20 ? 2 : 1;
    if (levels === 2) {
      for (const s of [-1, 1]) {
        const wing = b.local((s * h.w) / 4, 0, (s * (h.d - 12)) / 2);
        wing.box(wallTone, 0, 3.4, 0, h.w / 2, 6.8, 12);
        wing.solid(0, 3.4, 0, h.w / 2, 6.8, 12);
        wing.box(staffPlinthDark, 0, 0.1, 0, h.w / 2 + 0.24, 0.24, 12.24, "trim");
        wing.box(staffPlinthCap, 0, 0.25, 0, h.w / 2 + 0.3, 0.06, 12.3, "trim");
        wing.box(staffWhite, 0, 6.91, 0, 15.12, 0.32, 12.24);
        wing.box(staffCoping, 0, 7.1, 0, 15.26, 0.09, 12.38, "trim");
        for (const i of [-1, 1])
          bays(
            wing.local(0, 0, i * 6, i === 1 ? 0 : Math.PI),
            14.9,
            2,
            false,
            200 + ai * 19 + s * 7 + i,
            staffStyle,
          );
      }
      continue;
    }
    b.box(wallTone, 0, levels * 1.7, 0, h.w, levels * 3.4, h.d);
    b.solid(0, levels * 1.7, 0, h.w, levels * 3.4, h.d);
    b.box(staffPlinthDark, 0, 0.1, 0, h.w + 0.24, 0.24, h.d + 0.24, "trim");
    b.box(staffPlinthCap, 0, 0.25, 0, h.w + 0.3, 0.06, h.d + 0.3, "trim");
    b.box(staffWhite, 0, levels * 3.4, 0, h.w + 0.6, 0.36, h.d + 0.6);
    b.box(staffCoping, 0, levels * 3.4 + 0.22, 0, h.w + 0.74, 0.09, h.d + 0.74, "trim");
    bays(b.local(0, 0, h.d / 2), h.w, levels, false, 300 + ai * 11, staffStyle);
  }
}
