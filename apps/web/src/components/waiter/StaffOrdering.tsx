import type { SessionChannelState, SessionSummary } from "@app/contracts";
import { Banner, Button } from "@app/ui";
import { useEffect, useState } from "react";
import { GuestContext } from "../../lib/guest.ts";
import { useLiveMenu } from "../../lib/menu-view.ts";
import { type OrderingFor, orderingForOf, stillOpen } from "../../lib/ordering-for.ts";
import { useRealtime } from "../../realtime/use-realtime.ts";
import { CartPanel } from "../cart-panel.tsx";
import { ConnectionBanner } from "../connection-banner.tsx";
import { MenuScreen } from "../menu-screen.tsx";
import { ClosedNotice, OrderingForBar, SessionPickerDialog } from "./OrderingForBar.tsx";

/** The staff cart; it sits inside the guest context, so the menu hook can run here (U7: names the suggested dishes). */
function StaffCart(props: { onSessionClosed: () => void; onSent: () => void }) {
  const menu = useLiveMenu();
  return <CartPanel {...props} {...(menu.data ? { menuDishes: menu.data.dishes } : {})} />;
}

export interface StaffOrderingProps {
  value: OrderingFor;
  sessions: SessionSummary[] | null;
  onChange: (next: OrderingFor) => void;
  onExit: () => void;
}

/**
 * "Order for guest" (BR26.9): C1 (menu) and C3 (cart) in staff mode. The session's live state feeds the same guest
 * context the guest screens read, so the menu, the cart and the history are the screens guests already use; the staff
 * cookie authorises the same session routes. Everything added goes to the session shown in the bar.
 */
export function StaffOrdering({ value, sessions, onChange, onExit }: StaffOrderingProps) {
  const { model, status, stopReason } = useRealtime([`session:${value.sessionId}`]);
  const [view, setView] = useState<"menu" | "cart">("menu");
  const [picking, setPicking] = useState(false);
  const [closed, setClosed] = useState(false);
  const [sent, setSent] = useState(false);
  const state = model.channels[`session:${value.sessionId}`]?.state as SessionChannelState | undefined;
  const open =
    stillOpen(value, sessions) &&
    !closed &&
    stopReason !== "session-closed" &&
    state?.session.status !== "closed";

  // A session picked with [Change] starts open again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the session id changes.
  useEffect(() => {
    setClosed(false);
    setView("menu");
  }, [value.sessionId]);

  if (!open) return <ClosedNotice onBack={onExit} />;

  const lines = state?.cart.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const closeNow = () => setClosed(true);
  return (
    <GuestContext
      value={{
        sessionId: value.sessionId,
        label: value.label,
        deviceLabel: null,
        state,
        status,
        availability: model.availability ?? {},
        loads: model.loads ?? 0,
      }}
    >
      <OrderingForBar value={value} onChange={() => setPicking(true)} onExit={onExit} />
      <div className="mx-auto max-w-6xl px-4 pt-2">
        <ConnectionBanner status={status} />
        {sent ? <Banner data-testid="ordering-sent">Order sent to the kitchen.</Banner> : null}
      </div>
      <nav aria-label="Ordering" className="mx-auto flex max-w-6xl gap-2 px-4 pt-2">
        <Button
          variant={view === "menu" ? "default" : "outline"}
          onClick={() => setView("menu")}
          data-testid="ordering-tab-menu"
        >
          Menu
        </Button>
        <Button
          variant={view === "cart" ? "default" : "outline"}
          onClick={() => setView("cart")}
          data-testid="ordering-tab-cart"
        >
          Cart ({lines})
        </Button>
      </nav>
      {view === "menu" ? (
        <MenuScreen
          staff={{
            onViewCart: () => setView("cart"),
            onSessionClosed: closeNow,
            onSent: () => {
              setSent(true);
              setView("menu");
            },
          }}
        />
      ) : (
        <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
          <h1 className="text-2xl font-bold">Cart</h1>
          <StaffCart
            onSessionClosed={closeNow}
            onSent={() => {
              setSent(true);
              setView("menu");
            }}
          />
        </main>
      )}
      {picking ? (
        <SessionPickerDialog
          sessions={sessions ?? []}
          currentId={value.sessionId}
          onPick={(summary) => {
            setPicking(false);
            setSent(false);
            onChange(orderingForOf(summary));
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </GuestContext>
  );
}
