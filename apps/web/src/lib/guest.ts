import type { SessionChannelState } from "@app/contracts";
import { createContext, useContext } from "react";
import type { RealtimeStatus } from "../realtime/client.ts";
import type { DishFlags } from "../realtime/merge.ts";

export interface GuestState {
  sessionId: string;
  label: string;
  /** This device's own label in the session ("Guest 2"), when known (BR20.7). */
  deviceLabel: string | null;
  /** Live state of the session channel (cart, items, subtotal); undefined until the first snapshot. */
  state: SessionChannelState | undefined;
  /** Availability the stream reported per dish (U3); the menu screens lay it over the menu they loaded. */
  availability: Record<string, DishFlags>;
  /** Snapshots applied so far; a rise after the first means the menu must be read again. */
  loads: number;
  status: RealtimeStatus;
}

export const GuestContext = createContext<GuestState | null>(null);

export function useGuest(): GuestState {
  const guest = useContext(GuestContext);
  if (!guest) throw new Error("useGuest must be used inside the guest layout");
  return guest;
}
