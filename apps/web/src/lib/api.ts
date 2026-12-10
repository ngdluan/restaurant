// Browser client for the API (same origin, cookies). The server returns the error envelope of BR9.2.
import type { ErrorCode, ErrorEnvelope } from "@app/contracts";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | "NETWORK",
    message: string,
    readonly details?: Record<string, unknown>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * A 401 on a staff call does not navigate away: it tells the session-expired dialog to open, so the page and
 * the form behind it stay as they are (US1.1, BR14.1). Sign-in calls are not part of this.
 */
type ExpiredListener = () => void;
const expiredListeners = new Set<ExpiredListener>();
export function onSessionExpired(listener: ExpiredListener): () => void {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}
const NO_EXPIRY_PATHS = new Set(["/auth/login", "/auth/me", "/auth/logout"]);
export function notifySessionExpired(path: string, status: number): void {
  if (status !== 401 || NO_EXPIRY_PATHS.has(path)) return;
  for (const listener of [...expiredListeners]) listener();
}

export interface ApiOptions {
  body?: unknown;
  /** Multipart body (logo upload); the browser sets the Content-Type with its boundary. */
  form?: FormData;
  /** Raw bytes (dish image, U3): sent as the body untouched; the browser sets the Content-Type, nobody reads it. */
  raw?: Blob;
  /** Idempotency-Key for writes: one UUID per user action, reused by automatic retries (default: new). */
  key?: string | null;
  /** U8 (BR36.3): `false` never sends the call a second time, even after a network failure. Default: retry once. */
  retry?: boolean;
  /** U8 (BR36.3): give up after this many ms (a network-style error). Default: no limit of our own. */
  timeoutMs?: number;
}

async function send(
  method: string,
  path: string,
  options: ApiOptions,
  key: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined && !options.form && !options.raw)
    headers["Content-Type"] = "application/json";
  if (key) headers["Idempotency-Key"] = key;
  return fetch(`/api${path}`, {
    method,
    headers,
    credentials: "same-origin",
    ...(options.timeoutMs ? { signal: AbortSignal.timeout(options.timeoutMs) } : {}),
    ...(options.raw
      ? { body: options.raw }
      : options.form
        ? { body: options.form }
        : options.body === undefined
          ? {}
          : { body: JSON.stringify(options.body) }),
  });
}

/**
 * Call the API. Writes carry an Idempotency-Key; a network failure is retried once with the SAME key,
 * so a lost response never creates a second order (NFR4.2). A new click makes a new key.
 */
export async function api<T>(method: string, path: string, options: ApiOptions = {}): Promise<T> {
  const key = method === "GET" || options.key === null ? null : (options.key ?? crypto.randomUUID());
  let res: Response;
  try {
    res = await send(method, path, options, key);
  } catch {
    if (!key || options.retry === false)
      throw new ApiError(0, "NETWORK", "Network problem. Please try again.");
    try {
      res = await send(method, path, options, key);
    } catch {
      throw new ApiError(0, "NETWORK", "Network problem. Please try again.");
    }
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    notifySessionExpired(path, res.status);
    const e = (data ?? {}) as Partial<ErrorEnvelope>;
    throw new ApiError(
      res.status,
      e.code ?? "INTERNAL",
      e.message ?? "Something went wrong",
      e.details,
      e.requestId,
    );
  }
  return data as T;
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError)
    return error.requestId ? `${error.message} (ref ${error.requestId})` : error.message;
  return "Something went wrong";
}

/**
 * Like `api`, but a successful answer is the raw body as a Blob (the Pixabay import answers image bytes). Errors are the
 * same envelope as everywhere else. Never retried: the call downloads an image and is cheap to repeat by hand.
 */
export async function apiBlob(method: string, path: string, options: ApiOptions = {}): Promise<Blob> {
  let res: Response;
  try {
    res = await send(method, path, options, null);
  } catch {
    throw new ApiError(0, "NETWORK", "Network problem. Please try again.");
  }
  if (res.ok) return res.blob();
  const data: unknown = await res.json().catch(() => null);
  notifySessionExpired(path, res.status);
  const e = (data ?? {}) as Partial<ErrorEnvelope>;
  throw new ApiError(
    res.status,
    e.code ?? "INTERNAL",
    e.message ?? "Something went wrong",
    e.details,
    e.requestId,
  );
}
