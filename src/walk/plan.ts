import type { Finish, Kit } from "./kit";
export type Hull = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  pitch: number;
  roll: number;
};
export type Part = Hull & {
  shape: "box" | "pole" | "leaf";
  color: string;
  finish: Finish;
};
export type Label = Hull & { text: string; ink: string; paper: string };
export class Plan {
  parts: Part[] = [];
  signs: Label[] = [];
  solids: Hull[] = [];
  kit(ox = 0, oy = 0, oz = 0, a = 0): Kit {
    const c = Math.cos(a),
      s = Math.sin(a);
    const hull = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      yaw = 0,
      pitch = 0,
      roll = 0,
    ) => {
      if (!(
        w > 0 &&
        h > 0 &&
        d > 0 &&
        Number.isFinite(x + y + z + w + h + d + yaw + pitch + roll)
      ))
        throw Error("Invalid placement " + [x, y, z, w, h, d]);
      return {
        x: ox + x * c + z * s,
        y: y + oy,
        z: oz + z * c - x * s,
        w,
        h,
        d,
        yaw: yaw + a,
        pitch,
        roll,
      };
    };
    const { parts, signs, solids } = this;
    const localKit = this.kit.bind(this);
    return {
      box(color, x, y, z, w, h, d, finish = "plaster", ...r) {
        parts.push({
          ...hull(x, y, z, w, h, d, ...r),
          shape: "box",
          color,
          finish,
        });
      },
      pole(color, x, y, z, w, h, finish = "steel", ...r) {
        parts.push({
          ...hull(x, y, z, w, h, w, ...r),
          shape: "pole",
          color,
          finish,
        });
      },
      leaf(color, x, y, z, w, h, d, ...r) {
        parts.push({
          ...hull(x, y, z, w, h, d, ...r),
          shape: "leaf",
          color,
          finish: "leaf",
        });
      },
      solid(...args) {
        solids.push(hull(...args));
      },
      sign(text, x, y, z, w, h, yaw, ink = "#fff9ed", paper = "#212723") {
        // Seat the printed face in front of a solid backing plate and slim
        // perimeter frame so sign planes never Z-fight or float off mounts.
        const face = hull(x, y, z, w, h, 0.01, yaw);
        signs.push({ ...face, text, ink, paper });
        const f = localKit(face.x, face.y, face.z, face.yaw);
        const backingDepth = 0.024;
        const backingGap = 0.004;
        const backingZ = -(backingGap + backingDepth / 2);
        const frame = Math.min(0.018, Math.max(0.008, Math.min(w, h) * 0.06));
        const frameDepth = backingDepth + 0.006;
        const frameZ = -(backingDepth / 2) + 0.001;
        f.box(
          "#22252b",
          0,
          0,
          backingZ,
          w + frame * 1.4,
          h + frame * 1.4,
          backingDepth,
          "steel",
        );
        for (const s of [-1, 1]) {
          f.box(
            "#2c3037",
            s * (w / 2 + frame / 2),
            0,
            frameZ,
            frame,
            h + frame * 2,
            frameDepth,
            "steel",
          );
          f.box(
            "#2c3037",
            0,
            s * (h / 2 + frame / 2),
            frameZ,
            w,
            frame,
            frameDepth,
            "steel",
          );
        }
      },
      local(x, y, z, yaw = 0) {
        const t = hull(x, y, z, 1, 1, 1, yaw);
        return localKit(t.x, t.y, t.z, t.yaw);
      },
      solar(x, y, z, w, d, yaw = 0) {
        const r = this.local(x, y, z, yaw);
        const nx = Math.max(1, Math.floor(w / 1.1)),
          nz = Math.max(1, Math.floor(d / 2.4));
        for (let j = 0; j < nz; j++) {
          const v = d * ((j + 0.5) / nz - 0.5);
          r.box("#969a9f", 0, 0.27, v, w, 0.11, 0.1, "steel");
          for (let i = 0; i < nx; i++) {
            const u = w * ((i + 0.5) / nx - 0.5);
            r.box(
              "#243653",
              u,
              0.43,
              v,
              w / nx - 0.035,
              0.065,
              Math.min(2, (d / nz) * 0.88),
              "pv",
              0,
              0.21,
            );
          }
        }
      },
    };
  }
}
