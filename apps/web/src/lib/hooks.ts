import { useCallback, useEffect, useRef, useState } from "react";

export interface AsyncState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
}

/** Load data in the browser (cookies are sent). `key` re-runs the loader; `reload()` forces a refresh. */
export function useAsync<T>(load: () => Promise<T>, key: string): AsyncState<T> {
  const loader = useRef(load);
  loader.current = load;
  const [state, setState] = useState<{ data: T | null; error: unknown; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const [tick, setTick] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` and `tick` are the intended triggers.
  useEffect(() => {
    let cancelled = false;
    loader
      .current()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState((s) => ({ data: s.data, error, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Current time, refreshed every `everyMs` (QR countdown). Starts at 0 on the server to keep SSR stable. */
export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

/**
 * Ids that changed since the last render stay "flashed" for `ms` (the 2 s highlight of a line another device
 * changed, interaction-spec). `entries` carry a signature per id; the first render flashes nothing.
 */
export function useFlash(entries: { id: string; sig: string }[], ms = 2000): ReadonlySet<string> {
  const seen = useRef<Map<string, string> | null>(null);
  const [flashed, setFlashed] = useState<ReadonlySet<string>>(new Set());
  const signature = entries.map((e) => `${e.id}=${e.sig}`).join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: `signature` is the serialised `entries`.
  useEffect(() => {
    const next = new Map(entries.map((e) => [e.id, e.sig]));
    const previous = seen.current;
    seen.current = next;
    if (!previous) return;
    const changed = entries.filter((e) => previous.get(e.id) !== e.sig).map((e) => e.id);
    if (changed.length === 0) return;
    setFlashed((s) => new Set([...s, ...changed]));
    // No cleanup on purpose: a later change must not cancel the end of an earlier highlight.
    setTimeout(() => setFlashed((s) => new Set([...s].filter((id) => !changed.includes(id)))), ms);
  }, [signature, ms]);
  return flashed;
}

/** One new idempotency key per user action; `fresh()` is called when the user clicks again. */
export function newKey(): string {
  return crypto.randomUUID();
}
