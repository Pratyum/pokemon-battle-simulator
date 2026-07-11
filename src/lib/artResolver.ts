// Resolves PokeAPI official artwork URLs and caches them in CacheStorage.
const CACHE_NAME = "pokeapi-art-v1";
const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

function pokeIdFromSpecies(species: string): number | null {
  // @pkmn/dex uses showdown ids; map to national dex number via dex
  try {
    const { gen9 } = require("./dex");
    const sp = gen9.species.get(species);
    return sp ? sp.num : null;
  } catch {
    return null;
  }
}

export async function resolveArt(species: string): Promise<string | null> {
  const num = pokeIdFromSpecies(species);
  if (!num || num <= 0) return null;

  const url = `${BASE}/${num}.png`;

  if (typeof caches !== "undefined") {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url);
    if (cached) return url;

    try {
      const res = await fetch(url);
      if (res.ok) {
        await cache.put(url, res.clone());
        return url;
      }
    } catch {
      return null;
    }
  }

  return url;
}

export function artUrl(num: number): string {
  return `${BASE}/${num}.png`;
}
