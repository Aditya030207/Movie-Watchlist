# Reelmark · Movie Watchlist

Reelmark is a React app for discovering movies and TV shows, saving titles for later, and rating what you’ve watched. Open a poster for the synopsis, runtime, genres, and trailer when available.

[Open Reelmark](https://wap-project.netlify.app/)

## Using the library

- **Explore** a random selection of movies and shows on every page load, browse the top-rated picks, or search Watchmode for more.
- **Filter** by format, genre, release year, language, or minimum Watchmode rating. Sort by title, year, audience rating, or your own score.
- **Save** a title with the **+** on its poster. Select the check mark to remove it from your watchlist.
- **Mark watched** from the details panel or give a title a score from 1 to 10. Rating a title moves it to Watched.

Reelmark uses browser local storage. The React version reads existing lists under `my_saved_movies` and `watched_movies`. No account is required. Each browser profile and site origin has its own library. Clearing site data deletes the library.

## Run locally

Use Node.js 24 and npm. From the project root, install the locked dependencies.

```sh
npm ci
```

For live search, create a file named `.env` beside `package.json`. Replace the placeholder with your [Watchmode API key](https://api.watchmode.com/).

```dotenv
WATCHMODE_API_KEY=your_watchmode_key
```

Keep the key in the server environment. The project ignores `.env` in Git. A `VITE_` prefix would expose the value to browser code.

```sh
npm run dev
```

Open the local URL printed by Vite. Restart the server after editing `.env`. Without a key, you can still browse the curated catalog, filter titles, and manage your library.

To preview the production build locally, run these commands in order.

```sh
npm run build
npm run preview
```

## Deploy to Netlify

1. In the Netlify project’s environment variables, add `WATCHMODE_API_KEY` and select **Contains secret values**. Include the Functions scope and the production deploy context. **All scopes** also works.
2. Deploy from the project root. The settings in [netlify.toml](netlify.toml) build with `npm run build`, publish `dist`, and package `netlify/functions`. Uploading only `dist` leaves out live search.
3. After changing the key, deploy again. Search for a title outside the featured catalog, such as *Inception*, to verify that live search works.

For a direct deployment to the existing Reelmark site, sign in with the Netlify CLI and run the following from the project root.

```sh
npx netlify-cli login
npx netlify-cli deploy --prod --site wap-project
```

## How search works

[main.jsx](main.jsx) renders the React interface. [movies.js](movies.js) manages title lookups, filters, and browser storage. [catalog.js](catalog.js) provides a fallback for unavailable results. Each page load samples 12 movies and 12 shows from two cached Watchmode lists of up to 100 titles each. The selection stays stable while browsing.

The browser calls the [Watchmode function](netlify/functions/watchmode.mjs) through these GET requests.

| Request | Result |
| --- | --- |
| `/.netlify/functions/watchmode?discover=movie` or `?discover=tv_series` | Popular titles for the random selection |
| `/.netlify/functions/watchmode?q=Inception` | Up to 12 title matches |
| `/.netlify/functions/watchmode?id=1184713` | Details for one title |

The function adds the API key on the server. [vite.config.js](vite.config.js) runs that same handler during local development and preview. If the function returns 503, check the environment variable and restart or redeploy. A 429 response means Watchmode has rate-limited requests.

Title information and audience ratings come from [Watchmode](https://api.watchmode.com/). Poster and backdrop images are served by [TMDB](https://www.themoviedb.org/).
