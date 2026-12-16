import {
  type Actor,
  bodyLimitFor,
  DEVICE_COOKIE,
  DomainError,
  type ErrorCode,
  isDomainError,
  type OperationId,
  type PublicOperationId,
  permissionFor,
  policyAllows,
  STAFF_COOKIE,
} from "@app/contracts";
import type { AdminActionInfo } from "@app/core";
import type { Db, Tx } from "@app/db";
import type { Static, TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { logAdminAction } from "./admin-log.ts";
import { errorResponse, json, parseCookies, toElysiaPath } from "./http.ts";
import { runIdempotent } from "./idempotency.ts";
import { readLimited } from "./limited-body.ts";
import {
  ITEM_STATUS_OPS,
  ITEM_STATUS_PER_MINUTE,
  JOIN_CODES_PER_MINUTE,
  rateLimited,
  WRITES_PER_MINUTE,
} from "./rate-limit.ts";
import type { ApiServices } from "./services.ts";

export type AuthMode = "public" | "staff" | "device" | "any";
export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface RouteCtx<B = unknown> {
  request: Request;
  requestId: string;
  actor: Actor | null;
  params: Record<string, string>;
  query: URLSearchParams;
  body: B;
  cookies: Record<string, string>;
  staffToken: string | undefined;
  deviceToken: string | undefined;
  /** Result of the route's `prepare` step (U2: the logo file already written to disk), read by `write`. */
  prepared?: unknown;
}

export interface RouteResult {
  status: number;
  body?: unknown;
  cookies?: string[];
  /** Data saved on the idempotency record, never sent to the client (guestDeviceId for join). */
  extra?: { guestDeviceId?: string };
  /** Raw response (SSE stream) — bypasses JSON encoding. */
  response?: Response;
  /** What an administrative write changed; logged as `admin.action` AFTER the commit (NFR14.8). Never stored. */
  adminAction?: AdminActionInfo;
  /**
   * U4 (NFR14.18): one log line named `op` (cart.line.add, cancel.request, ...) after the commit, with the session
   * id and the acting device or account; never a token or a note. Never stored.
   */
  opLog?: {
    op: string;
    sessionId?: string;
    targetId?: string;
    from?: string;
    to?: string;
    /** U6 (NFR14.36): whole numbers only (total, takeAway, cancel, superseded), never free text. */
    counts?: Record<string, number>;
  };
}

export interface IdempotencyOptions<B> {
  /** Override who the key belongs to (POST /join/{code}: actorKind joinCode, R-10). */
  actorKey?: (ctx: RouteCtx<B>) => { kind: "staff" | "device" | "joinCode"; id: string };
  /** Strip secrets (a raw QR code) from the body before it is stored; replay rebuilds them (onReplay). */
  storeBody?: (body: unknown) => unknown;
  /** Custom replay of a stored success (join re-issues the device cookie). */
  onReplay?: (
    tx: Tx,
    stored: { status: number; body: unknown; guestDeviceId: string | null },
    ctx: RouteCtx<B>,
  ) => RouteResult;
}

export interface RouteDef<S extends TSchema | undefined = undefined> {
  method: HttpMethod;
  /** Contract path with {param} placeholders, without the /api prefix. */
  path: string;
  op: OperationId | PublicOperationId;
  auth: AuthMode;
  body?: S;
  /** Synchronous write in the outer BEGIN IMMEDIATE transaction with Idempotency-Key handling. */
  write?: (tx: Tx, ctx: RouteCtx<S extends TSchema ? Static<S> : undefined>) => RouteResult;
  /**
   * Options for the Idempotency-Key handling, or `false`: the route is a `write` that needs no key (state-based
   * idempotent routes, U2). With `false` only the write transaction opens (actor re-read inside it, NFR5.1);
   * the key table is neither read nor written and no `Idempotency-Key` header is required.
   */
  idempotency?: false | IdempotencyOptions<S extends TSchema ? Static<S> : undefined>;
  /**
   * `json` (default): body read with the route limit, parsed and validated. `multipart` (logo) and `raw` (dish image
   * bytes): neither; `prepare` reads the body itself.
   */
  bodyKind?: "json" | "multipart" | "raw";
  /**
   * Async step after authenticate + authorize (so an unauthenticated caller cannot push a large body into memory)
   * and before the transaction. Its result goes to `write` as `ctx.prepared`.
   */
  prepare?: (ctx: RouteCtx<S extends TSchema ? Static<S> : undefined>) => Promise<unknown>;
  /** Undo `prepare` when `write` or the commit fails (delete the file written in `prepare`). Must not throw. */
  cleanup?: (prepared: unknown) => void;
  /** Plain handler (reads, login/logout, SSE). */
  handle?: (ctx: RouteCtx<S extends TSchema ? Static<S> : undefined>) => RouteResult | Promise<RouteResult>;
}

// biome-ignore lint/suspicious/noExplicitAny: heterogeneous route table
export type AnyRoute = RouteDef<any>;

export function defineRoute<S extends TSchema | undefined = undefined>(def: RouteDef<S>): RouteDef<S> {
  return def;
}

/** Per-request metadata for the request log (route TEMPLATE only, never the real path: NFR7.3). */
export interface RequestMeta {
  requestId: string;
  route: string;
  errorCode?: ErrorCode;
  errorType?: string;
  stack?: string;
  level?: "debug" | "info";
}

export const requestMeta = new WeakMap<Request, RequestMeta>();

function fail(code: ErrorCode, details?: Record<string, unknown>): never {
  throw new DomainError(code, details);
}

/** Step 4: authenticate staff (cookie) or guest device (token) for the route's auth mode. */
export function authenticate(services: ApiServices, mode: AuthMode, ctx: RouteCtx, db?: Db): Actor | null {
  if (mode === "public") return null;
  // Staff cookie first; a guest device cookie is also an identity, so a staff-only route answers a guest
  // with 403 (x-roles) rather than 401. A staff-only route never lets a device through: x-roles decides.
  let staffError: unknown;
  if (ctx.staffToken) {
    try {
      return services.staffAccess.authenticate(ctx.staffToken, db);
    } catch (e) {
      staffError = e;
    }
  }
  if (ctx.deviceToken) return services.tableSessions.authenticateDevice(ctx.deviceToken, db);
  if (staffError) throw staffError;
  fail("UNAUTHENTICATED");
}

/**
 * Step 5: the role check, plus guest path binding (BR3.6). An operation that a permission decides (FR1.4) is allowed
 * when the staff caller's role holds that permission in the role x permission matrix RIGHT NOW (read from the
 * database, from `db` when called inside the write transaction); every other operation uses the `x-roles` table.
 */
export function authorize(
  services: ApiServices,
  op: RouteDef["op"],
  actor: Actor | null,
  params: Record<string, string>,
  db?: Db,
): void {
  if (!actor) return;
  const permission = permissionFor(op as OperationId);
  if (permission !== undefined) {
    if (
      actor.kind !== "staff" ||
      !services.core.permissions.allows(db ?? services.database.db, actor.role, permission)
    )
      fail("FORBIDDEN");
  } else if (!policyAllows(actor.role, op as OperationId)) fail("FORBIDDEN");
  if (actor.kind === "device" && params.sessionId !== undefined && params.sessionId !== actor.sessionId)
    fail("FORBIDDEN");
}

/**
 * NFR6.26: after authentication and before the write, count the request against the device or account (120 writes
 * a minute; QR codes 10 a minute per device). The refusal is a 429 with Retry-After; one log line per key per minute.
 */
function enforceRateLimit(services: ApiServices, route: AnyRoute, actor: Actor, requestId: string): void {
  // U5 (NFR6.32): the status-change group has its own, higher ceiling so "All →" on a big ticket is not refused.
  const checks: [string, number][] = ITEM_STATUS_OPS.has(route.op)
    ? [[`item-status:${actor.id}`, ITEM_STATUS_PER_MINUTE]]
    : [[`w:${actor.kind}:${actor.id}`, WRITES_PER_MINUTE]];
  if (route.op === "POST /sessions/{sessionId}/join-codes")
    checks.push([`jc:${actor.kind}:${actor.id}`, JOIN_CODES_PER_MINUTE]);
  for (const [key, limit] of checks) {
    const decision = services.rateLimiter.hit(key, limit);
    if (decision.ok) continue;
    if (decision.shouldLog)
      services.logger.warn("rate_limited", {
        requestId,
        route: toElysiaPath(route.path),
        actorKind: actor.kind,
        limit,
      });
    throw rateLimited(decision.retryAfterSeconds);
  }
}

async function readBody(request: Request, route: AnyRoute): Promise<unknown> {
  if (request.method === "GET" || request.method === "HEAD") return undefined;
  // The limit of this route (BODY_LIMITS), enforced while reading: nothing larger is ever held in memory.
  const bytes = await readLimited(request, bodyLimitFor(route.method, route.path));
  const text = new TextDecoder().decode(bytes);
  if (text.trim() === "") return {};
  try {
    return JSON.parse(text);
  } catch {
    fail("VALIDATION_FAILED", { fields: { body: "Invalid JSON" } });
  }
}

/** Step 6: schema validation → 400 VALIDATION_FAILED with per-field messages. */
function validate(schema: TSchema, body: unknown): unknown {
  if (Value.Check(schema, body)) return body;
  const fields: Record<string, string> = {};
  for (const err of Value.Errors(schema, body)) {
    const key = err.path.replace(/^\//, "").replace(/\//g, ".") || "body";
    fields[key] ??= err.message;
  }
  fail("VALIDATION_FAILED", { fields });
}

function toResponse(result: RouteResult): Response {
  if (result.response) return result.response;
  const res = json(result.status, result.body ?? null);
  for (const c of result.cookies ?? []) res.headers.append("Set-Cookie", c);
  return res;
}

/** Runs one route through auth → x-roles → schema → (idempotent write | handler). */
export async function runRoute(
  services: ApiServices,
  route: AnyRoute,
  request: Request,
  params: Record<string, string>,
) {
  const meta = requestMeta.get(request);
  const requestId = meta?.requestId ?? "";
  if (meta) meta.route = toElysiaPath(route.path);
  try {
    const cookies = parseCookies(request.headers.get("cookie"));
    const ctx: RouteCtx<unknown> = {
      request,
      requestId,
      actor: null,
      params,
      query: new URL(request.url).searchParams,
      body: undefined,
      cookies,
      staffToken: cookies[STAFF_COOKIE],
      deviceToken: cookies[DEVICE_COOKIE],
    };
    ctx.actor = authenticate(services, route.auth, ctx);
    authorize(services, route.op, ctx.actor, params);
    if (route.write && ctx.actor) enforceRateLimit(services, route, ctx.actor, requestId);
    if ((route.bodyKind ?? "json") === "json") {
      const raw = await readBody(request, route);
      ctx.body = route.body ? validate(route.body, raw) : raw;
    }
    if (route.prepare) ctx.prepared = await route.prepare(ctx);

    if (route.write) {
      const write = route.write;
      let result: RouteResult;
      try {
        result = runIdempotent(services, route, ctx, (tx) => {
          // NFR5.1: re-read the actor (staff session / guest device + session status) INSIDE the transaction.
          ctx.actor = authenticate(services, route.auth, ctx, tx.db);
          authorize(services, route.op, ctx.actor, params, tx.db);
          return write(tx, ctx);
        });
      } catch (error) {
        if (route.cleanup && ctx.prepared !== undefined) route.cleanup(ctx.prepared);
        throw error;
      }
      // A stored or returned 4xx changed nothing: undo what `prepare` did (the new logo file).
      if (result.status >= 400 && route.cleanup && ctx.prepared !== undefined) route.cleanup(ctx.prepared);
      if (meta && result.status >= 400)
        meta.errorCode = (result.body as { code?: ErrorCode } | undefined)?.code;
      // After the commit only: a rolled-back or refused change reaches here as an error and logs nothing.
      if (result.status < 400 && result.adminAction && ctx.actor)
        logAdminAction(services.logger, requestId, ctx.actor.id, result.adminAction);
      if (result.status < 400 && result.opLog && ctx.actor)
        services.logger.info(result.opLog.op, {
          requestId,
          ...(result.opLog.sessionId ? { sessionId: result.opLog.sessionId } : {}),
          ...(result.opLog.targetId ? { targetId: result.opLog.targetId } : {}),
          ...(result.opLog.from ? { from: result.opLog.from } : {}),
          ...(result.opLog.to ? { to: result.opLog.to } : {}),
          ...(result.opLog.counts ?? {}),
          actorKind: ctx.actor.kind,
          actorId: ctx.actor.id,
        });
      return toResponse(result);
    }
    // `prepare` without `write` has nothing to undo; a handler route owns its own cleanup.
    if (!route.handle) fail("NOT_FOUND");
    return toResponse(await route.handle(ctx));
  } catch (error) {
    if (isDomainError(error)) {
      if (meta) meta.errorCode = error.code;
      const response = errorResponse(error, requestId);
      const retry = error.code === "RATE_LIMITED" ? error.details?.retryAfterSeconds : undefined;
      if (typeof retry === "number") response.headers.set("Retry-After", String(retry));
      return response;
    }
    if (meta) {
      meta.errorCode = "INTERNAL";
      meta.errorType = error instanceof Error ? error.name : typeof error;
      meta.stack = error instanceof Error ? error.stack : undefined;
    }
    return errorResponse("INTERNAL", requestId);
  }
}
