import { gen9 } from "./dex";

const CACHE_NAME = "pokeapi-art-v1";
const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

export function artUrl(num: number): string {
  return `${BASE}/${num}.png`;
}

export async function resolveArt(species: string): Promise<string | null> {
  const sp = gen9.species.get(species);
  if (!sp || sp.num <= 0) return null;

  const url = artUrl(sp.num);

  if (typeof caches !== "undefined") {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url);
    if (cached) return url;
    try {
      const res = await fetch(url);
      if (res.ok) { await cache.put(url, res.clone()); }
    } catch { /* network unavailable */ }
  }

  return url;
}
