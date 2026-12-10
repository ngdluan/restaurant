// bun scripts/load-demo.ts --minutes 10 --base-url <PUBLIC_BASE_URL>  (default: http://localhost:PORT)
// NFR8.1/8.2: opens 60 SSE streams, runs the ordering scenario in parallel, then prints how many streams dropped
// and the client-side p95 of the scenario calls. Needs the seeded demo accounts (SEED_STAFF_PASSWORD in .env) and a
// running `bun run demo`. For the server-side p95 use scripts/latency-report.ts on the log.
import { percentile } from "./latency-report.ts";
import { port } from "./lib/env.ts";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? (process.argv[i + 1] as string) : fallback;
}

const minutes = Number(arg("minutes", "10"));
const baseUrl = arg("base-url", `http://localhost:${port()}`).replace(/\/$/, "");
const STREAMS = 60;
const password = process.env.SEED_STAFF_PASSWORD;
if (!password) {
  console.error("error: SEED_STAFF_PASSWORD is not set (.env)");
  process.exit(1);
}
if (!Number.isFinite(minutes) || minutes <= 0) {
  console.error("error: --minutes must be a positive number");
  process.exit(1);
}

// U8: `--ai` adds one assistant question per round (off by default: with real keys it costs money).
const withAi = process.argv.includes("--ai");
let aiAnswered = 0;
let aiUnavailable = 0;
let aiLimited = 0;

const durations: number[] = [];
async function call(method: string, path: string, cookie: string | null, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = { Origin: baseUrl };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["Idempotency-Key"] = crypto.randomUUID();
  const started = performance.now();
  const res = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  durations.push(performance.now() - started);
  return res;
}
function cookieOf(res: Response, name: string): string {
  for (const h of res.headers.getSetCookie()) if (h.startsWith(`${name}=`)) return h.split(";")[0] as string;
  throw new Error(`no ${name} cookie (status ${res.status})`);
}
async function login(username: string): Promise<string> {
  return cookieOf(await call("POST", "/auth/login", null, { username, password }), "staff_session");
}

const deadline = Date.now() + minutes * 60_000;
const kitchen = await login("kitchen");
const manager = await login("manager");

// 60 long-lived streams on the staff channel (staff screens are the heaviest SSE users).
let open = 0;
let dropped = 0;
const controller = new AbortController();
async function holdStream(): Promise<void> {
  try {
    const res = await fetch(`${baseUrl}/api/realtime/stream?channels=kitchen`, {
      headers: { Cookie: kitchen, Accept: "text/event-stream" },
      signal: controller.signal,
    });
    if (res.status !== 200 || !res.body) {
      dropped++;
      return;
    }
    open++;
    for await (const _ of res.body) {
      // keep reading until the run ends or the server closes the stream
    }
    if (!controller.signal.aborted) dropped++;
  } catch {
    if (!controller.signal.aborted) dropped++;
  }
}
const streams = Array.from({ length: STREAMS }, () => holdStream());

