// U6 shift end-to-end (NFR1.2, AC6.1.6): real HTTP and real SSE on localhost, three rounds, each on a fresh database.
// login -> open 1-A and 1-B -> guest orders over QR, a waiter orders for the guest, the kitchen moves items ->
// checkout 1-A while two items are not served (Wait first, then Take away + Cancel) -> 1-A refused 100% ->
// 1-B keeps ordering and is checked out -> every total equals the hand calculation. Fake data only.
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

async function runShift() {
  const fx = await createFixture();
  const config = loadConfig({ ALLOWED_ORIGINS: "http://localhost:3000" });
  const started = await startServer({ config, database: fx.database, webDist: null, port: 0 });
  running.push(started);
  const base = `http://127.0.0.1:${started.server.port}`;

  const call = async (method: string, path: string, cookie: string | null, body?: unknown) => {
    const headers: Record<string, string> = { Origin: "http://localhost:3000" };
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
  const listen = async (path: string, cookie: string) => {
    const res = await fetch(`${base}/api/realtime/stream?channels=${path}`, {
      headers: { Cookie: cookie, Accept: "text/event-stream" },
    });
    expect(res.status).toBe(200);
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    let received = "";
    const pump = (async () => {
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        received += decoder.decode(value);
      }
    })();
    return {
      async waitFor(needle: string) {
        for (let i = 0; i < 100; i++) {
          if (received.includes(needle)) return;
          await Bun.sleep(20);
        }
        throw new Error(`SSE never delivered ${needle}; got: ${received.slice(0, 400)}`);
      },
      async stop() {
        await reader.cancel();
        await pump.catch(() => undefined);
      },
    };
  };

  const manager = await login("manager");
  const kitchen = await login("kitchen");
  const waiter = await login("waiter");

  const tableId = fx.tables[0]?.id;
  const open = async (label: string) => {
    const res = await call("POST", "/sessions", manager, { tableId });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { session: { sessionId: string; label: string }; joinUrl: string };
    expect(body.session.label).toBe(label);
    const code = body.joinUrl.split("/join/")[1] as string;
    const joined = await call("POST", `/join/${code}`, null, {});
    expect(joined.status).toBe(200);
    return { sessionId: body.session.sessionId, code, device: cookieOf(joined, "guest_device") };
  };
  const a = await open("1-A");
  const b = await open("1-B");

  const deviceStream = await listen(`session:${a.sessionId}`, a.device);
  const kitchenStream = await listen("kitchen", kitchen);

  /** Add lines then send them as one order; `cookie` is a guest device or a staff member ordering for the guest. */
  const order = async (cookie: string, sessionId: string, lines: [number, number][]) => {
    let version = 0;
    for (const [dish, quantity] of lines) {
      const res = await call("POST", `/sessions/${sessionId}/cart/lines`, cookie, {
        dishId: fx.dishes[dish]?.id,
        quantity,
      });
      expect(res.status).toBe(200);
      version = ((await res.json()) as { version: number }).version;
    }
    const placed = await call("POST", `/sessions/${sessionId}/orders`, cookie, { cartVersion: version });
    expect(placed.status).toBe(201);
    return ((await placed.json()) as { items: Item[] }).items;
  };
  const move = async (cookie: string, item: Item, steps: number) => {
    let current = item;
    for (let i = 0; i < steps; i++) {
      const res = await call("POST", `/items/${current.orderItemId}/advance`, cookie, {
        expectedStatus: current.status,
        version: current.version,
      });
      expect(res.status).toBe(200);
      current = (await res.json()) as Item;
    }
    return current;
  };
  const serve = async (item: Item) => {
    const served = await move(kitchen, item, 2);
    return move(waiter, served, 1);
  };

  // 1-A: the guest orders 2 x Pho Bo (65 000) and 1 x Bun Cha (60 000); the waiter orders 3 x Ca Phe (30 000) for the
  // guest; later the guest orders Goi Cuon (40 000, stays New) and Tra Da (10 000, stays Cooking).
  const [pho, bun] = (await order(a.device, a.sessionId, [
    [0, 2],
    [1, 1],
  ])) as [Item, Item];
  const [coffee] = (await order(waiter, a.sessionId, [[4, 3]])) as [Item];
  const [rolls, tea] = (await order(a.device, a.sessionId, [
    [3, 1],
    [5, 1],
  ])) as [Item, Item];
  for (const item of [pho, bun, coffee]) expect((await serve(item)).status).toBe("Served");
  const cooking = await move(kitchen, tea, 1);
  // A pending cancel request on the Cooking item must be closed by the checkout.
  const asked = await call("POST", `/items/${cooking.orderItemId}/cancel-requests`, a.device, {
    expectedStatus: "Cooking",
    version: cooking.version,
  });
  expect(asked.status).toBe(201);

  const preview = (await (
    await call("GET", `/sessions/${a.sessionId}/checkout-preview`, manager)
  ).json()) as {
    total: number;
    fingerprint: string;
    canConfirm: boolean;
    unservedItemIds: string[];
  };
  expect(preview.canConfirm).toBe(true);
  expect([...preview.unservedItemIds].sort()).toEqual([rolls.orderItemId, tea.orderItemId].sort());
  expect(preview.total).toBe(130000 + 60000 + 90000 + 40000 + 10000); // 330 000 before the choices

  // One Wait: nothing happens, the session stays open.
  const wait = await call("POST", `/sessions/${a.sessionId}/checkout`, manager, {
    fingerprint: preview.fingerprint,
    decisions: [
      { orderItemId: tea.orderItemId, choice: "wait" },
      { orderItemId: rolls.orderItemId, choice: "cancel" },
    ],
  });
  expect(wait.status).toBe(422);
  expect(((await wait.json()) as { code: string }).code).toBe("CHECKOUT_WAIT");

  // Take away Tra Da, cancel Goi Cuon: 280 000 + 10 000 = 290 000 by hand.
  const done = await call("POST", `/sessions/${a.sessionId}/checkout`, manager, {
    fingerprint: preview.fingerprint,
    expectedTotal: 290000,
    decisions: [
      { orderItemId: tea.orderItemId, choice: "takeAway" },
      { orderItemId: rolls.orderItemId, choice: "cancel" },
    ],
  });
  expect(done.status).toBe(200);
  expect(((await done.json()) as { total: number }).total).toBe(290000);
  await deviceStream.waitFor("session.closed");
  await kitchenStream.waitFor('"takeAway":true'); // K1 gets Tra Da with the TAKE AWAY mark

  // K1 keeps the Take away item and loses the cancelled one.
  const board = (await (await call("GET", "/realtime/snapshot?channels=kitchen", kitchen)).json()) as {
    channels: Record<
      string,
      { state: { tickets: { items: { orderItemId: string; takeAway: boolean }[] }[] } }
    >;
  };
  const onBoard = Object.values(board.channels).flatMap((c) => c.state.tickets.flatMap((t) => t.items));
  expect(onBoard.find((i) => i.orderItemId === tea.orderItemId)?.takeAway).toBe(true);
  expect(onBoard.find((i) => i.orderItemId === rolls.orderItemId)).toBeUndefined();

  // 1-A is refused 100%, 1-B of the same table is not.
  const refusals = [
    await call("POST", `/sessions/${a.sessionId}/cart/lines`, a.device, {
      dishId: fx.dishes[0]?.id,
      quantity: 1,
    }),
    await call("GET", `/sessions/${a.sessionId}/cart`, a.device),
    await call("POST", `/sessions/${a.sessionId}/join-codes`, a.device),
    await call("POST", `/join/${a.code}`, null, {}),
  ];
  for (const res of refusals) {
    expect(res.status).toBe(409);
    expect(((await res.json()) as { code: string }).code).toBe("SESSION_CLOSED");
  }
  const [bPho, bTea] = (await order(b.device, b.sessionId, [
    [0, 1],
    [5, 1],
  ])) as [Item, Item];
  for (const item of [bPho, bTea]) await serve(item);
  const previewB = (await (
    await call("GET", `/sessions/${b.sessionId}/checkout-preview`, manager)
  ).json()) as {
    total: number;
    fingerprint: string;
    unservedItemIds: string[];
  };
  expect(previewB.unservedItemIds).toEqual([]);
  expect(previewB.total).toBe(65000 + 10000);
  const doneB = await call("POST", `/sessions/${b.sessionId}/checkout`, manager, {
    fingerprint: previewB.fingerprint,
  });
  expect(doneB.status).toBe(200);
  expect(((await doneB.json()) as { total: number }).total).toBe(75000);

  // The kitchen still finishes the Take away item of the closed session (BR43.1).
  const current = (await (
    await call("GET", `/sessions/${a.sessionId}/checkout-preview`, manager)
  ).json()) as {
    items: Item[];
  };
  const takeAway = current.items.find((i) => i.orderItemId === tea.orderItemId) as Item;
  expect((await move(kitchen, takeAway, 1)).status).toBe("Ready");

  await deviceStream.stop();
  await kitchenStream.stop();
}

describe("U6 shift over real HTTP and SSE (NFR1.2, AC6.1.6)", () => {
  for (const round of [1, 2, 3]) {
    test(`round ${round} on a fresh database: totals match the hand calculation`, async () => {
      await runShift();
    });
  }
});
