import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { X_ROLES } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { makeJpeg, makePng } from "../../../packages/core/test/image-fixtures.ts";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

// A real small image: the upload is decoded and stored as WebP, so a bare signature no longer passes.
const PNG = makePng(64, 64);
const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T;
const fieldsOf = async (res: Response) =>
  (await json<{ details: { fields: Record<string, string> } }>(res)).details.fields;
const catId = () => h.fx.categories[0]?.id ?? "";

function putImage(cookie: string, dishId: string, body: BodyInit, headers: Record<string, string> = {}) {
  return h.api.handle(
    new Request(`http://localhost:3000/api/admin/dishes/${dishId}/image`, {
      method: "PUT",
      headers: { Origin: ORIGIN, Cookie: cookie, ...headers },
      body,
    }),
  );
}

describe("U3 menu routes: roles (NFR6.17)", () => {
  test("NFR6.17 x-roles for every U3 route x every role, a guest and a signed-out caller", async () => {
    const { code } = await h.openSession();
    const cookies: Record<string, string> = {
      SA: await h.login("owner"),
      M: await h.login("manager"),
      W: await h.login("waiter"),
      K: await h.login("kitchen"),
      G: (await h.join(code)).cookie,
    };
    const routes = [
      ["GET", "/api/admin/categories", "GET /admin/categories"],
      ["POST", "/api/admin/categories", "POST /admin/categories"],
      ["PATCH", "/api/admin/categories/nope", "PATCH /admin/categories/{categoryId}"],
      ["DELETE", "/api/admin/categories/nope", "DELETE /admin/categories/{categoryId}"],
      ["GET", "/api/admin/dishes", "GET /admin/dishes"],
      ["POST", "/api/admin/dishes", "POST /admin/dishes"],
      ["PATCH", "/api/admin/dishes/nope", "PATCH /admin/dishes/{dishId}"],
      ["DELETE", "/api/admin/dishes/nope", "DELETE /admin/dishes/{dishId}"],
      ["PUT", "/api/admin/dishes/nope/image", "PUT /admin/dishes/{dishId}/image"],
      ["DELETE", "/api/admin/dishes/nope/image", "DELETE /admin/dishes/{dishId}/image"],
      ["GET", "/api/admin/ingredients", "GET /admin/ingredients"],
      ["POST", "/api/admin/ingredients", "POST /admin/ingredients"],
      ["PATCH", "/api/admin/ingredients/nope", "PATCH /admin/ingredients/{ingredientId}"],
      ["DELETE", "/api/admin/ingredients/nope", "DELETE /admin/ingredients/{ingredientId}"],
      ["PATCH", "/api/dishes/nope/availability", "PATCH /dishes/{dishId}/availability"],
    ] as const;
    expect(routes).toHaveLength(15);
    let denied = 0;
    for (const [method, path, op] of routes) {
      const allowed = X_ROLES[op] as readonly string[];
      for (const [role, cookie] of Object.entries(cookies)) {
        const res = await h.call(method, path, { cookie, ...(method === "GET" ? {} : { body: {} }) });
        if (allowed.includes(role)) {
          expect(res.status, `${role} ${op}`).not.toBe(403);
          expect(res.status, `${role} ${op}`).not.toBe(401);
          expect(res.status, `${role} ${op}`).toBeLessThan(500);
        } else {
          expect(res.status, `${role} ${op}`).toBe(403);
          denied++;
        }
      }
      const anon = await h.call(method, path, method === "GET" ? {} : { body: {} });
      expect(anon.status, `anonymous ${op}`).toBe(401);
    }
    // 14 admin routes deny Waiter, Kitchen, Guest; availability denies Kitchen and Guest.
    expect(denied).toBe(14 * 3 + 2);
  });
});

