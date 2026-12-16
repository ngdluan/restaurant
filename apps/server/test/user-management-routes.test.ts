// User management over the real ApiLayer: the role x permission matrix decides routes at once, the profile
// routes (password, avatar) and the new fields of GET /auth/me.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import type { ErrorEnvelope, Me } from "@app/contracts";
import { TEST_PASSWORD } from "../../../packages/core/test/fixtures.ts";
import { makePng } from "../../../packages/core/test/image-fixtures.ts";
import { createHarness, type Harness, ORIGIN, putPermissions } from "./helpers.ts";

let h: Harness;
let owner: string;
let manager: string;
let waiter: string;
beforeEach(async () => {
  h = await createHarness();
  owner = await h.login("owner");
  manager = await h.login("manager");
  waiter = await h.login("waiter");
});
afterEach(() => h.close());

/** A matrix edit for `putPermissions`: set one role/permission cell. */
const setCell =
  (role: string, permission: string, granted: boolean) =>
  (matrix: Record<string, Record<string, boolean>>): void => {
    const row = matrix[role];
    if (row) row[permission] = granted;
  };
const me = async (cookie: string) => (await (await h.call("GET", "/api/auth/me", { cookie })).json()) as Me;
const put = (path: string, cookie: string, body?: BodyInit) =>
  h.api.handle(
    new Request(`http://localhost:3000/api${path}`, {
      method: "PUT",
      headers: { Origin: ORIGIN, Cookie: cookie },
      ...(body !== undefined ? { body } : {}),
    }),
  );

describe("permission matrix over HTTP (FR1.3 FR1.4 NFR2)", () => {
  test("a Waiter is 403 on /admin/tables until tables.manage is switched on, and 403 again once it is off", async () => {
    const tables = () => h.call("GET", "/api/admin/tables", { cookie: waiter });
    expect((await tables()).status).toBe(403);
    expect((await putPermissions(h, manager, owner, setCell("Waiter", "tables.manage", true))).status).toBe(
      200,
    );
    // The same session, no new sign-in: the route follows the matrix. (The core floor still decides the write.)
    expect((await tables()).status).toBe(200);
    expect((await me(waiter)).permissions).toContain("tables.manage");
    await putPermissions(h, manager, owner, setCell("Waiter", "tables.manage", false));
    expect((await tables()).status).toBe(403);
  });

  test("switching a permission off for Manager closes the route for Manager at once; SuperAdmin still reaches it", async () => {
    expect((await h.call("GET", "/api/admin/categories", { cookie: manager })).status).toBe(200);
    await putPermissions(h, owner, owner, setCell("Manager", "menu.manage", false));
    expect((await h.call("GET", "/api/admin/categories", { cookie: manager })).status).toBe(403);
    expect((await h.call("GET", "/api/admin/categories", { cookie: owner })).status).toBe(200);
    expect((await me(manager)).permissions).not.toContain("menu.manage");
  });

  test("FR1.5 SuperAdmin cannot take users.manage from itself (400) and nothing is saved", async () => {
    const res = await putPermissions(h, owner, owner, setCell("SuperAdmin", "users.manage", false));
    expect(res.status).toBe(400);
    expect(((await res.json()) as ErrorEnvelope).code).toBe("VALIDATION_FAILED");
    expect((await h.call("GET", "/api/admin/accounts", { cookie: owner })).status).toBe(200);
  });

  test("FR5.2 GET /auth/me carries avatar fields and the permissions of the role", async () => {
    const body = await me(waiter);
    expect(body.avatarUrl).toBeNull();
    expect(body.avatarSource).toBeNull();
    expect(body.permissions).toEqual(["kitchen.operate", "availability.toggle"]);
  });
});

