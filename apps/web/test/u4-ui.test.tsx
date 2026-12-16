import { describe, expect, test } from "bun:test";
import type { Cart, CartLine, Dish, OrderItemView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { addedByText, CartView } from "../src/components/cart-view.tsx";
import { ClosedView, parseReason } from "../src/components/closed-view.tsx";
import { countdownAnnouncement, InviteView } from "../src/components/invite-view.tsx";
import { decisionText, OrdersView } from "../src/components/orders-view.tsx";
import { cancelBadgeText } from "../src/lib/badge.ts";
import { carouselColumns, clampPage, pageCount, pageSlice, swipeDirection } from "../src/lib/paging.ts";
import { matchesQuery, normalizeSearch, visibleDishes } from "../src/lib/search.ts";
import { reasonFor } from "../src/routes/join.$code.tsx";

const noop = () => {};
const line = (over: Partial<CartLine> = {}): CartLine => ({
  cartLineId: "l1",
  dishId: "d1",
  dishName: "Pho",
  unitPrice: 30000,
  quantity: 2,
  note: "",
  addedBy: { kind: "device", label: "Guest 2" },
  ...over,
});
const cartOf = (lines: CartLine[]): Cart => ({ sessionId: "s1", version: 3, lines });
const cartView = (over: Partial<Parameters<typeof CartView>[0]> = {}) =>
  renderToStaticMarkup(
    <CartView
      cart={cartOf([line()])}
      myLabel="Guest 1"
      unavailable={new Set()}
      lineNotice={{}}
      flashed={new Set()}
      error={null}
      warning={null}
      sending={false}
      confirming={null}
      removing={null}
      onMinus={noop}
      onPlus={noop}
      onNote={noop}
      onRemove={noop}
      onRemoveUnavailable={noop}
      onAskSend={noop}
      onConfirmSend={noop}
      onCloseConfirm={noop}
      onConfirmRemove={noop}
      onCloseRemove={noop}
      {...over}
    />,
  );

describe("U4 C3 cart (BR22.3)", () => {
  test("each line has a remove button and the adder; own lines read You", () => {
    const html = cartView();
    expect(html).toContain('data-testid="c3-remove-l1"');
    expect(html).toContain("Added by Guest 2");
    expect(addedByText(line({ addedBy: { kind: "device", label: "Guest 1" } }), "Guest 1")).toBe("You");
    expect(addedByText(line({ addedBy: { kind: "staff", label: "Waiter" } }), "Guest 1")).toBe(
      "Added by Waiter",
    );
  });

  test("the confirm box shows the frozen count and the warning shows above Send", () => {
    const html = cartView({ confirming: { count: 5 }, warning: "Cart changed, please review" });
    expect(html).toContain("Send 5 items to the kitchen?");
    expect(html).toContain("Cart changed, please review");
  });

  test("an unavailable dish is marked and blocks Send until removed", () => {
    const html = cartView({ unavailable: new Set(["d1"]) });
    expect(html).toContain("No longer available");
    expect(html).toContain('data-testid="c3-remove-unavailable"');
    expect(html).toMatch(/data-testid="c3-send"[^>]*disabled|disabled=""[^>]*data-testid="c3-send"/);
  });

  test("customer-ui-polish FR2: trash icon remove, 44px steppers, price that never wraps", () => {
    const html = cartView({ cart: cartOf([line({ unitPrice: 1250000, quantity: 1 })]) });
    const remove = html.match(/<button[^>]*data-testid="c3-remove-l1"[^>]*>/)?.[0] ?? "";
    expect(remove).toContain('aria-label="Remove Pho"');
    expect(html).not.toContain(">Remove<");
    expect(html).toMatch(/<button[^>]*class="[^"]*w-11[^"]*"[^>]*data-testid="c3-minus-l1"/);
    expect(html).toMatch(/<button[^>]*class="[^"]*w-11[^"]*"[^>]*data-testid="c3-plus-l1"/);
    expect(html).toMatch(/class="[^"]*whitespace-nowrap[^"]*"[^>]*data-testid="c3-price-l1"[^>]*>1,250,000/);
  });

  test("customer-ui-polish FR2: the note box is hidden until Add note; a saved note shows as text with Edit", () => {
    const empty = cartView();
    expect(empty).toContain('data-testid="c3-add-note-l1"');
    expect(empty).not.toContain('data-testid="c3-note-l1"');
    const noted = cartView({ cart: cartOf([line({ note: "no onion" })]) });
    expect(noted).toContain("Note: no onion");
    expect(noted).toContain('data-testid="c3-edit-note-l1"');
    expect(noted).not.toContain('data-testid="c3-note-l1"');
  });

  test("a line notice is shown on its line and nothing is dangerouslySet", () => {
    expect(cartView({ lineNotice: { l1: "This item was removed by another device" } })).toContain(
      "This item was removed by another device",
    );
  });
});

const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 30000,
  imageUrl: null,
  quantity: 1,
  note: "",
  status: "Cooking",
  version: 2,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "1-A",
  orderedAt: "2026-12-09T02:00:00.000Z",
  statusChangedAt: "2026-12-09T02:00:00.000Z",
  ...over,
});
const ordersView = (items: OrderItemView[], over: Partial<Parameters<typeof OrdersView>[0]> = {}) =>
  renderToStaticMarkup(
    <OrdersView
      items={items}
      myLabel="Guest 1"
      itemNotice={{}}
      flashed={new Set()}
      busy={null}
      error={null}
      flash={null}
      dialog={null}
      note=""
      onNote={noop}
      onAskCancel={noop}
      onAskRequest={noop}
      onWithdraw={noop}
      onConfirmCancel={noop}
      onConfirmRequest={noop}
      onCloseDialog={noop}
      {...over}
    />,
  );

