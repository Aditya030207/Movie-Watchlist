import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  picks,
  discoverTitles,
  language,
  format,
  rating,
  topRated,
  readLibrary,
  persist,
  filterTitles,
  searchTitles,
  details,
} from "./movies.js";
import "./style.css";

function Art({ url, className, fallback }) {
  const [failed, setFailed] = useState(false);
  const src = failed ? fallback : url;
  return src ? (
    <img
      className={className}
      src={src}
      alt=""
      onError={() => setFailed(true)}
    />
  ) : null;
}
function Meta({ title }) {
  return (
    <div className="meta">
      <strong>{rating(title)}</strong>
      <span>{format(title)}</span>
      {title.year && <span>{title.year}</span>}
      {title.runtime_minutes > 0 && <span>{title.runtime_minutes} min</span>}
    </div>
  );
}
function Save({ title, library, change, open, small = false }) {
  const item = library.get(title.id);
  const label = item?.watched ? "Watched" : item ? "In watchlist" : "Watchlist";
  const action = item?.watched
    ? "Watched"
    : item
      ? "Remove from watchlist"
      : "Add to watchlist";
  return (
    <button
      className={(small ? "quick" : "primary") + (item ? " saved" : "")}
      aria-label={action + ": " + title.name}
      onClick={() => (item?.watched ? open(title) : change(title, "save"))}
    >
      {item ? "✓" : "+"}
      {!small && "  " + label}
    </button>
  );
}

