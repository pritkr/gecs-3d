import { expect, test } from "bun:test";
import { input } from "../src/walk/input";
import { Orbit } from "../src/walk/tour";

test("two thumbs move and look independently, then cancel and park", () => {
  const env = {
    document: new EventTarget(),
    innerWidth: 390,
    addEventListener() {},
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, env);
  try {
    const canvas = { setPointerCapture() {} } as unknown as HTMLCanvasElement;
    const thumb = { style: { transform: "" } };
    const stick = {
      firstElementChild: thumb,
      offsetWidth: 96,
      style: {},
      classList: { add() {}, remove() {} },
    } as unknown as HTMLElement;
    const dialog = new EventTarget() as HTMLDialogElement;
    const controls = input(canvas, stick, dialog, () => false, new Orbit());
    const touch = (pointerId: number, clientX: number, clientY: number) =>
      ({ pointerId, clientX, clientY, pointerType: "touch" }) as PointerEvent;
    canvas.onpointerdown!(touch(1, 70, 250));
    canvas.onpointerdown!(touch(2, 290, 250));
    canvas.onpointermove!(touch(1, 70, 200));
    expect(controls.sample(0).z).toBeCloseTo(-5.8);
    expect(thumb.style.transform).toBe("translate(0px,-28px)");
    canvas.onpointermove!(touch(2, 310, 250));
    expect(controls.pose.yaw).toBeCloseTo(-0.08);
    canvas.onpointercancel!(touch(1, 70, 200));
    expect(controls.sample(0).z).toBe(0);
    expect(stick.style.left).toBe("");
    canvas.onpointermove!(touch(2, 330, 250));
    expect(controls.pose.yaw).toBeCloseTo(-0.16);
    env.document.dispatchEvent(new Event("visibilitychange"));
    canvas.onpointermove!(touch(2, 340, 250));
    expect(controls.pose.yaw).toBeCloseTo(-0.16);
  } finally {
    for (const key of Object.keys(env)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]!);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
