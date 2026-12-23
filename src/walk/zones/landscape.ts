import type { Kit } from "../kit";
import { boundary, site } from "../kit";
export function landscape(k: Kit) {
  let seed = 907;
  const rand = () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
  const pick = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(rand() * arr.length)]!;

  // Multi-tier foliage palettes: shaded interior, olive/forest mid-crown, sunlit warm tops
  const deepLeafPalette = [
    "#214e3c",
    "#21523a",
    "#285b41",
    "#326143",
    "#244f39",
  ];
  const midLeafPalette = [
    "#39754d",
    "#407e4e",
    "#4b8951",
    "#55914d",
    "#397945",
  ];
  const sunLeafPalette = [
    "#72994f",
    "#7ba855",
    "#87ae5e",
    "#64934a",
    "#91b85d",
  ];
  const peepalSunPalette = [
    "#75a84c",
    "#82b15e",
    "#91ba62",
    "#61984d",
    "#78a957",
  ];
  const saplingLeafPalette = [
    "#368354",
    "#509550",
    "#619e50",
    "#77ad56",
    "#407c46",
  ];

  const grassPalette = [
    "#527c43",
    "#648a47",
    "#789e53",
    "#8aab54",
    "#8eab63",
    "#427346",
    "#709653",
    "#9ab764",
  ];
  const bougainvilleaLeaf = ["#2f4922", "#3a5729", "#466530", "#263d1b"];
  const bougainvilleaPalette = [
    "#c22568",
    "#b51e4f",
    "#d6336c",
    "#a61b46",
    "#e04c84",
    "#9e1c4a",
  ];
  const marigoldPalette = [
    "#f29e18",
    "#e87a14",
    "#f7b928",
    "#d95d16",
    "#f08c1e",
  ];
  const gulmoharPalette = [
    "#d9421e",
    "#e8591c",
    "#c73118",
    "#f07426",
  ];
  const woodSlats = ["#8c623d", "#7f5634", "#966b44", "#855c39"];
  const soilDark = "#443627";
  const soilMoist = "#52412f";
  const mulchTones = ["#4b3b2a", "#574532", "#3d3022", "#5e4b36"];
  const litterTones = ["#6e5c3b", "#7a6641", "#5f4f33"];
  const brickKerbs = ["#8c5540", "#965d47", "#7f4d3a", "#9c634c"];
  const concreteKerbs = ["#9c968b", "#938e83", "#a49e93", "#8e897f"];
  const stakeTones = ["#866643", "#775939", "#91704b"];

  type Species = "neem" | "peepal" | "banyan";
  const barkBySpecies: Record<Species, readonly string[]> = {
    neem: ["#4b3b2f", "#584637", "#624e3e", "#403227"],
    peepal: ["#6c6052", "#786b5c", "#5e5347", "#837566"],
    banyan: ["#58483a", "#665444", "#4b3d31", "#705d4b"],
  };

  const GROUND_Y = -0.055;
  const inFrontPlaza = (x: number, z: number) =>
    Math.abs(x) <= 26 && z >= 28 && z <= 46;

  // Road centerlines & half-widths matching zones/grounds.ts so grass tufts & pits stay clear
  const roadSegments: readonly [number, readonly (readonly [number, number])[]][] = [
    [
      7,
      [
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
      ],
    ],
    [
      7,
      [
        [0, 40],
        [49, 39],
        [94, 37],
        [133, -15],
        [144, -98],
        [95, -113],
        [85, -66],
        [71, -30],
        [49, 39],
      ],
    ],
    [
      6,
      [
        [-48, -33],
        [54, -32],
        [72, -31],
      ],
    ],
    [
      6,
      [
        [-44, -92],
        [-6, -87],
        [71, -70],
        [80, -69],
      ],
    ],
    [
      6,
      [
        [19, -92],
        [12, -108],
        [13, -139],
        [32, -159],
      ],
    ],
    [
      6,
      [
        [48, 12],
        [58, -30],
        [71, -30],
      ],
    ],
    [
      5.7,
      [
        [-10, -33],
        [-10, -89],
      ],
    ],
  ];

  const distToSeg = (
    x: number,
    z: number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
  ) => {
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    return Math.hypot(x - (ax + t * dx), z - (az + t * dz));
  };

  const onRoad = (x: number, z: number, pad = 0.25) => {
    if (Math.abs(x) <= 3.9 + pad && z >= 56 - pad) return true;
    for (const [w, pts] of roadSegments) {
      const half = w * 0.5 + pad;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1]!;
        const [bx, bz] = pts[i]!;
        if (distToSeg(x, z, ax, az, bx, bz) < half) return true;
      }
    }
    return false;
  };

  const g = site.ground;
  const gCos = Math.cos(-g.yaw);
  const gSin = Math.sin(-g.yaw);
  const toGroundLocal = (x: number, z: number) => {
    const dx = x - g.x;
    const dz = z - g.z;
    return [dx * gCos + dz * gSin, dz * gCos - dx * gSin] as const;
  };

  // Exclude academic apron (contains both courtyard volleyball/badminton courts),
  // front entrance plaza, and inner sports ground / cricket pitch.
  const inSportsField = (x: number, z: number, pad = 0) => {
    const [lx, lz] = toGroundLocal(x, z);
    return Math.abs(lx) < g.w * 0.5 + pad && Math.abs(lz) < g.d * 0.5 + pad;
  };
  const inAcademicApron = (x: number, z: number, pad = 0) =>
    Math.abs(x) <= 43.2 + pad && z >= -29.2 - pad && z <= 29.2 + pad;
  const onPavedOrCourt = (x: number, z: number, pad = 0.15) =>
    inFrontPlaza(x, z) ||
    onRoad(x, z, pad) ||
    inSportsField(x, z, -0.15 + pad);

  const addTuft = (
    host: Kit,
    x: number,
    z: number,
    scale = 1,
    blades = 3,
  ) => {
    const baseYaw = rand() * 6.28;
    for (let i = 0; i < blades; i++) {
      const yaw = baseYaw + (i / blades) * 6.28 + (rand() - 0.5) * 0.7;
      const len = (0.22 + rand() * 0.21) * scale;
      const pitch = -(0.24 + rand() * 0.34);
      const rOff = (0.04 + rand() * 0.09) * scale;
      host.leaf(
        pick(grassPalette),
        x + Math.cos(yaw) * rOff,
        len * 0.21,
        z + Math.sin(yaw) * rOff,
        (0.08 + rand() * 0.06) * scale,
        0.04 + rand() * 0.03,
        len,
        yaw,
        pitch,
        (rand() - 0.5) * 0.25,
      );
    }
  };

  // Grounded moist dark soil tree pit with mulch texture variation, brick/concrete
  // octagonal kerb collar flush on GROUND_Y, optional heritage brick tree guard ring
  // around hero trees, and grass tufts hugging outer kerb edges.
  const addTreePit = (
    b: Kit,
    wx: number,
    wz: number,
    radius: number,
    useBrick: boolean,
    heroGuard = false,
  ) => {
    // Dark damp outer contact rim flush on GROUND_Y
    b.pole("#392e21", 0, 0.005, 0, radius * 2.08, 0.01, "earth");
    // Primary dark moist soil bed filling the pit
    b.pole(soilDark, 0, 0.014, 0, radius * 1.94, 0.028, "earth");
    // Subtle raised moist soil mound hugging the root collar
    b.pole(soilMoist, 0, 0.026, 0, radius * 1.18, 0.028, "earth");

    // Organic mulch & damp soil patches + occasional fallen dry leaf litter specks
    const patchCount = 5;
    for (let m = 0; m < patchCount; m++) {
      const mAng = (m / patchCount) * Math.PI * 2 + (rand() - 0.5) * 0.7;
      const mDist = radius * (0.28 + rand() * 0.5);
      const mDia = radius * (0.34 + rand() * 0.28);
      b.pole(
        pick(mulchTones),
        Math.sin(mAng) * mDist,
        0.029 + (m % 3) * 0.0012,
        Math.cos(mAng) * mDist,
        mDia,
        0.014,
        "earth",
      );
    }
    const litterCount = 4;
    for (let l = 0; l < litterCount; l++) {
      const lAng = rand() * Math.PI * 2;
      const lDist = radius * (0.34 + rand() * 0.5);
      b.box(
        pick(litterTones),
        Math.sin(lAng) * lDist,
        0.036,
        Math.cos(lAng) * lDist,
        0.08 + rand() * 0.07,
        0.01,
        0.04 + rand() * 0.04,
        "earth",
        rand() * Math.PI,
      );
    }

    // Clean octagonal brick or precast-concrete kerb collar seated flush on GROUND_Y
    const sides = 8;
    const baseSegLen = 2 * radius * Math.tan(Math.PI / sides) + 0.06;
    const capSegLen = baseSegLen - 0.01;
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2;
      const px = Math.sin(ang) * radius;
      const pz = Math.cos(ang) * radius;
      if (useBrick || heroGuard) {
        // Damp lower brick plinth course flush on GROUND_Y
        b.box("#6f4333", px, 0.032, pz, baseSegLen, 0.064, 0.16, "paver", ang);
        // Clean terracotta brick kerb course
        b.box(
          brickKerbs[s % brickKerbs.length]!,
          px,
          0.089,
          pz,
          capSegLen,
          0.058,
          0.135,
          "paver",
          ang,
        );
        // Hero trees get a crisp low brick-and-limewash tree guard coping collar
        if (heroGuard) {
          b.box(
            s % 2 === 0 ? "#a8684e" : "#9c5e46",
            px,
            0.145,
            pz,
            capSegLen - 0.02,
            0.054,
            0.118,
            "paver",
            ang,
          );
          // Subtle whitewashed heritage top coping trim on alternating brick faces
          b.box(
            "#d8d2c6",
            px,
            0.178,
            pz,
            capSegLen - 0.01,
            0.018,
            0.132,
            "trim",
            ang,
          );
        }
      } else {
        // Damp concrete kerb base
        b.box("#7b776e", px, 0.03, pz, baseSegLen, 0.06, 0.155, "trim", ang);
        // Weathered precast concrete coping collar
        b.box(
          concreteKerbs[s % concreteKerbs.length]!,
          px,
          0.086,
          pz,
          capSegLen,
          0.054,
          0.132,
          "trim",
          ang,
        );
      }
    }

    // Subtle grass tufts hugging outer kerb edges (skip roads, plaza, courts, pitch)
    const tuftCount = 6;
    const baseTuftAng = rand() * Math.PI * 2;
    for (let t = 0; t < tuftCount; t++) {
      const cluster = t % 3;
      const ang = baseTuftAng + cluster * 2.09 + (rand() - 0.5) * 0.55;
      const r = radius + 0.13 + rand() * 0.12;
      const tx = Math.sin(ang) * r;
      const tz = Math.cos(ang) * r;
      if (onPavedOrCourt(wx + tx, wz + tz, 0.22)) continue;
      if (inAcademicApron(wx + tx, wz + tz, -0.05)) continue;
      addTuft(b, tx, tz, 0.72 + rand() * 0.32, t % 2 === 0 ? 4 : 3);
    }
  };

  // Lightweight soil bed for distant / background trees
  const addSoftSoilRing = (b: Kit, radius: number) => {
    b.pole(soilDark, 0, 0.01, 0, radius * 2.0, 0.02, "earth");
    b.pole(soilMoist, 0, 0.018, 0, radius * 1.15, 0.018, "earth");
  };

  const tree = (
    x: number,
    z: number,
    h: number,
    detailed = true,
    speciesOverride?: Species,
    gulmohar = false,
  ) => {
    if (inFrontPlaza(x, z)) return;
    const roll = rand();
    const species: Species =
      speciesOverride ??
      (h >= 5.8 && roll > 0.72 ? "banyan" : roll > 0.42 ? "peepal" : "neem");
    const bark = barkBySpecies[species];
    const sunPalette = species === "peepal" ? peepalSunPalette : sunLeafPalette;

    const isBanyan = species === "banyan";
    const isPeepal = species === "peepal";
    const crownSpread = isBanyan ? 1.28 : isPeepal ? 1.1 : 1.0;

    const leanYaw = rand() * 6.28;
    const leanAmp = h * (isBanyan ? 0.014 + rand() * 0.018 : 0.018 + rand() * 0.026);
    const dx = Math.sin(leanYaw) * leanAmp;
    const dz = Math.cos(leanYaw) * leanAmp;
    const b = k.local(x, GROUND_Y, z);

    const pitRadius = Math.max(
      0.78,
      Math.min(isBanyan ? 1.48 : 1.28, h * (isBanyan ? 0.2 : 0.165)),
    );
    if (detailed) {
      const heroGuard = h >= 5.6 || gulmohar;
      addTreePit(b, x, z, pitRadius, heroGuard || rand() > 0.46, heroGuard);
    } else {
      addSoftSoilRing(b, pitRadius * 0.9);
    }

    // Root flare buttresses & damp lower bark collar anchoring trunk into moist soil
    const trunkScale = isBanyan ? 1.22 : isPeepal ? 1.06 : 0.96;
    const rootCount = detailed ? (isBanyan ? 6 : 5) : 3;
    b.pole(
      bark[3]!,
      0,
      h * 0.032,
      0,
      h * 0.072 * trunkScale,
      h * 0.088,
      "wood",
    );
    for (let r = 0; r < rootCount; r++) {
      const rAng = (r / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.42;
      const rf = b.local(0, 0, 0, rAng);
      const flareReach = h * (0.042 + rand() * 0.022) * trunkScale;
      const flareLen = h * (0.14 + rand() * 0.06) * (isBanyan ? 1.15 : 1);
      rf.pole(
        bark[r % bark.length]!,
        0,
        h * 0.052,
        flareReach,
        h * (0.026 + rand() * 0.01) * trunkScale,
        flareLen,
        "wood",
        0,
        -(0.56 + rand() * 0.24),
      );
      // Low surface root knuckles creeping over the inner soil bed on detailed trees
      if (detailed && (isBanyan || isPeepal) && r % 2 === 0) {
        const reach = pitRadius * (0.55 + rand() * 0.22);
        rf.pole(
          bark[3]!,
          0,
          0.04,
          reach * 0.65,
          h * 0.018 * trunkScale,
          reach * 0.85,
          "wood",
          0,
          -1.42,
        );
      }
    }

    // Tapered 3-segment trunk with natural bow and subtle species proportion
    const seg1H = h * (isBanyan ? 0.25 : 0.3);
    const seg2H = h * (isBanyan ? 0.24 : 0.27);
    const seg3H = h * (isBanyan ? 0.22 : 0.24);
    b.pole(
      bark[0]!,
      dx * 0.22,
      seg1H * 0.5,
      dz * 0.22,
      h * 0.046 * trunkScale,
      seg1H,
      "wood",
      leanYaw,
      leanAmp * 0.14,
    );
    b.pole(
      bark[1]!,
      dx * 0.62,
      seg1H + seg2H * 0.44,
      dz * 0.62,
      h * 0.036 * trunkScale,
      seg2H,
      "wood",
      leanYaw,
      leanAmp * 0.2,
    );
    b.pole(
      bark[2]!,
      dx * 1.04,
      seg1H + seg2H * 0.84 + seg3H * 0.42,
      dz * 1.04,
      h * 0.025 * trunkScale,
      seg3H,
      "wood",
      leanYaw,
      leanAmp * 0.24,
    );

    // Multi-layered asymmetric branching crown (deep core -> olive mid -> warm sunlit top)
    const branches = detailed ? (isBanyan ? 8 : 7) : 5;
    const asymDir = rand() * Math.PI * 2;
    const forkBase = isBanyan ? 0.4 : isPeepal ? 0.5 : 0.46;
    const forkSpan = isBanyan ? 0.26 : 0.28;

    for (let j = 0; j < branches; j++) {
      const angle = (j / branches) * Math.PI * 2 + (rand() - 0.5) * 0.65;
      const asymBoost = 1 + 0.24 * Math.cos(angle - asymDir);
      const forkY = h * (forkBase + (j / branches) * forkSpan + rand() * 0.055);
      const frac = Math.min(1.08, forkY / (h * 0.75));
      const r = h * (0.11 + rand() * 0.14) * crownSpread * asymBoost;
      const a = b.local(dx * frac, forkY, dz * frac, angle);

      const limbTilt = isBanyan ? 0.88 + rand() * 0.22 : 0.64 + rand() * 0.24;
      const limbLen = h * (isBanyan ? 0.34 : 0.28) * asymBoost;
      // Primary angled bough
      a.pole(
        bark[j % bark.length]!,
        0,
        0.055 * h,
        r * 0.46,
        0.018 * h * trunkScale,
        limbLen,
        "wood",
        0,
        limbTilt,
      );

      // Grounded aerial prop roots dropping from wide lower banyan boughs into the soil pit
      if (detailed && isBanyan && j < 3 && forkY < h * 0.62) {
        const dropDist = Math.min(pitRadius * 0.72, r * 0.55);
        const dropH = forkY + 0.05;
        a.pole(
          bark[3]!,
          (rand() - 0.5) * 0.08,
          -dropH * 0.5 + 0.03,
          dropDist,
          Math.max(0.036, h * 0.012),
          dropH,
          "wood",
          0,
          (rand() - 0.5) * 0.08,
          (rand() - 0.5) * 0.08,
        );
      }

      // Secondary forked sub-limbs for crisp spreading silhouette
      const hasFork = detailed ? (isBanyan ? j % 2 === 0 || j === 1 : j % 2 === 0) : j % 3 === 0;
      const subYaw = (rand() > 0.5 ? 1 : -1) * (0.5 + rand() * 0.38);
      if (hasFork) {
        a.pole(
          bark[3]!,
          Math.sin(subYaw) * r * 0.34,
          0.13 * h,
          r * 0.72,
          0.0115 * h * trunkScale,
          0.2 * h,
          "wood",
          subYaw,
          0.5 + rand() * 0.22,
        );
      }

      // Inner shaded deep-forest core cluster near fork / underside
      const coreCount = detailed ? 1 : j % 2 === 0 ? 1 : 0;
      const coreScale = detailed ? 1.18 : 1.2;
      for (let i = 0; i < coreCount; i++) {
        a.leaf(
          pick(deepLeafPalette),
          h * (rand() - 0.5) * 0.22,
          h * (0.0 + (rand() - 0.65) * 0.14),
          r * (0.52 + rand() * 0.28),
          h * (0.18 + rand() * 0.12) * crownSpread * coreScale,
          h * (0.08 + rand() * 0.05) * coreScale,
          h * (0.26 + rand() * 0.09) * crownSpread * coreScale,
          rand() * 6.28,
          (rand() - 0.5) * 0.8,
          (rand() - 0.5) * 0.8,
        );
      }

      // Mid-crown olive/forest asymmetric volume clusters along primary & sub-limbs
      const midCount = detailed ? 2 : j % 2 === 1 ? 2 : 1;
      const midScale = detailed ? 1.16 : 1.18;
      for (let i = 0; i < midCount; i++) {
        const subOffX = hasFork && i === 0 ? Math.sin(subYaw) * r * 0.36 : 0;
        const spread = i === 0 && hasFork ? 0.34 : 0.26;
        a.leaf(
          pick(midLeafPalette),
          subOffX + h * (rand() - 0.5) * spread,
          h * (0.05 + (rand() - 0.42) * 0.16),
          r * (0.85 + rand() * 0.34) * (isBanyan ? 1.04 : 1),
          h * (0.17 + rand() * 0.15) * crownSpread * midScale,
          h * (0.085 + rand() * 0.065) * midScale,
          h * (0.27 + rand() * 0.1) * crownSpread * midScale,
          rand() * 6.28,
          (rand() - 0.5) * 0.9,
          (rand() - 0.5) * 0.9,
        );
      }

      // Upper / outer sunlit warm-olive canopy sprays breaking up the silhouette
      const sunCount = detailed ? (j % 3 === 0 ? 3 : 2) : j % 3 === 0 ? 2 : 1;
      const sunScale = 1.14;
      for (let i = 0; i < sunCount; i++) {
        const isTip = i === 0;
        const blossom = gulmohar && i < 2;
        a.leaf(
          blossom ? pick(gulmoharPalette) : pick(sunPalette),
          h * (rand() - 0.5) * (isTip ? 0.22 : 0.34),
          h * (isTip ? 0.11 + rand() * 0.09 : 0.14 + rand() * 0.11),
          r * (isTip ? 1.08 + rand() * 0.2 : 0.68 + rand() * 0.34),
          h * (0.14 + rand() * 0.13) * crownSpread * sunScale,
          h * (0.075 + rand() * 0.055) * sunScale,
          h * (0.22 + rand() * 0.1) * crownSpread * sunScale,
          rand() * 6.28,
          (rand() - 0.5) * 0.75,
          (rand() - 0.5) * 0.75,
        );
      }
    }

    // Irregular sunlit crown apex cluster so canopies never read as flat-topped discs or spheres
    const apexCount = detailed ? 3 : 2;
    const apexScale = 1.12;
    for (let c = 0; c < apexCount; c++) {
      b.leaf(
        gulmohar && c > 0
          ? pick(gulmoharPalette)
          : c === 0
            ? pick(midLeafPalette)
            : pick(sunPalette),
        dx * 1.05 + h * (rand() - 0.5) * 0.24,
        h * (0.78 + c * 0.055 + rand() * 0.06),
        dz * 1.05 + h * (rand() - 0.5) * 0.24,
        h * (0.2 + rand() * 0.12) * crownSpread * apexScale,
        h * (0.09 + rand() * 0.05) * apexScale,
        h * (0.26 + rand() * 0.1) * crownSpread * apexScale,
        rand() * 6.28,
        (rand() - 0.5) * 0.6,
        (rand() - 0.5) * 0.6,
      );
    }
  };

  // Compact magenta/crimson bougainvillea cluster seated flush on GROUND_Y
  const addBougainvillea = (x: number, z: number, scale = 1) => {
    if (inFrontPlaza(x, z) || onRoad(x, z, 0.35) || inAcademicApron(x, z, 0.1))
      return;
    const cl = k.local(x, GROUND_Y, z, rand() * 6.28);
    // Grounded moist soil bed
    cl.pole(soilDark, 0, 0.012, 0, 0.88 * scale, 0.024, "earth");
    // Arching woody canes
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2 + (rand() - 0.5) * 0.55;
      const cane = cl.local(0, 0, 0, ang);
      cane.pole(
        "#594534",
        0,
        0.24 * scale,
        0.18 * scale,
        0.042 * scale,
        0.58 * scale,
        "wood",
        0,
        0.52 + rand() * 0.2,
      );
    }
    // Deep green base mound foliage
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + rand() * 0.5;
      const rOff = (0.2 + rand() * 0.18) * scale;
      cl.leaf(
        pick(bougainvilleaLeaf),
        Math.cos(ang) * rOff,
        (0.24 + rand() * 0.26) * scale,
        Math.sin(ang) * rOff,
        (0.42 + rand() * 0.22) * scale,
        (0.2 + rand() * 0.1) * scale,
        (0.46 + rand() * 0.22) * scale,
        rand() * 6.28,
        (rand() - 0.5) * 0.65,
        (rand() - 0.5) * 0.55,
      );
    }
    // Vibrant magenta/crimson cascading blossom sprays
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const rOff = (0.14 + rand() * 0.28) * scale;
      cl.leaf(
        pick(bougainvilleaPalette),
        Math.cos(ang) * rOff,
        (0.36 + rand() * 0.42) * scale,
        Math.sin(ang) * rOff,
        (0.28 + rand() * 0.16) * scale,
        (0.16 + rand() * 0.1) * scale,
        (0.3 + rand() * 0.18) * scale,
        rand() * 6.28,
        (rand() - 0.5) * 0.7,
        (rand() - 0.5) * 0.6,
      );
    }
  };

  // Warm marigold border accent strip seated flush on GROUND_Y
  const addMarigoldBorder = (
    x: number,
    z: number,
    yaw: number,
    count = 5,
    spread = 0.52,
  ) => {
    const strip = k.local(x, GROUND_Y, z, yaw);
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) * 0.5) * spread + (rand() - 0.5) * 0.08;
      const dz = (rand() - 0.5) * 0.16;
      const wx = x + off * Math.cos(yaw) + dz * Math.sin(yaw);
      const wz = z + dz * Math.cos(yaw) - off * Math.sin(yaw);
      if (onRoad(wx, wz, 0.25) || inFrontPlaza(wx, wz)) continue;
      // Low dark-green foliage cushion flush on ground
      strip.leaf(
        pick(bougainvilleaLeaf),
        off,
        0.095,
        dz,
        0.24 + rand() * 0.08,
        0.13 + rand() * 0.04,
        0.24 + rand() * 0.08,
        rand() * 6.28,
        -0.18,
      );
      // Pair of warm saffron/golden marigold blooms
      for (let m = 0; m < 2; m++) {
        strip.leaf(
          pick(marigoldPalette),
          off + (rand() - 0.5) * 0.14,
          0.19 + rand() * 0.09,
          dz + (rand() - 0.5) * 0.12,
          0.14 + rand() * 0.06,
          0.1 + rand() * 0.04,
          0.14 + rand() * 0.06,
          rand() * 6.28,
          (rand() - 0.5) * 0.45,
          (rand() - 0.5) * 0.45,
        );
      }
    }
  };

  // Graceful tall palm helper (used on west boundary and far pond bank backdrop)
  const addPalm = (x: number, z: number, h: number) => {
    const lean = (rand() - 0.5) * 0.18;
    const palm = k.local(x, GROUND_Y, z, rand() * 6.28);
    addSoftSoilRing(palm, 0.72 + rand() * 0.16);
    palm.pole("#5a4d3f", 0, 0.18, 0, 0.56, 0.42, "wood");
    const segs = 3;
    const segH = h / segs;
    let offZ = 0;
    for (let s = 0; s < segs; s++) {
      const nextZ = offZ + segH * lean * (s + 0.5);
      palm.pole(
        s % 2 === 0 ? "#6e6050" : "#625546",
        0,
        (s + 0.5) * segH,
        (offZ + nextZ) * 0.5,
        0.36 - s * 0.045,
        segH * 1.05,
        "wood",
        0,
        lean * (s + 0.8),
      );
      offZ = nextZ;
    }
    const crown = palm.local(0, h, offZ);
    for (let j = 0; j < 15; j++) {
      const isUpper = j >= 9;
      const frond = crown.local(0, isUpper ? 0.12 : -0.05, 0, j * 2.4);
      frond.leaf(
        isUpper ? "#5e783c" : "#3b502c",
        0,
        0,
        1.15,
        1.85,
        0.48,
        isUpper ? 2.9 : 3.3,
        0,
        isUpper ? -0.18 : 0.25 + (rand() - 0.5) * 0.25,
      );
    }
  };

  for (let j = 0; j < 12; j++) {
    tree(-54 + rand(), -85 + j * 10, 4 + rand() * 4, true);
    tree(-13 - rand() * 2, -45 - j * 3.8, 3 + rand() * 3.5, true);
    tree(138 + rand() * 4, -101 + j * 7, 5 + rand() * 6, true);
    if (j < 4 || j > 7) tree(-45 + j * 7.7, 44 + rand(), 3 + rand() * 4, true);
    tree(53, -25 + 4.8 * j, 2.9 + rand() * 3, true);
  }
  for (let i = 0; i < 42; i++) {
    const a = rand() * 6.28;
    tree(
      45 + 140 * Math.cos(a),
      -74 + 160 * Math.sin(a),
      7 + rand() * 7,
      false,
    );
  }

  // West boundary tall palms / avenue trees with grounded moist soil rings & curved trunks
  for (let i = 0; i < 18; i++) {
    addPalm(-68 - rand() * 7, 35 - i * 8, 8 + rand() * 8);
  }

  // Natural flowering campus beauty: hero gulmohar shade trees framing the far
  // flanks & pond bank (never blocking Main Gate, sign, forecourt plaza, or court).
  const p = site.pond;
  const pCos = Math.cos(p.yaw);
  const pSin = Math.sin(p.yaw);
  const pondWorld = (lx: number, lz: number) =>
    [p.x + lx * pCos + lz * pSin, p.z + lz * pCos - lx * pSin] as const;

  const gulmoharSpots: readonly [number, number, number][] = [
    [-33.5, 41.5, 5.9],
    [35.5, 42.2, 6.1],
    pondWorld(-p.w * 0.5 - 4.2, -14).concat([6.4]) as [number, number, number],
    pondWorld(p.w * 0.5 + 4.8, 12).concat([6.2]) as [number, number, number],
  ];
  for (const [gx, gz, gh] of gulmoharSpots) {
    if (!onRoad(gx, gz, 1.4)) tree(gx, gz, gh, true, "neem", true);
  }

  // Delicate fallen gulmohar orange-crimson petal clusters scattered flush around tree bases (y = -0.052)
  const addGulmoharPetals = (gx: number, gz: number, h: number) => {
    const pitR = Math.max(0.78, Math.min(1.28, h * 0.165));
    const maxR = h * 0.56;
    const patch = k.local(gx, -0.052, gz);
    const total = 28;
    for (let i = 0; i < total; i++) {
      const ang = (i / total) * Math.PI * 2 + (rand() - 0.5) * 0.55;
      // Bias softly near the outer kerb & dripline while sprinkling a few inside the soil ring
      const r =
        i < 6
          ? pitR * (0.35 + rand() * 0.45)
          : pitR + 0.18 + Math.pow(rand(), 0.78) * (maxR - pitR - 0.18);
      const lx = Math.sin(ang) * r;
      const lz = Math.cos(ang) * r;
      const wx = gx + lx;
      const wz = gz + lz;
      if (i >= 6 && (onPavedOrCourt(wx, wz, 0.25) || inAcademicApron(wx, wz, 0.15)))
        continue;
      const isCluster = i % 3 === 0;
      const w = (isCluster ? 0.16 : 0.08) + rand() * 0.08;
      const d = (isCluster ? 0.13 : 0.06) + rand() * 0.06;
      const py = i < 6 ? 0.036 : 0;
      patch.box(
        pick(gulmoharPalette),
        lx,
        py,
        lz,
        w,
        0.008,
        d,
        "leaf",
        rand() * Math.PI,
      );
      if (isCluster) {
        patch.box(
          pick(gulmoharPalette),
          lx + (rand() - 0.5) * 0.16,
          py,
          lz + (rand() - 0.5) * 0.16,
          w * 0.62,
          0.007,
          d * 0.62,
          "leaf",
          rand() * Math.PI,
        );
      }
    }
  };
  for (const [gx, gz, gh] of gulmoharSpots) {
    if (!onRoad(gx, gz, 1.4)) addGulmoharPetals(gx, gz, gh);
  }

  // Graceful palms framing the far north/east pond bank for dreamy sky-silhouette reflection
  const pondPalmOffsets: readonly [number, number, number][] = [
    [-p.w * 0.36, -p.d * 0.5 - 4.6, 10.5],
    [-p.w * 0.14, -p.d * 0.5 - 5.8, 12.2],
    [p.w * 0.18, -p.d * 0.5 - 5.2, 11.4],
    [p.w * 0.42, -p.d * 0.5 - 4.2, 9.8],
    [p.w * 0.5 + 4.6, -p.d * 0.24, 11.0],
    [-p.w * 0.5 - 4.5, p.d * 0.18, 10.2],
  ];
  for (const [lx, lz, ph] of pondPalmOffsets) {
    const [wx, wz] = pondWorld(lx, lz);
    if (!onRoad(wx, wz, 1.4)) addPalm(wx, wz, ph);
  }

  // Magenta & crimson bougainvillea clusters flanking gate wings (well clear of opening),
  // outer forecourt lawn corners, side academic lawns, and pond bank edges.
  const bougSpots: readonly [number, number, number][] = [
    [-8.6, 53.6, 1.15],
    [8.6, 53.6, 1.15],
    [-16.2, 54.0, 1.0],
    [16.2, 54.0, 1.02],
    [-27.4, 34.4, 1.08],
    [27.4, 34.4, 1.08],
    [-38.2, 31.4, 0.96],
    [38.8, 31.8, 1.0],
    [-44.2, 10.0, 0.95],
    [-44.4, -14.5, 1.0],
    [44.6, 14.5, 0.98],
    [44.8, -12.0, 0.94],
    pondWorld(-p.w * 0.5 - 2.6, 18).concat([1.05]) as [number, number, number],
    pondWorld(-p.w * 0.5 - 2.8, -6).concat([1.12]) as [number, number, number],
    pondWorld(p.w * 0.5 + 2.6, 16).concat([1.04]) as [number, number, number],
    pondWorld(p.w * 0.5 + 2.8, -16).concat([1.08]) as [number, number, number],
    pondWorld(-p.w * 0.25, -p.d * 0.5 - 2.8).concat([1.1]) as [number, number, number],
    pondWorld(p.w * 0.26, -p.d * 0.5 - 2.8).concat([1.06]) as [number, number, number],
  ];
  for (const [bx, bz, bs] of bougSpots) {
    addBougainvillea(bx, bz, bs);
  }

  // Climbing magenta bougainvillea draped gracefully over select south boundary-wall
  // coping bays (well clear of the Main Gate opening x ∈ [-5, 5]). Every vine is anchored
  // by climbing canes down to a grounded moist soil mound at y = GROUND_Y (-0.055).
  const addWallBougainvillea = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    t: number,
    scale = 1,
  ) => {
    const cx = ax + (bx - ax) * t;
    const cz = az + (bz - az) * t;
    // Keep generously clear of Main Gate opening x ∈ [-5, 5]
    if (Math.abs(cx) < 8) return;
    const yaw = Math.atan2(az - bz, bx - ax);
    const v = k.local(cx, GROUND_Y, cz, yaw);

    // Grounded moist soil mound flush on GROUND_Y tucked against the campus-facing wall plinth (+Z)
    v.pole(soilDark, 0, 0.015, 0.34, 0.92 * scale, 0.03, "earth");
    v.pole(soilMoist, 0, 0.028, 0.34, 0.56 * scale, 0.024, "earth");

    // 3 woody climbing canes rising from y = 0 (GROUND_Y) up the inner wall face to the coping (y ≈ 2.25)
    for (let s = 0; s < 3; s++) {
      const sx = (s - 1) * 0.24 * scale + (rand() - 0.5) * 0.06;
      const sway = (rand() - 0.5) * 0.09;
      v.pole(
        "#594534",
        sx,
        1.14,
        0.22,
        0.044 * scale,
        2.3,
        "wood",
        0,
        -0.06,
        sway,
      );
    }

    // Wall-hugging dark-green climbing foliage ladder (y = 0.38..2.05)
    for (let i = 0; i < 6; i++) {
      const hy = 0.4 + i * 0.31 + (rand() - 0.5) * 0.08;
      v.leaf(
        pick(bougainvilleaLeaf),
        (rand() - 0.5) * 0.9 * scale,
        hy,
        0.24 + rand() * 0.08,
        (0.42 + rand() * 0.22) * scale,
        (0.24 + rand() * 0.1) * scale,
        (0.22 + rand() * 0.12) * scale,
        (rand() - 0.5) * 0.6,
        (rand() - 0.5) * 0.4,
      );
    }

    // Lush cascading magenta/crimson sprays crowning the coping (y = 2.15..2.58) & spilling down both faces
    for (let i = 0; i < 7; i++) {
      const dx = ((i - 3) / 3) * 1.12 * scale + (rand() - 0.5) * 0.2;
      const isFront = i % 2 === 0;
      const dy = 2.26 + rand() * 0.3;
      const dz = isFront ? 0.16 + rand() * 0.14 : -0.14 - rand() * 0.12;
      v.leaf(
        pick(bougainvilleaLeaf),
        dx * 0.9,
        dy - 0.06,
        dz * 0.72,
        (0.46 + rand() * 0.22) * scale,
        (0.22 + rand() * 0.12) * scale,
        (0.4 + rand() * 0.18) * scale,
        rand() * 6.28,
        (rand() - 0.5) * 0.5,
      );
      v.leaf(
        pick(bougainvilleaPalette),
        dx,
        dy,
        dz,
        (0.38 + rand() * 0.2) * scale,
        (0.2 + rand() * 0.12) * scale,
        (0.34 + rand() * 0.16) * scale,
        rand() * 6.28,
        (rand() - 0.5) * 0.6,
      );
    }

    // Graceful drooping tendrils cascading down both sides of the coping overhang
    for (const face of [-1, 1] as const) {
      const drops = face === 1 ? 4 : 3;
      for (let d = 0; d < drops; d++) {
        const dx = (d - (drops - 1) * 0.5) * 0.56 * scale + (rand() - 0.5) * 0.14;
        const dy = 1.56 + rand() * 0.54;
        const dz = face * (0.24 + rand() * 0.1);
        v.leaf(
          d % 3 === 0 ? pick(bougainvilleaLeaf) : pick(bougainvilleaPalette),
          dx,
          dy,
          dz,
          (0.28 + rand() * 0.14) * scale,
          (0.3 + rand() * 0.16) * scale,
          (0.22 + rand() * 0.1) * scale,
          rand() * 6.28,
          face * (0.18 + rand() * 0.22),
        );
      }
    }
  };

  // East south-boundary wall (segment 10: [95, 41] -> [8, 48])
  const eastWallA = boundary[10]!;
  const eastWallB = boundary[11]!;
  for (const [t, sc] of [
    [0.86, 1.05],
    [0.72, 1.12],
    [0.56, 1.0],
    [0.38, 1.08],
  ] as const) {
    addWallBougainvillea(
      eastWallA[0],
      eastWallA[1],
      eastWallB[0],
      eastWallB[1],
      t,
      sc,
    );
  }
  // West south-boundary wall (segment 13: [-8, 57] -> [-43, 42])
  const westWallA = boundary[13]!;
  const westWallB = boundary[14]!;
  for (const [t, sc] of [
    [0.22, 1.05],
    [0.44, 1.12],
    [0.68, 1.02],
    [0.88, 1.08],
  ] as const) {
    addWallBougainvillea(
      westWallA[0],
      westWallA[1],
      westWallB[0],
      westWallB[1],
      t,
      sc,
    );
  }

  // Symmetrical ornamental royal/areca palm clusters framing the distant east & west
  // edges of the forecourt (outside main brick plaza |x|>26, clear of roads & sightlines).
  const addRoyalPalmCluster = (x: number, z: number, mirror: 1 | -1) => {
    const c = k.local(x, GROUND_Y, z);
    // Grounded octagonal brick & limewash planter bed flush on GROUND_Y
    const r = 1.15;
    c.pole("#392e21", 0, 0.006, 0, r * 2.1, 0.012, "earth");
    c.pole(soilDark, 0, 0.02, 0, r * 1.94, 0.04, "earth");
    c.pole(soilMoist, 0, 0.036, 0, r * 1.24, 0.028, "earth");
    const sides = 8;
    const segLen = 2 * r * Math.tan(Math.PI / sides) + 0.05;
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2;
      const px = Math.sin(ang) * r;
      const pz = Math.cos(ang) * r;
      c.box("#6f4333", px, 0.04, pz, segLen, 0.08, 0.16, "paver", ang);
      c.box(
        brickKerbs[s % brickKerbs.length]!,
        px,
        0.105,
        pz,
        segLen - 0.01,
        0.058,
        0.14,
        "paver",
        ang,
      );
      c.box("#d8d2c6", px, 0.148, pz, segLen, 0.026, 0.155, "trim", ang);
    }

    // Trio of graceful multi-height royal / areca palms anchored flush into the planter soil
    const stems: readonly [number, number, number, number, number, number][] = [
      [0, 0, 6.2, 0.34, 0.04 * mirror, 0.03],
      [0.42 * mirror, 0.32, 4.1, 0.22, 0.14 * mirror, 0.08],
      [-0.36 * mirror, 0.28, 3.3, 0.19, -0.11 * mirror, 0.09],
    ];
    for (let si = 0; si < stems.length; si++) {
      const [sx, sz, h, dia, lx, lz] = stems[si]!;
      const pYaw = Math.atan2(lx, lz);
      const lean = Math.hypot(lx, lz);
      const stem = c.local(sx, 0, sz, pYaw);
      // Root collar flare flush on soil
      stem.pole("#6b6258", 0, 0.12, 0, dia * 1.28, 0.26, "wood");
      // Smooth ringed grey royal-palm trunk (lower & upper segments)
      const h1 = h * 0.48;
      const h2 = h * 0.4;
      const csH = h * 0.14;
      const z1 = h1 * lean * 0.4;
      const z2 = h1 * lean * 0.8 + h2 * lean * 0.4;
      stem.pole("#8c8478", 0, h1 * 0.5, z1 * 0.5, dia, h1, "wood", 0, lean * 0.5);
      stem.pole(
        "#989084",
        0,
        h1 + h2 * 0.48,
        z2 * 0.72,
        dia * 0.88,
        h2,
        "wood",
        0,
        lean * 0.7,
      );
      // Smooth bright-green crownshaft sleeve unique to royal palms
      const topZ = z2 + csH * lean * 0.6;
      stem.pole(
        "#4d7534",
        0,
        h - csH * 0.46,
        topZ * 0.88,
        dia * 0.76,
        csH,
        "leaf",
        0,
        lean * 0.6,
      );
      // Arching feather-frond crown
      const crown = stem.local(0, h, topZ * 0.94);
      const frondCount = si === 0 ? 12 : 9;
      for (let f = 0; f < frondCount; f++) {
        const isUpper = f >= frondCount - 4;
        const fYaw = (f / frondCount) * Math.PI * 2 + si * 0.4;
        const fLen = (si === 0 ? 2.6 : 1.95) * (isUpper ? 0.82 : 1.0);
        const fW = si === 0 ? 1.05 : 0.78;
        const frond = crown.local(0, isUpper ? 0.16 : -0.02, 0, fYaw);
        frond.leaf(
          isUpper ? "#638a3b" : "#3a5c28",
          0,
          0,
          fLen * 0.48,
          fW,
          0.26,
          fLen,
          0,
          isUpper ? -0.34 : 0.24 + (rand() - 0.5) * 0.14,
        );
      }
    }

    // Lush low fern/foliage cushion & subtle golden marigold accents around the planter soil
    for (let u = 0; u < 6; u++) {
      const ang = (u / 6) * Math.PI * 2 + 0.3;
      const ur = 0.68 + (u % 2) * 0.12;
      c.leaf(
        pick(bougainvilleaLeaf),
        Math.sin(ang) * ur,
        0.16,
        Math.cos(ang) * ur,
        0.34,
        0.16,
        0.34,
        ang,
        -0.2,
      );
      if (u % 2 === 0) {
        c.leaf(
          pick(marigoldPalette),
          Math.sin(ang) * (ur + 0.08),
          0.25,
          Math.cos(ang) * (ur + 0.08),
          0.16,
          0.1,
          0.16,
          rand() * 6.28,
        );
      }
    }
  };
  addRoyalPalmCluster(-28.0, 30.6, -1);
  addRoyalPalmCluster(28.0, 30.6, 1);

  // Warm marigold border accents along the academic approach verges (clear of road)
  addMarigoldBorder(-5.8, 45.2, Math.PI * 0.5, 5, 0.56);
  addMarigoldBorder(-5.8, 50.8, Math.PI * 0.5, 5, 0.56);
  addMarigoldBorder(5.8, 45.2, Math.PI * 0.5, 5, 0.56);
  addMarigoldBorder(5.8, 50.8, Math.PI * 0.5, 5, 0.56);
  addMarigoldBorder(-30.8, 30.2, 0, 5, 0.6);
  addMarigoldBorder(31.2, 30.2, 0, 5, 0.6);

  // Subtle marigold border accents flanking the pond bank walkway (clear of south gate)
  const pondMarigold: readonly [number, number, number, number][] = [
    [-p.w * 0.34, p.d * 0.5 + 2.4, p.yaw, 5],
    [p.w * 0.34, p.d * 0.5 + 2.4, p.yaw, 5],
    [-p.w * 0.5 - 2.2, 6, p.yaw + Math.PI * 0.5, 5],
    [p.w * 0.5 + 2.2, -2, p.yaw + Math.PI * 0.5, 5],
  ];
  for (const [lx, lz, myaw, mc] of pondMarigold) {
    const [wx, wz] = pondWorld(lx, lz);
    addMarigoldBorder(wx, wz, myaw, mc, 0.58);
  }

  const b = k.local(g.x, GROUND_Y, g.z, g.yaw);

  for (let i = 0; i < 2; i++) {
    const a = b.local(0, 0, 0, i * Math.PI);

    for (let j = 0; j < 5; j++) {
      const bench = a.local(j * 12 - 24, 0, 21);

      // Powder-coated steel side frames, base feet, and armrests
      for (const s of [-1, 1]) {
        const sx = s * 0.78;
        bench.box("#282d31", sx, 0.015, -0.19, 0.1, 0.03, 0.12, "steel");
        bench.box("#282d31", sx, 0.015, 0.19, 0.1, 0.03, 0.12, "steel");
        bench.box("#343a3f", sx, 0.22, -0.19, 0.055, 0.42, 0.055, "steel");
        bench.box("#343a3f", sx, 0.22, 0.19, 0.055, 0.42, 0.055, "steel");
        bench.box("#343a3f", sx, 0.415, 0, 0.055, 0.05, 0.46, "steel");
        bench.box("#343a3f", sx, 0.67, 0.23, 0.05, 0.5, 0.05, "steel", 0, 0.14);
        bench.box("#343a3f", sx, 0.53, -0.19, 0.045, 0.2, 0.045, "steel");
        bench.box("#2e3338", sx, 0.63, 0.02, 0.055, 0.038, 0.45, "steel");
      }
      // Under-seat central tie bar
      bench.box("#2e3338", 0, 0.34, 0, 1.54, 0.04, 0.04, "steel");

      // Slatted hardwood seat (4 planks)
      const seatZ = [-0.2, -0.07, 0.06, 0.19];
      for (let s = 0; s < seatZ.length; s++) {
        bench.box(
          woodSlats[s % woodSlats.length]!,
          0,
          0.465,
          seatZ[s]!,
          1.88,
          0.048,
          0.105,
          "wood",
        );
      }

      // Slatted angled backrest (3 planks)
      const backY = [0.64, 0.77, 0.9];
      const backZ = [0.215, 0.235, 0.255];
      for (let s = 0; s < backY.length; s++) {
        bench.box(
          woodSlats[(s + 1) % woodSlats.length]!,
          0,
          backY[s]!,
          backZ[s]!,
          1.88,
          0.105,
          0.042,
          "wood",
          0,
          0.14,
        );
      }

      bench.solid(0, 0.5, 0, 1.84, 1, 0.52);

      // Lidded steel-and-teal trash bin with dark aperture
      if (j % 2 === 0) {
        const bin = bench.local(1.48, 0, 0);
        bin.pole("#22282b", 0, 0.025, 0, 0.46, 0.05, "steel");
        bin.pole("#1e7874", 0, 0.33, 0, 0.43, 0.58, "paint");
        bin.pole("#2c3236", 0, 0.16, 0, 0.448, 0.035, "steel");
        bin.pole("#2c3236", 0, 0.54, 0, 0.448, 0.035, "steel");
        bin.pole("#165956", 0, 0.625, 0, 0.465, 0.04, "paint");
        // Hooded lid with recessed front aperture
        bin.box("#1c6e6a", 0, 0.725, 0.04, 0.4, 0.17, 0.3, "paint");
        bin.box("#111517", 0, 0.71, -0.105, 0.28, 0.11, 0.06, "steel");
        bin.pole("#2c3236", 0, 0.825, 0.01, 0.47, 0.045, "steel");
      }

      // Grounding grass tufts tucked behind bench feet (skip if overlapping adjacent road)
      if (j % 2 === 1) {
        const worldYaw = g.yaw + i * Math.PI;
        const benchX = j * 12 - 24;
        for (const [bx, bz, bs] of [
          [-0.92, 0.28, 0.8],
          [0.92, 0.26, 0.75],
        ] as const) {
          const lx = benchX + bx;
          const lz = 21 + bz;
          const wx = g.x + lx * Math.cos(worldYaw) + lz * Math.sin(worldYaw);
          const wz = g.z + lz * Math.cos(worldYaw) - lx * Math.sin(worldYaw);
          if (!onRoad(wx, wz, 0.2)) addTuft(bench, bx, bz, bs, 3);
        }
      }
    }
  }

  b.pole("#9f6b37", 0, 0.36, 0, 0.053, 0.77, "wood");

  // Concentrated grass tufts hugging outer perimeter curbs of the sports ground
  for (let i = 0; i < 2; i++) {
    const a = b.local(0, 0, 0, i * Math.PI);
    for (let j = 0; j < 22; j++) {
      const lx = -35 + j * 3.3 + (rand() - 0.5) * 0.9;
      const lz = 22.92 + rand() * 0.65;
      const worldYaw = g.yaw + i * Math.PI;
      const wx = g.x + lx * Math.cos(worldYaw) + lz * Math.sin(worldYaw);
      const wz = g.z + lz * Math.cos(worldYaw) - lx * Math.sin(worldYaw);
      if (onRoad(wx, wz, 0.25) || inFrontPlaza(wx, wz)) continue;
      addTuft(a, lx, lz, 0.8 + rand() * 0.35, 3);
    }
  }

  // Young planted saplings with moist dark soil rings, wooden support stakes & tie collars
  const sapling = (x: number, z: number, h = 1.25, doubleStake = false) => {
    if (inFrontPlaza(x, z)) return;
    const leanYaw = rand() * 6.28;
    const leanAmp = h * (0.016 + rand() * 0.022);
    const dx = Math.sin(leanYaw) * leanAmp;
    const dz = Math.cos(leanYaw) * leanAmp;
    const s = k.local(x, GROUND_Y, z);

    // Moist dark soil ring & subtle mulch mound flush on GROUND_Y
    const mulchR = 0.34 + rand() * 0.07;
    s.pole("#392e21", 0, 0.005, 0, mulchR * 2.18, 0.01, "earth");
    s.pole(soilDark, 0, 0.013, 0, mulchR * 2.0, 0.026, "earth");
    s.pole(soilMoist, 0, 0.024, 0, mulchR * 1.18, 0.024, "earth");
    for (let m = 0; m < 3; m++) {
      const mAng = (m / 3) * Math.PI * 2 + rand() * 0.9;
      const mR = mulchR * (0.5 + rand() * 0.26);
      s.pole(
        pick(mulchTones),
        Math.sin(mAng) * mR,
        0.027,
        Math.cos(mAng) * mR,
        0.13 + rand() * 0.08,
        0.012,
        "earth",
      );
    }

    // Subtle grass tufts hugging outer edge of soil ring
    for (let t = 0; t < 2; t++) {
      const tAng = leanYaw + t * Math.PI + (rand() - 0.5) * 0.9;
      const tR = mulchR + 0.09 + rand() * 0.06;
      const tx = Math.sin(tAng) * tR;
      const tz = Math.cos(tAng) * tR;
      if (onPavedOrCourt(x + tx, z + tz, 0.2)) continue;
      addTuft(s, tx, tz, 0.62 + rand() * 0.22, 3);
    }

    // Wooden support stake(s) + twine/rubber tie collar(s)
    const stakeYaw = leanYaw + Math.PI * 0.5;
    const stakeH = h * 0.72;
    const tieY = h * 0.48;
    const stakeFrame = s.local(0, 0, 0, stakeYaw);
    if (doubleStake) {
      for (const side of [-1, 1]) {
        const sx = side * 0.13;
        stakeFrame.pole(
          pick(stakeTones),
          sx,
          stakeH * 0.5,
          0,
          0.032,
          stakeH,
          "wood",
          0,
          0,
          side * 0.05,
        );
      }
      // Horizontal brace & snug tie collar linking stakes to stem
      stakeFrame.box("#5c4a32", 0, tieY, 0, 0.27, 0.022, 0.022, "wood");
      stakeFrame.pole("#3c352b", 0, tieY, 0, 0.064, 0.026, "wood");
    } else {
      stakeFrame.pole(
        pick(stakeTones),
        0.095,
        stakeH * 0.5,
        0,
        0.036,
        stakeH,
        "wood",
      );
      // Lower & upper twine tie collars joining stem and bamboo/timber stake
      stakeFrame.box("#5b4931", 0.048, tieY, 0, 0.13, 0.02, 0.026, "wood");
      stakeFrame.pole("#433829", 0.006, tieY, 0, 0.056, 0.022, "wood");
      stakeFrame.box("#5b4931", 0.048, tieY * 0.62, 0, 0.13, 0.018, 0.024, "wood");
    }

    // Thin natural stem (tapered 2-segment)
    const lowerH = h * 0.56;
    const upperH = h * 0.44;
    s.pole(
      "#3c2f24",
      dx * 0.28,
      lowerH * 0.5,
      dz * 0.28,
      0.036,
      lowerH,
      "wood",
      leanYaw,
      leanAmp * 0.32,
    );
    s.pole(
      "#4a3a2c",
      dx * 0.76,
      lowerH + upperH * 0.46,
      dz * 0.76,
      0.024,
      upperH,
      "wood",
      leanYaw,
      leanAmp * 0.42,
    );

    // Fresh delicate crown shoots
    const sprigs = 5;
    for (let i = 0; i < sprigs; i++) {
      const ang = (i / sprigs) * 6.28 + (rand() - 0.5) * 0.65;
      const sy = h * (0.7 + rand() * 0.28);
      const r = 0.14 + rand() * 0.15;
      const sprig = s.local(dx * 0.85, sy, dz * 0.85, ang);
      sprig.pole("#48392b", 0, 0.02, r * 0.45, 0.012, r * 1.15, "wood", 0, 0.9);
      for (let j = 0; j < 2; j++) {
        sprig.leaf(
          pick(saplingLeafPalette),
          (rand() - 0.5) * 0.08,
          0.03 + rand() * 0.09,
          r * (0.85 + j * 0.4),
          0.15 + rand() * 0.09,
          0.075 + rand() * 0.04,
          0.21 + rand() * 0.1,
          rand() * 5.2,
          (rand() - 0.5) * 0.7,
          (rand() - 0.5) * 0.5,
        );
      }
    }
  };

  // Young saplings along grassy verges (clear of the paved entrance plaza & roads)
  const saplingSpots: [number, number, number][] = [
    [-29.5, 31.8, 1.28],
    [-32.2, 31.6, 1.48],
    [-34.6, 30.9, 1.15],
    [-31.0, 30.2, 1.32],
    [29.8, 32.1, 1.35],
    [32.6, 34.0, 1.2],
    [35.1, 31.4, 1.46],
    [37.4, 32.9, 1.24],
  ];
  saplingSpots.forEach(([sx, sz, sh], idx) => {
    sapling(sx, sz, sh, idx % 2 === 0);
  });

  const turf = k.local(0, GROUND_Y, 0);

  // Concentrated grass tufts along building base edges (skipping front plaza & roads)
  for (let x = -42; x <= 42; x += 2.6) {
    if (Math.abs(x) < 10) continue;
    const tx = x + (rand() - 0.5) * 0.8;
    const tz = 28.4 + rand() * 0.5;
    if (inFrontPlaza(tx, tz) || onRoad(tx, tz, 0.25)) continue;
    addTuft(turf, tx, tz, 0.85 + rand() * 0.4, 3);
  }
  for (let z = -27; z <= 27; z += 3.2) {
    const lz = z + (rand() - 0.5) * 0.8;
    if (!onRoad(-42.6, lz, 0.25))
      addTuft(turf, -42.5 - rand() * 0.5, lz, 0.85 + rand() * 0.4, 3);
    const rz = z + (rand() - 0.5) * 0.8;
    if (!onRoad(42.6, rz, 0.25))
      addTuft(turf, 42.5 + rand() * 0.5, rz, 0.85 + rand() * 0.4, 3);
  }

  // Cleaner groundcover grass tufts hugging the approach road verges & south fence line
  for (let z = 41.5; z <= 55.5; z += 1.9) {
    for (const side of [-1, 1] as const) {
      const tx = side * (4.15 + rand() * 0.45);
      const tz = z + (rand() - 0.5) * 0.45;
      if (!onRoad(tx, tz, 0.25) && !inFrontPlaza(tx, tz)) {
        addTuft(turf, tx, tz, 0.72 + rand() * 0.28, 3);
      }
    }
  }
  for (let x = -40; x <= 40; x += 2.8) {
    if (Math.abs(x) < 6.4) continue;
    const tx = x + (rand() - 0.5) * 0.6;
    const tz = 55.35 + (rand() - 0.5) * 0.35;
    if (!onRoad(tx, tz, 0.25)) addTuft(turf, tx, tz, 0.78 + rand() * 0.32, 3);
  }
  // Subtle pond-bank grass tufts hugging outer bank edges
  for (let i = -8; i <= 8; i++) {
    const t = i / 8;
    for (const [lx, lz] of [
      [-p.w * 0.5 - 1.65, t * p.d * 0.46],
      [p.w * 0.5 + 1.65, t * p.d * 0.46],
      [t * p.w * 0.44, -p.d * 0.5 - 1.65],
    ] as const) {
      const [wx, wz] = pondWorld(lx, lz);
      if (!onRoad(wx, wz, 0.25)) addTuft(turf, wx, wz, 0.76 + rand() * 0.3, 3);
    }
  }

  // Clustered natural lawn scatter across open campus grounds (clear of roads, plaza,
  // academic apron/courts, and sports ground / cricket pitch)
  for (let i = 0; i < 260; i++) {
    const x = rand() * 166 - 45,
      z = rand() * -172;
    if (inAcademicApron(x, z, 0.6)) continue;
    if (inSportsField(x, z, 0.6)) continue;
    if (onRoad(x, z, 0.35) || inFrontPlaza(x, z)) continue;
    addTuft(turf, x, z, 0.78 + rand() * 0.55, i % 3 === 0 ? 4 : 3);
  }

  // Groves beyond the perimeter: the existing leaf and bark batches supply
  // their silhouettes. Avoid the gate road and never add collision hulls.
  for (let grove=0; grove<54; grove++) {
    const a = grove * 2.39996;
    const x = 43 + Math.sin(a)*(156+rand()*44);
    const z = -74 + Math.cos(a)*(199+rand()*38);
    const canopy = 8+rand()*12;
    for (let i=0;i<9;i++) {
      const wx=x+(rand()-.5)*43, wz=z+(rand()-.5)*33;
      if ((wx>-80 && wx<169 && wz>-220 && wz<79) || (wz>40 && Math.abs(wx)<18)) continue;
      const h = canopy*(.62+rand()*.58);
      k.pole("#504839",wx,h*.35-.1,wz,h*.038,h*.72,"wood");
      const angle = rand()*6.28;
      for (let tier=0;tier<3;tier++) {
        const width = h*(.39-tier*.047);
        k.leaf(pick(tier===0 ? deepLeafPalette : midLeafPalette),
          wx+Math.sin(angle+tier)*.8,h*(.56+tier*.13),wz+Math.cos(angle+tier)*.8,
          width,h*.26,width,angle+tier*1.8);
      }
    }
  }

  // Flowering banks on the lawn, with a clear center for the arrival path.
  for (const side of [-1,1]) {
    for(let patch=0;patch<5;patch++) {
      const t = patch*.18+rand()*.06;
      const bx = -11.8+2.6*t+side*(2.14+.48*rand());
      const bz = 51.6-5.4*t+side*.64;
      for(let j=0;j<6;j++) {
        const x=bx+(rand()-.5)*1.2, z=bz+(rand()-.5)*1.12;
        if(z<46.15 || Math.abs(x)<4.25 || onRoad(x,z,.42)) continue;
        const h=.21+rand()*.36;
        k.pole(j%2 ? "#87965a" : "#968978",x,-.02,z,.23+rand()*.3,.14,"earth");
        k.leaf("#244638",x,h*.38,z,.56,h*.48,.62,rand()*6);
        k.leaf("#729451",x+.1,h*.56,z,.47,h*.45,.44,rand()*6);
        if (patch===2 || j>3) continue;
        const petal = patch===1 ? "#f1dbae" : "#bc5061";
        for(let n=0;n<5;n++) {
          const a=n*2.4;
          k.pole(petal,x+.16*Math.sin(a),h*(.78+rand()*.28),z+.15*Math.cos(a),
            .08+.08*rand(),.12,"leaf",a,.15,rand()-.5);
          k.pole("#396746",x+.16*Math.sin(a),h*.43,z+.15*Math.cos(a),.012,h*.99,"wood");
        }
      }
    }
  }
  for(const [x,z,h] of [[-16,47.5,8.1],[-5.8,46.9,5.4]] as const) {
    k.pole("#514535",x,h*.39,z,.26,h*.80,"wood");
    for(let i=0;i<15;i++) {
      const a = i*2.4, t=i/15, radius = h*(.19-.14*t);
      k.leaf(i>10 ? "#729451" : i%2 ? "#244638" : "#39754d",
        x+radius*Math.sin(a),h*(.42+t*.55),z+radius*Math.cos(a),
        radius*1.72,h*.145,radius*1.44,a);
    }
  }
}