describe("PUT /me/password (FR3.2 FR3.3 NFR1)", () => {
  const change = (cookie: string, currentPassword: string, newPassword: string) =>
    h.call("PUT", "/api/me/password", { cookie, body: { currentPassword, newPassword } });

  test("a correct change is 204, keeps this session, revokes the other one and the new password signs in", async () => {
    const other = await h.login("waiter");
    const res = await change(waiter, TEST_PASSWORD, "a-new-password-1");
    expect(res.status).toBe(204);
    expect((await h.call("GET", "/api/auth/me", { cookie: waiter })).status).toBe(200);
    expect((await h.call("GET", "/api/auth/me", { cookie: other })).status).toBe(401);
    const old = await h.call("POST", "/api/auth/login", {
      body: { username: "waiter", password: TEST_PASSWORD },
      key: null,
    });
    expect(old.status).toBe(401);
    const fresh = await h.call("POST", "/api/auth/login", {
      body: { username: "waiter", password: "a-new-password-1" },
      key: null,
    });
    expect(fresh.status).toBe(200);
  });

  test("a wrong current password is 400 with a general message; a short new one is 400; anonymous is 401", async () => {
    const wrong = await change(waiter, "not-my-password", "a-new-password-1");
    expect(wrong.status).toBe(400);
    const error = (await wrong.json()) as ErrorEnvelope;
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(JSON.stringify(error)).not.toContain("not-my-password");
    expect((await change(waiter, TEST_PASSWORD, "short")).status).toBe(400);
    const anonymous = await h.call("PUT", "/api/me/password", {
      body: { currentPassword: TEST_PASSWORD, newPassword: "a-new-password-1" },
    });
    expect(anonymous.status).toBe(401);
    // Nothing changed: the old password still signs in.
    const login = await h.call("POST", "/api/auth/login", {
      body: { username: "waiter", password: TEST_PASSWORD },
      key: null,
    });
    expect(login.status).toBe(200);
  });
});

describe("PUT and DELETE /me/avatar (FR4.1 FR4.3 FR4.4 NFR3)", () => {
  test("an uploaded avatar shows in GET /auth/me and is served from /uploads with the avatar- prefix", async () => {
    const res = await put("/me/avatar", waiter, makePng(300, 300));
    expect(res.status).toBe(200);
    const updated = (await res.json()) as Me;
    expect(updated.avatarSource).toBe("uploaded");
    expect(updated.avatarUrl).toMatch(/^\/uploads\/avatar-[0-9a-f]{32}-w400\.webp$/);
    expect((await me(waiter)).avatarUrl).toBe(updated.avatarUrl);
    const served = await h.call("GET", updated.avatarUrl ?? "");
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/webp");
    expect(readdirSync(h.uploadsDir).some((f) => f.startsWith("avatar-"))).toBe(true);
  });

  test("a second upload replaces the first file; DELETE removes the avatar and its files", async () => {
    await put("/me/avatar", waiter, makePng(200, 200));
    const first = readdirSync(h.uploadsDir).filter((f) => f.startsWith("avatar-"));
    await put("/me/avatar", waiter, makePng(200, 200));
    const second = readdirSync(h.uploadsDir).filter((f) => f.startsWith("avatar-"));
    expect(second.some((f) => first.includes(f))).toBe(false);
    const removed = await h.call("DELETE", "/api/me/avatar", { cookie: waiter });
    expect(removed.status).toBe(200);
    const body = (await removed.json()) as Me;
    expect(body.avatarUrl).toBeNull();
    expect(body.avatarSource).toBeNull();
    expect(readdirSync(h.uploadsDir).filter((f) => f.startsWith("avatar-"))).toEqual([]);
  });

  test("a file that is not an image is 400 on the image field and leaves nothing; anonymous is 401", async () => {
    const bad = await put("/me/avatar", waiter, new TextEncoder().encode("not an image"));
    expect(bad.status).toBe(400);
    expect(
      ((await bad.json()) as { details: { fields: { image: string } } }).details.fields.image,
    ).toBeTruthy();
    expect(readdirSync(h.uploadsDir).filter((f) => f.startsWith("avatar-"))).toEqual([]);
    const anonymous = await h.api.handle(
      new Request("http://localhost:3000/api/me/avatar", {
        method: "PUT",
        headers: { Origin: ORIGIN },
        body: makePng(50, 50),
      }),
    );
    expect(anonymous.status).toBe(401);
  });
});
