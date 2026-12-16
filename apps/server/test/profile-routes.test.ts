// Profile redesign over the real ApiLayer: PUT /me/profile, email on account creation, and the fields of GET /auth/me.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { ErrorEnvelope, Me } from "@app/contracts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
let manager: string;
let waiter: string;
beforeEach(async () => {
  h = await createHarness();
  manager = await h.login("manager");
  waiter = await h.login("waiter");
});
afterEach(() => h.close());

const putProfile = (cookie: string, body: unknown) =>
  h.call("PUT", "/api/me/profile", { cookie, body, key: null });
const create = (body: Record<string, unknown>) =>
  h.call("POST", "/api/admin/accounts", { cookie: manager, body });

describe("PUT /me/profile (FR1.2 FR1.6 NFR1)", () => {
  test("FR1.2 FR6.1 a user saves their own name and email; GET /auth/me returns username and the new values", async () => {
    const res = await putProfile(waiter, { displayName: " New Waiter ", email: "New.Waiter@Example.test" });
    expect(res.status).toBe(200);
    expect((await res.json()) as Me).toMatchObject({
      displayName: "New Waiter",
      email: "new.waiter@example.test",
      username: "waiter",
    });
    const me = (await (await h.call("GET", "/api/auth/me", { cookie: waiter })).json()) as Me;
    expect(me).toMatchObject({
      displayName: "New Waiter",
      email: "new.waiter@example.test",
      username: "waiter",
    });
  });

  test("FR1.6 an email used by another account is 409 EMAIL_TAKEN under the field; a bad email is 400", async () => {
    expect((await putProfile(manager, { displayName: "Boss", email: "boss@example.test" })).status).toBe(200);
    const taken = await putProfile(waiter, { displayName: "Waiter", email: "BOSS@example.test" });
    expect(taken.status).toBe(409);
    expect((await taken.json()) as ErrorEnvelope).toMatchObject({
      code: "EMAIL_TAKEN",
      details: { fields: { email: expect.any(String) } },
    });
    const bad = await putProfile(waiter, { displayName: "Waiter", email: "not-an-email" });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as ErrorEnvelope).code).toBe("INVALID_EMAIL");
    const missing = await putProfile(waiter, { displayName: "Waiter" });
    expect(missing.status).toBe(400);
  });

  test("NFR1 the route only ever edits the caller: an id in the body is rejected, nobody signed in is 401", async () => {
    const other = await putProfile(waiter, {
      displayName: "Hacked",
      email: "hacked@example.test",
      staffAccountId: h.fx.accounts.kitchen.id,
    });
    expect(other.status).toBe(400);
    const list = (await (await h.call("GET", "/api/admin/accounts", { cookie: manager })).json()) as {
      staffAccountId: string;
      displayName: string;
    }[];
    expect(list.find((a) => a.staffAccountId === h.fx.accounts.kitchen.id)?.displayName).not.toBe("Hacked");
    const anon = await h.call("PUT", "/api/me/profile", {
      body: { displayName: "X", email: "x@example.test" },
      key: null,
    });
    expect(anon.status).toBe(401);
  });
});

describe("accounts with email (FR2 FR5 FR6.2)", () => {
  const base = { username: "mail.one", displayName: "Mail One", role: "Waiter", password: "long-enough-1" };

  test("FR2.1 POST /admin/accounts without an email is 400; with one it is stored and listed", async () => {
    expect((await create(base)).status).toBe(400);
    const ok = await create({ ...base, email: "Mail.One@Example.test" });
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ email: "mail.one@example.test" });
    const list = (await (await h.call("GET", "/api/admin/accounts", { cookie: manager })).json()) as {
      username: string;
      email: string | null;
    }[];
    expect(list.find((a) => a.username === "mail.one")?.email).toBe("mail.one@example.test");
  });

  test("FR2.2 a duplicate or invalid email on create is a field error", async () => {
    await create({ ...base, email: "mail.one@example.test" });
    const dup = await create({ ...base, username: "mail.two", email: "mail.one@example.test" });
    expect(dup.status).toBe(409);
    expect(((await dup.json()) as ErrorEnvelope).code).toBe("EMAIL_TAKEN");
    const bad = await create({ ...base, username: "mail.three", email: "nope" });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as ErrorEnvelope).details).toMatchObject({
      fields: { email: expect.any(String) },
    });
  });

  test("FR5.1 FR4.2 PATCH edits another user's name and email, and a password in the body is refused", async () => {
    const patch = (body: unknown) =>
      h.call("PATCH", `/api/admin/accounts/${h.fx.accounts.waiter.id}`, { cookie: manager, body, key: null });
    const ok = await patch({ displayName: "Waiter Edited", email: "edited@example.test" });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ displayName: "Waiter Edited", email: "edited@example.test" });
    expect((await patch({ newPassword: "fresh-password-1" })).status).toBe(400);
    expect((await patch({ displayName: "Waiter Edited", newPassword: "fresh-password-1" })).status).toBe(400);
  });
});
