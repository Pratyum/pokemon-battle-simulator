import { calculate, Pokemon, Move, Field, Side } from "@smogon/calc";
import type { Weather, Terrain } from "@smogon/calc/dist/data/interface";
import { Generations } from "@pkmn/data";
import { Dex } from "@pkmn/dex";
import { BattlePokemon, FieldState, SideState } from "@/types";
import { RngController } from "./rng";

const gens = new Generations(Dex);
export const gen9calc = gens.get(9);

const WEATHER_MAP: Record<string, Weather> = { sun: "Sun", rain: "Rain", sand: "Sand", snow: "Snow" };
const TERRAIN_MAP: Record<string, Terrain> = { electric: "Electric", grassy: "Grassy", misty: "Misty", psychic: "Psychic" };

function toCalcPokemon(bp: BattlePokemon): Pokemon {
  const { set } = bp;
  const speciesName = (bp.megaEvolved && set.forme) ? set.forme : set.species;
  return new Pokemon(gen9calc, speciesName, {
    ability: set.ability,
    item: set.item,
    nature: set.nature,
    evs: set.evs,
    ivs: set.ivs,
    boosts: bp.boosts as Record<string, number>,
    status: bp.status,
    moves: set.moves.filter(Boolean) as string[],
  });
}

function toCalcField(field: FieldState, atkSide: SideState, defSide: SideState): Field {
  return new Field({
    weather: field.weather ? WEATHER_MAP[field.weather] : undefined,
    terrain: field.terrain ? TERRAIN_MAP[field.terrain] : undefined,
    attackerSide: new Side({
      isReflect: (atkSide.screens.reflect ?? 0) > 0,
      isLightScreen: (atkSide.screens.lightscreen ?? 0) > 0,
      isAuroraVeil: (atkSide.screens.auroraveil ?? 0) > 0,
      isTailwind: (atkSide.tailwind ?? 0) > 0,
    }),
    defenderSide: new Side({
      isReflect: (defSide.screens.reflect ?? 0) > 0,
      isLightScreen: (defSide.screens.lightscreen ?? 0) > 0,
      isAuroraVeil: (defSide.screens.auroraveil ?? 0) > 0,
      isTailwind: (defSide.tailwind ?? 0) > 0,
    }),
  });
}

export interface CalcResult {
  damage: number;
  desc: string;
  rolls: readonly number[];
}

export function calcDamage(
  attacker: BattlePokemon,
  defender: BattlePokemon,
  moveName: string,
  field: FieldState,
  atkSide: SideState,
  defSide: SideState,
  rng: RngController,
  isSpread: boolean,
): CalcResult {
  const result = calculate(
    gen9calc,
    toCalcPokemon(attacker),
    toCalcPokemon(defender),
    new Move(gen9calc, moveName),
    toCalcField(field, atkSide, defSide),
  );

  const rolls = Array.isArray(result.damage)
    ? (result.damage as readonly number[])
    : [result.damage as number];

  // Type immunity or other zero-damage cases — desc() asserts non-zero, so guard here
  if (rolls.every(r => r === 0)) {
    return { damage: 0, desc: "It had no effect!", rolls };
  }

  const rollFactor = rng.resolve({ kind: "damageRoll", context: { move: moveName } }) as number;
  const idx = Math.min(Math.floor(rollFactor * rolls.length), rolls.length - 1);
  let damage = rolls[idx] ?? 0;

  if (isSpread) damage = Math.floor(damage * 0.75);

  return { damage, desc: result.desc(), rolls };
}
