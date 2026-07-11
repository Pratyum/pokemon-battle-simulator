// Champions VGC rate overrides. All values are probabilities (0–1).
// Update here as community data firms up — nowhere else.
export const CHAMPIONS_RATES = {
  paraImmobilize: 0.125,  // 12.5% vs SV's 25%
  sleepTurns: { min: 1, max: 3 },  // Champions uses shorter sleep
  freezeThaw: 0.2,        // 20% thaw per turn (same as Gen 9)
  confusion: 0.33,        // self-hit chance
  secondary: null,        // null = use @smogon/calc default per move
} as const;

export type ChampionsRates = typeof CHAMPIONS_RATES;
