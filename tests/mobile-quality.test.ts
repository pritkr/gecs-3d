import { expect, test } from "bun:test";
import { constrainedDevice, MobileQuality } from "../src/walk/quality";

test("mobile resolution ignores single stalls and recovers slowly", () => {
  const q = new MobileQuality();
  for (const fps of [14, 18, 30, 26, 26]) expect(q.sample(fps)).toBe(false);
  expect(q.sample(26)).toBe(true);
  expect(q.scale).toBe(0.88);
  for (let i = 0; i < 20; i++) q.sample(20);
  expect(q.scale).toBe(0.76);
  for (let i = 0; i < 11; i++) expect(q.sample(50)).toBe(false);
  expect(q.sample(50)).toBe(true);
  expect(q.scale).toBe(0.88);
  for (let i = 0; i < 30; i++) q.sample(60);
  expect(q.scale).toBe(1);
});

test("only capable phones promote after sustained smooth windows", () => {
  const phone = new MobileQuality("Auto", true);
  const small = new MobileQuality("Auto", false);
  for (let i = 0; i < 24; i++) {
    phone.sample(60);
    small.sample(60);
  }
  expect(phone.beautiful).toBe(true);
  expect(phone.preset).toBe("Auto");
  expect(small.detail).toBe(0);
  for (let i = 0; i < 3; i++) phone.sample(55, 0.21);
  expect(phone.detail).toBe(1);
  phone.select("Performance");
  for (let i = 0; i < 30; i++) phone.sample(60);
  expect(phone.detail).toBe(0);
  phone.select("Beautiful");
  expect(phone.beautiful).toBe(true);
  for (let i = 0; i < 3; i++) phone.sample(35);
  expect(phone.scale).toBe(0.88);
});

test("privacy-limited memory hints do not force fast hardware into low mode", () => {
  expect(constrainedDevice(false, 4, 8)).toBe(false);
  expect(constrainedDevice(true, 4, 8)).toBe(false);
  expect(constrainedDevice(true, 2, 8)).toBe(true);
  expect(constrainedDevice(true, 4, 4)).toBe(true);
  expect(constrainedDevice(true, undefined, 4)).toBe(true);
});
