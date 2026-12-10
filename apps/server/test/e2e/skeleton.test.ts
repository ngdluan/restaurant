// Walking-skeleton end-to-end (Step 29): real HTTP and real SSE on localhost, three rounds, each on a fresh database.
// login -> open 1-A and 1-B -> two devices join -> order -> cancel a New item -> kitchen serves -> checkout 1-A
// -> device 1-A refused while 1-B still orders -> the total equals the hand calculation. Fake data only.
import { afterEach, describe, expect, test } from "bun:test";
import { createFixture, TEST_PASSWORD } from "../../../../packages/core/test/fixtures.ts";
import { loadConfig } from "../../src/config.ts";
import { startServer } from "../../src/server.ts";

type Started = Awaited<ReturnType<typeof startServer>>;
const running: Started[] = [];
afterEach(async () => {
  while (running.length) await running.pop()?.stop();
});

interface Item {
  orderItemId: string;
  status: string;
  version: number;
}

async function runSkeleton(round: number) {
  const fx = await createFixture();
  const config = loadConfig({ ALLOWED_ORIGINS: "http://localhost:3000" });
  const started = await startServer({ config, database: fx.database, webDist: null, port: 0 });
  running.push(started);
  const base = `http://127.0.0.1:${started.server.port}`;
  const origin = "http://localhost:3000";

  const call = async (method: string, path: string, cookie: string | null, body?: unknown) => {
    const headers: Record<string, string> = { Origin: origin };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") headers["Idempotency-Key"] = crypto.randomUUID();
    return fetch(`${base}/api${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  };
  const cookieOf = (res: Response, name: string) => {
    for (const h of res.headers.getSetCookie())
      if (h.startsWith(`${name}=`)) return h.split(";")[0] as string;
    throw new Error(`no ${name} cookie`);
  };
  const login = async (username: string) => {
    const res = await call("POST", "/auth/login", null, { username, password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    return cookieOf(res, "staff_session");
  };

  // 1. login
  const manager = await login("manager");
  const kitchen = await login("kitchen");
  const waiter = await login("waiter");

  // 2. open 1-A and 1-B on table 1
  const tableId = fx.tables[0]?.id;
  const opened = [];
  for (const expected of ["1-A", "1-B"]) {
    const res = await call("POST", "/sessions", manager, { tableId });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { session: { sessionId: string; label: string }; joinUrl: string };
    expect(body.session.label).toBe(expected);
    opened.push({ ...body.session, code: body.joinUrl.split("/join/")[1] as string });
  }
  const [a, b] = opened as [(typeof opened)[number], (typeof opened)[number]];

  // 3. two devices join
  const joinA = await call("POST", `/join/${a.code}`, null, {});
  const joinB = await call("POST", `/join/${b.code}`, null, {});
  expect(joinA.status).toBe(200);
  expect(joinB.status).toBe(200);
  const deviceA = cookieOf(joinA, "guest_device");
  const deviceB = cookieOf(joinB, "guest_device");

  // Live stream for device A (real SSE): it must see the order and the session closing.
  const stream = await fetch(`${base}/api/realtime/stream?channels=session:${a.sessionId}`, {
    headers: { Cookie: deviceA, Accept: "text/event-stream" },
  });
  expect(stream.status).toBe(200);
  const reader = (stream.body as ReadableStream<Uint8Array>).getReader();
  let received = "";
  const pump = (async () => {
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      received += decoder.decode(value);
    }
  })();
  const waitFor = async (needle: string) => {
    for (let i = 0; i < 100; i++) {
      if (received.includes(needle)) return;
      await Bun.sleep(20);
    }
    throw new Error(`SSE never delivered ${needle}; got: ${received.slice(0, 400)}`);
  };

  // 4. order: 2 x Pho Bo (65 000) + 1 x Bun Cha (60 000) + 3 x Ca Phe (30 000) = 280 000, then one more item to cancel
  const addLine = async (dish: number, quantity: number) => {
    const res = await call("POST", `/sessions/${a.sessionId}/cart/lines`, deviceA, {
      dishId: fx.dishes[dish]?.id,
      quantity,
    });
    expect(res.status).toBe(200);
  };
  await addLine(0, 2);
  await addLine(1, 1);
  await addLine(4, 3);
  await addLine(2, 1); // the item that will be cancelled
  const placed = await call("POST", `/sessions/${a.sessionId}/orders`, deviceA, { cartVersion: 4 });
  expect(placed.status).toBe(201);
  const items = ((await placed.json()) as { items: (Item & { dishName: string; unitPrice: number })[] })
    .items;
  expect(items.length).toBe(4);
  await waitFor("order.placed");

  // 5. cancel a New item
  const toCancel = items[3] as Item;
  const cancelled = await call("POST", `/items/${toCancel.orderItemId}/cancel`, deviceA, {
    expectedStatus: "New",
    version: toCancel.version,
  });
  expect(cancelled.status).toBe(200);

  // 6. the kitchen moves the other items to Served
  for (const item of items.slice(0, 3)) {
    let current: Item = item;
    for (const cookie of [kitchen, kitchen, waiter]) {
      const res = await call("POST", `/items/${current.orderItemId}/advance`, cookie, {
        expectedStatus: current.status,
        version: current.version,
      });
      expect(res.status).toBe(200);
      current = (await res.json()) as Item;
    }
    expect(current.status).toBe("Served");
  }

  // 7. checkout 1-A; the total matches the hand calculation
  const preview = (await (
    await call("GET", `/sessions/${a.sessionId}/checkout-preview`, manager)
  ).json()) as {
    total: number;
    fingerprint: string;
    canConfirm: boolean;
  };
  expect(preview.canConfirm).toBe(true);
  expect(preview.total).toBe(2 * 65000 + 60000 + 3 * 30000);
  const done = await call("POST", `/sessions/${a.sessionId}/checkout`, manager, {
    fingerprint: preview.fingerprint,
  });
  expect(done.status).toBe(200);
  expect(((await done.json()) as { total: number }).total).toBe(280000);
  await waitFor("session.closed");

  // 8. device 1-A is refused; 1-B still orders
  const refused = await call("POST", `/sessions/${a.sessionId}/cart/lines`, deviceA, {
    dishId: fx.dishes[0]?.id,
    quantity: 1,
  });
  expect(refused.status).toBe(409);
  expect(((await refused.json()) as { code: string }).code).toBe("SESSION_CLOSED");
  const lineB = await call("POST", `/sessions/${b.sessionId}/cart/lines`, deviceB, {
    dishId: fx.dishes[0]?.id,
    quantity: 1,
  });
  expect(lineB.status).toBe(200);
  const orderB = await call("POST", `/sessions/${b.sessionId}/orders`, deviceB, { cartVersion: 1 });
  expect(orderB.status).toBe(201);

  await reader.cancel();
  await pump.catch(() => undefined);
  expect(round).toBeGreaterThan(0);
}

describe("U1 walking skeleton over real HTTP and SSE (NFR1.1, US6.1)", () => {
  for (const round of [1, 2, 3]) {
    test(`round ${round} on a fresh database`, async () => {
      await runSkeleton(round);
    });
  }
});
