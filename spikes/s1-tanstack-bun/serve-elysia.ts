// Spike S1 (throwaway): serve the TanStack Start build from Elysia on ONE port,
// next to an API route and an SSE route. Not imported by the application.
import { resolve, sep } from "node:path";
import { Elysia } from "elysia";
// The Start build exports `{ fetch(request) }` as default (dist/server/server.js).
import startServer from "./dist/server/server.js";

const clientDir = resolve(import.meta.dir, "dist/client");
const port = Number(process.env.PORT ?? 3101);

function staticFile(pathname: string): Response | undefined {
  const target = resolve(clientDir, `.${decodeURIComponent(pathname)}`);
  if (!target.startsWith(clientDir + sep)) return undefined;
  const file = Bun.file(target);
  return new Response(file, {
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  });
}

const app = new Elysia()
  .get("/api/ping", () => ({ ok: true, runtime: `bun ${Bun.version}` }))
  .get("/api/events", () => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const enc = new TextEncoder();
        let seq = 0;
        controller.enqueue(enc.encode(`event: hello\ndata: {"seq":${seq}}\n\n`));
        timer = setInterval(() => {
          seq += 1;
          controller.enqueue(enc.encode(`event: ping\ndata: {"seq":${seq}}\n\n`));
        }, 1000);
      },
      cancel() {
        clearInterval(timer);
      },
    });
    return new Response(stream, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" },
    });
  })
  .get("/assets/*", async ({ request }) => {
    const res = staticFile(new URL(request.url).pathname);
    if (!res || !(await Bun.file(resolve(clientDir, `.${new URL(request.url).pathname}`)).exists())) {
      return new Response("Not found", { status: 404 });
    }
    return res;
  })
  // Everything else is rendered by TanStack Start (SSR).
  .all("*", ({ request }) => startServer.fetch(request));

const server = Bun.serve({ port, hostname: "127.0.0.1", idleTimeout: 60, fetch: app.fetch });
console.log(`S1 spike listening on http://127.0.0.1:${server.port}`);
