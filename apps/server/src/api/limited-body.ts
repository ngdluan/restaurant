import { BODY_LIMITS, DomainError, MAX_BODY_BYTES, TOO_LARGE_AS_FIELD } from "@app/contracts";

/**
 * Reads the request body in chunks, adding up the bytes, and cancels the stream as soon as the total passes
 * `limit` (also for a chunked body with no Content-Length). Memory use is bounded by `limit` plus one chunk,
 * not by what the client sends (NFR6.16). Throws PAYLOAD_TOO_LARGE; callers may map it (the logo route).
 */
export async function readLimited(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const body = request.body;
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => undefined);
        throw new DomainError("PAYLOAD_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

interface LimitEntry {
  key: string;
  method: string;
  pattern: RegExp;
  limit: number;
}

function compile(): LimitEntry[] {
  return Object.entries(BODY_LIMITS).map(([key, limit]) => {
    const space = key.indexOf(" ");
    const method = key.slice(0, space);
    const template = key.slice(space + 1);
    const source = template
      .split(/(\{\w+\})/)
      .map((part) => (/^\{\w+\}$/.test(part) ? "[^/]+" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
      .join("");
    return { key, method, pattern: new RegExp(`^${source}$`), limit };
  });
}

const ENTRIES = compile();

/** Step 1 of the ApiLayer: which limit applies to this method and path (before Elysia routes the request). */
export function limitForRequest(method: string, pathname: string): { limit: number; key: string | null } {
  const path = pathname.startsWith("/api/") ? pathname.slice(4) : pathname;
  for (const e of ENTRIES)
    if (e.method === method && e.pattern.test(path)) return { limit: e.limit, key: e.key };
  return { limit: MAX_BODY_BYTES, key: null };
}

/**
 * "Too large" for a route key from `limitForRequest`: a route listed in TOO_LARGE_AS_FIELD (logo, dish image) answers
 * the same 400 on its field as a wrong file (AC1.2.3, AC1.4.3); every other route gets PAYLOAD_TOO_LARGE (413).
 */
export function tooLargeError(key: string | null): DomainError {
  const asField = key ? TOO_LARGE_AS_FIELD[key] : undefined;
  return asField
    ? new DomainError("VALIDATION_FAILED", { fields: { [asField.field]: asField.message } })
    : new DomainError("PAYLOAD_TOO_LARGE");
}
