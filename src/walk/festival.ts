import { entries } from "./interiors";
import * as T from "three/webgpu";
import { site } from "./kit";
import { roadY } from "./levels";

const g = site.ground,
  c = Math.cos(g.yaw),
  s = Math.sin(g.yaw);

export function festival() {
  const root = new T.Group();
  const gold = 0xffd582,
    saffron = 0xd88826,
    red = 0x941e32,
    ivory = 0xffedbd;
  const lamps: number[] = [],
    tints: number[] = [];
  let rotation = 0;
  const angles: number[] = [];
  const lamp = (x: number, y: number, z: number, color = gold) => {
    angles.push(rotation);
    lamps.push(x, y, z);
    tints.push(color);
  };
  function trim(
    h: { x: number; z: number; w: number; d: number; yaw: number },
    height: number,
  ) {
    const a = Math.cos(h.yaw),
      b = Math.sin(h.yaw);
    for (let edge = 0; edge < 4; edge++) {
      rotation = h.yaw + (edge * Math.PI) / 2;
      const sign = edge < 2 ? 1 : -1,
        side = edge % 2;
      const length = side ? h.d : h.w,
        n = Math.ceil(length / 0.59);
      for (let j = 0; j < n; j++) {
        const along = length * (j / n - 0.5);
        const u = side ? sign * (h.w / 2 + 0.32) : along,
          v = side ? along : sign * (h.d / 2 + 0.32);
        const x = h.x + u * a + v * b,
          z = h.z + v * a - u * b;
        const y = height - 0.42 * Math.sin((j * Math.PI) / 10) ** 2;
        lamp(x, y, z, j % 9 === 0 ? 0xdd4235 : j % 3 === 0 ? 0xff982e : gold);
        if (j % 2 === 0 && height !== 7.55)
          for (let k = 1; k <= (height - roadY - 0.6) / 0.4; k++) {
            if (k * 0.4 > height - roadY - 3 && Math.abs(along) < 2.2) break;
            const tone = (j * 7 + k * 3 + edge) % 20;
            lamp(
              x,
              y - k * 0.4,
              z,
              tone < 15 ? gold : tone < 18 ? 0xff982e : 0xdd4235,
            );
          }
        if (j % 2 && height > 8 && height !== 7.55)
          for (let floor = 3.35; floor < height - roadY - 1; floor += 3.35)
            lamp(x, roadY + floor, z);
      }
    }
  }
  trim(site.academic, 11.95);
  trim({ x: 0, z: 0, w: 43, d: 20, yaw: 0 }, 11.36);
  trim({ ...site.academic, w: 83.9, d: 56.1 }, 7.55);
  for (const h of [site.hostel1, site.hostel2, site.hostel3])
    trim(h, roadY + 10.62);
  for (const h of [site.staff1, site.staff2])
    for (const sign of [-1, 1]) {
      const x = sign * 7.45,
        z = sign * 1.62;
      trim(
        {
          ...h,
          w: 14.9,
          d: 12,
          x: h.x + x * Math.cos(h.yaw) + z * Math.sin(h.yaw),
          z: h.z + z * Math.cos(h.yaw) - x * Math.sin(h.yaw),
        },
        roadY + 7,
      );
    }
  trim(
    { ...site.annex, x: -32.365, z: -57.87, w: 13.31, d: 30.56 },
    roadY + 8.5,
  );
  trim(
    { ...site.auditorium, x: 83.09, z: 18.5, w: 18.76, d: 10.8 },
    roadY + 8.65,
  );
  trim(site.tower, roadY + 16.9);
  trim({ x: -0.5, z: 57.6, w: 9, d: 1.2, yaw: -0.131 }, roadY + 5.4);
  trim({ x: -31, z: -78.7, w: 16, d: 10, yaw: 0 }, roadY + 8.1);
  for (const h of [site.shed, site.north]) trim(h, roadY + 3.55);
  for (const z of [66, 72.3])
    trim({ x: -5.52, z, w: 4, d: 6.3, yaw: 0 }, roadY + 3.25);
  for (const { kind, x, z, yaw } of entries) {
    rotation = yaw;
    const gap =
      kind === "lab"
        ? 2.1
        : kind === "faculty" || kind === "staff"
          ? 1.19
          : 1.68;
    const arch = (u: number, v: number, t: number) =>
      lamp(
        x + Math.cos(yaw) * u + 0.38 * Math.sin(yaw),
        roadY + v,
        z - Math.sin(yaw) * u + 0.38 * Math.cos(yaw),
        t,
      );
    for (let i = 0; i <= 22; i++)
      arch(
        gap * (i / 11 - 1),
        3.12 - 0.13 * Math.sin((i * Math.PI) / 11) ** 2,
        i % 3 ? gold : saffron,
      );
    for (const side of [-1, 1])
      for (let i = 1; i < 12; i++)
        arch(side * gap, i * 0.26, i % 3 ? gold : saffron);
  }
  // Shared radial profile: the halo tapers to transparent at the edge.
  function tile(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    paint(canvas.getContext("2d")!);
    return new T.CanvasTexture(canvas);
  }
  const halo = tile(64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [r, t] of [
      [0, "#ffffff"],
      [0.18, "#fffcf0"],
      [0.26, "#ffde9cbd"],
      [0.48, "#ffb34b38"],
      [1, "#ff962000"],
    ] as const)
      gradient.addColorStop(r, t);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  });
  const weave = tile(256, (ctx) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i++) {
      ctx.fillStyle =
        "rgba(40,15,10," + (0.04 + 0.09 * Math.sin(i * 1.57) ** 2) + ")";
      ctx.fillRect(i, 0, 1, 256);
      ctx.fillRect(0, i, 256, 1);
    }
  });
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  const bulbs = new T.InstancedMesh(
    new T.PlaneGeometry(0.36, 0.36),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
    tints.length,
  );
  const mat = new T.Matrix4(),
    color = new T.Color();
  tints.forEach((t, i) => {
    bulbs.setMatrixAt(
      i,
      mat
        .makeRotationY(angles[i]!)
        .setPosition(lamps[i * 3]!, lamps[i * 3 + 1]!, lamps[i * 3 + 2]!),
    );
    bulbs.setColorAt(
      i,
      color
        .setHex(t)
        .multiplyScalar(
          3.1 + 0.37 * Math.sin(lamps[i * 3]! * 31 + lamps[i * 3 + 2]! * 17),
        ),
    );
  });
  root.add(bulbs);
  const tent = new T.Group();
  root.add(tent);
  tent.position.set(
    g.x + 5 * c - 11.5 * s,
    roadY - 0.055,
    g.z - 5 * s - 11.5 * c,
  );
  tent.rotation.y = g.yaw;
  type Point = [number, number, number];
  const positions: number[] = [],
    colors: number[] = [];
  const uv: number[] = [];
  function tri(a: Point, b: Point, d: Point, tint: number, power = 1) {
    positions.push(...a, ...b, ...d);
    color.setHex(tint).multiplyScalar(power);
    for (const [x, y, z] of [a, b, d]) {
      uv.push(x * 0.55, y * 0.42 + z * 0.51);
      const shade =
        y < 0.15
          ? 1.12 - 0.37 * (Math.abs(x) / 12) ** 2 - 0.29 * ((z - 3) / 4.5) ** 2
          : 1;
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
  }
  const polar = (angle: number, r: number, y: number, z = 0): Point => [
    r * Math.sin(angle),
    y,
    z + r * Math.cos(angle),
  ];
  const boxes: [number, number, number, number, number, number, number][] = [];
  const lit: typeof boxes = [];
  function box(
    t: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    stageLamp = false,
  ) {
    (stageLamp ? lit : boxes).push([t, x, y, z, w, h, d]);
  }
  const pi = Math.PI;
  // Stitched roof gores rise from each edge into a crowned central ridge.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const x = -16 + i * 2;
      const tint = i % 2 ? red : saffron;
      const fold = (u: number, v: number): Point => [
        (x + 2 * u) * (1 - 0.45 * v),
        4.5 + 4 * v - 0.19 * Math.sin(pi * u) * Math.sin(pi * v),
        side * 8 * (1 - v),
      ];
      for (let j = 0; j < 10; j++)
        for (let k = 0; k < 6; k++) {
          const u = j / 10,
            v = k / 6;
          const shade =
            (i % 2 ? 0.94 : 0.86) *
            (0.72 +
              0.27 * Math.sin((u + 0.05) * pi) +
              0.07 * Math.cos(6 * pi * u));
          const p = fold(u, v),
            q = fold(u + 0.1, v),
            r = fold(u + 0.1, v + 1 / 6),
            t = fold(u, v + 1 / 6);
          tri(p, q, r, tint, shade);
          tri(p, r, t, tint, shade);
        }
      for (let j = 0; j < 14; j++) {
        const f = j / 14;
        box(
          gold,
          x * (1 - 0.45 * f),
          4.5 + 4 * f,
          side * 8 * (1 - f),
          0.115,
          0.115,
          0.115,
        );
      }
    }
    for (let i = 0; i < 8; i++) {
      const z = i * 2 - 8;
      tri(
        [side * 16, 4.5, z],
        [side * 16, 4.5, z + 2],
        [side * 8.8, 8.5, 0],
        i % 2 ? saffron : red,
      );
    }
    for (let i = -2; i <= 2; i++) {
      if (i === 0 && side > 0) continue;
      const x = i * 8;
      box(red, x, 2.25, side * 8, 0.23, 4.5, 0.23);
      for (let j = 0; j < 10; j++)
        box(gold, x, 0.22 + j * 0.45, side * 8, 0.25, 0.095, 0.25);
    }
    for (const long of [true, false]) {
      const length = long ? 32 : 16;
      const pt = (n: number, y: number): Point =>
        long ? [n, y, side * 8] : [side * 16, y, n];
      for (let j = 0; j < length; j++) {
        const x = j - length / 2;
        tri(
          pt(x, 4.5),
          pt(x + 1, 4.5),
          pt(x + 0.5, 3.91),
          j % 2 ? red : saffron,
        );
        tri(
          pt(x + 0.31, 4.41),
          pt(x + 0.69, 4.41),
          pt(x + 0.5, 4.11),
          ivory,
          2,
        );
        for (let n = 0; n < 4; n++) {
          const u = x + n * 0.25;
          const [px, py, pz] = pt(
            u,
            3.94 - 0.59 * Math.sin((pi * (u + 16)) / 4) ** 2,
          );
          box(n % 2 ? gold : 0xff9922, px, py, pz, 0.123, 0.16, 0.123);
        }
      }
    }
  }
  for (let x = -15; x <= 15; x += 1.5)
    for (let j = -18; j <= 18; j++)
      box(
        j % 5 ? gold : saffron,
        x,
        4.8 - 0.65 * Math.cos((j * pi) / 36),
        j * 0.42,
        0.09,
        0.14,
        0.09,
      );
  for (let i = -12; i < 12; i++)
    for (let j = 0; j < 9; j++) {
      const z = j - 1.5;
      tri([i, 0.076, z], [i + 1, 0.076, z], [i, 0.076, z + 1], 0x802337);
      tri(
        [i + 1, 0.076, z + 1],
        [i + 1, 0.076, z],
        [i, 0.076, z + 1],
        0x802337,
      );
    }
  for (const x of [-8, 8])
    for (const z of [-8, 8]) box(0x251820, x, 0.048, z, 0.9, 0.012, 0.8);
  for (const side of [-1, 1]) {
    box(gold, 0, 0.082, 3 + side * 4.3, 23.6, 0.01, 0.06);
    box(gold, side * 11.8, 0.082, 3, 0.06, 0.01, 8.6);
  }
  for (const center of [-7.7, 0, 7.7]) {
    const flower = (a: number, r: number, y: number, z: number): Point => {
      const p = polar(a, r, y + 0.07, z + 1);
      p[0] += center;
      return p;
    };
    // Raked concentric petals, their tips offset to make an interlocking rangoli.
    for (let i = 0; i < 64; i++) {
      const a = (i * pi) / 32,
        b = ((i + 1) * pi) / 32;
      tri(
        [center, 0.086, 3],
        flower(a, 3.5, 0.016, 2),
        flower(b, 3.5, 0.016, 2),
        i % 2 ? 0x672437 : 0x892e39,
      );
      for (let j = 0; j < 3; j++) {
        const r = 0.28 + j * 1.04,
          angle = a + (j * pi) / 32;
        tri(
          flower(angle, r, 0.023, 2),
          flower(angle + pi / 32, r, 0.023, 2),
          flower(angle + pi / 64, r + (i % 2 ? 0.68 : 0.98), 0.023, 2),
          i % 2 ? gold : j % 2 ? 0x1c857b : saffron,
        );
      }
    }
  }
  box(0x532138, 0, 0.5, -4.5, 16, 1, 5);
  for (let i = 0; i < 5; i++) {
    box(0x98223a, 0, 0.1 * (i + 1), -0.6 - i * 0.31, 6, 0.2 * (i + 1), 0.32);
    box(gold, 0, 0.2 * (i + 1), -0.46 - i * 0.31, 6, 0.026, 0.035);
  }
  for (const y of [0.18, 0.88]) box(gold, 0, y, -1.98, 16, 0.055, 0.06);
  box(0x201721, 0, 1.01, -4.5, 4.65, 0.02, 1.7);
  box(0x251932, 0, 1.6, -4.5, 4, 1.2, 1.2);
  box(red, 0, 3.95, -7, 10, 6, 0.15);
  for (let i = -15; i <= 15; i++) {
    box(
      i % 2 ? saffron : gold,
      i * 0.31,
      4.18,
      -6.9,
      0.066,
      4.8 - Math.abs(i) * 0.21,
      0.08,
    );
    box(
      i % 2 ? 0x28aaa5 : gold,
      i * 0.12,
      1.56,
      -3.87,
      0.075,
      0.23 + 0.54 * Math.abs(Math.sin(i)),
      0.05,
      true,
    );
  }
  for (let i = 0; i < 48; i++) {
    const a = (i * pi) / 24;
    box(
      ivory,
      2.12 * Math.cos(a),
      4.35 + 2.12 * Math.sin(a),
      -6.76,
      0.16,
      0.16,
      0.1,
      true,
    );
  }
  for (const side of [-1, 1]) {
    box(0x21151d, side * 6.3, 1.01, -4.3, 2.12, 0.02, 2.02);
    box(0x242125, side * 6.3, 2.75, -4.3, 1.65, 3.5, 1.55);
    for (const y of [1.95, 3.53])
      for (let i = 0; i < 28; i++) {
        const rim = (j: number, r: number): Point => [
          side * 6.3 + r * Math.sin((j * pi) / 14),
          y + r * Math.cos((j * pi) / 14),
          -3.5,
        ];
        for (const [a, b, t] of [
          [0, 0.19, 0x373437],
          [0.19, 0.24, 0x090a0b],
          [0.24, 0.5, 0x242529],
          [0.5, 0.56, 0x101115],
          [0.56, 0.62, 0x403f40],
          [0.62, 0.67, 0x0d0e11],
          [0.67, 0.69, 0xb19557],
        ] as const) {
          const mix = 0.72 + 0.28 * Math.cos((i * pi) / 14);
          tri(rim(i, a), rim(i + 1, a), rim(i, b), t, mix);
          tri(rim(i + 1, b), rim(i + 1, a), rim(i, b), t, mix);
        }
      }
    box(0x241932, side * 0.73, 2.25, -4.42, 1.1, 0.08, 0.72);
  }
  // Sculpt the DJ in the same vertex batch as the backdrop.
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    t: number,
  ) {
    const point = (i: number, j: number): Point => {
      const a = (i * pi) / 8,
        b = (j * pi) / 10;
      return [
        x + w * Math.sin(a) * Math.sin(b),
        y + h * Math.cos(b),
        z + d * Math.cos(a) * Math.sin(b),
      ];
    };
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 10; j++) {
        const light =
          0.63 + 0.24 * Math.cos((i * pi) / 8) + 0.24 * Math.cos((j * pi) / 10);
        tri(point(i, j), point(i + 1, j), point(i, j + 1), t, light);
        tri(point(i + 1, j + 1), point(i + 1, j), point(i, j + 1), t, light);
      }
  }
  oval(0, 2.18, -5.25, 0.34, 0.49, 0.2, 0x235557);
  oval(0, 2.64, -5.22, 0.095, 0.16, 0.1, 0xab6847);
  oval(0, 2.86, -5.2, 0.16, 0.218, 0.17, 0xba7351);
  oval(0, 2.79, -5.03, 0.033, 0.044, 0.04, 0xb46a4a);
  oval(0, 2.74, -5.08, 0.127, 0.081, 0.065, 0x352122);
  oval(0, 3.01, -5.22, 0.186, 0.11, 0.195, 0x221b1d);
  for (const side of [-1, 1]) {
    oval(0.07 * side, 2.89, -5.052, 0.067, 0.038, 0.025, 0x1d1820);
    oval(0.181 * side, 2.86, -5.2, 0.052, 0.095, 0.086, 0x252331);
    oval(0.19 * side, 2.86, -5.19, 0.048, 0.065, 0.068, 0xb79a62);
    oval(0.32 * side, 2.39, -5.16, 0.112, 0.165, 0.16, 0x265e64);
    oval(0.38 * side, 2.32, -4.94, 0.075, 0.079, 0.253, 0xb87750);
    oval(0.4 * side, 2.305, -4.68, 0.082, 0.052, 0.1, 0xc68561);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  tent.add(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: weave,
        vertexColors: true,
        side: T.DoubleSide,
      }),
    ),
  );
  const leds = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    lit.length,
  );
  lit.forEach(([t, x, y, z, w, h, d], i) => {
    leds.setMatrixAt(i, mat.makeScale(w, h, d).setPosition(x, y, z));
    leds.setColorAt(i, color.setHex(t).multiplyScalar(1.9));
  });
  tent.add(leds);
  const props = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    boxes.length,
  );
  boxes.forEach(([t, x, y, z, w, h, d], i) => {
    props.setMatrixAt(i, mat.makeScale(w, h, d).setPosition(x, y, z));
    props.setColorAt(
      i,
      color.setHex(t).multiplyScalar(t === gold ? 2.4 : 0.86),
    );
  });
  tent.add(props);
  let time = 0;
  return {
    root,
    update(dt: number, still: boolean) {
      time += dt;
      leds.material.color.setScalar(
        still ? 1 : 0.955 + 0.045 * Math.cos((time * Math.PI * 126) / 60),
      );
    },
  };
}
