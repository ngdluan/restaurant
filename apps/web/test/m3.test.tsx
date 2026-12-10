import { describe, expect, test } from "bun:test";
import type { CheckoutPreview, OrderItemView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { CheckoutView, type CheckoutViewProps } from "../src/components/checkout/CheckoutView.tsx";
import { ConfirmCheckoutDialog } from "../src/components/checkout/ConfirmCheckoutDialog.tsx";
import { ApiError } from "../src/lib/api.ts";
import {
  allChosen,
  buildBody,
  checkoutTotal,
  hasWait,
  noticeForError,
  reconcileChoices,
  unservedOf,
} from "../src/lib/checkout.ts";

const noop = () => {};
const item = (
  id: string,
  status: OrderItemView["status"],
  price: number,
  over: Partial<OrderItemView> = {},
) =>
  ({
    orderItemId: id,
    orderId: "o1",
    sessionId: "s1",
    dishName: `Dish ${id}`,
    unitPrice: price,
    quantity: 1,
    note: "",
    status,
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
  }) as OrderItemView;

const previewOf = (items: OrderItemView[], over: Partial<CheckoutPreview> = {}): CheckoutPreview => ({
  session: {
    sessionId: "s1",
    tableId: "t1",
    label: "1-A",
    status: "open",
    openedAt: "2026-12-09T02:00:00.000Z",
  } as CheckoutPreview["session"],
  items,
  total: items.filter((i) => i.status !== "Cancelled").reduce((s, i) => s + i.unitPrice * i.quantity, 0),
  fingerprint: "fp1",
  canConfirm: true,
  blockedReason: null,
  unservedItemIds: unservedOf(items).map((i) => i.orderItemId),
  ...over,
});

const view = (p: Partial<CheckoutViewProps> & { preview: CheckoutPreview | null }) =>
  renderToStaticMarkup(
    <CheckoutView
      loading={false}
      loadError={null}
      step={1}
      choices={{}}
      servedJustNow={new Set()}
      status="idle"
      busy={false}
      notice={null}
      result={null}
      dialogOpen={false}
      canConfirm
      onChoice={noop}
      onStep={noop}
      onKeepOpen={noop}
      onAskConfirm={noop}
      onConfirm={noop}
      onCloseDialog={noop}
      {...p}
    />,
  );

/** The opening tag of an element by test id, without its class list (Tailwind's `disabled:` classes are not the attribute). */
const tag = (html: string, testid: string) =>
  (html.match(new RegExp(`<[a-z]+[^>]*data-testid="${testid}"[^>]*>`))?.[0] ?? "").replace(
    /class="[^"]*"/,
    "",
  );

const served = item("a", "Served", 65000);
const cooking = item("b", "Cooking", 10000);
const fresh = item("c", "New", 40000);

