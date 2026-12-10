import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import {
  type Choice,
  confirmOver,
  decisionsFor,
  loginAll,
  mixedSession,
  previewOf,
  type Staff,
} from "./checkout-http.ts";
import { advanceOverHttp, createHarness, type Harness, type ItemView, orderOverHttp } from "./helpers.ts";

let h: Harness;
let staff: Staff;
beforeEach(async () => {
  h = await createHarness();
  staff = await loginAll(h);
});
afterEach(() => h.close());

const db = () => h.fx.database.db;
const code = async (res: Response) => ((await res.json()) as { code: string }).code;
const lines = (msg: string) =>
  h.logs.map((l) => JSON.parse(l) as Record<string, unknown>).filter((l) => l.msg === msg);

describe("U6 checkout routes", () => {
  test("AC6.2.1 POST with decisions: 200, server-computed total, itemDecisions saved, K1 keeps Take away", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    expect(p.canConfirm).toBe(true);
    expect([...p.unservedItemIds].sort()).toEqual([m.tea.orderItemId, m.rolls.orderItemId].sort());
    expect(p.total).toBe(65000 + 10000 + 40000);
    const res = await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      expectedTotal: 75000,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ total: 75000, paymentMethod: "Cash at counter" });
    const rec = db().select().from(schema.checkoutRecord).get();
    expect(rec?.total).toBe(75000);
    const saved = (rec?.itemDecisions ?? []) as { choice: string }[];
    expect(saved.map((d) => d.choice).sort()).toEqual(["cancel", "takeAway"]);
    const board = h.services.core.views.kitchenState(db()).tickets;
    expect(board.flatMap((t) => t.items).map((i) => [i.orderItemId, i.takeAway])).toContainEqual([
      m.tea.orderItemId,
      true,
    ]);
    expect(board.flatMap((t) => t.items).map((i) => i.orderItemId)).not.toContain(m.rolls.orderItemId);
  });

  test("NFR14.36 checkout.confirmed logs numbers only; no dish name, label or body in any line", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    const [line] = lines("checkout.confirmed");
    expect(line).toMatchObject({
      sessionId: m.sessionId,
      total: 75000,
      takeAway: 1,
      cancel: 1,
      superseded: 0,
      actorKind: "staff",
    });
    const all = h.logs.join("\n");
    for (const secret of [m.tea.dishName, m.rolls.dishName, "decisions", p.fingerprint])
      expect(all).not.toContain(secret);
  });

  test("NFR6.52, NFR6.53 malformed bodies are 400: unknown key, client total, bad choice, repeated or 201 decisions", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const base = { fingerprint: p.fingerprint };
    const good = decisionsFor(m.tea, m.rolls);
    const many = Array.from({ length: 201 }, (_, i) => ({ orderItemId: `x${i}`, choice: "cancel" }));
    const bodies: Record<string, unknown>[] = [
      { ...base, decisions: good, total: 1 },
      { ...base, decisions: good, checkedOutBy: "me" },
      { ...base, decisions: [{ orderItemId: m.tea.orderItemId, choice: "keep" }] },
      { ...base, decisions: [good[0], good[0]] },
      { ...base, decisions: many },
      { ...base, expectedTotal: -5, decisions: good },
      { decisions: good },
    ];
    for (const body of bodies) {
      const res = await confirmOver(h, m.sessionId, staff.manager, body);
      expect(res.status, JSON.stringify(body).slice(0, 60)).toBe(400);
      expect(await code(res)).toBe("VALIDATION_FAILED");
    }
    expect(db().select().from(schema.checkoutRecord).all()).toHaveLength(0);
  });

  test("BR40.5 a decision for a Served item or an item of another session is 400 and changes nothing", async () => {
    const m = await mixedSession(h, staff);
    const other = await mixedSession(h, staff, 1);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const res = await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: [
        ...decisionsFor(m.tea, m.rolls),
        { orderItemId: m.pho.orderItemId, choice: "cancel" },
        { orderItemId: other.rolls.orderItemId, choice: "cancel" },
      ],
    });
    expect(res.status).toBe(400);
    expect(
      db()
        .select()
        .from(schema.tableSession)
        .all()
        .every((s) => s.status === "open"),
    ).toBe(true);
  });

  test("AC6.2.4 BR39.3 a new order after the preview gives 409 ORDER_CHANGED carrying the fresh preview, nothing changes", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    await orderOverHttp(h, m.guest, m.sessionId, [{ dish: 4 }]); // Ca phe 30 000, New
    const res = await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    expect(res.status).toBe(409);
    const body = (await res.json()) as {
      code: string;
      details: { total: number; unservedItemIds: string[] };
    };
    expect(body.code).toBe("ORDER_CHANGED");
    expect(body.details.total).toBe(115000 + 30000);
    expect(body.details.unservedItemIds).toHaveLength(3);
    expect(db().select().from(schema.checkoutRecord).all()).toHaveLength(0);
    expect(
      db()
        .select()
        .from(schema.tableSession)
        .all()
        .find((s) => s.sessionId === m.sessionId)?.status,
    ).toBe("open");
  });

  test("BR39.3 a wrong expectedTotal is 409 ORDER_CHANGED even with the right fingerprint", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const res = await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      expectedTotal: 115000,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    expect(res.status).toBe(409);
    expect(await code(res)).toBe("ORDER_CHANGED");
  });

  test("AC6.2.2 BR40.4 one Wait gives 422 CHECKOUT_WAIT with the contract sentence; no choice is applied", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const decisions: { orderItemId: string; choice: Choice }[] = [
      { orderItemId: m.tea.orderItemId, choice: "wait" },
      { orderItemId: m.rolls.orderItemId, choice: "cancel" },
    ];
    const res = await confirmOver(h, m.sessionId, staff.manager, { fingerprint: p.fingerprint, decisions });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({
      code: "CHECKOUT_WAIT",
      message: "Checkout cancelled. Some items are set to Wait.",
    });
    const after = await previewOf(h, m.sessionId, staff.manager);
    expect(after.fingerprint).toBe(p.fingerprint); // items untouched, versions unchanged
    expect(after.canConfirm).toBe(true);
  });

  test("BR41.2 an unexpected error is 500 CHECKOUT_FAILED with a fixed sentence, rolls back, stores no key and logs the class only", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const seq = h.services.realtime.seqOf("staff");
    h.services.core.checkout.hooks.afterStep = (step) => {
      if (step === "record") throw new TypeError("SELECT secret FROM sql");
    };
    const key = crypto.randomUUID();
    const body = { fingerprint: p.fingerprint, decisions: decisionsFor(m.tea, m.rolls) };
    const res = await confirmOver(h, m.sessionId, staff.manager, body, key);
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({
      code: "CHECKOUT_FAILED",
      message: "Checkout failed. Nothing was changed.",
    });
    expect(text).not.toContain("SELECT");
    expect(db().select().from(schema.checkoutRecord).all()).toHaveLength(0);
    expect(h.services.realtime.seqOf("staff")).toBe(seq);
    expect(
      db()
        .select()
        .from(schema.idempotencyRecord)
        .all()
        .filter((r) => r.status >= 500),
    ).toHaveLength(0);
    const [failed] = lines("checkout.failed");
    expect(failed).toMatchObject({ level: "error", errorClass: "TypeError" });
    expect(JSON.stringify(failed)).not.toContain("SELECT");
    expect(lines("request").some((l) => l.errorCode === "CHECKOUT_FAILED")).toBe(true);
    // Retrying with the SAME key runs again from the start and succeeds.
    h.services.core.checkout.hooks.afterStep = undefined;
    expect((await confirmOver(h, m.sessionId, staff.manager, body, key)).status).toBe(200);
  });

  test("BR9.1 a repeat with the same key and body returns the same 200 (not SESSION_CLOSED); a new key is SESSION_CLOSED", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const body = {
      fingerprint: p.fingerprint,
      expectedTotal: 75000,
      decisions: decisionsFor(m.tea, m.rolls),
    };
    const key = crypto.randomUUID();
    const first = await (await confirmOver(h, m.sessionId, staff.manager, body, key)).json();
    const again = await confirmOver(h, m.sessionId, staff.manager, body, key);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(first);
    const other = await confirmOver(h, m.sessionId, staff.manager, body);
    expect(other.status).toBe(409);
    expect(await code(other)).toBe("SESSION_CLOSED");
    expect(db().select().from(schema.checkoutRecord).all()).toHaveLength(1);
  });

  test("BR41.3 two managers confirming together: one 200, the other 409 SESSION_CLOSED, one record", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const body = { fingerprint: p.fingerprint, decisions: decisionsFor(m.tea, m.rolls) };
    const results = await Promise.all([
      confirmOver(h, m.sessionId, staff.manager, body),
      confirmOver(h, m.sessionId, staff.owner, body),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await code(results.find((r) => r.status === 409) as Response)).toBe("SESSION_CLOSED");
    expect(db().select().from(schema.checkoutRecord).all()).toHaveLength(1);
  });

  test("NFR6.50 BR39.1 role matrix: Waiter, Kitchen and guests 403, no cookie 401; Manager and SuperAdmin allowed", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    const body = { fingerprint: p.fingerprint, decisions: decisionsFor(m.tea, m.rolls) };
    for (const cookie of [staff.waiter, staff.kitchen, m.guest]) {
      expect((await confirmOver(h, m.sessionId, cookie, body)).status).toBe(403);
      expect((await h.call("GET", `/api/sessions/${m.sessionId}/checkout-preview`, { cookie })).status).toBe(
        403,
      );
    }
    const noCookie = await h.call("GET", `/api/sessions/${m.sessionId}/checkout-preview`);
    expect(noCookie.status).toBe(401);
    expect((await h.call("POST", `/api/sessions/${m.sessionId}/checkout`, { body })).status).toBe(401);
    expect(
      (await h.call("GET", `/api/sessions/${m.sessionId}/checkout-preview`, { cookie: staff.owner })).status,
    ).toBe(200);
    expect(db().select().from(schema.checkoutRecord).all()).toHaveLength(0);
  });

  test("NFR6.51 a Waiter still cannot cancel a Cooking item or skip the kitchen's approval", async () => {
    const m = await mixedSession(h, staff);
    const res = await h.call("POST", `/api/items/${m.tea.orderItemId}/cancel`, {
      cookie: staff.waiter,
      body: { expectedStatus: "Cooking", version: m.tea.version },
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(
      db()
        .select()
        .from(schema.itemProgress)
        .all()
        .find((i) => i.orderItemId === m.tea.orderItemId)?.status,
    ).toBe("Cooking");
  });

  test("NFR14.37 a confirmed checkout logs session.closed with reason, sessionId and listener count, no customer data", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    const closed = lines("session.closed");
    expect(closed).toHaveLength(1);
    expect(closed[0]).toMatchObject({ sessionId: m.sessionId, reason: "checkout", listeners: 0 });
    const text = JSON.stringify(closed[0]);
    for (const secret of [m.tea.dishName, m.rolls.dishName, m.code, m.label])
      expect(text).not.toContain(secret);
  });

  test("AC6.2.3 an item the kitchen serves while M3 is open leaves the unserved list on the next preview", async () => {
    const m = await mixedSession(h, staff);
    const before = await previewOf(h, m.sessionId, staff.manager);
    expect(before.unservedItemIds).toContain(m.tea.orderItemId);
    const ready = (await (await advanceOverHttp(h, staff.kitchen, m.tea)).json()) as ItemView;
    const served = await advanceOverHttp(h, staff.waiter, ready);
    expect(served.status).toBe(200);
    const after = await previewOf(h, m.sessionId, staff.manager);
    expect(after.unservedItemIds).not.toContain(m.tea.orderItemId);
    expect(after.unservedItemIds).toContain(m.rolls.orderItemId);
    expect(after.fingerprint).not.toBe(before.fingerprint);
  });

  test("AC6.1.3 the checkout of 1-A does not touch 1-B of the same table", async () => {
    const a = await mixedSession(h, staff, 0);
    const b = await h.openSession(0, staff.manager);
    const guestB = (await h.join(b.code)).cookie;
    const p = await previewOf(h, a.sessionId, staff.manager);
    expect(
      (
        await confirmOver(h, a.sessionId, staff.manager, {
          fingerprint: p.fingerprint,
          decisions: decisionsFor(a.tea, a.rolls),
        })
      ).status,
    ).toBe(200);
    expect(await orderOverHttp(h, guestB, b.sessionId, [{ dish: 0 }])).toHaveLength(1);
  });
});
