import { catalog } from "./catalog.js";

export const picks = catalog.map((t) => ({ ...t, name: t.title }));
const cache = new Map(picks.map((t) => [t.id, t]));
const languages = new Intl.DisplayNames(["en"], { type: "language" });
export const language = (t) =>
  /^[a-z]{2,3}$/i.test(t.original_language)
    ? languages.of(t.original_language)
    : "";
export const format = (t) =>
  ["tv_series", "tv_miniseries", "tv_special"].includes(t.type)
    ? "TV show"
    : "Movie";
export const rating = (t) =>
  t.user_rating ? "★ " + Number(t.user_rating).toFixed(1) : "Unrated";
export const topRated = (a, b) => (b.user_rating || 0) - (a.user_rating || 0);

async function request(params, signal) {
  const res = await fetch(
    "/.netlify/functions/watchmode?" + new URLSearchParams(params),
    { signal },
  );
  if (!res.ok) throw Error("Live search unavailable");
  return res.json();
}
export async function details(title, signal) {
  if (cache.has(title.id)) return cache.get(title.id);
  try {
    const data = await request({ id: title.id }, signal);
    const full = { ...title, ...data, name: data.title || title.name };
    cache.set(title.id, full);
    return full;
  } catch {
    return title;
  }
}
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function discoverTitles(signal) {
  const pools = await Promise.all(
    ["movie", "tv_series"].map(async (discover) => {
      try {
        return await request({ discover }, signal);
      } catch {
        return [];
      }
    }),
  );
  const selected = pools.flatMap((pool) => shuffle(pool).slice(0, 12));
  // Space out detail lookups to stay below Watchmode's burst limit.
  const hydrated = [];
  for (let i = 0; i < selected.length && !signal?.aborted; i += 6) {
    const start = Date.now();
    const batch = selected.slice(i, i + 6);
    const results = await Promise.all(
      batch.map((t) => details({ ...t, name: t.title || t.name }, signal)),
    );
    hydrated.push(...results);
    const delay = 1100 - (Date.now() - start);
    if (delay > 0 && i + 6 < selected.length && !signal?.aborted) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  const fresh = hydrated.filter((t) => t.poster && t.name && t.genre_names);
  const titles = new Map();
  for (const type of ["movie", "tv_series"]) {
    const candidates = [...fresh, ...shuffle(picks)].filter(
      (t) => t.type === type,
    );
    const unique = new Map(candidates.map((t) => [t.id, t]));
    for (const t of [...unique.values()].slice(0, 12)) titles.set(t.id, t);
  }
  const items = shuffle([
    ...titles.values(),
    ...shuffle(picks)
      .filter((t) => !titles.has(t.id))
      .slice(0, 24 - titles.size),
  ]);
  return { items, offline: !fresh.length };
}

export async function searchTitles(q, signal) {
  const results = await request({ q }, signal);
  return Promise.all(
    results.map((t) =>
      details({ ...t, name: t.name || t.title || "Untitled" }, signal),
    ),
  );
}
const keys = ["my_saved_movies", "watched_movies"];
export function readLibrary() {
  const library = new Map();
  for (const key of keys) {
    try {
      const list = JSON.parse(localStorage.getItem(key));
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item?.id || !item.name) continue;
        library.set(item.id, {
          title: cache.get(item.id) || item,
          watched: key === keys[1],
          score: item.score || 0,
        });
      }
    } catch {
      continue;
    }
  }
  return library;
}
export function persist(library) {
  const entries = [...library.values()];
  for (const key of keys) {
    const items = entries
      .filter((e) => e.watched === (key === keys[1]))
      .map((e) => ({ ...e.title, score: e.score }));
    localStorage.setItem(key, JSON.stringify(items));
  }
}
export function filterTitles(list, f, library) {
  const sorts = {
    rating: topRated,
    personal: (a, b) =>
      (library.get(b.id)?.score || 0) - (library.get(a.id)?.score || 0),
    new: (a, b) => (b.year || 0) - (a.year || 0),
    old: (a, b) => (a.year || 9999) - (b.year || 9999),
    az: (a, b) => a.name.localeCompare(b.name),
  };
  const matches = list.filter(
    (t) =>
      (!f.type || format(t) === f.type) &&
      (!f.genre || t.genre_names?.includes(f.genre)) &&
      (!f.rating || t.user_rating >= Number(f.rating)) &&
      (!f.language || language(t) === f.language) &&
      (!f.year || String(t.year) === f.year),
  );
  return sorts[f.sort] ? matches.sort(sorts[f.sort]) : matches;
}
