import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { X_ROLES } from "@app/contracts";
import { schema } from "@app/db";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

function logoRequest(cookie: string, bytes: Uint8Array<ArrayBuffer>, filename = "logo.png") {
  const form = new FormData();
  form.set("logo", new File([bytes], filename, { type: "image/png" }));
  return h.api.handle(
    new Request("http://localhost:3000/api/admin/shop/logo", {
      method: "PUT",
      headers: { Origin: ORIGIN, Cookie: cookie },
      body: form,
    }),
  );
}

const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T;

describe("U2 admin routes", () => {
  test("NFR2.5 NFR6.10 x-roles for every new route x every role, a guest and a signed-out caller", async () => {
    const { code } = await h.openSession();
    const guest = (await h.join(code)).cookie;
    const cookies: Record<string, string> = {
      SA: await h.login("owner"),
      M: await h.login("manager"),
      W: await h.login("waiter"),
      K: await h.login("kitchen"),
      G: guest,
    };
    const routes = [
      ["GET", "/api/admin/accounts", "GET /admin/accounts"],
      ["POST", "/api/admin/accounts", "POST /admin/accounts"],
      ["PATCH", "/api/admin/accounts/nope", "PATCH /admin/accounts/{staffAccountId}"],
      ["PUT", "/api/admin/shop", "PUT /admin/shop"],
      ["PUT", "/api/admin/shop/logo", "PUT /admin/shop/logo"],
      ["DELETE", "/api/admin/shop/logo", "DELETE /admin/shop/logo"],
      ["GET", "/api/admin/tables", "GET /admin/tables"],
      ["POST", "/api/admin/tables", "POST /admin/tables"],
      ["PATCH", "/api/admin/tables/nope", "PATCH /admin/tables/{tableId}"],
      ["DELETE", "/api/admin/tables/nope", "DELETE /admin/tables/{tableId}"],
    ] as const;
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
    expect(denied).toBe(routes.length * 3); // Waiter, Kitchen, Guest on each
  });

  test("AC1.5.1 AC1.5.3 a Manager creates a Waiter (201), a duplicate name is 409 with the message under the field", async () => {
    const manager = await h.login("manager");
    const body = {
      username: " Floor.One ",
      displayName: "Floor One",
      email: "floor.one@example.test",
      role: "Waiter",
      password: "a-long-password",
    };
    const created = await h.call("POST", "/api/admin/accounts", { cookie: manager, body });
    expect(created.status).toBe(201);
    const account = await json<{ username: string; role: string; passwordHash?: string }>(created);
    expect(account).toMatchObject({ username: "floor.one", role: "Waiter" });
    expect(JSON.stringify(account)).not.toContain("a-long-password");
    expect("passwordHash" in account).toBe(false);
    const dup = await h.call("POST", "/api/admin/accounts", {
      cookie: manager,
      body: { ...body, username: "FLOOR.ONE" },
    });
    expect(dup.status).toBe(409);
    expect(await json(dup)).toMatchObject({ code: "USERNAME_TAKEN", message: "This username is taken." });
    // The new person signs in.
    const login = await h.call("POST", "/api/auth/login", {
      body: { username: "floor.one", password: "a-long-password" },
      key: null,
    });
    expect(login.status).toBe(200);
  });

  test("AC1.5.2 BR11.9 a Manager cannot create a Manager (403); a bad username or short password is 400 per field", async () => {
    const manager = await h.login("manager");
    const make = (over: object) =>
      h.call("POST", "/api/admin/accounts", {
        cookie: manager,
        body: {
          username: "someone",
          displayName: "Some One",
          email: "someone@example.test",
          role: "Waiter",
          password: "long-enough-1",
          ...over,
        },
      });
    expect((await make({ role: "Manager" })).status).toBe(403);
    expect((await make({ role: "SuperAdmin" })).status).toBe(403);
    const badName = await make({ username: "no spaces!" });
    expect(badName.status).toBe(400);
    expect((await json<{ details: { fields: object } }>(badName)).details.fields).toHaveProperty("username");
    const shortPw = await make({ password: "short" });
    expect(shortPw.status).toBe(400);
    expect((await json<{ details: { fields: object } }>(shortPw)).details.fields).toHaveProperty("password");
  });

  test("NFR4.5 resending POST /admin/accounts creates one account (409 on retry) and stores no idempotency record; a table POST replays", async () => {
    const manager = await h.login("manager");
    const key = crypto.randomUUID();
    const body = {
      username: "once.only",
      displayName: "Once",
      email: "once.only@example.test",
      role: "Kitchen",
      password: "long-enough-1",
    };
    const first = await h.call("POST", "/api/admin/accounts", { cookie: manager, body, key });
    const again = await h.call("POST", "/api/admin/accounts", { cookie: manager, body, key });
    expect(first.status).toBe(201);
    expect(again.status).toBe(409);
    // The request hash of an idempotent record would be an unsalted SHA-256 of a body holding the password,
    // so the accounts route must leave nothing in the table.
    const stored = JSON.stringify(h.fx.database.db.select().from(schema.idempotencyRecord).all());
    expect(stored).not.toContain("/admin/accounts");
    expect(stored).not.toContain("long-enough-1");
    const list = await json<{ username: string }[]>(
      await h.call("GET", "/api/admin/accounts", { cookie: manager }),
    );
    expect(list.filter((a) => a.username === "once.only")).toHaveLength(1);
    const tkey = crypto.randomUUID();
    await h.call("POST", "/api/admin/tables", { cookie: manager, body: { name: "Once" }, key: tkey });
    await h.call("POST", "/api/admin/tables", { cookie: manager, body: { name: "Once" }, key: tkey });
    const tables = await json<{ name: string }[]>(
      await h.call("GET", "/api/admin/tables", { cookie: manager }),
    );
    expect(tables.filter((t) => t.name === "Once")).toHaveLength(1);
  });

  test("BR11.10 PATCH needs exactly one change (400), 404 for an unknown or out-of-view account, 403 for the owner", async () => {
    const manager = await h.login("manager");
    const patch = (id: string, body: unknown, cookie = manager) =>
      h.call("PATCH", `/api/admin/accounts/${id}`, { cookie, body, key: null }); // no Idempotency-Key needed
    expect((await patch(h.fx.accounts.waiter.id, {})).status).toBe(400);
    expect((await patch(h.fx.accounts.waiter.id, { role: "Kitchen", status: "locked" })).status).toBe(400);
    expect((await patch("no-such-id", { role: "Kitchen" })).status).toBe(404);
    expect((await patch(h.fx.accounts.owner.id, { role: "Kitchen" })).status).toBe(404); // outside a Manager's view
    expect((await patch(h.fx.accounts.waiter.id, { role: "Manager" })).status).toBe(403);
    const owner = await h.login("owner");
    expect((await patch(h.fx.accounts.owner.id, { status: "locked" }, owner)).status).toBe(403);
    const ok = await patch(h.fx.accounts.waiter.id, { role: "Kitchen" });
    expect(ok.status).toBe(200);
    expect(await json(ok)).toMatchObject({ role: "Kitchen" });
  });

  test("BR11.7 locking over HTTP ends the person's next request with 401; FR4.2 a password reset by an admin is 400 and ends nothing", async () => {
    const manager = await h.login("manager");
    const waiter = await h.login("waiter");
    expect((await h.call("GET", "/api/auth/me", { cookie: waiter })).status).toBe(200);
    await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.waiter.id}`, {
      cookie: manager,
      body: { status: "locked" },
      key: null,
    });
    expect((await h.call("GET", "/api/auth/me", { cookie: waiter })).status).toBe(401);
    const kitchen = await h.login("kitchen");
    const reset = await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.kitchen.id}`, {
      cookie: manager,
      body: { newPassword: "fresh-password-1" },
      key: null,
    });
    expect(reset.status).toBe(400);
    expect((await h.call("GET", "/api/auth/me", { cookie: kitchen })).status).toBe(200);
  });

  test("AC1.2.1 AC1.2.2 PUT /admin/shop (JSON) replaces the fields; invalid fields are 400 per field and nothing is saved", async () => {
    const manager = await h.login("manager");
    const put = (body: unknown) => h.call("PUT", "/api/admin/shop", { cookie: manager, body, key: null });
    const ok = await put({
      name: "Test Restaurant",
      phone: "0900 000 000",
      address: "",
      primaryColor: "#112233",
    });
    expect(ok.status).toBe(200);
    const shop = await json<{ name: string; phone: string | null; address: string | null }>(
      await h.call("GET", "/api/shop"),
    );
    expect(shop).toMatchObject({ name: "Test Restaurant", phone: "0900 000 000", address: null });
    const bad = await put({ name: "  ", phone: "x", address: "", primaryColor: "#112233" });
    expect(bad.status).toBe(400);
    expect(Object.keys((await json<{ details: { fields: object } }>(bad)).details.fields).sort()).toEqual([
      "name",
      "phone",
    ]);
    expect((await json<{ name: string }>(await h.call("GET", "/api/shop"))).name).toBe("Test Restaurant");
    expect((await put({ name: "Only name" })).status).toBe(400); // PUT needs all four fields
  });

  test("AC1.2.3 BR12.3 a valid logo is stored under a random name, served at /uploads, and replaced without keeping the old file", async () => {
    const manager = await h.login("manager");
    const res = await logoRequest(manager, PNG);
    expect(res.status).toBe(200);
    const url = (await json<{ logoUrl: string }>(res)).logoUrl;
    expect(url).toMatch(/^\/uploads\/logo-[0-9a-f]{32}\.png\?v=1$/);
    const served = await h.call("GET", url);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(PNG);
    const first = readdirSync(h.uploadsDir);
    expect(first).toHaveLength(1);
    const again = await logoRequest(manager, PNG);
    expect((await json<{ logoUrl: string }>(again)).logoUrl).toContain("?v=2");
    const after = readdirSync(h.uploadsDir);
    expect(after).toHaveLength(1);
    expect(after[0]).not.toBe(first[0]);
    expect(existsSync(join(h.uploadsDir, first[0] ?? "-"))).toBe(false);
  });

  test("AC1.2.3 a wrong or oversized logo is 400 on fields.logo, the old logo stays, and no file is left behind", async () => {
    const manager = await h.login("manager");
    await logoRequest(manager, PNG);
    const before = readdirSync(h.uploadsDir);
    const exe = await logoRequest(manager, new Uint8Array([0x4d, 0x5a, 0x90, 0, 1, 2, 3]), "logo.png");
    expect(exe.status).toBe(400);
    expect((await json<{ details: { fields: { logo: string } } }>(exe)).details.fields.logo).toContain(
      "2 MB",
    );
    const big = new Uint8Array(2 * 1024 * 1024 + 10);
    big.set(PNG);
    const tooBig = await logoRequest(manager, big);
    expect(tooBig.status).toBe(400); // inside the 2 MB + 64 KB envelope, but the file itself is over 2 MB
    expect((await json<{ details: { fields: object } }>(tooBig)).details.fields).toHaveProperty("logo");
    const notMultipart = await h.call("PUT", "/api/admin/shop/logo", {
      cookie: manager,
      body: {},
      key: null,
    });
    expect(notMultipart.status).toBe(400);
    expect(readdirSync(h.uploadsDir)).toEqual(before);
    expect((await json<{ logoUrl: string | null }>(await h.call("GET", "/api/shop"))).logoUrl).toContain(
      "/uploads/",
    );
  });

  test("BR12.7 DELETE /admin/shop/logo removes the logo and the file; doing it again is fine", async () => {
    const manager = await h.login("manager");
    await logoRequest(manager, PNG);
    const del = await h.call("DELETE", "/api/admin/shop/logo", { cookie: manager, key: null });
    expect(del.status).toBe(200);
    expect((await json<{ logoUrl: string | null }>(del)).logoUrl).toBeNull();
    expect(readdirSync(h.uploadsDir)).toEqual([]);
    expect((await h.call("DELETE", "/api/admin/shop/logo", { cookie: manager, key: null })).status).toBe(200);
  });

  test("AC1.3.1-AC1.3.4 tables over HTTP: create, duplicate 409, rename, delete 409 with an open session, delete archives", async () => {
    const manager = await h.login("manager");
    const created = await h.call("POST", "/api/admin/tables", {
      cookie: manager,
      body: { name: "Bàn 7", seats: 4, area: "Indoor" },
    });
    expect(created.status).toBe(201);
    const table = await json<{ tableId: string }>(created);
    const dup = await h.call("POST", "/api/admin/tables", { cookie: manager, body: { name: "BÀN 7" } });
    expect(dup.status).toBe(409);
    expect((await json<{ code: string }>(dup)).code).toBe("TABLE_NAME_TAKEN");
    const renamed = await h.call("PATCH", `/api/admin/tables/${table.tableId}`, {
      cookie: manager,
      body: { name: "Bàn 70", seats: 6 },
      key: null,
    });
    expect(await json(renamed)).toMatchObject({ name: "Bàn 70", seats: 6 });
    // a table with an open session cannot be deleted
    const opened = await h.call("POST", "/api/sessions", {
      cookie: manager,
      body: { tableId: table.tableId },
    });
    expect(opened.status).toBe(201);
    const blocked = await h.call("DELETE", `/api/admin/tables/${table.tableId}`, {
      cookie: manager,
      key: null,
    });
    expect(blocked.status).toBe(409);
    expect(await json(blocked)).toMatchObject({
      code: "CONFLICT_IN_USE",
      message: "Close all sessions on this table first",
    });
    // a table that was never used is deleted for real
    const spare = await json<{ tableId: string }>(
      await h.call("POST", "/api/admin/tables", { cookie: manager, body: { name: "Spare" } }),
    );
    const gone = await h.call("DELETE", `/api/admin/tables/${spare.tableId}`, { cookie: manager, key: null });
    expect(await json(gone)).toEqual({ result: "deleted" });
    const list = await json<{ name: string; openSessionCount: number }[]>(
      await h.call("GET", "/api/admin/tables", { cookie: manager }),
    );
    expect(list.find((t) => t.name === "Bàn 70")?.openSessionCount).toBe(1);
    expect(list.some((t) => t.name === "Spare")).toBe(false);
  });
});
