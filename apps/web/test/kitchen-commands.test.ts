import { describe, expect, test } from "bun:test";
import type { KitchenTicket, OrderItemView } from "@app/contracts";
import {
  boardItems,
  REJECTED_COLUMN_KEY,
  readRejectedVisible,
  runCommand,
  sendDecision,
  sendItemCommand,
  timeChips,
  vnClock,
  writeRejectedVisible,
} from "../src/lib/kitchen.ts";

const NOW = Date.parse("2026-12-10T08:00:00.000Z"); // 15:00 in Vietnam, day starts 2026-12-09T17:00Z
const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 30000,
  imageUrl: null,
  quantity: 1,
  note: "",
  status: "New",
  version: 3,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "g",
  ticketLabel: "T1",
  orderedAt: "2026-12-10T02:15:00.000Z",
  statusChangedAt: "2026-12-10T02:15:00.000Z",
  lastCancelDecision: null,
  cancelRevision: 0,
  ...over,
});

describe("FR5.1 card buttons send their command", () => {
  test("REGRESSION: a command without a follow-up is still sent (the first build skipped it with `onDone?.(await call())`)", async () => {
    const sent: unknown[][] = [];
    const send = (async (...args: unknown[]) => {
      sent.push(args);
      return item({ status: "Cooking", version: 4 });
    }) as never;
    // This is exactly what Advance, Remake, Approve, Reject and a drop do: no `onDone`.
    const result = await runCommand(() => sendItemCommand("advance", item(), send));
    expect(sent).toEqual([["POST", "/items/i1/advance", { body: { expectedStatus: "New", version: 3 } }]]);
    expect(result.status).toBe("Cooking");
  });

  test("the follow-up runs after the command, with its result", async () => {
    const order: string[] = [];
    const done = await runCommand(
      async () => {
        order.push("call");
        return 7;
      },
      (n) => order.push(`done ${n}`),
    );
    expect(order).toEqual(["call", "done 7"]);
    expect(done).toBe(7);
  });

  test("a failed command rejects and never runs the follow-up", async () => {
    let followed = false;
    await expect(
      runCommand(
        () => Promise.reject(new Error("nope")),
        () => {
          followed = true;
        },
      ),
    ).rejects.toThrow("nope");
    expect(followed).toBe(false);
  });

  test("revert and remake use their own path with the status and version the card showed", async () => {
    const calls: string[] = [];
    const send = (async (_m: string, path: string, o: { body: unknown }) => {
      calls.push(`${path} ${JSON.stringify(o.body)}`);
      return item();
    }) as never;
    await sendItemCommand("revert", item({ status: "Ready", version: 5 }), send);
    await sendItemCommand("remake", item({ status: "Served", version: 6 }), send);
    expect(calls).toEqual([
      '/items/i1/revert {"expectedStatus":"Ready","version":5}',
      '/items/i1/remake {"expectedStatus":"Served","version":6}',
    ]);
  });

  test("Approve and Reject post the decision of the pending request; no pending request sends nothing", async () => {
    const calls: unknown[][] = [];
    const send = (async (...a: unknown[]) => {
      calls.push(a);
      return {};
    }) as never;
    const pending = item({
      cancelRequested: true,
      version: 4,
      cancelRequest: {
        cancelRequestId: "r9",
        requestedByLabel: "G",
        requestedAt: "2026-12-10T02:20:00.000Z",
      },
    });
    await sendDecision(pending, "approved", send);
    expect(calls).toEqual([
      ["POST", "/cancel-requests/r9/decision", { body: { decision: "approved", version: 4 } }],
    ]);
    expect(sendDecision(item(), "rejected", send)).toBeNull();
    expect(calls).toHaveLength(1);
  });
});

describe("FR7.1 times", () => {
  test("vnClock shows Vietnam time (UTC+7) as HH:MM, across midnight too, and nothing for a missing or bad value", () => {
    expect(vnClock("2026-12-10T02:15:00.000Z")).toBe("09:15");
    expect(vnClock("2026-12-09T17:05:00.000Z")).toBe("00:05");
    expect(vnClock(null)).toBe("");
    expect(vnClock(undefined)).toBe("");
    expect(vnClock("not a date")).toBe("");
  });

  test("timeChips lists only the moments that happened, in order, with an accessible label", () => {
    expect(timeChips(item())).toEqual([{ kind: "ordered", time: "09:15", label: "Ordered 09:15" }]);
    const chips = timeChips(
      item({
        status: "Ready",
        cookingStartedAt: "2026-12-10T02:30:00.000Z",
        readyAt: "2026-12-10T02:45:00.000Z",
      }),
    );
    expect(chips.map((c) => [c.kind, c.time, c.label])).toEqual([
      ["ordered", "09:15", "Ordered 09:15"],
      ["cooking", "09:30", "Cooking started 09:30"],
      ["ready", "09:45", "Ready 09:45"],
    ]);
  });
});

describe("FR6 Rejected today", () => {
  const ticket = (items: OrderItemView[]) =>
    ({
      orderId: "o1",
      sessionId: "s1",
      ticketLabel: "T1",
      placedByLabel: "g",
      orderedAt: "x",
      column: "New",
      items,
    }) as KitchenTicket;
  const cancelled = (id: string, at: string) =>
    item({ orderItemId: id, status: "Cancelled", statusChangedAt: at });

  test("only items cancelled today (Vietnam time), newest first; none of them is in another column", () => {
    const columns = boardItems([ticket([item({ orderItemId: "live" })])], NOW, [
      cancelled("old", "2026-12-09T16:59:59.000Z"), // yesterday 23:59 VN
      cancelled("early", "2026-12-09T17:00:00.000Z"), // today 00:00 VN
      cancelled("late", "2026-12-10T05:00:00.000Z"),
    ]);
    expect(columns.Rejected.map((i) => i.orderItemId)).toEqual(["late", "early"]);
    for (const c of ["New", "Cooking", "Ready", "Served"] as const)
      expect(columns[c].map((i) => i.orderItemId)).not.toContain("late");
    expect(columns.New.map((i) => i.orderItemId)).toEqual(["live"]);
  });

  test("a cancelled item still carried by a ticket is listed once", () => {
    const x = cancelled("x", "2026-12-10T05:00:00.000Z");
    expect(boardItems([ticket([x])], NOW, [x]).Rejected).toHaveLength(1);
  });

  test("the show/hide choice is remembered, shown by default, and safe without storage", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    expect(readRejectedVisible(storage)).toBe(true);
    writeRejectedVisible(false, storage);
    expect(store.get(REJECTED_COLUMN_KEY)).toBe("0");
    expect(readRejectedVisible(storage)).toBe(false);
    writeRejectedVisible(true, storage);
    expect(readRejectedVisible(storage)).toBe(true);
    expect(readRejectedVisible(null)).toBe(true);
    expect(() => writeRejectedVisible(false, null)).not.toThrow();
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(readRejectedVisible(broken)).toBe(true);
    expect(() => writeRejectedVisible(false, broken)).not.toThrow();
  });
});

describe("guard against the first-build bug", () => {
  test("no source file under src/ passes an `await` as an argument of an optional call", async () => {
    const { Glob } = await import("bun");
    const offenders: string[] = [];
    for await (const file of new Glob("**/*.{ts,tsx}").scan({
      cwd: `${import.meta.dir}/../src`,
      absolute: true,
    })) {
      const code = (await Bun.file(file).text())
        .split("\n")
        .filter((line) => !/^\s*(\*|\/[/*])/.test(line)) // comments may quote the old bug
        .join("\n");
      if (/\?\.\([^)]*\bawait\b/.test(code)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});
