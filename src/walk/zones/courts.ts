import type { Kit } from "../kit";
export function courts(k: Kit) {
  const line = "#edeedf";
  const netTopTape = "#f2f1e8";
  const steelDark = "#2c2f34";
  const steelMid = "#3d4248";
  const woodSeat = "#8e5f3c";
  const woodSeatAlt = "#7f5434";

  for (const side of [-1, 1]) {
    const b = k.local(side * 14, 0, 0);
    // Outer apron & brighter inner playing surface (exact 14.4 × 7.15 footprint, flush at y = 0)
    b.box(
      side < 0 ? "#2f7a53" : "#348169",
      0,
      0.003,
      0,
      14.4,
      0.006,
      7.15,
      "court",
    );
    b.box(
      side < 0 ? "#3f9966" : "#44a07d",
      0,
      0.004,
      0,
      13.4,
      0.008,
      6.1,
      "court",
    );
    // Terracotta paver apron perimeter curb & subtle corner wear (non-blocking, flush at y = 0)
    for (const i of [-1, 1]) {
      b.box("#945845", i * 7.26, 0.011, 0, 0.12, 0.022, 7.39, "road");
      b.box("#945845", 0, 0.011, i * 3.635, 14.4, 0.022, 0.12, "road");
      for (const j of [-1, 1]) {
        b.box(
          side < 0 ? "#266242" : "#2b6955",
          i * 6.95,
          0.00375,
          j * 3.31,
          0.46,
          0.0075,
          0.48,
          "court",
        );
        // Grounded corner drainage grate inset flush into the apron corner
        const dx = i * 6.96;
        const dz = j * 3.34;
        b.box("#3b4046", dx, 0.0086, dz, 0.3, 0.0024, 0.3, "steel");
        b.box("#181b1e", dx, 0.009, dz, 0.24, 0.0022, 0.24, "steel");
        for (let bar = -2; bar <= 2; bar++) {
          b.box(
            "#545a61",
            dx,
            0.01,
            dz + bar * 0.046,
            0.24,
            0.0022,
            0.018,
            "steel",
          );
        }
      }
      // Subtle baseline serving wear patch (flush on inner surface y = 0.008)
      b.box(
        side < 0 ? "#368a5b" : "#3c9170",
        i * 5.25,
        0.00875,
        0,
        1.1,
        0.0015,
        2.4,
        "court",
      );
    }
    // Crisp shadow seam directly under the net to anchor court center (below all paint lines)
    b.box("#223a2e", 0, 0.0091, 0, 0.14, 0.0022, 6.24, "court");
    // Painted court lines with strictly tiered top heights for zero z-fighting at intersections:
    // cross lines top 0.0125 < sidelines top 0.0142 < center service top 0.0156 < ticks/notches top 0.0170
    for (const i of [-1, 1]) {
      for (const x of [6.7, 5.94, 1.98])
        b.box(line, i * x, 0.01025, 0, 0.046, 0.0045, 6.146, "paint");
      for (const z of [2.59, 3.05])
        b.box(line, 0, 0.0111, i * z, 13.446, 0.0062, 0.046, "paint");
      b.box(line, 4.34 * i, 0.0118, 0, 4.72, 0.0076, 0.042, "paint");
      // Baseline center service notch & net-line sideline ticks
      b.box(line, 6.64 * i, 0.0125, 0, 0.12, 0.009, 0.042, "paint");
      b.box(line, 0, 0.0125, 3.09 * i, 0.08, 0.009, 0.046, "paint");

      // Painted steel net post with bolted base plate, anchor sleeve, collars, top cap & tension cleat
      const pz = 3.21 * i;
      // Steel base plate seated flush on apron (y = 0.006) with 4 corner anchor bolts
      b.box(steelDark, 0, 0.014, pz, 0.26, 0.016, 0.26, "steel");
      for (const bx of [-0.095, 0.095]) {
        for (const bz of [-0.095, 0.095]) {
          b.pole("#8c939b", bx, 0.025, pz + bz, 0.026, 0.014, "steel");
        }
      }
      // Side gusset fins bracing the socket onto the base plate
      for (const gx of [-0.072, 0.072]) {
        b.box("#4a2320", gx, 0.064, pz, 0.014, 0.084, 0.11, "steel");
      }
      b.pole("#3c1b18", 0, 0.032, pz, 0.21, 0.02, "steel");
      b.pole("#4a2320", 0, 0.082, pz, 0.16, 0.09, "steel");
      b.pole(steelDark, 0, 0.136, pz, 0.125, 0.028, "steel");
      b.pole("#5c2d29", 0, 0.85, pz, 0.064, 1.46, "steel");
      b.pole("#66312d", 0, 0.805, pz, 0.084, 0.036, "steel");
      b.pole("#66312d", 0, 1.48, pz, 0.088, 0.034, "steel");
      b.pole("#66312d", 0, 1.52, pz, 0.084, 0.036, "steel");
      b.pole("#743833", 0, 1.588, pz, 0.078, 0.026, "steel");
      b.pole("#3b3f45", 0, 1.608, pz, 0.056, 0.014, "steel");
      // Rear anchor lug & tension cleat bar
      b.box("#502623", 0, 0.052, 3.315 * i, 0.11, 0.06, 0.08, "steel");
      b.box(steelDark, 0, 1.19, 3.255 * i, 0.032, 0.09, 0.03, "steel");
      b.box("#8b9299", 0, 1.535, 3.26 * i, 0.022, 0.022, 0.048, "steel");

      // Diagonal tension guy-wire, turnbuckle & grounded anchor plate (inside curb at ±3.635)
      const anchorZ = 3.49;
      const guyDz = anchorZ - 3.245;
      const guyDy = 1.475 - 0.028;
      const guyLen = Math.hypot(guyDy, guyDz);
      const guyPitch = -i * Math.atan2(guyDz, guyDy);
      b.box(steelDark, 0, 0.012, anchorZ * i, 0.11, 0.012, 0.11, "steel");
      b.pole("#6e757d", 0, 0.024, anchorZ * i, 0.024, 0.026, "steel");
      b.pole(
        "#8d959e",
        0,
        0.028 + guyDy / 2,
        i * (3.245 + guyDz / 2),
        0.01,
        guyLen,
        "steel",
        0,
        guyPitch,
      );
      b.pole(
        "#aeb6be",
        0,
        0.028 + guyDy * 0.24,
        i * (3.245 + guyDz * 0.24),
        0.022,
        0.13,
        "steel",
        0,
        guyPitch,
      );

      // Vertical net side tape sleeve next to post & top/bottom tension tie-offs
      b.box("#e3e2d4", 0, 1.18, 3.172 * i, 0.022, 0.75, 0.026, "paint");
      b.box("#9aa1a8", 0, 1.55, 3.185 * i, 0.012, 0.012, 0.07, "steel");
      b.box("#9aa1a8", 0, 0.805, 3.185 * i, 0.012, 0.012, 0.07, "steel");
    }

    // Court net with parabolic sag, crisp white top headband tape, tension cable & bottom cord
    const sag = (z: number) => 0.026 * (1 - (z / 3.21) ** 2);
    for (let t = 0; t < 8; t++) {
      const z = (t - 3.5) * 0.8025,
        pitch = Math.atan((sag(z + 0.40125) - sag(z - 0.40125)) / 0.8025);
      for (let j = 0; j < 12; j++)
        b.box(
          "#28282a",
          0,
          0.815 + 0.063 * j - sag(z),
          z,
          0.008,
          0.007,
          0.803,
          "steel",
          0,
          pitch,
        );
      // Top white canvas headband tape & steel tension wire
      b.box(
        netTopTape,
        0,
        1.55 - sag(z),
        z,
        0.024,
        0.052,
        0.804,
        "paint",
        0,
        pitch,
      );
      b.box(
        "#b4bac2",
        0,
        1.58 - sag(z),
        z,
        0.009,
        0.009,
        0.806,
        "steel",
        0,
        pitch,
      );
      // Crisp thin bottom cord & dark binding sleeve
      b.box(
        "#dad9cc",
        0,
        0.822 - sag(z),
        z,
        0.016,
        0.016,
        0.804,
        "paint",
        0,
        pitch,
      );
      b.box(
        "#1b1d1f",
        0,
        0.802 - sag(z),
        z,
        0.015,
        0.015,
        0.806,
        "steel",
        0,
        pitch,
      );
    }
    for (let j = -52; j <= 52; j++)
      b.box(
        "#343333",
        0,
        1.18 - sag(j * 0.061),
        j * 0.061,
        0.006,
        0.74,
        0.006,
        "steel",
      );
    b.solid(0, 0.78, 0, 0.07, 1.56, 6.41);

    // Court-side slatted wooden & steel player bench along the outer north sideline (flush at y = 0)
    const benchZ = -4.28;
    const benchLen = 2.6;
    for (const lx of [-1.06, 0, 1.06]) {
      // Grounded steel foot pad & front/back legs
      b.box(steelDark, lx, 0.008, benchZ, 0.09, 0.016, 0.48, "steel");
      b.box(steelMid, lx, 0.215, benchZ + 0.16, 0.042, 0.42, 0.042, "steel");
      b.box(steelMid, lx, 0.215, benchZ - 0.16, 0.042, 0.42, 0.042, "steel");
      // Seat rail & backrest upright
      b.box(steelDark, lx, 0.425, benchZ, 0.046, 0.032, 0.42, "steel");
      b.box(
        steelMid,
        lx,
        0.615,
        benchZ - 0.2,
        0.036,
        0.4,
        0.036,
        "steel",
        0,
        -0.14,
      );
    }
    // Steel longitudinal tie bar under seat
    b.box(steelDark, 0, 0.18, benchZ, 2.12, 0.028, 0.028, "steel");
    // Oiled timber seat slats
    for (const [idx, sz] of [
      [0, -0.14],
      [1, 0],
      [2, 0.14],
    ] as const) {
      b.box(
        idx % 2 === 0 ? woodSeat : woodSeatAlt,
        0,
        0.456,
        benchZ + sz,
        benchLen,
        0.034,
        0.115,
        "wood",
      );
    }
    // Oiled timber backrest slats
    for (const [idx, by, bz] of [
      [0, 0.62, -0.2],
      [1, 0.77, -0.22],
    ] as const) {
      b.box(
        idx % 2 === 0 ? woodSeatAlt : woodSeat,
        0,
        by,
        benchZ + bz,
        benchLen,
        0.11,
        0.03,
        "wood",
        0,
        -0.14,
      );
    }
    b.solid(0, 0.42, benchZ, benchLen + 0.06, 0.84, 0.56);

    // Compact umpire high-chair stand beside the outer south net post of the west court (flush at y = 0)
    if (side < 0) {
      const uc = b.local(0, 0, 4.46);
      const frontZ = -0.38;
      const rearFootZ = 0.44;
      const rearTopZ = 0.18;
      const seatY = 1.56;
      const legDy = seatY - 0.016;
      const legDz = rearTopZ - rearFootZ;
      const rearLen = Math.hypot(legDy, legDz);
      const rearPitch = Math.atan2(legDz, legDy);

      for (const sx of [-0.32, 0.32]) {
        // Steel base foot pads flush at y = 0
        uc.box(steelDark, sx, 0.008, frontZ, 0.095, 0.016, 0.095, "steel");
        uc.box(steelDark, sx, 0.008, rearFootZ, 0.095, 0.016, 0.095, "steel");
        // Front vertical steel uprights rising to armrest/shelf height
        uc.box(steelMid, sx, 0.928, frontZ, 0.04, 1.824, 0.04, "steel");
        // Sloped rear ladder uprights
        uc.box(
          steelMid,
          sx,
          0.016 + legDy / 2,
          rearFootZ + legDz / 2,
          0.04,
          rearLen,
          0.04,
          "steel",
          0,
          rearPitch,
        );
        // Backrest uprights continuing above seat
        uc.box(steelMid, sx, 1.77, rearTopZ + 0.01, 0.036, 0.42, 0.036, "steel");
        // Side cross braces stiffening the frame
        for (const cy of [0.5, 1.05]) {
          const rz = rearFootZ + legDz * ((cy - 0.016) / legDy);
          uc.box(
            steelDark,
            sx,
            cy,
            (frontZ + rz) / 2,
            0.03,
            0.03,
            rz - frontZ,
            "steel",
          );
        }
        // Seat side frame rail & armrest bar
        uc.box(
          steelDark,
          sx,
          seatY - 0.03,
          (frontZ + rearTopZ) / 2,
          0.038,
          0.034,
          rearTopZ - frontZ + 0.04,
          "steel",
        );
        uc.box(
          steelDark,
          sx,
          1.82,
          (frontZ + rearTopZ) / 2,
          0.034,
          0.028,
          rearTopZ - frontZ + 0.04,
          "steel",
        );
      }

      // Rear steel ladder rungs
      for (const f of [0.22, 0.44, 0.66, 0.88]) {
        const ry = 0.016 + legDy * f;
        const rz = rearFootZ + legDz * f;
        uc.box("#495058", 0, ry, rz, 0.62, 0.026, 0.055, "steel");
      }
      // Front tie bar & timber footrest plank
      uc.box(steelDark, 0, 1.08, frontZ, 0.64, 0.03, 0.03, "steel");
      for (const sx of [-0.26, 0.26])
        uc.box(steelDark, sx, 1.1, frontZ - 0.08, 0.028, 0.028, 0.16, "steel");
      uc.box(woodSeatAlt, 0, 1.125, frontZ - 0.12, 0.68, 0.028, 0.13, "wood");

      // Slatted timber seat platform
      for (const [idx, sz] of [
        [0, -0.27],
        [1, -0.1],
        [2, 0.07],
      ] as const) {
        uc.box(
          idx % 2 === 0 ? woodSeat : woodSeatAlt,
          0,
          seatY,
          sz,
          0.68,
          0.034,
          0.145,
          "wood",
        );
      }
      // Timber backrest slats
      for (const [idx, by] of [
        [0, 1.78],
        [1, 1.92],
      ] as const) {
        uc.box(
          idx % 2 === 0 ? woodSeatAlt : woodSeat,
          0,
          by,
          rearTopZ + 0.02,
          0.66,
          0.105,
          0.028,
          "wood",
        );
      }

      // Small wooden clipboard writing shelf facing the court with score sheet
      uc.box(woodSeat, 0, 1.845, frontZ - 0.08, 0.7, 0.026, 0.24, "wood");
      uc.box(steelDark, 0, 1.864, frontZ - 0.19, 0.7, 0.018, 0.016, "steel");
      uc.box("#ece8dc", -0.06, 1.863, frontZ - 0.08, 0.21, 0.008, 0.17, "paint");
      uc.box(steelDark, -0.06, 1.871, frontZ - 0.01, 0.07, 0.01, 0.022, "steel");

      // Solid collider covering the chair stand footprint
      uc.solid(0, 0.99, 0.01, 0.8, 1.98, 1.04);
    }
  }
}
