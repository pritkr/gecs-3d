import { site } from "./kit";
import { roadY } from "./levels";
import type { Plan } from "./plan";

function entry(
  h: (typeof site)[keyof typeof site],
  yaw: number,
  x: number,
  z: number,
  w: number,
  d: number,
  kind: string,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { kind, yaw, x: h.x + x * c + z * s, z: h.z + z * c - x * s, w, d };
}
export const entries = [
  ...[site.hostel1, site.hostel2].map((h, i) =>
    entry(h, h.yaw - Math.PI / 2, 0, 19, 36, 8, "boys" + i),
  ),
  entry(site.hostel3, site.hostel3.yaw, 0, 20, 48, 8, "girls"),
  ...[site.staff1, site.staff2].map((h, i) =>
    entry(h, h.yaw, 7.45, 7.62, 14.9, 12, i ? "staff" : "faculty"),
  ),
  entry(
    site.auditorium,
    site.auditorium.yaw - Math.PI / 2,
    0,
    (3.35 * 28) / 15,
    10.8,
    (10.05 * 28) / 15,
    "hall",
  ),
  entry(
    site.annex,
    Math.PI / 2,
    (-4.1 * 44) / 18,
    1.95 * 2.2,
    (12.5 * 44) / 18,
    6.05 * 2.2,
    "lab",
  ),
];
export function approach(i: number, run: number) {
  const { x, z, yaw } = entries[i]!;
  return [
    x + run * Math.sin(yaw),
    roadY,
    z + run * Math.cos(yaw),
    x,
    z,
  ] as const;
}
export function interiors(plan: Plan) {
  for (const e of entries) {
    const { x, z, w, d, yaw, kind } = e,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    const hall = kind === "hall",
      lab = kind === "lab",
      domestic = d === 12;
    const offset = lab ? (2 * 44) / 18 : 0;

    const tone = domestic
      ? "#ede7dc"
      : kind === "girls"
        ? "#dcbba4"
        : "#e0cba4";
    const gap = lab ? 1.9 : domestic ? 1 : 1.5;
    // Only split the selected ground-floor wing. Preserve upper storeys.
    if (!hall && !lab) {
      plan.solids = plan.solids.filter(
        (p) => Math.hypot(p.x - x + (s * d) / 2, p.z - z + (c * d) / 2) > 0.05,
      );
      plan.parts = plan.parts.filter((p) => {
        const u = (p.x - x) * c - (p.z - z) * s,
          v = (p.x - x) * s + (p.z - z) * c;
        if (
          Math.abs(u) < 0.01 &&
          Math.abs(v + d / 2) < 0.01 &&
          p.w >= w - 0.01 &&
          p.d >= d - 0.01
        ) {
          const top = p.y + p.h / 2;
          if (top < roadY + 3.1) return false;
          p.h = top - roadY - 3.1;
          p.y = top - p.h / 2;
        }
        if (v < -0.45 || v > 2.15 || p.y - roadY - p.h / 2 > 2.95) return true;
        return Math.abs(u) > gap + p.w / 2 + 0.12;
      });
    }
    const b = plan.kit(x, roadY, z, yaw);
    function block(
      color: string,
      u: number,
      v: number,
      width: number,
      height: number,
      depth: number,
    ) {
      b.box(color, u, height / 2, v, width, height, depth);
      b.solid(u, height / 2, v, width, height, depth);
    }
    const timber = "#67574a",
      iron = "#282b30";
    b.box("#aa9680", offset, -0.038, -d / 2, w, 0.09, d, "paver");
    b.box(tone, offset, 3.18, -d / 2, w, 0.18, d);
    if (hall || lab) {
      const roof = hall ? 4.65 * 1.4 : 5.18 * 1.45;
      b.box("#c8a47b", offset, (roof + 3.1) / 2, -d / 2, w, roof - 3.1, d);
    }
    block(tone, offset, -d + 0.1, w, 3.1, 0.2);
    for (const side of [-1, 1]) {
      const length = w / 2 + side * offset - gap;
      block(tone, side * (gap + length / 2), -0.1, length, 3.1, 0.2);
      block(tone, offset + side * (w / 2 - 0.1), -d / 2, 0.2, 3.1, d);
      b.box(iron, side * gap, 1.39, 0.02, 0.14, 2.78, 0.32, "steel");
      if (!lab) {
        b.box(
          domestic ? timber : iron,
          side * gap,
          1.15,
          -0.65,
          0.09,
          2.3,
          1.3,
          "steel",
        );
        b.box(
          "#b39258",
          side * (gap - 0.06),
          1,
          -1.1,
          0.05,
          0.3,
          0.06,
          "steel",
        );
      }
    }
    b.box(lab ? iron : timber, 0, 2.96, 0, 2 * gap + 0.3, 0.36, 0.42, "trim");
    b.box("#ffdca2", 0, 3.04, -2, 2, 0.06, 0.24, "light");
    if (!hall) {
      // Timber dado, a centered framed panel and ceiling fixtures give the corridor a focal point.
      b.box(timber, offset, 0.5, -d + 0.24, w - 0.4, 1, 0.07, "wood");
      b.box("#ae8545", 0, 1.79, -d + 0.25, 2.55, 1.38, 0.09, "trim");
      b.box(
        lab ? "#365d60" : "#30545d",
        0,
        1.79,
        -d + 0.31,
        2.38,
        1.22,
        0.04,
        "paint",
      );
      for (let j = -2; j <= 2; j++)
        b.box(
          j % 2 ? "#eed1a4" : "#d59d66",
          j * 0.41,
          1.8,
          -d + 0.35,
          0.34,
          0.7 - 0.09 * Math.abs(j),
          0.03,
          "paint",
        );
      for (const side of [-1, 1]) {
        b.box("#ffdca2", side * 5, 3.04, -4, 1.8, 0.06, 0.24, "light");
        b.box(
          "#ae8545",
          side * 1.24,
          0.014,
          -d / 2,
          0.045,
          0.01,
          d - 0.4,
          "trim",
        );
      }
    }
    if (hall) {
      for (const side of [-1, 1])
        for (let row = 0; row < 6; row++) {
          const u = side * 3,
            v = -4 - row * 1.55;
          block("#732d39", u, v, 3.5, 0.48, 0.62);
          b.box("#a83948", u, 0.8, v + 0.28, 3.5, 0.72, 0.12);
          for (let j = -2; j <= 2; j++)
            b.box(timber, u + j * 0.79, 0.61, v, 0.065, 0.28, 0.63);
        }
      block(timber, 0, -d + 2.1, 9, 0.55, 3.6);
      b.box("#721d32", 0, 1.62, -d + 0.4, 9.6, 3, 0.16);
      b.box("#f5e9cf", 0, 1.87, -d + 0.55, 5, 1.95, 0.08);
      for (const side of [-1, 1]) b.solid(side * 7.2, 2, -d / 2, 3.6, 4, d);
      continue;
    }
    if (lab) {
      b.box(iron, 0, 2.85, 0.23, 4, 0.44, 0.3, "steel");
      for (const side of [-1, 1]) {
        block("#446665", side * 4, -6, 1.45, 0.89, 6);
        b.box(timber, side * 4, 0.94, -6, 1.6, 0.1, 6.1, "wood");
        b.box("#f7bf40", side * 2.85, 0.015, -6, 0.08, 0.01, 7, "paint");
      }
      b.pole("#829093", 4, 1.38, -6, 0.52, 2.2, "steel", 0, Math.PI / 2);
      block(iron, 4, -7.3, 1, 1.75, 0.6);
      block(tone, 10, -6, 0.2, 3.1, 8);
      block(timber, 14, -10, 6, 1, 0.8);
      b.solid(25.4, 3, -5, 10, 6, 17);
      continue;
    }
    for (const side of [-1, 1]) {
      // Two side rooms opening onto a through corridor.
      const u = side * 2.3;
      block(tone, u, -1, 0.16, 3.1, 2);
      block(tone, u, -(d + 4) / 2, 0.16, 3.1, d - 4);
      b.box(timber, u, 2.76, -3, 0.2, 0.66, 2);
      const bed = !domestic && side < 0;
      block(timber, side * 5, -5, bed ? 1.3 : 2.6, 0.47, bed ? 2.3 : 0.85);
      b.box(
        bed ? "#faf2d9" : "#497271",
        side * 5,
        0.55,
        -5,
        bed ? 1.3 : 2.6,
        0.16,
        bed ? 2.3 : 0.85,
      );
      if (bed) {
        b.box("#ffffff", -5, 0.69, -5.8, 1, 0.14, 0.45);
        block(timber, -8, -5, 1.3, 0.5, 2.3);
        b.box("#dde7ec", -8, 0.6, -5, 1.3, 0.2, 2.3);
      }
    }
    if (kind === "boys1") {
      block("#256879", 6, -2, 2.74, 0.76, 1.52);
      b.box("#eee7d4", 6, 0.86, -2, 0.03, 0.2, 1.52);
    } else if (domestic) {
      block(timber, -4.8, -8, 2, 0.8, 1.2);
      block(timber, 5, -d + 0.5, 2, 2.2, 0.48);
      for (let i = 0; i < 4; i++)
        b.box("#c9ae83", 5, 0.48 + i * 0.45, -d + 0.76, 2, 0.06, 0.2);
    } else {
      block(timber, 4.7, -1.45, 3, 1, 0.7);
      b.box("#375b53", 4.7, 1.8, -0.24, 2.6, 1, 0.07);
      if (kind === "girls") b.leaf("#528053", 7, 0.74, -1.2, 1, 1.4, 1);
    }
  }
}
