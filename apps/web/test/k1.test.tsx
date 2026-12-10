import { describe, expect, test } from "bun:test";
import type { KitchenTicket, OrderItemView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { DecisionDialog } from "../src/components/kitchen/DecisionDialog.tsx";
import { KitchenBoardView, type KitchenBoardViewProps } from "../src/components/kitchen/KitchenBoard.tsx";
import { boardItems } from "../src/lib/kitchen.ts";

const noop = () => {};
const NOW = Date.parse("2026-12-09T08:00:00.000Z");
const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 30000,
  imageUrl: null,
  quantity: 2,
  note: "",
  status: "Cooking",
  version: 2,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "Table 1 - A",
  orderedAt: "2026-12-09T03:00:00.000Z",
  statusChangedAt: "2026-12-09T03:01:00.000Z",
  lastCancelDecision: null,
  cancelRevision: 0,
  ...over,
});
const ticket = (items: OrderItemView[], over: Partial<KitchenTicket> = {}) =>
  ({
    orderId: "o1",
    sessionId: "s1",
    ticketLabel: "Table 1 - A",
    placedByLabel: "by guest",
    orderedAt: "2026-12-09T03:00:00.000Z",
    column: "Cooking",
    items,
    ...over,
  }) as KitchenTicket;
const board = (
  items: OrderItemView[],
  canOperate: boolean | null,
  over: Partial<KitchenBoardViewProps> = {},
) =>
  renderToStaticMarkup(
    <KitchenBoardView
      columns={boardItems([ticket(items)], NOW)}
      canOperate={canOperate}
      highlight={null}
      busyItemId={null}
      messages={{}}
      freshIds={new Set()}
      onAdvance={noop}
      onRevert={noop}
      onRemake={noop}
      onDecide={noop}
      {...over}
    />,
  );

const requested = item({
  cancelRequested: true,
  cancelRevision: 1,
  cancelRequest: {
    cancelRequestId: "r1",
    requestedByLabel: "Guest 1",
    requestedAt: "2026-12-09T03:05:00.000Z",
    note: "too slow",
  },
});

describe("U5 K1 board (BR26)", () => {
  test("BR26.1 FR3.1 a role that may operate sees five columns, the table label, the step button, grip and the back button, and no 'All →'", () => {
    const html = board([item()], true);
    for (const column of ["New", "Cooking", "Ready", "Served", "Rejected"])
      expect(html).toContain(`data-testid="k1-col-${column}"`);
    expect(html).toContain("Served today");
    expect(html).toContain("Table 1 - A");
    expect(html).toContain('aria-label="Move to Ready"');
    expect(html).toContain('data-testid="k1-grip-i1"');
    expect(html).toContain('data-testid="k1-revert-i1"');
    expect(html).not.toContain("item-menu");
    expect(html).toContain('aria-label="Back to New"');
    expect(html).not.toContain("All →");
    expect(html).not.toContain("k1-ticket-");
  });

  test("FR4.5 a role that may not operate (or while loading) sees the same items with no button, no drag handle, no menu", () => {
    for (const canOperate of [false, null]) {
      const html = board([requested], canOperate);
      expect(html).toContain("Pho");
      expect(html).not.toContain("-&gt; Ready");
      expect(html).not.toContain("k1-grip");
      expect(html).not.toContain("k1-revert");
      // The request is visible but cannot be decided.
      expect(html).toContain("Cancel requested");
      expect(html).not.toContain("k1-approve");
      expect(html).not.toContain("k1-reject");
    }
  });

  test("BR26.5 FR4.6 a role that may operate sees 'Cancel requested', who asked, the note and Approve and Reject", () => {
    const html = board([requested], true);
    expect(html).toContain("Cancel requested");
    expect(html).toContain("By Guest 1");
    expect(html).toContain("Note: too slow");
    expect(html).toContain('data-testid="k1-approve-i1"');
    expect(html).toContain('data-testid="k1-reject-i1"');
  });

  test("BR26.5 the last rejected or withdrawn decision is shown when no request is pending", () => {
    const html = board([item({ lastCancelDecision: "rejected" })], true);
    expect(html).toContain("Cancel rejected by kitchen");
    expect(html).not.toContain("k1-approve");
  });

  test("BR26.3 a Served item has no step button but keeps Back to Ready and Remake", () => {
    const html = board([item({ status: "Served" })], true);
    expect(html).not.toContain("k1-advance-i1");
    expect(html).toContain('aria-label="Back to Ready"');
    expect(html).toContain("Remake");
  });

  test("BR23.3 the badges: Remade ×N, TAKE AWAY, and every status has a text label (NFR10.1)", () => {
    const html = board([item({ remakeCount: 2, takeAway: true, status: "Ready" })], true);
    expect(html).toContain("Remade ×2");
    expect(html).toContain("TAKE AWAY");
    expect(html).toContain('aria-label="Status: Ready"');
  });

  test("BR26.2 only the column after the dragged one lights up", () => {
    const html = board([item()], true, { highlight: "Ready" });
    const lit = [
      ...html.matchAll(
        /data-testid="k1-col-(\w+)"[^>]*data-drop="true"|data-drop="true"[^>]*data-testid="k1-col-(\w+)"/g,
      ),
    ];
    expect(lit).toHaveLength(1);
    expect(html).toMatch(/k1-col-Ready"[^>]*data-drop="true"|data-drop="true"[^>]*k1-col-Ready"/);
  });

  test("AC4.1.1 a new item glows and the in-place message shows on its card", () => {
    const html = board([item()], true, {
      freshIds: new Set(["i1"]),
      messages: { i1: { tone: "error", text: "This item is already Ready" } },
    });
    expect(html).toContain('data-fresh="true"');
    expect(html).toContain("This item is already Ready");
    expect(html).toContain('role="alert"');
  });

  test("NFR6.33 item and cancel notes are text: a <script> note is escaped and no script element appears", () => {
    const evil = item({
      note: "<script>alert(1)</script>",
      ticketLabel: "<b>x</b>",
      cancelRequested: true,
      cancelRequest: {
        cancelRequestId: "r1",
        requestedByLabel: "<img src=x onerror=alert(1)>",
        requestedAt: "2026-12-09T03:05:00.000Z",
        note: "<script>alert(2)</script>",
      },
    });
    const html = board([evil], true);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("dangerouslySetInnerHTML");
  });
});

