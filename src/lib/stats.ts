import { StatKey, StatTable } from "@/types";
import { gen9 } from "./dex";

const NATURE_MODS: Record<string, Partial<Record<StatKey, number>>> = {
  adamant:  { atk: 1.1, spa: 0.9 },
  bashful:  {},
  bold:     { def: 1.1, atk: 0.9 },
  brave:    { atk: 1.1, spe: 0.9 },
  calm:     { spd: 1.1, atk: 0.9 },
  careful:  { spd: 1.1, spa: 0.9 },
  docile:   {},
  gentle:   { spd: 1.1, def: 0.9 },
  hardy:    {},
  hasty:    { spe: 1.1, def: 0.9 },
  impish:   { def: 1.1, spa: 0.9 },
  jolly:    { spe: 1.1, spa: 0.9 },
  lax:      { def: 1.1, spd: 0.9 },
  lonely:   { atk: 1.1, def: 0.9 },
  mild:     { spa: 1.1, def: 0.9 },
  modest:   { spa: 1.1, atk: 0.9 },
  naive:    { spe: 1.1, spd: 0.9 },
  naughty:  { atk: 1.1, spd: 0.9 },
  quiet:    { spa: 1.1, spe: 0.9 },
  quirky:   {},
  rash:     { spa: 1.1, spd: 0.9 },
  relaxed:  { def: 1.1, spe: 0.9 },
  sassy:    { spd: 1.1, spe: 0.9 },
  serious:  {},
  timid:    { spe: 1.1, atk: 0.9 },
};

export const NATURES = Object.keys(NATURE_MODS);

export function calcStat(base: number, iv: number, ev: number, level: number, nature: string, stat: StatKey): number {
  if (stat === "hp") {
    return Math.floor((2 * base + iv + Math.floor(ev / 4)) * level / 100 + level + 10);
  }
  const mod = NATURE_MODS[nature.toLowerCase()]?.[stat] ?? 1;
  return Math.floor(Math.floor((2 * base + iv + Math.floor(ev / 4)) * level / 100 + 5) * mod);
}

export function calcAllStats(species: string, ivs: StatTable, evs: StatTable, nature: string): StatTable {
  const sp = gen9.species.get(species);
  if (!sp) return { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const bs = sp.baseStats as Record<string, number>;
  return {
    hp:  calcStat(bs.hp,  ivs.hp,  evs.hp,  50, nature, "hp"),
    atk: calcStat(bs.atk, ivs.atk, evs.atk, 50, nature, "atk"),
    def: calcStat(bs.def, ivs.def, evs.def, 50, nature, "def"),
    spa: calcStat(bs.spa, ivs.spa, evs.spa, 50, nature, "spa"),
    spd: calcStat(bs.spd, ivs.spd, evs.spd, 50, nature, "spd"),
    spe: calcStat(bs.spe, ivs.spe, evs.spe, 50, nature, "spe"),
  };
}
