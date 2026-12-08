import { beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../apps/api/src/db";
import { RestaurantRepository } from "../../apps/api/src/repository";
import { seed } from "../../apps/api/src/seed";
import { createApp } from "../../apps/api/src/app";
const origin = "http://localhost:3000";
describe("HTTP access and orders", () => {
  let app: ReturnType<typeof createApp>;
  let csrf: string;
  let csrfCookie: string;
  let repository: RestaurantRepository;
  async function call(path: string, init: RequestInit = {}) {
    return app.handle(new Request(origin + path, init));
  }
  async function post(
    path: string,
    data: unknown,
    cookies = csrfCookie,
    extra: Record<string, string> = {},
  ) {
    return call(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin,
        "x-csrf-token": csrf,
        cookie: cookies,
        ...extra,
      },
      body: JSON.stringify(data),
    });
  }
  beforeEach(async () => {
    const { db, sqlite } = createDatabase();
    await seed(db, { manager: "manager-example", kitchen: "kitchen-example" });
    repository = new RestaurantRepository(sqlite);
    app = createApp(repository, {
      origin,
      secret: "x".repeat(48),
    });
    const response = await call("/api/v1/csrf");
    csrfCookie = response.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await response.json()) as { csrfToken: string }).csrfToken;
  });
  it("rejects missing CSRF", async () => {
    expect(
      (
        await call("/api/v1/login", {
          method: "POST",
          headers: { origin, "content-type": "application/json" },
          body: "{}",
        })
      ).status,
    ).toBe(403);
  });
  it("rejects invalid credentials", async () => {
    expect(
      (await post("/api/v1/login", { username: "manager", password: "wrong" }))
        .status,
    ).toBe(401);
  });
  it("rejects wrong or missing login body fields as input errors", async () => {
    for (const body of [
      null,
      {},
      { username: 5, password: "x" },
      { username: "manager", password: 42 },
      { username: "x".repeat(129), password: "x" },
    ]) {
      const response = await post("/api/v1/login", body);
      expect(response.status).toBe(422);
      expect(((await response.json()) as { code: string }).code).toBe(
        "INVALID_BODY",
      );
    }
  });
  it("rejects wrong or missing QR body fields as input errors", async () => {
    for (const body of [null, {}, { token: 12 }, { token: "x".repeat(257) }]) {
      const response = await post("/api/v1/guest-grants", body);
      expect(response.status).toBe(422);
      expect(((await response.json()) as { code: string }).code).toBe(
        "INVALID_BODY",
      );
    }
  });
  it("restores an existing grant after its original QR expired", async () => {
    const session = repository.openSession("table-1", "1-A");
    const qr = repository.issueQr(session.id, 1);
    const grant = repository.redeemQr(qr.token, 2);
    expect(() => repository.redeemQr(qr.token, qr.expiresAt)).toThrow();
    const response = await call("/api/v1/guest-grants/current", {
      headers: { cookie: "guest=" + grant.token },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      sessionId: session.id,
      label: "1-A",
    });
  });
  it("rejects wrong role", async () => {
    const k = await post("/api/v1/login", {
      username: "kitchen",
      password: "kitchen-example",
    });
    expect(
      (
        await call("/api/v1/tables", {
          headers: { cookie: k.headers.get("set-cookie")! },
        })
      ).status,
    ).toBe(403);
  });
  it("creates and redeems a QR and records one order", async () => {
    const login = await post("/api/v1/login", {
      username: "manager",
      password: "manager-example",
    });
    const staff = login.headers.get("set-cookie")!.split(";")[0];
    let fresh = await call("/api/v1/csrf", { headers: { cookie: staff! } });
    csrfCookie = fresh.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await fresh.json()) as { csrfToken: string }).csrfToken;
    const staffCookies = csrfCookie + "; " + staff;
    const session = (await (
      await post(
        "/api/v1/sessions",
        { tableId: "table-1", label: "1-A" },
        staffCookies,
      )
    ).json()) as { id: string };
    const qr = (await (
      await post("/api/v1/sessions/" + session.id + "/qr", {}, staffCookies)
    ).json()) as { url: string };
    fresh = await call("/api/v1/csrf");
    csrfCookie = fresh.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await fresh.json()) as { csrfToken: string }).csrfToken;
    const grant = await post("/api/v1/guest-grants", {
      token: new URL(qr.url).searchParams.get("qr"),
    });
    const guest = grant.headers.get("set-cookie")!.split(";")[0];
    fresh = await call("/api/v1/csrf", { headers: { cookie: guest! } });
    csrfCookie = fresh.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await fresh.json()) as { csrfToken: string }).csrfToken;
    const gc = csrfCookie + "; " + guest;
    const data = {
      sessionId: session.id,
      items: [{ menuItemId: "tea", quantity: 1 }],
    };
    const a = await post("/api/v1/orders", data, gc, {
      "idempotency-key": "k",
    });
    const b = await post("/api/v1/orders", data, gc, {
      "idempotency-key": "k",
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(200);
    expect(((await a.json()) as { id: string }).id).toBe(
      ((await b.json()) as { id: string }).id,
    );
  });
  it("rejects bad QR", async () =>
    expect((await post("/api/v1/guest-grants", { token: "bad" })).status).toBe(
      401,
    ));
  it("rejects unauthenticated snapshot", async () =>
    expect((await call("/api/v1/orders")).status).toBe(401));
  it("rejects requests from an untrusted origin", async () => {
    expect(
      (
        await post("/api/v1/login", {}, csrfCookie, {
          origin: "http://evil.invalid",
        })
      ).status,
    ).toBe(403);
  });
  it("does not accept a forged staff cookie", async () => {
    expect(
      (
        await call("/api/v1/tables", {
          headers: { cookie: "staff=invalid.signature" },
        })
      ).status,
    ).toBe(401);
  });
  it("allows a manager to list tables but rejects kitchen-only streams", async () => {
    const login = await post("/api/v1/login", {
      username: "manager",
      password: "manager-example",
    });
    const staff = login.headers.get("set-cookie")!.split(";")[0]!;
    expect(
      (await call("/api/v1/tables", { headers: { cookie: staff } })).status,
    ).toBe(200);
    expect(
      (await call("/api/v1/events/kitchen", { headers: { cookie: staff } }))
        .status,
    ).toBe(403);
  });
  it("streams the initial heartbeat to the kitchen", async () => {
    const login = await post("/api/v1/login", {
      username: "kitchen",
      password: "kitchen-example",
    });
    const staff = login.headers.get("set-cookie")!.split(";")[0]!;
    const response = await call("/api/v1/events/kitchen", {
      headers: { cookie: staff },
    });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toContain(
      "connected",
    );
    await reader.cancel();
  });
  it("sends a committed order to a connected kitchen", async () => {
    const session = repository.openSession("table-1", "1-A");
    const grant = repository.redeemQr(repository.issueQr(session.id).token);
    const login = await post("/api/v1/login", {
      username: "kitchen",
      password: "kitchen-example",
    });
    const staff = login.headers.get("set-cookie")!.split(";")[0]!;
    const response = await call("/api/v1/events/kitchen", {
      headers: { cookie: staff },
    });
    const reader = response.body!.getReader();
    await reader.read();
    const guestCookie = "guest=" + grant.token;
    const fresh = await call("/api/v1/csrf", {
      headers: { cookie: guestCookie },
    });
    csrfCookie = fresh.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await fresh.json()) as { csrfToken: string }).csrfToken;
    const order = await post(
      "/api/v1/orders",
      { sessionId: session.id, items: [{ menuItemId: "tea", quantity: 1 }] },
      csrfCookie + "; " + guestCookie,
      { "idempotency-key": "event-test" },
    );
    expect(order.status).toBe(201);
    const event = new TextDecoder().decode((await reader.read()).value);
    expect(event).toContain(session.id);
    await reader.cancel();
  });
  it("rejects an expired QR through the API", async () => {
    const session = repository.openSession("table-1", "1-A");
    const expired = repository.issueQr(session.id, 1);
    expect(
      (await post("/api/v1/guest-grants", { token: expired.token })).status,
    ).toBe(401);
  });
  it("rejects an order sent for a different session", async () => {
    const session = repository.openSession("table-1", "1-A");
    const grant = repository.redeemQr(repository.issueQr(session.id).token);
    const guestCookie = "guest=" + grant.token;
    const fresh = await call("/api/v1/csrf", {
      headers: { cookie: guestCookie },
    });
    csrfCookie = fresh.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await fresh.json()) as { csrfToken: string }).csrfToken;
    const response = await post(
      "/api/v1/orders",
      { sessionId: "other", items: [{ menuItemId: "tea", quantity: 1 }] },
      csrfCookie + "; " + guestCookie,
      { "idempotency-key": "wrong-session" },
    );
    expect(response.status).toBe(403);
    expect(repository.kitchen()).toHaveLength(0);
  });
  it("rolls back an invalid order through the API", async () => {
    const session = repository.openSession("table-1", "1-A");
    const grant = repository.redeemQr(repository.issueQr(session.id).token);
    const guestCookie = "guest=" + grant.token;
    const fresh = await call("/api/v1/csrf", {
      headers: { cookie: guestCookie },
    });
    csrfCookie = fresh.headers.get("set-cookie")!.split(";")[0]!;
    csrf = ((await fresh.json()) as { csrfToken: string }).csrfToken;
    const response = await post(
      "/api/v1/orders",
      { sessionId: session.id, items: [{ menuItemId: "tea", quantity: 0 }] },
      csrfCookie + "; " + guestCookie,
      { "idempotency-key": "bad-order" },
    );
    expect(response.status).toBe(422);
    expect(repository.kitchen()).toHaveLength(0);
  });
});
