import { Generations } from "@pkmn/data";
import { Dex } from "@pkmn/dex";

const gens = new Generations(Dex);

export const gen9 = gens.get(9);

export function getDex() {
  return gen9;
}
