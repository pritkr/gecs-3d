export function constrainedDevice(
  touch: boolean,
  memory: number | undefined,
  cores: number,
) {
  return (
    (memory !== undefined && memory <= 2) ||
    (touch &&
      (cores <= 4 || (memory !== undefined && memory <= 4 && cores < 8)))
  );
}

export const presets = ["Auto", "Beautiful", "Performance"] as const;
export type Preset = (typeof presets)[number];

export function preference(): Preset {
  try {
    const saved = localStorage.getItem("gec.quality");
    return presets.find((name) => name === saved) ?? "Auto";
  } catch {
    return "Auto";
  }
}

// Require consecutive windows so one shader compile never resizes the canvas.
export class MobileQuality {
  private tier = 0;
  private boost = 0;
  constructor(
    public preset: Preset = "Auto",
    private capable = false,
  ) {}

  select(preset: Preset) {
    this.preset = preset;
    this.fast = this.slow = this.boost = this.tier = 0;
  }

  get beautiful() {
    return this.preset === "Beautiful" || this.boost === 2;
  }

  get detail() {
    if (this.preset === "Performance") return 0;
    return this.beautiful ? 2 : this.boost;
  }
  private slow = 0;
  private fast = 0;

  get scale() {
    return [1, 0.88, 0.76][this.tier]!;
  }

  sample(fps: number, late = 0) {
    const target = this.detail > 0 ? 43 : 27;
    this.slow = fps < target || late > 0.18 ? this.slow + 1 : 0;
    this.fast = fps > (this.tier ? 44 : 54) && late < 0.04 ? this.fast + 1 : 0;
    if (this.slow >= 3 && this.boost) this.boost--;
    else if (this.slow >= 3 && this.tier < 2) this.tier++;
    else if (this.fast >= 12 && this.tier > 0) this.tier--;
    else if (
      this.fast >= 12 &&
      this.capable &&
      this.preset === "Auto" &&
      this.boost < 2
    )
      this.boost++;
    else return false;
    this.slow = this.fast = 0;
    return true;
  }
}
