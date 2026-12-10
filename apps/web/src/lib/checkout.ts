// M3 checkout logic (U6): the pure helpers (total, choices, request body) and the hook that keeps the preview fresh.
// The server's preview is the source of truth (fingerprint, items, total); `choices` is only the manager's intent.
import type {
  CheckoutBody,
  CheckoutChoice,
  CheckoutPreview,
  CheckoutResult,
  OrderItemView,
  SessionChannelState,
} from "@app/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeStatus } from "../realtime/client.ts";
import { useRealtime } from "../realtime/use-realtime.ts";
import { ApiError, api, errorText } from "./api.ts";
import { newKey } from "./hooks.ts";

export type ChoiceMap = Record<string, CheckoutChoice>;

const NOT_SERVED = new Set(["New", "Cooking", "Ready"]);

/** Items the manager still has to choose for (status New, Cooking or Ready), in the order of the preview. */
export function unservedOf(items: OrderItemView[]): OrderItemView[] {
  return items.filter((i) => NOT_SERVED.has(i.status));
}

/** BR38.3: Σ unit price × quantity of items that are not Cancelled and not chosen "cancel". Same formula as the server. */
export function checkoutTotal(items: OrderItemView[], choices: ChoiceMap): number {
  return items
    .filter((i) => i.status !== "Cancelled" && choices[i.orderItemId] !== "cancel")
    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
}

export interface Reconciled {
  choices: ChoiceMap;
  /** Items whose old choice was dropped because they are no longer waiting to be served (BR44.2). */
  dropped: string[];
}

/** BR44.2: keep the choice of every item that is still unserved; drop the rest. New unserved items get no choice. */
export function reconcileChoices(old: ChoiceMap, items: OrderItemView[]): Reconciled {
  const waiting = new Set(unservedOf(items).map((i) => i.orderItemId));
  const choices: ChoiceMap = {};
  const dropped: string[] = [];
  for (const [id, choice] of Object.entries(old)) {
    if (waiting.has(id)) choices[id] = choice;
    else dropped.push(id);
  }
  return { choices, dropped };
}

/** BR38.2: Confirm needs a choice for every unserved item. */
export function allChosen(items: OrderItemView[], choices: ChoiceMap): boolean {
  return unservedOf(items).every((i) => choices[i.orderItemId] !== undefined);
}

/** BR40.4: one Wait is enough to turn the main button into "Keep session open". */
export function hasWait(items: OrderItemView[], choices: ChoiceMap): boolean {
  return unservedOf(items).some((i) => choices[i.orderItemId] === "wait");
}

/** BR44.3: fingerprint and total as the manager saw them, plus only takeAway and cancel; none when nothing is unserved. */
export function buildBody(preview: CheckoutPreview, choices: ChoiceMap): CheckoutBody {
  const decisions = unservedOf(preview.items).flatMap((i) => {
    const choice = choices[i.orderItemId];
    return choice === "takeAway" || choice === "cancel" ? [{ orderItemId: i.orderItemId, choice }] : [];
  });
  return {
    fingerprint: preview.fingerprint,
    expectedTotal: checkoutTotal(preview.items, choices),
    ...(decisions.length > 0 ? { decisions } : {}),
  };
}

export type CheckoutStatus = "idle" | "confirming" | "done" | "closedElsewhere";
export interface Notice {
  tone: "warning" | "error" | "info";
  text: string;
}

const CHANGED: Notice = { tone: "warning", text: "Order changed, please review" };

/** What to show for an error of POST .../checkout (BR44.3). */
export function noticeForError(error: unknown): Notice {
  if (error instanceof ApiError) {
    if (error.code === "ORDER_CHANGED") return CHANGED;
    return { tone: "error", text: errorText(error) };
  }
  return { tone: "error", text: errorText(error) };
}

export const RELOAD_DELAY_MS = 300;

export interface CheckoutState {
  connection: RealtimeStatus;
  preview: CheckoutPreview | null;
  loading: boolean;
  loadError: string | null;
  step: 1 | 2;
  choices: ChoiceMap;
  /** Items that became Served while the manager was choosing: shown with "Served just now" (BR44.2). */
  servedJustNow: ReadonlySet<string>;
  status: CheckoutStatus;
  busy: boolean;
  notice: Notice | null;
  result: CheckoutResult | null;
  dialogOpen: boolean;
  setChoice: (orderItemId: string, choice: CheckoutChoice) => void;
  goStep: (step: 1 | 2) => void;
  openDialog: () => void;
  closeDialog: () => void;
  confirm: () => Promise<void>;
}

