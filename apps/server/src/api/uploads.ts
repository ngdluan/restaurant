import { join, resolve, sep } from "node:path";
import { DISH_IMAGE_WIDTHS, UPLOAD_EXTENSIONS, UPLOAD_PREFIXES } from "@app/contracts";
import { errorResponse } from "./http.ts";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

const NAME_SHAPE = /^([a-z]+-)([0-9a-f]{32})(?:-w(\d+))?\.([a-z]+)$/;

/** The smaller sizes a dish image is made in (the largest is the main file, which has no width suffix). */
const VARIANT_WIDTHS: readonly number[] = DISH_IMAGE_WIDTHS.slice(0, -1);

/**
 * A servable file name: `<prefix><32 hex>.<ext>` where the prefix is one of UPLOAD_PREFIXES and the extension is one
 * the server writes for THAT prefix (UPLOAD_EXTENSIONS), so `logo-<hex>.svg` is served and `dish-<hex>.svg` is not
 * (NFR6.15, NFR6.19). A dish WebP may also carry a size suffix `-w400` / `-w800` (a smaller copy); `width` then names
 * it. Returns null for anything else.
 */
export function parseUploadName(
  name: string,
): { prefixKey: keyof typeof UPLOAD_PREFIXES; ext: string; width?: number } | null {
  const m = NAME_SHAPE.exec(name);
  if (!m) return null;
  const prefixKey = (Object.keys(UPLOAD_PREFIXES) as (keyof typeof UPLOAD_PREFIXES)[]).find(
    (k) => UPLOAD_PREFIXES[k] === m[1],
  );
  const ext = m[4] ?? "";
  if (!prefixKey || !(UPLOAD_EXTENSIONS[prefixKey] as readonly string[]).includes(ext)) return null;
  if (m[3] === undefined) return { prefixKey, ext };
  const width = Number(m[3]);
  if (prefixKey !== "dish" || ext !== "webp" || !VARIANT_WIDTHS.includes(width)) return null;
  return { prefixKey, ext, width };
}

/**
 * GET /uploads/:file (public). Only a name made by the server is served: the pattern is checked after
 * percent-decoding, and the resolved path must still start with `uploadsDir + sep`. The type comes from the
 * extension, never from the content; an SVG also gets a sandbox CSP (it is only ever shown through <img>).
 */
export async function serveUpload(
  uploadsDir: string,
  rawName: string,
  requestId?: string,
): Promise<Response> {
  let name: string;
  try {
    name = decodeURIComponent(rawName);
  } catch {
    return errorResponse("NOT_FOUND", requestId);
  }
  const parsed = parseUploadName(name);
  if (!parsed) return errorResponse("NOT_FOUND", requestId);
  const base = resolve(uploadsDir);
  const path = join(base, name);
  if (!path.startsWith(base + sep)) return errorResponse("NOT_FOUND", requestId);
  let file = Bun.file(path);
  if (!(await file.exists())) {
    // A smaller copy that was not made (the photo was narrower than that size): answer with the largest copy of the
    // same image, so every entry of a `srcset` is valid. Nothing else falls back.
    if (parsed.width === undefined) return errorResponse("NOT_FOUND", requestId);
    file = Bun.file(join(base, name.replace(/-w\d+(?=\.webp$)/, "")));
    if (!(await file.exists())) return errorResponse("NOT_FOUND", requestId);
  }
  const ext = parsed.ext;
  const headers: Record<string, string> = {
    "Content-Type": MIME_BY_EXT[ext] ?? "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=31536000, immutable",
  };
  if (ext === "svg")
    headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  return new Response(file, { status: 200, headers });
}