// The scenario, repeated: open a session, a guest orders, the kitchen advances, checkout.
let rounds = 0;
let failures = 0;
async function round(): Promise<void> {
  const tables = (await (await call("GET", "/tables", manager)).json()) as { tableId: string }[];
  const dishes = (
    (await (await call("GET", "/menu", null)).json()) as { dishes: { dishId: string; soldOut: boolean }[] }
  ).dishes;
  const dish = dishes.find((d) => !d.soldOut);
  const table = tables[0];
  if (!table || !dish) throw new Error("no table or dish; run bun run seed");
  const opened = (await (await call("POST", "/sessions", manager, { tableId: table.tableId })).json()) as {
    session: { sessionId: string };
    joinUrl: string;
  };
  const sessionId = opened.session.sessionId;
  const code = opened.joinUrl.split("/join/")[1] as string;
  const guest = cookieOf(await call("POST", `/join/${code}`, null, {}), "guest_device");
  // BR20.1: the order names the cart version it was reviewed at; the add answers with the new cart.
  const cart = (await (
    await call("POST", `/sessions/${sessionId}/cart/lines`, guest, { dishId: dish.dishId, quantity: 1 })
  ).json()) as { version: number };
  const placed = (await (
    await call("POST", `/sessions/${sessionId}/orders`, guest, { cartVersion: cart.version })
  ).json()) as {
    items: { orderItemId: string; status: string; version: number }[];
  };
  for (const item of placed.items) {
    let cur = item;
    for (const c of [kitchen, kitchen, manager]) {
      const res = await call("POST", `/items/${cur.orderItemId}/advance`, c, {
        expectedStatus: cur.status,
        version: cur.version,
      });
      if (res.status !== 200) throw new Error(`advance failed: ${res.status}`);
      cur = (await res.json()) as typeof cur;
    }
  }
  const preview = (await (await call("GET", `/sessions/${sessionId}/checkout-preview`, manager)).json()) as {
    fingerprint: string;
  };
  const done = await call("POST", `/sessions/${sessionId}/checkout`, manager, {
    fingerprint: preview.fingerprint,
  });
  if (done.status !== 200) throw new Error(`checkout failed: ${done.status}`);
}
/**
 * U5 (NFR8.15): the "All →" scenario on a ticket of 10 items: every item goes New -> Cooking -> Ready -> Served one
 * command after another (the browser's loop), one item gets a cancel request that the kitchen approves, one served item
 * is remade and served again, then checkout. A 429 here would mean the status ceiling (NFR6.32) is too low.
 */
