export interface PokemonListItem {
  name: string;
  url: string;
}

export interface PokemonListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: PokemonListItem[];
}

export interface PokemonAbilityEntry {
  ability: {
    name: string;
    url: string;
  };
}

export interface PokemonDetailResponse {
  id: number;
  name: string;
  abilities: PokemonAbilityEntry[];
  sprites: {
    other?: {
      "official-artwork"?: {
        front_default?: string | null;
      };
    };
  };
}

export interface Pokemon {
  id: number;
  name: string;
  imageUrl: string;
  abilities: string[];
}

export function toPokemon(item: PokemonListItem, detail?: PokemonDetailResponse): Pokemon {
  const pathParts = item.url.split("/").filter(Boolean);
  const rawId = Number(pathParts[pathParts.length - 1] ?? "0");
  const id = Number.isFinite(rawId) && rawId > 0 ? rawId : 0;
  const placeholder = "https://placehold.co/256x256/E2E8F0/475569?text=Pokémon";

  // Use the official Pokémon CDN instead of the GitHub-hosted sprite endpoint,
  // because the GitHub raw URLs are often rate-limited and return 429s in browsers.
  const imageUrl =
    id > 0
      ? `https://assets.pokemon.com/assets/cms2/img/pokedex/detail/${String(id).padStart(3, "0")}.png`
      : placeholder;

  return {
    id,
    name: item.name,
    imageUrl,
    abilities: detail?.abilities?.map((entry) => entry.ability.name) ?? [],
  };
}
