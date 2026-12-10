import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { ErrorEnvelope, OrderItemView } from "@app/contracts";
import { createHarness, type Harness, orderOverHttp } from "./helpers.ts";

let h: Harness;
let guest: string;
let sessionId: string;
let kitchen: string;
let waiter: string;
let manager: string;
beforeEach(async () => {
  h = await createHarness();
  manager = await h.login("manager");
  kitchen = await h.login("kitchen");
  waiter = await h.login("waiter");
  const opened = await h.openSession(0, manager);
  sessionId = opened.sessionId;
  guest = (await h.join(opened.code)).cookie;
});
afterEach(() => h.close());

const errorOf = async (res: Response) => (await res.json()) as ErrorEnvelope;
const advance = async (item: { orderItemId: string; status: string; version: number }, cookie = kitchen) =>
  (await (
    await h.call("POST", `/api/items/${item.orderItemId}/advance`, {
      cookie,
      body: { expectedStatus: item.status, version: item.version },
    })
  ).json()) as OrderItemView;
async function cooking(): Promise<OrderItemView> {
  const [placed] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
  return advance(placed as OrderItemView);
}
const requestCancel = (item: OrderItemView, cookie = guest, note?: string, key?: string) =>
  h.call("POST", `/api/items/${item.orderItemId}/cancel-requests`, {
    cookie,
    ...(key ? { key } : {}),
    body: { expectedStatus: item.status, version: item.version, ...(note === undefined ? {} : { note }) },
  });
const withdraw = (id: string, cookie = guest) =>
  h.call("POST", `/api/cancel-requests/${id}/withdraw`, { cookie, body: {} });

