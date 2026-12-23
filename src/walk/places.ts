import {approach} from "./interiors";
import { roadY } from "./levels";
// [name, foot X/Y/Z, look target X/Z, pitch]
export const places = [
  ["Academic Building", -11, roadY, 50, 0, 23, 0.19],
  ["Main Gate", 1, roadY, 44, 0, 58, 0.035],
  ["Courtyard", -22, 0, 6, 21, -2, 0.105],
  ["Workshop", ...approach(6, 7), 0.08],
  ["Auditorium", ...approach(5, 7), 0.08],
  ["Playground", 0, roadY, -36, 31, -57, 0.065],
  ["Pond", 36.1, roadY, -86.1, 47, -118, -0.065],
  ["Boys Hostel 1", ...approach(0, 7), 0.08],
  ["First floor", -14, 3.75, -11.7, 23, -11.7, 0],
  ["Second floor", -26.65, 7.5, 6, -14.57, -0.97, -0.58],
  ["Boys Hostel 2", ...approach(1, 7), 0.08],
  ["Girls Hostel", ...approach(2, 8), 0.08],
  ["Faculty Quarters", ...approach(3, 7), 0.08],
  ["Gautam Ji’s Tapri", 0, roadY, 66, -5.52, 66, 0.04],
  ["Sikandar Photocopy", 0, roadY, 72.3, -5.52, 72.3, 0.04],
  ["Full campus", 0, roadY, 46, 0, 23, 0.12],
  ["Staff Quarters", ...approach(4,6), 0.08],
] as const;
export type Place = (typeof places)[number];
export const options = new URLSearchParams(globalThis.location?.search);
export function saved() {
  try {
    const v = JSON.parse(localStorage.getItem("gec.walk") || "null");
    if (
      v?.version === 1 &&
      Number.isInteger(v.place) &&
      places[v.place as number] &&
      [0, 1, 2].includes(v.light)
    )
      return { place: Number(v.place), light: Number(v.light) };
  } catch {
    /* Ignore unreadable or malformed settings. */
  }
  return { place: 0, light: 0 };
}
