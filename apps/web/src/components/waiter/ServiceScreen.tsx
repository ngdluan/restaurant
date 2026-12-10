import type {
  CancelRequestResult,
  OrderItemView,
  SessionChannelState,
  SessionSummary,
  StaffChannelState,
  WithdrawResult,
} from "@app/contracts";
import { Button } from "@app/ui";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { api } from "../../lib/api.ts";
import {
  actionError,
  INITIAL_ACTIONS,
  type ItemMessage,
  itemActionReducer,
  MESSAGE_MS,
} from "../../lib/kitchen.ts";
import { useCanOperate } from "../../lib/kitchen-access.ts";
import {
  clearOrderingFor,
  loadOrderingFor,
  type OrderingFor,
  orderingForOf,
  saveOrderingFor,
} from "../../lib/ordering-for.ts";
import { useStaff } from "../../lib/staff.ts";
import { readyTabLabel, type W1Tab } from "../../lib/waiter.ts";
import { newerItem } from "../../realtime/merge.ts";
import { useRealtime } from "../../realtime/use-realtime.ts";
import { ConnectionBanner } from "../connection-banner.tsx";
import { InviteQrDialog } from "./InviteQrDialog.tsx";
import { ReadyList } from "./ReadyList.tsx";
import { SessionDetail, type W1Dialog } from "./SessionDetail.tsx";
import { SessionList } from "./SessionList.tsx";
import { SoldOutDialog } from "./SoldOutDialog.tsx";
import { StaffOrdering } from "./StaffOrdering.tsx";

/**
 * W1 (US1.1, US5.1, US5.2): two tabs, "Ready to serve" and "Sessions". Mark served, the items of a session with cancel,
 * request cancel, withdraw, Back to Ready and Remake, Invite QR, Sold out, and "Order for guest" (BR26.6 to BR26.9).
 * The `staff` channel gives the lists; opening a session adds its `session:{id}` channel for the live items.
 */
