export default async function watchmode(request) {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const query = params.get("q")?.trim();
  const valid = id
    ? /^\d{1,12}$/.test(id) && !query
    : query && query.length <= 100;
  if (!valid)
    return Response.json({ error: "Invalid request" }, { status: 400 });
  const key = process.env.WATCHMODE_API_KEY;
  if (!key)
    return Response.json(
      { error: "Search is not configured" },
      { status: 503 },
    );
  const url = new URL(
    id ? "title/" + id + "/details/" : "search/",
    "https://api.watchmode.com/v1/",
  );
  if (!id) {
    url.searchParams.set("search_field", "name");
    url.searchParams.set("search_value", query);
  }
  url.searchParams.set("apiKey", key);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok)
      return Response.json(
        { error: "Watchmode unavailable" },
        { status: response.status === 429 ? 429 : 502 },
      );
    const data = await response.json();
    const fields = [
      "id",
      "name",
      "title",
      "year",
      "type",
      "poster",
      "genre_names",
      "original_language",
      "runtime_minutes",
      "user_rating",
      "trailer",
      "backdrop",
      "plot_overview",
    ];
    const pick = (title) =>
      Object.fromEntries(
        fields
          .filter((field) => title[field] != null)
          .map((field) => [field, title[field]]),
      );
    const result = id ? pick(data) : data.title_results.slice(0, 12).map(pick);
    return Response.json(result, {
      headers: {
        "Cache-Control": "public, max-age=3600",
        "Netlify-CDN-Cache-Control": "public, s-maxage=86400",
      },
    });
  } catch {
    return Response.json({ error: "Watchmode unavailable" }, { status: 502 });
  }
}
