// Upload files on disk (BR12.3, BR15.4, NFR4.7, NFR6.18): a random server-made name per prefix, write-then-rename,
// removal only after the transaction commits, and start-up cleanup that touches ONE prefix at a time.
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { DISH_IMAGE_WIDTHS, UPLOAD_EXTENSIONS, UPLOAD_PREFIXES } from "@app/contracts";
import type { Tx } from "@app/db";
import { newToken } from "../ids.ts";
import type { ImageExt, ImageMime } from "./images.ts";

export type UploadPrefix = keyof typeof UPLOAD_PREFIXES;

/** What `prepare*` leaves for the write step: the file that is already on disk and where it lives. */
export interface PreparedUpload {
  fileName: string;
  mime: ImageMime;
  uploadsDir: string;
}

/** `<prefix><32 hex>.<ext>`: the prefix from UPLOAD_PREFIXES, 128 random bits, the extension of the real type. */
export function newUploadName(prefix: UploadPrefix, ext: ImageExt): string {
  const hex = Buffer.from(newToken(16), "base64url").toString("hex");
  return `${UPLOAD_PREFIXES[prefix]}${hex}.${ext}`;
}

/** The pattern of a name the server made for `prefix` (extensions from UPLOAD_EXTENSIONS). */
export function uploadNamePattern(prefix: UploadPrefix): RegExp {
  return new RegExp(`^${UPLOAD_PREFIXES[prefix]}[0-9a-f]{32}\\.(${UPLOAD_EXTENSIONS[prefix].join("|")})$`);
}

// A leftover may also be a smaller copy of a dish image (`dish-<hex>-w400.webp`) and a `.tmp` of either.
const leftoverPattern = (prefix: UploadPrefix) =>
  new RegExp(`^${UPLOAD_PREFIXES[prefix]}[0-9a-f]{32}(-w\\d+)?\\.[a-z]+(\\.tmp)?$`);

const WIDTH_SUFFIX = /-w\d+(?=\.)/;
const RESIZED_WEBP_NAME = /^((?:dish|cat|ing|avatar)-[0-9a-f]{32})\.webp$/;

/** `dish-<hex>.webp` -> `dish-<hex>-w400.webp`: the name of the smaller copy that is `width` px wide. */
export function variantName(fileName: string, width: number): string {
  return fileName.replace(/\.webp$/, `-w${width}.webp`);
}

/** The copy names a resized dish image may have besides the main one (the main name is the largest copy). */
export function variantNames(fileName: string): string[] {
  if (!RESIZED_WEBP_NAME.test(fileName)) return [];
  return DISH_IMAGE_WIDTHS.slice(0, -1).map((w) => variantName(fileName, w));
}

/** The name of the main file when `name` is one of its smaller copies; `name` itself otherwise. */
export function mainUploadName(name: string): string {
  return name.replace(WIDTH_SUFFIX, "");
}

/** Every name that belongs to one upload: the main file and, for a resized dish image, its smaller copies. */
export function uploadFamily(fileName: string): string[] {
  return [fileName, ...variantNames(fileName)];
}

/** Write `<name>.tmp`, then rename to `<name>`; a failure removes the temporary file and rethrows. */
export function writeUploadFile(uploadsDir: string, fileName: string, bytes: Uint8Array): void {
  writeUploadFiles(uploadsDir, [{ fileName, bytes }]);
}

/**
 * Write several files (each `<name>.tmp`, then rename). If any write fails, every file already written and every
 * temporary file is removed and the error is rethrown, so a failed upload leaves nothing behind.
 */
export function writeUploadFiles(
  uploadsDir: string,
  files: readonly { fileName: string; bytes: Uint8Array }[],
): void {
  mkdirSync(uploadsDir, { recursive: true });
  const done: string[] = [];
  try {
    for (const { fileName, bytes } of files) {
      const target = join(uploadsDir, fileName);
      writeFileSync(`${target}.tmp`, bytes);
      renameSync(`${target}.tmp`, target);
      done.push(target);
    }
  } catch (error) {
    for (const { fileName } of files) rmSync(join(uploadsDir, `${fileName}.tmp`), { force: true });
    for (const target of done) rmSync(target, { force: true });
    throw error;
  }
}

/** Undo a write when the transaction did not happen: removes the file and all its copies (never throws). */
export function removeUploadFile(uploadsDir: string, fileName: string): void {
  for (const name of uploadFamily(fileName)) {
    try {
      rmSync(join(uploadsDir, name), { force: true });
    } catch {
      // best effort; `purgeOrphans` removes it at the next start
    }
  }
}

/**
 * Inside a transaction: delete `fileName` once the OUTERMOST commit succeeded. Only a name of this prefix's
 * pattern is ever deleted, and only inside `uploadsDir`, so a bad value in the database cannot reach another file.
 */
export function removeUploadAfterCommit(
  tx: Tx,
  prefix: UploadPrefix,
  uploadsDir: string,
  fileName: string | null | undefined,
): void {
  if (!fileName || !uploadNamePattern(prefix).test(fileName)) return;
  const base = resolve(uploadsDir);
  const paths = uploadFamily(fileName).map((name) => join(base, name));
  if (paths.some((path) => !path.startsWith(base + sep))) return;
  tx.afterCommit.push(() => {
    for (const path of paths) rmSync(path, { force: true });
  });
}

/**
 * Start-up cleanup (reliability-design.md section 3): delete files (and `.tmp` leftovers) of ONE prefix that
 * `referenced` does not name. Files of other prefixes are never touched. The caller runs it only when the uploads
 * folder is paired with the open database.
 */
export function purgeOrphans(
  prefix: UploadPrefix,
  uploadsDir: string,
  referenced: ReadonlySet<string>,
  warn?: (message: string) => void,
): string[] {
  if (!existsSync(uploadsDir)) return [];
  const pattern = leftoverPattern(prefix);
  const removed: string[] = [];
  for (const name of readdirSync(uploadsDir)) {
    if (!pattern.test(name) || referenced.has(mainUploadName(name))) continue;
    try {
      rmSync(join(uploadsDir, name), { force: true });
      removed.push(name);
    } catch {
      warn?.("could not remove an orphan upload");
    }
  }
  return removed;
}
