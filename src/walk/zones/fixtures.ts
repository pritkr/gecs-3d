import { roadY } from "../levels";
import type { Kit } from "../kit";
const dark = "#292932",
  white = "#edece4",
  stripeWhite = "#ebe7dc",
  rumbleYellow = "#e2b22c",
  rumbleBlack = "#1e2024",
  powder = "#1d2027",
  powderDeep = "#14161b",
  steelMid = "#2b2f38",
  bolt = "#7c8391",
  plinthStone = "#4a4b4f",
  plinthLight = "#626367",
  plinthReveal = "#2f3136",
  masonryWarm = "#dad7cc",
  masonryCap = "#e5e2d8",
  masonryShade = "#c6c3b8",
  teak = "#8c5b33",
  teakDark = "#6d4525",
  teakEdge = "#a16e42",
  soil = "#3b2c20",
  foliageDeep = "#2f4f32",
  foliageMid = "#3f6a3f",
  foliageLit = "#54824d",
  lensWarm = "#ffd896",
  lensHot = "#ffe6b8",
  reflectAmber = "#ffaa38",
  reflectWhite = "#fff4d8";

const lamps = [
  [-45, 15],
  [-45, -24],
  [-16, -37],
  [17, -38],
  [50, -37],
  [65, -61],
  [84, -116],
  [123, -109],
  [46, 35],
  [25, 34],
  [-29, 34],
  [-16, -84],
  [12, -81],
  [52, -74],
  [66, -8],
  [-44, -71],
  [125, -4],
] as const;

