import type { CancelRequestResult, OrderItemView, WithdrawResult } from "@app/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ApiError, api, errorText } from "../lib/api.ts";
import { takeFlash } from "../lib/flash.ts";
import { useGuest } from "../lib/guest.ts";
import { useFlash } from "../lib/hooks.ts";
import { newerItem } from "../realtime/merge.ts";
import { OrdersView } from "./orders-view.tsx";

/**
 * C4 behaviour (BR22.4), shared by the C4 screen and the History column of C1w: cancel a New item, request a
 * cancel on a Cooking/Ready one (with a note), withdraw it, and redraw an item from `details.item` of a 409.
 */
export function OrdersPanel({ onSessionClosed }: { onSessionClosed?: () => void } = {}) {
  const guest = useGuest();
  const navigate = useNavigate();
  // Items that came back inside an error or a result; they win over the stream's copy only when newer (BR22.7).
  const [overrides, setOverrides] = useState<Record<string, OrderItemView>>({});
  const [notices, setNotices] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ kind: "cancel" | "request"; item: OrderItemView } | null>(null);
  const [note, setNote] = useState("");
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => setFlash(takeFlash()), []);

  const items =
    guest.state?.items.map((item) => {
      const o = overrides[item.orderItemId];
      return o ? newerItem(item, o) : item;
    }) ?? null;
  const flashed = useFlash(
    items?.map((i) => ({ id: i.orderItemId, sig: `${i.status}|${i.version}|${i.cancelRevision ?? 0}` })) ??
      [],
  );

  function adopt(item: OrderItemView | undefined) {
    if (item) setOverrides((o) => ({ ...o, [item.orderItemId]: item }));
  }

  function fail(e: unknown, item: OrderItemView) {
    if (e instanceof ApiError) {
      if (e.code === "SESSION_CLOSED") {
        if (onSessionClosed) onSessionClosed();
        else void navigate({ to: "/c6", search: { reason: "closed" } });
        return;
      }
      const details = e.details as { item?: OrderItemView } | undefined;
      if (["STATUS_CONFLICT", "CANCEL_ALREADY_REQUESTED", "CANCEL_REQUEST_CLOSED"].includes(e.code)) {
        adopt(details?.item);
        setNotices((n) => ({ ...n, [item.orderItemId]: e.message }));
        return;
      }
    }
    setError(errorText(e));
  }

  async function run(item: OrderItemView, action: () => Promise<void>) {
    setBusy(item.orderItemId);
    setError(null);
    setNotices((n) => ({ ...n, [item.orderItemId]: "" }));
    try {
      await action();
    } catch (e) {
      fail(e, item);
    } finally {
      setBusy(null);
      setDialog(null);
      setNote("");
    }
  }

  const cancel = (item: OrderItemView) =>
    run(item, async () => {
      adopt(
        await api<OrderItemView>("POST", `/items/${item.orderItemId}/cancel`, {
          body: { expectedStatus: "New", version: item.version },
        }),
      );
    });

  const request = (item: OrderItemView) =>
    run(item, async () => {
      await api<CancelRequestResult>("POST", `/items/${item.orderItemId}/cancel-requests`, {
        body: {
          expectedStatus: item.status,
          version: item.version,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
    });

  const withdraw = (item: OrderItemView) =>
    run(item, async () => {
      const id = item.cancelRequest?.cancelRequestId;
      if (!id) return;
      adopt((await api<WithdrawResult>("POST", `/cancel-requests/${id}/withdraw`, { body: {} })).item);
    });

  return (
    <OrdersView
      items={items}
      myLabel={guest.deviceLabel}
      itemNotice={notices}
      flashed={flashed}
      busy={busy}
      error={error}
      flash={flash}
      dialog={dialog}
      note={note}
      onNote={setNote}
      onAskCancel={(item) => setDialog({ kind: "cancel", item })}
      onAskRequest={(item) => {
        setNote("");
        setDialog({ kind: "request", item });
      }}
      onWithdraw={(item) => void withdraw(item)}
      onConfirmCancel={() => dialog && void cancel(dialog.item)}
      onConfirmRequest={() => dialog && void request(dialog.item)}
      onCloseDialog={() => setDialog(null)}
    />
  );
}
