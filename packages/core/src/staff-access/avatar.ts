// Avatar of a user (FR4.1, FR4.3, FR4.4). An uploaded picture is made like a dish image (WebP copies, random name
// `avatar-<hex>.webp`); `avatar_url` holds its public path, `avatar_source` says it was uploaded. A picture from a
// sign-in provider (later) uses the same two columns with source `provider`, so nothing changes in the structure.
import { type Actor, DomainError } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { user } from "@app/db/schema/staff-access";
import { eq } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";
import { dishThumbUrl } from "../menu-catalog/dish-image-urls.ts";
import { cleanupImageFile, prepareImageFile } from "../menu-catalog/image-files.ts";
import { type PreparedUpload, purgeOrphans, removeUploadAfterCommit } from "../uploads/index.ts";

export type PreparedAvatar = PreparedUpload;

const URL_PREFIX = "/uploads/";

/** The upload file name behind an uploaded avatar URL, or null (no avatar, or a provider picture). */
export function avatarFileName(source: string | null, url: string | null): string | null {
  return source === "uploaded" && url?.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length) : null;
}

/** The URL the screens show: the small copy of an uploaded avatar, the stored URL of a provider picture. */
export function avatarDisplayUrl(source: string | null, url: string | null): string | null {
  if (!url) return null;
  const file = avatarFileName(source, url);
  return file ? dishThumbUrl(file) : url;
}

function selfOf(actor: Actor): string {
  if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
  return actor.id;
}

/** Outside the transaction: check size and content, make the WebP copies and write them. */
export function prepareAvatar(
  db: Db,
  actor: Actor,
  bytes: Uint8Array,
  uploadsDir: string,
): Promise<PreparedAvatar> {
  const id = selfOf(actor);
  return prepareImageFile("avatar", bytes, uploadsDir, () => {
    if (!db.select({ id: user.staffAccountId }).from(user).where(eq(user.staffAccountId, id)).get())
      throw new DomainError("NOT_FOUND");
  });
}

export const cleanupAvatar = cleanupImageFile;

/** Inside the transaction: point the user at the new file; the old uploaded file is deleted after the commit. */
export function setAvatar(tx: Tx, clock: Clock, actor: Actor, prepared: PreparedAvatar): void {
  const id = selfOf(actor);
  const row = tx.db.select().from(user).where(eq(user.staffAccountId, id)).get();
  if (!row) throw new DomainError("NOT_FOUND");
  tx.db
    .update(user)
    .set({
      avatarSource: "uploaded",
      avatarUrl: `${URL_PREFIX}${prepared.fileName}`,
      updatedAt: iso(clock.now()),
    })
    .where(eq(user.staffAccountId, id))
    .run();
  removeUploadAfterCommit(tx, "avatar", prepared.uploadsDir, avatarFileName(row.avatarSource, row.avatarUrl));
}

/** Remove the avatar (back to the default initials); a user with none changes nothing. Returns whether it changed. */
export function clearAvatar(tx: Tx, clock: Clock, actor: Actor, uploadsDir: string): boolean {
  const id = selfOf(actor);
  const row = tx.db.select().from(user).where(eq(user.staffAccountId, id)).get();
  if (!row) throw new DomainError("NOT_FOUND");
  if (!row.avatarUrl) return false;
  tx.db
    .update(user)
    .set({ avatarSource: null, avatarUrl: null, updatedAt: iso(clock.now()) })
    .where(eq(user.staffAccountId, id))
    .run();
  removeUploadAfterCommit(tx, "avatar", uploadsDir, avatarFileName(row.avatarSource, row.avatarUrl));
  return true;
}

/** Start-up cleanup: delete `avatar-*` files (and `.tmp` leftovers) that no user references. */
export function purgeOrphanAvatars(db: Db, uploadsDir: string, warn?: (message: string) => void): string[] {
  const referenced = new Set(
    db
      .select({ source: user.avatarSource, url: user.avatarUrl })
      .from(user)
      .all()
      .flatMap((r) => {
        const file = avatarFileName(r.source, r.url);
        return file ? [file] : [];
      }),
  );
  return purgeOrphans("avatar", uploadsDir, referenced, warn);
}
