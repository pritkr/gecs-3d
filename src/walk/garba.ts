import { booth } from "./stage";

// Original 8-bar dance loop: alternating dhol heads, stick clicks and plucked melody.
function pattern(ctx: AudioContext) {
  const rate = 22050,
    step = 60 / 126 / 2;
  const buffer = ctx.createBuffer(1, Math.round(64 * step * rate), rate);
  const out = buffer.getChannelData(0);
  const melody = [
    0, 4, 7, 9, 7, 4, 2, 4, 7, 9, 12, 9, 7, 4, 2, -1, 0, 2, 4, 7, 9, 12, 11, 9,
    7, 4, 2, 4, 2, -1, 0, 0,
  ];
  let seed = 31;
  for (let n = 0; n < 64; n++) {
    const start = Math.round(n * step * rate);
    const bass = [0, 3, 4, 6].includes(n % 8);
    const note = 293.66 * 2 ** (melody[(n + (n >= 32 ? 8 : 0)) % 32]! / 12);
    for (let j = 0; j < rate * 0.38; j++) {
      const t = j / rate,
        a = 2 * Math.PI * t;
      const index = (start + j) % out.length;
      seed = (1664525 * seed + 1013904223) >>> 0;
      const click = (seed / 2147483648 - 1) * Math.exp(-t * 96);
      const drum =
        Math.sin(a * (bass ? 94 : 186) + 3 * (1 - Math.exp(-t * 65))) *
        Math.exp(-t * (bass ? 14 : 24));
      const lead =
        (Math.sin(a * note) +
          0.37 * Math.sin(a * note * 2.01) +
          0.18 * Math.sin(a * note * 3)) *
        Math.exp(-t * 10);
      out[index] =
        out[index]! +
        Math.min(1, t * 850) *
          ((bass ? 0.48 : 0.26) * drum +
            (n % 2 ? 0.35 : 0.13) * click +
            (n % 4 === 3 ? 0.06 : 0.18) * lead);
    }
  }
  return buffer;
}
export function garba() {
  let ctx: AudioContext | undefined,
    gain: GainNode | undefined,
    source: AudioBufferSourceNode | undefined;
  let track: AudioBuffer | undefined,
    muted = false,
    enabled = false,
    volume = 0;
  function unlock() {
    if (!enabled || muted || document.hidden) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    } catch {
      /* Visuals remain available without audio support. */
    }
  }
  function stop() {
    source?.stop();
    source?.disconnect();
    source = undefined;
    if (gain) gain.gain.value = 0;
    volume = 0;
  }
  function visibility() {
    if (document.hidden) stop();
  }
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("click", unlock);
  document.addEventListener("keydown", unlock);
  document.addEventListener("pointerdown", unlock);
  return {
    get playing() {
      return !!source && ctx?.state === "running" && volume > 0;
    },
    get muted() {
      return muted;
    },
    toggle() {
      muted = !muted;
      if (muted) stop();
      else unlock();
    },
    enable(on: boolean) {
      enabled = on;
      if (on) unlock();
      else stop();
    },
    update(on: boolean, x: number, z: number) {
      enabled = on;
      const distance = Math.hypot(x - booth.x, z - booth.z);
      if (!on || muted || document.hidden || distance >= 55) {
        if (source) stop();
        return;
      }
      if (!ctx || !gain || ctx.state !== "running") return;
      if (!source) {
        source = ctx.createBufferSource();
        source.buffer = track ??= pattern(ctx);
        source.loop = true;
        source.connect(gain);
        source.start();
      }
      const target = 0.53 * Math.min(1, (55 - distance) / 43) ** 1.45;
      if (Math.abs(target - volume) > 0.002) {
        gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        volume = target;
      }
    },
    dispose() {
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("click", unlock);
      document.removeEventListener("keydown", unlock);
      document.removeEventListener("pointerdown", unlock);
      stop();
      void ctx?.close().catch(() => {});
    },
  };
}
