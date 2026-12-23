import { site, type Kit } from "../kit";

// Approximate agricultural parcels outside the measured wall. Leave the gate road open.
export function fields(k: Kit) {
  const plots = k.local(39, 0, -71, -0.31);
  // Bihar Gangetic alluvial soil & seasonal crop parcel palette:
  // sandy-loam, moist tilled earth, dry buff fallow, olive paddy strips.
  const colors = [
    "#8d9155",
    "#526b42",
    "#798752",
    "#4f794b",
    "#446943",
    "#708449",
    "#a99e68",
    "#60854e",
  ];
  for (let row = -11; row <= 11; row++) {
    for (let col = -8; col <= 8; col++) {
      const x = col * 39 + Math.sin(row * 29) * 11,
        z = row * 26;
      const X = 39 + x * Math.cos(0.31) - z * Math.sin(0.31),
        Z = -71 + z * Math.cos(0.31) + x * Math.sin(0.31);
      if (X > -92 && X < 182 && Z > -236 && Z < 85) continue;
      if (Math.abs(X) < 33 && Z > 58) continue;
      const index = Math.abs(
        (col * 41 + row * 17 + col * row * 7) % colors.length,
      );
      plots.box(colors[index]!, x, -0.082, z, 38.56, 0.09, 25.39, "earth");
      // Low compacted earthen field bunds (medh) on parcels near campus walls & approach road
      if (
        (X > -150 && X < 240 && Z > -290 && Z < 145) ||
        (Math.abs(X) < 80 && Z >= 145 && Z < 260)
      ) {
        const bundTone = index % 2 === 0 ? "#6f5d43" : "#5e4e38";
        plots.box(bundTone, x, -0.021, z + 12.5, 38.56, 0.032, 0.36, "earth");
        plots.box(bundTone, x + 19.1, -0.021, z, 0.36, 0.032, 25.03, "earth");
      }
    }
  }
  // Main south approach road (x=0, z=58..360) with kerbs, edge lines & dashed center
  // (materials.ts "road" shader renders tire tracks and shoulder wear procedurally)
  k.box("#868079", 0, -0.046, 209, 7, 0.058, 302, "road");
  for (const s of [-1, 1]) {
    // Crisp painted white road edge line
    k.box("#ded8cc", s * 3.08, -0.015, 209, 0.13, 0.003, 302, "paint");
    // Raised concrete kerb framing the road
    k.box("#9e988f", s * 3.66, -0.031, 209, 0.32, 0.088, 302, "road");
    // Alluvial sandy-loam shoulder & darker moist verge ditch
    k.box("#8d7c5e", s * 4.55, -0.056, 209, 1.46, 0.04, 302, "earth");
    k.box("#675740", s * 5.75, -0.062, 209, 1.0, 0.028, 302, "earth");
  }
  for (let z = 62; z <= 354; z += 12)
    k.box("#d8d1c2", 0, -0.015, z + 2.25, 0.12, 0.003, 4.5, "paint");

  // Crisp low-profile kerb & turf apron transition around the main sports ground
  const g = site.ground,
    gf = k.local(g.x, 0, g.z, g.yaw);
  for (const s of [-1, 1]) {
    gf.box("#9d968c", 0, -0.025, s * (g.d / 2 + 0.18), g.w + 0.72, 0.06, 0.36, "road");
    gf.box("#9d968c", s * (g.w / 2 + 0.18), -0.025, 0, 0.36, 0.06, g.d, "road");
    gf.box("#5e6d42", 0, -0.042, s * (g.d / 2 - 0.55), g.w - 0.4, 0.026, 1.1, "earth");
    gf.box("#5e6d42", s * (g.w / 2 - 0.55), -0.042, 0, 1.1, 0.026, g.d - 2.2, "earth");
  }
  // Field centerline split cleanly around the cricket pitch apron (flush at y = -0.055)
  for (const s of [-1, 1]) {
    const segLen = g.d / 2 - 1.8 - 3.15;
    gf.box("#c8c4b6", 0, -0.053, s * (3.15 + segLen / 2), 0.16, 0.004, segLen, "paint");
  }

  // Volleyball court bounds in site.ground local coords (SE quadrant, clear of cricket pitch, kerb & benches)
  const vbX = 25.5,
    vbZ = 11.8;
  const inVbPad = (x: number, z: number) =>
    x >= vbX - 9.2 && x <= vbX + 9.2 && z >= vbZ - 5.7 && z <= vbZ + 5.7;

  // Dashed 30-yard inner fielding oval & outer boundary chalk ring (bottom flush at y = -0.055)
  for (const [rx, rz, count, dashW, dashD, yC, hC, tone, clipVb] of [
    [16.6, 10.6, 36, 1.05, 0.11, -0.0528, 0.0044, "#dbd6c8", false],
    [33.8, 18.9, 52, 1.35, 0.14, -0.0527, 0.0046, "#d5d0c2", true],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const px = Math.cos(t) * rx;
      const pz = Math.sin(t) * rz;
      if (clipVb && inVbPad(px, pz)) continue;
      const yaw = Math.atan2(-(Math.cos(t) * rz), -Math.sin(t) * rx);
      gf.box(tone, px, yC, pz, dashW, hC, dashD, "paint", yaw);
    }
  }

  // Perimeter boundary cones & alternating flag markers along the outer cricket oval
  const markerCount = 12;
  for (let i = 0; i < markerCount; i++) {
    const t = (i / markerCount) * Math.PI * 2;
    const px = Math.cos(t) * 33.8;
    const pz = Math.sin(t) * 18.9;
    if (inVbPad(px, pz)) continue;
    const yaw = Math.atan2(-(Math.cos(t) * 18.9), -Math.sin(t) * 33.8);
    // Weighted dark rubber base seated flush at y = -0.055 + orange cone + white collar
    gf.pole("#2a2d31", px, -0.043, pz, 0.34, 0.024, "steel");
    gf.pole("#d95a2b", px, 0.049, pz, 0.21, 0.16, "paint");
    gf.pole("#ece8dc", px, 0.055, pz, 0.165, 0.05, "paint");
    if (i % 2 === 0) {
      // Flexible fiberglass boundary flag pole & pennant
      gf.pole("#ece8dc", px, 0.44, pz, 0.022, 0.88, "paint");
      gf.box(
        i % 4 === 0 ? "#d95a2b" : "#f0ede4",
        px + Math.cos(yaw) * 0.17,
        0.77,
        pz - Math.sin(yaw) * 0.17,
        0.34,
        0.19,
        0.012,
        "paint",
        yaw,
      );
    }
  }

  // Compacted Bihar alluvial clay cricket pitch centered inside site.ground (all layers flush at -0.055)
  gf.box("#807c53", 0, -0.0544, 0, 25.8, 0.0012, 5.2, "earth"); // top -0.0538
  gf.box("#9f8560", 0, -0.0537, 0, 23.6, 0.0026, 3.6, "earth"); // top -0.0524
  gf.box("#baa07a", 0, -0.053, 0, 22.2, 0.004, 3.05, "earth"); // top -0.0510
  gf.box("#c4aa84", 0, -0.0527, 0, 14.6, 0.0046, 1.85, "earth"); // top -0.0504

  const pitchTop = -0.0504;
  const stumpTones = ["#d2b687", "#c4a370", "#cdb180"];
  for (const s of [-1, 1]) {
    // Scuffed bowler landing, crease footmarks & good-length bounce wear (embedded cleanly to -0.0514)
    gf.box("#8b7350", s * 9.5, -0.0507, 0, 2.6, 0.0014, 1.9, "earth");
    for (const r of [-1, 1])
      gf.box("#8b7350", s * 11.4, -0.0506, r * 0.48, 1.25, 0.0016, 0.52, "earth");
    gf.box("#8b7350", s * 4.8, -0.0506, s * 0.08, 1.15, 0.0016, 0.55, "earth");

    // Crisp chalk bowling, popping & return creases (tiered top heights, zero z-fighting, grounded to -0.0512)
    // Bowling crease: top -0.0488
    gf.box("#e6e1d4", s * 10.06, -0.05, 0, 0.078, 0.0024, 2.64, "paint");
    // Popping crease (extended regulation width 3.66m): top -0.0484
    gf.box("#ebe7db", s * 8.84, -0.0498, 0, 0.088, 0.0028, 3.66, "paint");
    for (const r of [-1, 1]) {
      // Return creases extending back behind the bowling crease: top -0.0480
      gf.box("#ebe7db", s * 9.45, -0.0496, r * 1.32, 2.44, 0.0032, 0.078, "paint");
      // Wide guideline ticks on the popping crease
      gf.box("#ebe7db", s * 8.84, -0.0496, r * 0.89, 0.34, 0.0032, 0.06, "paint");
    }
    // Umpire mark line (middle-stump sight line behind wickets) & subtle bowler run-up markers
    gf.box("#e2ddd0", s * 11.75, -0.0498, 0, 0.44, 0.0028, 0.07, "paint");
    gf.box("#e2ddd0", s * 11.75, -0.0496, 0, 0.07, 0.0032, 0.46, "paint");
    for (const rx of [13.8, 15.6]) {
      gf.box("#dbd6c8", s * rx, -0.0528, 0, 0.28, 0.0044, 0.075, "paint");
    }

    // Grounded ash-wood cricket stumps (3 wickets embedded into clay + turned caps + 2 bails)
    for (let i = 0; i < 3; i++) {
      const oz = (i - 1) * 0.11;
      gf.pole("#6e573a", s * 10.06, pitchTop + 0.014, oz, 0.058, 0.044, "earth");
      gf.pole(stumpTones[i]!, s * 10.06, pitchTop + 0.3555, oz, 0.042, 0.711, "wood");
      gf.pole("#e0c89c", s * 10.06, pitchTop + 0.722, oz, 0.04, 0.024, "wood");
    }
    for (const bz of [-0.055, 0.055])
      gf.box("#dfc79b", s * 10.06, pitchTop + 0.728, bz, 0.026, 0.022, 0.106, "wood");
  }

  // Grounded field-side cricket scoreboard frame outside the north oval boundary (y = -0.055)
  const sb = gf.local(-14.5, 0, -20.6);
  const sbGroundY = -0.055;
  for (const sx of [-1.18, 1.18]) {
    // Concrete footing pad & twin matte dark steel posts seated flush at y = -0.055
    sb.box("#9b968c", sx, sbGroundY + 0.03, 0, 0.38, 0.06, 0.38, "road");
    sb.pole("#2c3238", sx, sbGroundY + 1.37, 0, 0.09, 2.74, "steel");
  }
  // Lower horizontal steel tie rail stiffening the twin-post frame
  sb.box("#2c3238", 0, 0.96, 0, 2.36, 0.05, 0.05, "steel");
  // Steel perimeter backing frame + matte dark green scoreboard face facing south (+z)
  sb.box("#30363c", 0, 1.84, 0.048, 2.94, 1.54, 0.058, "steel");
  sb.box("#1f342a", 0, 1.84, 0.072, 2.82, 1.42, 0.026, "paint");
  // Chalk tray along bottom front edge with eraser block
  sb.box("#2b3136", 0, 1.095, 0.135, 2.66, 0.034, 0.11, "steel");
  sb.box("#6f5239", 0.58, 1.125, 0.142, 0.13, 0.034, 0.056, "wood");
  // Crisp chalked header band, divider rule & numeric display slates (RUNS / WKTS / OVERS)
  sb.box("#d8d5c9", 0, 2.41, 0.089, 2.52, 0.018, 0.006, "paint");
  sb.box("#c9c6b8", 0, 1.62, 0.089, 2.52, 0.012, 0.006, "paint");
  for (const [bx, bw] of [
    [-0.96, 0.72],
    [0, 0.68],
    [0.96, 0.72],
  ] as const) {
    sb.box("#17261f", bx, 2.02, 0.088, bw, 0.44, 0.005, "paint");
  }
  for (const bx of [-0.66, 0.66])
    sb.box("#17261f", bx, 1.38, 0.088, 1.06, 0.3, 0.005, "paint");
  sb.solid(0, 1.32, 0.04, 2.96, 2.78, 0.44);

  // Crisp corner flag pennants near the four football pitch corners (aligned to goal lines ±35.2)
  const cornerX = 35.2;
  const cornerZ = 18.6;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * cornerX;
      const fz = sz * cornerZ;
      // Subtle chalk corner tick lines flush at y = -0.055
      gf.box("#e3dfd3", fx - sx * 0.42, -0.0528, fz, 0.84, 0.0044, 0.085, "paint");
      gf.box("#e3dfd3", fx, -0.0526, fz - sz * 0.42, 0.085, 0.0048, 0.84, "paint");
      // Weighted rubber base cup flush at y = -0.055, flexible corner pole & pennant
      gf.pole("#262a2e", fx, -0.04, fz, 0.2, 0.03, "steel");
      gf.pole("#ece8dc", fx, 0.72, fz, 0.028, 1.52, "paint");
      const flagYaw = sx > 0 ? Math.PI - sz * 0.32 : sz * 0.32;
      gf.box(
        "#d95a2b",
        fx + Math.cos(flagYaw) * 0.19,
        1.34,
        fz - Math.sin(flagYaw) * 0.19,
        0.38,
        0.24,
        0.014,
        "paint",
        flagYaw,
      );
    }
  }

  // Twin football goalposts at east & west ends of the ground (flush at y = -0.055)
  const goalX = 35.2;
  const goalHalfW = 2.75;
  const goalH = 2.3;
  const goalDepth = 1.45;
  const goalY = -0.055;
  const goalWhite = "#eceae2";
  const bracketDark = "#30353b";
  for (const s of [-1, 1]) {
    const gx = s * goalX;
    const backX = s * (goalX + goalDepth);
    // Crisp goal-line chalk strip flush at y = -0.055
    gf.box("#e3dfd3", gx, -0.0526, 0, 0.12, 0.0048, goalHalfW * 2 + 0.24, "paint");

    const diagLen = Math.hypot(goalH - 0.04, goalDepth);
    const diagPitch = s * Math.atan2(goalDepth, goalH - 0.04);
    for (const sideZ of [-1, 1]) {
      const gz = sideZ * goalHalfW;
      // Concrete ground sleeve flush at y = -0.055
      gf.pole("#9c978d", gx, goalY + 0.025, gz, 0.34, 0.05, "road");
      // Front upright post & top corner steel crossbar bracket
      gf.pole(goalWhite, gx, goalY + goalH / 2, gz, 0.11, goalH, "paint");
      gf.box(bracketDark, gx, goalY + goalH - 0.03, gz, 0.16, 0.15, 0.15, "steel");
      // Diagonal steel net support stanchion & side ground frame rail flush on y = -0.055
      gf.pole(
        "#d7d5cd",
        (gx + backX) / 2,
        goalY + (goalH - 0.04) / 2,
        gz,
        0.048,
        diagLen,
        "steel",
        0,
        0,
        diagPitch,
      );
      gf.box(
        "#c8c6be",
        (gx + backX) / 2,
        goalY + 0.024,
        gz,
        goalDepth,
        0.048,
        0.048,
        "steel",
      );
      // Accurate solid collider on each upright post
      gf.solid(gx, goalY + goalH / 2, gz, 0.2, goalH, 0.2);
    }

    // Top horizontal crossbar & rear bottom steel ground frame rail flush on y = -0.055
    gf.pole(goalWhite, gx, goalY + goalH, 0, 0.11, goalHalfW * 2 + 0.11, "paint", 0, 0, Math.PI / 2);
    gf.box("#c8c6be", backX, goalY + 0.024, 0, 0.048, 0.048, goalHalfW * 2, "steel");
    // Thin taut rear net mesh cords (vertical & horizontal)
    for (let i = -3; i <= 3; i++) {
      const nz = i * 0.88;
      gf.box(
        "#d8d5cc",
        (gx + backX) / 2,
        goalY + (goalH - 0.04) / 2,
        nz,
        0.01,
        diagLen,
        0.01,
        "steel",
        0,
        0,
        diagPitch,
      );
    }
    for (let row = 1; row <= 3; row++) {
      const f = row / 4;
      gf.box(
        "#d8d5cc",
        gx + s * goalDepth * f,
        goalY + (goalH - 0.04) * (1 - f),
        0,
        0.01,
        0.01,
        goalHalfW * 2,
        "steel",
      );
    }
    // Low rear ground frame rail collider
    gf.solid(backX, goalY + 0.05, 0, 0.14, 0.12, goalHalfW * 2);
  }

  // Dusty sandy-loam volleyball court (14m × 7m lines, 17.6m × 10.6m pad) in SE corner
  const vb = gf.local(vbX, 0, vbZ);
  const vbGroundY = -0.055;
  const postZ = 4.1;
  const netBotY = vbGroundY + 1.43;
  const netTopY = vbGroundY + 2.43;
  // Compacted outer border & sandy-loam court pad (flush at y = -0.055)
  vb.box("#967b56", 0, -0.0542, 0, 17.6, 0.0016, 10.6, "earth");
  vb.box("#cbb086", 0, -0.0531, 0, 16.8, 0.0026, 9.8, "earth");
  // Subtle worn player zones (attack landing, back-row defense, right-corner serving)
  for (const s of [-1, 1]) {
    vb.box("#aa8d64", s * 1.45, -0.0515, 0, 1.65, 0.0006, 5.4, "earth");
    vb.box("#aa8d64", s * 5.0, -0.0515, 0, 2.1, 0.0006, 4.6, "earth");
    vb.box("#aa8d64", s * 7.65, -0.0515, s * 2.15, 1.25, 0.0006, 1.4, "earth");
  }
  vb.box("#8a704d", 0, -0.051, 0, 0.22, 0.0006, 7.15, "earth");
  // Crisp chalk boundary, center, attack lines & dashed sideline extensions (embedded flush to -0.0523)
  for (const lx of [-7.0, -2.33, 0, 2.33, 7.0])
    vb.box("#ebe7db", lx, -0.0505, 0, 0.065, 0.0036, 7.065, "paint");
  for (const s of [-1, 1]) {
    vb.box("#ebe7db", 0, -0.0503, s * 3.5, 14.065, 0.004, 0.065, "paint");
    for (const ax of [-2.33, 2.33]) {
      for (const tz of [3.9, 4.35])
        vb.box("#ebe7db", ax, -0.0505, s * tz, 0.065, 0.0036, 0.22, "paint");
    }
    for (const sx of [-1, 1])
      vb.box("#ebe7db", sx * 7.22, -0.0505, s * 3.5, 0.26, 0.0036, 0.06, "paint");
  }

  // Volleyball steel posts, concrete sleeves, tension winches, guy wires & ground stakes
  const guyDy = 2.3 - 0.09;
  const guyDz = 1.28 - 0.045;
  const guyLen = Math.hypot(guyDy, guyDz);
  for (const s of [-1, 1]) {
    const pz = s * postZ;
    // Concrete ground sleeve, steel anchor socket, main vertical post & white height band
    vb.pole("#9c978d", 0, -0.025, pz, 0.4, 0.06, "road");
    vb.pole("#24292e", 0, 0.095, pz, 0.14, 0.18, "steel");
    vb.pole("#384048", 0, 1.23, pz, 0.095, 2.46, "steel");
    vb.pole("#d9dad4", 0, 2.31, pz, 0.102, 0.06, "paint");
    // Outward pulley housing & tension winch box with crank handle
    vb.box("#2b3036", 0, 2.4, pz + s * 0.058, 0.075, 0.11, 0.08, "steel");
    vb.box("#2b3036", 0, 1.18, pz + s * 0.092, 0.11, 0.16, 0.11, "steel");
    vb.box("#c5cbd1", 0.065, 1.24, pz + s * 0.145, 0.024, 0.16, 0.024, "steel");
    // Diagonal backstay tension guy wire & tilted iron ground stake
    const pitch = -s * Math.atan2(guyDz, guyDy);
    const wireZ = s * (postZ + 0.045 + guyDz / 2);
    vb.pole("#7f878f", 0, 0.09 + guyDy / 2, wireZ, 0.016, guyLen, "steel", 0, pitch);
    const stakeZ = s * (postZ + 1.28);
    vb.pole("#353b42", 0, 0.07, stakeZ, 0.04, 0.34, "steel", 0, s * 0.28);
    vb.solid(0, 1.25, pz, 0.24, 2.55, 0.24);
  }

  // Volleyball net with parabolic sag, white headband/bottom tapes, mesh grid & antennas
  const sag = (z: number) => 0.032 * (1 - (z / postZ) ** 2);
  const segCount = 5;
  const span = (postZ - 0.05) * 2;
  const segLen = span / segCount;
  for (let t = 0; t < segCount; t++) {
    const z = (t - (segCount - 1) / 2) * segLen;
    const pitch = Math.atan((sag(z + segLen / 2) - sag(z - segLen / 2)) / segLen);
    const drop = sag(z);
    // Top white canvas headband & bottom white tape
    vb.box("#ebe7dc", 0, netTopY - drop, z, 0.028, 0.068, segLen + 0.004, "paint", 0, pitch);
    vb.box("#e2ded3", 0, netBotY - drop, z, 0.024, 0.048, segLen + 0.004, "paint", 0, pitch);
    // Horizontal mesh cords strictly clamped between sideline tapes (±3.5)
    const lo = Math.max(-3.5, z - segLen / 2);
    const hi = Math.min(3.5, z + segLen / 2);
    if (hi > lo) {
      const mLen = hi - lo;
      const mZ = (lo + hi) / 2;
      for (let j = 1; j <= 5; j++) {
        vb.box(
          "#2d3034",
          0,
          netBotY + 0.165 * j - sag(mZ),
          mZ,
          0.009,
          0.009,
          mLen + 0.003,
          "steel",
          0,
          pitch,
        );
      }
    }
  }
  // Vertical mesh cords across the 7.0m net face
  for (let i = -10; i <= 10; i++) {
    const z = i * 0.35;
    vb.box("#34373b", 0, (netTopY + netBotY) / 2 - sag(z), z, 0.009, 0.96, 0.009, "steel");
  }
  // White sideline tape sleeves & red/white striped antenna rods
  for (const s of [-1, 1]) {
    const az = s * 3.5;
    const drop = sag(az);
    vb.box("#ebe7db", 0, (netTopY + netBotY) / 2 - drop, az, 0.028, 1.0, 0.056, "paint");
    vb.pole("#f0ede4", 0.024 * s, netTopY + 0.42 - drop, az, 0.022, 0.8, "paint");
    for (let idx = 0; idx < 3; idx++) {
      vb.pole(
        "#c8372d",
        0.024 * s,
        netTopY + 0.12 - drop + idx * 0.24,
        az,
        0.025,
        0.11,
        "paint",
      );
    }
  }

  // Worn alluvial earth & brick-paved edge track running along the south field edge and curving round corners
  const edgeZ = g.d / 2 + 1.45;
  gf.box("#7b674c", 0, -0.053, edgeZ, g.w - 4, 0.004, 2.02, "earth");
  gf.box("#9a6f57", 0, -0.0495, edgeZ, g.w - 4.4, 0.006, 1.22, "paver");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const t = (i + 0.5) / 3;
      const a = t * (Math.PI / 2);
      const px = s * (g.w / 2 - 2 + Math.sin(a) * 3.45);
      const pz = g.d / 2 - 2 + Math.cos(a) * 3.45;
      const yaw = s * a;
      gf.box("#7b674c", px, -0.053, pz, 2.25, 0.004, 2.0, "earth", yaw);
      gf.box("#9a6f57", px, -0.0495, pz, 2.15, 0.006, 1.18, "paver", yaw);
    }
  }
  // Unpainted concrete manhole slab covers in the field verge (flush on -0.055)
  for (const [mx, mz] of [
    [-14, g.d / 2 + 2.85],
    [18, g.d / 2 + 2.75],
    [g.w / 2 + 1.85, -8],
  ] as const) {
    gf.box("#96928a", mx, -0.035, mz, 1.14, 0.04, 1.14, "road");
    for (const s of [-1, 1])
      gf.box("#5c5852", mx + s * 0.28, -0.012, mz, 0.04, 0.006, 0.14, "steel");
  }
}
