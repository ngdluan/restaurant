// Pixabay proxy (FR3.3, FR3.5, NFR1, NFR5): the browser never sees the key and never talks to Pixabay for the search;
// an image is imported only from a Pixabay HTTPS host (no redirects to anywhere else, no credentials, no odd ports),
// read with a hard size cap, and its type is checked from the CONTENT before anything is stored. The key is read
// once at start-up (ai/index.ts loadPixabayKey), never put in AppConfig, and a failure is reported by kind only.
import {
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  DomainError,
  PIXABAY_IMAGE_HOSTS,
  type PixabayHit,
  type PixabaySearchResult,
  UPLOAD_EXTENSIONS,
} from "@app/contracts";
import { uploads } from "@app/core";

export const PIXABAY_API_URL = "https://pixabay.com/api/";
export const PIXABAY_PER_PAGE = 24;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 2;

export type FetchFn = (input: string, init: RequestInit) => Promise<Response>;

export interface PixabayOptions {
  /** From PIXABAY_API_KEY; null when not set (the routes then answer IMAGE_SEARCH_UNAVAILABLE). */
  apiKey: string | null;
  /** Replaced by a fake in tests: the real network is never used by a test. */
  fetchFn?: FetchFn;
}

const unavailable = () => new DomainError("IMAGE_SEARCH_UNAVAILABLE");
const defaultFetch: FetchFn = (input, init) => fetch(input, init);

/** NFR1: `https:` only, a host from PIXABAY_IMAGE_HOSTS exactly, no user info, default port. Throws VALIDATION_FAILED. */
export function assertPixabayImageUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new DomainError("VALIDATION_FAILED", { fields: { url: "Enter a valid image address" } });
  }
  const allowed = (PIXABAY_IMAGE_HOSTS as readonly string[]).includes(url.hostname.toLowerCase());
  if (
    url.protocol !== "https:" ||
    !allowed ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  )
    throw new DomainError("VALIDATION_FAILED", { fields: { url: "Only Pixabay images can be imported" } });
  return url;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** One raw API hit as a `PixabayHit`, or null when it lacks an id or an address on a Pixabay host. */
function toHit(raw: unknown): PixabayHit | null {
  if (raw === null || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "number" && Number.isInteger(r.id) ? r.id : null;
  const preview = asString(r.previewURL);
  const image = asString(r.webformatURL) || asString(r.largeImageURL);
  if (id === null) return null;
  try {
    assertPixabayImageUrl(preview);
    assertPixabayImageUrl(image);
  } catch {
    return null;
  }
  return { id, tags: asString(r.tags).slice(0, 120), previewUrl: preview, imageUrl: image };
}

/** GET https://pixabay.com/api/ with the server's key (FR3.5). Errors: IMAGE_SEARCH_UNAVAILABLE, kind only. */
export async function searchPixabay(
  options: PixabayOptions,
  query: string,
  page: number,
): Promise<PixabaySearchResult> {
  if (!options.apiKey) throw unavailable();
  const params = new URLSearchParams({
    key: options.apiKey,
    q: query,
    page: String(page),
    per_page: String(PIXABAY_PER_PAGE),
    image_type: "photo",
    safesearch: "true",
  });
  let response: Response;
  try {
    response = await (options.fetchFn ?? defaultFetch)(`${PIXABAY_API_URL}?${params}`, {
      method: "GET",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "error",
    });
  } catch {
    throw unavailable();
  }
  if (!response.ok) throw unavailable();
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw unavailable();
  }
  if (body === null || typeof body !== "object") throw unavailable();
  const data = body as { hits?: unknown; totalHits?: unknown };
  const hits = Array.isArray(data.hits)
    ? data.hits.flatMap((h) => {
        const hit = toHit(h);
        return hit ? [hit] : [];
      })
    : [];
  const totalHits =
    typeof data.totalHits === "number" && data.totalHits >= 0 ? Math.floor(data.totalHits) : hits.length;
  return { hits, totalHits };
}

/** Read the body but stop (and refuse) as soon as it passes the image size limit. */
async function readCapped(response: Response): Promise<Uint8Array<ArrayBuffer>> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > DISH_IMAGE_MAX_BYTES)
    throw new DomainError("VALIDATION_FAILED", { fields: { image: DISH_IMAGE_SIZE_MESSAGE } });
  const body = response.body;
  if (!body) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > DISH_IMAGE_MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new DomainError("VALIDATION_FAILED", { fields: { image: DISH_IMAGE_SIZE_MESSAGE } });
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

/**
 * FR3.3, NFR1: download one Pixabay image. Every hop (the first URL and any redirect) must pass
 * `assertPixabayImageUrl`; at most 2 redirects; 5 MB cap; the bytes must be a PNG, JPEG or WebP by content.
 */
export async function downloadPixabayImage(
  options: PixabayOptions,
  rawUrl: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mime: string }> {
  let url = assertPixabayImageUrl(rawUrl);
  let response: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    try {
      response = await (options.fetchFn ?? defaultFetch)(url.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: "manual",
      });
    } catch {
      throw unavailable();
    }
    if (response.status < 300 || response.status >= 400) break;
    const location = response.headers.get("location");
    await response.body?.cancel().catch(() => undefined);
    if (!location || hop === MAX_REDIRECTS) throw unavailable();
    url = assertPixabayImageUrl(new URL(location, url).toString());
    response = null;
  }
  if (!response?.ok) throw unavailable();
  const bytes = await readCapped(response);
  const kind = uploads.sniffImage(bytes, UPLOAD_EXTENSIONS.dish);
  if (!kind) throw new DomainError("VALIDATION_FAILED", { fields: { image: DISH_IMAGE_TYPE_MESSAGE } });
  return { bytes, mime: kind.mime };
}
