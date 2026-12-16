// Email rules shared by account creation, self profile edits and admin profile edits (FR1.6, FR2.2).
// The `user.email` column is unique (index `user_email_unique`), so a clash is a business error, not a crash.
import { DomainError, isValidEmail, normalizeEmail } from "@app/contracts";
import type { Tx } from "@app/db";
import { user } from "@app/db/schema/staff-access";
import { and, eq, ne } from "drizzle-orm";

/**
 * Normalise (trim, lower-case), validate the shape and length, and make sure no other account uses it.
 * `exceptUserId` is the account being edited, so keeping one's own email is not a clash.
 * Throws INVALID_EMAIL / EMAIL_TAKEN with a field error the form can show next to the input.
 */
export function resolveEmail(tx: Tx, raw: string, exceptUserId?: string): string {
  const email = normalizeEmail(raw);
  if (!isValidEmail(email)) {
    throw new DomainError("INVALID_EMAIL", { fields: { email: "Enter a valid email address." } });
  }
  const clash = tx.db
    .select({ id: user.staffAccountId })
    .from(user)
    .where(
      exceptUserId
        ? and(eq(user.email, email), ne(user.staffAccountId, exceptUserId))
        : eq(user.email, email),
    )
    .get();
  if (clash) throw new DomainError("EMAIL_TAKEN", { fields: { email: "This email is already used." } });
  return email;
}

/** Validate a display name the way account creation does (1-60 characters after trimming). */
export function resolveDisplayName(raw: string): string {
  const displayName = raw.trim();
  if (displayName.length < 1 || displayName.length > 60) {
    throw new DomainError("VALIDATION_FAILED", { fields: { displayName: "Enter 1-60 characters" } });
  }
  return displayName;
}
