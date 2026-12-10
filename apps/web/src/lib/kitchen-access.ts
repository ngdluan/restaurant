// The signed-in role's own kitchen board switch (FR4.2, FR4.5, FR4.7): read from the server, never from the token.
import type { KitchenAccessSelf } from "@app/contracts";
import { useEffect, useState } from "react";
import { api } from "./api.ts";

/** Fallback refresh when no `kitchen.access_changed` event reaches the screen (FR4.7). */
export const ACCESS_REFRESH_MS = 30_000;

/**
 * `true` / `false` as the server last said; `null` until the first answer (the board then stays read-only). `signal`
 * is anything that changes when the realtime model says the switches changed, or may have been missed: it makes the
 * hook read again at once. A failed read keeps the last answer.
 */
export function useCanOperate(signal: unknown): boolean | null {
  const [canOperate, setCanOperate] = useState<boolean | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `signal` is the intended trigger of a fresh read.
  useEffect(() => {
    let cancelled = false;
    const read = () => {
      api<KitchenAccessSelf>("GET", "/kitchen/access")
        .then((answer) => {
          if (!cancelled) setCanOperate(answer.canOperate);
        })
        .catch(() => undefined);
    };
    read();
    const timer = setInterval(read, ACCESS_REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [signal]);
  return canOperate;
}