describe("U6 checkout helpers", () => {
  test("BR38.3 checkoutTotal leaves out Cancelled items and items chosen Cancel; Take away and Wait still count", () => {
    const items = [served, cooking, fresh, item("d", "Cancelled", 99000)];
    expect(checkoutTotal(items, {})).toBe(115000);
    expect(checkoutTotal(items, { b: "takeAway", c: "cancel" })).toBe(75000);
    expect(checkoutTotal(items, { b: "wait", c: "cancel" })).toBe(75000);
    expect(checkoutTotal(items, { b: "cancel", c: "cancel" })).toBe(65000);
    expect(checkoutTotal([], {})).toBe(0);
  });

  test("BR44.2 reconcileChoices keeps choices of items still unserved and drops the ones that were served", () => {
    const next = [served, item("b", "Served", 10000), fresh, item("e", "New", 20000)];
    const { choices, dropped } = reconcileChoices({ b: "takeAway", c: "cancel" }, next);
    expect(choices).toEqual({ c: "cancel" });
    expect(dropped).toEqual(["b"]);
    expect(choices.e).toBeUndefined(); // BR38.2: a new unserved item never gets a default
  });

  test("BR44.3 buildBody sends fingerprint, the total the manager saw and only takeAway and cancel", () => {
    const p = previewOf([served, cooking, fresh]);
    expect(buildBody(p, { b: "takeAway", c: "cancel" })).toEqual({
      fingerprint: "fp1",
      expectedTotal: 75000,
      decisions: [
        { orderItemId: "b", choice: "takeAway" },
        { orderItemId: "c", choice: "cancel" },
      ],
    });
    expect(buildBody(p, { b: "wait", c: "cancel" }).decisions).toEqual([
      { orderItemId: "c", choice: "cancel" },
    ]);
    const none = buildBody(previewOf([served]), {});
    expect(none).toEqual({ fingerprint: "fp1", expectedTotal: 65000 });
    expect("decisions" in none).toBe(false);
  });

  test("BR38.2 allChosen needs every unserved item decided; hasWait sees a single Wait", () => {
    const items = [served, cooking, fresh];
    expect(allChosen(items, {})).toBe(false);
    expect(allChosen(items, { b: "takeAway" })).toBe(false);
    expect(allChosen(items, { b: "takeAway", c: "cancel" })).toBe(true);
    expect(allChosen([served], {})).toBe(true);
    expect(hasWait(items, { b: "takeAway", c: "wait" })).toBe(true);
    expect(hasWait(items, { b: "takeAway", c: "cancel" })).toBe(false);
  });

  test("BR44.3 noticeForError: ORDER_CHANGED is a warning with the contract text; others are errors", () => {
    expect(noticeForError(new ApiError(409, "ORDER_CHANGED", "Order changed, please review"))).toEqual({
      tone: "warning",
      text: "Order changed, please review",
    });
    expect(
      noticeForError(new ApiError(500, "CHECKOUT_FAILED", "Checkout failed. Nothing was changed.")),
    ).toEqual({
      tone: "error",
      text: "Checkout failed. Nothing was changed.",
    });
    expect(
      noticeForError(new ApiError(422, "CHECKOUT_WAIT", "Checkout cancelled. Some items are set to Wait."))
        .tone,
    ).toBe("error");
  });
});

