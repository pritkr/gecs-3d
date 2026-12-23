// Synthesized Web Audio API Royal Enfield Bullet 350cc single-cylinder "dug-dug-dug" thump
// with smooth idle-to-cruise harmonic crossover, throttle rev-up bursts, deceleration
// exhaust crackle/burble, and subtle gear-shift pops.
// Zero external MP3 dependency; unlocks safely on first user gesture.
const MAX_SPEED = 26;
const REV_DVDT_THRESHOLD = 6.5;
const DECEL_DVDT_THRESHOLD = 5.5;
const DECEL_MIN_SPEED = 3.2;
const SHIFT_DVDT_THRESHOLD = 2.0;
const GEAR_THRESHOLDS = [0.18, 0.42, 0.68];
const MAX_CATCHUP_PULSES = 4;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function gearForNorm(norm: number): number {
  let g = 0;
  for (const threshold of GEAR_THRESHOLDS) {
    if (norm >= threshold) g++;
  }
  return g;
}

export function createBulletAudio() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let crackleBuffer: AudioBuffer | null = null;
  let active = false;
  let nextPulse = 0;
  let pulseCount = 0;

  let prevSpeed = 0;
  let smoothNorm = 0;
  let revEnergy = 0;
  let decelEnergy = 0;
  let shiftDip = 0;
  let currentGear = 0;
  let lastTickTime = 0;
  let lastRevAt = -10;
  let lastCrackleAt = -10;
  let lastShiftAt = -10;

  function makeNoiseBuffer(c: AudioContext, duration: number, decay: number): AudioBuffer {
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function makeCrackleBuffer(c: AudioContext, duration: number): AudioBuffer {
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // Soft window on the leading edge prevents click transients
      const env = Math.min(1, t * 28) * Math.pow(1 - t, 3.1);
      const spike = Math.random() < 0.14 ? 1.45 : 0.72;
      data[i] = (Math.random() * 2 - 1) * env * spike;
    }
    return buf;
  }

  function detachOnEnded(
    source: AudioScheduledSourceNode,
    ...extra: AudioNode[]
  ) {
    source.onended = () => {
      for (const node of [source, ...extra]) {
        try {
          node.disconnect();
        } catch {
          // Node may already be torn down with its context
        }
      }
    };
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    // Two buffers allocated once per context and reused for every burst
    noiseBuffer = makeNoiseBuffer(ctx, 0.14, 1.6);
    crackleBuffer = makeCrackleBuffer(ctx, 0.075);
    return ctx;
  }

  function resetMotionState() {
    prevSpeed = 0;
    smoothNorm = 0;
    revEnergy = 0;
    decelEnergy = 0;
    shiftDip = 0;
    currentGear = 0;
    lastTickTime = 0;
    lastRevAt = -10;
    lastCrackleAt = -10;
    lastShiftAt = -10;
    pulseCount = 0;
  }

  function triggerThump(at: number, intensity: number, rev: number, decel: number) {
    if (!ctx || !master || !noiseBuffer) return;
    const n = clamp01(intensity);
    const heat = clamp01(n + rev * 0.28);

    // Smooth three-zone harmonic crossover weights (idle dug-dug -> mid -> cruise)
    const idleW = 1 - smoothstep(0.18, 0.62, n);
    const midW = smoothstep(0.1, 0.45, n) * (1 - smoothstep(0.62, 1.0, n));
    const cruiseW = smoothstep(0.42, 0.95, n);

    // Compensate per-pulse gain as overlapping pulses get denser at high RPM
    const overlapComp = 1 / (1 + n * 0.3);
    // Slightly tighter tail at higher speed so cruise stays crisp, not muddy
    const tailScale = 1 - n * 0.34;
    // Slight warm dip on overrun / deceleration
    const loadScale = 1 - decel * 0.14;

    // Deep long-stroke UCE 349cc combustion punch (sub-bass 44–88 Hz drop)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    const baseFreq = 58 + n * 32 + rev * 16;
    osc.frequency.setValueAtTime(baseFreq, at);
    osc.frequency.exponentialRampToValueAtTime(
      29 + n * 14 + rev * 5,
      at + 0.105 * tailScale,
    );

    const punchPeak = (0.76 * idleW + 0.68 * midW + 0.56 * cruiseW + heat * 0.18) * overlapComp * loadScale;
    oscGain.gain.setValueAtTime(0.0001, at);
    oscGain.gain.linearRampToValueAtTime(punchPeak, at + 0.01);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.145 * tailScale);

    osc.connect(oscGain);
    oscGain.connect(master);
    detachOnEnded(osc, oscGain);
    osc.start(at);
    osc.stop(at + 0.155 * tailScale + 0.005);

    // Metallic silencer harmonic body — swells smoothly through mid-range and cruise
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(112 + n * 58 + rev * 24, at);
    sub.frequency.exponentialRampToValueAtTime(
      49 + n * 21 + rev * 8,
      at + 0.088 * tailScale,
    );
    const bodyPeak = (0.16 * idleW + 0.34 * midW + 0.32 * cruiseW + heat * 0.12) * overlapComp * loadScale;
    subGain.gain.setValueAtTime(0.0001, at);
    subGain.gain.linearRampToValueAtTime(bodyPeak, at + 0.009);
    subGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.098 * tailScale);
    sub.connect(subGain);
    subGain.connect(master);
    detachOnEnded(sub, subGain);
    sub.start(at);
    sub.stop(at + 0.108 * tailScale + 0.005);

    // Exhaust bark / chuff burst with click-free attack ramp
    const dur = 0.072 * tailScale;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(145 + n * 255 + rev * 135 - decel * 25, at);
    filter.Q.setValueAtTime(2.2 - n * 0.55, at);

    const barkPeak = (0.22 * idleW + 0.3 * midW + 0.36 * cruiseW + rev * 0.18) * overlapComp * loadScale;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, at);
    nGain.gain.linearRampToValueAtTime(barkPeak, at + 0.005);
    nGain.gain.exponentialRampToValueAtTime(0.0001, at + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(master);
    detachOnEnded(noise, filter, nGain);
    noise.start(at);
    noise.stop(at + dur + 0.01);
  }

  function triggerDecelCrackle(at: number, strength: number) {
    if (!ctx || !master || !crackleBuffer) return;
    const s = Math.max(0.2, Math.min(1, strength));
    // Emit 2–3 soft, irregularly spaced exhaust overrun pops per cluster
    const pops = s > 0.65 ? 3 : 2;
    let offset = 0;
    for (let i = 0; i < pops; i++) {
      const start = at + offset;
      const popScale = s * (0.68 + Math.random() * 0.36) * (i === 0 ? 1 : 0.78);
      const dur = 0.042 + Math.random() * 0.028;

      const noise = ctx.createBufferSource();
      noise.buffer = crackleBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const fStart = 280 + Math.random() * 240 + s * 110;
      filter.frequency.setValueAtTime(fStart, start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, fStart * 0.48), start + dur);
      filter.Q.setValueAtTime(2.3 + Math.random() * 0.8, start);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, start);
      nGain.gain.linearRampToValueAtTime(0.26 * popScale, start + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      detachOnEnded(noise, filter, nGain);
      noise.start(start);
      noise.stop(start + dur + 0.01);

      // Subtle hollow pipe burble under the crackle
      const burble = ctx.createOscillator();
      const bGain = ctx.createGain();
      burble.type = "sine";
      const bFreq = 92 + Math.random() * 32;
      burble.frequency.setValueAtTime(bFreq, start);
      burble.frequency.exponentialRampToValueAtTime(48, start + 0.042);

      bGain.gain.setValueAtTime(0.0001, start);
      bGain.gain.linearRampToValueAtTime(0.09 * popScale, start + 0.004);
      bGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.048);

      burble.connect(bGain);
      bGain.connect(master);
      detachOnEnded(burble, bGain);
      burble.start(start);
      burble.stop(start + 0.055);

      offset += 0.048 + Math.random() * 0.046;
    }
  }

  function triggerRevBurst(at: number, strength: number) {
    if (!ctx || !master || !noiseBuffer) return;
    const s = Math.max(0.25, Math.min(1, strength));

    // Warm ascending throttle bark sweep
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(78 + s * 22, at);
    osc.frequency.exponentialRampToValueAtTime(148 + s * 56, at + 0.09);
    osc.frequency.exponentialRampToValueAtTime(92, at + 0.19);

    const oscFilter = ctx.createBiquadFilter();
    oscFilter.type = "lowpass";
    oscFilter.frequency.setValueAtTime(320 + s * 300, at);
    oscFilter.Q.setValueAtTime(1.8, at);

    oscGain.gain.setValueAtTime(0.0001, at);
    oscGain.gain.linearRampToValueAtTime(0.16 * s, at + 0.018);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(master);
    detachOnEnded(osc, oscFilter, oscGain);
    osc.start(at);
    osc.stop(at + 0.21);

    // Filtered intake/exhaust whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(240 + s * 140, at);
    filter.frequency.exponentialRampToValueAtTime(620 + s * 360, at + 0.11);
    filter.Q.setValueAtTime(1.6, at);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, at);
    nGain.gain.linearRampToValueAtTime(0.2 * s, at + 0.015);
    nGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(master);
    detachOnEnded(noise, filter, nGain);
    noise.start(at);
    noise.stop(at + 0.14);
  }

  function triggerShiftPop(at: number, strength: number) {
    if (!ctx || !master || !noiseBuffer) return;
    const s = Math.max(0.3, Math.min(1, strength));

    // Crisp muffled exhaust pop on upshift
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420 + s * 180, at);
    filter.frequency.exponentialRampToValueAtTime(140, at + 0.065);
    filter.Q.setValueAtTime(2.6, at);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, at);
    nGain.gain.linearRampToValueAtTime(0.28 * s, at + 0.006);
    nGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(master);
    detachOnEnded(noise, filter, nGain);
    noise.start(at);
    noise.stop(at + 0.085);

    // Subtle low-mid clutch/drivetrain thud
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(135, at);
    thud.frequency.exponentialRampToValueAtTime(48, at + 0.055);
    tGain.gain.setValueAtTime(0.0001, at);
    tGain.gain.linearRampToValueAtTime(0.2 * s, at + 0.005);
    tGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.065);
    thud.connect(tGain);
    tGain.connect(master);
    detachOnEnded(thud, tGain);
    thud.start(at);
    thud.stop(at + 0.07);
  }

  function setEnabled(enabled: boolean) {
    active = enabled;
    if (!enabled) {
      resetMotionState();
      if (ctx && master) {
        master.gain.setTargetAtTime(0.22, ctx.currentTime, 0.08);
      }
      return;
    }
    const c = ensureContext();
    if (!c) return;
    if (c.state === "suspended") void c.resume();
    resetMotionState();
    lastTickTime = c.currentTime;
    nextPulse = c.currentTime + 0.02;
  }

  function tick(speed: number) {
    if (!active || !ctx || !master || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const clampedSpeed = Math.max(0, speed);
    const rawNorm = Math.min(1, clampedSpeed / MAX_SPEED);

    const rawDt = lastTickTime > 0 ? now - lastTickTime : 0;
    const dt = rawDt > 0.001 && rawDt < 0.25 ? rawDt : 0;
    lastTickTime = now;

    if (dt > 0) {
      const dvdt = (clampedSpeed - prevSpeed) / dt;
      // Exponential decay for transient rev energy, decel burble, and upshift RPM dip
      revEnergy *= Math.exp(-dt * 4.2);
      decelEnergy *= Math.exp(-dt * 3.1);
      shiftDip *= Math.exp(-dt * 7.5);

      // Smooth idle-to-high-speed interpolation
      const followRate = rawNorm > smoothNorm ? 7.5 : 4.6;
      smoothNorm += (rawNorm - smoothNorm) * (1 - Math.exp(-dt * followRate));

      if (dvdt > REV_DVDT_THRESHOLD) {
        const surge = Math.min(1, (dvdt - REV_DVDT_THRESHOLD) / 22);
        revEnergy = Math.min(1, Math.max(revEnergy, 0.35 + surge * 0.65));
        if (now - lastRevAt > 0.24) {
          triggerRevBurst(now, 0.4 + surge * 0.6);
          lastRevAt = now;
        }
      }

      if (dvdt < -DECEL_DVDT_THRESHOLD && prevSpeed > DECEL_MIN_SPEED) {
        const drop = Math.min(1, (-dvdt - DECEL_DVDT_THRESHOLD) / 20);
        const speedFactor = clamp01(prevSpeed / (MAX_SPEED * 0.65));
        const strength = clamp01((0.3 + drop * 0.7) * (0.45 + speedFactor * 0.55));
        decelEnergy = Math.min(1, Math.max(decelEnergy, strength));
        const cooldown = 0.26 - strength * 0.09;
        if (now - lastCrackleAt > cooldown) {
          triggerDecelCrackle(now, strength);
          lastCrackleAt = now;
        }
      }

      const gear = gearForNorm(rawNorm);
      if (gear > currentGear && dvdt > SHIFT_DVDT_THRESHOLD && now - lastShiftAt > 0.28) {
        const popStrength = Math.min(1, 0.45 + dvdt / 30);
        triggerShiftPop(now, popStrength);
        shiftDip = 0.14;
        lastShiftAt = now;
      }
      currentGear = gear;
    } else {
      smoothNorm = rawNorm;
      currentGear = gearForNorm(rawNorm);
    }
    prevSpeed = clampedSpeed;

    // Smooth master gain glide from idle dug-dug to fuller high-speed campus gedi
    const targetGain = 0.22 + smoothNorm * 0.13 + revEnergy * 0.045 + decelEnergy * 0.02;
    master.gain.setTargetAtTime(targetGain, now, 0.065);

    const effNorm = clamp01(smoothNorm - shiftDip + revEnergy * 0.1);
    // Authentic irregular idle Bullet "dug-dug" (~3.0 Hz) -> fast cruising roar (~14.0 Hz)
    const pulseRate = 3.0 + effNorm * 11.0;
    // Smoothly fade out the idle lope instead of snapping at a hard threshold
    const jitterBlend = 1 - smoothstep(0.04, 0.28, effNorm);
    if (nextPulse < now - 0.15) nextPulse = now;
    let catchUp = 0;
    while (nextPulse < now + 0.06 && catchUp < MAX_CATCHUP_PULSES) {
      const jitter = 1 + jitterBlend * (pulseCount % 2 === 0 ? -0.08 : 0.09);
      triggerThump(nextPulse, effNorm, revEnergy, decelEnergy);
      nextPulse += jitter / pulseRate;
      pulseCount++;
      catchUp++;
    }
    // Drop any remaining backlog after a long pause so the tab-resume never bursts
    if (nextPulse < now) nextPulse = now;
  }

  function dispose() {
    active = false;
    resetMotionState();
    noiseBuffer = null;
    crackleBuffer = null;
    if (ctx) {
      void ctx.close();
      ctx = null;
      master = null;
    }
  }

  return { setEnabled, tick, dispose };
}
