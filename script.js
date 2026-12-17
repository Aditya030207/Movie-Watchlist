const API_CODE = "cOihK1K4YTpS5akJAzT51X8HelyCbZ07tDte19aG";
const $ = (selector) => document.querySelector(selector);
const search = $("#search input");
const dialog = $("dialog");
const library = new Map();
const known = new Map();
const featured = [1644435, 1592806, 1569154, 1532981];
const langNames = new Intl.DisplayNames(["en"], { type: "language" });
let view = "Explore";
let query = "";
let results = [];
let slide = 0;
let request;
let toastTimer;

function remember(data) {
  const title = { ...data, name: data.title || data.name || "Untitled" };
  known.set(title.id, title);
  return title;
}
const picks = catalog.map(remember);

function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list)
      ? list.filter((item) => item?.id && item.name)
      : [];
  } catch {
    return [];
  }
}

function loadLibrary() {
  library.clear();
  for (const key of ["my_saved_movies", "watched_movies"]) {
    for (const item of readList(key)) {
      const title = known.get(item.id) || remember(item);
      library.set(item.id, {
        title,
        watched: key === "watched_movies",
        score: item.score || 0,
      });
    }
  }
}
loadLibrary();

function notify(message) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 2400);
}

function change(title, action, score) {
  const entry = library.get(title.id);
  if ((action === "save" && entry && !entry.watched) || action === "remove") {
    library.delete(title.id);
    notify("Removed from " + (entry.watched ? "watched" : "watchlist"));
  } else {
    const watched = action !== "save";
    library.set(title.id, {
      title,
      watched,
      score: score ?? entry?.score ?? 0,
    });
    notify(
      action === "rate"
        ? "Rating updated"
        : watched
          ? "Marked as watched"
          : "Added to watchlist",
    );
  }
  try {
    const entries = [...library.values()];
    for (const [key, watched] of [
      ["my_saved_movies", false],
      ["watched_movies", true],
    ]) {
      const items = entries
        .filter((e) => e.watched === watched)
        .map((e) => ({ ...e.title, score: e.score }));
      localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    notify("Browser storage unavailable. Changes are temporary.");
  }
  const focused = document.activeElement;
  const ratingIndex = focused.closest(".scores")
    ? [...focused.parentNode.children].indexOf(focused)
    : -1;
  const quick = focused.classList.contains("quick");
  render();
  if (dialog.open) {
    showDetails(title);
    const target =
      ratingIndex >= 0
        ? $(".scores").children[ratingIndex]
        : $("#detail .actions button");
    target.focus({ preventScroll: true });
  } else {
    const selector = quick ? ".quick" : "#feature .primary";
    const next =
      $(selector + '[data-save="' + title.id + '"]') ||
      $(".quick") ||
      $("nav [aria-pressed=true]");
    next?.focus({ preventScroll: true });
  }
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, handler, cls) {
  const node = el("button", text, cls);
  node.onclick = handler;
  return node;
}
function art(url, cls) {
  const img = el("img", null, cls);
  img.alt = "";
  img.onerror = () => img.remove();
  if (url) img.src = url;
  else img.hidden = true;
  return img;
}
function format(t) {
  return ["tv_series", "tv_miniseries", "tv_special"].includes(t.type)
    ? "TV show"
    : "Movie";
}
function rating(t) {
  return t.user_rating ? "★ " + Number(t.user_rating).toFixed(1) : "Unrated";
}
function meta(t) {
  const row = el("div", null, "meta");
  row.append(el("strong", rating(t)), el("span", format(t)));
  if (t.year) row.append(el("span", t.year));
  if (t.runtime_minutes) row.append(el("span", t.runtime_minutes + " min"));
  return row;
}
function saveButton(t, small = false) {
  const item = library.get(t.id);
  const label = item?.watched ? "Watched" : item ? "In watchlist" : "Watchlist";
  const icon = item ? "✓" : "+";
  const btn = button(
    small ? icon : icon + "  " + label,
    () => {
      if (item?.watched) showDetails(t);
      else change(t, "save");
    },
    small ? "quick" : "primary",
  );
  btn.setAttribute(
    "aria-label",
    (item?.watched
      ? "Watched: "
      : item
        ? "Remove from watchlist: "
        : "Add to watchlist: ") + t.name,
  );
  btn.dataset.save = t.id;
  btn.classList.toggle("saved", !!item);
  return btn;
}
function feature() {
  const t = known.get(featured[slide]);
  const box = el("div", null, "story");
  const actions = el("div", null, "actions");
  actions.append(
    saveButton(t),
    button("More info", () => showDetails(t), "secondary"),
  );
  box.append(
    el("small", "Spotlight"),
    el("h2", t.name),
    meta(t),
    el("p", t.plot_overview),
    actions,
  );
  const image = art(t.backdrop.replace("/w780/", "/w1280/"), "scene");
  image.onerror = () => {
    image.onerror = null;
    image.src = t.backdrop;
  };
  $("#feature").replaceChildren(image, box);
  $("#position").textContent = slide + 1 + " / " + featured.length;
}
function showDetails(t) {
  const body = el("div", null, "sheet");
  const heading = el("h2", t.name);
  heading.id = "detail-title";
  body.append(
    heading,
    meta(t),
    el("p", t.genre_names?.join("   ·   "), "genres"),
    el("p", t.plot_overview || "No synopsis available."),
  );
  const actions = el("div", null, "actions");
  const entry = library.get(t.id);
  if (!entry?.watched) {
    actions.append(
      saveButton(t),
      button("Mark watched", () => change(t, "watched"), "secondary"),
    );
  } else {
    actions.append(
      button("Move to watchlist", () => change(t, "save"), "primary"),
      button("Remove", () => change(t, "remove"), "secondary"),
    );
  }
  if (t.trailer?.startsWith("https://www.youtube.com/")) {
    const trailer = el("a", "▶  Trailer", "secondary");
    trailer.href = t.trailer;
    trailer.target = "_blank";
    trailer.rel = "noopener";
    actions.append(trailer);
  }
  const scores = el("div", null, "scores");
  for (let i = 1; i <= 10; i++) {
    const b = button("★", () => change(t, "rate", i));
    b.setAttribute("aria-label", "Rate " + i + " out of 10");
    b.classList.toggle("lit", i <= entry?.score);
    scores.append(b);
  }
  body.append(
    actions,
    el(
      "h3",
      entry?.score
        ? "Your rating · " + entry.score + "/10"
        : "Rate to mark as watched",
    ),
    scores,
  );
  if (entry?.score)
    body.append(
      button("Clear rating", () => change(t, "rate", 0), "clear-score"),
    );
  $("#detail").replaceChildren(art(t.backdrop || t.poster, "wide"), body);
  if (!dialog.open) dialog.showModal();
}
function card(t) {
  const article = el("article");
  const open = button("", () => showDetails(t), "title");
  const poster = el("div", null, "poster");
  const fallback = el("span", t.name);
  fallback.setAttribute("aria-hidden", "true");
  poster.append(fallback, art(t.poster, "cover"));
  const type = [t.year, t.genre_names?.[0] || format(t)]
    .filter(Boolean)
    .join(" · ");
  open.append(
    poster,
    el("h3", t.name),
    el("span", type, "info"),
    el("strong", rating(t), "badge"),
  );
  const score = library.get(t.id)?.score;
  if (score) poster.append(el("b", "You · " + score + "/10"));
  article.append(open, saveButton(t, true));
  return article;
}

function options(selector, label, values) {
  const node = $(selector);
  const previous = node.value;
  node.replaceChildren(new Option(label, ""));
  for (const value of values) node.add(new Option(value, value));
  if (values.includes(previous)) node.value = previous;
}
function language(t) {
  return /^[a-z]{2,3}$/i.test(t.original_language)
    ? langNames.of(t.original_language)
    : "";
}
function reset() {
  document.querySelectorAll("select").forEach((select) => (select.value = ""));
}
function render() {
  const entries = [...library.values()];
  $("#count").textContent = entries.filter((e) => !e.watched).length;
  document
    .querySelectorAll("nav button")
    .forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.view === view && !query),
    );
  const explore = view === "Explore" && !query;
  $("#spotlight").hidden = !explore;
  if (explore && !$("#feature").children.length) feature();
  else if (explore)
    $("#feature .primary").replaceWith(saveButton(known.get(featured[slide])));
  const list = query
    ? results
    : explore
      ? picks
      : entries
          .filter((e) => e.watched === (view === "Watched"))
          .reverse()
          .map((e) => e.title);
  $("h1").textContent = query
    ? "Results for “" + query + "”"
    : explore
      ? "Discover"
      : view;
  options(
    "#genre",
    "All genres",
    [...new Set(list.flatMap((t) => t.genre_names || []))].sort(),
  );
  options(
    "#language",
    "All languages",
    [...new Set(list.map(language).filter(Boolean))].sort(),
  );
  options(
    "#year",
    "All years",
    [
      ...new Set(
        list
          .map((t) => t.year)
          .filter(Boolean)
          .map(String),
      ),
    ]
      .sort()
      .reverse(),
  );
  const type = $("#type").value,
    genre = $("#genre").value,
    year = $("#year").value;
  const minimum = Number($("#rating").value),
    lang = $("#language").value;
  const extras = [minimum && minimum + "+", lang, year].filter(Boolean);
  $("#more").lastChild.textContent = extras.length
    ? "Filters (" + extras.length + ")"
    : "Filters";
  const shown = list.filter(
    (t) =>
      (!type || format(t) === (type === "movie" ? "Movie" : "TV show")) &&
      (!genre || t.genre_names?.includes(genre)) &&
      (!minimum || t.user_rating >= minimum) &&
      (!lang || language(t) === lang) &&
      (!year || String(t.year) === year),
  );
  const top = (a, b) => (b.user_rating || 0) - (a.user_rating || 0);
  const sorts = {
    rating: top,
    personal: (a, b) =>
      (library.get(b.id)?.score || 0) - (library.get(a.id)?.score || 0),
    new: (a, b) => (b.year || 0) - (a.year || 0),
    old: (a, b) => (a.year || 9999) - (b.year || 9999),
    az: (a, b) => a.name.localeCompare(b.name),
  };
  const sort = sorts[$("#sort").value];
  if (sort) shown.sort(sort);
  const grid = $("#grid");
  const existing = new Map(
    [...grid.querySelectorAll("article")].map((node) => [
      node.dataset.id,
      node,
    ]),
  );
  const cards = shown.map((t) => {
    const previous = existing.get(String(t.id));
    const node = card(t);
    node.dataset.id = t.id;
    if (previous) node.style.animation = "none";
    return node;
  });
  grid.replaceChildren(...cards);
  if (!shown.length && !request) {
    const empty = el("div", null, "empty");
    empty.append(
      el(
        "h2",
        list.length
          ? "No matches for these filters"
          : query
            ? "No results"
            : view === "Watchlist"
              ? "Your watchlist is empty"
              : "No watched titles yet",
      ),
      el(
        "p",
        list.length
          ? "Try a wider selection."
          : query
            ? "Try a different title."
            : view === "Watchlist"
              ? "Use + on any poster to save it here."
              : "Open a title and mark it watched or give it a rating.",
      ),
      button(
        list.length ? "Reset filters" : "Explore titles",
        () => {
          if (list.length) {
            reset();
            render();
          } else navigate("Explore");
        },
        "primary",
      ),
    );
    grid.append(empty);
  }
  $("aside").hidden = !explore || shown.length < 5;
  $("#ranking").replaceChildren(
    ...shown
      .filter((t) => t.user_rating)
      .sort(top)
      .slice(0, 5)
      .map((t, i) => {
        const row = button("", () => showDetails(t), "rank");
        const copy = el("div");
        copy.append(
          el("h3", t.name),
          el("span", t.year + " · " + format(t)),
          el("strong", rating(t)),
        );
        row.append(
          el("b", String(i + 1).padStart(2, "0")),
          art(t.poster),
          copy,
        );
        return row;
      }),
  );
}