describe("U6 M3 view", () => {
  test("AC6.1.1 step 1 with everything served: items, total, cash at counter, no warning, Confirm enabled", () => {
    const html = view({ preview: previewOf([served, item("z", "Served", 115000)]) });
    expect(html).toContain('data-testid="m3-items"');
    expect(html).toContain("Step 1 of 1");
    expect(tag(html, "m3-total")).not.toBe("");
    expect(html).toContain("180,000 ₫");
    expect(html).toContain("Payment: Cash at counter");
    expect(html).not.toContain('data-testid="m3-blocked"');
    expect(html).not.toContain('data-testid="m3-next"');
    expect(tag(html, "m3-confirm")).not.toContain("disabled");
    expect(html).toContain("Confirm checkout");
  });

  test("AC6.1.4 a session without orders says so, shows 0 and can be confirmed", () => {
    const html = view({ preview: previewOf([]) });
    expect(html).toContain("No orders in this session.");
    expect(html).toContain("0 ₫");
    expect(tag(html, "m3-confirm")).not.toContain("disabled");
  });

  test("AC6.2.1 step 1 with unserved items: a warning with the count and Next, and no Confirm yet", () => {
    const html = view({ preview: previewOf([served, cooking, fresh]) });
    expect(html).toContain("2 items are not served yet");
    expect(html).toContain("Step 1 of 2");
    expect(html).toContain('data-testid="m3-next"');
    expect(html).toContain("Next: choose");
    expect(html).not.toContain('data-testid="m3-confirm"');
    expect(html).toContain("115,000 ₫");
  });

  test("BR38.2 step 2: a radiogroup per item, nothing pre-selected, Confirm disabled with a hint, 44 px options", () => {
    const html = view({ preview: previewOf([served, cooking, fresh]), step: 2 });
    expect(html).toContain("Step 2 of 2");
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Choice for Dish b"');
    expect(html).toContain('aria-label="Choice for Dish c"');
    for (const id of ["b", "c"])
      for (const c of ["takeAway", "cancel", "wait"]) {
        const radio = tag(html, `m3-choice-${id}-${c}`);
        expect(radio).toContain('type="radio"');
        expect(radio).not.toContain("checked");
      }
    expect(html).toContain("min-h-11");
    expect(tag(html, "m3-confirm")).toContain("disabled");
    expect(html).toContain("Choose Take away, Cancel or Wait for every item to continue.");
  });

  test("BR38.3 step 2 with every choice made: Confirm enabled and the total follows the Cancel choice", () => {
    const html = view({
      preview: previewOf([served, cooking, fresh]),
      step: 2,
      choices: { b: "takeAway", c: "cancel" },
    });
    expect(tag(html, "m3-choice-b-takeAway")).toContain("checked");
    expect(tag(html, "m3-choice-c-cancel")).toContain("checked");
    expect(tag(html, "m3-confirm")).not.toContain("disabled");
    expect(html).toContain("75,000 ₫");
    expect(html).not.toContain("115,000 ₫</span>"); // the bill total is not shown as the total any more
  });

  test("BR40.4 with a Wait choice the main button is Keep session open and Confirm is gone", () => {
    const html = view({
      preview: previewOf([served, cooking, fresh]),
      step: 2,
      choices: { b: "wait", c: "cancel" },
    });
    expect(html).toContain('data-testid="m3-keep-open"');
    expect(html).toContain("Keep session open");
    expect(html).not.toContain('data-testid="m3-confirm"');
  });

  test("BR39.1 a role that may not confirm sees Confirm disabled even with every choice made", () => {
    const html = view({
      preview: previewOf([served, cooking]),
      step: 2,
      choices: { b: "takeAway" },
      canConfirm: false,
    });
    expect(tag(html, "m3-confirm")).toContain("disabled");
  });

  test("BR44.2 a served-just-now tag, TAKE AWAY next to the status, and a note when the order changed", () => {
    const html = view({
      preview: previewOf([served, item("b", "Served", 10000), item("e", "New", 20000)]),
      step: 2,
      choices: {},
      servedJustNow: new Set(["b"]),
      notice: { tone: "warning", text: "Order changed, please review" },
    });
    expect(html).toContain("Served just now");
    expect(html).toContain("Order changed, please review");
    const withTake = view({
      preview: previewOf([served, cooking, fresh]),
      step: 2,
      choices: { b: "takeAway", c: "cancel" },
    });
    expect(withTake).toContain("TAKE AWAY");
    expect(withTake).toContain("line-through"); // the item chosen Cancel is struck through
  });

  test("BR44.3 a failed checkout shows the fixed sentence in an alert and Confirm stays usable", () => {
    const html = view({
      preview: previewOf([served]),
      notice: { tone: "error", text: "Checkout failed. Nothing was changed." },
    });
    expect(tag(html, "m3-error")).toContain('role="alert"');
    expect(html).toContain("Checkout failed. Nothing was changed.");
    expect(tag(html, "m3-confirm")).not.toContain("disabled");
  });

  test("BR44.3 the confirmation dialog names the session and the total; success shows the toast text", () => {
    const dialog = renderToStaticMarkup(
      <ConfirmCheckoutDialog label="A" total={275000} busy={false} onConfirm={noop} onClose={noop} />,
    );
    expect(dialog).toContain("Close Session A and record 275,000 ₫ (cash)?");
    expect(dialog).toContain('data-testid="m3-dialog-confirm"');
    const busy = renderToStaticMarkup(
      <ConfirmCheckoutDialog label="A" total={1} busy onConfirm={noop} onClose={noop} />,
    );
    expect(tag(busy, "m3-dialog-confirm")).toContain("disabled");
    const done = view({
      preview: previewOf([served]),
      status: "done",
      result: { checkoutId: "c1", total: 75000, paymentMethod: "Cash at counter" },
    });
    expect(done).toContain("Session 1-A closed · 75,000 ₫");
    expect(done).not.toContain('data-testid="m3-confirm"');
    const open = view({ preview: previewOf([served]), dialogOpen: true });
    expect(open).toContain('data-testid="m3-dialog"');
  });

  test("BR44.2 a session closed elsewhere is read only: Checked out, no buttons", () => {
    const html = view({
      preview: previewOf([served], { canConfirm: false, blockedReason: "This session is closed" }),
      status: "closedElsewhere",
    });
    expect(html).toContain("Checked out");
    expect(html).toContain("This session is closed");
    expect(html).not.toContain("<button");
  });

  test("loading and load errors have their own text", () => {
    expect(view({ preview: null, loading: true })).toContain("Loading...");
    expect(view({ preview: null, loading: false, loadError: "Not found" })).toContain("Not found");
  });
});
