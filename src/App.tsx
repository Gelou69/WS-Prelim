import { useEffect, useMemo, useReducer, useState } from "react";
import { useFetch } from "./hooks/useFetch";
import { useTheme } from "./contexts/ThemeContext";
import { Card } from "./components/Card";
import { ItemList } from "./components/ItemList";
import { SearchBar } from "./components/SearchBar";
import {
  toPokemon,
  type Pokemon,
  type PokemonDetailResponse,
  type PokemonListResponse,
} from "./types/api";
import "./App.css";

const PAGE_SIZE = 20;
const API_BASE = "https://pokeapi.co/api/v2/pokemon";
const ALL_CATEGORIES = "all";

// ---- useReducer: favorites -------------------------------------------
// A Set is genuinely "complex state" — toggling one favorite must not
// mutate the old set (React needs a new reference to detect the change),
// so this is exactly the kind of update logic useReducer is meant for.

interface FavoritesState {
  favorites: Set<string>;
}

type FavoritesAction = { type: "toggle"; name: string };

function favoritesReducer(state: FavoritesState, action: FavoritesAction): FavoritesState {
  switch (action.type) {
    case "toggle": {
      const next = new Set(state.favorites);
      if (next.has(action.name)) {
        next.delete(action.name);
      } else {
        next.add(action.name);
      }
      return { favorites: next };
    }
    default:
      return state;
  }
}