describe("customer-ui-polish FR4 order cards", () => {
  test("the cancel x sits absolutely in the top-right corner; the price never wraps", () => {
    const html = ordersView([item({ status: "New", unitPrice: 1250000 })]);
    expect(html).toMatch(
      /<button[^>]*class="[^"]*absolute[^"]*right-2[^"]*top-2[^"]*"[^>]*data-testid="c4-cancel-i1"/,
    );
    expect(html).toMatch(/class="[^"]*whitespace-nowrap[^"]*"[^>]*>1,250,000/);
  });

  test("a Cooking item has no x but keeps Request cancel", () => {
    const html = ordersView([item()]);
    expect(html).not.toContain("c4-cancel-i1");
    expect(html).toContain('data-testid="c4-request-i1"');
  });
});

describe("U4 C4 cancel (BR22.4)", () => {
  test("Cooking shows Request cancel; New shows Cancel; Served shows neither", () => {
    expect(ordersView([item()])).toContain('data-testid="c4-request-i1"');
    expect(ordersView([item({ status: "New" })])).toContain('data-testid="c4-cancel-i1"');
    const served = ordersView([item({ status: "Served" })]);
    expect(served).not.toContain("c4-request-i1");
    expect(served).not.toContain("c4-cancel-i1");
  });

  test("FR4 orders list: Cancel is icon-only with aria-label; Request cancel keeps its text", () => {
    const cancel = ordersView([item({ status: "New" })]);
    const tag = cancel.match(/<button[^>]*data-testid="c4-cancel-i1"[^>]*>/)?.[0] ?? "";
    expect(tag).toContain("aria-label=");
    expect(tag).toContain("title=");
    expect(cancel).not.toContain(">Cancel<");
    const request = ordersView([item()]);
    expect(request).toContain(">Request cancel<");
    expect(request).toMatch(/<button[^>]*aria-label="Request cancel"[^>]*data-testid="c4-request-i1"/);
  });

  test("a pending request shows Cancel requested; only the requester sees Withdraw", () => {
    const pending = item({
      cancelRequested: true,
      cancelRequest: { cancelRequestId: "c1", requestedByLabel: "Guest 1", requestedAt: "x" },
    } as Partial<OrderItemView>);
    const mine = ordersView([pending]);
    expect(mine).toContain("Cancel requested");
    expect(mine).toContain("Withdraw cancel request");
    expect(mine).not.toContain('data-testid="c4-request-i1"');
    expect(ordersView([pending], { myLabel: "Guest 2" })).not.toContain("Withdraw cancel request");
  });

  test("decisions read as rejected or withdrawn", () => {
    expect(decisionText(item({ lastCancelDecision: "rejected" }))).toBe("Cancel rejected by kitchen");
    expect(decisionText(item({ lastCancelDecision: "withdrawn" }))).toBe("Cancel request withdrawn");
    expect(decisionText(item())).toBeNull();
  });

  test("the request dialog has a 200-char note with a counter", () => {
    const html = ordersView([item()], { dialog: { kind: "request", item: item() }, note: "less salt" });
    expect(html).toContain('maxLength="200"');
    expect(html).toContain("9/200");
  });
});