function dressStreetlamps(k: Kit) {
  const g = k.local(0, roadY, 0);
  for (const [x, z] of lamps) {
    // Stepped matte masonry plinth seated flush into earth (-0.055), top at 0.115.
    g.box(plinthStone, x, 0.0075, z, 0.62, 0.125, 0.62, "trim");
    g.box(plinthReveal, x, 0.075, z, 0.49, 0.016, 0.49, "trim");
    g.box(plinthLight, x, 0.098, z, 0.52, 0.034, 0.52, "trim");
    // Satin dark steel anchor base plate with chamfered step, washers, 4 hex bolts & taller gusset fins.
    g.box(powderDeep, x, 0.128, z, 0.4, 0.026, 0.4, "steel");
    g.box(steelMid, x, 0.146, z, 0.34, 0.012, 0.34, "steel");
    for (const bx of [-0.148, 0.148])
      for (const bz of [-0.148, 0.148]) {
        g.pole(powderDeep, x + bx, 0.145, z + bz, 0.044, 0.008, "steel");
        g.pole(bolt, x + bx, 0.161, z + bz, 0.028, 0.026, "steel");
      }
    for (const s of [-1, 1]) {
      g.box(steelMid, x + s * 0.148, 0.198, z, 0.068, 0.106, 0.02, "steel");
      g.box(powderDeep, x + s * 0.132, 0.278, z, 0.04, 0.062, 0.022, "steel");
      g.box(steelMid, x, 0.198, z + s * 0.148, 0.02, 0.106, 0.068, "steel");
      g.box(powderDeep, x, 0.278, z + s * 0.132, 0.022, 0.062, 0.04, "steel");
    }

    // Slender tapered shaft collar sleeves, framed access hatch & upper neck rings.
    g.pole(powder, x, 0.21, z, 0.296, 0.13, "steel");
    g.pole(powderDeep, x, 0.285, z, 0.312, 0.024, "steel");
    g.pole(powder, x, 0.96, z, 0.276, 0.18, "steel");
    g.pole(powderDeep, x, 1.072, z, 0.288, 0.044, "steel");
    g.pole(steelMid, x, 1.116, z, 0.236, 0.046, "steel");
    g.pole(powder, x, 1.158, z, 0.192, 0.042, "steel");
    g.pole(powderDeep, x, 1.192, z, 0.162, 0.028, "steel");
    // Service access hatch with recessed perimeter bezel & twin security bolts.
    g.box(powderDeep, x, 0.72, z + 0.131, 0.102, 0.26, 0.018, "steel");
    g.box(steelMid, x, 0.72, z + 0.139, 0.082, 0.232, 0.012, "steel");
    for (const sy of [-0.085, 0.085])
      g.pole(
        bolt,
        x,
        0.72 + sy,
        z + 0.146,
        0.014,
        0.008,
        "steel",
        0,
        Math.PI / 2,
      );
    // Mid-shaft architectural collar band & slender upper taper neck rings.
    g.pole(powderDeep, x, 3.65, z, 0.162, 0.048, "steel");
    g.pole(steelMid, x, 3.65, z, 0.172, 0.016, "steel");
    g.pole(powderDeep, x, 6.84, z, 0.21, 0.028, "steel");
    g.pole(powder, x, 6.94, z, 0.224, 0.17, "steel");
    g.pole(steelMid, x, 7.04, z, 0.238, 0.024, "steel");
    g.pole(powderDeep, x, 7.13, z, 0.196, 0.072, "steel");
    g.pole(steelMid, x, 7.185, z, 0.132, 0.038, "steel");

    for (const s of [-1, 1]) {
      // Double-gusset bracket fins + graceful curved/angled luminaire arm enclosing core strut.
      g.box(
        powderDeep,
        x + s * 0.25,
        7.055,
        z,
        0.54,
        0.042,
        0.054,
        "steel",
        0,
        0,
        s * 0.62,
      );
      g.box(
        steelMid,
        x + s * 0.2,
        7.12,
        z,
        0.34,
        0.026,
        0.032,
        "steel",
        0,
        0,
        s * 0.42,
      );
      g.box(
        powder,
        x + s * 0.76,
        7.24,
        z,
        1.56,
        0.094,
        0.106,
        "steel",
        0,
        0,
        s * 0.23,
      );
      // Curved upper arch spine and underside stiffening rib for a tapered swan-neck silhouette.
      g.box(
        steelMid,
        x + s * 0.34,
        7.215,
        z,
        0.56,
        0.028,
        0.078,
        "steel",
        0,
        0,
        s * 0.36,
      );
      g.box(
        steelMid,
        x + s * 0.82,
        7.318,
        z,
        0.62,
        0.026,
        0.074,
        "steel",
        0,
        0,
        s * 0.18,
      );
      g.box(
        powderDeep,
        x + s * 1.21,
        7.392,
        z,
        0.32,
        0.068,
        0.124,
        "steel",
        0,
        0,
        s * 0.08,
      );
      g.box(
        powderDeep,
        x + s * 0.76,
        7.185,
        z,
        1.48,
        0.024,
        0.062,
        "steel",
        0,
        0,
        s * 0.23,
      );
      // Dark aluminum cutoff luminaire hood with heat-sink ribs, bezel skirt & crisp diffuser lens.
      g.box(powderDeep, x + s * 1.65, 7.504, z, 0.76, 0.044, 0.394, "steel");
      g.box(steelMid, x + s * 1.65, 7.534, z, 0.58, 0.018, 0.28, "steel");
      for (const rx of [-0.18, 0, 0.18])
        g.box(
          powderDeep,
          x + s * (1.65 + rx),
          7.546,
          z,
          0.026,
          0.014,
          0.25,
          "steel",
        );
      g.box(steelMid, x + s * 1.65, 7.476, z, 0.7, 0.016, 0.33, "steel");
      for (const vz of [-0.18, 0.18])
        g.box(powder, x + s * 1.65, 7.392, z + vz, 0.74, 0.128, 0.032, "steel");
      g.box(powder, x + s * 2.005, 7.392, z, 0.036, 0.128, 0.394, "steel");
      g.box(powder, x + s * 1.295, 7.392, z, 0.036, 0.114, 0.394, "steel");
      // Recessed diffuser lens seated cleanly below grounds.ts lens bottom (7.320) for zero z-fighting.
      g.box(lensWarm, x + s * 1.65, 7.31, z, 0.56, 0.014, 0.24, "light");
      g.box(lensHot, x + s * 1.65, 7.301, z, 0.48, 0.008, 0.18, "light");
    }
  }
}

