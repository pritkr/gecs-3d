import { site } from "./kit";
// Aerial crop: the west bank bends inward near both ends. Render mesh,
// retaining wall and collision use the same cross sections, north to south.
const { w, d } = site.pond;
// Smooth squared-smoothstep ramp: matches original u^2 midpoint (0.25) and endpoints
// while eliminating curvature kinks at the bank transitions.
const bend = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  const s = c * c * (3 - 2 * c);
  return s * s;
};
export const shore = Array.from({ length: 49 }, (_, i) => {
  const t = i / 48;
  const west =
    -w / 2 + 10 * bend(1 - t / 0.31) + 6 * bend((t - 0.73) / 0.27);
  const east = w / 2 - 4 * bend((t - 0.82) / 0.18);
  return { west, east, z: (t - 0.5) * d };
});