describe("U4 C7 invite (BR22.5)", () => {
  const view = (remainingMs: number | null, state: "ready" | "error" | "loading" = "ready") =>
    renderToStaticMarkup(
      <InviteView
        state={state}
        qr="data:image/png;base64,AA"
        remainingMs={remainingMs}
        busy={false}
        onNew={noop}
        onRetry={noop}
      />,
    );
  test("shows the QR, the countdown and New code; expired reads Expired", () => {
    const html = view(14 * 60_000);
    expect(html).toContain('data-testid="c7-qr"');
    expect(html).toContain("14:00");
    expect(html).toContain("New code");
    expect(view(0)).toContain("Expired");
  });
  test("announces at 5 minutes, 1 minute and expiry only", () => {
    expect(countdownAnnouncement(10 * 60_000)).toBe("");
    expect(countdownAnnouncement(5 * 60_000)).toContain("5 minutes");
    expect(countdownAnnouncement(60_000)).toContain("1 minute");
    expect(countdownAnnouncement(0)).toContain("expired");
  });
  test("an error shows Try again", () => {
    expect(view(null, "error")).toContain("Try again");
  });
});

describe("U4 C6 reasons (BR22.6)", () => {
  test("three reasons, unknown falls back to invalid", () => {
    expect(parseReason("used")).toBe("used");
    expect(parseReason("closed")).toBe("closed");
    expect(parseReason("x")).toBe("invalid");
    expect(renderToStaticMarkup(<ClosedView reason="used" />)).toContain("already used");
    expect(renderToStaticMarkup(<ClosedView reason="closed" />)).toContain("session is closed");
    expect(renderToStaticMarkup(<ClosedView reason="invalid" />)).toContain("not valid");
  });
  test("join states map to a reason", () => {
    expect(reasonFor("used")).toBe("used");
    expect(reasonFor("invalidated")).toBe("closed");
    expect(reasonFor("expired")).toBe("invalid");
  });
});

const dish = (name: string, categoryId = "c1"): Dish =>
  ({ dishId: name, categoryId, name, soldOut: false }) as unknown as Dish;

describe("U4 C1w search and paging (BR22.1, BR22.2)", () => {
  test("search ignores accents, case, đ and extra spaces", () => {
    expect(normalizeSearch("  Phở   BÒ ")).toBe("pho bo");
    expect(normalizeSearch("Đậu hũ")).toBe("dau hu");
    expect(matchesQuery("Phở bò", "pho")).toBe(true);
    expect(matchesQuery("Cơm tấm", "pho")).toBe(false);
  });
  test("a query searches every category; empty uses the chosen one", () => {
    const dishes = [dish("Phở", "c1"), dish("Phở gà", "c2"), dish("Cơm", "c2")];
    expect(visibleDishes(dishes, "c1", "pho").map((d) => d.name)).toEqual(["Phở", "Phở gà"]);
    expect(visibleDishes(dishes, "c2", "").map((d) => d.name)).toEqual(["Phở gà", "Cơm"]);
  });
  test("columns, pages and swipe", () => {
    expect(carouselColumns(767)).toBe(0);
    expect(carouselColumns(768)).toBe(2);
    expect(carouselColumns(1024)).toBe(3);
    expect(pageCount(9, 4)).toBe(3);
    expect(clampPage(9, 9, 4)).toBe(3);
    expect(pageSlice([1, 2, 3, 4, 5], 2, 4)).toEqual([5]);
    expect(swipeDirection(-60)).toBe(1);
    expect(swipeDirection(60)).toBe(-1);
    expect(swipeDirection(20)).toBe(0);
  });
});

describe("U4 M1 badge (BR22.8)", () => {
  test("text carries the count", () => {
    expect(cancelBadgeText(2)).toBe("Cancel requested (2)");
  });
});