function entranceBollards(k: Kit) {
  const g = k.local(0, roadY, 0);
  const spots: [number, number][] = [
    // Flanking the main gate approach road (road edges are at x = ±3.5).
    [-3.85, 53.5],
    [3.85, 53.5],
    [-3.85, 49.5],
    [3.85, 49.5],
    [-3.85, 45.5],
    [3.85, 45.5],
    [-3.85, 41.5],
    [3.85, 41.5],
    // Framing the Academic Building front drive plaza.
    [-4.9, 35.5],
    [4.9, 35.5],
    [-4.9, 31.5],
    [4.9, 31.5],
  ];
  for (const [x, z] of spots) {
    // Off-plaza bollards (z > 46) sit on earth (-0.055); plaza top is (-0.005).
    const offPlaza = z > 46;
    g.box(
      plinthStone,
      x,
      offPlaza ? -0.008 : 0.017,
      z,
      0.34,
      offPlaza ? 0.094 : 0.044,
      0.34,
      "trim",
    );
    g.box(plinthLight, x, 0.047, z, 0.29, 0.022, 0.29, "trim");
    // Satin dark steel anchor flange with 4 flush corner bolts.
    g.box(powderDeep, x, 0.068, z, 0.23, 0.026, 0.23, "steel");
    for (const bx of [-0.085, 0.085])
      for (const bz of [-0.085, 0.085])
        g.pole(bolt, x + bx, 0.089, z + bz, 0.018, 0.018, "steel");
    // Slimmer matte-satin cylindrical shaft with base collar and crisp reflective white/amber bands.
    g.pole(powderDeep, x, 0.1, z, 0.165, 0.04, "steel");
    g.pole(powder, x, 0.395, z, 0.132, 0.56, "steel");
    g.pole(powderDeep, x, 0.538, z, 0.144, 0.01, "steel");
    g.pole(reflectWhite, x, 0.556, z, 0.138, 0.022, "light");
    g.pole(powderDeep, x, 0.573, z, 0.142, 0.008, "steel");
    g.pole(reflectAmber, x, 0.591, z, 0.138, 0.024, "light");
    g.pole(powderDeep, x, 0.609, z, 0.144, 0.01, "steel");
    g.pole(powderDeep, x, 0.684, z, 0.174, 0.024, "steel");
    // Louvred warm-light lantern cage with twin horizontal glare-cutoff rings.
    g.box(lensHot, x, 0.752, z, 0.114, 0.122, 0.114, "light");
    g.pole(powderDeep, x, 0.735, z, 0.162, 0.012, "steel");
    g.pole(powderDeep, x, 0.772, z, 0.162, 0.012, "steel");
    for (const sx of [-0.062, 0.062])
      for (const sz of [-0.062, 0.062])
        g.pole(powder, x + sx, 0.752, z + sz, 0.014, 0.126, "steel");
    // Stepped overhanging architectural cap.
    g.pole(powderDeep, x, 0.824, z, 0.206, 0.026, "steel");
    g.pole(powder, x, 0.85, z, 0.18, 0.032, "steel");
  }
  // Low threshold uplight bars tucked inside the gate wing piers (road top = -0.030).
  for (const s of [-1, 1]) {
    const gx = s * 3.26,
      gz = 54.35;
    g.box(plinthStone, gx, -0.01, gz, 0.24, 0.05, 0.84, "trim");
    g.box(powderDeep, gx, 0.042, gz, 0.18, 0.064, 0.78, "steel");
    g.box(steelMid, gx, 0.076, gz, 0.16, 0.014, 0.75, "steel");
    g.box(lensWarm, gx, 0.086, gz, 0.1, 0.012, 0.66, "light");
  }
}

function entranceDetails(k: Kit) {
  const g = k.local(0, roadY, 0);
  // Flat flush zebra crossing inside the Main Gate (z=51.6, road top = -0.030).
  // Raised 3mm above road top to eliminate bottom-face z-fighting; clears uplights & bollards.
  for (let i = -3; i <= 3; i++) {
    g.box(stripeWhite, i * 0.8, -0.023, 51.6, 0.42, 0.008, 2.1, "paint");
  }
  g.box(stripeWhite, 0, -0.023, 53.0, 5.6, 0.008, 0.24, "paint");

  // Subtle flat yellow-black rumble bar on the south approach (z=60.2, road top = -0.017).
  // Slight clearance from road top and 4mm gaps between segments eliminate z-fighting.
  const segments = 10,
    segW = 0.57,
    startX = -((segments - 1) * segW) / 2;
  for (let i = 0; i < segments; i++) {
    const color = i % 2 === 0 ? rumbleYellow : rumbleBlack;
    g.box(
      color,
      startX + i * segW,
      -0.009,
      60.2,
      segW - 0.004,
      0.012,
      0.62,
      "paint",
    );
  }

  // Flat/flush reflective amber/white road cat-eye studs along centerline (z=62..140, every 10m).
  // Road top is -0.017, dashes -0.0135; stepped base/cap/lenses share zero coplanar faces.
  for (let z = 62; z <= 140; z += 10) {
    g.box(powderDeep, 0, -0.009, z, 0.18, 0.008, 0.18, "steel");
    g.box(steelMid, 0, -0.0035, z, 0.13, 0.005, 0.11, "steel");
    const even = ((z - 62) / 10) % 2 === 0;
    g.box(
      even ? reflectAmber : reflectWhite,
      0,
      -0.0025,
      z + 0.056,
      0.105,
      0.005,
      0.022,
      "light",
    );
    g.box(
      even ? reflectWhite : reflectAmber,
      0,
      -0.0025,
      z - 0.056,
      0.105,
      0.005,
      0.022,
      "light",
    );
  }

  // Two subtle flat/flush reflective gate-post chevrons framing the Main Gate approach
  // on the concrete kerbs (x=±3.66, kerb top=0.013, z=60.2) — raised 2mm to prevent z-fighting.
  for (const s of [-1, 1]) {
    const cx = s * 3.66,
      cz = 60.2;
    g.box(powderDeep, cx, 0.021, cz, 0.28, 0.012, 0.64, "steel");
    for (const [dz, yaw, col, len] of [
      [-0.1, s * 0.55, reflectAmber, 0.22],
      [0.1, -s * 0.55, reflectAmber, 0.22],
      [-0.19, s * 0.55, reflectWhite, 0.18],
      [0.19, -s * 0.55, reflectWhite, 0.18],
    ] as const) {
      g.box(col, cx, 0.029, cz + dz, len, 0.006, 0.044, "light", yaw);
    }
  }
}