/** M3: loads the preview, follows `session:{id}` and reloads 300 ms after the last event (BR44.2). */
export function useCheckout(sessionId: string): CheckoutState {
  const channel = `session:${sessionId}`;
  const { model, status: connection } = useRealtime([channel]);
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [choices, setChoices] = useState<ChoiceMap>({});
  const [servedJustNow, setServed] = useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = useState<CheckoutStatus>("idle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [result, setResult] = useState<CheckoutResult | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const key = useRef(newKey());
  const known = useRef<Set<string> | null>(null);
  const latest = useRef({ preview, choices, status });
  latest.current = { preview, choices, status };
  const requestNo = useRef(0);

  /** Take a preview from the server (GET or the details of ORDER_CHANGED). */
  const adopt = useCallback((next: CheckoutPreview, announce: boolean) => {
    const before = latest.current.preview;
    const { choices: kept, dropped } = reconcileChoices(latest.current.choices, next.items);
    const waiting = unservedOf(next.items).map((i) => i.orderItemId);
    const fresh = known.current ? waiting.filter((id) => !known.current?.has(id)) : [];
    known.current = new Set([...(known.current ?? []), ...waiting]);
    setPreview(next);
    setChoices(kept);
    if (dropped.length > 0) setServed((s) => new Set([...s, ...dropped]));
    if (before && before.fingerprint !== next.fingerprint) setDialogOpen(false);
    if (announce || dropped.length > 0 || fresh.length > 0) setNotice(CHANGED);
    if (next.session.status === "closed" && latest.current.status !== "done") setStatus("closedElsewhere");
  }, []);

  const load = useCallback(async () => {
    const no = ++requestNo.current;
    try {
      const next = await api<CheckoutPreview>("GET", `/sessions/${sessionId}/checkout-preview`);
      if (no === requestNo.current) {
        adopt(next, false);
        setLoadError(null);
      }
    } catch (e) {
      if (no === requestNo.current) setLoadError(errorText(e));
    } finally {
      if (no === requestNo.current) setLoading(false);
    }
  }, [sessionId, adopt]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once per session.
  useEffect(() => {
    void load();
  }, [sessionId]);

  const channelState = model.channels[channel];
  const seq = channelState?.seq ?? 0;
  const lastSeq = useRef<number | null>(null);
  // An event after the first snapshot: reload once the burst is over (the latest request wins).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `seq` is the trigger.
  useEffect(() => {
    if (lastSeq.current === null) {
      if (channelState) lastSeq.current = seq;
      return;
    }
    if (seq === lastSeq.current) return;
    lastSeq.current = seq;
    const timer = setTimeout(() => void load(), RELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [seq]);

  const closedByEvent = (channelState?.state as SessionChannelState | undefined)?.session.status === "closed";
  useEffect(() => {
    if (closedByEvent && latest.current.status !== "done") setStatus("closedElsewhere");
  }, [closedByEvent]);

  const setChoice = useCallback((orderItemId: string, choice: CheckoutChoice) => {
    setChoices((c) => ({ ...c, [orderItemId]: choice }));
    setNotice(null);
  }, []);
  const openDialog = useCallback(() => {
    key.current = newKey(); // a new key for each time the confirmation is opened (BR44.3)
    setDialogOpen(true);
    setStatus((s) => (s === "idle" ? "confirming" : s));
  }, []);
  const closeDialog = useCallback(() => {
    setDialogOpen(false);
    setStatus((s) => (s === "confirming" ? "idle" : s));
  }, []);

  const confirm = useCallback(async () => {
    const { preview: current, choices: made } = latest.current;
    if (!current || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const done = await api<CheckoutResult>("POST", `/sessions/${sessionId}/checkout`, {
        body: buildBody(current, made),
        key: key.current,
      });
      setResult(done);
      setStatus("done");
      setDialogOpen(false);
    } catch (e) {
      setDialogOpen(false);
      setStatus("idle");
      if (e instanceof ApiError && e.code === "SESSION_CLOSED") {
        setStatus("closedElsewhere");
        setNotice({ tone: "info", text: "This session is closed" });
      } else if (e instanceof ApiError && e.code === "ORDER_CHANGED" && e.details) {
        adopt(e.details as unknown as CheckoutPreview, true);
      } else {
        setNotice(noticeForError(e));
        if (e instanceof ApiError && e.code === "CHECKOUT_WAIT") setStep(2);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, sessionId, adopt]);

  return {
    connection,
    preview,
    loading,
    loadError,
    step,
    choices,
    servedJustNow,
    status,
    busy,
    notice,
    result,
    dialogOpen,
    setChoice,
    goStep: setStep,
    openDialog,
    closeDialog,
    confirm,
  };
}
