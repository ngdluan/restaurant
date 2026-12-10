import { describe, expect, test } from "bun:test";
import type { OrderItemView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { KitchenItemCard, type KitchenItemCardProps } from "../src/components/kitchen/KitchenItemCard.tsx";
import { StatusIconBadge } from "../src/components/kitchen/StatusIconBadge.tsx";

const noop = () => {};
const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 30000,
  imageUrl: "/uploads/dish-0123456789abcdef0123456789abcdef-w400.webp",
  quantity: 2,
  note: "no onion",
  status: "Cooking",
  version: 2,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "Table 4 - A",
  orderedAt: "2026-12-09T03:00:00.000Z",
  statusChangedAt: "2026-12-09T03:01:00.000Z",
  lastCancelDecision: null,
  cancelRevision: 0,
  ...over,
});
const card = (i: OrderItemView, canOperate: boolean | null, over: Partial<KitchenItemCardProps> = {}) =>
  renderToStaticMarkup(
    <KitchenItemCard
      item={i}
      canOperate={canOperate}
      busy={false}
      onAdvance={noop}
      onRevert={noop}
      onRemake={noop}
      onDecide={noop}
      {...over}
    />,
  );

describe("kitchen item card (FR2)", () => {
  test("FR2.1 FR2.7 the left column shows the photo with the status badge on its corner", () => {
    const html = card(item(), true);
    expect(html).toContain('src="/uploads/dish-0123456789abcdef0123456789abcdef-w400.webp"');
    expect(html).toContain('data-testid="k1-photo-i1"');
    expect(html).toContain('aria-label="Status: Cooking"');
    expect(html).toContain('data-status="Cooking"');
    expect(html.indexOf("k1-photo-i1")).toBeLessThan(html.indexOf("2 × Pho")); // photo is the left column
    // the table label is absolute against the card itself (the card is `relative`), not inside the right column
    expect(html).toMatch(/<li[^>]*class="relative flex[^"]*"/);
    expect(html.indexOf("k1-label-i1")).toBeLessThan(html.indexOf("2 × Pho")); // a sibling of the columns, not inside the right one
  });

  test("FR3.2 the drag grip is the first thing on the card, outside and before the photo", () => {
    const html = card(item(), true);
    expect(html.indexOf("k1-grip-i1")).toBeGreaterThan(-1);
    expect(html.indexOf("k1-grip-i1")).toBeLessThan(html.indexOf("k1-photo-i1"));
    expect(html.indexOf("k1-grip-i1")).toBeLessThan(html.indexOf("k1-actions-i1"));
    expect(html.slice(html.indexOf("k1-actions-i1"))).not.toContain("k1-grip-i1");
  });

  test("FR2.5 a dish without a photo shows the shared placeholder and still has its badge", () => {
    const html = card(item({ imageUrl: null, status: "Ready" }), true);
    expect(html).toContain('data-testid="k1-photo-placeholder-i1"');
    expect(html).not.toContain("<img");
    expect(html).toContain('aria-label="Status: Ready"');
  });

  test("FR2.2 FR2.6 row 1 has quantity and name, the table label is absolutely placed top left, TAKE AWAY and Remade stay", () => {
    const html = card(item({ takeAway: true, remakeCount: 3 }), true);
    expect(html).toContain("2 × Pho");
    expect(html).toMatch(/class="absolute left-0 top-0[^"]*"[^>]*data-testid="k1-label-i1"/);
    expect(html).toContain("Table 4 - A");
    expect(html).toContain("TAKE AWAY");
    expect(html).toContain("Remade ×3");
  });

  test("FR2.3 row 2 carries the note and the cancel requested block, and the badge takes its own look", () => {
    const html = card(
      item({
        cancelRequested: true,
        cancelRequest: {
          cancelRequestId: "r1",
          requestedByLabel: "Guest 2",
          requestedAt: "2026-12-09T03:05:00.000Z",
          note: "changed my mind",
        },
      }),
      true,
    );
    expect(html).toContain("Note: no onion");
    expect(html).toContain("Cancel requested");
    expect(html).toContain("By Guest 2 at 10:05");
    expect(html).toContain("Note: changed my mind");
    expect(html).toContain('data-status="CancelRequested"');
    expect(html.indexOf("Note: no onion")).toBeLessThan(html.indexOf("k1-actions-i1"));
  });

  test("FR2.4 FR4.5 the button row (advance, back, remake, grip) shows only when the role may operate", () => {
    const on = card(item(), true);
    for (const id of ["k1-advance-i1", "k1-grip-i1", "k1-revert-i1"]) expect(on).toContain(id);
    expect(on).toContain('aria-label="Move to Ready"');
    for (const canOperate of [false, null]) {
      const off = card(item(), canOperate);
      for (const id of ["k1-advance-i1", "k1-grip-i1", "k1-revert-i1", "k1-actions-i1"])
        expect(off).not.toContain(id);
    }
  });

  test("FR3.1 FR4.6 there is no 'All →' and no ticket handle; Approve and Reject follow the same switch", () => {
    const requested = item({
      cancelRequested: true,
      cancelRequest: {
        cancelRequestId: "r1",
        requestedByLabel: "G",
        requestedAt: "2026-12-09T03:05:00.000Z",
      },
    });
    const on = card(requested, true);
    expect(on).not.toContain("All →");
    expect(on).not.toContain("ticket-grip");
    expect(on).toContain("k1-approve-i1");
    expect(on).toContain("k1-reject-i1");
    expect(card(requested, false)).not.toContain("k1-approve-i1");
  });

  test("FR2.1 every status has its own icon badge with a text label", () => {
    const labels = (["New", "Cooking", "Ready", "Served"] as const).map((status) =>
      renderToStaticMarkup(<StatusIconBadge status={status} />),
    );
    for (const [index, status] of ["New", "Cooking", "Ready", "Served"].entries())
      expect(labels[index]).toContain(`Status: ${status}`);
    expect(new Set(labels).size).toBe(4);
  });
});