describe("U3 menu routes: categories, ingredients", () => {
  test("AC1.4.5 create (201), duplicate (409 NAME_TAKEN on name), list with dishCount, move, delete refused with count", async () => {
    const manager = await h.login("manager");
    const created = await h.call("POST", "/api/admin/categories", {
      cookie: manager,
      body: { name: " Desserts " },
    });
    expect(created.status).toBe(201);
    const category = await json<{ categoryId: string; name: string; sortOrder: number }>(created);
    expect(category).toMatchObject({ name: "Desserts", sortOrder: 5 });
    const dup = await h.call("POST", "/api/admin/categories", {
      cookie: manager,
      body: { name: "desserts" },
    });
    expect(dup.status).toBe(409);
    expect(await json(dup)).toMatchObject({
      code: "NAME_TAKEN",
      details: { fields: { name: expect.any(String) } },
    });
    const moved = await h.call("PATCH", `/api/admin/categories/${category.categoryId}`, {
      cookie: manager,
      body: { move: "up" },
      key: null,
    });
    expect(moved.status).toBe(200);
    const list = await json<{ name: string; dishCount: number }[]>(moved);
    expect(list.map((c) => c.name)).toEqual(["Noodles", "Rice", "Sides", "Desserts", "Drinks"]);
    const del = await h.call("DELETE", `/api/admin/categories/${catId()}`, { cookie: manager, key: null });
    expect(del.status).toBe(409);
    expect(await json(del)).toMatchObject({ code: "CONFLICT_IN_USE", details: { count: 2 } });
    expect(
      (await h.call("DELETE", `/api/admin/categories/${category.categoryId}`, { cookie: manager, key: null }))
        .status,
    ).toBe(200);
  });

  test("AC8.1.1 ingredient create, rename, usage count and delete over HTTP", async () => {
    const manager = await h.login("manager");
    const made = await json<{ ingredientId: string }>(
      await h.call("POST", "/api/admin/ingredients", { cookie: manager, body: { name: "Beef", unit: "g" } }),
    );
    const dup = await h.call("POST", "/api/admin/ingredients", { cookie: manager, body: { name: " BEEF " } });
    expect(dup.status).toBe(409);
    const dish = await json<{ dishId: string }>(
      await h.call("POST", "/api/admin/dishes", {
        cookie: manager,
        body: {
          name: "Beef Pho 2",
          categoryId: catId(),
          sellingPrice: 1000,
          ingredientIds: [made.ingredientId],
        },
      }),
    );
    const list = await json<{ usedIn: number }[]>(
      await h.call("GET", "/api/admin/ingredients", { cookie: manager }),
    );
    expect(list[0]?.usedIn).toBe(1);
    const refused = await h.call("DELETE", `/api/admin/ingredients/${made.ingredientId}`, {
      cookie: manager,
      key: null,
    });
    expect(refused.status).toBe(409);
    expect(await json(refused)).toMatchObject({ code: "CONFLICT_IN_USE", details: { count: 1 } });
    await h.call("DELETE", `/api/admin/dishes/${dish.dishId}`, { cookie: manager, key: null });
    expect(
      (await h.call("DELETE", `/api/admin/ingredients/${made.ingredientId}`, { cookie: manager, key: null }))
        .status,
    ).toBe(200);
  });
});

