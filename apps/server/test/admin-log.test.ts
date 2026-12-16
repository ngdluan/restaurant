import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const adminLines = () =>
  h.logs.map((l) => JSON.parse(l) as Record<string, unknown>).filter((l) => l.msg === "admin.action");

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

describe("U2 admin.action log (NFR14.8, NFR14.9)", () => {
  test("one line per committed action, none for refused, replayed or no-op requests", async () => {
    const manager = await h.login("manager");
    const body = {
      username: "log.test",
      displayName: "Marker Display",
      email: "log.test@example.test",
      role: "Waiter",
      password: "marker-password-1",
    };
    const key = crypto.randomUUID();
    await h.call("POST", "/api/admin/accounts", { cookie: manager, body, key });
    await h.call("POST", "/api/admin/accounts", { cookie: manager, body, key }); // replay: nothing new
    await h.call("POST", "/api/admin/accounts", { cookie: manager, body: { ...body, role: "Manager" } }); // 403
    await h.call("POST", "/api/admin/accounts", { cookie: manager, body }); // 409
    expect(adminLines().map((l) => l.action)).toEqual(["account.create"]);

    await h.call("PUT", "/api/admin/shop", {
      cookie: manager,
      key: null,
      body: {
        name: "Marker Shop",
        phone: "0911 222 333",
        address: "Marker Street 1",
        primaryColor: "#112233",
      },
    });
    const form = new FormData();
    form.set("logo", new File([PNG], "l.png", { type: "image/png" }));
    await h.api.handle(
      new Request("http://localhost:3000/api/admin/shop/logo", {
        method: "PUT",
        headers: { Origin: ORIGIN, Cookie: manager },
        body: form,
      }),
    );
    await h.call("DELETE", "/api/admin/shop/logo", { cookie: manager, key: null });
    await h.call("DELETE", "/api/admin/shop/logo", { cookie: manager, key: null }); // no logo: no line
    const t = await (
      await h.call("POST", "/api/admin/tables", { cookie: manager, body: { name: "Marker Table" } })
    ).json();
    await h.call("PATCH", `/api/admin/tables/${(t as { tableId: string }).tableId}`, {
      cookie: manager,
      key: null,
      body: { seats: 5 },
    });
    await h.call("DELETE", `/api/admin/tables/${(t as { tableId: string }).tableId}`, {
      cookie: manager,
      key: null,
    });
    await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.waiter.id}`, {
      cookie: manager,
      key: null,
      body: { status: "locked" },
    });
    await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.waiter.id}`, {
      cookie: manager,
      key: null,
      body: { status: "active" },
    });
    await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.kitchen.id}`, {
      cookie: manager,
      key: null,
      body: { displayName: "Marker Renamed" },
    });
    expect(adminLines().map((l) => l.action)).toEqual([
      "account.create",
      "shop.update",
      "shop.logo-set",
      "shop.logo-clear",
      "table.create",
      "table.update",
      "table.delete",
      "account.lock",
      "account.unlock",
      "account.profile-updated",
    ]);
    for (const l of adminLines()) {
      expect(l.requestId).toBeString();
      expect(l.actorId).toBe(h.fx.accounts.manager.id);
    }
    expect(adminLines().find((l) => l.action === "shop.update")?.fields).toEqual(
      expect.arrayContaining(["name", "phone", "address", "primaryColor"]),
    );
  });

  test("no log line holds a password, phone, address, shop name, display name or logo bytes", async () => {
    const manager = await h.login("manager");
    await h.call("POST", "/api/admin/accounts", {
      cookie: manager,
      body: {
        username: "log.two",
        displayName: "Marker Display",
        email: "marker-create@example.test",
        role: "Kitchen",
        password: "marker-password-1",
      },
    });
    await h.call("PUT", "/api/admin/shop", {
      cookie: manager,
      key: null,
      body: {
        name: "Marker Shop",
        phone: "0911 222 333",
        address: "Marker Street 1",
        primaryColor: "#112233",
      },
    });
    await h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.kitchen.id}`, {
      cookie: manager,
      key: null,
      body: { displayName: "Marker Renamed", email: "marker-edit@example.test" },
    });
    const all = h.logs.join("\n");
    for (const secret of [
      "marker-password-1",
      "marker-create@example.test",
      "marker-edit@example.test",
      "Marker Renamed",
      "0911 222 333",
      "Marker Street",
      "Marker Shop",
      "Marker Display",
    ])
      expect(all, secret).not.toContain(secret);
    expect(adminLines().length).toBe(3);
  });
});
