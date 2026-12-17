import { defineConfig, loadEnv } from "vite";
import watchmode from "./netlify/functions/watchmode.mjs";

export default defineConfig(({ mode }) => {
  function serveApi(server) {
    process.env.WATCHMODE_API_KEY ||=
      loadEnv(mode, process.cwd(), "WATCHMODE_API_KEY").WATCHMODE_API_KEY || "";
    server.middlewares.use(
      "/.netlify/functions/watchmode",
      async (req, res) => {
        const request = new Request(new URL(req.url, "http://localhost"), {
          method: req.method,
        });
        const response = await watchmode(request);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      },
    );
  }
  return {
    plugins: [
      {
        name: "local-watchmode",
        configureServer: serveApi,
        configurePreviewServer: serveApi,
      },
    ],
  };
});