function navigate(next) {
  request?.abort();
  request = null;
  view = next;
  search.value = query = $("#notice").textContent = "";
  reset();
  render();
  window.scrollTo(0, 0);
}
async function api(path, signal) {
  const url = new URL("https://api.watchmode.com/v1/" + path);
  url.searchParams.set("apiKey", API_CODE);
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error("Watchmode unavailable");
  return response.json();
}
async function details(t, signal) {
  if (known.get(t.id)?.genre_names) return known.get(t.id);
  try {
    const full = remember({
      ...t,
      ...(await api("title/" + t.id + "/details/", signal)),
    });
    const entry = library.get(t.id);
    if (entry) entry.title = full;
    return full;
  } catch {
    return t;
  }
}
async function runSearch(event) {
  event.preventDefault();
  const term = search.value.trim();
  if (!term) return navigate("Explore");
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const signal = controller.signal;
  const timeout = setTimeout(() => controller.abort(), 16000);
  query = term;
  reset();
  window.scrollTo(0, 0);
  const local = picks.filter((t) =>
    t.name.toLowerCase().includes(term.toLowerCase()),
  );
  results = local;
  $("#notice").textContent = "Searching…";
  render();
  try {
    const data = await api(
      "search/?search_field=name&search_value=" + encodeURIComponent(term),
      signal,
    );
    const matches = await Promise.all(
      data.title_results.slice(0, 12).map((t) => details(t, signal)),
    );
    if (request !== controller) return;
    results = [
      ...new Map([...matches, ...local].map((t) => [t.id, t])).values(),
    ];
    $("#notice").textContent = matches.some((t) => !t.genre_names)
      ? "Some titles have limited details."
      : "";
  } catch {
    if (request !== controller) return;
    $("#notice").textContent =
      "Live search unavailable. Showing matches from the featured collection.";
  } finally {
    clearTimeout(timeout);
  }
  request = null;
  render();
}
$("#search").onsubmit = runSearch;
search.oninput = () => {
  if (!search.value && query) navigate("Explore");
};
document
  .querySelectorAll("[data-view]")
  .forEach((b) => (b.onclick = () => navigate(b.dataset.view)));
document.querySelectorAll("select").forEach((s) => (s.onchange = render));
$("#clear").onclick = () => {
  reset();
  render();
};
$("#more").onclick = () => {
  const panel = $("#filters");
  panel.hidden = !panel.hidden;
  $("#more").setAttribute("aria-expanded", !panel.hidden);
};
function step(delta) {
  slide = (slide + delta + featured.length) % featured.length;
  feature();
}
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
window.addEventListener("storage", () => {
  loadLibrary();
  render();
});
render();
Promise.all(
  [...library.values()]
    .filter((e) => !e.title.genre_names)
    .map((e) => details(e.title, AbortSignal.timeout(12000))),
).then(() => {
  if (view !== "Explore" && !query) render();
});
