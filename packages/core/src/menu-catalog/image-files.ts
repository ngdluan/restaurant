// Image files of dishes, categories and ingredients (BR15.4, NFR2): the type comes from the CONTENT (never svg), the
// name is random and made by the server, and the file is decoded and written as WebP copies. The three phases are
// prepare (outside the transaction), set (inside) and cleanup (when the transaction did not happen).
import {
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_MAX_PIXELS,
  DISH_IMAGE_PIXELS_MESSAGE,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  DISH_IMAGE_WEBP_QUALITY,
  DISH_IMAGE_WIDTHS,
  DomainError,
  isDomainError,
  UPLOAD_EXTENSIONS,
} from "@app/contracts";
import {
  newUploadName,
  type PreparedUpload,
  removeUploadFile,
  sniffImage,
  type UploadPrefix,
  variantName,
  writeUploadFiles,
} from "../uploads/index.ts";

/** The upload prefixes that hold resized, user-edited pictures (the logo has its own flow). */
export type ImagePrefix = Extract<UploadPrefix, "dish" | "category" | "ingredient" | "avatar">;

export const imageError = (message: string) =>
  new DomainError("VALIDATION_FAILED", { fields: { image: message } });

/**
 * Decode the upload and make the WebP copies: the largest is at most `DISH_IMAGE_WIDTHS` last (1200 px) wide, and
 * each smaller standard width is made only when the photo is wider than it (never enlarged). Bun.Image applies the
 * EXIF orientation while decoding, and the WebP output carries no EXIF, so the original is not kept (NFR4).
 * A file that cannot be decoded, or that expands to too many pixels, is the same "not an image" error.
 */
async function makeWebpCopies(bytes: Uint8Array): Promise<{ width: number; bytes: Uint8Array }[]> {
  let sourceWidth: number;
  try {
    const meta = await new Bun.Image(bytes).metadata();
    if (!(meta.width > 0 && meta.height > 0)) throw imageError(DISH_IMAGE_TYPE_MESSAGE);
    if (meta.width * meta.height > DISH_IMAGE_MAX_PIXELS) throw imageError(DISH_IMAGE_PIXELS_MESSAGE);
    sourceWidth = meta.width;
  } catch (error) {
    throw isDomainError(error) ? error : imageError(DISH_IMAGE_TYPE_MESSAGE);
  }
  const largest = Math.min(sourceWidth, DISH_IMAGE_WIDTHS[DISH_IMAGE_WIDTHS.length - 1] ?? sourceWidth);
  const widths = [...DISH_IMAGE_WIDTHS.filter((w) => w < largest), largest];
  try {
    return await Promise.all(
      widths.map(async (width) => {
        const image = new Bun.Image(bytes);
        const sized = width < sourceWidth ? image.resize(width, undefined) : image;
        return { width, bytes: await sized.webp({ quality: DISH_IMAGE_WEBP_QUALITY }).bytes() };
      }),
    );
  } catch {
    throw imageError(DISH_IMAGE_TYPE_MESSAGE);
  }
}

/**
 * Check size and content, run `guard` (the owner still exists, the gallery has room), make the WebP copies and write
 * them (`<name>.tmp`, then rename). `guard` runs again after the slow decode because the owner may have changed
 * meanwhile; the transaction checks once more, authoritatively.
 */
export async function prepareImageFile(
  prefix: ImagePrefix,
  bytes: Uint8Array,
  uploadsDir: string,
  guard: () => void = () => undefined,
): Promise<PreparedUpload> {
  if (bytes.byteLength === 0) throw imageError(DISH_IMAGE_TYPE_MESSAGE);
  if (bytes.byteLength > DISH_IMAGE_MAX_BYTES) throw imageError(DISH_IMAGE_SIZE_MESSAGE);
  const kind = sniffImage(bytes, UPLOAD_EXTENSIONS[prefix]);
  if (!kind) throw imageError(DISH_IMAGE_TYPE_MESSAGE);
  guard();
  const copies = await makeWebpCopies(bytes);
  guard();
  const fileName = newUploadName(prefix, "webp");
  const largest = copies[copies.length - 1];
  const files = copies.map((copy) => ({
    fileName: copy === largest ? fileName : variantName(fileName, copy.width),
    bytes: copy.bytes,
  }));
  writeUploadFiles(uploadsDir, files);
  return { fileName, mime: "image/webp", uploadsDir };
}

/** Undo `prepareImageFile` when the transaction did not happen (never throws). */
export function cleanupImageFile(prepared: PreparedUpload): void {
  removeUploadFile(prepared.uploadsDir, prepared.fileName);
}