export function ServiceScreen() {
  const me = useStaff();
  const [tab, setTab] = useState<W1Tab>("ready");
  const [openId, setOpenId] = useState<string | null>(null);
  const [orderingFor, setOrderingFor] = useState<OrderingFor | null>(null);
  const [invite, setInvite] = useState<SessionSummary | null>(null);
  const [soldOut, setSoldOut] = useState(false);
  const channels = openId && tab === "sessions" ? ["staff", `session:${openId}`] : ["staff"];
  const { model, status } = useRealtime(channels);
  const canOperate = useCanOperate(model.loads ?? 0);
  const staff = model.channels.staff?.state as StaffChannelState | undefined;
  const sessionState = openId
    ? (model.channels[`session:${openId}`]?.state as SessionChannelState | undefined)
    : undefined;

  // OrderingFor survives a reload of the tab (sessionStorage) and ends with its session (BR26.9).
  useEffect(() => setOrderingFor(loadOrderingFor()), []);
  const startOrdering = (value: OrderingFor) => {
    saveOrderingFor(value);
    setOrderingFor(value);
  };
  const stopOrdering = () => {
    clearOrderingFor();
    setOrderingFor(null);
  };

  // ---- commands on items: in-place messages that clear after 5 seconds (BR26.4) ----
  const [actions, dispatch] = useReducer(itemActionReducer, INITIAL_ACTIONS);
  const [overrides, setOverrides] = useState<Record<string, OrderItemView>>({});
  const [dialog, setDialog] = useState<W1Dialog>(null);
  const [note, setNote] = useState("");
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const live = timers.current;
    return () => {
      for (const t of live) clearTimeout(t);
    };
  }, []);
  const say = useCallback((id: string, message: ItemMessage) => {
    dispatch({ type: "message", id, message });
    const t = setTimeout(() => {
      timers.current.delete(t);
      dispatch({ type: "clear", id });
    }, MESSAGE_MS);
    timers.current.add(t);
  }, []);
  const adopt = (item: OrderItemView | undefined) => {
    if (item) setOverrides((o) => ({ ...o, [item.orderItemId]: item }));
  };
  async function run(item: OrderItemView, call: () => Promise<OrderItemView | undefined>) {
    dispatch({ type: "busy", id: item.orderItemId });
    try {
      adopt(await call());
    } catch (error) {
      const { text, item: current } = actionError(error);
      adopt(current);
      say(item.orderItemId, { tone: "error", text });
    } finally {
      dispatch({ type: "busy", id: null });
      setDialog(null);
      setNote("");
    }
  }
  const post = (item: OrderItemView, kind: "advance" | "revert" | "remake") => () =>
    api<OrderItemView>("POST", `/items/${item.orderItemId}/${kind}`, {
      body: { expectedStatus: item.status, version: item.version },
    });
  const serve = (item: OrderItemView) => void run(item, post(item, "advance"));
  const revert = (item: OrderItemView) => void run(item, post(item, "revert"));
  const remake = (item: OrderItemView) => void run(item, post(item, "remake"));
  const cancel = (item: OrderItemView) =>
    void run(item, () =>
      api<OrderItemView>("POST", `/items/${item.orderItemId}/cancel`, {
        body: { expectedStatus: "New", version: item.version },
      }),
    );
  const request = (item: OrderItemView) =>
    void run(item, async () => {
      await api<CancelRequestResult>("POST", `/items/${item.orderItemId}/cancel-requests`, {
        body: {
          expectedStatus: item.status,
          version: item.version,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      return undefined;
    });
  const withdraw = (item: OrderItemView) =>
    void run(item, async () => {
      const id = item.cancelRequest?.cancelRequestId;
      if (!id) return undefined;
      return (await api<WithdrawResult>("POST", `/cancel-requests/${id}/withdraw`, { body: {} })).item;
    });

  if (orderingFor) {
    return (
      <StaffOrdering
        value={orderingFor}
        sessions={staff?.sessions ?? null}
        onChange={startOrdering}
        onExit={stopOrdering}
      />
    );
  }

  const readyItems = (staff?.readyItems ?? []).map((i) => {
    const o = overrides[i.orderItemId];
    return o ? newerItem(i, o) : i;
  });
  const readyNow = readyItems.filter((i) => i.status === "Ready");
  const detailItems =
    sessionState?.items.map((i) => {
      const o = overrides[i.orderItemId];
      return o ? newerItem(i, o) : i;
    }) ?? null;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Service</h1>
      <ConnectionBanner status={status} />
      <div role="tablist" aria-label="Service" className="flex gap-2">
        <Button
          role="tab"
          aria-selected={tab === "ready"}
          variant={tab === "ready" ? "default" : "outline"}
          onClick={() => setTab("ready")}
          data-testid="w1-tab-ready"
        >
          {readyTabLabel(readyNow.length)}
        </Button>
        <Button
          role="tab"
          aria-selected={tab === "sessions"}
          variant={tab === "sessions" ? "default" : "outline"}
          onClick={() => setTab("sessions")}
          data-testid="w1-tab-sessions"
        >
          Sessions
        </Button>
      </div>
      {!staff ? <p>Loading...</p> : null}
      {staff && tab === "ready" ? (
        <ReadyList
          items={readyNow}
          role={me.role}
          busyId={actions.busyItemId}
          messages={actions.messages}
          onServe={serve}
        />
      ) : null}
      {staff && tab === "sessions" ? (
        <SessionList
          sessions={staff.sessions}
          role={me.role}
          openId={openId}
          onOpen={setOpenId}
          onOrderFor={(s) => startOrdering(orderingForOf(s))}
          onInvite={setInvite}
          onSoldOut={() => setSoldOut(true)}
          detail={() => (
            <SessionDetail
              items={detailItems}
              role={me.role}
              canOperate={canOperate}
              busyId={actions.busyItemId}
              messages={actions.messages}
              dialog={dialog}
              note={note}
              onNote={setNote}
              onServe={serve}
              onAskCancel={(item) => setDialog({ kind: "cancel", item })}
              onAskRequest={(item) => {
                setNote("");
                setDialog({ kind: "request", item });
              }}
              onWithdraw={withdraw}
              onRevert={revert}
              onRemake={remake}
              onConfirmCancel={() => dialog && cancel(dialog.item)}
              onConfirmRequest={() => dialog && request(dialog.item)}
              onCloseDialog={() => setDialog(null)}
            />
          )}
        />
      ) : null}
      {invite ? (
        <InviteQrDialog
          sessionId={invite.session.sessionId}
          label={invite.session.label}
          onClose={() => setInvite(null)}
        />
      ) : null}
      {soldOut ? <SoldOutDialog onClose={() => setSoldOut(false)} /> : null}
    </main>
  );
}
