import { shore } from "../shore";
import { boundary, site, type Kit } from "../kit";
const grey = "#ada69c",
  metal = "#626368",
  iron = "#282b30",
  white = "#d8d1c7";
function edge(k: Kit, x: number, z: number, X: number, Z: number) {
  return {
    b: k.local((x + X) / 2, 0, (z + Z) / 2, Math.atan2(z - Z, X - x)),
    w: Math.hypot(x - X, z - Z),
  };
}
export function fence(k: Kit) {
  boundary.forEach(([x, z], i) => {
    const [X, Z] = boundary[(i + 1) % boundary.length]!;
    const { b, w } = edge(k, x, z, X, Z);
    if (i === 12) {
      // Leave the main gate opening (x in -3.1..3.1) passable while keeping both wing walls solid.
      for (const [ax, az, bx, bz] of [
        [x, z, 3.1, 58.48],
        [-3.1, 57.65, X, Z],
      ] as const) {
        const wing = edge(k, ax, az, bx, bz);
        wing.b.solid(0, 1.37, 0, wing.w, 2.74, 0.48);
      }
      return;
    }
    b.box(white, 0, 1.06, 0, w, 2.0, 0.22);
    // Single damp plinth and coping band matching the original 2.21m crown height.
    b.box("#64645a", 0, 0.18, 0, w, 0.36, 0.3);
    b.box("#d4d0c6", 0, 2.135, 0, w + 0.08, 0.15, 0.4);
    // Dark vertical metal-bar/spike fencing: batched bottom/top rails + bay-aligned pickets.
    b.box(iron, 0, 2.3, 0, w, 0.04, 0.038, "steel");
    b.box(iron, 0, 2.74, 0, w, 0.042, 0.038, "steel");
    b.solid(0, 1.4, 0, w + 0.1, 2.8, 0.28);
    const bayCount = Math.max(1, Math.round(w / 4.5));
    const bayLen = w / bayCount;
    for (let j = 0; j < bayCount; j++) {
      const px = -w / 2 + j * bayLen;
      b.box(white, px, 1.15, 0, 0.34, 2.3, 0.42);
      b.box("#d4d0c6", px, 2.33, 0, 0.44, 0.08, 0.5);
      const bayCenter = px + bayLen / 2;
      const clearSpan = Math.max(0.4, bayLen - 0.38);
      const spikeCount = Math.max(2, Math.round(clearSpan / 0.68));
      for (let s = 1; s < spikeCount; s++) {
        const sx = bayCenter - clearSpan / 2 + (s / spikeCount) * clearSpan;
        b.box(iron, sx, 2.54, 0, 0.036, 0.64, 0.036, "steel");
      }
    }
  });
  for (const i of [-1, 1]) k.solid(i * 5.3, 1.65, 56, 4.4, 3.3, 3);
}
export function roads(k: Kit) {
  // Warm stone approach meets the existing forecourt, without a raised curb.
  const walk = [[-12,52],[-10,47],[-8,44.5]] as const;
  for (let i=1;i<walk.length;i++) {
    const [x,z] = walk[i-1]!, [xx,zz] = walk[i]!;
    const {b,w} = edge(k,x,z,xx,zz);
    const steps = Math.ceil(w/.66);
    b.box("#968978",0,-.049+i*.002,0,w+.28,.038,2.24,"paver");
    for (let step=0;step<steps;step++) {
      const along = (step+.5)*w/steps-w/2;
      const cut = .25*Math.sin(step*17);
      for(const side of [-1,1]) {
        const width=1.08+side*cut;
        b.box(step%3===0 ? "#c1b095" : "#b4a48c",along,-.032+i*.003,
          side*(1.08-width/2),w/steps-.018,.027,width-.012,"paver");
      }
    }
  }
  let layer = 0;
  function path(width: number, ...pts: [number, number][]) {
    for (let i = 1; i < pts.length; i++) {
      const { b, w } = edge(k, ...pts[i - 1]!, ...pts[i]!);
      b.box(
        "#b4aea8",
        0,
        -0.063 + 0.002 * (layer++ % 10),
        0,
        w + width * 0.6,
        0.066,
        width,
        "road",
      );
      for (const s of [-1, 1])
        b.box("#a39c91", 0, -0.032, width * 0.5 * s, w, 0.068, 0.16, "road");
    }
  }
  path(
    7,
    [0, 57],
    [0, 40],
    [-38, 36],
    [-49, 22],
    [-49, -36],
    [-46, -90],
    [-29, -148],
    [-10, -170],
    [8, -177],
    [27, -162],
  );
  path(
    7,
    [0, 40],
    [49, 39],
    [94, 37],
    [133, -15],
    [144, -98],
    [95, -113],
    [85, -66],
    [71, -30],
    [49, 39],
  );
  path(6, [-48, -33], [54, -32], [72, -31]);
  path(6, [-44, -92], [-6, -87], [71, -70], [80, -69]);
  path(6, [19, -92], [12, -108], [13, -139], [32, -159]);
  path(6, [48, 12], [58, -30], [71, -30]);
  path(5.7, [-10, -33], [-10, -89]);
  // Main Gate threshold apron & outside road verge continuity (no new colliders).
  // Stepped blend from campus road top (-0.030) to south approach road top (-0.017), clear of rumble bar (z=59.89).
  k.box("#a49e96", 0, -0.037, 56.8, 7.0, 0.026, 2.4, "road");
  k.box("#948e86", 0, -0.034, 57.95, 7.0, 0.032, 1.5, "road");
  // Bridge the 1m kerb gap & curb-return end-caps at the main gate throat (clear of x in -3.1..3.1).
  for (const s of [-1, 1]) {
    k.box("#a8a298", s * 3.58, -0.02, 57.55, 0.28, 0.088, 1.54, "road");
  }
  // Compacted roadside apron grounding tapri (-5.52, 66) & sikandar (-5.52, 72.3) up to the west kerb.
  k.box("#a8a196", -4.67, -0.036, 69.4, 1.82, 0.06, 15.6, "road");
  k.box("#6e685c", -5.66, -0.042, 69.4, 0.26, 0.04, 15.6, "road");
  // Feathered sandy-concrete verge transitions at both ends of the stall apron and outside the gate wings.
  k.box("#93897a", -4.57, -0.042, 61.0, 1.62, 0.036, 1.2, "earth");
  k.box("#93897a", -4.57, -0.042, 77.9, 1.62, 0.036, 1.4, "earth");
  k.box("#8f8678", -4.35, -0.046, 59.2, 1.1, 0.036, 2.4, "earth");
  k.box("#8f8678", 4.4, -0.046, 59.6, 1.2, 0.036, 3.2, "earth");
  // Refined road-to-verge curbing & recessed cast-iron storm-drain grates along main approach road.
  const drainGrate = (gx: number, gz: number, roadTop: number) => {
    const frameH = 0.012;
    k.box("#9e9990", gx, roadTop + frameH * 0.5 + 0.002, gz, 0.42, frameH, 0.7, "trim");
    k.box("#282c30", gx, roadTop + frameH + 0.002, gz, 0.32, 0.008, 0.6, "steel");
  };
  // Inside gate approach (z = 41.2..55.8, road top = -0.030, kerb top = +0.002).
  for (const s of [-1, 1]) {
    // Low gutter apron flush-seated above road top with zero coplanar overlap.
    k.box("#979188", s * 3.18, -0.0255, 48.5, 0.46, 0.008, 14.6, "road");
    // Damp soil verge seam tucked behind the outer kerb face.
    k.box("#686153", s * 3.68, -0.039, 48.5, 0.2, 0.038, 14.6, "earth");
    // Continuous precast concrete curbstone cap strip.
    k.box("#bcb6ab", s * 3.5, 0.008, 48.5, 0.175, 0.012, 14.6, "trim");
    drainGrate(s * 3.18, 44.5, -0.03);
    drainGrate(s * 3.18, 52.0, -0.03);
  }
  // Outside gate south approach (z = 61.8..75.6, road top = -0.017; clear of rumble bar at z=60.2).
  for (const s of [-1, 1]) {
    k.box("#908a82", s * 3.18, -0.0135, 68.7, 0.4, 0.006, 13.8, "road");
    drainGrate(s * 3.18, 64.5, -0.017);
    drainGrate(s * 3.18, 72.0, -0.017);
  }
  // Damp soil seam hugging the outer east kerb opposite the stalls.
  k.box("#696050", 3.92, -0.048, 67.6, 0.22, 0.036, 19.2, "earth");
  // Open concrete perimeter drain channels along the front building apron (clear of the entrance plaza).
  for (const [x, z, X, Z] of [
    [-43.25, 29.25, -26.25, 29.25],
    [26.25, 29.25, 43.25, 29.25],
    [-43.25, 29.25, -43.25, -29.25],
    [43.25, 29.25, 43.25, -29.25],
  ] as const) {
    const { b, w } = edge(k, x, z, X, Z);
    b.box("#494a44", 0, -0.026, 0, w + 0.32, 0.052, 0.26, "trim");
    for (const s of [-1, 1])
      b.box("#948f86", 0, 0.006, 0.175 * s, w + 0.36, 0.07, 0.09, "trim");
  }
  for (const [x, z] of [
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
  ] as const) {
    k.pole(metal, x, 3.54, z, 0.14, 7.2);
    k.pole("#525052", x, 0.52, z, 0.26, 1.08);
    for (const s of [-1, 1]) {
      k.box(
        metal,
        x + s * 0.76,
        7.24,
        z,
        1.64,
        0.088,
        0.093,
        "steel",
        0,
        0,
        s * 0.23,
      );
      k.box("#474954", x + s * 1.65, 7.42, z, 0.67, 0.13, 0.32, "steel");
      k.box("#fff0b4", x + s * 1.65, 7.34, z, 0.57, 0.04, 0.25, "light");
    }
  }
}
export function pond(k: Kit) {
  const { x, z, w, d, yaw } = site.pond;
  const b = k.local(x, 0, z, yaw);
  const miter = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => {
    const ux = bx - ax,
      uz = bz - az,
      vx = cx - bx,
      vz = cz - bz;
    const ul = Math.hypot(ux, uz) || 1,
      vl = Math.hypot(vx, vz) || 1;
    const dot = Math.max(-0.99, Math.min(0.99, (ux * vx + uz * vz) / (ul * vl)));
    const halfTurn = Math.acos(dot) * 0.5;
    return Math.min(0.55, Math.tan(halfTurn));
  };
  const simplifyBank = (
    pts: readonly (readonly [number, number])[],
    tol = 0.03,
  ): readonly (readonly [number, number])[] => {
    if (pts.length <= 2) return pts;
    const [ax, az] = pts[0]!;
    const [bx, bz] = pts[pts.length - 1]!;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    let maxDist = 0;
    let split = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, pz] = pts[i]!;
      const dist = Math.abs((bz - az) * px - (bx - ax) * pz + bx * az - bz * ax) / len;
      if (dist > maxDist) {
        maxDist = dist;
        split = i;
      }
    }
    if (maxDist <= tol) return [pts[0]!, pts[pts.length - 1]!];
    return [
      ...simplifyBank(pts.slice(0, split + 1), tol).slice(0, -1),
      ...simplifyBank(pts.slice(split), tol),
    ];
  };
  function pier(target: Kit, px: number, pz: number, dirYaw: number, tall = false) {
    const p = target.local(px, 0, pz, dirYaw);
    const shaftH = tall ? 1.38 : 1.18;
    p.box("#c2beb6", 0, shaftH / 2, 0, 0.4, shaftH, 0.4);
    p.box("#d8d4ca", 0, shaftH + 0.045, 0, 0.48, 0.09, 0.48);
  }
  function bankSegment(
    x: number,
    z: number,
    X: number,
    Z: number,
    idx: number,
    prevTurn: number,
    nextTurn: number,
    withWall = true,
  ) {
    const { b: strip, w: length } = edge(b, x, z, X, Z);
    const stagger = (idx % 2) * 0.0008;
    const ext = (radius: number) => Math.max(0.03, (prevTurn + nextTurn) * 0.5 * radius);
    const wetExt = ext(0.45);
    const wallExt = ext(0.16);
    const copeExt = ext(0.22);
    const walkExt = ext(2.2);
    // Stepped wet retaining ghat / waterline collar stepping down into the pond.
    strip.box("#434840", 0, -0.018 + stagger, 0.48, length + wetExt + 0.12, 0.09, 0.46);
    strip.box("#64665c", 0, 0.048 + stagger, 0.2, length + wetExt + 0.06, 0.11, 0.24);
    if (withWall) {
      // Damp plinth + raised poured-cement parapet (1.04m wall top) + overhanging stone coping (1.152m top).
      strip.box("#817f76", 0, 0.16 + stagger, 0.01, length + wallExt + 0.05, 0.3, 0.3);
      strip.box("#c0bbb2", 0, 0.67 + stagger, 0, length + wallExt + 0.04, 0.74, 0.26);
      strip.box("#d8d4ca", 0, 1.096 + stagger, 0, length + copeExt + 0.06, 0.112, 0.4);
    }
    // Promenade walkway & outer concrete drain channel.
    strip.box(grey, 0, -0.041 + stagger, -1.83, length + walkExt + 0.3, 0.092, 3.66, "road");
    strip.box("#4a4c45", 0, -0.024 + stagger, -3.72, length + walkExt + 0.38, 0.056, 0.24, "trim");
    strip.box("#8a867e", 0, 0.012 + stagger, -3.88, length + walkExt + 0.42, 0.09, 0.1, "trim");
  }
  const north = shore[0]!,
    south = shore[shore.length - 1]!;
  // Build ordered clockwise loop for east and west curved banks.
  const eastPts = shore.map((s) => [s.east, s.z] as const);
  const westPts = [...shore].reverse().map((s) => [s.west, s.z] as const);
  const eastVisualPts = simplifyBank(eastPts);
  const westVisualPts = simplifyBank(westPts);
  let segIdx = 0;
  // North straight bank
  bankSegment(north.west, north.z, north.east, north.z, segIdx++, 0.6, 0.6);
  // East curved bank
  for (let i = 1; i < eastVisualPts.length; i++) {
    const [ax, az] = eastVisualPts[i - 1]!;
    const [bx, bz] = eastVisualPts[i]!;
    const prevT =
      i > 1
        ? miter(eastVisualPts[i - 2]![0], eastVisualPts[i - 2]![1], ax, az, bx, bz)
        : 0.6;
    const nextT =
      i < eastVisualPts.length - 1
        ? miter(ax, az, bx, bz, eastVisualPts[i + 1]![0], eastVisualPts[i + 1]![1])
        : 0.6;
    bankSegment(ax, az, bx, bz, segIdx++, prevT, nextT);
  }
  // South bank split around one tidy locked double-leaf wrought-iron pond-access gate.
  const gateCenterX = (south.east + south.west) / 2;
  const gateHalf = 1.3;
  const gateEast = gateCenterX + gateHalf;
  const gateWest = gateCenterX - gateHalf;
  bankSegment(south.east, south.z, gateEast, south.z, segIdx++, 0.6, 0.02);
  bankSegment(gateEast, south.z, gateWest, south.z, segIdx++, 0.02, 0.02, false);
  bankSegment(gateWest, south.z, south.west, south.z, segIdx++, 0.02, 0.6);
  // West curved bank
  for (let i = 1; i < westVisualPts.length; i++) {
    const [ax, az] = westVisualPts[i - 1]!;
    const [bx, bz] = westVisualPts[i]!;
    const prevT =
      i > 1
        ? miter(westVisualPts[i - 2]![0], westVisualPts[i - 2]![1], ax, az, bx, bz)
        : 0.6;
    const nextT =
      i < westVisualPts.length - 1
        ? miter(ax, az, bx, bz, westVisualPts[i + 1]![0], westVisualPts[i + 1]![1])
        : 0.6;
    bankSegment(ax, az, bx, bz, segIdx++, prevT, nextT);
  }
  // Precast concrete piers along each bank (skip endpoints covered by corner bolsters or gate piers).
  const placeSpacedPiers = (pts: readonly (readonly [number, number])[], spacing = 6.8) => {
    const cum: number[] = [0];
    for (let i = 1; i < pts.length; i++) {
      cum.push(
        cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]),
      );
    }
    const total = cum[cum.length - 1]!;
    const count = Math.max(1, Math.round(total / spacing));
    for (let p = 1; p < count; p++) {
      const target = (p / count) * total;
      let seg = 1;
      while (seg < cum.length - 1 && cum[seg]! < target) seg++;
      const segLen = cum[seg]! - cum[seg - 1]! || 1;
      const t = (target - cum[seg - 1]!) / segLen;
      const [ax, az] = pts[seg - 1]!;
      const [bx, bz] = pts[seg]!;
      pier(b, ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(az - bz, bx - ax));
    }
  };
  placeSpacedPiers(eastPts, 7);
  placeSpacedPiers(westPts, 7);
  placeSpacedPiers(
    [
      [north.west, north.z],
      [north.east, north.z],
    ],
    6.8,
  );
  placeSpacedPiers(
    [
      [south.east, south.z],
      [gateEast, south.z],
    ],
    6.8,
  );
  placeSpacedPiers(
    [
      [gateWest, south.z],
      [south.west, south.z],
    ],
    6.8,
  );
  // Locked double-leaf wrought-iron pond-access gate on the south bank facing the walkway.
  pier(b, gateEast, south.z, Math.PI, true);
  pier(b, gateWest, south.z, Math.PI, true);
  const gate = edge(b, gateEast, south.z, gateWest, south.z).b;
  gate.box("#9f9b92", 0, 0.055, 0, gateHalf * 2 - 0.36, 0.11, 0.32);
  for (const side of [-1, 1]) {
    const leafW = 1.06;
    const leafX = side * (leafW / 2 + 0.02);
    // Top and bottom rails, outer/inner stiles, and bay pickets (~1.12m frame height).
    gate.box(iron, leafX, 0.2, 0, leafW, 0.038, 0.038, "steel");
    gate.box(iron, leafX, 1.24, 0, leafW, 0.04, 0.04, "steel");
    gate.box(iron, leafX - leafW / 2 + 0.02, 0.72, 0, 0.04, 1.12, 0.04, "steel");
    gate.box(iron, leafX + leafW / 2 - 0.02, 0.72, 0, 0.04, 1.12, 0.04, "steel");
    for (let j = 1; j <= 4; j++) {
      const sx = leafX - leafW / 2 + (j / 5) * leafW;
      const u = side < 0 ? j / 5 : 1 - j / 5;
      const topY = 1.29 + 0.07 * Math.sin(u * Math.PI * 0.5);
      const picketH = topY - 0.2;
      gate.box(iron, sx, 0.2 + picketH / 2, 0, 0.026, picketH, 0.026, "steel");
    }
  }
  // Center lock plate.
  gate.box(iron, 0, 0.72, 0.026, 0.16, 0.09, 0.02, "steel");
  // Low warm stone ghat lantern bollard (dark stone cap + warm light core that glows at night).
  const ghatLantern = (target: Kit, lx: number, lz: number) => {
    const l = target.local(lx, 0, lz, 0);
    l.box("#5c5a53", 0, 0.22, 0, 0.24, 0.44, 0.24, "trim");
    l.box("#ffd284", 0, 0.515, 0, 0.16, 0.16, 0.16, "light");
    l.box("#44433e", 0, 0.625, 0, 0.34, 0.06, 0.34, "trim");
  };
  // Clean corner masonry bolsters & stepped corner ghat landings at all 4 pond corners.
  const roundedCorner = (cx: number, cz: number, inX: number, inZ: number) => {
    const c = b.local(cx, 0, cz, Math.PI / 4);
    c.box("#c2beb6", 0, 0.555, 0, 0.62, 1.11, 0.62);
    c.box("#d8d4ca", 0, 1.155, 0, 0.72, 0.09, 0.72);
    // Stepped ghat apron tucking gently into the pond corner with a weathered submerged step lip.
    b.box("#3a4039", cx + inX * 0.7, -0.06, cz + inZ * 0.7, 1.1, 0.09, 1.1, "trim", Math.PI / 4);
    b.box("#5c5f55", cx + inX * 0.38, 0.036, cz + inZ * 0.38, 0.8, 0.09, 0.8, "trim", Math.PI / 4);
    ghatLantern(b, cx - inX * 0.85, cz - inZ * 0.85);
  };
  roundedCorner(north.west, north.z, 1, 1);
  roundedCorner(north.east, north.z, -1, 1);
  roundedCorner(south.east, south.z, -1, -1);
  roundedCorner(south.west, south.z, 1, -1);
  // Subtle weathered shore boulder accents hugging the damp waterline & reed beds.
  const boulderCluster = (bx: number, bz: number, yawOffset: number, scale = 1) => {
    const r = b.local(bx, 0, bz, yawOffset);
    r.box("#68665f", 0, 0.11 * scale, 0, 0.72 * scale, 0.26 * scale, 0.56 * scale, "trim", 0.2);
    r.box("#76736a", 0.34 * scale, 0.07 * scale, 0.22 * scale, 0.44 * scale, 0.18 * scale, 0.38 * scale, "trim", -0.35);
    r.box("#5a5952", -0.28 * scale, 0.06 * scale, -0.18 * scale, 0.38 * scale, 0.15 * scale, 0.34 * scale, "trim", 0.5);
  };
  boulderCluster(eastPts[6]![0] - 0.85, eastPts[6]![1], 0.4, 1.05);
  boulderCluster(eastPts[18]![0] - 0.9, eastPts[18]![1], -0.6, 0.9);
  boulderCluster(eastPts[32]![0] - 0.85, eastPts[32]![1], 0.9, 1.0);
  boulderCluster(westPts[10]![0] + 0.82, westPts[10]![1], 0.2, 0.88);
  boulderCluster(westPts[36]![0] + 0.85, westPts[36]![1], -0.45, 0.95);
  boulderCluster((north.west + north.east) / 2 - 4.2, north.z + 0.85, 0.3, 0.85);
  // Three grounded lakeside viewing pads & timber benches along the promenade facing the pond.
  const viewingBench = (ax: number, az: number, bx: number, bz: number) => {
    const { b: strip } = edge(b, ax, az, bx, bz);
    const padZ = -1.65;
    // Chamfered concrete plinth pad seated cleanly on promenade top (+0.005).
    strip.box("#ada89d", 0, 0.02, padZ, 2.66, 0.03, 1.4, "trim");
    // Cast-iron pedestal leg frames & angled backrest uprights.
    for (const side of [-1, 1]) {
      const lx = side * 0.86;
      strip.box(iron, lx, 0.24, padZ, 0.08, 0.42, 0.46, "steel");
      strip.box(iron, lx, 0.62, padZ - 0.23, 0.06, 0.42, 0.055, "steel", 0, -0.18, 0);
    }
    // Hardwood seat & angled backrest slabs (facing +z toward the pond).
    strip.box("#825f41", 0, 0.462, padZ, 2.08, 0.038, 0.38, "wood");
    strip.box("#825f41", 0, 0.71, padZ - 0.238, 2.08, 0.24, 0.034, "wood", 0, -0.18, 0);
    // Low warm ghat lantern bollards flanking the viewing bench plinth.
    for (const side of [-1, 1]) ghatLantern(strip, side * 1.58, padZ);
    // Weathered submerged step lip dipping beneath roadY at the viewing ghat landing.
    strip.box("#383f38", 0, -0.055, 0.78, 2.85, 0.09, 0.34, "trim");
  };
  viewingBench(north.west, north.z, north.east, north.z);
  viewingBench(eastPts[19]![0], eastPts[19]![1], eastPts[21]![0], eastPts[21]![1]);
  viewingBench(westPts[23]![0], westPts[23]![1], westPts[25]![0], westPts[25]![1]);
  for (let i = 1; i < shore.length; i++) {
    const a = shore[i - 1]!,
      c = shore[i]!;
    const west = Math.min(a.west, c.west),
      east = Math.max(a.east, c.east);
    b.solid(
      (west + east) / 2,
      0.4,
      (a.z + c.z) / 2,
      east - west,
      1.4,
      c.z - a.z + 0.01,
    );
  }
  for (let i = 0; i < 48; i++) {
    const t = i * 0.63,
      a = (i + 0.5) / 48;
    b.leaf(
      i % 2 ? "#5c824a" : "#436438",
      w / 2 - 1.55 - 1.3 * Math.sin(i * 18),
      0.014,
      -d / 2 + a * d * 0.77,
      1.65,
      0.052,
      2.7,
      t,
    );
    b.pole(
      "#85874b",
      w / 2 - 0.48,
      0.36,
      -d / 2 + a * d,
      0.035,
      0.92,
      "leaf",
      0,
      0.45 * Math.sin(i),
      0.26,
    );
  }
  // Floating emerald lotus / water-lily pads clustered along quiet north and east shallow margins.
  // Note: pond(k) is already in roadY frame (ext = outer.kit(0, roadY)), so local y = 0.025 => world roadY + 0.025.
  const padTones = ["#2e6e46", "#387a4e", "#2a6240", "#458654"] as const;
  const blossomTones = ["#e8a8bc", "#f0bfd0", "#f4efe6"] as const;
  const lotusPad = (px: number, pz: number, diam: number, seed: number, bloom: boolean) => {
    const tone = padTones[seed % padTones.length]!;
    b.pole(tone, px, 0.025, pz, diam, 0.018, "leaf");
    if (bloom) {
      const petal = blossomTones[seed % blossomTones.length]!;
      b.pole(petal, px + 0.04 * Math.sin(seed), 0.048, pz + 0.04 * Math.cos(seed), diam * 0.34, 0.044, "plaster");
    }
  };
  const northClusters: readonly [number, number, number][] = [
    [north.west + 3.2, north.z + 2.0, 4],
    [north.west + 9.4, north.z + 2.6, 4],
    [north.east - 11.2, north.z + 2.2, 4],
    [north.east - 4.4, north.z + 2.8, 4],
  ];
  let padSeed = 1;
  for (const [cx, cz, count] of northClusters) {
    for (let j = 0; j < count; j++) {
      const ang = j * 2.17 + padSeed * 0.55;
      const rad = 0.35 + (j % 3) * 0.62;
      const px = cx + Math.cos(ang) * rad * 1.45;
      const pz = Math.max(north.z + 1.15, cz + Math.sin(ang) * rad * 0.85);
      const diam = 0.52 + ((padSeed * 7) % 5) * 0.09;
      lotusPad(px, pz, diam, padSeed, j % 3 === 1);
      padSeed++;
    }
  }
  const eastIndices = [4, 11, 18, 25, 32, 37] as const;
  for (const idx of eastIndices) {
    const s = shore[idx]!;
    const count = 4;
    for (let j = 0; j < count; j++) {
      const ang = j * 2.05 + padSeed * 0.43;
      const inset = 1.65 + (j % 3) * 0.95 + Math.abs(Math.sin(ang)) * 0.65;
      const px = s.east - inset;
      const pz = s.z + Math.sin(ang) * 1.35;
      const diam = 0.48 + ((padSeed * 11) % 5) * 0.095;
      lotusPad(px, pz, diam, padSeed, j % 4 === 2);
      padSeed++;
    }
  }
}