const pending = (over: Partial<OrderItemView> = {}) =>
  item({
    cancelRequested: true,
    cancelRequest: { cancelRequestId: "r1", requestedByLabel: "G", requestedAt: "2026-12-09T03:05:00.000Z" },
    ...over,
  });

describe("FR5 inline buttons", () => {
  const buttons = (html: string) =>
    [...html.matchAll(/data-testid="(k1-(?:advance|revert|remake|approve|reject)-i1)"/g)].map((m) => m[1]);

  test("FR5.2 every button of the status is on the card, no `..` menu", () => {
    expect(buttons(card(item({ status: "New" }), true))).toEqual(["k1-advance-i1"]);
    expect(buttons(card(item({ status: "Cooking" }), true))).toEqual(["k1-revert-i1", "k1-advance-i1"]);
    expect(buttons(card(item({ status: "Ready" }), true))).toEqual([
      "k1-revert-i1",
      "k1-advance-i1",
      "k1-remake-i1",
    ]);
    expect(buttons(card(item({ status: "Served" }), true))).toEqual(["k1-revert-i1", "k1-remake-i1"]);
    const html = card(item({ status: "Ready" }), true);
    expect(html).not.toContain("item-menu");
    expect(html).not.toContain("<details");
  });

  test("FR2 buttons are icon-only: aria-label and title name the action and target column, no text labels", () => {
    const html = card(item({ status: "Ready" }), true);
    for (const label of ["Back to Cooking", "Move to Served", "Remake"]) {
      expect(html).toContain(`aria-label="${label}"`);
      expect(html).toContain(`title="${label}"`);
    }
    expect(html).not.toContain("-&gt;");
    expect(html).not.toContain("&lt;-");
    expect(html).not.toMatch(/<\/svg>\s*(Remake|Move|Back)/);
    expect(card(item({ status: "Served" }), true)).toContain('aria-label="Back to Ready"');
    expect(card(item({ status: "Cooking" }), true)).toContain('aria-label="Back to New"');
    expect(card(item({ status: "New" }), true)).toContain('aria-label="Move to Cooking"');
  });

  test("each button is coloured like the status it moves the item to, and the button row fills the width, right-aligned", () => {
    const button = (html: string, testId: string) =>
      html.match(new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`))?.[0] ?? "";
    const ready = card(item({ status: "Ready" }), true);
    expect(button(ready, "k1-revert-i1")).toContain("bg-amber-500"); // back to Cooking
    expect(button(ready, "k1-advance-i1")).toContain("bg-slate-500"); // to Served
    expect(button(ready, "k1-remake-i1")).toContain("bg-amber-500"); // a remade item is Cooking again
    const cooking = card(item({ status: "Cooking" }), true);
    expect(button(cooking, "k1-revert-i1")).toContain("bg-sky-600"); // back to New
    expect(button(cooking, "k1-advance-i1")).toContain("bg-emerald-600"); // to Ready
    expect(button(card(item({ status: "New" }), true), "k1-advance-i1")).toContain("bg-amber-500"); // to Cooking
    expect(ready).toMatch(
      /class="flex w-full flex-wrap items-center justify-end gap-2"[^>]*data-testid="k1-actions-i1"/,
    );
  });

  test("FR5.3 a pending cancel request locks the card: no grip, only Approve and Reject", () => {
    for (const status of ["Cooking", "Ready"] as const) {
      const html = card(pending({ status }), true);
      expect(buttons(html)).toEqual(["k1-approve-i1", "k1-reject-i1"]);
      expect(html).not.toContain("k1-grip-i1");
      expect(html).toContain('data-locked="true"');
    }
  });

  test("FR5.3 once the request is decided the normal buttons and the grip are back", () => {
    const html = card(item({ status: "Cooking", lastCancelDecision: "rejected" }), true);
    expect(buttons(html)).toEqual(["k1-revert-i1", "k1-advance-i1"]);
    expect(html).toContain("k1-grip-i1");
    expect(html).not.toContain("data-locked");
  });

  test("FR5.3 a role that may not operate sees no button at all, even on a pending request", () => {
    expect(buttons(card(pending(), false))).toEqual([]);
  });

  test("FR6.1 a read-only (rejected) card has no grip and no button, and is muted", () => {
    const html = card(item({ status: "Cancelled" }), true, { readOnly: true });
    expect(buttons(html)).toEqual([]);
    expect(html).not.toContain("k1-grip-i1");
    expect(html).not.toContain("k1-actions-i1");
    expect(html).toContain("opacity-60");
    expect(html).toContain('data-status="Cancelled"');
  });
});

describe("FR7.1 time chips", () => {
  test("ordered, cooking-start and ready, as bare HH:MM in their status colours, between the name and the note", () => {
    const html = card(
      item({
        status: "Ready",
        orderedAt: "2026-12-10T02:15:00.000Z",
        cookingStartedAt: "2026-12-10T02:30:00.000Z",
        readyAt: "2026-12-10T02:45:00.000Z",
      }),
      true,
    );
    expect(html).toMatch(
      /aria-label="Ordered 09:15"[^>]*class="[^"]*bg-sky-600[^"]*"[^>]*data-testid="k1-time-ordered-i1">09:15</,
    );
    expect(html).toMatch(
      /aria-label="Cooking started 09:30"[^>]*class="[^"]*bg-amber-500[^"]*"[^>]*data-testid="k1-time-cooking-i1">09:30</,
    );
    expect(html).toMatch(
      /aria-label="Ready 09:45"[^>]*class="[^"]*bg-emerald-600[^"]*"[^>]*data-testid="k1-time-ready-i1">09:45</,
    );
    expect(html.indexOf("2 × Pho")).toBeLessThan(html.indexOf("k1-times-i1"));
    expect(html.indexOf("k1-times-i1")).toBeLessThan(html.indexOf("Note: no onion"));
    expect(html.indexOf("k1-label-i1")).toBeLessThan(html.indexOf("k1-times-i1"));
  });

  test("a served item also shows its served time, a cancelled one its cancelled time, from the last status change", () => {
    const served = card(
      item({
        status: "Served",
        cookingStartedAt: "2026-12-10T02:30:00.000Z",
        readyAt: "2026-12-10T02:45:00.000Z",
        statusChangedAt: "2026-12-10T03:00:00.000Z",
      }),
      true,
    );
    expect(served).toMatch(
      /aria-label="Served 10:00"[^>]*class="[^"]*bg-slate-500[^"]*"[^>]*data-testid="k1-time-served-i1">10:00</,
    );
    const cancelled = card(item({ status: "Cancelled", statusChangedAt: "2026-12-10T03:05:00.000Z" }), false);
    expect(cancelled).toContain('data-testid="k1-time-cancelled-i1">10:05<');
    // Ready or earlier: no served/cancelled chip
    expect(card(item({ status: "Ready" }), true)).not.toContain("k1-time-served-i1");
  });

  test("a moment that has not happened (or an old row without stamps) shows no chip", () => {
    const html = card(item({ status: "Cooking", cookingStartedAt: null, readyAt: null }), true);
    expect(html).toContain("k1-time-ordered-i1");
    expect(html).not.toContain("k1-time-cooking-i1");
    expect(html).not.toContain("k1-time-ready-i1");
  });
});