describe("U5 decision dialog (BR26.5)", () => {
  test("Approve asks first, names the item, and 'Keep' comes before the destructive button", () => {
    const html = renderToStaticMarkup(
      <DecisionDialog item={requested} decision="approved" busy={false} onConfirm={noop} onClose={noop} />,
    );
    expect(html).toContain("Cancel Pho?");
    expect(html).toContain("not charged");
    expect(html.indexOf("decision-keep")).toBeLessThan(html.indexOf("decision-confirm"));
    expect(html).toContain("Approve cancel");
  });

  test("Reject says the item stays and the guest is told", () => {
    const html = renderToStaticMarkup(
      <DecisionDialog item={requested} decision="rejected" busy onConfirm={noop} onClose={noop} />,
    );
    expect(html).toContain("Reject cancel");
    expect(html).toContain("stays on the board");
    expect(html).toMatch(/decision-confirm"[^>]*disabled|disabled=""[^>]*decision-confirm/);
  });
});

describe("FR6 Rejected today column", () => {
  const cancelled = item({
    orderItemId: "c1",
    status: "Cancelled",
    dishName: "Bun",
    statusChangedAt: "2026-12-09T04:00:00.000Z",
  });
  const withRejected = (over: Partial<KitchenBoardViewProps> = {}) =>
    board([item()], true, { columns: boardItems([ticket([item()])], NOW, [cancelled]), ...over });

  test("FR6.1 the last column lists the cancelled item, read-only, and the live columns do not", () => {
    const html = withRejected();
    const order = ["New", "Cooking", "Ready", "Served", "Rejected"].map((c) =>
      html.indexOf(`data-testid="k1-col-${c}"`),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(html).toContain("Rejected today");
    const rejected = html.slice(html.indexOf('data-testid="k1-col-Rejected"'));
    expect(rejected).toContain("Bun");
    expect(rejected).not.toContain("k1-grip-c1");
    expect(rejected).not.toContain("k1-actions-c1");
    expect(html.slice(0, html.indexOf('data-testid="k1-col-Rejected"'))).not.toContain("Bun");
  });

  test("FR6.2 shown: five columns and a Hide button; hidden: four columns and a Show button with the count", () => {
    const shown = withRejected();
    expect(shown).toContain("xl:grid-cols-5");
    expect(shown).toContain('data-testid="k1-toggle-rejected"');
    expect(shown).toContain("Hide Rejected today");
    const hidden = withRejected({ showRejected: false });
    expect(hidden).toContain("xl:grid-cols-4");
    expect(hidden).not.toContain('data-testid="k1-col-Rejected"');
    expect(hidden).toContain("Show Rejected today (1)");
    expect(hidden).toContain('data-testid="k1-toggle-rejected"');
  });

  test("FR6.1 the Rejected column accepts no drop and a locked card (pending request) has no grip", () => {
    const html = withRejected({ highlight: "Cooking" });
    expect(html.match(/data-drop="true"/g)).toHaveLength(1);
    const locked = board([requested], true);
    expect(locked).not.toContain("k1-grip-i1");
    expect(locked).not.toContain("k1-advance-i1");
  });
});
