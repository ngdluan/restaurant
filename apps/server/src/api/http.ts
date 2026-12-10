import { DomainError, ERROR_MESSAGE, ERROR_STATUS, type ErrorCode, type ErrorEnvelope } from "@app/contracts";

/** Security headers on every response (NFR6.8). */
export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
};

export function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  const h = new Headers(headers);
  h.set("Content-Type", "application/json; charset=utf-8");
  h.set("Cache-Control", "no-store");
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: h });
}

export function envelope(
  code: ErrorCode,
  details?: Record<string, unknown>,
  message?: string,
): ErrorEnvelope {
  return { code, message: message ?? ERROR_MESSAGE[code], ...(details ? { details } : {}) };
}

export function errorResponse(error: DomainError | ErrorCode, requestId?: string): Response {
  const e = typeof error === "string" ? new DomainError(error) : error;
  return json(e.status, e.toEnvelope(requestId));
}

/** Contract path `{param}` → Elysia path `:param` (also the route template written to logs). */
export function toElysiaPath(path: string): string {
  return path.replace(/\{(\w+)\}/g, ":$1");
}

export function statusOf(code: ErrorCode): number {
  return ERROR_STATUS[code];
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (name) {
      try {
        out[name] = decodeURIComponent(value);
      } catch {
        out[name] = value;
      }
    }
  }
  return out;
}

/** `HttpOnly; Secure; SameSite=Lax; Path=/` cookies (security-design.md). */
export function setCookie(name: string, value: string, maxAgeSeconds: number): string {
  return `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function clearCookie(name: string): string {
  return `${name}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string | null): value is string {
  return value !== null && UUID.test(value);
}

/** Stable JSON (sorted keys) for request hashing. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}