describe("U3 menu routes: dishes", () => {
  test("AC1.4.1 create returns 201 with the server-computed discount; discountPct and unknown fields from the client are ignored", async () => {
    const manager = await h.login("manager");
    const res = await h.call("POST", "/api/admin/dishes", {
      cookie: manager,
      body: {
        name: "Bánh Mì",
        categoryId: catId(),
        sellingPrice: 30000,
        originalPrice: 40000,
        discountPct: 99,
        embedding: [1],
        archived: true,
      },
    });
    expect(res.status).toBe(201);
    expect(await json(res)).toMatchObject({ name: "Bánh Mì", discountPct: 25, archived: false });
    const menu = await json<{ dishes: { name: string; discountPct: number }[] }>(
      await h.call("GET", "/api/menu", { cookie: manager }),
    );
    expect(menu.dishes.find((d) => d.name === "Bánh Mì")?.discountPct).toBe(25);
  });

  test("AC1.4.2 every bad field comes back at once under details.fields; a taken name is 409", async () => {
    const manager = await h.login("manager");
    const bad = await h.call("POST", "/api/admin/dishes", {
      cookie: manager,
      body: { name: "  ", categoryId: "x", sellingPrice: -5, kcal: 10001, description: "d".repeat(501) },
    });
    expect(bad.status).toBe(400);
    expect(Object.keys(await fieldsOf(bad)).sort()).toEqual([
      "categoryId",
      "description",
      "kcal",
      "name",
      "sellingPrice",
    ]);
    const taken = await h.call("POST", "/api/admin/dishes", {
      cookie: manager,
      body: { name: h.fx.dishes[0]?.name.toLowerCase(), categoryId: catId(), sellingPrice: 1 },
    });
    expect(taken.status).toBe(409);
    expect(await json(taken)).toMatchObject({ code: "NAME_TAKEN" });
  });

  test("NFR4.8 a POST with the same Idempotency-Key is replayed, never a second dish", async () => {
    const manager = await h.login("manager");
    const send = () =>
      h.call("POST", "/api/admin/dishes", {
        cookie: manager,
        key: "0b8f6a1e-4c2d-4f3a-9d5e-1a2b3c4d5e6f",
        body: { name: "Once Only", categoryId: catId(), sellingPrice: 1 },
      });
    const first = await json<{ dishId: string }>(await send());
    const second = await send();
    expect(second.status).toBe(201);
    expect((await json<{ dishId: string }>(second)).dishId).toBe(first.dishId);
    const count = h.fx.database.db
      .select()
      .from(schema.dish)
      .all()
      .filter((d) => d.name === "Once Only");
    expect(count).toHaveLength(1);
  });

  test("AC1.4.6 deleting a dish that was never ordered is a hard delete, an ordered one is archived", async () => {
    const manager = await h.login("manager");
    const { code, sessionId } = await h.openSession();
    const guest = (await h.join(code)).cookie;
    const inCart = h.fx.dishes[2]?.id ?? "";
    await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: guest,
      body: { dishId: inCart, quantity: 1 },
    });
    const archived = await h.call("DELETE", `/api/admin/dishes/${inCart}`, { cookie: manager, key: null });
    expect(await json(archived)).toEqual({ result: "archived" });
    const fresh = await json<{ dishId: string }>(
      await h.call("POST", "/api/admin/dishes", {
        cookie: manager,
        body: { name: "Temp", categoryId: catId(), sellingPrice: 1 },
      }),
    );
    const gone = await h.call("DELETE", `/api/admin/dishes/${fresh.dishId}`, { cookie: manager, key: null });
    expect(await json(gone)).toEqual({ result: "deleted" });
    expect(
      (await h.call("DELETE", `/api/admin/dishes/${fresh.dishId}`, { cookie: manager, key: null })).status,
    ).toBe(404);
  });
});

describe("U3 menu routes: dish image (BR15.4, NFR6.18)", () => {
  test("AC1.4.3 raw PNG bytes are accepted whatever Content-Type says; the file is served from /uploads", async () => {
    const manager = await h.login("manager");
    const dishId = h.fx.dishes[0]?.id ?? "";
    const res = await putImage(manager, dishId, PNG, { "Content-Type": "text/plain" });
    expect(res.status).toBe(200);
    const { imageUrl } = await json<{ imageUrl: string }>(res);
    expect(imageUrl).toMatch(/^\/uploads\/dish-[0-9a-f]{32}\.webp$/);
    const served = await h.call("GET", imageUrl);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/webp");
    const replaced = await json<{ imageUrl: string }>(
      await putImage(manager, dishId, await makeJpeg(64, 64)),
    );
    expect(replaced.imageUrl).toMatch(/\.webp$/);
    expect(readdirSync(h.uploadsDir)).toHaveLength(1); // the first file is gone
    const cleared = await h.call("DELETE", `/api/admin/dishes/${dishId}/image`, {
      cookie: manager,
      key: null,
    });
    expect((await json<{ imageUrl: unknown }>(cleared)).imageUrl).toBeNull();
    expect(readdirSync(h.uploadsDir)).toHaveLength(0);
  });

  test("NFR6.18 SVG, BMP, empty and over-5MB bodies are 400 on fields.image and leave no file", async () => {
    const manager = await h.login("manager");
    const dishId = h.fx.dishes[0]?.id ?? "";
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(PNG);
    for (const body of [svg, new Uint8Array([0x42, 0x4d, 1, 2]), new Uint8Array(0), big]) {
      const res = await putImage(manager, dishId, body);
      expect(res.status).toBe(400);
      expect(Object.keys(await fieldsOf(res))).toEqual(["image"]);
    }
    expect(readdirSync(h.uploadsDir)).toHaveLength(0);
  });

  test("NFR6.14 an unknown dish is 404 before a file is written, and a chunked body over the route limit is 400 on image", async () => {
    const manager = await h.login("manager");
    expect((await putImage(manager, "missing", PNG)).status).toBe(404);
    expect(readdirSync(h.uploadsDir)).toHaveLength(0);
    const chunk = new Uint8Array(64 * 1024);
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent > 5.2 * 1024 * 1024) return c.close();
        sent += chunk.length;
        c.enqueue(chunk);
      },
    });
    const res = await h.api.handle(
      new Request("http://localhost:3000/api/admin/dishes/x/image", {
        method: "PUT",
        headers: { Origin: ORIGIN, Cookie: manager },
        body: stream,
        duplex: "half",
      } as RequestInit),
    );
    expect(res.status).toBe(400);
    expect(Object.keys(await fieldsOf(res))).toEqual(["image"]);
  });

  test("BR15.4 a signed-out caller cannot push a body into memory: 401 before the body is read", async () => {
    const res = await h.api.handle(
      new Request("http://localhost:3000/api/admin/dishes/x/image", {
        method: "PUT",
        headers: { Origin: ORIGIN },
        body: PNG,
      }),
    );
    expect(res.status).toBe(401);
    expect(existsSync(h.uploadsDir) ? readdirSync(h.uploadsDir) : []).toHaveLength(0);
  });
});