describe("U4 cancel-request routes", () => {
  test("BR21.5 the guest requests a cancel on a Cooking item: 201 with the id, item flagged with a label-only requester", async () => {
    const item = await cooking();
    const res = await requestCancel(item, guest, "too slow");
    expect(res.status).toBe(201);
    const { cancelRequestId } = (await res.json()) as { cancelRequestId: string };
    const history = (await (
      await h.call("GET", `/api/sessions/${sessionId}/history`, { cookie: guest })
    ).json()) as {
      items: OrderItemView[];
    };
    expect(history.items[0]).toMatchObject({
      status: "Cooking",
      version: item.version,
      cancelRequested: true,
      cancelRequest: { cancelRequestId, requestedByLabel: "Guest 1", note: "too slow" },
    });
    expect(JSON.stringify(history)).not.toContain("guest_device");
  });

  test("BR21.3 BR21.4 a second request is 409 CANCEL_ALREADY_REQUESTED; the same key replays the 201; another body with that key is 422", async () => {
    const item = await cooking();
    const key = crypto.randomUUID();
    const first = (await (await requestCancel(item, guest, "a", key)).json()) as { cancelRequestId: string };
    const replay = (await (await requestCancel(item, guest, "a", key)).json()) as { cancelRequestId: string };
    expect(replay.cancelRequestId).toBe(first.cancelRequestId);
    expect((await requestCancel(item, guest, "a")).status).toBe(409); // a fresh key: still one pending request
    const taken = await requestCancel(item, waiter);
    expect((await errorOf(taken)).code).toBe("CANCEL_ALREADY_REQUESTED");
    expect((await requestCancel(item, guest, "different", key)).status).toBe(422);
  });

  test("BR21.2 a stale status gives 409 STATUS_CONFLICT with details.item; New and Served are 400 on expectedStatus", async () => {
    const item = await cooking();
    const ready = await advance(item);
    const conflict = await requestCancel(item);
    expect(conflict.status).toBe(409);
    const err = await errorOf(conflict);
    expect(err.code).toBe("STATUS_CONFLICT");
    expect(err.message).toBe("This item is already Ready");
    expect((err.details as { item: OrderItemView }).item.version).toBe(ready.version);
    const bad = await requestCancel({ ...ready, status: "New" } as OrderItemView);
    expect(bad.status).toBe(400);
    expect(
      ((await errorOf(bad)).details as { fields: Record<string, string> }).fields.expectedStatus,
    ).toBeTruthy();
  });

  test("BR21.7 the note is at most 200 characters (400 on note), exactly 200 is accepted", async () => {
    const item = await cooking();
    const long = await requestCancel(item, guest, "x".repeat(201));
    expect(long.status).toBe(400);
    expect((await requestCancel(item, guest, "x".repeat(200))).status).toBe(201);
  });

  test("BR21.1 authorisation: Kitchen is 403, a guest of another session gets 404, staff roles succeed", async () => {
    const item = await cooking();
    expect((await requestCancel(item, kitchen)).status).toBe(403);
    const other = await h.openSession(1, manager);
    const otherGuest = (await h.join(other.code)).cookie;
    expect((await requestCancel(item, otherGuest)).status).toBe(404);
    expect((await requestCancel(item, waiter)).status).toBe(201);
    const second = await cooking();
    expect((await requestCancel(second, manager)).status).toBe(201);
  });

  test("BR21.8 the sender withdraws: 200 { decision, item }; withdrawing twice is 409 CANCEL_REQUEST_CLOSED with the decision", async () => {
    const item = await cooking();
    const { cancelRequestId } = (await (await requestCancel(item)).json()) as { cancelRequestId: string };
    const done = await withdraw(cancelRequestId);
    expect(done.status).toBe(200);
    expect(await done.json()).toMatchObject({
      decision: "withdrawn",
      item: { cancelRequested: false, lastCancelDecision: "withdrawn", version: item.version },
    });
    const again = await withdraw(cancelRequestId);
    expect(again.status).toBe(409);
    const err = await errorOf(again);
    expect(err.code).toBe("CANCEL_REQUEST_CLOSED");
    expect(err.details).toMatchObject({ decision: "withdrawn" });
    expect((await requestCancel(item)).status).toBe(201); // may ask again
  });

  test("BR21.8 permissions: Kitchen 403, another guest of the session 403, a guest of another session 404, Waiter ok", async () => {
    const item = await cooking();
    const { cancelRequestId } = (await (await requestCancel(item)).json()) as { cancelRequestId: string };
    expect((await withdraw(cancelRequestId, kitchen)).status).toBe(403);
    const code = (await (
      await h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: guest })
    ).json()) as { joinUrl: string };
    const second = (await h.join(code.joinUrl.split("/join/")[1] ?? "")).cookie;
    expect((await withdraw(cancelRequestId, second)).status).toBe(403);
    const other = await h.openSession(1, manager);
    expect((await withdraw(cancelRequestId, (await h.join(other.code)).cookie)).status).toBe(404);
    expect((await withdraw("missing", guest)).status).toBe(404);
    expect((await withdraw(cancelRequestId, waiter)).status).toBe(200);
  });

  test("BR21.10 GET /tables carries pendingCancelRequests for the manager's M1 badge", async () => {
    const a = await cooking();
    const b = await cooking();
    await requestCancel(a);
    const { cancelRequestId } = (await (await requestCancel(b)).json()) as { cancelRequestId: string };
    const tables = async () =>
      (
        (await (await h.call("GET", "/api/tables", { cookie: manager })).json()) as {
          openSessions: { sessionId: string; pendingCancelRequests?: number }[];
        }[]
      ).flatMap((t) => t.openSessions);
    expect((await tables()).find((s) => s.sessionId === sessionId)?.pendingCancelRequests).toBe(2);
    await withdraw(cancelRequestId);
    expect((await tables()).find((s) => s.sessionId === sessionId)?.pendingCancelRequests).toBe(1);
  });

  test("NFR14.18 NFR14.19 cancel operations are logged without the note; refusals log their error code", async () => {
    const item = await cooking();
    const { cancelRequestId } = (await (await requestCancel(item, guest, "secret reason")).json()) as {
      cancelRequestId: string;
    };
    await requestCancel(item, waiter); // CANCEL_ALREADY_REQUESTED
    await withdraw(cancelRequestId);
    await withdraw(cancelRequestId); // CANCEL_REQUEST_CLOSED
    const parsed = h.logs.map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(parsed.map((l) => l.msg).filter((m) => /^cancel\./.test(String(m)))).toEqual([
      "cancel.request",
      "cancel.withdraw",
    ]);
    for (const code of ["CANCEL_ALREADY_REQUESTED", "CANCEL_REQUEST_CLOSED"])
      expect(parsed.some((l) => l.msg === "request" && l.errorCode === code)).toBe(true);
    expect(h.logs.join("\n")).not.toContain("secret reason");
  });

  test("BR21.9 serving the item expires the pending request and logs cancel.expire", async () => {
    const item = await cooking();
    const ready = await advance(item);
    const { cancelRequestId } = (await (await requestCancel(ready)).json()) as { cancelRequestId: string };
    const served = await advance(ready, waiter);
    expect(served).toMatchObject({ status: "Served", cancelRequested: false });
    expect((await withdraw(cancelRequestId)).status).toBe(409);
    expect(h.logs.some((l) => (JSON.parse(l) as { msg: string }).msg === "cancel.expire")).toBe(true);
  });
});
