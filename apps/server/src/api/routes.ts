import {
  type Actor,
  AddCartLineBodySchema,
  bodyLimitFor,
  CancelDecisionBodySchema,
  ChangePasswordBodySchema,
  CheckoutBodySchema,
  CreateAccountBodySchema,
  CreateTableBodySchema,
  DEVICE_COOKIE,
  DEVICE_COOKIE_MAX_AGE_SECONDS,
  DomainError,
  ItemCommandSchema,
  isDomainError,
  JoinBodySchema,
  LoginBodySchema,
  OpenSessionBodySchema,
  PatchAccountBodySchema,
  PatchCartLineBodySchema,
  PatchTableBodySchema,
  PERMISSIONS,
  PlaceOrderBodySchema,
  ROLES,
  SetPermissionsBodySchema,
  STAFF_COOKIE,
  STAFF_SESSION_HOURS,
  UpdateProfileBodySchema,
  UpdateShopBodySchema,
} from "@app/contracts";
import {
  cleanupAvatar,
  clearAvatar,
  floorPlan,
  hashPassword,
  menuCatalog,
  type PreparedAvatar,
  type PreparedPasswordChange,
  prepareAvatar,
  setAvatar,
  shopProfile,
} from "@app/core";
import { SHORT_CODE_MAX_INPUT, sha256 } from "@app/core/ids";
import type { Tx } from "@app/db";
import { joinBaseUrl } from "../config.ts";
import { aiRoutes } from "./ai-routes.ts";
import { clearCookie, isUuid, setCookie } from "./http.ts";
import { readLimited, tooLargeError } from "./limited-body.ts";
import { menuRoutes } from "./menu-routes.ts";
import { type AnyRoute, defineRoute, type RouteCtx } from "./pipeline.ts";
import { rateLimited, SHORT_CODE_LOOKUPS_PER_MINUTE } from "./rate-limit.ts";
import type { ApiServices } from "./services.ts";

function actorOf(ctx: RouteCtx<unknown>): Actor {
  if (!ctx.actor) throw new DomainError("UNAUTHENTICATED");
  return ctx.actor;
}

