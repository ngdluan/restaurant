// U3 routes: administration of categories, dishes, ingredients, dish images and availability (MenuCatalog).
// Reads use `handle`; every write runs in the pipeline's write transaction, where MenuCatalog does its own checks.
import {
  type Actor,
  AvailabilityBodySchema,
  bodyLimitFor,
  CreateCategoryBodySchema,
  CreateDishBodySchema,
  CreateIngredientBodySchema,
  DomainError,
  isDomainError,
  PatchCategoryBodySchema,
  PatchDishBodySchema,
  PatchIngredientBodySchema,
} from "@app/contracts";
import { menuCatalog } from "@app/core";
import type { Db } from "@app/db";
import { readLimited, tooLargeError } from "./limited-body.ts";
import { type AnyRoute, defineRoute, type RouteCtx } from "./pipeline.ts";
import type { ApiServices } from "./services.ts";

const IMAGE_KEY = "PUT /admin/dishes/{dishId}/image";

function actorOf(ctx: RouteCtx<unknown>): Actor {
  if (!ctx.actor) throw new DomainError("UNAUTHENTICATED");
  return ctx.actor;
}

export function menuRoutes(services: ApiServices): AnyRoute[] {
  const { core, database, config } = services;
  const read = <T>(fn: (db: Db) => T): T => database.readTx(fn);
  const dishInAnyCart = (db: Db, dishId: string) => core.sharedCart.dishInAnyCart(db, dishId);
  const openSessionIds = (db: Db) => core.tableSessions.listOpenSessions(db).map((s) => s.sessionId);

  return [
    // ---------- categories (M4) ----------
    defineRoute({
      method: "GET",
      path: "/admin/categories",
      op: "GET /admin/categories",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => menuCatalog.listAdminCategories(db)) }),
    }),
    defineRoute({
      method: "POST",
      path: "/admin/categories",
      op: "POST /admin/categories",
      auth: "staff",
      body: CreateCategoryBodySchema,
      write: (tx, ctx) => {
        const { category, info } = menuCatalog.createCategory(tx, actorOf(ctx), ctx.body);
        return { status: 201, body: category, adminAction: info };
      },
    }),
    defineRoute({
      method: "PATCH",
      path: "/admin/categories/{categoryId}",
      op: "PATCH /admin/categories/{categoryId}",
      auth: "staff",
      body: PatchCategoryBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const { categories, info } = menuCatalog.patchCategory(
          tx,
          actorOf(ctx),
          ctx.params.categoryId ?? "",
          ctx.body,
        );
        return { status: 200, body: categories, ...(info ? { adminAction: info } : {}) };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/admin/categories/{categoryId}",
      op: "DELETE /admin/categories/{categoryId}",
      auth: "staff",
      idempotency: false,
      write: (tx, ctx) => {
        const { result, info } = menuCatalog.deleteCategory(tx, actorOf(ctx), ctx.params.categoryId ?? "");
        return { status: 200, body: { result }, adminAction: info };
      },
    }),

    // ---------- dishes (M4, M5) ----------
    defineRoute({
      method: "GET",
      path: "/admin/dishes",
      op: "GET /admin/dishes",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => menuCatalog.listAdminDishes(db)) }),
    }),
    defineRoute({
      method: "POST",
      path: "/admin/dishes",
      op: "POST /admin/dishes",
      auth: "staff",
      body: CreateDishBodySchema,
      write: (tx, ctx) => {
        const { dish, info } = menuCatalog.createDish(tx, actorOf(ctx), ctx.body);
        return { status: 201, body: dish, adminAction: info };
      },
    }),
    defineRoute({
      method: "PATCH",
      path: "/admin/dishes/{dishId}",
      op: "PATCH /admin/dishes/{dishId}",
      auth: "staff",
      body: PatchDishBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const { dish, info } = menuCatalog.patchDish(tx, actorOf(ctx), ctx.params.dishId ?? "", ctx.body);
        return { status: 200, body: dish, ...(info ? { adminAction: info } : {}) };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/admin/dishes/{dishId}",
      op: "DELETE /admin/dishes/{dishId}",
      auth: "staff",
      idempotency: false,
      write: (tx, ctx) => {
        const { result, info } = menuCatalog.deleteDish(
          tx,
          actorOf(ctx),
          ctx.params.dishId ?? "",
          config.uploadsDir,
          dishInAnyCart,
        );
        return { status: 200, body: result, adminAction: info };
      },
    }),
    defineRoute({
      method: "PUT",
      path: "/admin/dishes/{dishId}/image",
      op: "PUT /admin/dishes/{dishId}/image",
      auth: "staff",
      bodyKind: "raw",
      idempotency: false,
      // After authenticate + authorize, before the transaction: read the limited body, check the CONTENT (the
      // Content-Type header is ignored, BR15.4), make sure the dish exists, write the file.
      prepare: async (ctx) => {
        let bytes: Uint8Array<ArrayBuffer>;
        try {
          bytes = await readLimited(ctx.request, bodyLimitFor("PUT", "/admin/dishes/{dishId}/image"));
        } catch (error) {
          throw isDomainError(error) && error.code === "PAYLOAD_TOO_LARGE" ? tooLargeError(IMAGE_KEY) : error;
        }
        const dishId = ctx.params.dishId ?? "";
        // Async (decoding and re-encoding the image), so it runs outside the read transaction: the dish check
        // inside `prepareDishImage` takes its own short read.
        return menuCatalog.prepareDishImage(database.db, dishId, bytes, config.uploadsDir);
      },
      cleanup: (prepared) => menuCatalog.cleanupDishImage(prepared as menuCatalog.PreparedDishImage),
      write: (tx, ctx) => {
        const { dish, info } = menuCatalog.setDishImage(
          tx,
          actorOf(ctx),
          ctx.params.dishId ?? "",
          ctx.prepared as menuCatalog.PreparedDishImage,
        );
        return { status: 200, body: dish, adminAction: info };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/admin/dishes/{dishId}/image",
      op: "DELETE /admin/dishes/{dishId}/image",
      auth: "staff",
      idempotency: false,
      write: (tx, ctx) => {
        const { dish, info } = menuCatalog.clearDishImage(
          tx,
          actorOf(ctx),
          ctx.params.dishId ?? "",
          config.uploadsDir,
        );
        return { status: 200, body: dish, ...(info ? { adminAction: info } : {}) };
      },
    }),
    defineRoute({
      method: "PATCH",
      path: "/dishes/{dishId}/availability",
      op: "PATCH /dishes/{dishId}/availability",
      auth: "staff",
      body: AvailabilityBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const { dish, info } = menuCatalog.setAvailability(
          tx,
          actorOf(ctx),
          ctx.params.dishId ?? "",
          ctx.body,
          openSessionIds,
        );
        return { status: 200, body: dish, ...(info ? { adminAction: info } : {}) };
      },
    }),

    // ---------- ingredients (M6) ----------
    defineRoute({
      method: "GET",
      path: "/admin/ingredients",
      op: "GET /admin/ingredients",
      auth: "staff",
      handle: () => ({ status: 200, body: read((db) => menuCatalog.listAdminIngredients(db)) }),
    }),
    defineRoute({
      method: "POST",
      path: "/admin/ingredients",
      op: "POST /admin/ingredients",
      auth: "staff",
      body: CreateIngredientBodySchema,
      write: (tx, ctx) => {
        const { ingredient, info } = menuCatalog.createIngredient(tx, actorOf(ctx), ctx.body);
        return { status: 201, body: ingredient, adminAction: info };
      },
    }),
    defineRoute({
      method: "PATCH",
      path: "/admin/ingredients/{ingredientId}",
      op: "PATCH /admin/ingredients/{ingredientId}",
      auth: "staff",
      body: PatchIngredientBodySchema,
      idempotency: false,
      write: (tx, ctx) => {
        const { ingredient, info } = menuCatalog.patchIngredient(
          tx,
          actorOf(ctx),
          ctx.params.ingredientId ?? "",
          ctx.body,
        );
        return { status: 200, body: ingredient, ...(info ? { adminAction: info } : {}) };
      },
    }),
    defineRoute({
      method: "DELETE",
      path: "/admin/ingredients/{ingredientId}",
      op: "DELETE /admin/ingredients/{ingredientId}",
      auth: "staff",
      idempotency: false,
      write: (tx, ctx) => {
        const { result, info } = menuCatalog.deleteIngredient(
          tx,
          actorOf(ctx),
          ctx.params.ingredientId ?? "",
        );
        return { status: 200, body: { result }, adminAction: info };
      },
    }),
  ];
}
