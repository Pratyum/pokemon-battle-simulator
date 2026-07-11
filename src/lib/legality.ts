import { PokemonSet, Team, LegalityError } from "@/types";
import { gen9 } from "./dex";
import { MEGA_STONES } from "@smogon/calc";

export function validateSet(set: PokemonSet): LegalityError[] {
  const errors: LegalityError[] = [];
  const evSum = Object.values(set.evs).reduce((a, b) => a + b, 0);

  if (evSum > 510) errors.push({ field: "evs", message: `EV total ${evSum} exceeds 510` });
  for (const [stat, val] of Object.entries(set.evs)) {
    if (val < 0 || val > 252) errors.push({ field: `evs.${stat}`, message: `${stat} EV ${val} must be 0–252` });
  }
  for (const [stat, val] of Object.entries(set.ivs)) {
    if (val < 0 || val > 31) errors.push({ field: `ivs.${stat}`, message: `${stat} IV ${val} must be 0–31` });
  }

  const sp = gen9.species.get(set.species);
  if (sp) {
    const legal = Object.values(sp.abilities) as string[];
    if (set.ability && !legal.includes(set.ability)) {
      errors.push({ field: "ability", message: `${set.ability} is not legal for ${sp.name}` });
    }
  }

  return errors;
}

export function validateTeam(members: PokemonSet[]): LegalityError[] {
  const errors: LegalityError[] = [];

  if (members.length > 6) errors.push({ field: "members", message: "Team cannot exceed 6 members" });

  const nums = new Set<number>();
  for (const m of members) {
    const sp = gen9.species.get(m.species);
    if (sp) {
      if (nums.has(sp.num)) errors.push({ field: "species", message: `Duplicate species: ${sp.name}` });
      nums.add(sp.num);
    }
  }

  const items = new Set<string>();
  let megaCount = 0;
  for (const m of members) {
    if (m.item) {
      const itemId = m.item.toLowerCase().replace(/[\s-]/g, "");
      if (items.has(itemId)) errors.push({ field: "item", message: `Duplicate item: ${m.item}` });
      items.add(itemId);
      if (m.item in MEGA_STONES) megaCount++;
    }
  }
  if (megaCount > 1) errors.push({ field: "item", message: "Only 1 Mega Stone allowed per team" });

  members.forEach((m, i) =>
    validateSet(m).forEach(e => errors.push({ ...e, field: `members[${i}].${e.field}` }))
  );

  return errors;
}

// Hook for future Reg M-A/M-B legal-set filter — plug in without touching legality.ts
export type LegalSetFilter = (set: PokemonSet) => LegalityError[];
let _regFilter: LegalSetFilter | null = null;
export const setRegFilter = (f: LegalSetFilter) => { _regFilter = f; };
export const applyRegFilter = (set: PokemonSet): LegalityError[] => _regFilter ? _regFilter(set) : [];
