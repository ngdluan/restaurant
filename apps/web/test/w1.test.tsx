import { describe, expect, test } from "bun:test";
import type { Dish, OrderItemView, Role, SessionSummary } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { ReadyList } from "../src/components/waiter/ReadyList.tsx";
import { SessionDetail, type SessionDetailProps } from "../src/components/waiter/SessionDetail.tsx";
import { SessionList } from "../src/components/waiter/SessionList.tsx";
import { SoldOutView } from "../src/components/waiter/SoldOutDialog.tsx";
import { canCancelFromW1, canMarkServed, noteCounter, readyTabLabel } from "../src/lib/waiter.ts";

const noop = () => {};
// Spread so the a11y lint does not read the `role` prop (a staff role) as an ARIA role.
const ROLE: Record<"Waiter" | "Manager", { role: Role }> = {
  Waiter: { role: "Waiter" },
  Manager: { role: "Manager" },
};
const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 30000,
  imageUrl: null,
  quantity: 2,
  note: "",
  status: "Ready",
  version: 3,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "1-A",
  orderedAt: "2026-12-09T03:00:00.000Z",
  statusChangedAt: "2026-12-09T03:20:00.000Z",
  lastCancelDecision: null,
  cancelRevision: 0,
  ...over,
});
const summary = (over: Partial<SessionSummary> = {}): SessionSummary => ({
  session: {
    sessionId: "s1",
    tableId: "t1",
    label: "1-A",
    status: "open",
    openedAt: "2026-12-09T03:00:00.000Z",
  },
  tableName: "1",
  itemCounts: { New: 1, Cooking: 2, Ready: 3, Served: 4 },
  pendingCancelRequests: 0,
  ...over,
});
const detail = (role: Role, items: OrderItemView[] | null, over: Partial<SessionDetailProps> = {}) =>
  renderToStaticMarkup(
    <SessionDetail
      items={items}
      role={role}
      canOperate
      busyId={null}
      messages={{}}
      dialog={null}
      note=""
      onNote={noop}
      onServe={noop}
      onAskCancel={noop}
      onAskRequest={noop}
      onWithdraw={noop}
      onRevert={noop}
      onRemake={noop}
      onConfirmCancel={noop}
      onConfirmRequest={noop}
      onCloseDialog={noop}
      {...over}
    />,
  );

describe("U5 W1 Ready to serve (BR26.6)", () => {
  test("AC5.2.1 each Ready item shows table-session, time, name × quantity and 'Mark served' for a Waiter", () => {
    const html = renderToStaticMarkup(
      <ReadyList items={[item()]} {...ROLE.Waiter} busyId={null} messages={{}} onServe={noop} />,
    );
    expect(html).toContain("1-A");
    expect(html).toContain("03:20");
    expect(html).toContain("2 × Pho");
    expect(html).toContain('data-testid="w1-serve-i1"');
  });

  test("BR6.5 a Manager sees the list but has no Mark served; a pending request is labelled", () => {
    const html = renderToStaticMarkup(
      <ReadyList
        items={[item({ cancelRequested: true })]}
        {...ROLE.Manager}
        busyId={null}
        messages={{}}
        onServe={noop}
      />,
    );
    expect(html).toContain("Cancel requested");
    expect(html).not.toContain("w1-serve-");
    expect(canMarkServed("Manager")).toBe(false);
    expect(canMarkServed("Waiter")).toBe(true);
  });

  test("an empty list says so; a conflict message shows in place", () => {
    expect(
      renderToStaticMarkup(
        <ReadyList items={[]} {...ROLE.Waiter} busyId={null} messages={{}} onServe={noop} />,
      ),
    ).toContain("Nothing is waiting to be served.");
    const html = renderToStaticMarkup(
      <ReadyList
        items={[item()]}
        {...ROLE.Waiter}
        busyId={null}
        messages={{ i1: { tone: "error", text: "This item is already Served" } }}
        onServe={noop}
      />,
    );
    expect(html).toContain("This item is already Served");
  });

  test("the tab shows the count", () => {
    expect(readyTabLabel(3)).toBe("Ready to serve (3)");
  });
});

