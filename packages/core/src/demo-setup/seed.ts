import type { AppDatabase } from "@app/db";
import { nameKey, schema } from "@app/db";
import { and, eq } from "drizzle-orm";
import { type Clock, iso, systemClock } from "../clock.ts";
import { ulid } from "../ids.ts";
import {
  SEED_ACCOUNTS,
  SEED_CATEGORIES,
  SEED_DISHES,
  SEED_INGREDIENTS,
  SEED_SHOP,
  SEED_TABLES,
} from "./data.ts";

export class SeedError extends Error {}

export interface SeedReport {
  accountsCreated: number;
  tablesCreated: number;
  categoriesCreated: number;
  dishesCreated: number;
  ingredientsCreated: number;
}

/**
 * DemoSetup (BR2.1, BR2.2): idempotent upsert by natural key. Re-running creates no duplicates
 * and never changes an existing account's password. Stops BEFORE writing if the password is missing.
 */
export async function runSeed(
  database: AppDatabase,
  password: string | undefined,
  clock: Clock = systemClock,
): Promise<SeedReport> {
  if (!password || password.trim() === "") throw new SeedError("SEED_STAFF_PASSWORD is not set");
  // Hash outside the (synchronous) transaction.
  const passwordHash = await Bun.password.hash(password, { algorithm: "argon2id" });
  const now = iso(clock.now());
  const report: SeedReport = {
    accountsCreated: 0,
    tablesCreated: 0,
    categoriesCreated: 0,
    dishesCreated: 0,
    ingredientsCreated: 0,
  };

  database.writeTx(({ db }) => {
    for (const a of SEED_ACCOUNTS) {
      const existing = db
        .select()
        .from(schema.staffAccount)
        .where(eq(schema.staffAccount.username, a.username))
        .get();
      if (existing) continue;
      db.insert(schema.staffAccount)
        .values({
          staffAccountId: ulid(),
          username: a.username,
          displayName: a.displayName,
          passwordHash,
          role: a.role,
          isOwner: a.isOwner ?? false,
          createdAt: now,
        })
        .run();
      report.accountsCreated++;
    }

    if (!db.select().from(schema.shopSettings).get()) {
      db.insert(schema.shopSettings)
        .values({ shopSettingsId: ulid(), ...SEED_SHOP })
        .run();
    }

    for (const t of SEED_TABLES) {
      const key = nameKey(t.name);
      const existing = db
        .select()
        .from(schema.diningTable)
        .where(and(eq(schema.diningTable.nameKey, key), eq(schema.diningTable.archived, false)))
        .get();
      if (existing) continue;
      db.insert(schema.diningTable)
        .values({ tableId: ulid(), nameKey: key, ...t })
        .run();
      report.tablesCreated++;
    }

    const categoryIds = new Map<string, string>();
    for (const c of SEED_CATEGORIES) {
      const key = nameKey(c.name);
      const existing = db
        .select()
        .from(schema.category)
        .where(and(eq(schema.category.nameKey, key), eq(schema.category.archived, false)))
        .get();
      if (existing) {
        categoryIds.set(c.name, existing.categoryId);
        continue;
      }
      const categoryId = ulid();
      db.insert(schema.category)
        .values({ categoryId, nameKey: key, ...c })
        .run();
      categoryIds.set(c.name, categoryId);
      report.categoriesCreated++;
    }

    const ingredientIds = new Map<string, string>();
    for (const i of SEED_INGREDIENTS) {
      const key = nameKey(i.name);
      const existing = db.select().from(schema.ingredient).where(eq(schema.ingredient.nameKey, key)).get();
      if (existing) {
        ingredientIds.set(i.name, existing.ingredientId);
        continue;
      }
      const ingredientId = ulid();
      db.insert(schema.ingredient)
        .values({ ingredientId, nameKey: key, ...i })
        .run();
      ingredientIds.set(i.name, ingredientId);
      report.ingredientsCreated++;
    }

    for (const d of SEED_DISHES) {
      const key = nameKey(d.name);
      const existing = db
        .select()
        .from(schema.dish)
        .where(and(eq(schema.dish.nameKey, key), eq(schema.dish.archived, false)))
        .get();
      if (existing) continue;
      const categoryId = categoryIds.get(d.category);
      if (!categoryId) throw new SeedError(`Unknown category ${d.category}`);
      db.insert(schema.dish)
        .values({
          dishId: ulid(),
          categoryId,
          name: d.name,
          nameKey: key,
          description: d.description,
          sellingPrice: d.price,
          discountPct: 0,
          bestPick: d.bestPick ?? false,
          ingredientIds: d.ingredients.map((n) => {
            const id = ingredientIds.get(n);
            if (!id) throw new SeedError(`Unknown ingredient ${n}`);
            return id;
          }),
        })
        .run();
      report.dishesCreated++;
    }
  });
  return report;
}