function forecourtPedestal(k: Kit) {
  // White 3-tier circular pedestal from real campus videos (12.25.20 / 12.31.40 / 12.28.30).
  // Seated flush on the front drive plaza top (-0.005 in roadY frame).
  // Offset east of the central gate-to-portico lane (|x| <= 4.9), north of the E-W road (z >= 36.3),
  // and well clear of the parked cars (x = 15, 20) and all landmark spawns.
  const p = k.local(8.5, roadY - 0.005, 32.8);
  // Matte cast-stone footing curb + shadow reveal + Tier 1 wide base plinth (bottom flush at y=0).
  p.pole(plinthStone, 0, 0.025, 0, 2.38, 0.05, "trim");
  p.pole(plinthReveal, 0, 0.058, 0, 2.22, 0.018, "trim");
  p.pole(masonryCap, 0, 0.078, 0, 2.26, 0.022, "trim");
  p.pole(white, 0, 0.175, 0, 2.16, 0.188, "plaster");
  p.pole(plinthReveal, 0, 0.278, 0, 2.12, 0.018, "trim");
  p.pole(masonryCap, 0, 0.308, 0, 2.28, 0.044, "trim");
  p.pole(masonryShade, 0, 0.336, 0, 2.18, 0.016, "trim");
  // Tier 2 stepped middle drum with crisp base fillet, shadow necking & cornice molding.
  p.pole(masonryCap, 0, 0.354, 0, 1.62, 0.02, "trim");
  p.pole(white, 0, 0.478, 0, 1.54, 0.244, "plaster");
  p.pole(plinthReveal, 0, 0.612, 0, 1.5, 0.018, "trim");
  p.pole(masonryCap, 0, 0.642, 0, 1.68, 0.044, "trim");
  p.pole(masonryShade, 0, 0.67, 0, 1.58, 0.016, "trim");
  // Tier 3 upper circular display drum + base molding + stone cap + satin steel/timber crown medallion.
  p.pole(masonryCap, 0, 0.69, 0, 1.04, 0.024, "trim");
  p.pole(white, 0, 0.93, 0, 0.96, 0.468, "plaster");
  p.pole(plinthReveal, 0, 1.174, 0, 0.92, 0.018, "trim");
  p.pole(masonryCap, 0, 1.206, 0, 1.1, 0.048, "trim");
  p.pole(powderDeep, 0, 1.24, 0, 0.84, 0.018, "steel");
  p.pole(teak, 0, 1.253, 0, 0.72, 0.012, "wood");
  // Clean satin steel halyard cleat mounted on the south face of Tier 3.
  p.box(powderDeep, 0, 0.94, 0.486, 0.056, 0.14, 0.016, "steel");
  for (const sy of [-0.048, 0.048])
    p.pole(bolt, 0, 0.94 + sy, 0.498, 0.014, 0.008, "steel", 0, Math.PI / 2);
  p.box(steelMid, 0, 0.94, 0.514, 0.024, 0.032, 0.042, "steel");
  p.box(bolt, 0, 0.94, 0.538, 0.16, 0.022, 0.018, "steel");
  p.solid(0, 0.63, 0, 2.2, 1.26, 2.2);
}

