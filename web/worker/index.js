// Serves the built React app and forwards API calls to the Go API on Render,
// so the browser only ever talks to one origin (no CORS needed).
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/") || url.pathname === "/openapi.yaml" || url.pathname === "/healthz") {
      const target = new URL(url.pathname + url.search, env.API_ORIGIN);
      return fetch(new Request(target, request));
    }

    return env.ASSETS.fetch(request);
  },
};
