import { DomainError, isDomainError } from "@app/contracts";
import { ulid } from "@app/core/ids";
import { Elysia } from "elysia";
import { errorResponse, SECURITY_HEADERS, toElysiaPath } from "./http.ts";
import { limitForRequest, tooLargeError } from "./limited-body.ts";
import { type RequestMeta, requestMeta, runRoute } from "./pipeline.ts";
import { buildRoutes } from "./routes.ts";
import type { ApiServices } from "./services.ts";
import { serveUpload } from "./uploads.ts";

/** Serves the built web app (TanStack Start). Null when there is no build (tests, API-only runs). */
export interface WebHandler {
  fetch(request: Request): Response | Promise<Response>;
}

export interface ApiOptions {
  web?: WebHandler | null;
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Step 3: Origin must be allowed; without Origin only `Sec-Fetch-Site: same-origin` passes (NFR6.8). */
export function originAllowed(request: Request, allowedOrigins: readonly string[]): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return allowedOrigins.includes(origin);
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/**
 * ApiLayer (Elysia). Per request: 1 body limit → 2 security headers → 3 origin check → 4 authenticate →
 * 5 x-roles → 6 schema → 7 idempotency + business block (steps 4-7 live in `runRoute`).
 * `handle(request)` is the single entry point (used by Bun.serve and by tests).
 */
export function createApi(services: ApiServices, options: ApiOptions = {}) {
  const { config, logger } = services;
  const app = new Elysia({ name: "api-layer" });

  for (const route of buildRoutes(services)) {
    const run = ({ request, params }: { request: Request; params: Record<string, string> }) =>
      runRoute(services, route, request, params ?? {});
    app.route(route.method, `/api${toElysiaPath(route.path)}`, run as never, { parse: "none" } as never);
    if (route.path === "/health") app.route("GET", "/health", run as never, { parse: "none" } as never);
  }
  // Unknown API paths are a normal 404 envelope, never the web app.
  app.all("/api/*", (({ request }: { request: Request }) =>
    errorResponse("NOT_FOUND", requestMeta.get(request)?.requestId)) as never);
  // Public uploaded files (logo): before the web catch-all, through `handle`, so every hit has a request log line.
  app.get("/uploads/:file", (async ({ request, params }: { request: Request; params: { file: string } }) => {
    const meta = requestMeta.get(request);
    if (meta) meta.route = "/uploads/:file";
    return serveUpload(config.uploadsDir, params.file, meta?.requestId);
  }) as never);
  const web = options.web;
  app.all("*", (({ request }: { request: Request }) => {
    const meta = requestMeta.get(request);
    if (meta) {
      meta.route = "<web>";
      meta.level = "debug";
    }
    if (!web || (request.method !== "GET" && request.method !== "HEAD")) {
      return errorResponse("NOT_FOUND", meta?.requestId);
    }
    return web.fetch(request);
  }) as never);
  app.onError(({ error, request }) => {
    const meta = requestMeta.get(request);
    if (isDomainError(error)) return errorResponse(error, meta?.requestId);
    if (meta) {
      meta.errorCode = "INTERNAL";
      meta.errorType = error instanceof Error ? error.name : typeof error;
      meta.stack = error instanceof Error ? error.stack : undefined;
    }
    // Never leak the stack to the client (reliability-design.md).
    return errorResponse("INTERNAL", meta?.requestId);
  });

  function withHeaders(response: Response, requestId: string): Response {
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
    headers.set("X-Request-Id", requestId);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  async function handle(request: Request): Promise<Response> {
    const started = performance.now();
    const requestId = ulid();
    const path = new URL(request.url).pathname;
    const meta: RequestMeta = { requestId, route: "<unmatched>" };
    if (path === "/health" || path === "/api/health") meta.level = "debug";
    requestMeta.set(request, meta);

    let response: Response;
    try {
      // Step 1: the declared size against the limit of THIS route (default 64 KB; the logo route is the exception).
      const declared = Number(request.headers.get("content-length") ?? 0);
      const { limit, key } = limitForRequest(request.method, path);
      if (declared > limit) {
        const error = tooLargeError(key);
        meta.errorCode = error.code;
        response = errorResponse(error, requestId);
      } else if (WRITE_METHODS.has(request.method) && !originAllowed(request, config.allowedOrigins)) {
        meta.errorCode = "FORBIDDEN";
        response = errorResponse(new DomainError("FORBIDDEN"), requestId); // step 3
      } else {
        response = await app.handle(request);
      }
    } catch (error) {
      meta.errorCode = "INTERNAL";
      meta.errorType = error instanceof Error ? error.name : typeof error;
      meta.stack = error instanceof Error ? error.stack : undefined;
      response = errorResponse("INTERNAL", requestId);
    }

    response = withHeaders(response, requestId);
    // NFR14.5: one line per request; the route TEMPLATE only, never the real path (NFR7.3).
    const fields = {
      requestId,
      method: request.method,
      route: meta.route,
      status: response.status,
      durationMs: Math.round((performance.now() - started) * 10) / 10,
      ...(meta.errorCode ? { errorCode: meta.errorCode } : {}),
    };
    if (response.status >= 500) {
      logger.error("request", { ...fields, errorType: meta.errorType, stack: meta.stack });
    } else if (meta.level === "debug") {
      logger.debug("request", fields);
    } else {
      logger.info("request", fields);
    }
    return response;
  }

  return { app, handle };
}

export type Api = ReturnType<typeof createApi>;