function architecturalBench(k: Kit, x: number, z: number, yaw = 0) {
  // Grounded bench: matte cast-stone pier legs, satin dark steel frame, oiled timber slats.
  const b = k.local(x, 0, z, yaw);
  for (const sx of [-0.72, 0.72]) {
    // Grounded masonry pier footing (bottom exactly at y=0).
    b.box(plinthStone, sx, 0.035, 0, 0.2, 0.07, 0.56, "trim");
    b.box(masonryWarm, sx, 0.21, 0, 0.14, 0.29, 0.48, "trim");
    // Shadow-reveal satin steel saddle plate + seat & angled backrest stanchions.
    b.box(powderDeep, sx, 0.368, 0, 0.16, 0.028, 0.5, "steel");
    b.box(powder, sx, 0.398, 0, 0.06, 0.036, 0.48, "steel");
    b.box(powder, sx, 0.635, 0.21, 0.052, 0.45, 0.048, "steel", 0, 0.16);
    // Crisp steel armrest loop.
    b.box(powderDeep, sx, 0.565, -0.18, 0.044, 0.3, 0.044, "steel");
    b.box(steelMid, sx, 0.625, 0.02, 0.05, 0.032, 0.44, "steel");
  }
  b.box(powderDeep, 0, 0.29, 0, 1.44, 0.036, 0.052, "steel");
  // Oiled timber seat slats with clean architectural spacing & bevelled end grain.
  for (let i = 0; i < 4; i++) {
    const sz = -0.18 + i * 0.115;
    b.box(i % 2 === 0 ? teak : teakEdge, 0, 0.432, sz, 1.88, 0.038, 0.088, "wood");
    for (const ex of [-0.94, 0.94])
      b.box(teakDark, ex, 0.432, sz, 0.012, 0.036, 0.086, "wood");
  }
  // Oiled timber backrest slats tilted with the steel stanchions.
  for (let i = 0; i < 2; i++) {
    const by = 0.63 + i * 0.155;
    const bz = 0.215 + i * 0.026;
    b.box(
      i === 0 ? teak : teakEdge,
      0,
      by,
      bz,
      1.88,
      0.115,
      0.034,
      "wood",
      0,
      0.16,
    );
  }
  b.solid(0, 0.45, 0.02, 1.9, 0.9, 0.58);
}

function architecturalPlanter(k: Kit, x: number, z: number, yaw = 0) {
  // Grounded masonry trough planter with steel collar trim, coping rim, soil & layered foliage.
  const p = k.local(x, 0, z, yaw);
  p.box(plinthStone, 0, 0.04, 0, 1.56, 0.08, 0.78, "trim");
  p.box(plinthReveal, 0, 0.088, 0, 1.46, 0.018, 0.68, "trim");
  p.box(masonryWarm, 0, 0.34, 0, 1.48, 0.49, 0.7, "plaster");
  // Satin dark steel vertical corner straps and lower drain slot band.
  for (const sx of [-0.742, 0.742]) {
    p.box(powderDeep, sx, 0.34, 0, 0.024, 0.5, 0.72, "steel");
    p.box(bolt, sx, 0.14, 0, 0.03, 0.022, 0.12, "steel");
  }
  p.box(plinthReveal, 0, 0.592, 0, 1.44, 0.018, 0.66, "trim");
  p.box(masonryCap, 0, 0.625, 0, 1.58, 0.05, 0.8, "trim");
  p.box(soil, 0, 0.618, 0, 1.36, 0.04, 0.58, "earth");
  // Multi-tone structured shrub clusters seated cleanly in the soil bed.
  p.leaf(foliageDeep, -0.36, 0.79, -0.02, 0.54, 0.38, 0.46, 0.25);
  p.leaf(foliageMid, 0.02, 0.84, 0.02, 0.62, 0.46, 0.5, -0.18);
  p.leaf(foliageDeep, 0.38, 0.77, -0.03, 0.5, 0.34, 0.44, 0.42);
  p.leaf(foliageLit, -0.16, 0.94, 0.06, 0.34, 0.24, 0.32, 0.1);
  p.leaf(foliageLit, 0.24, 0.9, -0.04, 0.3, 0.22, 0.28, -0.35);
  p.solid(0, 0.45, 0, 1.58, 0.9, 0.8);
}

