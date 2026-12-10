import type { Cart, CartLine, Dish } from "@app/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { ApiError, api, errorText } from "../lib/api.ts";
import { setFlash } from "../lib/flash.ts";
import { useGuest } from "../lib/guest.ts";
import { newKey, useFlash } from "../lib/hooks.ts";
import { dishesFor, useTogether } from "../lib/recommendations.ts";
import { CartView } from "./cart-view.tsx";
import { TogetherBlock } from "./suggestions.tsx";

/** What the stream says about each dish: a hidden or sold-out dish cannot be ordered (client-side early mark). */
function unavailableFrom(
  cart: Cart | undefined,
  availability: Record<string, { soldOut: boolean; hidden: boolean }>,
  fromServer: ReadonlySet<string>,
): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const line of cart?.lines ?? []) {
    const flags = availability[line.dishId];
    if (flags && (flags.soldOut || flags.hidden)) ids.add(line.dishId);
    else if (fromServer.has(line.dishId) && !flags) ids.add(line.dishId);
  }
  return ids;
}

/**
 * C3 behaviour (BR22.3), shared by the C3 screen and the right column of C1w: edit, remove, the frozen-version
 * confirm box, CART_CHANGED / DISH_UNAVAILABLE / CART_LINE_REMOVED / SESSION_CLOSED handling.
 */
export function CartPanel({
  onSent,
  onSessionClosed,
  menuDishes,
}: {
  onSent?: () => void;
  /** Staff ordering (U5, BR26.9): tell the person in place instead of going to C6, which is for guests. */
  onSessionClosed?: () => void;
  /** U7: the menu the screen already loaded; the suggestion block names its dishes from it (none: no block). */
  menuDishes?: Dish[];
}) {
  const guest = useGuest();
  const navigate = useNavigate();
  // A cart that came back inside an error is newer than the stream's copy when its version is higher.
  const [local, setLocal] = useState<Cart | null>(null);
  const streamCart = guest.state?.cart;
  const cart = local && (!streamCart || local.version > streamCart.version) ? local : streamCart;
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [notices, setNotices] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState<{ count: number; version: number } | null>(null);
  const [removing, setRemoving] = useState<CartLine | null>(null);
  const [serverUnavailable, setServerUnavailable] = useState<ReadonlySet<string>>(new Set());
  // A key per confirmed send; kept ONLY after a network failure so a resend cannot make a second order (BR20.3).
  const sendKey = useRef<string | null>(null);
  const flashed = useFlash(
    cart?.lines.map((l) => ({ id: l.cartLineId, sig: `${l.quantity}|${l.note}` })) ?? [],
  );
  const unavailable = useMemo(
    () => unavailableFrom(cart, guest.availability, serverUnavailable),
    [cart, guest.availability, serverUnavailable],
  );
  const base = `/sessions/${guest.sessionId}/cart/lines`;
  const [addingSuggested, setAddingSuggested] = useState<string | null>(null);
  const [addedNote, setAddedNote] = useState<string | null>(null);
  const together = useTogether(guest.sessionId, cart?.version, (cart?.lines.length ?? 0) > 0);
  const togetherDishes = dishesFor(menuDishes, together?.dishIds ?? []);

  function handle(e: unknown, line?: CartLine): void {
    if (e instanceof ApiError) {
      if (e.code === "SESSION_CLOSED") {
        if (onSessionClosed) onSessionClosed();
        else void navigate({ to: "/c6", search: { reason: "closed" } });
        return;
      }
      const details = e.details as { cart?: Cart; dishIds?: string[] } | undefined;
      if (e.code === "CART_LINE_REMOVED") {
        if (details?.cart) setLocal(details.cart);
        if (line) setNotices((n) => ({ ...n, [line.cartLineId]: "This item was removed by another device" }));
        return;
      }
      if (e.code === "CART_CHANGED") {
        if (details?.cart) setLocal(details.cart);
        setConfirming(null);
        setWarning("Cart changed, please review");
        return;
      }
      if (e.code === "DISH_UNAVAILABLE") {
        setConfirming(null);
        setServerUnavailable(new Set(details?.dishIds ?? []));
        return;
      }
    }
    setError(errorText(e));
  }

  async function change(line: CartLine, patch: { quantity?: number; note?: string }) {
    setError(null);
    setWarning(null);
    try {
      await api("PATCH", `${base}/${line.cartLineId}`, { body: patch });
    } catch (e) {
      handle(e, line);
    }
  }

  async function remove(line: CartLine) {
    setError(null);
    setRemoving(null);
    try {
      await api("DELETE", `${base}/${line.cartLineId}`);
    } catch (e) {
      handle(e, line);
    }
  }

  /** BR29.2: Add on a suggestion is the ordinary add-to-cart call; its errors read as on the other cart buttons. */
  async function addSuggested(dish: Dish) {
    setAddingSuggested(dish.dishId);
    setError(null);
    setWarning(null);
    setAddedNote(null);
    try {
      await api("POST", base, { body: { dishId: dish.dishId, quantity: 1 } });
      setAddedNote(`Added ${dish.name} to the cart`);
    } catch (e) {
      handle(e);
    } finally {
      setAddingSuggested(null);
    }
  }

  async function removeUnavailable() {
    for (const line of cart?.lines.filter((l) => unavailable.has(l.dishId)) ?? []) await remove(line);
    setServerUnavailable(new Set());
  }

  function askSend() {
    if (!cart) return;
    setWarning(null);
    // The box freezes the version and the count it shows; Send sends THAT version (AC3.3.5).
    setConfirming({ count: cart.lines.reduce((n, l) => n + l.quantity, 0), version: cart.version });
  }

  async function confirmSend() {
    if (!confirming) return;
    sendKey.current ??= newKey();
    setSending(true);
    setError(null);
    try {
      await api("POST", `/sessions/${guest.sessionId}/orders`, {
        body: { cartVersion: confirming.version },
        key: sendKey.current,
      });
      sendKey.current = null;
      setConfirming(null);
      setFlash("Order sent");
      if (onSent) onSent();
      else await navigate({ to: "/c4" });
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "NETWORK")) sendKey.current = null;
      handle(e);
    } finally {
      setSending(false);
    }
  }

  return (
    <CartView
      cart={cart}
      myLabel={guest.deviceLabel}
      unavailable={unavailable}
      lineNotice={notices}
      flashed={flashed}
      error={error}
      warning={warning}
      sending={sending}
      confirming={confirming}
      removing={removing}
      onMinus={(line) =>
        line.quantity <= 1 ? setRemoving(line) : void change(line, { quantity: line.quantity - 1 })
      }
      onPlus={(line) => void change(line, { quantity: line.quantity + 1 })}
      onNote={(line, note) => void change(line, { note })}
      onRemove={(line) => void remove(line)}
      onRemoveUnavailable={() => void removeUnavailable()}
      onAskSend={askSend}
      onConfirmSend={() => void confirmSend()}
      onCloseConfirm={() => setConfirming(null)}
      onConfirmRemove={() => removing && void remove(removing)}
      onCloseRemove={() => setRemoving(null)}
      suggestions={
        <>
          {together && togetherDishes.length > 0 ? (
            <TogetherBlock
              source={together.source}
              dishes={togetherDishes}
              addingId={addingSuggested}
              onAdd={(d) => void addSuggested(d)}
            />
          ) : null}
          {addedNote ? (
            <p className="text-sm font-semibold" role="status" data-testid="c3-added-note">
              {addedNote}
            </p>
          ) : null}
        </>
      }
    />
  );
}
