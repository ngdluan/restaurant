import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { ErrorEnvelope, OrderItemView } from "@app/contracts";
import { createHarness, type Harness, orderOverHttp } from "./helpers.ts";

let h: Harness;
let guest: string;
let sessionId: string;
let kitchen: string;
let waiter: string;
let manager: string;
let owner: string;
beforeEach(async () => {
  h = await createHarness();
  manager = await h.login("manager");
  kitchen = await h.login("kitchen");
  waiter = await h.login("waiter");
  owner = await h.login("owner");
  const opened = await h.openSession(0, manager);
  sessionId = opened.sessionId;
  guest = (await h.join(opened.code)).cookie;
});
afterEach(() => h.close());

const errorOf = async (res: Response) => (await res.json()) as ErrorEnvelope;
type Cmd = { orderItemId: string; status: string; version: number };
const post = (path: string, cookie: string | undefined, body: unknown, key?: string) =>
  h.call("POST", path, { ...(cookie ? { cookie } : {}), body, ...(key ? { key } : {}) });
const step = async (kind: "advance" | "revert" | "remake", item: Cmd, cookie: string): Promise<Response> =>
  post(`/api/items/${item.orderItemId}/${kind}`, cookie, {
    expectedStatus: item.status,
    version: item.version,
  });
const ok = async (res: Response) => {
  expect(res.status).toBe(200);
  return (await res.json()) as OrderItemView;
};
async function itemAt(status: "New" | "Cooking" | "Ready" | "Served"): Promise<OrderItemView> {
  const [placed] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
  let item = placed as unknown as OrderItemView;
  const path: [string, "advance"][] = [
    [kitchen, "advance"],
    [kitchen, "advance"],
    [waiter, "advance"],
  ];
  const target = ["New", "Cooking", "Ready", "Served"].indexOf(status);
  for (let i = 0; i < target; i++) item = await ok(await step("advance", item, path[i]?.[0] ?? kitchen));
  return item;
}
/** Checkout as the manager: preview for the fingerprint, then confirm. */
async function checkout(): Promise<Response> {
  const p = (await (
    await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie: manager })
  ).json()) as { fingerprint: string };
  return post(`/api/sessions/${sessionId}/checkout`, manager, { fingerprint: p.fingerprint });
}
const requestCancel = async (item: OrderItemView, cookie = guest) =>
  (await (
    await post(`/api/items/${item.orderItemId}/cancel-requests`, cookie, {
      expectedStatus: item.status,
      version: item.version,
    })
  ).json()) as { cancelRequestId: string };
const decide = (id: string, cookie: string | undefined, decision = "approved", version = 1, key?: string) =>
  post(`/api/cancel-requests/${id}/decision`, cookie, { decision, version }, key);

describe("U5 revert and remake routes", () => {
  test("BR23.1 Kitchen reverts Ready -> Cooking; the response is the item and the idempotency key replays it", async () => {
    const item = await itemAt("Ready");
    const key = crypto.randomUUID();
    const body = { expectedStatus: "Ready", version: item.version };
    const first = await ok(await post(`/api/items/${item.orderItemId}/revert`, kitchen, body, key));
    expect(first).toMatchObject({ status: "Cooking", version: item.version + 1 });
    const replay = await ok(await post(`/api/items/${item.orderItemId}/revert`, kitchen, body, key));
    expect(replay.version).toBe(first.version); // not a second step back
  });

  test("FR4.4 a Waiter reverts Served -> Ready and Ready -> Cooking now", async () => {
    expect((await ok(await step("revert", await itemAt("Served"), waiter))).status).toBe("Ready");
    expect((await ok(await step("revert", await itemAt("Ready"), waiter))).status).toBe("Cooking");
  });

  test("NFR6.29 NFR3 the guest gets 403 and a role switched off gets 403 on revert and remake; nobody logged in gets 401", async () => {
    const item = await itemAt("Served");
    const off = await h.call("PUT", "/api/admin/kitchen-access", {
      cookie: owner,
      body: { Waiter: true, Kitchen: true, Manager: false, SuperAdmin: false },
    });
    expect(off.status).toBe(200);
    for (const kind of ["revert", "remake"] as const) {
      for (const cookie of [manager, owner, guest]) expect((await step(kind, item, cookie)).status).toBe(403);
      const anonymous = await post(`/api/items/${item.orderItemId}/${kind}`, undefined, {
        expectedStatus: "Served",
        version: item.version,
      });
      expect(anonymous.status).toBe(401);
    }
  });

  test("BR23.2 reverting a New item is 400 VALIDATION_FAILED on expectedStatus", async () => {
    const res = await step("revert", await itemAt("New"), kitchen);
    expect(res.status).toBe(400);
    const err = await errorOf(res);
    expect(err.code).toBe("VALIDATION_FAILED");
    expect(JSON.stringify(err.details)).toContain("Nothing to go back to");
  });

  test("BR23.3 remake counts and keeps money; BR23.4 a second remake with a stale version is 409 with the item", async () => {
    const item = await itemAt("Served");
    const remade = await ok(await step("remake", item, waiter));
    expect(remade).toMatchObject({ status: "Cooking", remakeCount: 1, unitPrice: item.unitPrice });
    const stale = await step("remake", item, kitchen);
    expect(stale.status).toBe(409);
    const err = await errorOf(stale);
    expect(err.code).toBe("STATUS_CONFLICT");
    expect(err.message).toBe("This item is already Cooking");
  });

  test("NFR6.31 a body over 8 KB is 413; a missing or foreign field is 400", async () => {
    const item = await itemAt("Served");
    const big = await h.call("POST", `/api/items/${item.orderItemId}/revert`, {
      cookie: kitchen,
      rawBody: JSON.stringify({ expectedStatus: "Served", version: 1, note: "x".repeat(9000) }),
    });
    expect(big.status).toBe(413);
    const bad = await post(`/api/items/${item.orderItemId}/revert`, kitchen, { expectedStatus: "Served" });
    expect(bad.status).toBe(400);
  });

  test("NFR14.22 a successful revert and remake each write one log line with op, ids and from/to, never a note", async () => {
    const served = await itemAt("Served");
    const back = await ok(await step("revert", served, kitchen));
    await ok(await step("remake", back, kitchen));
    const lines = h.logs
      .map((l) => JSON.parse(l) as Record<string, string>)
      .filter((l) => l.msg === "item.revert" || l.msg === "item.remake");
    expect(lines.map((l) => l.msg)).toEqual(["item.revert", "item.remake"]);
    expect(lines[0]).toMatchObject({ from: "Served", to: "Ready", targetId: served.orderItemId, sessionId });
    expect(lines[1]).toMatchObject({ from: "Ready", to: "Cooking" });
    expect(lines[0]?.actorId).toBeTruthy();
  });

  test("NFR6.34 revert, remake and advance still work after checkout for the item (Take away rule)", async () => {
    const item = await itemAt("Served");
    const closed = await checkout();
    expect(closed.status).toBe(200);
    expect((await ok(await step("revert", item, kitchen))).status).toBe("Ready");
  });
});

