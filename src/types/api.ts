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

export interface PokemonTypeEntry {
  type: {
    name: string;
  };
}

export interface PokemonDetailResponse {
  id: number;
  name: string;
  abilities: PokemonAbilityEntry[];
  types: PokemonTypeEntry[];
  sprites: {
    other?: {
      "official-artwork"?: {
        front_default?: string | null;
      };
    };
  };
}

export const POKEMON_IMAGE_BASE =
  "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork";

export interface Pokemon {
  id: number;
  name: string;
  imageUrl: string;
  abilities: string[];
  types: string[];
}

export function toPokemon(item: PokemonListItem, detail?: PokemonDetailResponse): Pokemon {
  const pathParts = item.url.split("/").filter(Boolean);
  const rawId = Number(pathParts[pathParts.length - 1] ?? "0");
  const id = Number.isFinite(rawId) && rawId > 0 ? rawId : 0;
  const placeholder = "/pokemon-placeholder.svg";

  const imageUrl =
    detail?.sprites.other?.["official-artwork"]?.front_default ??
    (id > 0 ? `${POKEMON_IMAGE_BASE}/${id}.png` : placeholder);

  return {
    id,
    name: item.name,
    imageUrl,
    abilities: detail?.abilities?.map((entry) => entry.ability.name) ?? [],
    types: detail?.types?.map((entry) => entry.type.name) ?? [],
  };
}
