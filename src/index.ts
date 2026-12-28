import { serve } from "bun";
import index from "./index.html";

import { api } from "./server/api";
import { serveUpload } from "./server/storage";

// `bun dev` passes --hot. Deploy with `bun start`.
const isDevelopment =
  process.env.NODE_ENV !== "production" &&
  process.execArgv.some((flag) => flag === "--hot" || flag === "--watch");

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "0.0.0.0";

if (isDevelopment) {
  const server = serve({
    port,
    hostname,
    routes: {
      "/api/*": (request: Request) => api.fetch(request),
      "/uploads/*": (request: Request) => serveUpload(new URL(request.url).pathname),
      "/*": index,
    },
    development: {
      hmr: true,
      console: true,
    },
  });

  console.log(`🚀 Server running at ${server.url}`);
} else {
  const server = serve({
    port,
    hostname,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/")) return api.fetch(request);
      if (url.pathname.startsWith("/uploads/")) return serveUpload(url.pathname);
      const assetPath = url.pathname === "/" ? "/index.html" : url.pathname;
      const file = Bun.file(`dist${assetPath}`);
      if (await file.exists()) return new Response(file);
      return new Response(Bun.file("dist/index.html"));
    },
  });

  console.log(`🚀 Server running at ${server.url}`);
}