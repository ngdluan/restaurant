// bun scripts/seed-large-menu.ts — loads a large menu into the DEMO database for the C1 / M4 load checks
// (NFR8.7, NFR8.8, NFR2.10): 15 categories, 60 ingredients, 200 dishes with up to 30 ingredients each, every name
// different by `nameKey`. Fake data only. Refuses to run on a database that is not the demo one. Safe to run twice.
import { discountPct } from "@app/contracts";
import { SEED_ACCOUNTS } from "@app/core/demo-setup/data";
import { ulid } from "@app/core/ids";
import { type AppDatabase, nameKey, openDatabase, schema } from "@app/db";
import { databasePath, fail, serverIsRunning } from "./lib/env.ts";

export class LargeSeedError extends Error {}

export interface LargeSeedOptions {
  categories?: number;
  ingredients?: number;
  dishes?: number;
  maxIngredientsPerDish?: number;
}

export interface LargeSeedReport {
  categoriesCreated: number;
  ingredientsCreated: number;
  dishesCreated: number;
}

/**
 * The demo database is the one `bun run seed` made: every account is one of the demo accounts (name and role as
 * seeded) and there is at least one of them. A database with any other account holds real people: refuse.
 */
export function assertDemoDatabase(database: AppDatabase): void {
  const accounts = database.db
    .select({ username: schema.staffAccount.username, displayName: schema.staffAccount.displayName })
    .from(schema.staffAccount)
    .all();
  if (accounts.length === 0)
    throw new LargeSeedError("this is not the demo database (no demo accounts; run `bun run seed` first)");
  const known = new Map(SEED_ACCOUNTS.map((a) => [a.username, a.displayName]));
  const stranger = accounts.find((a) => known.get(a.username ?? "") !== a.displayName);
  if (stranger)
    throw new LargeSeedError("this is not the demo database (it has an account the demo seed did not make)");
}

const STEMS = ["Pho", "Rice", "Noodle", "Roll", "Salad", "Soup", "Grill", "Stew", "Curry", "Wrap"];

/** Pure, deterministic names: different by `nameKey` for any index. */
export const categoryName = (i: number) => `Large Menu Category ${String(i + 1).padStart(2, "0")}`;
export const ingredientName = (i: number) => `Large Menu Ingredient ${String(i + 1).padStart(3, "0")}`;
export const dishName = (i: number) =>
  `Large Menu ${STEMS[i % STEMS.length]} ${String(i + 1).padStart(3, "0")}`;

/** Inserts what is missing (matched by nameKey), in one transaction. No guard here: the caller decides. */
export function seedLargeMenu(database: AppDatabase, options: LargeSeedOptions = {}): LargeSeedReport {
  const categories = options.categories ?? 15;
  const ingredients = options.ingredients ?? 60;
  const dishes = options.dishes ?? 200;
  const perDish = Math.min(30, options.maxIngredientsPerDish ?? 30, ingredients);
  const report: LargeSeedReport = { categoriesCreated: 0, ingredientsCreated: 0, dishesCreated: 0 };

  database.writeTx(({ db }) => {
    // This script has no drizzle-orm of its own (it is not a root dependency): read the small tables and match here.
    const existingCategories = db.select().from(schema.category).all();
    let nextOrder = Math.max(0, ...existingCategories.map((c) => c.sortOrder)) + 1;
    const categoryIds: string[] = [];
    for (let i = 0; i < categories; i++) {
      const key = nameKey(categoryName(i));
      const found = existingCategories.find((c) => c.nameKey === key && !c.archived);
      if (found) {
        categoryIds.push(found.categoryId);
        continue;
      }
      const categoryId = ulid();
      db.insert(schema.category)
        .values({ categoryId, name: categoryName(i), nameKey: key, sortOrder: nextOrder++ })
        .run();
      categoryIds.push(categoryId);
      report.categoriesCreated++;
    }

    const existingIngredients = db.select().from(schema.ingredient).all();
    const ingredientIds: string[] = [];
    for (let i = 0; i < ingredients; i++) {
      const key = nameKey(ingredientName(i));
      const found = existingIngredients.find((x) => x.nameKey === key);
      if (found) {
        ingredientIds.push(found.ingredientId);
        continue;
      }
      const ingredientId = ulid();
      db.insert(schema.ingredient)
        .values({ ingredientId, name: ingredientName(i), nameKey: key, unit: "g" })
        .run();
      ingredientIds.push(ingredientId);
      report.ingredientsCreated++;
    }

    const takenDishKeys = new Set(
      db
        .select()
        .from(schema.dish)
        .all()
        .filter((d) => !d.archived)
        .map((d) => d.nameKey),
    );
    for (let i = 0; i < dishes; i++) {
      const key = nameKey(dishName(i));
      if (takenDishKeys.has(key)) continue;
      const selling = 20000 + (i % 40) * 1000;
      const original = i % 5 === 0 ? selling + 10000 : null; // one in five carries a discount
      const count = i % 7 === 0 ? perDish : 1 + ((i * 7) % perDish); // some dishes use the maximum
      const used = Array.from(
        { length: Math.min(count, ingredientIds.length) },
        (_, k) => ingredientIds[(i + k) % ingredientIds.length] as string,
      );
      db.insert(schema.dish)
        .values({
          dishId: ulid(),
          categoryId: categoryIds[i % categoryIds.length] as string,
          name: dishName(i),
          nameKey: key,
          description: `Fake demo dish number ${i + 1}, made by seed-large-menu.`,
          sellingPrice: selling,
          originalPrice: original,
          discountPct: discountPct(original, selling),
          kcal: 100 + (i % 20) * 25,
          bestPick: i % 25 === 0,
          ingredientIds: used,
        })
        .run();
      report.dishesCreated++;
    }
  });
  return report;
}

if (import.meta.main) {
  if (await serverIsRunning())
    fail("the server is running; stop it first (`bun run demo` stops with Ctrl+C)");
  const database = openDatabase(databasePath(), { migrate: true });
  try {
    assertDemoDatabase(database);
    console.log(`seed-large-menu: done ${JSON.stringify(seedLargeMenu(database))}`);
  } catch (error) {
    fail(
      error instanceof LargeSeedError
        ? error.message
        : `seed-large-menu failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    database.close();
  }
}