function Spotlight({ featured, ...props }) {
  const [slide, setSlide] = useState(0);
  const t = featured[slide];
  function step(by) {
    setSlide((slide + by + featured.length) % featured.length);
  }
  return (
    <section id="spotlight" aria-label="Featured titles">
      <div id="feature" key={t.id}>
        <Art
          url={t.backdrop.replace("/w780/", "/w1280/")}
          fallback={t.backdrop}
          className="scene"
        />
        <div className="story">
          <small>Spotlight</small>
          <h2>{t.name}</h2>
          <Meta title={t} />
          <p>{t.plot_overview}</p>
          <div className="actions">
            <Save title={t} {...props} />
            <button className="secondary" onClick={() => props.open(t)}>
              More info
            </button>
          </div>
        </div>
      </div>
      <div className="pager">
        <button
          id="prev"
          aria-label="Previous feature"
          onClick={() => step(-1)}
        >
          ‹
        </button>
        <span>
          {slide + 1} / {featured.length}
        </span>
        <button id="next" aria-label="Next feature" onClick={() => step(1)}>
          ›
        </button>
      </div>
    </section>
  );
}
function Card({ title: t, ...props }) {
  const score = props.library.get(t.id)?.score;
  return (
    <article>
      <button className="title" onClick={() => props.open(t)}>
        <div className="poster">
          <span aria-hidden="true">{t.name}</span>
          <Art url={t.poster} className="cover" />
          {score > 0 && <b>You · {score}/10</b>}
        </div>
        <h3>{t.name}</h3>
        <span className="info">
          {[t.year, t.genre_names?.[0] || format(t)]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <strong className="badge">{rating(t)}</strong>
      </button>
      <Save title={t} small {...props} />
    </article>
  );
}
function Details({ title: t, close, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  const entry = props.library.get(t.id);
  return (
    <dialog
      ref={ref}
      aria-labelledby="detail-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <button
        id="close"
        aria-label="Close details"
        onClick={() => ref.current.close()}
      >
        ×
      </button>
      <div id="detail">
        <Art url={t.backdrop || t.poster} className="wide" />
        <div className="sheet">
          <h2 id="detail-title">{t.name}</h2>
          <Meta title={t} />
          <p className="genres">{t.genre_names?.join(" · ")}</p>
          <p>{t.plot_overview || "No synopsis available."}</p>
          <div className="actions">
            {entry?.watched ? (
              <>
                <button
                  className="primary"
                  onClick={() => props.change(t, "save")}
                >
                  Move to watchlist
                </button>
                <button
                  className="secondary"
                  onClick={() => props.change(t, "remove")}
                >
                  Remove
                </button>
              </>
            ) : (
              <>
                <Save title={t} {...props} />
                <button
                  className="secondary"
                  onClick={() => props.change(t, "watched")}
                >
                  Mark watched
                </button>
              </>
            )}
            {t.trailer?.startsWith("https://www.youtube.com/") && (
              <a
                className="secondary"
                href={t.trailer}
                target="_blank"
                rel="noopener"
              >
                ▶ Trailer
              </a>
            )}
          </div>
          <h3>
            {entry?.score
              ? "Your rating · " + entry.score + "/10"
              : "Rate to mark as watched"}
          </h3>
          <div className="scores">
            {Array.from({ length: 10 }, (_, i) => (
              <button
                key={i}
                className={i < entry?.score ? "lit" : ""}
                aria-label={"Rate " + (i + 1) + " out of 10"}
                onClick={() => props.change(t, "rate", i + 1)}
              >
                ★
              </button>
            ))}
          </div>
          {entry?.score > 0 && (
            <button
              className="clear-score"
              onClick={() => props.change(t, "rate", 0)}
            >
              Clear rating
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
function Filters({ heading, list, filters, setFilters }) {
  const [more, setMore] = useState(false);
  const count = [filters.language, filters.year, filters.rating].filter(
    Boolean,
  ).length;
  function select(id, label, placeholder, values) {
    return (
      <select
        id={id}
        aria-label={label}
        value={filters[id] || ""}
        onChange={(e) => setFilters({ ...filters, [id]: e.target.value })}
      >
        <option value="">{placeholder}</option>
        {Object.entries(values).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    );
  }
  function choices(values) {
    return Object.fromEntries(
      [...new Set(values.filter(Boolean))].sort().map((v) => [v, v]),
    );
  }
  return (
    <>
      <div className="toolbar">
        <h1>{heading}</h1>
        <div className="controls">
          {select("type", "Format", "All formats", {
            Movie: "Movies",
            "TV show": "TV shows",
          })}
          {select(
            "genre",
            "Genre",
            "All genres",
            choices(list.flatMap((t) => t.genre_names || [])),
          )}
          {select("sort", "Sort titles", "Recommended", {
            rating: "Top rated",
            personal: "My rating",
            new: "Newest",
            old: "Oldest",
            az: "A to Z",
          })}
          <button
            id="more"
            aria-expanded={more}
            aria-controls="filters"
            onClick={() => setMore(!more)}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 20 20"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.5"
            >
              <path d="M1 6h4m4 0h10M1 14h10m4 0h4" />
              <circle cx="7" cy="6" r="2" />
              <circle cx="13" cy="14" r="2" />
            </svg>
            Filters{count > 0 && " (" + count + ")"}
          </button>
        </div>
      </div>
      <div id="filters" hidden={!more}>
        {select("rating", "Minimum rating", "Any rating", {
          9: "9+ stars",
          8: "8+ stars",
          7: "7+ stars",
          6: "6+ stars",
        })}
        {select(
          "year",
          "Release year",
          "All years",
          choices(list.map((t) => t.year)),
        )}
        {select(
          "language",
          "Language",
          "All languages",
          choices(list.map(language)),
        )}
        <button id="clear" onClick={() => setFilters({})}>
          Reset all
        </button>
      </div>
    </>
  );
}
function App() {
  const [discovery, setDiscovery] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let active = true;
    discoverTitles(controller.signal)
      .then((data) => {
        if (active) setDiscovery(data);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);
  const recommendations = discovery?.items ?? [];
  const featured = recommendations.filter((t) => t.backdrop).slice(-4);

  const [library, setLibrary] = useState(readLibrary);
  const [view, setView] = useState("Explore");
  const [selected, open] = useState(null);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({});
  const [results, setResults] = useState([]);
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const timer = useRef();
  const pending = useRef();
  useEffect(() => {
    const sync = () => setLibrary(readLibrary());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    const missing = [...library.values()].filter((e) => !e.title.genre_names);
    if (!missing.length) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    Promise.all(missing.map((e) => details(e.title, controller.signal))).then(
      (items) => {
        if (controller.signal.aborted) return;
        const enriched = items.filter((t) => t.genre_names);
        if (!enriched.length) return;
        const updated = new Map(library);
        for (const title of enriched)
          updated.set(title.id, { ...library.get(title.id), title });
        setLibrary(updated);
      },
    );
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [library]);

  function change(title, action, score) {
    const next = new Map(library);
    const entry = next.get(title.id);
    let message;
    if ((action === "save" && entry && !entry.watched) || action === "remove") {
      next.delete(title.id);
      message = entry.watched
        ? "Removed from watched"
        : "Removed from watchlist";
    } else {
      const watched = action !== "save";
      next.set(title.id, { title, watched, score: score ?? entry?.score ?? 0 });
      message =
        action === "rate"
          ? "Rating updated"
          : watched
            ? "Marked as watched"
            : "Added to watchlist";
    }
    setLibrary(next);
    try {
      persist(next);
    } catch {
      message = "Browser storage unavailable. Changes are temporary.";
    }
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2400);
  }

  function navigate(next) {
    pending.current?.abort();
    pending.current = null;
    setView(next);
    setQuery("");
    setInput("");
    setFilters({});
    setNotice("");
    window.scrollTo(0, 0);
  }
  async function search(event) {
    event.preventDefault();
    const term = input.trim();
    if (!term) return navigate("Explore");
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const timeout = setTimeout(() => controller.abort(), 16000);
    const local = picks.filter((t) =>
      t.name.toLowerCase().includes(term.toLowerCase()),
    );
    setQuery(term);
    setResults(local);
    setFilters({});
    setNotice("Searching…");
    window.scrollTo(0, 0);
    try {
      const matches = await searchTitles(term, controller.signal);
      if (pending.current !== controller) return;
      setResults([
        ...new Map([...matches, ...local].map((t) => [t.id, t])).values(),
      ]);
      setNotice(
        matches.some((t) => !t.genre_names)
          ? "Some titles have limited details."
          : "",
      );
    } catch {
      if (pending.current === controller)
        setNotice(
          "Live search unavailable. Showing matches from the featured collection.",
        );
    } finally {
      clearTimeout(timeout);
    }
  }
  const explore = view === "Explore" && !query;
  const entries = [...library.values()];
  const list = query
    ? results
    : explore
      ? recommendations
      : entries
          .filter((e) => e.watched === (view === "Watched"))
          .reverse()
          .map((e) => e.title);
  const shown = filterTitles(list, filters, library);
  const props = { library, change, open };
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => navigate("Explore")}>
            <i />
            Reelmark
          </button>
          <nav aria-label="Library">
            {["Explore", "Watchlist", "Watched"].map((v) => (
              <button
                key={v}
                data-view={v}
                aria-pressed={!query && view === v}
                onClick={() => navigate(v)}
              >
                {v}
                {v === "Watchlist" && (
                  <>
                    {" "}
                    <span id="count">
                      {entries.filter((e) => !e.watched).length}
                    </span>
                  </>
                )}
              </button>
            ))}
          </nav>
          <form role="search" id="search" onSubmit={search}>
            <button aria-label="Search">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="m15 15 6 6" />
              </svg>
            </button>
            <input
              type="search"
              placeholder="Search titles"
              aria-label="Search movies and shows"
              maxLength={100}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (!e.target.value && query) navigate("Explore");
              }}
            />
          </form>
        </div>
      </header>
      <main className="wrap">
        {explore && !discovery && (
          <div className="loading-feature" aria-hidden="true" />
        )}
        {explore && featured.length > 0 && (
          <Spotlight featured={featured} {...props} />
        )}
        <Filters
          heading={
            query ? "Results for “" + query + "”" : explore ? "Discover" : view
          }
          list={list}
          filters={filters}
          setFilters={setFilters}
        />
        <p id="notice" role="status">
          {explore && !discovery
            ? "Finding movies and shows…"
            : explore && discovery.offline
              ? "Live recommendations unavailable. Showing the saved catalog."
              : notice}
        </p>
        <div className="layout">
          <section id="grid" aria-label="Titles">
            {shown.map((t) => (
              <Card key={t.id} title={t} {...props} />
            ))}
            {!shown.length &&
              (!explore || discovery) &&
              notice !== "Searching…" && (
                <div className="empty">
                  <h2>
                    {list.length
                      ? "No matches for these filters"
                      : query
                        ? "No results"
                        : view === "Watchlist"
                          ? "Your watchlist is empty"
                          : "No watched titles yet"}
                  </h2>
                  <p>
                    {list.length
                      ? "Try a wider selection."
                      : query
                        ? "Try a different title."
                        : view === "Watchlist"
                          ? "Use + on any poster to save it here."
                          : "Open a title and mark it watched or give it a rating."}
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      list.length ? setFilters({}) : navigate("Explore")
                    }
                  >
                    {list.length ? "Reset filters" : "Explore titles"}
                  </button>
                </div>
              )}
          </section>
          {explore && shown.length >= 5 && (
            <aside>
              <h2>Top rated</h2>
              <div id="ranking">
                {shown
                  .filter((t) => t.user_rating)
                  .sort(topRated)
                  .slice(0, 5)
                  .map((t, i) => (
                    <button className="rank" key={t.id} onClick={() => open(t)}>
                      <b>{String(i + 1).padStart(2, "0")}</b>
                      <Art url={t.poster} />
                      <div>
                        <h3>{t.name}</h3>
                        <span>
                          {t.year} · {format(t)}
                        </span>
                        <strong>{rating(t)}</strong>
                      </div>
                    </button>
                  ))}
              </div>
            </aside>
          )}
        </div>
      </main>
      <footer className="wrap">
        Title data and ratings from Watchmode · Artwork from TMDB · Your library
        is saved in this browser.
      </footer>
      {selected && (
        <Details
          title={library.get(selected.id)?.title || selected}
          close={() => open(null)}
          {...props}
        />
      )}
      <div id="toast" role="status">
        {toast}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
