import type { AppDatabase } from "@app/db";
import { schema } from "@app/db";
import { and, eq, isNull } from "drizzle-orm";
import { type Clock, iso, systemClock } from "../clock.ts";

export class ResetPasswordError extends Error {}

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

/** BR2.3: set a new salted hash and revoke every StaffSession of the account. Returns revoked count. */
export async function resetPassword(
  database: AppDatabase,
  username: string,
  newPassword: string,
  clock: Clock = systemClock,
): Promise<number> {
  if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
    throw new ResetPasswordError(`Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`);
  }
  const passwordHash = await Bun.password.hash(newPassword, { algorithm: "argon2id" });
  const now = iso(clock.now());
  return database.writeTx(({ db }) => {
    const account = db
      .select()
      .from(schema.staffAccount)
      .where(eq(schema.staffAccount.username, username))
      .get();
    if (!account) throw new ResetPasswordError(`No account named ${username}`);
    db.update(schema.staffAccount)
      .set({ passwordHash })
      .where(eq(schema.staffAccount.staffAccountId, account.staffAccountId))
      .run();
    const active = and(
      eq(schema.staffSession.staffAccountId, account.staffAccountId),
      isNull(schema.staffSession.revokedAt),
    );
    const count = db.select().from(schema.staffSession).where(active).all().length;
    db.update(schema.staffSession).set({ revokedAt: now }).where(active).run();
    return count;
  });
}
