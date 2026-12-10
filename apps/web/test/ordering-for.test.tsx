import { describe, expect, test } from "bun:test";
import type { SessionSummary } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ClosedNotice,
  OrderingForBar,
  SessionPickerDialog,
} from "../src/components/waiter/OrderingForBar.tsx";
import {
  clearOrderingFor,
  loadOrderingFor,
  orderingBarText,
  orderingForOf,
  saveOrderingFor,
  stillOpen,
} from "../src/lib/ordering-for.ts";

const noop = () => {};
const summary = (id: string, label: string, table: string): SessionSummary => ({
  session: { sessionId: id, tableId: `t-${id}`, label, status: "open", openedAt: "2026-12-09T03:00:00.000Z" },
  tableName: table,
  itemCounts: { New: 0, Cooking: 0, Ready: 0, Served: 0 },
  pendingCancelRequests: 0,
});
function fakeStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("U5 ordering for a guest (BR26.9)", () => {
  test("AC5.1.1 the bar names the table and session and has [Change] and a way back to W1", () => {
    const value = orderingForOf(summary("s1", "1-B", "1"));
    const html = renderToStaticMarkup(<OrderingForBar value={value} onChange={noop} onExit={noop} />);
    expect(html).toContain("Ordering for Table 1 - 1-B");
    expect(html).toContain('data-testid="ordering-for-change"');
    expect(html).toContain("Back to W1");
    expect(orderingBarText(value)).toBe("Ordering for Table 1 - 1-B");
  });

  test("AC5.1.3 [Change] lists the open sessions and marks the current one; the next pick is another session", () => {
    const sessions = [summary("s1", "1-B", "1"), summary("s3", "3-A", "3")];
    const html = renderToStaticMarkup(
      <SessionPickerDialog sessions={sessions} currentId="s1" onPick={noop} onClose={noop} />,
    );
    expect(html).toContain("Table 1 - 1-B");
    expect(html).toContain("Table 3 - 3-A");
    expect(orderingForOf(sessions[1] as SessionSummary)).toEqual({
      sessionId: "s3",
      label: "3-A",
      tableName: "3",
    });
    expect(
      renderToStaticMarkup(<SessionPickerDialog sessions={[]} currentId="" onPick={noop} onClose={noop} />),
    ).toContain("No open sessions.");
  });

  test("AC5.1.4 a closed session shows 'This session is closed' with a way back to W1, not C6", () => {
    const html = renderToStaticMarkup(<ClosedNotice onBack={noop} />);
    expect(html).toContain("This session is closed");
    expect(html).toContain("Back to W1");
    expect(html).not.toContain("/c6");
  });

  test("OrderingFor is kept in the tab's own storage and cleared when ordering stops", () => {
    const store = fakeStore();
    const value = orderingForOf(summary("s1", "1-B", "1"));
    expect(loadOrderingFor(store)).toBeNull();
    saveOrderingFor(value, store);
    expect(loadOrderingFor(store)).toEqual(value);
    clearOrderingFor(store);
    expect(loadOrderingFor(store)).toBeNull();
  });

  test("a damaged stored value is ignored instead of breaking W1", () => {
    const store = fakeStore();
    store.setItem("ordering.for", "{not json");
    expect(loadOrderingFor(store)).toBeNull();
    store.setItem("ordering.for", JSON.stringify({ sessionId: 1 }));
    expect(loadOrderingFor(store)).toBeNull();
  });

  test("it stops being valid when the session leaves the open list; an unloaded list does not end it", () => {
    const value = orderingForOf(summary("s1", "1-B", "1"));
    expect(stillOpen(value, null)).toBe(true);
    expect(stillOpen(value, [summary("s1", "1-B", "1")])).toBe(true);
    expect(stillOpen(value, [summary("s2", "2-A", "2")])).toBe(false);
  });

  test("the stored value holds labels only, never a person or a token (it is not an identity)", () => {
    const store = fakeStore();
    saveOrderingFor(orderingForOf(summary("s1", "1-B", "1")), store);
    expect(Object.keys(JSON.parse(store.getItem("ordering.for") ?? "{}")).sort()).toEqual([
      "label",
      "sessionId",
      "tableName",
    ]);
  });
});
