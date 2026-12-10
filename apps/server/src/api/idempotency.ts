import { DomainError, isDomainError } from "@app/contracts";
import { sha256 } from "@app/core/ids";
import type { Tx } from "@app/db";
import { idempotencyRecord } from "@app/db/schema/api";
import { and, eq, lt } from "drizzle-orm";
import { canonicalJson, isUuid } from "./http.ts";
import type { AnyRoute, RouteCtx, RouteResult } from "./pipeline.ts";
import type { ApiServices } from "./services.ts";

export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Idempotency (contract R-02, R-09, R-10; reliability-design.md):
 * outer BEGIN IMMEDIATE tx → look up key → savepoint → business write →
 *   success: store result, commit, publish events;
 *   DomainError (4xx): roll back to savepoint (writes + events dropped), store the 4xx, commit;
 *   other error (5xx): roll back everything, store nothing (retry re-runs).
 */
export function runIdempotent(
  services: ApiServices,
  route: AnyRoute,
  ctx: RouteCtx<unknown>,
  write: (tx: Tx) => RouteResult,
): RouteResult {
  // `idempotency: false` (U2, NFR4.5): only the write transaction; no key header, no key table access.
  if (route.idempotency === false) return services.database.writeTx((tx) => write(tx));
  const idem = route.idempotency;
  const key = ctx.request.headers.get("Idempotency-Key");
  if (!isUuid(key))
    throw new DomainError("VALIDATION_FAILED", { fields: { "Idempotency-Key": "Required UUID header" } });
  const { database, clock } = services;
  const method = route.method;
  const routeTemplate = route.path;
  const requestHash = sha256(canonicalJson({ body: ctx.body ?? null, params: ctx.params }));

  return database.writeTx((tx) => {
    const actorKey = idem?.actorKey
      ? idem.actorKey(ctx)
      : ctx.actor
        ? { kind: ctx.actor.kind === "device" ? ("device" as const) : ("staff" as const), id: ctx.actor.id }
        : null;
    if (!actorKey) throw new DomainError("UNAUTHENTICATED");
    const where = and(
      eq(idempotencyRecord.actorKind, actorKey.kind),
      eq(idempotencyRecord.actorId, actorKey.id),
      eq(idempotencyRecord.method, method),
      eq(idempotencyRecord.routeTemplate, routeTemplate),
      eq(idempotencyRecord.key, key),
    );
    const existing = tx.db.select().from(idempotencyRecord).where(where).get();
    if (existing) {
      if (existing.requestHash !== requestHash) throw new DomainError("IDEMPOTENCY_KEY_REUSED");
      if (idem?.onReplay && existing.status < 400) {
        return idem.onReplay(
          tx,
          { status: existing.status, body: existing.responseBody, guestDeviceId: existing.guestDeviceId },
          ctx,
        );
      }
      return { status: existing.status, body: existing.responseBody };
    }

    let result: RouteResult;
    try {
      result = database.savepoint(tx, (inner) => write(inner));
    } catch (error) {
      // 5xx (an unexpected error, or CHECKOUT_FAILED): whole tx rolls back, no key stored, a retry re-runs.
      if (!isDomainError(error) || error.status >= 500) throw error;
      result = { status: error.status, body: error.toEnvelope() };
    }
    const stored = idem?.storeBody ? idem.storeBody(result.body) : result.body;
    tx.db
      .insert(idempotencyRecord)
      .values({
        actorKind: actorKey.kind,
        actorId: actorKey.id,
        method,
        routeTemplate,
        key,
        requestHash,
        status: result.status,
        responseBody: stored ?? null,
        guestDeviceId: result.extra?.guestDeviceId ?? null,
        createdAt: clock.now().toISOString(),
      })
      .run();
    // A stored 4xx is returned as an error response with the current requestId.
    if (result.status >= 400) {
      return { status: result.status, body: { ...(result.body as object), requestId: ctx.requestId } };
    }
    return result;
  });
}

/** Delete records older than 24 h (run at start-up and hourly). Returns the number deleted. */
export function purgeIdempotency(services: Pick<ApiServices, "database" | "clock">): number {
  const cutoff = new Date(services.clock.now().getTime() - IDEMPOTENCY_TTL_MS).toISOString();
  return services.database.writeTx(({ db }) => {
    const old = db
      .select({ key: idempotencyRecord.key })
      .from(idempotencyRecord)
      .where(lt(idempotencyRecord.createdAt, cutoff))
      .all();
    db.delete(idempotencyRecord).where(lt(idempotencyRecord.createdAt, cutoff)).run();
    return old.length;
  });
}
