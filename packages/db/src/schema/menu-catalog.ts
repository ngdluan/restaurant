import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { flag, id, money } from "./columns.ts";

// MenuCatalog block (BR4.1). U1 creates every Dish column; U3 adds editing and the `name_key` columns.
export const category = sqliteTable(
  "category",
  {
    categoryId: id("category_id").primaryKey(),
    name: text("name").notNull(),
    /** U3: trimmed, NFC, Vietnamese-lowercase form of `name`; computed by the server (BR16.1). */
    nameKey: text("name_key").notNull().default(""),
    sortOrder: integer("sort_order").notNull(),
    archived: flag("archived").notNull().default(false),
    /** Dish-edit redesign (FR6.1): optional short description and one image (`cat-<hex>.webp`). */
    description: text("description"),
    imagePath: text("image_path"),
  },
  (t) => [uniqueIndex("category_active_name_key").on(t.nameKey).where(sql`${t.archived} = 0`)],
);

export const dish = sqliteTable(
  "dish",
  {
    dishId: id("dish_id").primaryKey(),
    categoryId: id("category_id")
      .notNull()
      .references(() => category.categoryId),
    name: text("name").notNull(),
    /** U3: same key as `category.nameKey`, unique over the whole menu among dishes that are not archived (BR15.2). */
    nameKey: text("name_key").notNull().default(""),
    description: text("description"),
    sellingPrice: money("selling_price").notNull(),
    originalPrice: money("original_price"),
    /** Nullable since U1 (SQLite cannot change it); U3 writes an integer on every save and reads null as 0. */
    discountPct: integer("discount_pct"),
    kcal: integer("kcal"),
    bestPick: flag("best_pick").notNull().default(false),
    imagePath: text("image_path"),
    hidden: flag("hidden").notNull().default(false),
    soldOut: flag("sold_out").notNull().default(false),
    archived: flag("archived").notNull().default(false),
    everOrdered: flag("ever_ordered").notNull().default(false),
    ingredientIds: text("ingredient_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
    embedding: text("embedding", { mode: "json" }).$type<number[]>(),
  },
  (t) => [
    index("dish_category").on(t.categoryId),
    uniqueIndex("dish_active_name_key").on(t.nameKey).where(sql`${t.archived} = 0`),
  ],
);

export const ingredient = sqliteTable(
  "ingredient",
  {
    ingredientId: id("ingredient_id").primaryKey(),
    name: text("name").notNull(),
    /** U3: replaces U1's case-sensitive unique index on `name` (BR17.1). Ingredients have no archive flag. */
    nameKey: text("name_key").notNull().default(""),
    unit: text("unit"),
    /** Dish-edit redesign (FR5.1): one image (`ing-<hex>.webp`) and the stock on hand in `unit`. */
    imagePath: text("image_path"),
    stockQty: real("stock_qty").notNull().default(0),
  },
  (t) => [uniqueIndex("ingredient_name_key").on(t.nameKey)],
);

/** Dish-edit redesign (FR2.3): the ordered gallery of a dish; sort order 0 is the cover and mirrors `dish.image_path`. */
export const dishImage = sqliteTable(
  "dish_image",
  {
    imageId: id("image_id").primaryKey(),
    dishId: id("dish_id")
      .notNull()
      .references(() => dish.dishId),
    imagePath: text("image_path").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [index("dish_image_dish").on(t.dishId, t.sortOrder)],
);

/** Dish-edit redesign (FR4.3): which ingredients a dish uses and how much of each (in the ingredient's unit). */
export const dishIngredient = sqliteTable(
  "dish_ingredient",
  {
    dishId: id("dish_id")
      .notNull()
      .references(() => dish.dishId),
    ingredientId: id("ingredient_id")
      .notNull()
      .references(() => ingredient.ingredientId),
    quantity: real("quantity").notNull(),
  },
  (t) => [primaryKey({ columns: [t.dishId, t.ingredientId] })],
);