function courtyardNoticeBoard(k: Kit, x: number, z: number, yaw = 0) {
  // Architectural campus notice board: stone footings, satin steel H-frame, oiled timber backing.
  const n = k.local(x, 0, z, yaw);
  for (const sx of [-1.02, 1.02]) {
    n.box(plinthStone, sx, 0.045, 0, 0.32, 0.09, 0.32, "trim");
    n.box(plinthLight, sx, 0.105, 0, 0.24, 0.03, 0.24, "trim");
    n.box(powderDeep, sx, 0.132, 0, 0.18, 0.024, 0.18, "steel");
    n.box(powder, sx, 1.16, 0, 0.088, 2.04, 0.088, "steel");
  }
  // Low tie bar tying both uprights above the stone footings.
  n.box(powderDeep, 0, 0.42, 0, 1.96, 0.045, 0.056, "steel");
  // Mitered satin steel display cabinet housing.
  n.box(powderDeep, 0, 1.52, 0, 2.02, 1.18, 0.14, "steel");
  n.box(steelMid, 0, 2.09, 0.02, 2.04, 0.055, 0.16, "steel");
  n.box(steelMid, 0, 0.95, 0.02, 2.04, 0.055, 0.16, "steel");
  // Oiled timber inner tackboard backing + subtle pinned notice sheets.
  n.box(teakDark, 0, 1.52, 0.048, 1.86, 1.02, 0.035, "wood");
  const sheets: [number, number, number, number, string][] = [
    [-0.58, 1.68, 0.42, 0.48, white],
    [-0.08, 1.72, 0.46, 0.38, masonryCap],
    [0.46, 1.64, 0.44, 0.52, white],
    [-0.52, 1.22, 0.38, 0.28, masonryWarm],
    [0.02, 1.28, 0.48, 0.32, white],
    [0.54, 1.2, 0.36, 0.26, masonryShade],
  ];
  for (const [px, py, pw, ph, col] of sheets) {
    n.box(col, px, py, 0.072, pw, ph, 0.008, "paint");
    n.box("#b8392e", px, py + ph * 0.42, 0.078, 0.032, 0.024, 0.008, "paint");
  }
  // Header accent strip + slim overhanging rain canopy with warm downlight lens.
  n.box(powder, 0, 2.18, 0.05, 2.28, 0.055, 0.36, "steel");
  n.box(powderDeep, 0, 2.145, 0.08, 2.22, 0.02, 0.26, "steel");
  n.box(lensWarm, 0, 2.132, 0.14, 1.72, 0.014, 0.05, "light");
  n.solid(0, 1.12, 0, 2.28, 2.24, 0.36);
}

function courtyardRailing(k: Kit, x: number, z: number, len: number, yaw = 0) {
  // Low satin dark steel railing with cast-stone foot pads and oiled timber top rail.
  const r = k.local(x, 0, z, yaw);
  const bays = Math.max(1, Math.round(len / 1.4));
  const step = len / bays;
  const start = -len / 2;
  for (let i = 0; i <= bays; i++) {
    const px = start + i * step;
    r.box(plinthStone, px, 0.025, 0, 0.16, 0.05, 0.16, "trim");
    r.box(powderDeep, px, 0.06, 0, 0.11, 0.022, 0.11, "steel");
    r.box(powder, px, 0.48, 0, 0.052, 0.84, 0.052, "steel");
  }
  // Satin steel bottom & mid tension rails + vertical pickets.
  r.box(powderDeep, 0, 0.19, 0, len, 0.032, 0.036, "steel");
  r.box(steelMid, 0, 0.78, 0, len, 0.032, 0.036, "steel");
  const pickets = Math.floor(len / 0.22);
  for (let i = 1; i < pickets; i++) {
    const px = start + (i / pickets) * len;
    if (Math.abs((px - start) % step) < 0.06) continue;
    r.box(powder, px, 0.485, 0, 0.018, 0.57, 0.018, "steel");
  }
  // Warm oiled-timber top handrail cap for tactile contrast against dark steel.
  r.box(teak, 0, 0.915, 0, len + 0.1, 0.042, 0.082, "wood");
  r.solid(0, 0.47, 0, len + 0.1, 0.94, 0.16);
}

