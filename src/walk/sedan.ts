import * as T from "three/webgpu";
import { sportBody } from "../world/campusCars";
import environment from "./forest-slope.webp";
import type { Drive } from "./driving";

export function sedan(low: boolean) {
  const root = new T.Group();
  const body = sportBody();
  body.scale.set(1.16, 1, 1.08);
  body.rotation.y = Math.PI / 2;
  root.add(body);
  const wheels = body.children.filter(
    (m) => m.name === "front" || m.name === "rear",
  );
  const material = (name: string) =>
    (
      body.getObjectByName(name) as T.Mesh<
        T.BufferGeometry,
        T.MeshPhysicalMaterial
      >
    ).material;
  const lamps = material("brakes");
  const paint = material("paint"),
    windows = material("windows");
  // Local CC0 panorama only for the sedan, never the whole campus.
  const map = low
    ? null
    : new T.TextureLoader().load(environment, (texture) => {
        texture.mapping = T.EquirectangularReflectionMapping;
        texture.colorSpace = T.SRGBColorSpace;
        for (const m of [paint, windows]) {
          m.envMap = texture;
          m.needsUpdate = true;
        }
      });
  return {
    root,
    dispose() {
      map?.dispose();
    },
    update(d: Drive, light: number, motion: number) {
      root.rotation.y = d.yaw;
      body.rotation.x =
        d.steer * Math.min(0.09, Math.abs(d.speed) * 0.008) * motion;
      body.rotation.z = d.braking ? -0.014 * Math.sign(d.speed) * motion : 0;
      lamps.emissiveIntensity = d.braking ? 4 : light === 2 ? 1.5 : 0.52;
      paint.envMapIntensity = windows.envMapIntensity =
        light === 2 ? 0.12 : 0.86;
      for (const wheel of wheels) {
        if (wheel.name === "front") wheel.rotation.y = -d.steer;
        wheel.children[0]!.rotation.z = d.spin;
      }
    },
  };
}
