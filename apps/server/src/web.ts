// Serves the built web app on the same port as the API (Q2 A of Infrastructure Design; spike S1).
// `apps/web/dist/server/server.js` exports `default { fetch(request) }`; `dist/client/*` holds the static assets.
import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { WebHandler } from "./api/app.ts";

/** Load the web build, or null when it has not been built yet. */
export async function loadWeb(webDist: string): Promise<WebHandler | null> {
  const serverEntry = resolve(webDist, "server/server.js");
  const clientDir = resolve(webDist, "client");
  if (!existsSync(serverEntry) || !existsSync(clientDir)) return null;
  const start = (await import(serverEntry)) as {
    default: { fetch(request: Request): Response | Promise<Response> };
  };
  return {
    async fetch(request) {
      const pathname = decodeURIComponent(new URL(request.url).pathname);
      const target = resolve(clientDir, `.${pathname}`);
      // Static file only inside dist/client (blocks path traversal); everything else is server-rendered.
      if (pathname !== "/" && target.startsWith(clientDir + sep)) {
        const file = Bun.file(target);
        if (await file.exists()) {
          const immutable = pathname.startsWith("/assets/");
          return new Response(file, {
            headers: { "Cache-Control": immutable ? "public, max-age=31536000, immutable" : "no-cache" },
          });
        }
      }
      return start.default.fetch(request);
    },
  };
}