function forecourtSeatingAndPlanters(k: Kit) {
  // West forecourt alcove opposite the east 3-tier pedestal (x=+8.5, z=32.8).
  // Seated flush on the front drive plaza top (-0.005 in roadY frame).
  const plaza = k.local(0, roadY - 0.005, 0);
  architecturalBench(plaza, -8.3, 32.8, 0);
  architecturalPlanter(plaza, -10.55, 32.8, 0);
  architecturalPlanter(plaza, -6.25, 32.8, 0);
  courtyardNoticeBoard(plaza, -13.2, 33.1, 0.18);
  courtyardRailing(plaza, -8.4, 34.85, 4.6, 0);
}

function corridorDustbins(k: Kit) {
  // Bright red corridor/junction dustbin tucked beside the SE water cooler (x=23.8, z=13.95).
  // Clears the ground-floor gallery loop path (z=11.75) by > 1.7m.
  const redBin = k.local(22.75, 0, 13.68, Math.PI);
  redBin.pole(powderDeep, 0, 0.022, 0, 0.468, 0.044, "steel");
  redBin.pole(plinthReveal, 0, 0.056, 0, 0.39, 0.026, "trim");
  redBin.pole("#c92522", 0, 0.34, 0, 0.41, 0.56, "paint");
  redBin.pole(steelMid, 0, 0.145, 0, 0.436, 0.026, "steel");
  redBin.pole(powderDeep, 0, 0.355, 0, 0.422, 0.014, "steel");
  redBin.pole(steelMid, 0, 0.565, 0, 0.436, 0.026, "steel");
  // Stepped collar frame and tapered domed open-top lid ring.
  redBin.pole(powderDeep, 0, 0.618, 0, 0.442, 0.018, "steel");
  redBin.pole("#d9322f", 0, 0.652, 0, 0.454, 0.054, "paint");
  redBin.pole("#b8201d", 0, 0.684, 0, 0.39, 0.022, "paint");
  redBin.pole(powderDeep, 0, 0.696, 0, 0.28, 0.014, "steel");
  redBin.solid(0, 0.34, 0, 0.468, 0.7, 0.468);

  // Pink swing-lid dustbin with cyan/teal lid tucked beside the SW fire extinguisher (x=-23, z=13.94).
  // Clears the ground-floor gallery loop path (z=11.75) by > 1.7m.
  const pinkBin = k.local(-22.15, 0, 13.68, Math.PI);
  pinkBin.box(powderDeep, 0, 0.018, 0, 0.414, 0.036, 0.354, "steel");
  pinkBin.box("#e06a98", 0, 0.33, 0, 0.36, 0.588, 0.3, "paint");
  for (const s of [-1, 1]) {
    pinkBin.box("#c5527f", s * 0.184, 0.33, 0, 0.016, 0.5, 0.22, "paint");
    pinkBin.box(powderDeep, s * 0.186, 0.08, 0, 0.018, 0.028, 0.26, "steel");
    pinkBin.box(steelMid, s * 0.185, 0.59, 0, 0.018, 0.022, 0.308, "steel");
  }
  pinkBin.box(powderDeep, 0, 0.628, 0, 0.4, 0.018, 0.338, "steel");
  pinkBin.box("#1da4a8", 0, 0.654, 0, 0.392, 0.044, 0.332, "paint");
  pinkBin.box("#1a2426", 0, 0.684, 0.02, 0.304, 0.036, 0.236, "steel");
  pinkBin.box("#24bbc0", 0, 0.728, -0.02, 0.33, 0.042, 0.268, "paint", 0, 0.22);
  pinkBin.box(powderDeep, 0, 0.71, -0.145, 0.14, 0.016, 0.022, "steel", 0, 0.22);
  for (const s of [-1, 1]) {
    pinkBin.pole(
      powderDeep,
      s * 0.188,
      0.708,
      0,
      0.038,
      0.036,
      "steel",
      0,
      0,
      Math.PI / 2,
    );
    pinkBin.pole(
      bolt,
      s * 0.206,
      0.708,
      0,
      0.016,
      0.008,
      "steel",
      0,
      0,
      Math.PI / 2,
    );
  }
  pinkBin.solid(0, 0.38, 0, 0.414, 0.76, 0.354);
}

