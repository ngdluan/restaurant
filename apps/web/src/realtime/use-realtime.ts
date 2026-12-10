import type { Snapshot } from "@app/contracts";
import { useEffect, useState } from "react";
import {
  type EventSourceLike,
  RealtimeClient,
  type RealtimeStatus,
  type SnapshotResult,
  type StopReason,
} from "./client.ts";
import { EMPTY_MODEL, type RealtimeModel } from "./merge.ts";

export interface RealtimeView {
  model: RealtimeModel;
  status: RealtimeStatus;
  stopReason: StopReason | null;
}

const IDLE: RealtimeView = { model: EMPTY_MODEL, status: "connecting", stopReason: null };

async function fetchSnapshot(channels: string[]): Promise<SnapshotResult> {
  try {
    const res = await fetch(`/api/realtime/snapshot?channels=${encodeURIComponent(channels.join(","))}`, {
      credentials: "same-origin",
    });
    if (res.status !== 200) return { status: res.status };
    return { status: 200, snapshot: (await res.json()) as Snapshot };
  } catch {
    return { status: 0 };
  }
}

/** Subscribe to realtime channels in the browser; pass null to stay idle (not signed in yet). */
export function useRealtime(channels: string[] | null): RealtimeView {
  const [view, setView] = useState<RealtimeView>(IDLE);
  const key = channels?.join(",") ?? "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is the serialised `channels`.
  useEffect(() => {
    if (!channels || channels.length === 0) {
      setView(IDLE);
      return;
    }
    let reason: StopReason | null = null;
    const client = new RealtimeClient({
      channels,
      createEventSource: (list) =>
        new EventSource(
          `/api/realtime/stream?channels=${encodeURIComponent(list.join(","))}`,
        ) as unknown as EventSourceLike,
      fetchSnapshot,
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      onModel: (model) => setView((v) => ({ ...v, model })),
      onStatus: (status, stopReason) => {
        if (stopReason) reason = stopReason;
        setView((v) => ({ ...v, status, stopReason: reason }));
      },
    });
    const onOnline = () => client.notifyOnline();
    const onVisible = () => client.notifyVisible(document.visibilityState === "visible");
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    client.start();
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      client.stop();
    };
  }, [key]);

  return view;
}