function App() {
  const { theme, toggleTheme } = useTheme();
  const [favState, dispatch] = useReducer(favoritesReducer, { favorites: new Set<string>() });

  const [searchTerm, setSearchTerm] = useState("");
  const [showFavorites, setShowFavorites] = useState(false);
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [offset, setOffset] = useState(0);
  const [allPokemon, setAllPokemon] = useState<Pokemon[]>([]);
  const [previewPokemon, setPreviewPokemon] = useState<Pokemon | null>(null);

  const url = `${API_BASE}?limit=${PAGE_SIZE}&offset=${offset}`;
  const fetchState = useFetch<PokemonListResponse>(url);
  const isLoadingScreen = fetchState.status === "loading" && allPokemon.length === 0;

  // Whenever a page finishes loading, fetch the per-Pokemon details for abilities
  // and fold the enriched list into the running state.
  useEffect(() => {
    if (fetchState.status !== "success") {
      return;
    }

    let isMounted = true;

    Promise.all(
      fetchState.data.results.map(async (item) => {
        try {
          const response = await fetch(item.url);
          if (!response.ok) {
            return toPokemon(item);
          }

          const detail = (await response.json()) as PokemonDetailResponse;
          return toPokemon(item, detail);
        } catch {
          return toPokemon(item);
        }
      }),
    )
      .then((pagePokemon) => {
        if (!isMounted) {
          return;
        }

        setAllPokemon((prev) => {
          const seen = new Set(prev.map((p) => p.name));
          const fresh = pagePokemon.filter((p) => !seen.has(p.name));
          return [...prev, ...fresh];
        });
      })
      .catch(() => {
        if (isMounted) {
          setAllPokemon((prev) => prev);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [fetchState]);

  const hasNextPage = fetchState.status === "success" ? fetchState.data.next !== null : true;

  const favoritePokemon = useMemo(
    () => allPokemon.filter((p) => favState.favorites.has(p.name)),
    [allPokemon, favState.favorites],
  );

  const filtered = useMemo(() => {
    const source = showFavorites ? favoritePokemon : allPokemon;
    const term = searchTerm.trim().toLowerCase();
    return source.filter((p) => {
      const matchesSearch = !term || p.name.includes(term);
      const matchesCategory = category === ALL_CATEGORIES || p.types.includes(category);
      return matchesSearch && matchesCategory;
    });
  }, [allPokemon, category, favoritePokemon, searchTerm, showFavorites]);

  const categories = useMemo(
    () => Array.from(new Set(allPokemon.flatMap((pokemon) => pokemon.types))).sort(),
    [allPokemon],
  );

  const isInitialLoad = fetchState.status === "loading" && allPokemon.length === 0;
  const isLoadingMore = fetchState.status === "loading" && allPokemon.length > 0;

  if (isLoadingScreen) {
    return (
      <div className={`app app--${theme} app--loading`}>
        <div className="loading-screen">
          <img className="loading-screen__logo" src="/logo.png" alt="Pokeball logo" />
          <div className="loading-screen__text">Loading Pokémon...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`app app--${theme}`}>
      <header className="app__header">
        <div className="app__brand">
          <img className="brand-logo" src="/logo.png" alt="Pokeball logo" />
          <h1>Choose your favorite pokemon</h1>
        </div>
        <button className="theme-toggle" onClick={toggleTheme}>
          {theme === "light" ? "🌙 Dark mode" : "☀️ Light mode"}
        </button>
      </header>

      <SearchBar
        value={searchTerm}
        onChange={setSearchTerm}
        placeholder="Search Pokemon by name..."
      />

      <div className="toolbar" aria-label="Pokemon filters">
        <button
          className={`filter-toggle ${!showFavorites ? "filter-toggle--active" : ""}`}
          type="button"
          onClick={() => setShowFavorites(false)}
        >
          All Pokémon
        </button>
        <button
          className={`filter-toggle ${showFavorites ? "filter-toggle--active" : ""}`}
          type="button"
          onClick={() => setShowFavorites(true)}
        >
          Favorites ({favState.favorites.size})
        </button>
      </div>

      <div className="category-bar" aria-label="Pokemon categories">
        <span className="category-bar__label">Categories</span>
        <button
          className={`category-button ${category === ALL_CATEGORIES ? "category-button--active" : ""}`}
          type="button"
          onClick={() => setCategory(ALL_CATEGORIES)}
        >
          All types
        </button>
        {categories.map((type) => (
          <button
            className={`category-button ${category === type ? "category-button--active" : ""}`}
            type="button"
            key={type}
            onClick={() => setCategory(type)}
          >
            {capitalize(type)}
          </button>
        ))}
      </div>

      {/* ---- discriminated-union-driven conditional rendering ---- */}
      {isInitialLoad && <p className="status status--loading">Loading Pokemon...</p>}

      {fetchState.status === "error" && allPokemon.length === 0 && (
        <p className="status status--error">Something went wrong: {fetchState.error}</p>
      )}

      {!isInitialLoad && (
        <>
          <ItemList
            items={filtered}
            getKey={(p) => p.id}
            emptyMessage={
              showFavorites
                ? "No favorites yet. Tap a card to favorite it."
                : category !== ALL_CATEGORIES
                  ? `No ${capitalize(category)} Pokemon match these filters.`
                  : "No Pokemon match your search."
            }
            renderItem={(p) => (
              <Card
                title={capitalize(p.name)}
                subtitle={`#${p.id.toString().padStart(3, "0")}`}
                imageUrl={p.imageUrl}
                onImageClick={() => setPreviewPokemon(p)}
                onClick={() => dispatch({ type: "toggle", name: p.name })}
              >
                <div className="card__meta">
                  {p.types.map((type) => (
                    <span className="type-badge" key={type}>{capitalize(type)}</span>
                  ))}
                </div>
                <div className="card__abilities" aria-label={`${capitalize(p.name)} abilities`}>
                  {p.abilities.length > 0 ? (
                    p.abilities.map((ability) => (
                      <span key={ability} className="card__ability">
                        {capitalize(ability)}
                      </span>
                    ))
                  ) : (
                    <span className="card__ability card__ability--empty">No abilities</span>
                  )}
                </div>

                <div className="card__actions">
                  <span className={`favorite ${favState.favorites.has(p.name) ? "favorite--on" : ""}`}>
                    {favState.favorites.has(p.name) ? "★ Favorited" : "☆ Tap to favorite"}
                  </span>

                  <button
                    className="view-image-btn"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setPreviewPokemon(p);
                    }}
                  >
                    View image
                  </button>
                </div>
              </Card>
            )}
          />

          {!searchTerm && !showFavorites && category === ALL_CATEGORIES && hasNextPage && (
            <button
              className="load-more"
              disabled={isLoadingMore}
              onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
            >
              {isLoadingMore ? "Loading..." : "Load more"}
            </button>
          )}

          {fetchState.status === "error" && allPokemon.length > 0 && (
            <p className="status status--error">
              Couldn't load more: {fetchState.error}
            </p>
          )}
        </>
      )}

      {previewPokemon && (
        <div className="image-modal" onClick={() => setPreviewPokemon(null)} role="dialog" aria-modal="true">
          <div className="image-modal__content" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="image-modal__close"
              onClick={() => setPreviewPokemon(null)}
              aria-label="Close image preview"
            >
              ✕
            </button>
            <img
              className="image-modal__image"
              src={previewPokemon.imageUrl}
              alt={capitalize(previewPokemon.name)}
            />
            <div className="image-modal__details">
              <h2>{capitalize(previewPokemon.name)}</h2>
              <div className="image-modal__measurements">
                <span>Height: <strong>{formatHeight(previewPokemon.height)}</strong></span>
                <span>Weight: <strong>{formatWeight(previewPokemon.weight)}</strong></span>
                <span>Base XP: <strong>{previewPokemon.baseExperience ?? "-"}</strong></span>
              </div>
              <div className="stat-list" aria-label={`${capitalize(previewPokemon.name)} base stats`}>
                {previewPokemon.stats.map((stat) => (
                  <div className="stat-row" key={stat.stat.name}>
                    <span className="stat-row__label">{statLabel(stat.stat.name)}</span>
                    <div className="stat-row__track">
                      <span
                        className="stat-row__fill"
                        style={{ width: `${Math.min((stat.base_stat / 255) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="stat-row__value">{stat.base_stat}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="app__footer">
        <p>{favState.favorites.size} favorite(s)</p>
      </footer>
    </div>
  );
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function statLabel(name: string): string {
  return name
    .split("-")
    .map(capitalize)
    .join("-");
}

function formatHeight(value: number): string {
  return value > 0 ? `${(value / 10).toFixed(1)} m` : "-";
}

function formatWeight(value: number): string {
  return value > 0 ? `${(value / 10).toFixed(1)} kg` : "-";
}

export default App;