export function fixtures(k: Kit) {
  // v08 01:22: leave the central through-route unobstructed.
  const table = k.local(-2.4, 0, -16.6);
  table.solid(0, 0.44, 0, 1.78, 0.88, 2.74);
  table.box("#414459", 0, 0.737, 0, 1.525, 0.046, 2.74, "paint");
  // Trim intersecting white lines so none share coplanar faces at corners/midline.
  table.box(white, 0, 0.761, 0, 0.004, 0.002, 2.701, "paint");
  for (const s of [-1, 1]) {
    table.box(white, 0.752 * s, 0.761, 0, 0.019, 0.002, 2.74, "paint");
    table.box(white, 0, 0.761, 1.36 * s, 1.485, 0.002, 0.019, "paint");
    table.box(dark, 0, 0.697, 0.63 * s, 1.47, 0.061, 1.19, "steel");
    table.box(dark, 0.804 * s, 0.72, 0, 0.17, 0.027, 0.07, "steel");
    table.box(dark, 0.86 * s, 0.82, 0, 0.03, 0.22, 0.034, "steel");
    table.box(dark, 0, 0.22, 0.89 * s, 1.18, 0.032, 0.04, "steel");
    for (const t of [-1, 1]) {
      table.box(dark, 0.59 * s, 0.35, 0.89 * t, 0.048, 0.68, 0.048, "steel");
      table.pole(
        "#17181a",
        0.59 * s,
        0.043,
        0.89 * t,
        0.085,
        0.049,
        "steel",
        0,
        0,
        Math.PI / 2,
      );
    }
  }
  for (let i = -71; i <= 71; i++)
    table.box(dark, 0.012 * i, 0.839, 0, 0.0015, 0.152, 0.0015, "steel");
  for (let i = 0; i < 12; i++)
    table.box(dark, 0, 0.765 + i * 0.012, 0, 1.72, 0.0015, 0.0015, "steel");
  table.box(white, 0, 0.915, 0, 1.72, 0.008, 0.004, "paint");
  for (const y of [0, 7.5]) {
    const b = k.local(23.8, y, 13.95, Math.PI);
    b.solid(0, 0.72, 0.32, 1.08, 1.44, 0.63);
    // Grounded dark plinth closes the 2.5cm gap beneath the steel cabinet (bottom y=0.025).
    b.box("#23262b", 0, 0.015, 0.32, 1.02, 0.03, 0.58, "trim");
    b.box("#a3adb4", 0, 0.57, 0.32, 1.04, 1.09, 0.6, "steel");
    b.box("#22568c", 0, 1.32, 0.2, 1.04, 0.49, 0.36, "paint");
    b.box("#5185a5", 0, 0.89, 0.625, 1.04, 0.11, 0.05, "trim");
    for (const x of [-0.27, 0.27])
      b.pole(dark, x, 1.09, 0.49, 0.043, 0.16, "steel");
    for (let j = 0; j < 10; j++)
      b.box(dark, 0, 0.21 + j * 0.042, 0.625, 0.78, 0.012, 0.01, "steel");
  }
  for (const y of [0, 3.75, 7.5]) {
    const b = k.local(-23, y, 13.94, Math.PI);
    b.pole("#992619", 0, 1, 0.14, 0.22, 0.56, "paint");
    b.pole(dark, 0, 1.31, 0.14, 0.076, 0.088, "steel");
    b.box(dark, 0, 1.37, 0.14, 0.19, 0.04, 0.06, "steel");
    b.pole(white, 0, 1.04, 0.14, 0.224, 0.115, "paint");
    b.pole("#ad3023", 0.55, 1.34, 0.148, 0.57, 0.16, "paint", 0, Math.PI / 2);
    b.pole(dark, 0.55, 1.34, 0.237, 0.24, 0.04, "steel", 0, Math.PI / 2);
  }
  for (const x of [-3, 0, 3]) {
    const tank = k.local(x, 12.06, 16);
    tank.box("#afa89a", 0, 0.18, 0, 2.7, 0.36, 2.7, "trim");
    tank.pole(dark, 0, 1.42, 0, 2.24, 2.12, "paint");
    for (let j = 0; j < 10; j++)
      tank.pole("#383839", 0, 0.51 + 0.2 * j, 0, 2.29, 0.054, "paint");
    tank.pole(dark, 0, 2.54, 0, 0.82, 0.14, "paint");
    tank.pole("#c1b6a3", 0, 1.35, 1.23, 0.078, 2.7, "steel");
  }
  k.pole("#c1b6a3", 0, 12.24, 17.23, 0.082, 8, "steel", 0, 0, Math.PI / 2);
  dressStreetlamps(k);
  entranceBollards(k);
  entranceDetails(k);
  forecourtPedestal(k);
  forecourtSeatingAndPlanters(k);
  corridorDustbins(k);
}