describe("U5 W1 Sessions (BR26.7)", () => {
  const list = (role: Role, sessions: SessionSummary[], openId: string | null = null) =>
    renderToStaticMarkup(
      <SessionList
        sessions={sessions}
        role={role}
        openId={openId}
        onOpen={noop}
        onOrderFor={noop}
        onInvite={noop}
        onSoldOut={noop}
        detail={() => <p data-testid="inline-detail">detail</p>}
      />,
    );

  test("AC5.1.1 every open session shows its label, table, counts, and the `...` menu with the three entries", () => {
    const html = list("Waiter", [
      summary(),
      summary({ session: { ...summary().session, sessionId: "s2", label: "2-A" }, tableName: "2" }),
    ]);
    expect(html).toContain("1-A");
    expect(html).toContain("2-A");
    expect(html).toContain("Cooking 2");
    expect(html).toContain("10 items");
    for (const entry of ["Order for guest", "Invite QR", "Mark sold out"]) expect(html).toContain(entry);
  });

  test("BR21.10 the pending-cancel badge appears only when there is something pending", () => {
    expect(list("Waiter", [summary()])).not.toContain("Cancel requested (");
    expect(list("Waiter", [summary({ pendingCancelRequests: 2 })])).toContain("Cancel requested (2)");
  });

  test("the detail is drawn only under the open session; no sessions says so", () => {
    expect(list("Waiter", [summary()], "s1")).toContain("inline-detail");
    expect(list("Waiter", [summary()], null)).not.toContain("inline-detail");
    expect(list("Waiter", [])).toContain("No open sessions.");
  });
});

describe("U5 W1 session detail (BR25.1, BR23.1)", () => {
  test("a New item gets 'Cancel item'; Cooking gets 'Request cancel'; Ready with a pending request gets Withdraw", () => {
    const html = detail("Waiter", [
      item({ orderItemId: "n", status: "New" }),
      item({ orderItemId: "c", status: "Cooking" }),
      item({ orderItemId: "r", status: "Ready", cancelRequested: true }),
    ]);
    expect(html).toContain('data-testid="w1-cancel-n"');
    expect(html).toContain('data-testid="w1-request-c"');
    expect(html).toContain('data-testid="w1-withdraw-r"');
    expect(html).not.toContain('data-testid="w1-request-r"');
    expect(html).toContain("Cancel requested");
  });

  test("FR4 session detail: Cancel item and Mark served are icon-only with aria-label; Request / Withdraw keep text", () => {
    const html = detail("Waiter", [
      item({ orderItemId: "n", status: "New" }),
      item({ orderItemId: "c", status: "Cooking" }),
      item({ orderItemId: "r", status: "Ready", cancelRequested: true }),
      item({ orderItemId: "s", status: "Ready" }),
    ]);
    const tag = (id: string) => html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
    expect(tag("w1-cancel-n")).toContain('aria-label="Cancel item"');
    expect(tag("w1-cancel-n")).toContain('title="Cancel item"');
    expect(html).not.toContain(">Cancel item<");
    expect(html).toContain(">Request cancel<");
    expect(html).toContain(">Withdraw cancel request<");
    expect(tag("w1-request-c")).toContain('aria-label="Request cancel"');
    expect(tag("w1-withdraw-r")).toContain('aria-label="Withdraw cancel request"');
    expect(tag("w1-item-serve-s")).toContain('aria-label="Mark served"');
  });

  test("AC5.2.3 a Served or Cancelled item has no cancel button; a Waiter has Back to Ready and Remake on Served", () => {
    const html = detail("Waiter", [item({ orderItemId: "s", status: "Served" })]);
    expect(html).not.toContain("w1-cancel-s");
    expect(html).not.toContain("w1-request-s");
    expect(html).toContain("Ready &lt;-");
    expect(html).toContain("Remake");
  });

  test("FR4.4 a Waiter whose switch is on can go back from Ready and Mark served; with the switch off there is no menu", () => {
    const on = detail("Waiter", [item({ orderItemId: "r", status: "Ready" })]);
    expect(on).toContain("Cooking &lt;-");
    expect(on).toContain('data-testid="w1-item-serve-r"');
    const off = detail("Waiter", [item({ orderItemId: "r", status: "Ready" })], { canOperate: false });
    expect(off).not.toContain("Cooking &lt;-");
    expect(off).not.toContain("item-menu-r");
  });

  test("a Manager can cancel and request, has no Mark served, and gets Back and Remake only when the switch is on", () => {
    const items = [
      item({ orderItemId: "n", status: "New" }),
      item({ orderItemId: "r", status: "Ready" }),
      item({ orderItemId: "s", status: "Served" }),
    ];
    const html = detail("Manager", items, { canOperate: false });
    expect(html).toContain("w1-cancel-n");
    expect(html).toContain("w1-request-r");
    expect(html).not.toContain("Mark served");
    expect(html).not.toContain("Ready &lt;-");
    expect(html).not.toContain("Remake");
    expect(detail("Manager", items, { canOperate: true })).toContain("Remake");
    expect(canCancelFromW1("Manager")).toBe(true);
    expect(canCancelFromW1("Kitchen")).toBe(false);
  });

  test("BR21.7 the request dialog has an optional note with a character counter up to 200", () => {
    const html = detail("Waiter", [item({ status: "Cooking" })], {
      dialog: { kind: "request", item: item({ status: "Cooking" }) },
      note: "too slow",
    });
    expect(html).toContain('data-testid="w1-request-dialog"');
    expect(html).toContain('maxLength="200"');
    expect(html).toContain("8 / 200");
    expect(noteCounter("")).toBe("0 / 200");
    expect(html).toContain("Keep"); // the non-destructive button comes first
  });

  test("the cancel dialog asks first and says the item is not charged", () => {
    const html = detail("Waiter", [item({ status: "New" })], {
      dialog: { kind: "cancel", item: item({ status: "New" }) },
    });
    expect(html).toContain("not charged");
    expect(html.indexOf("w1-cancel-keep")).toBeLessThan(html.indexOf("w1-cancel-confirm"));
  });

  test("NFR6.33 notes and cancel notes are escaped text, and loading and empty states are shown", () => {
    const html = detail("Waiter", [
      item({
        note: "<script>x</script>",
        cancelRequested: true,
        status: "Cooking",
        cancelRequest: {
          cancelRequestId: "r1",
          requestedByLabel: "Guest 1",
          requestedAt: "2026-12-09T03:05:00.000Z",
          note: "<img src=x onerror=1>",
        },
      }),
    ]);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(detail("Waiter", null)).toContain("Loading...");
    expect(detail("Waiter", [])).toContain("Nothing ordered yet.");
  });

  test("BR26.4 SESSION_CLOSED and conflict messages show on the item line", () => {
    const html = detail("Waiter", [item({ status: "New" })], {
      messages: { i1: { tone: "error", text: "This session is closed" } },
    });
    expect(html).toContain("This session is closed");
    expect(html).toContain('role="alert"');
  });
});