async function kitchenRound(): Promise<void> {
  const tables = (await (await call("GET", "/tables", manager)).json()) as { tableId: string }[];
  const dishes = (
    (await (await call("GET", "/menu", null)).json()) as { dishes: { dishId: string; soldOut: boolean }[] }
  ).dishes.filter((d) => !d.soldOut);
  const table = tables[0];
  if (!table || dishes.length === 0) throw new Error("no table or dish; run bun run seed");
  const opened = (await (await call("POST", "/sessions", manager, { tableId: table.tableId })).json()) as {
    session: { sessionId: string };
    joinUrl: string;
  };
  const sessionId = opened.session.sessionId;
  const guest = cookieOf(
    await call("POST", `/join/${opened.joinUrl.split("/join/")[1] as string}`, null, {}),
    "guest_device",
  );
  // U7 (NFR8.16): every device opens C1 (most-ordered) and C3 (together); the answers are checked, not used.
  const most = await call("GET", "/recommendations/most-ordered", guest);
  if (most.status !== 200) throw new Error(`most-ordered failed: ${most.status}`);
  let cart = { version: 0 };
  for (let i = 0; i < 10; i++)
    cart = (await (
      await call("POST", `/sessions/${sessionId}/cart/lines`, guest, {
        dishId: (dishes[i % dishes.length] as { dishId: string }).dishId,
        quantity: 1,
      })
    ).json()) as { version: number };
  const pair = await call("GET", `/sessions/${sessionId}/recommendations/together`, guest);
  if (pair.status !== 200) throw new Error(`together failed: ${pair.status}`);
  if (withAi) {
    // U8 (NFR8.23): one question per round. With no provider key the answer is 502 at once, which is the isolation
    // check itself: the rest of the round (orders, kitchen, checkout) must still pass. Any other status is a failure.
    // With real keys in the server's .env this calls the real providers and costs money; use it deliberately.
    const asked = await call("POST", `/sessions/${sessionId}/assistant`, guest, {
      question: "Something light?",
    });
    if (asked.status === 200) aiAnswered++;
    else if (asked.status === 502) aiUnavailable++;
    else if (asked.status === 429) aiLimited++;
    else throw new Error(`assistant failed: ${asked.status}`);
  }
  type Item = { orderItemId: string; status: string; version: number };
  let items = (
    (await (
      await call("POST", `/sessions/${sessionId}/orders`, guest, { cartVersion: cart.version })
    ).json()) as { items: Item[] }
  ).items;
  const move = async (kind: string, item: Item, cookie: string): Promise<Item> => {
    const res = await call("POST", `/items/${item.orderItemId}/${kind}`, cookie, {
      expectedStatus: item.status,
      version: item.version,
    });
    if (res.status !== 200) throw new Error(`${kind} failed: ${res.status}`);
    return (await res.json()) as Item;
  };
  // "All →" twice: New -> Cooking -> Ready.
  for (let pass = 0; pass < 2; pass++) {
    const next: Item[] = [];
    for (const item of items) next.push(await move("advance", item, kitchen));
    items = next;
  }
  // A cancel request on the first Ready item cannot be made (Cooking or Ready: it can), then the kitchen approves it.
  const first = items[0] as Item;
  const requested = await call("POST", `/items/${first.orderItemId}/cancel-requests`, manager, {
    expectedStatus: first.status,
    version: first.version,
  });
  if (requested.status !== 201) throw new Error(`cancel request failed: ${requested.status}`);
  const { cancelRequestId } = (await requested.json()) as { cancelRequestId: string };
  const decided = await call("POST", `/cancel-requests/${cancelRequestId}/decision`, kitchen, {
    decision: "approved",
    version: first.version,
  });
  if (decided.status !== 200) throw new Error(`decision failed: ${decided.status}`);
  const rest = items.slice(1);
  const served: Item[] = [];
  for (const item of rest) served.push(await move("advance", item, kitchen));
  // Remake one served item and serve it again.
  const remade = await move("remake", served[0] as Item, kitchen);
  await move("advance", await move("advance", remade, kitchen), kitchen);
  const preview = (await (await call("GET", `/sessions/${sessionId}/checkout-preview`, manager)).json()) as {
    fingerprint: string;
  };
  const done = await call("POST", `/sessions/${sessionId}/checkout`, manager, {
    fingerprint: preview.fingerprint,
  });
  if (done.status !== 200) throw new Error(`checkout failed: ${done.status}`);
}
/**
 * U6 (NFR8.25, NFR8.27): the checkout scenarios. First a session with no orders (total 0). Then a session with one
 * Served item, one Cooking item with a pending cancel request and one New item; the manager takes the Cooking one away
 * and cancels the New one, and the recorded total must be the Served price plus the Take away price. Synthetic data only.
 */