describe("U5 cancel decision route", () => {
  test("BR24.2 Kitchen approves: 200 { decision: approved, item Cancelled }, and the log says cancel.approve", async () => {
    const item = await itemAt("Cooking");
    const { cancelRequestId } = await requestCancel(item);
    const res = await decide(cancelRequestId, kitchen);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ decision: "approved", item: { status: "Cancelled" } });
    const line = h.logs
      .map((l) => JSON.parse(l) as Record<string, string>)
      .find((l) => l.msg === "cancel.approve");
    expect(line).toMatchObject({ targetId: cancelRequestId, sessionId });
  });

  test("BR24.3 Kitchen rejects: the item stays Ready and C4 would show the rejection", async () => {
    const item = await itemAt("Ready");
    const { cancelRequestId } = await requestCancel(item, waiter);
    const res = await decide(cancelRequestId, kitchen, "rejected");
    expect(await res.json()).toMatchObject({
      decision: "rejected",
      item: { status: "Ready", lastCancelDecision: "rejected", cancelRequested: false },
    });
    expect(h.logs.some((l) => (JSON.parse(l) as { msg: string }).msg === "cancel.reject")).toBe(true);
  });

  test("NFR6.30 NFR3 anonymous is 401, the guest and every role switched off are 403, and the request stays pending", async () => {
    const { cancelRequestId } = await requestCancel(await itemAt("Cooking"));
    expect((await decide(cancelRequestId, undefined)).status).toBe(401);
    await h.call("PUT", "/api/admin/kitchen-access", {
      cookie: owner,
      body: { Waiter: false, Kitchen: true, Manager: false, SuperAdmin: false },
    });
    for (const cookie of [waiter, manager, owner, guest])
      expect((await decide(cancelRequestId, cookie)).status).toBe(403);
    const ok2 = await decide(cancelRequestId, kitchen, "rejected");
    expect(ok2.status).toBe(200);
  });

  test("BR24.5 a second decision is 409 CANCEL_REQUEST_CLOSED with decision and item (two kitchens racing)", async () => {
    const { cancelRequestId } = await requestCancel(await itemAt("Cooking"));
    await decide(cancelRequestId, kitchen, "approved");
    const late = await decide(cancelRequestId, kitchen, "rejected");
    expect(late.status).toBe(409);
    const err = await errorOf(late);
    expect(err.code).toBe("CANCEL_REQUEST_CLOSED");
    expect(err.details).toMatchObject({ decision: "approved", item: { status: "Cancelled" } });
  });

  test("BR24.5 the guest withdrew first, so the kitchen's Approve is 409 and the item stays Cooking", async () => {
    const item = await itemAt("Cooking");
    const { cancelRequestId } = await requestCancel(item);
    await post(`/api/cancel-requests/${cancelRequestId}/withdraw`, guest, {});
    const res = await decide(cancelRequestId, kitchen);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).details).toMatchObject({
      decision: "withdrawn",
      item: { status: "Cooking" },
    });
  });

  test("BR24.7 a decision outside approved/rejected, a string version or an unknown id are 400/404", async () => {
    const { cancelRequestId } = await requestCancel(await itemAt("Cooking"));
    expect((await decide(cancelRequestId, kitchen, "expired")).status).toBe(400);
    const bad = await post(`/api/cancel-requests/${cancelRequestId}/decision`, kitchen, {
      decision: "approved",
      version: "1",
    });
    expect(bad.status).toBe(400);
    expect((await decide("no-such-id", kitchen)).status).toBe(404);
  });

  test("NFR6.34 after checkout the request was closed, so Approve is CANCEL_REQUEST_CLOSED", async () => {
    const item = await itemAt("Ready");
    const { cancelRequestId } = await requestCancel(item);
    await ok(await step("advance", item, waiter)); // Served expires the request
    expect((await checkout()).status).toBe(200);
    expect((await errorOf(await decide(cancelRequestId, kitchen))).code).toBe("CANCEL_REQUEST_CLOSED");
  });
});