/** The route table (contract C1 routes owned by U1). Order does not matter; every route is under `/api`. */
export function buildRoutes(services: ApiServices): AnyRoute[] {
  const { core, database, config } = services;
  const read = <T>(fn: (db: typeof database.db) => T): T => database.readTx(fn);
  const joinUrl = (code: string) => `${joinBaseUrl(config)}/join/${code}`;
  const shopRead = { uploadsDir: config.uploadsDir, warn: (m: string) => services.logger.warn(m) };
  const shopNow = (tx: Tx) => shopProfile.getShop(tx.db, shopRead);
  /** The password hash is made BEFORE the write transaction: the body of a transaction cannot await. */
  const hashPrepared = async (password: string | undefined) => ({
    passwordHash: password === undefined ? undefined : await hashPassword(password),
  });

  /** A fresh QR link for a replayed "open session" / "new QR" request (the raw code is never stored). */
  const replayWithNewCode = (tx: Tx, sessionId: string, actor: Actor) => {
    const issued = core.tableSessions.createJoinCode(tx, actor, sessionId);
    return { joinUrl: joinUrl(issued.code), shortCode: issued.shortCode, expiresAt: issued.expiresAt };
  };

  /** A short code is typed by hand, so its lookups are capped for the whole server (429 with Retry-After). */
  const limitShortLookups = (code: string | undefined) => {
    if ((code ?? "").length > SHORT_CODE_MAX_INPUT) return;
    const decision = services.rateLimiter.hit("short-code-lookup", SHORT_CODE_LOOKUPS_PER_MINUTE);
    if (!decision.ok) throw rateLimited(decision.retryAfterSeconds);
  };

  const routes: AnyRoute[] = [
    // ---------- public ----------
    defineRoute({
      method: "GET",
      path: "/health",
      op: "GET /health",
      auth: "public",
      handle: () => {
        let dbOk = false;
        try {
          dbOk = database.ping();
        } catch {
          dbOk = false;
        }
        if (!dbOk) return { status: 503, body: { status: "degraded", db: "error" } };
        return {
          status: 200,
          body: {
            status: "ok",
            db: "ok",
            uptimeSeconds: services.realtime.uptimeSeconds,
            sseConnections: services.realtime.connections,
          },
        };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/shop",
      op: "GET /shop",
      auth: "public",
      handle: () => ({ status: 200, body: read((db) => shopProfile.getShop(db, shopRead)) }),
    }),
    defineRoute({
      method: "POST",
      path: "/auth/login",
      op: "POST /auth/login",
      auth: "public",
      body: LoginBodySchema,
      handle: async (ctx) => {
        const result = await core.staffAccess.login(ctx.body.username, ctx.body.password);
        return {
          status: 200,
          body: result.me,
          cookies: [setCookie(STAFF_COOKIE, result.token, STAFF_SESSION_HOURS * 3600)],
        };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/join/{code}",
      op: "GET /join/{code}",
      auth: "public",
      handle: (ctx) => {
        limitShortLookups(ctx.params.code);
        return {
          status: 200,
          // GET never consumes the code (BR3.4); the device cookie only tells whether it is already in a session.
          body: read((db) => core.tableSessions.getJoinInfo(db, ctx.params.code ?? "", ctx.deviceToken)),
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/join/{code}",
      op: "POST /join/{code}",
      auth: "public",
      body: JoinBodySchema,
      idempotency: {
        // R-10: the key belongs to the QR code, not to a staff member or device.
        actorKey: (ctx) => ({ kind: "joinCode", id: sha256(ctx.params.code ?? "") }),
        // BR19.8: a replay never rotates the token of the device that holds the matching cookie, and only a device
        // that just joined and never called the API gets a new one (a lost response); anyone else is refused.
        onReplay: (tx, stored, ctx) => {
          if (!stored.guestDeviceId) throw new DomainError("NOT_FOUND");
          const again = core.tableSessions.replayJoin(tx, stored.guestDeviceId, ctx.deviceToken);
          if (again.reissued)
            services.logger.warn("security", { event: "join.token_reissued", sessionId: again.sessionId });
          return {
            status: stored.status,
            body: { sessionId: again.sessionId, label: again.label, deviceLabel: again.deviceLabel },
            cookies: again.token
              ? [setCookie(DEVICE_COOKIE, again.token, DEVICE_COOKIE_MAX_AGE_SECONDS)]
              : [],
          };
        },
      },
      write: (tx, ctx) => {
        const outcome = core.tableSessions.join(
          tx,
          ctx.params.code ?? "",
          ctx.deviceToken,
          ctx.body.leaveCurrent === true,
        );
        return {
          status: 200,
          body: { sessionId: outcome.sessionId, label: outcome.label, deviceLabel: outcome.deviceLabel },
          cookies: outcome.deviceToken
            ? [setCookie(DEVICE_COOKIE, outcome.deviceToken, DEVICE_COOKIE_MAX_AGE_SECONDS)]
            : [],
          extra: { guestDeviceId: outcome.guestDeviceId },
          // A device that was already a member (no new cookie) is no new join; a leave-and-join is a switch.
          ...(outcome.deviceToken
            ? {
                opLog: {
                  op: ctx.body.leaveCurrent === true ? "join.switch" : "join.accept",
                  sessionId: outcome.sessionId,
                  targetId: outcome.guestDeviceId,
                },
              }
            : {}),
        };
      },
    }),

    // ---------- staff session ----------
    defineRoute({
      method: "POST",
      path: "/auth/logout",
      op: "POST /auth/logout",
      auth: "staff",
      handle: (ctx) => {
        if (ctx.staffToken) core.staffAccess.logout(ctx.staffToken);
        return { status: 204, cookies: [clearCookie(STAFF_COOKIE)] };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/auth/me",
      op: "GET /auth/me",
      auth: "staff",
      handle: (ctx) => {
        const actor = actorOf(ctx);
        if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
        return { status: 200, body: core.staffAccess.me(actor) };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/admin/accounts",
      op: "GET /admin/accounts",
      auth: "staff",
      handle: (ctx) => ({
        status: 200,
        body: read((db) => core.staffAdmin.listAccounts(db, actorOf(ctx))),
      }),
    }),

    // ---------- U2: staff administration (A1) ----------
    defineRoute({
      method: "POST",
      path: "/admin/accounts",
      op: "POST /admin/accounts",
      auth: "staff",
      body: CreateAccountBodySchema,
      // No Idempotency record: its request hash is an unsalted SHA-256 of the body, which holds the plaintext
      // password. USERNAME_TAKEN already makes a retried create safe (409, never a second account).
      idempotency: false,
      prepare: (ctx) => hashPrepared(ctx.body.password),
      write: (tx, ctx) => {
        const { passwordHash } = ctx.prepared as { passwordHash: string };
        const { account, info } = core.staffAdmin.createAccount(tx, actorOf(ctx), {
          username: ctx.body.username,
          displayName: ctx.body.displayName,
          email: ctx.body.email,
          role: ctx.body.role,
          passwordHash,
        });
        return { status: 201, body: account, adminAction: info };
      },
    }),
    defineRoute({
      method: "PATCH",
      path: "/admin/accounts/{staffAccountId}",
      op: "PATCH /admin/accounts/{staffAccountId}",
      auth: "staff",
      body: PatchAccountBodySchema,
      idempotency: false,
      // FR4.2: no password branch any more; nothing to hash before the transaction.
      write: (tx, ctx) => {
        const { account, info } = core.staffAdmin.patchAccount(
          tx,
          actorOf(ctx),
          ctx.params.staffAccountId ?? "",
          ctx.body,
        );
        return { status: 200, body: account, adminAction: info };
      },
    }),

    // ---------- U2: shop profile (M8) ----------
    defineRoute({
      method: "PUT",
      path: "/admin/shop",
      op: "PUT /admin/shop",
      auth: "staff",
      body: UpdateShopBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const { changed } = shopProfile.updateShop(tx, ctx.body);
        return {
          status: 200,
          body: shopNow(tx),
          adminAction: { action: "shop.update", fields: changed },
        };
      },
    }),
    defineRoute({
      method: "PUT",
      path: "/admin/shop/logo",
      op: "PUT /admin/shop/logo",
      auth: "staff",
      bodyKind: "multipart",
      idempotency: false,
      // Outside the transaction: read the (limited) body, check the content, write the file (NFR6.14, BR12.3).
      prepare: async (ctx) => {
        const contentType = ctx.request.headers.get("content-type") ?? "";
        if (!/^multipart\/form-data/i.test(contentType)) throw shopProfile.logoError();
        let bytes: Uint8Array<ArrayBuffer>;
        try {
          bytes = await readLimited(ctx.request, bodyLimitFor("PUT", "/admin/shop/logo"));
        } catch (error) {
          throw isDomainError(error) && error.code === "PAYLOAD_TOO_LARGE"
            ? tooLargeError("PUT /admin/shop/logo")
            : error;
        }
        let file: FormDataEntryValue | null;
        try {
          file = (await new Response(bytes, { headers: { "content-type": contentType } }).formData()).get(
            "logo",
          );
        } catch {
          throw shopProfile.logoError();
        }
        if (!(file instanceof Blob)) throw shopProfile.logoError();
        return shopProfile.prepareLogo(new Uint8Array(await file.arrayBuffer()), config.uploadsDir);
      },
      cleanup: (prepared) => shopProfile.cleanupLogo(prepared as shopProfile.PreparedLogo),
      write: (tx, ctx) => {
        const { logoVersion } = shopProfile.setLogo(tx, ctx.prepared as shopProfile.PreparedLogo);
        return {
          status: 200,
          body: shopNow(tx),
          adminAction: { action: "shop.logo-set", logoVersion },
        };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/admin/shop/logo",
      op: "DELETE /admin/shop/logo",
      auth: "staff",
      idempotency: false,
      write: (tx) => {
        const { logoVersion, changed } = shopProfile.clearLogo(tx, config.uploadsDir);
        return {
          status: 200,
          body: shopNow(tx),
          ...(changed ? { adminAction: { action: "shop.logo-clear", logoVersion } } : {}),
        };
      },
    }),

    // ---------- U2: tables (M7) ----------
    defineRoute({
      method: "GET",
      path: "/admin/tables",
      op: "GET /admin/tables",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => floorPlan.listAdminTables(db)) }),
    }),
    defineRoute({
      method: "POST",
      path: "/admin/tables",
      op: "POST /admin/tables",
      auth: "staff",
      body: CreateTableBodySchema,
      write: (tx, ctx) => {
        const { table, info } = floorPlan.createTable(tx, actorOf(ctx), ctx.body);
        return { status: 201, body: table, adminAction: info };
      },
    }),
    defineRoute({
      method: "PATCH",
      path: "/admin/tables/{tableId}",
      op: "PATCH /admin/tables/{tableId}",
      auth: "staff",
      body: PatchTableBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const { table, info } = floorPlan.patchTable(tx, actorOf(ctx), ctx.params.tableId ?? "", ctx.body);
        return { status: 200, body: table, adminAction: info };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/admin/tables/{tableId}",
      op: "DELETE /admin/tables/{tableId}",
      auth: "staff",
      idempotency: false,
      write: (tx, ctx) => {
        const { result, info } = floorPlan.deleteTable(tx, actorOf(ctx), ctx.params.tableId ?? "");
        return { status: 200, body: result, adminAction: info };
      },
    }),

    // ---------- floor and sessions ----------
    defineRoute({
      method: "GET",
      path: "/tables",
      op: "GET /tables",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => core.views.tables(db)) }),
    }),
    defineRoute({
      method: "GET",
      path: "/sessions",
      op: "GET /sessions",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => core.views.openSessions(db)) }),
    }),
    defineRoute({
      method: "POST",
      path: "/sessions",
      op: "POST /sessions",
      auth: "staff",
      body: OpenSessionBodySchema,
      idempotency: {
        storeBody: (body) => ({ session: (body as { session?: unknown } | undefined)?.session }),
        onReplay: (tx, stored, ctx) => {
          const session = (stored.body as { session: { sessionId: string } }).session;
          return {
            status: stored.status,
            body: { session, ...replayWithNewCode(tx, session.sessionId, actorOf(ctx)) },
          };
        },
      },
      write: (tx, ctx) => {
        const opened = core.tableSessions.openSession(tx, actorOf(ctx), ctx.body.tableId);
        return {
          status: 201,
          body: {
            session: opened.session,
            joinUrl: joinUrl(opened.joinCode.code),
            shortCode: opened.joinCode.shortCode,
            expiresAt: opened.joinCode.expiresAt,
          },
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/sessions/{sessionId}/join-codes",
      op: "POST /sessions/{sessionId}/join-codes",
      auth: "any",
      idempotency: {
        storeBody: () => ({}),
        onReplay: (tx, stored, ctx) => ({
          status: stored.status,
          body: replayWithNewCode(tx, ctx.params.sessionId ?? "", actorOf(ctx)),
        }),
      },
      write: (tx, ctx) => {
        const issued = core.tableSessions.createJoinCode(tx, actorOf(ctx), ctx.params.sessionId ?? "");
        return {
          status: 201,
          body: { joinUrl: joinUrl(issued.code), shortCode: issued.shortCode, expiresAt: issued.expiresAt },
          opLog: { op: "invite.create", sessionId: ctx.params.sessionId ?? "" },
        };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/menu",
      op: "GET /menu",
      auth: "any",
      handle: () => ({ status: 200, body: read((db) => menuCatalog.listOnSale(db)) }),
    }),

    // ---------- recommendations (U7, C7): read only, never on the order, cart or checkout path (BR29.3) ----------
    defineRoute({
      method: "GET",
      path: "/recommendations/most-ordered",
      op: "GET /recommendations/most-ordered",
      auth: "any",
      handle: (ctx) => {
        // x-roles already refused Kitchen (403); the switch only empties the answer (BR29.3).
        const result = config.recommendationsEnabled
          ? read((db) => core.recommendations.mostOrderedWithSource(db))
          : { dishIds: [], cached: false };
        services.logger.info("recommend.most_ordered", {
          requestId: ctx.requestId,
          count: result.dishIds.length,
          cached: result.cached,
        });
        return { status: 200, body: { dishIds: result.dishIds } };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/sessions/{sessionId}/recommendations/together",
      op: "GET /sessions/{sessionId}/recommendations/together",
      auth: "any",
      handle: (ctx) => {
        const sessionId = ctx.params.sessionId ?? "";
        // A guest device of another session was refused (403) by ApiLayer; an unknown session is 404 here too
        // when the switch is off, so the switch never hides a wrong id.
        const result = config.recommendationsEnabled
          ? read((db) => core.recommendations.together(db, sessionId))
          : read((db) => {
              core.tableSessions.getSession(db, sessionId);
              return { dishIds: [], source: "bestPick" as const };
            });
        services.logger.info("recommend.together", {
          requestId: ctx.requestId,
          sessionId,
          count: result.dishIds.length,
          source: result.source,
        });
        return { status: 200, body: result };
      },
    }),

    // ---------- cart and orders ----------
    defineRoute({
      method: "GET",
      path: "/sessions/{sessionId}/cart",
      op: "GET /sessions/{sessionId}/cart",
      auth: "any",
      handle: (ctx) => ({
        status: 200,
        body: read((db) => core.sharedCart.getCart(db, ctx.params.sessionId ?? "")),
      }),
    }),
    defineRoute({
      method: "POST",
      path: "/sessions/{sessionId}/cart/lines",
      op: "POST /sessions/{sessionId}/cart/lines",
      auth: "any",
      body: AddCartLineBodySchema,
      write: (tx, ctx) => ({
        status: 200,
        body: core.sharedCart.addLine(tx, actorOf(ctx), ctx.params.sessionId ?? "", ctx.body),
        opLog: { op: "cart.line.add", sessionId: ctx.params.sessionId ?? "" },
      }),
    }),
    defineRoute({
      method: "PATCH",
      path: "/sessions/{sessionId}/cart/lines/{cartLineId}",
      op: "PATCH /sessions/{sessionId}/cart/lines/{cartLineId}",
      auth: "any",
      body: PatchCartLineBodySchema,
      write: (tx, ctx) => ({
        status: 200,
        body: core.sharedCart.updateLine(
          tx,
          actorOf(ctx),
          ctx.params.sessionId ?? "",
          ctx.params.cartLineId ?? "",
          ctx.body,
        ),
        opLog: { op: "cart.line.update", sessionId: ctx.params.sessionId ?? "" },
      }),
    }),
    defineRoute({
      method: "DELETE",
      path: "/sessions/{sessionId}/cart/lines/{cartLineId}",
      op: "DELETE /sessions/{sessionId}/cart/lines/{cartLineId}",
      auth: "any",
      write: (tx, ctx) => ({
        status: 200,
        body: core.sharedCart.removeLine(
          tx,
          actorOf(ctx),
          ctx.params.sessionId ?? "",
          ctx.params.cartLineId ?? "",
        ),
        opLog: { op: "cart.line.remove", sessionId: ctx.params.sessionId ?? "" },
      }),
    }),
    defineRoute({
      method: "POST",
      path: "/sessions/{sessionId}/orders",
      op: "POST /sessions/{sessionId}/orders",
      auth: "any",
      body: PlaceOrderBodySchema,
      write: (tx, ctx) => {
        const key = ctx.request.headers.get("Idempotency-Key");
        if (!isUuid(key)) throw new DomainError("VALIDATION_FAILED");
        const created = core.sharedCart.submit(
          tx,
          actorOf(ctx),
          ctx.params.sessionId ?? "",
          key,
          ctx.body.cartVersion,
        );
        return {
          status: 201,
          body: { orderId: created.orderId, items: created.items },
          ...(created.created
            ? {
                opLog: {
                  op: "cart.submit",
                  sessionId: ctx.params.sessionId ?? "",
                  targetId: created.orderId,
                },
              }
            : {}),
        };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/sessions/{sessionId}/history",
      op: "GET /sessions/{sessionId}/history",
      auth: "any",
      handle: (ctx) => ({
        status: 200,
        body: read((db) => {
          const sessionId = ctx.params.sessionId ?? "";
          core.tableSessions.getSession(db, sessionId);
          return core.ordering.history(db, sessionId);
        }),
      }),
    }),

    // ---------- kitchen ----------
    defineRoute({
      method: "GET",
      path: "/kitchen/board",
      op: "GET /kitchen/board",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => core.views.kitchenState(db)) }),
    }),
    // The caller's own switch, read from the database on every call so a change applies without a new login (FR4.7).
    defineRoute({
      method: "GET",
      path: "/kitchen/access",
      op: "GET /kitchen/access",
      auth: "staff",
      handle: (ctx) => {
        const actor = actorOf(ctx);
        if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
        return {
          status: 200,
          body: { canOperate: read((db) => core.permissions.allows(db, actor.role, "kitchen.operate")) },
        };
      },
    }),
    // ---------- role x permission matrix (FR1.3); it replaced /admin/kitchen-access ----------
    defineRoute({
      method: "GET",
      path: "/admin/permissions",
      op: "GET /admin/permissions",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => core.permissions.view(db)) }),
    }),
    defineRoute({
      method: "PUT",
      path: "/admin/permissions",
      op: "PUT /admin/permissions",
      auth: "staff",
      body: SetPermissionsBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const before = core.permissions.matrix(tx.db);
        const view = core.permissions.setMatrix(tx, actorOf(ctx), ctx.body.matrix);
        const changed = ROLES.flatMap((role) =>
          PERMISSIONS.filter((p) => before[role][p] !== view.matrix[role]?.[p]).map((p) => `${role}.${p}`),
        );
        return { status: 200, body: view, adminAction: { action: "permissions.update", fields: changed } };
      },
    }),

    // ---------- profile: details, password and avatar of the caller (FR3, FR4) ----------
    defineRoute({
      method: "PUT",
      path: "/me/profile",
      op: "PUT /me/profile",
      auth: "staff",
      body: UpdateProfileBodySchema,
      idempotency: false,
      // Always the caller's own row: the actor comes from the session, there is no id in the path or body (NFR1).
      write: (tx, ctx) => {
        const { me, fields } = core.staffAccess.updateOwnProfile(tx, actorOf(ctx), ctx.body);
        return {
          status: 200,
          body: me,
          ...(fields.length > 0 ? { adminAction: { action: "me.profile-update", fields } } : {}),
        };
      },
    }),
    defineRoute({
      method: "PUT",
      path: "/me/password",
      op: "PUT /me/password",
      auth: "staff",
      body: ChangePasswordBodySchema,
      // No Idempotency record: its request hash would hold the plaintext passwords (same reason as account create).
      idempotency: false,
      // argon2 runs here, before the transaction; the transaction only stores the hash and revokes other sessions.
      prepare: (ctx) =>
        core.staffAccess.prepareChangePassword(actorOf(ctx), ctx.body.currentPassword, ctx.body.newPassword),
      write: (tx, ctx) => {
        core.staffAccess.applyChangePassword(
          tx,
          actorOf(ctx),
          ctx.prepared as PreparedPasswordChange,
          ctx.staffToken,
        );
        return { status: 204, adminAction: { action: "me.password-change" } };
      },
    }),
    defineRoute({
      method: "PUT",
      path: "/me/avatar",
      op: "PUT /me/avatar",
      auth: "staff",
      bodyKind: "raw",
      idempotency: false,
      prepare: async (ctx) => {
        let bytes: Uint8Array<ArrayBuffer>;
        try {
          bytes = await readLimited(ctx.request, bodyLimitFor("PUT", "/me/avatar"));
        } catch (error) {
          throw isDomainError(error) && error.code === "PAYLOAD_TOO_LARGE"
            ? tooLargeError("PUT /me/avatar")
            : error;
        }
        return prepareAvatar(database.db, actorOf(ctx), bytes, config.uploadsDir);
      },
      cleanup: (prepared) => cleanupAvatar(prepared as PreparedAvatar),
      write: (tx, ctx) => {
        const actor = actorOf(ctx);
        setAvatar(tx, services.clock, actor, ctx.prepared as PreparedAvatar);
        return {
          status: 200,
          body: core.staffAccess.me(actor as Actor & { kind: "staff" }, tx.db),
          adminAction: { action: "me.avatar.put" },
        };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/me/avatar",
      op: "DELETE /me/avatar",
      auth: "staff",
      idempotency: false,
      write: (tx, ctx) => {
        const actor = actorOf(ctx);
        const changed = clearAvatar(tx, services.clock, actor, config.uploadsDir);
        return {
          status: 200,
          body: core.staffAccess.me(actor as Actor & { kind: "staff" }, tx.db),
          ...(changed ? { adminAction: { action: "me.avatar.delete" } } : {}),
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/items/{orderItemId}/advance",
      op: "POST /items/{orderItemId}/advance",
      auth: "staff",
      body: ItemCommandSchema,
      write: (tx, ctx) => {
        const itemId = ctx.params.orderItemId ?? "";
        const hadPending = core.kitchen.getItems(tx.db, [itemId])[0]?.cancelRequested === true;
        const item = core.kitchen.advance(tx, actorOf(ctx), itemId, ctx.body);
        // BR21.9: serving an item expired its pending cancel request in the same transaction.
        return {
          status: 200,
          body: item,
          ...(hadPending && item.status === "Served"
            ? { opLog: { op: "cancel.expire", sessionId: item.sessionId, targetId: itemId } }
            : {}),
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/items/{orderItemId}/revert",
      op: "POST /items/{orderItemId}/revert",
      auth: "staff",
      body: ItemCommandSchema,
      write: (tx, ctx) => {
        const item = core.kitchen.revert(tx, actorOf(ctx), ctx.params.orderItemId ?? "", ctx.body);
        return {
          status: 200,
          body: item,
          opLog: {
            op: "item.revert",
            sessionId: item.sessionId,
            targetId: item.orderItemId,
            from: ctx.body.expectedStatus,
            to: item.status,
          },
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/items/{orderItemId}/remake",
      op: "POST /items/{orderItemId}/remake",
      auth: "staff",
      body: ItemCommandSchema,
      write: (tx, ctx) => {
        const item = core.kitchen.remake(tx, actorOf(ctx), ctx.params.orderItemId ?? "", ctx.body);
        return {
          status: 200,
          body: item,
          opLog: {
            op: "item.remake",
            sessionId: item.sessionId,
            targetId: item.orderItemId,
            from: ctx.body.expectedStatus,
            to: item.status,
          },
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/cancel-requests/{cancelRequestId}/decision",
      op: "POST /cancel-requests/{cancelRequestId}/decision",
      auth: "staff",
      body: CancelDecisionBodySchema,
      write: (tx, ctx) => {
        const done = core.kitchen.decideCancel(tx, actorOf(ctx), ctx.params.cancelRequestId ?? "", ctx.body);
        const op =
          done.decision === "approved"
            ? "cancel.approve"
            : done.decision === "rejected"
              ? "cancel.reject"
              : "cancel.expire";
        // No note in the log (NFR14.22): the target is the request id.
        return {
          status: 200,
          body: done,
          opLog: { op, sessionId: done.item.sessionId, targetId: ctx.params.cancelRequestId ?? "" },
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/items/{orderItemId}/cancel-requests",
      op: "POST /items/{orderItemId}/cancel-requests",
      auth: "any",
      body: ItemCommandSchema,
      write: (tx, ctx) => {
        const made = core.kitchen.requestCancel(tx, actorOf(ctx), ctx.params.orderItemId ?? "", ctx.body);
        return {
          status: 201,
          body: { cancelRequestId: made.cancelRequestId },
          // No note in the log (NFR14.18): it is free text typed by a guest.
          opLog: { op: "cancel.request", targetId: made.orderItemId },
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/cancel-requests/{cancelRequestId}/withdraw",
      op: "POST /cancel-requests/{cancelRequestId}/withdraw",
      auth: "any",
      write: (tx, ctx) => {
        const done = core.kitchen.withdrawCancel(tx, actorOf(ctx), ctx.params.cancelRequestId ?? "");
        return {
          status: 200,
          body: done,
          opLog: { op: "cancel.withdraw", sessionId: done.item.sessionId, targetId: done.item.orderItemId },
        };
      },
    }),
    defineRoute({
      method: "POST",
      path: "/items/{orderItemId}/cancel",
      op: "POST /items/{orderItemId}/cancel",
      auth: "any",
      body: ItemCommandSchema,
      write: (tx, ctx) => ({
        status: 200,
        body: core.kitchen.cancelItem(tx, actorOf(ctx), ctx.params.orderItemId ?? "", ctx.body),
      }),
    }),

    // ---------- checkout ----------
    defineRoute({
      method: "GET",
      path: "/sessions/{sessionId}/checkout-preview",
      op: "GET /sessions/{sessionId}/checkout-preview",
      auth: "staff",
      handle: (ctx) => ({
        status: 200,
        body: read((db) => core.checkout.preview(db, ctx.params.sessionId ?? "")),
      }),
    }),
    defineRoute({
      method: "POST",
      path: "/sessions/{sessionId}/checkout",
      op: "POST /sessions/{sessionId}/checkout",
      auth: "staff",
      body: CheckoutBodySchema,
      write: (tx, ctx) => {
        const sessionId = ctx.params.sessionId ?? "";
        const { result, counts } = core.checkout.confirm(tx, actorOf(ctx), sessionId, ctx.body);
        // BR41.4, NFR14.36: numbers only, never an item name, a label or the request body.
        return { status: 200, body: result, opLog: { op: "checkout.confirmed", sessionId, counts } };
      },
    }),

    // ---------- realtime ----------
    defineRoute({
      method: "GET",
      path: "/realtime/snapshot",
      op: "GET /realtime/snapshot",
      auth: "any",
      handle: (ctx) => {
        const channels = services.realtime.authoriseChannels(actorOf(ctx), ctx.query.get("channels"));
        return { status: 200, body: services.realtime.snapshot(channels) };
      },
    }),
    defineRoute({
      method: "GET",
      path: "/realtime/stream",
      op: "GET /realtime/stream",
      auth: "any",
      handle: (ctx) => {
        const actor = actorOf(ctx);
        const channels = services.realtime.authoriseChannels(actor, ctx.query.get("channels"));
        // A device whose session is already closed was rejected by authenticate (409 SESSION_CLOSED).
        const response = services.realtime.openStream(actor, channels, ctx.staffToken, ctx.request.signal);
        return { status: 200, response };
      },
    }),
  ];
  return [...routes, ...menuRoutes(services), ...aiRoutes(services)];
}
