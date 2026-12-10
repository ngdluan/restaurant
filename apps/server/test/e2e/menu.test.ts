// U3 end to end over real HTTP and SSE on localhost, on a temp database and a temp uploads folder (fake data):
// a Manager makes a category and a dish with an image, a guest sees it with the discount label, a Waiter marks it
// sold out and the guest's phone is told within 2 seconds, and a dish that was ordered and then deleted keeps its
// name and price on the old order.
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFixture, TEST_PASSWORD } from "../../../../packages/core/test/fixtures.ts";
import { makePng } from "../../../../packages/core/test/image-fixtures.ts";
import { loadConfig } from "../../src/config.ts";
import { startServer } from "../../src/server.ts";

const ORIGIN = "http://localhost:3000";
const PNG = makePng(64, 64);

type Started = Awaited<ReturnType<typeof startServer>>;
const running: Started[] = [];
const dirs: string[] = [];
afterEach(async () => {
  while (running.length) await running.pop()?.stop();
  while (dirs.length) rmSync(dirs.pop() ?? "", { recursive: true, force: true });
});

async function boot() {
  const fx = await createFixture();
  const uploadsDir = mkdtempSync(join(tmpdir(), "u3-e2e-uploads-"));
  dirs.push(uploadsDir);
  const started = await startServer({
    config: loadConfig({ ALLOWED_ORIGINS: ORIGIN, UPLOADS_DIR: uploadsDir, LOG_LEVEL: "error" }),
    database: fx.database,
    webDist: null,
    port: 0,
    uploadsPaired: true,
  });
  running.push(started);
  const base = `http://127.0.0.1:${started.server.port}`;
  const call = (
    method: string,
    path: string,
    cookie: string | null,
    body?: unknown,
    raw?: Uint8Array<ArrayBuffer>,
  ) => {
    const headers: Record<string, string> = { Origin: ORIGIN };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method === "POST") headers["Idempotency-Key"] = crypto.randomUUID();
    return fetch(`${base}${path}`, {
      method,
      headers,
      ...(raw ? { body: raw } : body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  };
  const cookieOf = (res: Response, name: string) => {
    for (const h of res.headers.getSetCookie())
      if (h.startsWith(`${name}=`)) return h.split(";")[0] as string;
    throw new Error(`no ${name} cookie`);
  };
  const login = async (username: string) => {
    const res = await call("POST", "/api/auth/login", null, { username, password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    return cookieOf(res, "staff_session");
  };
  return { fx, base, uploadsDir, call, cookieOf, login };
}

interface MenuView {
  dishes: {
    dishId: string;
    name: string;
    soldOut: boolean;
    discountPct: number;
    imageUrl: string | null;
    sellingPrice: number;
  }[];
  categories: { categoryId: string; name: string }[];
}

describe("U3 e2e: menu catalog", () => {
  test("AC1.4.1 AC3.1.3 a Manager adds a category and a dish with an image; the guest sees the discount label and the image", async () => {
    const { fx, base, uploadsDir, call, cookieOf, login } = await boot();
    const manager = await login("manager");
    const category = (await (
      await call("POST", "/api/admin/categories", manager, { name: "Desserts" })
    ).json()) as {
      categoryId: string;
    };
    const created = await call("POST", "/api/admin/dishes", manager, {
      name: "Chè Ba Màu",
      categoryId: category.categoryId,
      sellingPrice: 30000,
      originalPrice: 40000,
      kcal: 0,
      description: "Three-colour dessert",
    });
    expect(created.status).toBe(201);
    const dish = (await created.json()) as { dishId: string; discountPct: number };
    expect(dish.discountPct).toBe(25);
    const withImage = await call("PUT", `/api/admin/dishes/${dish.dishId}/image`, manager, undefined, PNG);
    expect(withImage.status).toBe(200);
    const { imageUrl } = (await withImage.json()) as { imageUrl: string };
    expect(readdirSync(uploadsDir)).toHaveLength(1);

    const opened = await call("POST", "/api/sessions", manager, { tableId: fx.tables[0]?.id });
    const code = ((await opened.json()) as { joinUrl: string }).joinUrl.split("/join/")[1] as string;
    const joined = await call("POST", `/api/join/${code}`, null, {});
    const guest = cookieOf(joined, "guest_device");

    const menu = (await (await call("GET", "/api/menu", guest)).json()) as MenuView;
    const shown = menu.dishes.find((d) => d.dishId === dish.dishId);
    expect(shown).toMatchObject({ name: "Chè Ba Màu", discountPct: 25, sellingPrice: 30000, imageUrl });
    expect(menu.categories.some((c) => c.name === "Desserts")).toBe(true);
    const file = await fetch(`${base}${imageUrl}`);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/webp");
    expect((await new Bun.Image(await file.arrayBuffer()).metadata()).format).toBe("webp");
  });

  test("AC1.4.4 NFR3.3 a Waiter marks a dish sold out and the guest's open stream is told within 2 seconds", async () => {
    const { fx, base, call, cookieOf, login } = await boot();
    const manager = await login("manager");
    const waiter = await login("waiter");
    const opened = await call("POST", "/api/sessions", manager, { tableId: fx.tables[0]?.id });
    const body = (await opened.json()) as { session: { sessionId: string }; joinUrl: string };
    const guest = cookieOf(
      await call("POST", `/api/join/${body.joinUrl.split("/join/")[1]}`, null, {}),
      "guest_device",
    );
    const stream = await fetch(`${base}/api/realtime/stream?channels=session:${body.session.sessionId}`, {
      headers: { Cookie: guest, Accept: "text/event-stream" },
    });
    expect(stream.status).toBe(200);
    const reader = (stream.body as ReadableStream<Uint8Array>).getReader();
    let received = "";
    void (async () => {
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        received += decoder.decode(value);
      }
    })();

    const dishId = fx.dishes[0]?.id ?? "";
    const started = Date.now();
    const res = await call("PATCH", `/api/dishes/${dishId}/availability`, waiter, { soldOut: true });
    expect(res.status).toBe(200);
    while (!received.includes("dish.availability_changed") && Date.now() - started < 2000)
      await Bun.sleep(20);
    expect(received).toContain("dish.availability_changed");
    expect(Date.now() - started).toBeLessThan(2000);

    const menu = (await (await call("GET", "/api/menu", guest)).json()) as MenuView;
    expect(menu.dishes.find((d) => d.dishId === dishId)?.soldOut).toBe(true);
    // The Waiter may not hide a dish; the guest cannot change anything.
    expect((await call("PATCH", `/api/dishes/${dishId}/availability`, waiter, { hidden: true })).status).toBe(
      403,
    );
    expect(
      (await call("PATCH", `/api/dishes/${dishId}/availability`, guest, { soldOut: false })).status,
    ).toBe(403);
    await reader.cancel();
  });

  test("AC1.4.6 a dish that was ordered and then deleted is archived: the old order keeps its name and price, the menu loses it", async () => {
    const { fx, call, cookieOf, login } = await boot();
    const manager = await login("manager");
    const opened = await call("POST", "/api/sessions", manager, { tableId: fx.tables[0]?.id });
    const body = (await opened.json()) as { session: { sessionId: string }; joinUrl: string };
    const guest = cookieOf(
      await call("POST", `/api/join/${body.joinUrl.split("/join/")[1]}`, null, {}),
      "guest_device",
    );
    const dish = fx.dishes[0];
    const sessionId = body.session.sessionId;
    expect(
      (await call("POST", `/api/sessions/${sessionId}/cart/lines`, guest, { dishId: dish?.id, quantity: 2 }))
        .status,
    ).toBe(200);
    const placed = await call("POST", `/api/sessions/${sessionId}/orders`, guest, { cartVersion: 1 });
    expect(placed.status).toBe(201);

    const removed = await call("DELETE", `/api/admin/dishes/${dish?.id}`, manager);
    expect(await removed.json()).toEqual({ result: "archived" });

    const history = (await (await call("GET", `/api/sessions/${sessionId}/history`, guest)).json()) as {
      items: { dishName: string; unitPrice: number; quantity: number }[];
    };
    expect(history.items).toEqual([
      expect.objectContaining({ dishName: dish?.name, unitPrice: dish?.price, quantity: 2 }),
    ]);
    const menu = (await (await call("GET", "/api/menu", guest)).json()) as MenuView;
    expect(menu.dishes.some((d) => d.dishId === dish?.id)).toBe(false);
    // The name is free again for a new dish.
    const again = await call("POST", "/api/admin/dishes", manager, {
      name: dish?.name,
      categoryId: dish?.categoryId,
      sellingPrice: 1000,
    });
    expect(again.status).toBe(201);
  });
});