describe("U5 W1 Sold out (BR26.8)", () => {
  const dish = (over: Partial<Dish>): Dish => ({
    dishId: "d1",
    categoryId: "c1",
    name: "Phở Bò",
    description: "",
    sellingPrice: 65000,
    originalPrice: null,
    discountPct: 0,
    kcal: null,
    bestPick: false,
    soldOut: false,
    imageUrl: null,
    imageSrcSet: null,
    ingredients: [],
    ...over,
  });
  const view = (query: string, dishes: Dish[] | null, error: string | null = null) =>
    renderToStaticMarkup(
      <SoldOutView
        dishes={dishes}
        query={query}
        busyId={null}
        error={error}
        onQuery={noop}
        onToggle={noop}
        onClose={noop}
      />,
    );

  test("each dish has a switch showing Available or Sold out", () => {
    const html = view("", [dish({}), dish({ dishId: "d2", name: "Bún Chả", soldOut: true })]);
    expect(html).toContain('data-testid="w1-soldout-switch-d1"');
    expect(html).toContain("Sold out");
    expect(html).toContain("Available");
    expect(html).toContain('role="switch"');
  });

  test("the search ignores accents and case: 'pho' finds 'Phở Bò' and hides the rest", () => {
    const html = view("pho", [dish({}), dish({ dishId: "d2", name: "Bún Chả" })]);
    expect(html).toContain("Phở Bò");
    expect(html).not.toContain("Bún Chả");
    expect(view("zzz", [dish({})])).toContain("No dishes match.");
  });

  test("a refusal (Kitchen gets 403) is shown as an error in the dialog", () => {
    expect(view("", [dish({})], "You don't have access")).toContain("You don&#x27;t have access");
  });
});
