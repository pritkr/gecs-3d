import { roadY } from "./levels";
import type { Kit, Finish } from "./kit";
import { rooms } from "./zones/signs";
const ivory = "#d6ccbb",
  sand = "#c8b9a3",
  burgundy = "#692731",
  iron = "#26272b",
  base = "#8e8a80",
  blue = "#3e5d82",
  slate = "#647072",
  skirting = "#495355",
  damp = "#384143",
  dado = "#bdb09d",
  dadoRail = "#74685b",
  strip = "#bec4c2",
  brass = "#b8964e";
const H = 3.75,
  pi = Math.PI;
export const stairs = [
  [6.5, 14, 0],
  [-27, 14, 0],
  [-27, -14, pi],
  [27, -14, pi],
  [27, 14, 0],
] as const;

function wall(
  k: Kit,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  f: Finish = "plaster",
) {
  k.box(color, x, y, z, w, h, d, f);
  k.solid(x, y, z, w, h, d);
}
function windowBay(k: Kit, w = 1.86, h = 1.48, interior = false) {
  if (interior) {
    // Recessed classroom window: dark backing behind opaque glass, grille, casement sash & reveal.
    k.box("#242a2c", 0, 0, 0.014, w + 0.24, h + 0.24, 0.028);
    k.box("#6f8798", 0, 0, 0.118, w - 0.02, h - 0.02, 0.018, "glass");
    for (const s of [-0.5, -0.25, 0, 0.25, 0.5])
      k.box("#2c3034", s * (w - 0.18), 0, 0.138, 0.016, h - 0.02, 0.016, "steel");
    for (const y of [-h * 0.22, h * 0.22])
      k.box("#2c3034", 0, y, 0.138, w - 0.02, 0.016, 0.016, "steel");
    // Steel casement outer sash, center mullion & horizontal transom bar.
    for (const i of [-1, 0, 1])
      k.box(ivory, (i * w) / 2, 0, 0.16, i === 0 ? 0.044 : 0.06, h + 0.06, 0.068, "steel");
    for (const j of [-1, 1])
      k.box(ivory, 0, (j * h) / 2, 0.16, w + 0.08, 0.062, 0.068, "steel");
    k.box(ivory, 0, h * 0.18, 0.16, w, 0.036, 0.056, "steel");
    // Deep recessed outer casing reveal (jambs + lintel + stone sill).
    for (const s of [-1, 1])
      k.box(sand, s * (w / 2 + 0.085), 0, 0.105, 0.1, h + 0.18, 0.21, "plaster");
    k.box(ivory, 0, h / 2 + 0.105, 0.125, w + 0.28, 0.095, 0.25, "plaster");
    k.box("#cec7b8", 0, -h / 2 - 0.075, 0.13, w + 0.28, 0.068, 0.26, "trim");
    return;
  }
  // Exterior / stairwell recessed window bay with inner shadow collar, sash, jambs, chhajja & sill.
  k.box("#313234", 0, 0, 0, w + 0.25, h + 0.25, 0.08);
  k.box("#7890a4", 0, 0, 0.055, w, h, 0.048, "glass");
  for (const i of [-1, 0, 1])
    k.box(ivory, (i * w) / 2, 0, 0.1, i === 0 ? 0.048 : 0.063, h + 0.09, 0.09, "steel");
  for (const j of [-1, 1])
    k.box(ivory, 0, (j * h) / 2, 0.1, w + 0.12, 0.068, 0.09, "steel");
  k.box(ivory, 0, h * 0.2, 0.1, w, 0.038, 0.072, "steel");
  // Recessed inner plaster jamb reveals.
  for (const s of [-1, 1])
    k.box("#d8d1c7", s * (w / 2 + 0.075), 0, 0.055, 0.075, h + 0.16, 0.11, "plaster");
  // Projecting chhajja lintel hood & stone sill.
  k.box(ivory, 0, h / 2 + 0.14, 0.185, w + 0.38, 0.095, 0.55);
  k.box("#cec7b8", 0, -h / 2 - 0.105, 0.08, w + 0.25, 0.075, 0.28);
}
function facade(k: Kit, width: number, n: number, color = burgundy) {
  const span = width / n;
  k.box(color, 0, 5.55, -0.048, width, 11.1, 0.095);
  k.box(base, 0, -0.46, -0.12, width, 1.94, 0.48);
  for (let i = 0; i <= n; i++) {
    const x = i * span - width / 2;
    k.box(ivory, x, 5.85, 0.16, 0.43, 10.88, 0.68);
    k.box(base, x, -0.46, 0.16, 0.46, 1.94, 0.72);
    if (i < n)
      for (let j = 0; j < 3; j++)
        windowBay(
          k.local(x + span / 2, j * H + 1.73, 0),
          Math.min(1.86, span - 0.64),
        );
  }
  k.box(ivory, 0, 11.55, 0, width + 0.5, 1.12, 1);
  k.box("#c4bfb9", 0, 12.16, 0, width + 0.61, 0.11, 1.13);
  for (let i = 1; i < n; i += 2) {
    const sx = i * span - width / 2 + span * 0.5;
    k.box("#282c30", sx, 11.16, 0.505, 0.22, 0.13, 0.04, "steel");
    k.box("#8a857c", sx, 11.095, 0.57, 0.24, 0.032, 0.17, "trim");
    k.box("#9e9990", sx - 0.105, 11.16, 0.55, 0.03, 0.13, 0.13, "trim");
    k.box("#9e9990", sx + 0.105, 11.16, 0.55, 0.03, 0.13, 0.13, "trim");
  }
  for (const x of [-width / 2 + 0.42, width / 2 - 0.42])
    k.pole("#bab8ac", x, 5.6, 0.25, 0.14, 11.55, "paint");
}
function door(k: Kit, title: string) {
  // Recessed dark timber backing seated into the wall face (no Z-fighting).
  k.box("#3d2212", 0, 1.36, -0.01, 1.72, 2.72, 0.15, "wood");
  // Timber architrave casing + transom bar.
  for (const s of [-1, 1])
    k.box("#4a2c19", s * 0.84, 1.36, 0.075, 0.1, 2.76, 0.15, "wood");
  k.box("#4a2c19", 0, 2.7, 0.075, 1.78, 0.09, 0.15, "wood");
  k.box("#4a2c19", 0, 2.2, 0.068, 1.56, 0.085, 0.13, "wood");
  // Steel floor threshold strip.
  k.box("#3d3f42", 0, 0.012, 0.065, 1.56, 0.024, 0.13, "steel");
  // Double brown flush door leaves with center meeting-stile shadow reveal.
  k.box("#241309", 0, 1.09, 0.082, 0.024, 2.13, 0.05, "wood");
  for (const s of [-1, 1]) {
    k.box("#784428", s * 0.392, 1.09, 0.088, 0.768, 2.13, 0.056, "wood");
    k.box("#60341c", s * 0.392, 1.1, 0.117, 0.56, 1.48, 0.006, "wood");
    k.box("#3b2213", s * 0.392, 0.115, 0.12, 0.72, 0.18, 0.006, "wood");
    // Dark-brown/brass D-handle: backplate + vertical grip bar.
    const hx = s * 0.115;
    k.box("#3d2415", hx, 1.08, 0.122, 0.048, 0.32, 0.008, "wood");
    k.pole("#cfa956", hx, 1.08, 0.155, 0.025, 0.25, "steel");
  }
  // Framed glass transom with brushed steel mullion and cross-bar.
  k.box("#6f8590", 0, 2.435, 0.082, 1.54, 0.39, 0.02, "glass");
  k.box("#aeb4b8", 0, 2.435, 0.098, 0.026, 0.39, 0.022, "steel");
  k.box("#aeb4b8", 0, 2.435, 0.098, 1.54, 0.018, 0.022, "steel");
  if (title) {
    const number = title.match(/^\d{3}/)?.[0];
    if (number) k.sign(number, 0, 2.2, 0.142, 0.37, 0.11, 0, ivory, "#603921");
    k.sign(title, 0, 2.99, 0.085, 1.97, 0.48, 0, "#181925", sand);
  }
}
function ceilingFan(k: Kit) {
  // Authentic Indian institutional 3-blade ceiling fan anchored cleanly to soffit (y = 3.57).
  k.pole("#c8c6c0", 0, 3.54, 0, 0.135, 0.05, "steel");
  k.pole("#cfd1d4", 0, 3.29, 0, 0.026, 0.49, "steel");
  k.pole("#d8d6d0", 0, 3.072, 0, 0.138, 0.056, "steel");
  k.pole("#ebe9e3", 0, 3.015, 0, 0.25, 0.066, "steel");
  for (let i = 0; i < 3; i++) {
    const bl = k.local(0, 3.012, 0, (i * pi * 2) / 3 + 0.35);
    bl.box("#bdbbb4", 0, 0, 0.16, 0.044, 0.014, 0.14, "steel");
    bl.box("#eceae4", 0, 0, 0.39, 0.125, 0.011, 0.46, "steel", 0, 0, 0.12);
  }
}
function stairCurtainMullions(
  k: Kit,
  w: number,
  h: number,
  cols: number,
  rows: number,
  z: number,
) {
  for (let c = 0; c <= cols; c++) {
    const x = -w / 2 + (w * c) / cols;
    const thick = c === 0 || c === cols ? 0.042 : 0.026;
    k.box("#1c1f22", x, 0, z, thick, h, 0.032, "steel");
  }
  for (let r = 0; r <= rows; r++) {
    const y = -h / 2 + (h * r) / rows;
    const thick = r === 0 || r === rows ? 0.042 : 0.026;
    k.box("#1c1f22", 0, y, z, w, thick, 0.032, "steel");
  }
}
function cctvDome(k: Kit) {
  // Compact ceiling-mounted institutional dome camera anchored flush to soffit (y = 3.555).
  k.pole("#e6e4de", 0, 3.54, 0, 0.16, 0.038, "steel");
  k.pole("#d2d0ca", 0, 3.506, 0, 0.132, 0.028, "steel");
  k.pole("#1d2125", 0, 3.474, 0, 0.112, 0.056, "glass");
  k.box("#d9382e", 0.042, 3.472, 0.042, 0.012, 0.012, 0.012, "light");
}
function visionMissionPlaque(k: Kit) {
  // Red-bordered Vision/Mission poster plaque beside select lab/office entrances.
  k.box("#a6262a", 0, 1.62, 0.014, 0.56, 0.72, 0.024, "paint");
  k.box("#f2ede2", 0, 1.62, 0.028, 0.5, 0.66, 0.012, "paint");
  k.pole("#a6262a", 0, 1.88, 0.037, 0.068, 0.008, "paint", 0, pi / 2);
  k.pole("#d8b04c", 0, 1.88, 0.042, 0.034, 0.006, "steel", 0, pi / 2);
  k.box("#a6262a", 0, 1.805, 0.036, 0.36, 0.02, 0.004, "paint");
  for (const ly of [1.7, 1.56])
    k.box("#504c48", 0, ly, 0.036, 0.34, 0.014, 0.004, "paint");
  k.box("#a6262a", 0, 1.385, 0.036, 0.36, 0.012, 0.004, "paint");
}
function welcomeMat(k: Kit, width = 1.48, depth = 0.72) {
  // Red-bordered coir "WELCOME" doormat strip seated flush on Kota floor (y = 0).
  k.box("#2d221e", 0, 0.006, 0, width + 0.04, 0.012, depth + 0.04, "trim");
  k.box("#9e2226", 0, 0.014, 0, width, 0.008, depth, "paint");
  k.box("#b88d52", 0, 0.016, 0, width - 0.14, 0.008, depth - 0.14, "earth");
  for (const s of [-1, 1]) {
    k.box("#7d1a1d", 0, 0.021, s * (depth / 2 - 0.095), width - 0.19, 0.002, 0.016, "paint");
    k.box("#7d1a1d", s * (width / 2 - 0.095), 0.021, 0, 0.016, 0.002, depth - 0.19, "paint");
  }
  for (let i = 0; i < 7; i++) {
    const lx = (i - 3) * (width * 0.088);
    k.box("#3a2115", lx, 0.0218, 0, width * 0.056, 0.002, depth * 0.18, "paint");
    k.box("#b88d52", lx, 0.023, 0.018, width * 0.024, 0.0012, depth * 0.045, "earth");
  }
}
// Room fronts look into the gallery. Local +Z always faces the visitor.
function roomsAlong(k: Kit, length: number, entries: string[]) {
  const count = Math.max(entries.length, Math.round(length / 5));
  const span = length / count;
  // Continuous corridor room-wall damp skirting, dado wainscoting & rail.
  k.box(damp, 0, 0.048, 0.022, length + 0.4, 0.096, 0.044, "tile");
  k.box(skirting, 0, 0.126, 0.018, length + 0.4, 0.06, 0.036, "tile");
  k.box(dado, 0, 0.64, 0.01, length + 0.4, 0.94, 0.02, "paint");
  k.box(dadoRail, 0, 1.125, 0.018, length + 0.4, 0.044, 0.036, "trim");
  // Exposed white PVC conduit along corridor wall above door signage headers.
  k.box("#ebe9e2", 0, 3.31, 0.016, length + 0.2, 0.024, 0.024, "paint");
  for (let i = 0; i < count; i++) {
    const b = k.local((i + 0.5) * span - length / 2, 0, 0);
    const label = entries[Math.floor((i * entries.length) / count)] ?? "";
    if (
      Math.floor(((i + 1) * entries.length) / count) !==
      Math.floor((i * entries.length) / count)
    ) {
      door(b, label);
      if (/^(001|003|005)\b|principal|beltron|examination cell|conference hall/i.test(label))
        welcomeMat(b.local(0, 0, 0.56));
      // Modular classroom switchboard plate + AC isolator box beside door jamb.
      b.box("#c2c6c8", 1.12, 1.32, 0.018, 0.16, 0.19, 0.024, "steel");
      b.box("#ecebe6", 1.12, 1.32, 0.032, 0.135, 0.165, 0.012, "paint");
      b.box("#e2e0da", 1.12, 2.38, 0.012, 0.022, 1.36, 0.02, "paint");
      b.box("#b8bec2", 1.12, 1.62, 0.026, 0.145, 0.185, 0.048, "steel");
      if (span >= 3.4) {
        const px = -Math.min(1.42, span / 2 - 0.44);
        if (/lab|hod|office|principal|seminar|library|computer|cse|ece|ee|me|ce|faculty/i.test(label))
          visionMissionPlaque(b.local(px, 0, 0));
        else doorPinboard(b.local(px, 0, 0));
      }
    } else windowBay(b.local(0, 1.7, 0), Math.min(span - 0.55, 2.2), 1.48, true);
    // Subtle plaster pilaster edge between bays to catch raking corridor light.
    if (i > 0) {
      const px = i * span - length / 2;
      k.box(ivory, px, 2.26, 0.024, 0.18, 2.26, 0.048, "plaster");
    }
    if (i % 2 === 0) {
      // Suspended ceiling batten + twin steel rods anchored to soffit (y = 3.57).
      b.box("#cfd4d6", 0, 3.382, 1.8, 1.52, 0.028, 0.15, "steel");
      b.box("#fff4db", 0, 3.34, 1.8, 1.45, 0.055, 0.09, "light");
      for (const s of [-1, 1])
        b.pole("#c4c8cc", s * 0.52, 3.482, 1.8, 0.014, 0.176, "steel");
    } else {
      // Alternating corridor ceiling fan centered mid-bay.
      ceilingFan(b.local(0, 0, 2.25));
    }
  }
}
// Two flights ascending away from, then back to, the gallery. No slabs in void.
function staircase(k: Kit) {
  const run = 3.6,
    rise = H / 2,
    slope = Math.atan2(rise, run);
  for (let floor = 0; floor < 2; floor++) {
    const f = k.local(0, floor * H, 0);
    wall(f, slate, 0, rise - 0.1, 4.65, 4, 0.2, 2.1, "tile");
    // Mid-landing Kota border strip & damp skirting.
    f.box(strip, 0, rise + 0.003, 3.64, 3.92, 0.006, 0.036, "steel");
    // Damp skirting and dado rail wrapping the mid-landing inner walls.
    for (const side of [-1, 1]) {
      f.box(damp, side * 1.985, rise + 0.048, 4.72, 0.03, 0.096, 2.26, "tile");
      f.box(skirting, side * 1.988, rise + 0.126, 4.72, 0.024, 0.06, 2.26, "tile");
      f.box(dadoRail, side * 1.988, rise + 1.05, 4.72, 0.024, 0.036, 2.26, "trim");
    }
    f.box(damp, 0, rise + 0.048, 5.85, 3.96, 0.096, 0.03, "tile");
    f.box(skirting, 0, rise + 0.126, 5.853, 3.96, 0.06, 0.024, "tile");
    // Wall-mounted bulkhead lamp + conduit drop on mid-landing left wall.
    f.box("#dedcd6", -1.982, rise + 2.75, 4.65, 0.018, 0.62, 0.022, "paint");
    f.box("#3b3f44", -1.975, rise + 2.38, 4.65, 0.045, 0.18, 0.34, "steel");
    f.box("#fff2d4", -1.946, rise + 2.38, 4.65, 0.028, 0.13, 0.28, "light");
    // Floor-level stencil plaque on landing right wall.
    f.sign(
      floor === 0 ? "1ST FLOOR ↑" : "2ND FLOOR ↑",
      1.97,
      rise + 1.55,
      4.65,
      0.72,
      0.18,
      -pi / 2,
      ivory,
      "#2d3740",
    );
    for (const side of [-1, 1]) {
      const flight = f.local(
        side * 0.96,
        side === -1 ? 0 : rise,
        side === -1 ? 0 : run,
        side === -1 ? 0 : pi,
      );
      for (let i = 0; i < 11; i++) {
        const h = (rise * (i + 1)) / 11,
          z = ((i + 0.5) * run) / 11;
        flight.box("#878785", 0, h - 0.11, z, 1.88, 0.22, run / 11);
        // Projecting Kota tread nosing.
        flight.box("#aea99e", 0, h, z - 0.145, 1.89, 0.018, 0.048);
      }
      flight.solid(
        0,
        rise / 2 - 0.08,
        run / 2,
        1.9,
        0.17,
        Math.hypot(run, rise),
        0,
        -slope,
      );
      // Angled waist-slab stringer fascia trim on outer & inner edges.
      flight.box(
        "#686b6e",
        0.955,
        rise / 2 - 0.08,
        run / 2,
        0.028,
        0.24,
        Math.hypot(run, rise),
        "trim",
        0,
        -slope,
      );
      flight.box(
        skirting,
        -0.96,
        rise / 2 + 0.08,
        run / 2,
        0.024,
        0.18,
        Math.hypot(run, rise),
        "tile",
        0,
        -slope,
      );
      // Multi-rail steel balustrade + rounded top handrail cap.
      for (let i = 0; i < 4; i++) {
        const isTop = i === 3;
        flight.box(
          isTop ? "#34373c" : iron,
          0.897,
          rise / 2 + 0.28 + i * 0.225,
          run / 2,
          isTop ? 0.068 : 0.042,
          isTop ? 0.048 : 0.04,
          Math.hypot(run, rise),
          "steel",
          0,
          -slope,
        );
      }
      // Newel & intermediate balusters.
      for (let i = 0; i <= 3; i++) {
        const bx = 0.897,
          bz = (run * i) / 3,
          baseY = (rise * i) / 3;
        flight.pole(iron, bx, baseY + 0.48, bz, 0.052, 0.98);
      }
    }
    f.solid(0, 1.6, 1.8, 0.09, 3.2, 3.6);
  }
  for (const i of [-1, 1]) wall(k, sand, i * 2.08, 5.5, 2.96, 0.16, 11, 5.92);
  wall(k, sand, 0, 5.5, 5.94, 4, 11, 0.15);
  // Stairwell perimeter upper damp dado & ground-floor skirting.
  for (const side of [-1, 1]) {
    k.box(damp, side * 1.985, 0.048, 2.96, 0.03, 0.096, 5.9, "tile");
    k.box(skirting, side * 1.988, 0.126, 2.96, 0.024, 0.06, 5.9, "tile");
  }
  k.box(damp, 0, 0.048, 5.85, 3.96, 0.096, 0.03, "tile");
  k.box(skirting, 0, 0.126, 5.853, 3.96, 0.06, 0.024, "tile");
  for (let i = 0; i < 3; i++) {
    const sw = k.local(0, i * H + 2.12, 5.83, pi);
    windowBay(sw, 2.35, 2.48);
    stairCurtainMullions(sw, 2.35, 2.48, 3, 4, 0.125);
  }
}
function steps(k: Kit, width: number, front = false) {
  const count = 9,
    run = 3.24,
    rise = -roadY;
  const stone = front ? "#ded9ce" : "#99968c";
  const nosing = front ? "#ebe7dd" : "#bcb39e";
  const riserShadow = front ? "#aaa498" : "#78746c";
  for (let i = 0; i < count; i++) {
    const h = rise * (1 - i / count),
      z = ((i + 0.5) * run) / count;
    k.box(stone, 0, roadY + h / 2, z, width, h, run / count, front ? "tile" : "road");
    k.box(
      nosing,
      0,
      roadY + h - 0.018,
      z + 0.184,
      width,
      0.038,
      0.052,
      "trim",
    );
    if (front)
      k.box(
        riserShadow,
        0,
        roadY + h - 0.042,
        z + 0.181,
        width,
        0.014,
        0.016,
        "trim",
      );
  }
  k.solid(
    0,
    roadY / 2 - 0.075,
    run / 2,
    width,
    0.19,
    Math.hypot(rise, run),
    0,
    Math.atan2(rise, run),
  );
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.09);
    const metal = front ? "#533631" : iron;
    for (let j = 0; j < 4; j++)
      k.box(
        metal,
        x,
        0.25 + roadY / 2 + j * 0.225,
        run / 2,
        j === 3 ? 0.09 : 0.035,
        j === 3 ? 0.082 : 0.035,
        Math.hypot(run, rise),
        "steel",
        0,
        Math.atan2(rise, run),
      );
    for (let j = 0; j <= 3; j++) {
      const py = (roadY * j) / 3,
        pz = (j * run) / 3;
      k.pole(metal, x, 0.5 + py, pz, 0.072, 1.03);
      if (front)
        k.pole("#3a2622", x, py + 0.016, pz, 0.135, 0.032, "steel");
    }
    if (front) k.pole(metal, x, roadY + 1.04, run, 0.145, 0.114, "wood");
    if (front)
      for (let j = 0; j < count; j += 2) {
        const b = k.local(
          x - s * 0.245,
          (roadY * j) / count,
          ((j + 0.5) * run) / count,
        );
        b.pole("#8a513b", 0, 0.144, 0, 0.31, 0.3, "paint");
        b.pole("#bc795b", 0, 0.277, 0, 0.355, 0.063, "paint");
        for (let t = 0; t < 14; t++) {
          const branch = b.local(0, 0.29, 0, t * 2.4);
          branch.leaf(
            t % 2 ? "#739332" : "#4e7223",
            0,
            0.08 + (t % 5) * 0.036,
            0.165,
            0.195,
            0.13,
            0.36,
            0,
            0.4 - (t % 4) * 0.31,
          );
        }
      }
  }
}
function portico(k: Kit) {
  // v01: brown tile surround and white statue left of the stairs, not on the drive.
  // Keep right edge flush with the stair cheek (-3.6m world = +0.86m local).
  const b = k.local(-4.46, 0, 25.64);
  wall(b, "#ae8067", -0.2225, -0.774, 0, 2.125, 1.16, 1.74, "trim");
  b.box("#5c3a2d", -0.2225, -1.32, 0, 2.125, 0.068, 1.74, "trim");
  b.box("#613d30", -0.1375, -0.093, 0, 1.915, 0.19, 1.6, "trim");
  wall(b, "#966954", -0.115, 1.48, -0.64, 1.91, 3.03, 0.23, "paint");
  b.box("#4d342f", -0.985, 1.46, -0.42, 0.21, 2.96, 0.41, "tile");
  b.box("#4d342f", 0.765, 1.46, -0.42, 0.15, 2.96, 0.41, "tile");
  b.pole("#8f5742", -1.18, 1.5, -0.51, 0.087, 3.38, "paint");
  b.box(iron, -1.2, -0.17, 0.67, 0.17, 0.034, 0.24, "steel");
  b.pole("#242228", -1.2, -0.055, 0.67, 0.13, 0.18, "paint", 0, -0.85);
  b.pole("#e8e1db", -1.2, 0.007, 0.6, 0.125, 0.05, "paint", 0, -0.85);
  b.pole("#777167", 0, -1.04, 1.32, 0.275, 0.64, "plaster");
  b.pole("#aa9a82", 0, -0.598, 1.32, 0.023, 0.258, "steel");
  b.box("#654236", -0.13, 2.96, -0.39, 1.94, 0.17, 0.5);
  b.box("#4a3027", -0.13, 2.868, -0.16, 1.92, 0.02, 0.045, "trim");
  b.box("#ffe8be", -0.115, 2.86, -0.34, 1.48, 0.035, 0.08, "light");
  wall(k, base, 0, roadY / 2, 23.8, 7.2, -roadY, 1.6);
  k.box("#a9a29a", 0, 0.006, 23.8, 7.2, 0.012, 1.6, "tile");
  steps(k.local(0, 0, 24.6), 7.2, true);
  for (const s of [-1, 1]) {
    const frame = k.local(2.8 * s, 0, 22.73);
    frame.box(iron, 0, 1.53, 0, 1.34, 3.08, 0.115, "steel");
    frame.box("#50585b", 0, 1.48, 0.08, 1.17, 2.81, 0.065, "glass");
    frame.box(iron, 0, 2.51, 0.13, 1.34, 0.07, 0.07, "steel");
    for (const y of [0.72, 1.58])
      frame.box(iron, 0, y, 0.13, 1.34, 0.054, 0.06, "steel");
    frame.solid(-s * 0.34, 1.5, 0, 2.08, 3, 0.12);
    // Scissor-grill collapsible gate frame with crisp dark diamond lattice beside glazed entrance door.
    frame.box("#1e2024", -s * 0.99, 0.035, 0.036, 0.64, 0.042, 0.068, "steel");
    frame.box("#1e2024", -s * 0.99, 2.91, 0.036, 0.64, 0.042, 0.068, "steel");
    frame.box("#26292e", -s * 0.7, 1.47, 0.036, 0.044, 2.88, 0.056, "steel");
    frame.box("#50555c", -s * 0.73, 1.12, 0.062, 0.032, 0.16, 0.022, "steel");
    for (let i = 0; i < 6; i++) {
      const px = -s * (0.74 + i * 0.095);
      frame.box("#252125", px, 1.47, 0.036, 0.024, 2.86, 0.034, "steel");
      for (const cy of [0.65, 1.48, 2.3])
        for (const a of [-1, 1])
          frame.box(
            "#1c1d21",
            px,
            cy,
            0.042,
            0.018,
            0.42,
            0.018,
            "steel",
            0,
            0,
            a * 0.62,
          );
    }
  }
  k.box("#312726", 0, 3.08, 22.76, 7.14, 0.21, 0.18, "steel");
  // Subtle dome/bullet CCTV cameras under entrance lintel above main gate (matching entry ref).
  for (const cx of [-0.95, 0.95]) {
    k.box("#dcdad4", cx, 2.96, 22.84, 0.08, 0.075, 0.09, "steel");
    k.pole("#26282c", cx, 2.93, 22.89, 0.055, 0.09, "steel", 0, pi / 2 + 0.35);
  }
  // Black granite inauguration plaque with thin brass border bolted flush to right pier.
  k.box("#c9a24b", 4.5, 1.6, 24.25, 0.48, 0.66, 0.028, "steel");
  k.box("#18191d", 4.5, 1.6, 24.269, 0.42, 0.6, 0.018, "tile");
  k.box("#c9a24b", 4.5, 1.81, 24.282, 0.28, 0.022, 0.006, "steel");
  k.box("#c9a24b", 4.5, 1.69, 24.282, 0.34, 0.014, 0.006, "steel");
  k.box("#c9a24b", 4.5, 1.59, 24.282, 0.3, 0.014, 0.006, "steel");
  k.box("#c9a24b", 4.5, 1.49, 24.282, 0.22, 0.014, 0.006, "steel");
  for (const dx of [-0.215, 0.215])
    for (const dy of [-0.305, 0.305])
      k.pole("#c9a24b", 4.5 + dx, 1.6 + dy, 24.272, 0.018, 0.016, "steel", 0, pi / 2);
  // Three tricolor painted flower pots seated flush on pavement beside portico steps.
  for (let i = 0; i < 3; i++) {
    const pot = k.local(4.25 + i * 0.68, roadY, 24.88);
    pot.pole("#383632", 0, 0.011, 0, 0.29, 0.022, "trim");
    pot.pole("#1f7a3a", 0, 0.082, 0, 0.27, 0.125, "paint");
    pot.pole("#f0eee8", 0, 0.207, 0, 0.305, 0.125, "paint");
    pot.pole("#e87722", 0, 0.332, 0, 0.34, 0.125, "paint");
    pot.pole("#e06d1a", 0, 0.39, 0, 0.372, 0.04, "paint");
    pot.pole("#3e2c20", 0, 0.398, 0, 0.315, 0.022, "earth");
    for (let t = 0; t < 5; t++) {
      const a = t * 1.26 + i * 0.7;
      pot.leaf(
        t % 2 ? "#5e8328" : "#3f6520",
        Math.cos(a) * 0.065,
        0.52 + (t % 2) * 0.055,
        Math.sin(a) * 0.065,
        0.21,
        0.15,
        0.23,
        a,
        0.25,
      );
    }
  }
  // Small pale-pink/beige metal utility/hose box recessed into the front plinth.
  k.box("#e3cfc8", 8.85, -0.64, 23.06, 0.58, 0.72, 0.14, "steel");
  k.box("#b9a39c", 8.85, -0.64, 23.132, 0.5, 0.64, 0.02, "steel");
  k.box("#e3cfc8", 8.85, -0.64, 23.144, 0.46, 0.6, 0.014, "steel");
  k.box("#5a5d62", 9.02, -0.64, 23.162, 0.032, 0.11, 0.03, "steel");
}
function bench(k: Kit) {
  for (const s of [-1, 1]) {
    // Grounded rubber foot pads + steel leg stanchion flush on Kota floor (y = 0).
    k.box("#222426", s * 0.7, 0.012, 0, 0.095, 0.024, 0.5, "steel");
    k.box("#55595e", s * 0.7, 0.215, 0, 0.055, 0.41, 0.44, "steel");
    // Closed tubular armrest loop tied back cleanly into the under-seat beam.
    k.box("#7e848a", s * 0.91, 0.54, 0, 0.038, 0.038, 0.46, "steel");
    k.box("#7e848a", s * 0.91, 0.46, 0.21, 0.036, 0.16, 0.036, "steel");
    k.box("#7e848a", s * 0.91, 0.46, -0.21, 0.036, 0.16, 0.036, "steel");
    k.box("#55595e", s * 0.91, 0.38, 0, 0.038, 0.042, 0.46, "steel");
  }
  // Heavy central beam + lower foot stretcher bar.
  k.box("#42464a", 0, 0.38, 0, 1.84, 0.06, 0.08, "steel");
  k.box("#34383c", 0, 0.16, -0.02, 1.4, 0.028, 0.032, "steel");
  for (const i of [-1, 0, 1]) {
    const x = i * 0.6;
    // Contoured stainless seat pan with front bullnose roll & cushion inlay.
    k.box("#b8bec4", x, 0.43, 0.04, 0.52, 0.04, 0.44, "steel");
    k.pole("#a6adb4", x, 0.43, 0.26, 0.036, 0.52, "steel", 0, 0, pi / 2);
    k.box("#3a3e42", x, 0.453, 0.04, 0.42, 0.01, 0.28, "steel");
    // Angled backrest pan with cushion inlay.
    k.box("#b8bec4", x, 0.65, -0.2, 0.52, 0.38, 0.04, "steel", 0, -0.14);
    k.box("#3a3e42", x, 0.65, -0.175, 0.42, 0.26, 0.01, "steel", 0, -0.14);
  }
}
function corridorPoster(k: Kit, bg: string, frameColor: string) {
  // Subtle framed corridor notice/poster panel (matte colored backing + crisp aluminum/wood frame).
  k.box(frameColor, 0, 1.66, 0.016, 1.08, 0.78, 0.032, "wood");
  k.box(bg, 0, 1.66, 0.034, 0.98, 0.68, 0.008, "paint");
  k.box("#f2efe6", 0, 1.66, 0.04, 0.86, 0.56, 0.004, "paint");
  k.box(bg, 0, 1.84, 0.044, 0.72, 0.085, 0.002, "paint");
  for (const ly of [1.72, 1.64, 1.56, 1.48])
    k.box("#687076", 0, ly, 0.044, 0.68, 0.018, 0.002, "paint");
  for (const s of [-1, 1]) {
    k.box(frameColor, s * 0.52, 1.66, 0.03, 0.042, 0.78, 0.044, "wood");
    k.box(frameColor, 0, 1.66 + s * 0.37, 0.03, 1.08, 0.042, 0.044, "wood");
  }
}
function doorPinboard(k: Kit) {
  // Compact green felt pinboard framed in brushed silver aluminum beside classroom/lab doorway.
  k.box("#b9bfc2", 0, 1.56, 0.015, 0.68, 0.56, 0.03, "steel");
  k.box("#183c25", 0, 1.56, 0.031, 0.62, 0.5, 0.008, "paint");
  k.box("#245d39", 0, 1.56, 0.036, 0.59, 0.47, 0.006, "paint");
  for (const s of [-1, 1]) {
    k.box("#cfd4d6", s * 0.325, 1.56, 0.028, 0.032, 0.56, 0.04, "steel");
    k.box("#cfd4d6", 0, 1.56 + s * 0.265, 0.028, 0.68, 0.032, 0.04, "steel");
  }
  for (const [x, y, col, pin] of [
    [-0.13, 1.58, "#f2efe6", "#b82c24"],
    [0.14, 1.54, "#f5e9c2", "#26589c"],
  ] as const) {
    k.box(col, x, y, 0.042, 0.21, 0.27, 0.004, "paint");
    k.box("#495056", x, y + 0.08, 0.045, 0.15, 0.012, 0.002, "paint");
    k.box("#7d848a", x, y + 0.02, 0.045, 0.16, 0.006, 0.002, "paint");
    k.pole(pin, x, y + 0.115, 0.046, 0.014, 0.01, "paint", 0, pi / 2);
  }
}
function doubleExtinguisher(k: Kit) {
  // Twin red wall-mounted ABC fire extinguishers on steel rail brackets (no collider).
  k.box("#2e3034", 0, 0.78, 0.016, 0.48, 0.04, 0.032, "steel");
  k.box("#2e3034", 0, 0.455, 0.055, 0.48, 0.024, 0.12, "steel");
  for (const s of [-1, 1]) {
    const cx = s * 0.13;
    k.pole("#b82420", cx, 0.71, 0.098, 0.155, 0.49, "paint");
    k.pole(iron, cx, 0.985, 0.098, 0.066, 0.082, "steel");
    k.pole("#26272b", cx + s * 0.065, 0.955, 0.11, 0.02, 0.14, "steel", 0, 0.25);
    k.box("#f0eee8", cx, 0.73, 0.177, 0.098, 0.18, 0.008, "paint");
    k.box("#24262a", cx, 0.78, 0.182, 0.072, 0.024, 0.002, "paint");
    k.pole("#c99d42", cx, 0.985, 0.138, 0.026, 0.014, "steel", 0, pi / 2);
  }
}
function noticeBoard(k: Kit) {
  // Brushed aluminum framed green felt notice board mounted flush on wall (z = 0).
  k.box("#b9bfc2", 0, 1.62, 0.018, 1.48, 0.98, 0.036, "steel");
  k.box("#183c25", 0, 1.62, 0.038, 1.4, 0.9, 0.01, "paint");
  k.box("#245d39", 0, 1.62, 0.044, 1.37, 0.87, 0.008, "paint");
  // Crisp outer perimeter bevel rails projecting forward of felt.
  for (const s of [-1, 1]) {
    k.box("#cfd4d6", s * 0.72, 1.62, 0.034, 0.042, 0.98, 0.048, "steel");
    k.box("#cfd4d6", 0, 1.62 + s * 0.47, 0.034, 1.48, 0.042, 0.048, "steel");
  }
  k.box("#c2c8cc", 0, 1.12, 0.06, 1.42, 0.022, 0.056, "steel");
  // Pinned paper notices with heading bars and colored push-pins (clean Z separation).
  const sheets: [number, number, number, number, string, string][] = [
    [-0.4, 1.72, 0.28, 0.36, "#f2efe6", "#b82c24"],
    [-0.04, 1.7, 0.32, 0.4, "#f5e9c2", "#26589c"],
    [0.37, 1.73, 0.3, 0.34, "#eaeef2", "#c99d42"],
    [-0.22, 1.36, 0.34, 0.24, "#f2efe6", "#b82c24"],
  ];
  for (const [x, y, w, h, col, pin] of sheets) {
    k.box(col, x, y, 0.051, w, h, 0.005, "paint");
    k.box("#495056", x, y + h * 0.28, 0.0545, w * 0.72, 0.016, 0.002, "paint");
    for (const ly of [0.14, 0.04, -0.08])
      k.box("#7d848a", x, y + h * ly, 0.0545, w * 0.78, 0.008, 0.002, "paint");
    k.pole(pin, x, y + h / 2 - 0.032, 0.056, 0.018, 0.012, "paint", 0, pi / 2);
  }
}
function fireStation(k: Kit) {
  // Red vertical fire-hydrant standpipe with floor & soffit collar flanges.
  k.pole("#b82420", -0.24, 1.785, 0.072, 0.092, 3.57, "steel");
  for (const y of [0.015, 3.55])
    k.pole("#7f1916", -0.24, y, 0.072, 0.145, 0.03, "steel");
  for (const y of [0.85, 2.6])
    k.box("#8e1c19", -0.24, y, 0.036, 0.14, 0.055, 0.076, "steel");
  // Angled brass/red landing valve branching off standpipe.
  k.pole("#c99d42", -0.15, 1.08, 0.09, 0.044, 0.18, "steel", 0, 0, pi / 2);
  k.pole("#b82420", -0.07, 1.08, 0.11, 0.14, 0.025, "steel", 0, pi / 2);
  // Subtle recessed red fire-hose-reel wall alcove backing & perimeter trim frame.
  k.box("#5a1210", 0.2, 1.42, 0.012, 0.72, 0.74, 0.024, "steel");
  k.box("#741715", 0.2, 1.42, 0.026, 0.64, 0.66, 0.01, "paint");
  for (const s of [-1, 1]) {
    k.box("#9e1f1c", 0.2 + s * 0.34, 1.42, 0.032, 0.042, 0.74, 0.044, "steel");
    k.box("#9e1f1c", 0.2, 1.42 + s * 0.35, 0.032, 0.72, 0.042, 0.044, "steel");
  }
  k.box("#4a0e0d", 0.2, 1.075, 0.048, 0.72, 0.018, 0.056, "steel");
  // Circular red fire hose reel with wall-mount bracket.
  k.box("#7f1916", 0.2, 1.42, 0.026, 0.16, 0.22, 0.052, "steel");
  k.pole("#c02622", 0.2, 1.42, 0.105, 0.56, 0.13, "steel", 0, pi / 2);
  k.pole("#e6e4e0", 0.2, 1.42, 0.175, 0.15, 0.022, "steel", 0, pi / 2);
  // Wall-mounted ABC fire extinguisher on steel bracket + nozzle & label.
  k.box("#2e3034", 0.2, 0.455, 0.055, 0.18, 0.024, 0.12, "steel");
  k.box("#2e3034", 0.2, 0.78, 0.022, 0.16, 0.04, 0.044, "steel");
  k.pole("#b82420", 0.2, 0.71, 0.098, 0.16, 0.49, "paint");
  k.pole(iron, 0.2, 0.99, 0.098, 0.068, 0.085, "steel");
  k.pole("#26272b", 0.27, 0.96, 0.11, 0.02, 0.14, "steel", 0, 0.25);
  k.box("#f0eee8", 0.2, 0.73, 0.178, 0.1, 0.18, 0.008, "paint");
}
function waterCooler(k: Kit) {
  // Dark rubber leveling plinth flush on floor (y = 0).
  k.box("#2c2e32", 0, 0.02, 0, 0.58, 0.04, 0.44, "steel");
  // White freestanding dual-tap steel water cooler with stainless top deck.
  k.box("#eceee9", 0, 0.44, 0, 0.62, 0.8, 0.48, "steel");
  k.box("#b8c0c6", 0, 0.865, 0, 0.64, 0.055, 0.5, "steel");
  // Front drip tray + slotted stainless grating + lower cooling louvers.
  k.box("#40454a", 0, 0.6, 0.246, 0.46, 0.04, 0.08, "steel");
  k.box("#aeb6bc", 0, 0.624, 0.246, 0.42, 0.01, 0.062, "steel");
  for (let i = 0; i < 4; i++)
    k.box("#c2c6c8", 0, 0.16 + i * 0.045, 0.244, 0.44, 0.012, 0.012, "steel");
  for (const s of [-1, 1]) {
    k.pole("#d0d6dc", s * 0.14, 0.74, 0.27, 0.028, 0.08, "steel", 0, pi / 2);
    k.pole("#c2c8cc", s * 0.14, 0.715, 0.296, 0.018, 0.042, "steel");
    k.pole(s === -1 ? "#2466b0" : "#b83028", s * 0.14, 0.79, 0.244, 0.02, 0.008, "paint", 0, pi / 2);
  }
  // Vertical PVC drain pipe & mounting spine connecting cooler rear to 3-stage RO filter.
  k.pole("#d8dcd8", -0.24, 0.32, -0.22, 0.032, 0.64, "paint");
  for (const s of [-1, 1])
    k.box("#8a9096", s * 0.18, 1.05, -0.215, 0.036, 0.44, 0.03, "steel");
  // Blue 3-stage RO filter mounted above/behind cooler with top manifold & socket box.
  k.box("#e4e6e2", 0, 1.24, -0.18, 0.54, 0.42, 0.072, "paint");
  k.box("#ecebe6", 0.36, 1.18, -0.205, 0.095, 0.11, 0.028, "paint");
  k.box("#2c3034", 0.36, 1.18, -0.189, 0.036, 0.032, 0.008, "steel");
  k.box("#dfe4e8", 0, 1.385, -0.1, 0.4, 0.026, 0.032, "paint");
  for (const i of [-1, 0, 1]) {
    k.pole("#1e5a9e", i * 0.15, 1.19, -0.1, 0.11, 0.31, "paint");
    k.pole("#163f6f", i * 0.15, 1.36, -0.1, 0.122, 0.048, "paint");
  }
  k.pole("#2b72bd", 0.15, 0.96, -0.12, 0.02, 0.175, "paint");
}
function electricalRun(k: Kit, length: number, dropXs?: number[]) {
  // Exposed white PVC electrical conduit along upper wall (flush at z = 0).
  k.box("#e8e6e0", 0, 3.18, 0.016, length, 0.028, 0.028, "paint");
  for (const x of dropXs ?? [-length * 0.34, length * 0.34]) {
    k.box("#e8e6e0", x, 2.38, 0.016, 0.026, 1.56, 0.028, "paint");
    k.box("#7d8388", x, 1.62, 0.04, 0.42, 0.56, 0.08, "steel");
    k.box("#5a6066", x, 1.62, 0.083, 0.36, 0.48, 0.012, "steel");
    k.box("#d9b024", x, 1.72, 0.092, 0.11, 0.075, 0.006, "paint");
  }
}
function bastion(k: Kit, tall: boolean) {
  wall(k, sand, 0, 5.1, 0, 9, 12.98, 8);
  for (const j of [1, 2]) {
    k.box(ivory, 0, j * H, 4.045, 9.1, 0.43, 0.09);
    k.box(ivory, 0, j * H, -4.045, 9.1, 0.43, 0.09);
    k.box(blue, 1.66, j * H + 1.82, 4.06, 3.35, 2.9, 0.16);
    windowBay(k.local(1.66, j * H + 1.8, 4.15), 2.34, 1.94);
  }
  for (const s of [-1, 1])
    windowBay(k.local(-2.28 + s * 1.01, 1.8, 4.04), 1.24, 1.58);
  door(k.local(1.65, 0, 4.05), "");
  k.box(ivory, 1.65, 3, 4.8, 3.7, 0.22, 1.9);
  wall(k, base, 1.65, roadY / 2, 4.65, 3.55, -roadY, 1.3);
  steps(k.local(1.65, 0, 5.3), 3.55);
  for (const s of [-1, 1]) {
    k.box(ivory, s * 3.8, 12.9, 3.75, 0.42, 2.9, 0.42);
    k.box(ivory, s * 4.3, 9.7, 0, 0.4, 2.1, 8);
  }
  k.box(ivory, 0, 14.18, 3.75, 8, 0.42, 0.42);
  if (tall) {
    k.box(sand, 0, 13.18, -0.85, 6.6, 3.2, 5.35);
    k.box(ivory, 0, 14.85, -0.85, 7, 0.22, 5.8);
    for (const s of [-1, 1]) k.pole(iron, s * 0.28, 13.5, 1.99, 0.044, 4.3);
    for (let i = 0; i < 14; i++)
      k.box(iron, 0, 11.6 + i * 0.3, 1.99, 0.6, 0.035, 0.035, "steel");
  }
}
export function academic(k: Kit) {
  wall(k, base, 0, -0.712, 0, 78, 1.33, 46);
  portico(k);
  k.box("#a96554", 0, -0.021, 0, 52, 0.042, 19, "paver");
  for (const s of [-1, 1]) {
    k.box(iron, 0, 0.006, s * 9.12, 51, 0.012, 0.16, "steel");
    k.box(iron, s * 25.65, 0.006, 0, 0.16, 0.012, 18.25, "steel");
    const wing = k.local(0, 0, s * 9.5, s === 1 ? 0 : pi);
    const side = k.local(s * 26, 0, 0, (s * pi) / 2);
    for (const i of [-1, 1]) {
      // Wings have a central passage and two independent corner stair voids.
      const cut = s === 1 && i === 1 ? 8.5 : 4;
      wall(
        wing,
        sand,
        (i * (cut + 24.9)) / 2,
        5.54,
        8.87,
        24.9 - cut,
        11.08,
        8.74,
      );
      wall(wing, sand, i * 34, 5.54, 8.85, 9.76, 11.08, 8.7);
      facade(
        wing.local(i * 16.5, 0, 13.5),
        17,
        5,
        burgundy,
      );
      facade(wing.local(i * 29.74, 0, 13.5), 1.48, 1);
      // Steel-blue stair glazing and white bands, facing the lane.
      const landing = wing.local(i * 27, 0, 13.5);
      landing.box(blue, 0, 5.5, -0.09, 3.9, 11.25, 0.16);
      for (let j = 0; j < 3; j++) {
        landing.box(ivory, 0, j * H, 0.04, 4.02, 0.23, 0.35);
        const lb = landing.local(0, j * H + 1.89, 0);
        windowBay(lb, 2.5, 2.29);
        stairCurtainMullions(lb, 2.5, 2.29, 3, 4, 0.125);
      }
      bastion(wing.local(i * 35, 0, 12), s === 1 && i === 1);
      wing.solar(i * 17.5, 12.09, 6.9, 10.5, 23, pi / 2);
    }
    facade(side.local(0, 0, 13), 32, 10);
    wall(side, sand, 0, 5.55, 8.64, 28, 11.1, 8.25);
    side.solar(0, 12.09, 6.5, 17.5, 10);
    if (s === -1) wing.box(sand, 0, 7.44, 9, 8, 7.35, 9);
    else {
      for (const j of [1, 2])
        wall(wing, slate, 0, H * j - 0.1, 9, 8, 0.2, 9, "tile");
      wing.solid(0, 7.5, 13.68, 8, 7.5, 0.2);
    }
    wing.box(ivory, 0, 11.64, 6.75, 78, 0.84, 13.5);
    side.box(ivory, 0, 11.64, 6.5, 19, 0.84, 13);
    // White rooftop pergola beams framing open sky along upper terrace perimeter.
    for (const px of [-5.2, 5.2]) {
      for (const pz of [5.2, 12.6])
        wing.box("#f0eee8", px, 12.88, pz, 0.22, 1.56, 0.22, "plaster");
      wing.box("#f0eee8", px, 13.68, 8.9, 0.22, 0.2, 7.62, "plaster");
    }
    for (let rz = 5.5; rz <= 12.3; rz += 1.13)
      wing.box("#f4f2ec", 0, 13.84, rz, 10.9, 0.16, 0.14, "plaster");
    for (const sideX of [-1, 1]) {
      wing.box("#f0eee8", sideX * 16.5, 12.42, 12.55, 17.2, 0.16, 0.14, "plaster");
      wing.box("#f0eee8", sideX * 16.5, 12.42, 13.15, 17.2, 0.16, 0.14, "plaster");
    }
    for (let j = 0; j < 3; j++) {
      const y = j * H,
        key = j === 0 ? "G" : String(j);
      const f = wing.local(0, y, 0),
        g = side.local(0, y, 0);
      wall(f, slate, 0, -0.09, 2.25, 61, 0.18, 4.5, "tile");
      wall(g, slate, 0, -0.09, 2.25, 19, 0.18, 4.5, "tile");
      // Flush Kota expansion divider strips + longitudinal corridor border reveal.
      for (let ex = -28; ex <= 28; ex += 4)
        f.box(strip, ex, 0.003, 2.25, 0.034, 0.006, 4.44, "steel");
      for (const lz of [0.56, 4.24])
        f.box(strip, 0, 0.003, lz, 60.8, 0.006, 0.032, "steel");
      for (let ex = -8; ex <= 8; ex += 4)
        g.box(strip, ex, 0.003, 2.25, 0.034, 0.006, 4.44, "steel");
      // Exposed plastered RC drop beams.
      for (let bx = -28; bx <= 28; bx += 4)
        f.box(ivory, bx, 3.47, 2.28, 0.26, 0.2, 4.26, "plaster");
      for (let bx = -8; bx <= 8; bx += 4)
        g.box(ivory, bx, 3.47, 2.28, 0.26, 0.2, 4.26, "plaster");
      // Subtle ceiling-to-wall soffit shadow fillet along both corridor slab edges.
      f.box("#b8b3aa", 0, 3.555, 4.46, 60.8, 0.03, 0.036, "trim");
      f.box("#b8b3aa", 0, 3.555, 0.34, 60.8, 0.03, 0.036, "trim");
      g.box("#b8b3aa", 0, 3.555, 4.46, 18.8, 0.03, 0.036, "trim");
      g.box("#b8b3aa", 0, 3.555, 0.34, 18.8, 0.03, 0.036, "trim");
      if (j) {
        wall(f, ivory, 0, 0.47, 0.14, 12, 0.94, 0.28);
        wall(g, ivory, 0, 0.47, 0.14, 19, 0.94, 0.28);
        // Parapet stone coping caps + damp inner Kota skirting.
        f.box("#c8c4bc", 0, 0.965, 0.14, 12.04, 0.05, 0.34, "trim");
        g.box("#c8c4bc", 0, 0.965, 0.14, 19.04, 0.05, 0.34, "trim");
        f.box(damp, 0, 0.048, 0.292, 11.96, 0.096, 0.024, "tile");
        f.box(skirting, 0, 0.126, 0.292, 11.96, 0.06, 0.022, "tile");
        g.box(damp, 0, 0.048, 0.292, 18.96, 0.096, 0.024, "tile");
        g.box(skirting, 0, 0.126, 0.292, 18.96, 0.06, 0.022, "tile");
      }
      // Short ends are open galleries; long elevations have recessed cream window bays.
      for (const sideX of [-1, 1]) {
        const sx = sideX * 16;
        f.box(damp, sx, 0.048, 0.366, 20, 0.096, 0.024, "tile");
        f.box(skirting, sx, 0.126, 0.366, 20, 0.06, 0.02, "tile");
        f.box(dado, sx, 0.64, 0.358, 20, 0.94, 0.012, "paint");
        f.box(dadoRail, sx, 1.12, 0.366, 20, 0.036, 0.022, "trim");
      }
      for (let i = -6; i <= 6; i++) {
        if (Math.abs(i) <= 1) continue;
        const b = f.local(i * 4, 0, 0);
        windowBay(b.local(0, 1.75, 0.08, pi), 1.58, 1.38);
        b.box(ivory, -2, 1.84, -0.23, 0.46, 3.77, 0.92);
      }
      f.box(ivory, 0, 3.45, 0.17, 12, 0.44, 0.42);
      g.box(ivory, 0, 3.46, 0.17, 19, 0.44, 0.42);
      for (let i = -2; i <= 2; i++) {
        g.box(ivory, i * 4, 1.85, 0.16, 0.42, 3.7, 0.48);
        g.box(damp, i * 4, 0.048, 0.16, 0.44, 0.096, 0.5, "tile");
        g.box(skirting, i * 4, 0.126, 0.16, 0.435, 0.06, 0.495, "tile");
      }
      const sideRooms = rooms[key + (s === 1 ? "D" : "B")] ?? [];
      roomsAlong(
        g.local(0, 0, 4.47, pi),
        18,
        s === 1 ? [...sideRooms].reverse() : sideRooms,
      );
      for (const i of [-1, 1]) {
        const cut = s === 1 && i === 1 ? 8.5 : 4;
        const arr =
          s === 1
            ? (rooms[key + (i === 1 ? "FrontRight" : "FrontLeft")] ?? [])
            : (rooms[key + "C"] ?? []);
        const part =
          s === 1
            ? arr
            : i === 1
              ? arr.slice(0, Math.ceil(arr.length / 2))
              : arr.slice(Math.ceil(arr.length / 2));
        roomsAlong(
          f.local((i * (25 + cut)) / 2, 0, 4.47, pi),
          25 - cut,
          s === 1 && i === 1 ? [...part].reverse() : part,
        );
      }
      if (j && s === -1) wall(f, sand, 0, 1.8, 4.55, 8, 3.6, 0.22);
    }
    for (const sideX of [-1, 1])
      wall(wing, "#c8bba6", sideX * 16, 5.605, 0.22, 20, 11.25, 0.27);
    for (let i = -2; i <= 2; i++)
      side.solid(i * 4, 5.55, 0.16, 0.42, 11.1, 0.48);
    for (const i of [-1, 1]) {
      wall(wing, ivory, i * 4.24, 5.57, 0.12, 0.55, 11.14, 0.66);
      wall(wing, ivory, i * 3.7, 1.8, 11.9, 0.58, 3.6, 0.58);
      wing.box("#fff0d7", i * 2, 3.49, 7, 0.12, 0.08, 2.1, "light");
    }
    wall(wing, slate, 0, -0.1, 9, 8, 0.2, 9, "tile");
    if (s === 1)
      for (const bz of [5.4, 8.6, 11.8])
        wing.box(ivory, 0, 3.47, bz, 7.9, 0.19, 0.26, "plaster");
    if (s < 0) steps(wing.local(0, 0, 13.5), 7.2);
    for (let j = 0; j < 3; j++)
      wing.box(
        "#625f59",
        0,
        roadY + 0.007,
        17.3 + j * 0.135,
        78,
        0.035,
        0.065,
        "steel",
      );
  }
  for (const [x, z, a] of stairs) {
    const sk = k.local(x, 0, z, a);
    staircase(sk);
    for (const floor of [0, 1]) {
      fireStation(sk.local(-2.0, floor * H + H / 2, 4.35, pi / 2));
      doubleExtinguisher(sk.local(1.98, floor * H + H / 2, 4.65, -pi / 2));
    }
  }
  // Water coolers + blue 3-stage RO filters tucked under main stairwell landings
  for (const [x, z, a] of stairs.slice(0, 2))
    waterCooler(k.local(x, 0, z, a).local(1.26, 0, 0.88, pi));
  // Ground-floor main corridor benches, notice boards, fire stations and bundled PVC conduits
  welcomeMat(k.local(0, 0, 21.95), 2.2, 0.96);
  for (const s of [-1, 1]) {
    const wf = k.local(0, 0, s * 9.5, s === 1 ? 0 : pi);
    const sf = k.local(s * 26, 0, 0, (s * pi) / 2);
    for (const i of s === 1 ? [-4, -2, 3, 5] : [-4, 4])
      bench(wf.local(i * 4, 0, 0.66));
    noticeBoard(wf.local(-14, 0, 0.355));
    noticeBoard(wf.local(14, 0, 0.355));
    // Framed royal Buddha inspirational poster in the main ground-floor corridor lobby
    if (s === 1) {
      const pf = wf.local(0, 1.95, 0.36);
      pf.box("#4a2d1b", 0, 0, 0, 2.74, 0.88, 0.055, "wood");
      pf.box(brass, 0, 0, 0.018, 2.64, 0.78, 0.036, "steel");
      pf.sign("BUDDHA_POSTER", 0, 0, 0.042, 2.52, 0.68, 0, "#f5e6c4", "#241926");
      pf.box("#ffe0a5", 0, 0.50, 0.09, 0.84, 0.03, 0.06, "light");
    }
    fireStation(wf.local(-6.5, 0, 0.355));
    if (s === 1) fireStation(wf.local(10.6, 0, 0.355));
    electricalRun(wf.local(-16, 0, 0.355), 16);
    electricalRun(wf.local(16, 0, 0.355), 16);
    // Open side gallery: mount conduit flush on beam face, drops/DBs on solid columns.
    electricalRun(sf.local(0, 0, 0.38), 16, [-4, 4]);
    // Subtle framed corridor notice/poster panels & sparse CCTV domes on 1st & 2nd floor wing corridors.
    for (const j of [1, 2]) {
      const uf = k.local(0, j * H, s * 9.5, s === 1 ? 0 : pi);
      const ug = k.local(s * 26, j * H, 0, (s * pi) / 2);
      corridorPoster(uf.local(-14, 0, 0.355), s === 1 ? "#24476e" : "#5a2831", "#5c3d28");
      corridorPoster(uf.local(14, 0, 0.355), s === 1 ? "#1f4d36" : "#3a4552", "#aeb4ba");
      cctvDome(uf.local(-14, 0, 2.25));
      cctvDome(uf.local(14, 0, 2.25));
      cctvDome(ug.local(2, 0, 2.25));
    }
  }
  // S1 — preserve the existing portfolio's crest, terracotta and canopy composition.
  for (const x of [-6.1, 6.1]) {
    wall(k, "#6e2933", x, 6.1, 23.53, 3.8, 12.2, 1.42);
    k.box(ivory, x, 5.9, 24.3, 2.62, 11.8, 0.19);
    k.box("#728fa5", x, 6, 24.39, 2.09, 10.8, 0.09, "glass");
    for (const mx of [-0.52, 0, 0.52])
      k.box("#1c1f22", x + mx, 6, 24.455, 0.032, 10.82, 0.038, "steel");
    for (let i = 0; i < 8; i++)
      k.box("#1c1f22", x, 1.3 + i * 1.36, 24.45, 2.12, 0.052, 0.04, "steel");
    k.box("#85817a", x, 0.06, 23.63, 3.92, 0.12, 1.66, "trim");
    k.box("#6d6962", x, -0.02, 23.65, 3.96, 0.04, 1.7, "trim");
    wall(k, ivory, x, 1.01, 28, 0.59, 4.72, 0.59);
    // Articulated base collar and capital necking grounding twin slender columns.
    k.box("#c8c1b3", x, roadY + 0.25, 28, 0.64, 0.08, 0.64, "trim");
    k.box("#e3ddd0", x, 3.24, 28, 0.68, 0.13, 0.68, "trim");
    k.box("#c6bfb1", x, 3.16, 28, 0.63, 0.04, 0.63, "trim");
    k.box("#7b7872", x, roadY + 0.08, 28, 0.72, 0.16, 0.72, "trim");
    k.box("#5f5d58", x, roadY + 0.185, 28, 0.66, 0.05, 0.66, "trim");
  }
  for (const s of [-1, 1]) {
    k.box("#6e6b65", s * 19.25, roadY + 0.055, 23.56, 22.5, 0.11, 0.22, "trim");
    k.box("#c8c3ba", s * 19.25, 0.54, 23.56, 22.5, 0.08, 0.18, "trim");
  }
  for (let j = -1; j <= 1; j++) {
    const b = k.local(j * 2.53, 7.67, 23.35);
    b.box("#607f97", 0, 0, 0, 2.41, 7.42, 0.2, "glass");
    b.box(ivory, -1.24, 0, 0.04, 0.14, 7.5, 0.36);
    for (let i = -2; i <= 2; i++)
      b.box("#415363", 0, i * 1.25, 0.12, 2.42, 0.054, 0.06, "steel");
  }
  k.box("#692731", 0, 12, 23.9, 16.3, 2.23, 0.95);
  k.box(ivory, 0, 13.19, 23.9, 16.6, 0.16, 1.24);
  k.box("#7b756d", 0, 13.095, 24.49, 16.52, 0.025, 0.05, "trim");
  k.box("#6e2933", 0, 3.91, 26.37, 13.35, 1.08, 6.66);
  k.box("#ede7d8", 0, 4.51, 26.37, 13.52, 0.14, 6.84);
  k.box("#7b756d", 0, 4.43, 29.75, 13.48, 0.022, 0.05, "trim");
  k.box(ivory, 0, 3.35, 26.37, 13.18, 0.09, 6.51);
  for (let i = -2; i <= 2; i++)
    k.box("#ffe0a5", i * 2.35, 3.28, 28, 0.36, 0.04, 0.36, "light");
  // Lift, biometric terminals and folding rear grille
  wall(k, "#bab1a0", -3.42, 5.55, 17.45, 1.14, 11.1, 3);
  for (let j = 0; j < 3; j++) {
    const fy = j * H;
    // Recessed brushed-stainless elevator door alcove, side jamb returns & header soffit.
    k.box("#202326", -2.885, fy + 1.15, 17.45, 0.08, 2.38, 2.34, "steel");
    k.box("#a6acb2", -2.81, fy + 1.15, 16.3, 0.22, 2.38, 0.08, "steel");
    k.box("#a6acb2", -2.81, fy + 1.15, 18.6, 0.22, 2.38, 0.08, "steel");
    k.box("#a6acb2", -2.81, fy + 2.32, 17.45, 0.22, 0.08, 2.38, "steel");
    k.box("#62676d", -2.825, fy + 0.012, 17.45, 0.14, 0.024, 2.22, "steel");
    k.box("#1d2023", -2.84, fy + 1.14, 17.45, 0.04, 2.28, 0.026, "steel");
    for (const i of [-1, 1]) {
      k.box(
        "#b4bac0",
        -2.855,
        fy + 1.14,
        17.45 + i * 0.53,
        0.04,
        2.28,
        1.04,
        "steel",
      );
      k.box("#7e848a", -2.833, fy + 0.11, 17.45 + i * 0.53, 0.01, 0.18, 1.0, "steel");
    }
    // Overhead floor-number indicator transom & vertical stainless call-button panel.
    k.box("#222528", -2.76, fy + 2.52, 17.45, 0.045, 0.22, 0.56, "steel");
    k.box("#f5a623", -2.735, fy + 2.52, 17.45, 0.01, 0.09, 0.14, "light");
    k.box("#aeb4ba", -2.815, fy + 1.18, 18.78, 0.036, 0.44, 0.13, "steel");
    k.box("#26292e", -2.793, fy + 1.18, 18.78, 0.01, 0.34, 0.075, "steel");
    k.pole("#34d399", -2.785, fy + 1.245, 18.78, 0.028, 0.012, "light", 0, 0, pi / 2);
    k.pole("#f5a623", -2.785, fy + 1.125, 18.78, 0.028, 0.012, "light", 0, 0, pi / 2);
  }
  for (let i = 0; i < 3; i++) {
    const bz = 16.7 + i * 0.55;
    k.box("#aeb4ba", 4.025, 1.28, bz, 0.016, 0.35, 0.24, "steel");
    k.box(iron, 3.94, 1.28, bz, 0.18, 0.31, 0.21, "steel");
    k.box("#5ec8ff", 3.848, 1.35, bz, 0.008, 0.085, 0.13, "light");
    k.box("#2c3034", 3.848, 1.22, bz, 0.008, 0.09, 0.12, "steel");
    k.box("#34d399", 3.845, 1.17, bz, 0.008, 0.018, 0.042, "light");
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 7; j++)
      for (const a of [-1, 1])
        k.box(
          "#4d5255",
          s * (2.66 + j * 0.14),
          1.48,
          -22.6,
          0.028,
          2.94,
          0.032,
          "steel",
          0,
          0,
          a * 0.119,
        );
}