async function checkoutRound(): Promise<void> {
  const tables = (await (await call("GET", "/tables", manager)).json()) as { tableId: string }[];
  const dishes = (
    (await (await call("GET", "/menu", null)).json()) as { dishes: { dishId: string; soldOut: boolean }[] }
  ).dishes.filter((d) => !d.soldOut);
  const table = tables[0];
  if (!table || dishes.length < 3) throw new Error("no table or dishes; run bun run seed");
  type Item = { orderItemId: string; status: string; version: number; unitPrice: number };
  type Preview = { fingerprint: string; total: number; unservedItemIds: string[]; items: Item[] };
  const open = async () => {
    const opened = (await (await call("POST", "/sessions", manager, { tableId: table.tableId })).json()) as {
      session: { sessionId: string };
      joinUrl: string;
    };
    const guest = cookieOf(
      await call("POST", `/join/${opened.joinUrl.split("/join/")[1] as string}`, null, {}),
      "guest_device",
    );
    return { sessionId: opened.session.sessionId, guest };
  };
  const previewOf = async (sessionId: string) =>
    (await (await call("GET", `/sessions/${sessionId}/checkout-preview`, manager)).json()) as Preview;

  // 1. no orders: total 0
  const empty = await open();
  const emptyView = await previewOf(empty.sessionId);
  const emptyDone = await call("POST", `/sessions/${empty.sessionId}/checkout`, manager, {
    fingerprint: emptyView.fingerprint,
  });
  if (emptyDone.status !== 200 || ((await emptyDone.json()) as { total: number }).total !== 0)
    throw new Error(`empty checkout failed: ${emptyDone.status}`);

  // 2. Served + Cooking (pending cancel request) + New, then Take away and Cancel
  const { sessionId, guest } = await open();
  const order = async (dishId: string): Promise<Item> => {
    const cart = (await (
      await call("POST", `/sessions/${sessionId}/cart/lines`, guest, { dishId, quantity: 1 })
    ).json()) as { version: number };
    const placed = (await (
      await call("POST", `/sessions/${sessionId}/orders`, guest, { cartVersion: cart.version })
    ).json()) as { items: Item[] };
    return placed.items[0] as Item;
  };
  const advance = async (item: Item): Promise<Item> => {
    const res = await call("POST", `/items/${item.orderItemId}/advance`, kitchen, {
      expectedStatus: item.status,
      version: item.version,
    });
    if (res.status !== 200) throw new Error(`advance failed: ${res.status}`);
    return { ...item, ...((await res.json()) as Item) };
  };
  const served = await advance(
    await advance(await advance(await order((dishes[0] as { dishId: string }).dishId))),
  );
  const cooking = await advance(await order((dishes[1] as { dishId: string }).dishId));
  const fresh = await order((dishes[2] as { dishId: string }).dishId);
  const asked = await call("POST", `/items/${cooking.orderItemId}/cancel-requests`, guest, {
    expectedStatus: cooking.status,
    version: cooking.version,
  });
  if (asked.status !== 201) throw new Error(`cancel request failed: ${asked.status}`);
  const view = await previewOf(sessionId);
  if (view.unservedItemIds.length !== 2) throw new Error("expected two unserved items");
  const expectedTotal = served.unitPrice + cooking.unitPrice;
  const done = await call("POST", `/sessions/${sessionId}/checkout`, manager, {
    fingerprint: view.fingerprint,
    expectedTotal,
    decisions: [
      { orderItemId: cooking.orderItemId, choice: "takeAway" },
      { orderItemId: fresh.orderItemId, choice: "cancel" },
    ],
  });
  if (done.status !== 200) throw new Error(`checkout with choices failed: ${done.status}`);
  if (((await done.json()) as { total: number }).total !== expectedTotal) throw new Error("wrong total");
  // After checkout the guest is refused (NFR5.8) and the kitchen still finishes the Take away item (BR43.1).
  const after = await call("GET", `/sessions/${sessionId}/cart`, guest);
  if (after.status !== 409) throw new Error(`guest not refused after checkout: ${after.status}`);
  const current = (await previewOf(sessionId)).items.find((i) => i.orderItemId === cooking.orderItemId);
  if (!current) throw new Error("take away item missing");
  await advance(current);
}
while (Date.now() < deadline) {
  try {
    await round();
    await kitchenRound();
    await checkoutRound();
    rounds++;
  } catch (error) {
    failures++;
    console.error(`load-demo: round failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  await Bun.sleep(1000);
}

controller.abort();
await Promise.allSettled(streams);
const p95 = percentile(durations, 95);
console.log(
  `load-demo: ${minutes} min, ${rounds} rounds ok, ${failures} failed, streams opened ${open}/${STREAMS}, dropped ${dropped}`,
);
if (withAi)
  console.log(
    `load-demo: assistant answered ${aiAnswered}, unavailable ${aiUnavailable}, limited ${aiLimited}; ordering passed in every counted round`,
  );
console.log(
  `load-demo: client-side p95 ${Number.isNaN(p95) ? "n/a" : `${Math.round(p95)} ms`} over ${durations.length} calls`,
);
process.exit(dropped === 0 && failures === 0 && open === STREAMS ? 0 : 1);
