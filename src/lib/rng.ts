import { RngNodeRequest, RngResolution, RngValue } from "@/types";

// Seeded PRNG (mulberry32) — deterministic, not Math.random()
function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export interface RngPolicy {
  crit: boolean;
  damageRoll: "min" | "avg" | "max";
  accuracy: "hit" | "miss" | "roll";
  secondary: "proc" | "no-proc" | "roll";
  speedTie: "p1" | "p2" | "roll";
}

export const DEFAULT_POLICY: RngPolicy = {
  crit: false,
  damageRoll: "avg",
  accuracy: "hit",
  secondary: "no-proc",
  speedTie: "p1",
};

export type ForcedOverrides = Partial<Record<string, RngValue>>;

export class RngController {
  private rand: (() => number) | null = null;
  private log: RngResolution[] = [];

  constructor(
    private policy: RngPolicy = DEFAULT_POLICY,
    private forced: ForcedOverrides = {},
    seed?: number,
  ) {
    if (seed !== undefined) this.rand = mulberry32(seed);
  }

  resolve(req: RngNodeRequest): RngValue {
    // 1. Forced override
    if (req.kind in this.forced) {
      const value = this.forced[req.kind]!;
      this.log.push({ request: req, value, mode: "forced" });
      return value;
    }

    // 2. Policy default
    const policyValue = this.applyPolicy(req);
    if (policyValue !== undefined) {
      this.log.push({ request: req, value: policyValue, mode: "policy" });
      return policyValue;
    }

    // 3. Seeded PRNG
    if (!this.rand) throw new Error(`No seeded RNG and no policy for node "${req.kind}"`);
    const value = this.resolveSeeded(req);
    this.log.push({ request: req, value, mode: "seeded" });
    return value;
  }

  private applyPolicy(req: RngNodeRequest): RngValue | undefined {
    switch (req.kind) {
      case "crit": return this.policy.crit;
      case "accuracy": return this.policy.accuracy === "hit" ? true : this.policy.accuracy === "miss" ? false : undefined;
      case "secondary": return this.policy.secondary === "proc" ? true : this.policy.secondary === "no-proc" ? false : undefined;
      case "speedTie": return this.policy.speedTie === "p1" ? true : this.policy.speedTie === "p2" ? false : undefined;
      case "damageRoll": {
        const rolls = [85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100];
        if (this.policy.damageRoll === "min") return rolls[0] / 100;
        if (this.policy.damageRoll === "max") return rolls[15] / 100;
        if (this.policy.damageRoll === "avg") return rolls.reduce((a, b) => a + b, 0) / rolls.length / 100;
        return undefined;
      }
      default: return undefined;
    }
  }

  private resolveSeeded(req: RngNodeRequest): RngValue {
    const r = this.rand!();
    switch (req.kind) {
      case "crit": return r < (1 / 24);
      case "accuracy": return r < ((req.context.accuracy as number) / 100);
      case "damageRoll": { const idx = Math.floor(r * 16); return [85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100][idx] / 100; }
      case "secondary": return r < (req.context.chance as number);
      case "statusProc": return r < (req.context.chance as number);
      case "paraImmobilize": return r < (req.context.rate as number);
      case "confusionHit": return r < (req.context.rate as number);
      case "speedTie": return r < 0.5;
      case "multiHit": { const n = Math.floor(r * 4); return [2, 2, 3, 3, 4, 5][n] ?? 2; }
      case "flinch": return r < (req.context.chance as number);
      default: return r;
    }
  }

  flushLog(): RngResolution[] {
    const out = this.log;
    this.log = [];
    return out;
  }

  withForced(overrides: ForcedOverrides): RngController {
    return new RngController(this.policy, { ...this.forced, ...overrides }, undefined);
  }
}