describe("U3 menu routes: availability (BR15.5)", () => {
  test("AC1.4.4 a Waiter may send soldOut, gets 403 for hidden even with soldOut; a Manager may send both", async () => {
    const dishId = h.fx.dishes[0]?.id ?? "";
    const waiter = await h.login("waiter");
    const manager = await h.login("manager");
    const ok = await h.call("PATCH", `/api/dishes/${dishId}/availability`, {
      cookie: waiter,
      body: { soldOut: true },
      key: null,
    });
    expect(ok.status).toBe(200);
    expect(await json(ok)).toMatchObject({ soldOut: true, hidden: false });
    for (const body of [{ hidden: true }, { soldOut: false, hidden: true }]) {
      const denied = await h.call("PATCH", `/api/dishes/${dishId}/availability`, {
        cookie: waiter,
        body,
        key: null,
      });
      expect(denied.status).toBe(403);
    }
    const row = () => h.fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, dishId)).get();
    expect(row()).toMatchObject({ soldOut: true, hidden: false });
    const both = await h.call("PATCH", `/api/dishes/${dishId}/availability`, {
      cookie: manager,
      body: { soldOut: false, hidden: true },
      key: null,
    });
    expect(both.status).toBe(200);
    expect(row()).toMatchObject({ soldOut: false, hidden: true });
    const menu = await json<{ dishes: { dishId: string }[] }>(
      await h.call("GET", "/api/menu", { cookie: manager }),
    );
    expect(menu.dishes.some((d) => d.dishId === dishId)).toBe(false);
  });

  test("NFR5.3 a Manager demoted to Waiter loses the U3 admin routes and Hidden on the very next request", async () => {
    const manager = await h.login("manager");
    const dish = h.fx.dishes[0]?.id ?? "";
    expect(
      (await h.call("POST", "/api/admin/categories", { cookie: manager, body: { name: "Before" } })).status,
    ).toBe(201);
    const owner = await h.login("owner");
    const demoted = await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.manager.id}`, {
      cookie: owner,
      body: { role: "Waiter" },
      key: null,
    });
    expect(demoted.status).toBe(200);
    // The same cookie, no new login: the role is read again inside the request.
    const create = await h.call("POST", "/api/admin/dishes", {
      cookie: manager,
      body: { name: "After demotion", categoryId: catId(), sellingPrice: 1000 },
    });
    expect(create.status).toBe(403);
    const hide = await h.call("PATCH", `/api/dishes/${dish}/availability`, {
      cookie: manager,
      body: { hidden: true },
      key: null,
    });
    expect(hide.status).toBe(403);
    const row = h.fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, dish)).get();
    expect(row?.hidden).toBe(false);
    // As a Waiter it may still mark Sold out.
    const sold = await h.call("PATCH", `/api/dishes/${dish}/availability`, {
      cookie: manager,
      body: { soldOut: true },
      key: null,
    });
    expect(sold.status).toBe(200);
  });
});
