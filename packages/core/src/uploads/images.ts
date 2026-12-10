// Image type detection from the CONTENT (never from a file name or Content-Type): shared by the logo (U2) and
// dish images (U3). Which types a given use accepts is the caller's choice (`allowed`).

export type ImageExt = "png" | "jpg" | "webp" | "svg";
export type ImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/svg+xml";
export interface ImageKind {
  mime: ImageMime;
  ext: ImageExt;
}

export const EXT_TO_MIME: Record<ImageExt, ImageMime> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export const ALL_IMAGE_EXTS: readonly ImageExt[] = ["png", "jpg", "webp", "svg"];

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((b, i) => bytes[offset + i] === b);

/** SVG: UTF-8 text whose first element (after BOM, whitespace, XML declaration, comments, DOCTYPE) is `svg`. */
function looksLikeSvg(bytes: Uint8Array): boolean {
  let text: string;
  try {
    // Only the first 4 KB; `stream` tolerates a multibyte character cut at the end, a bad byte still throws.
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, 4096), { stream: true });
  } catch {
    return false;
  }
  let rest = text.replace(/^﻿/, "");
  for (let guard = 0; guard < 32; guard++) {
    rest = rest.replace(/^\s+/, "");
    if (rest.startsWith("<?")) {
      const end = rest.indexOf("?>");
      if (end < 0) return false;
      rest = rest.slice(end + 2);
    } else if (rest.startsWith("<!--")) {
      const end = rest.indexOf("-->");
      if (end < 0) return false;
      rest = rest.slice(end + 3);
    } else if (/^<!doctype/i.test(rest)) {
      const end = rest.indexOf(">");
      if (end < 0) return false;
      // A DOCTYPE with an internal subset `[...]` can declare entities: refuse it.
      if (rest.slice(0, end).includes("[")) return false;
      rest = rest.slice(end + 1);
    } else {
      break;
    }
  }
  return /^<svg[\s>/]/i.test(rest);
}

/**
 * Detects PNG, JPEG, WebP or SVG from the bytes; null for anything else, for an empty file, and for a type that
 * is not in `allowed` (a dish image passes no `svg`, so an SVG is simply "not an image" there).
 */
export function sniffImage(
  bytes: Uint8Array,
  allowed: readonly ImageExt[] = ALL_IMAGE_EXTS,
): ImageKind | null {
  if (bytes.byteLength === 0) return null;
  let kind: ImageKind | null = null;
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    kind = { mime: "image/png", ext: "png" };
  else if (startsWith(bytes, [0xff, 0xd8, 0xff])) kind = { mime: "image/jpeg", ext: "jpg" };
  else if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    kind = { mime: "image/webp", ext: "webp" };
  else if (allowed.includes("svg") && looksLikeSvg(bytes)) kind = { mime: "image/svg+xml", ext: "svg" };
  return kind && allowed.includes(kind.ext) ? kind : null;
}
