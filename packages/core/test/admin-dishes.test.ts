import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Actor } from "@app/contracts";
import { type Db, schema } from "@app/db";
import { eq } from "drizzle-orm";
import { createDish, deleteDish, listAdminDishes, listOnSale, patchDish } from "../src/menu-catalog/index.ts";
import { newUploadName } from "../src/uploads/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError, openWithGuest, placeOrder } from "./scenario.ts";

let fx: CoreFixture;
let dir: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  dir = mkdtempSync(join(tmpdir(), "u3-dishes-"));
});
afterEach(() => {
  fx.database.close();
  rmSync(dir, { recursive: true, force: true });
});

const inCart = (db: Db, dishId: string) => fx.core.sharedCart.dishInAnyCart(db, dishId);
const cat = () => fx.categories[0]?.id ?? "";
const valid = (over: Record<string, unknown> = {}) =>
  ({ name: "Bánh Mì", categoryId: cat(), sellingPrice: 30000, ...over }) as never;
const create = (body: Record<string, unknown>, actor: Actor = fx.actors.manager) =>
  fx.database.writeTx((tx) => createDish(tx, actor, valid(body)));
const patch = (id: string, body: Record<string, unknown>, actor: Actor = fx.actors.manager) =>
  fx.database.writeTx((tx) => patchDish(tx, actor, id, body as never));
const remove = (id: string, actor: Actor = fx.actors.manager) =>
  fx.database.writeTx((tx) => deleteDish(tx, actor, id, dir, inCart));
const fieldsOf = (fn: () => unknown) =>
  (expectDomainError(fn, "VALIDATION_FAILED").details as { fields: Record<string, string> }).fields;
const row = (id: string) => fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, id)).get();

describe("U3 dishes: create (BR15.1-BR15.3, BR15.8)", () => {
  test("AC1.4.1 a full dish is created with trimmed text, computed discount, no embedding", () => {
    const { dish, info } = create({
      name: "  Bánh Mì  ",
      description: " crisp ",
      sellingPrice: 30000,
      originalPrice: 40000,
      kcal: 450,
      bestPick: true,
    });
    expect(dish).toMatchObject({
      name: "Bánh Mì",
      description: "crisp",
      discountPct: 25,
      kcal: 450,
      bestPick: true,
      hidden: false,
      soldOut: false,
      archived: false,
      everOrdered: false,
      imageUrl: null,
    });
    expect(info).toEqual({ action: "dish.create", targetId: dish.dishId });
    expect(row(dish.dishId)?.embedding).toBeNull();
    expect(listOnSale(fx.database.db).dishes.some((d) => d.dishId === dish.dishId)).toBe(true);
  });

  test("BR15.3 discountPct and embedding sent by the client are ignored; the server computes it", () => {
    const { dish } = create({
      originalPrice: 30000,
      discountPct: 99,
      embedding: [1, 2],
      nameKey: "x",
      archived: true,
    });
    expect(dish.discountPct).toBe(0);
    expect(dish.archived).toBe(false);
    expect(row(dish.dishId)?.nameKey).toBe("bánh mì");
    expect(row(dish.dishId)?.embedding).toBeNull();
    expect(create({ name: "Rounded", originalPrice: 3, sellingPrice: 1 }).dish.discountPct).toBe(67);
    expect(create({ name: "Half", originalPrice: 8, sellingPrice: 5 }).dish.discountPct).toBe(38); // 37.5 up
    expect(create({ name: "Deep", originalPrice: 1000, sellingPrice: 0 }).dish.discountPct).toBe(100); // no 90% cap
  });

  test("BR15.1 every invalid field is reported at once, one message per field", () => {
    const fields = fieldsOf(() =>
      create({
        name: "   ",
        description: "x".repeat(501),
        sellingPrice: -1,
        originalPrice: 100_000_001,
        kcal: 10_001,
        categoryId: "missing",
        ingredientIds: ["nope"],
      }),
    );
    expect(Object.keys(fields).sort()).toEqual([
      "categoryId",
      "description",
      "ingredientIds",
      "kcal",
      "name",
      "originalPrice",
      "sellingPrice",
    ]);
  });

  test("BR15.1 price must be a whole number 0..100,000,000, name at most 80, kcal blank or 0..10,000", () => {
    expect(fieldsOf(() => create({ sellingPrice: 1.5 })).sellingPrice).toBeDefined();
    expect(fieldsOf(() => create({ sellingPrice: "10" })).sellingPrice).toBeDefined();
    expect(fieldsOf(() => create({ name: "x".repeat(81) })).name).toBeDefined();
    expect(create({ name: "x".repeat(80), sellingPrice: 100_000_000, kcal: 10_000 }).dish.sellingPrice).toBe(
      100_000_000,
    );
    expect(create({ name: "Zero", sellingPrice: 0, kcal: 0 }).dish.kcal).toBe(0);
    expect(create({ name: "Blank", kcal: null }).dish.kcal).toBeNull();
  });

  test("BR15.3 a selling price above the original price is an error on the selling price field", () => {
    expect(fieldsOf(() => create({ sellingPrice: 50000, originalPrice: 40000 })).sellingPrice).toBe(
      "Selling price cannot be higher than the original price.",
    );
    expect(create({ name: "Equal", sellingPrice: 40000, originalPrice: 40000 }).dish.discountPct).toBe(0);
  });

  test("BR15.1 category must exist and not be archived; at most 30 distinct existing ingredients", () => {
    fx.database.writeTx(({ db }) =>
      db
        .update(schema.category)
        .set({ archived: true })
        .where(eq(schema.category.categoryId, fx.categories[1]?.id ?? ""))
        .run(),
    );
    expect(fieldsOf(() => create({ categoryId: fx.categories[1]?.id })).categoryId).toBeDefined();
    const ids = fx.database.writeTx(({ db }) => {
      const made = Array.from({ length: 31 }, (_, i) => ({
        ingredientId: `ING${String(i).padStart(3, "0")}`,
        name: `Ing ${i}`,
        nameKey: `ing ${i}`,
      }));
      db.insert(schema.ingredient).values(made).run();
      return made.map((m) => m.ingredientId);
    });
    expect(fieldsOf(() => create({ ingredientIds: ids })).ingredientIds).toBe("Up to 30 ingredients");
    expect(fieldsOf(() => create({ ingredientIds: [ids[0], ids[0]] })).ingredientIds).toBeDefined();
    expect(create({ ingredientIds: ids.slice(0, 30) }).dish.ingredientIds).toHaveLength(30);
  });

  test("BR15.2 the name is unique across the whole menu, any case, any category", () => {
    create({ name: "Bánh Mì" });
    for (const clash of ["bánh mì", " BÁNH MÌ ", "Phở Bò (Beef Pho)"]) {
      const e = expectDomainError(
        () => create({ name: clash, categoryId: fx.categories[3]?.id }),
        "NAME_TAKEN",
      );
      expect(e.message).toBe("This dish name is taken.");
      expect(e.details).toEqual({ fields: { name: "This dish name is taken." } });
    }
  });

  test("BR18.1 the guest menu and the admin list put dishes in the same order, by normalized name (Vietnamese names too)", () => {
    const names = ["Zebra Soup", "apple Pie", "Ếch Chiên", "đậu Hũ", "Bún Bò", "bánh Mì"];
    for (const name of names) create({ name });
    const guest = listOnSale(fx.database.db)
      .dishes.filter((d) => names.includes(d.name))
      .map((d) => d.name);
    const admin = listAdminDishes(fx.database.db)
      .filter((d) => names.includes(d.name))
      .map((d) => d.name);
    expect(guest).toEqual(admin);
    // Case does not matter: "apple Pie" is not after "Zebra Soup" as plain byte order would put it.
    expect(guest.indexOf("apple Pie")).toBeLessThan(guest.indexOf("Zebra Soup"));
  });

  test("BR15.2 an archived dish does not hold its name", () => {
    const first = create({ name: "Seasonal" }).dish;
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ archived: true }).where(eq(schema.dish.dishId, first.dishId)).run(),
    );
    expect(create({ name: "seasonal" }).dish.name).toBe("seasonal");
  });
});

describe("U3 dishes: list and edit (BR15.1-BR15.3, BR15.7)", () => {
  test("AC1.4.4 the admin list holds every dish that is not archived, hidden and sold-out ones too", () => {
    fx.database.writeTx(({ db }) => {
      db.update(schema.dish)
        .set({ hidden: true })
        .where(eq(schema.dish.dishId, fx.dishes[0]?.id ?? ""))
        .run();
      db.update(schema.dish)
        .set({ archived: true })
        .where(eq(schema.dish.dishId, fx.dishes[1]?.id ?? ""))
        .run();
    });
    const list = listAdminDishes(fx.database.db);
    expect(list).toHaveLength(5);
    expect(list.find((d) => d.dishId === fx.dishes[0]?.id)?.hidden).toBe(true);
    expect(list.some((d) => d.dishId === fx.dishes[1]?.id)).toBe(false);
  });

  test("BR15.7 a patch changes only the fields sent and logs their names, never values", () => {
    const id = fx.dishes[0]?.id ?? "";
    const before = row(id);
    const { dish, info } = patch(id, { sellingPrice: 70000, bestPick: true });
    expect(dish.sellingPrice).toBe(70000);
    expect(dish.bestPick).toBe(true);
    expect(dish.name).toBe(before?.name ?? "");
    expect(info).toEqual({ action: "dish.update", targetId: id, fields: ["sellingPrice", "bestPick"] });
  });

  test("BR15.3 discount is recomputed from stored and sent prices; sending a price below the stored original fails", () => {
    const id = fx.dishes[0]?.id ?? "";
    expect(patch(id, { originalPrice: 100000, sellingPrice: 75000 }).dish.discountPct).toBe(25);
    expect(patch(id, { sellingPrice: 50000 }).dish.discountPct).toBe(50); // original kept
    expect(fieldsOf(() => patch(id, { originalPrice: 40000 })).sellingPrice).toBeDefined(); // below stored 50000
    expect(patch(id, { originalPrice: null }).dish.discountPct).toBe(0);
    expect(patch(id, { discountPct: 77 }).info).toBeNull(); // client value ignored, nothing changed
    expect(row(id)?.discountPct).toBe(0);
  });

  test("BR15.2 renaming to another dish's name is NAME_TAKEN; the own name in another case is fine; no-op logs nothing", () => {
    const id = fx.dishes[0]?.id ?? "";
    expectDomainError(() => patch(id, { name: fx.dishes[1]?.name }), "NAME_TAKEN");
    expect(patch(id, { name: (fx.dishes[0]?.name ?? "").toUpperCase() }).info?.fields).toEqual(["name"]);
    expect(patch(id, { name: (fx.dishes[0]?.name ?? "").toUpperCase() }).info).toBeNull();
  });

  test("BR15.7 a patch never touches hidden, sold-out or the image; an archived or unknown dish is NOT_FOUND", () => {
    const id = fx.dishes[0]?.id ?? "";
    patch(id, { hidden: true, soldOut: true, imagePath: "x" });
    expect(row(id)).toMatchObject({ hidden: false, soldOut: false, imagePath: null });
    expectDomainError(() => patch("missing", { bestPick: true }), "NOT_FOUND");
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ archived: true }).where(eq(schema.dish.dishId, id)).run(),
    );
    expectDomainError(() => patch(id, { bestPick: true }), "NOT_FOUND");
  });

  test("BR15.1 a failed patch changes nothing", () => {
    const id = fx.dishes[0]?.id ?? "";
    const before = row(id);
    expect(fieldsOf(() => patch(id, { bestPick: true, kcal: 99999 })).kcal).toBeDefined();
    expect(row(id)).toEqual(before);
  });
});

describe("U3 dishes: delete or archive (BR15.6)", () => {
  test("AC1.4.6 a dish never ordered and in no cart is deleted for real, its image file goes after commit", () => {
    const made = create({ name: "Temp" }).dish;
    const file = newUploadName("dish", "png");
    writeFileSync(join(dir, file), new Uint8Array([1]));
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ imagePath: file }).where(eq(schema.dish.dishId, made.dishId)).run(),
    );
    const { result, info } = remove(made.dishId);
    expect(result).toEqual({ result: "deleted" });
    expect(info).toEqual({ action: "dish.delete", targetId: made.dishId });
    expect(row(made.dishId)).toBeUndefined();
    expect(existsSync(join(dir, file))).toBe(false);
  });

  test("BR15.6 an ever-ordered dish is archived: row kept, off every list, name freed", () => {
    const s = openWithGuest(fx);
    placeOrder(fx, s, [{ dish: 0, quantity: 1 }]);
    const id = fx.dishes[0]?.id ?? "";
    expect(row(id)?.everOrdered).toBe(true);
    expect(remove(id).result).toEqual({ result: "archived" });
    expect(row(id)?.archived).toBe(true);
    expect(listAdminDishes(fx.database.db).some((d) => d.dishId === id)).toBe(false);
    expect(create({ name: fx.dishes[0]?.name }).dish.name).toBe(fx.dishes[0]?.name ?? "");
  });

  test("BR15.6 a dish still in a cart line is archived, not deleted (foreign key stays valid)", () => {
    const s = openWithGuest(fx);
    const id = fx.dishes[2]?.id ?? "";
    fx.database.writeTx((tx) =>
      fx.core.sharedCart.addLine(tx, s.guest, s.sessionId, { dishId: id, quantity: 1 }),
    );
    expect(row(id)?.everOrdered).toBe(false);
    expect(remove(id).result).toEqual({ result: "archived" });
    expect(row(id)?.archived).toBe(true);
    expect(fx.core.sharedCart.getCart(fx.database.db, s.sessionId).lines).toHaveLength(1);
  });

  test("BR15.6 an archived or unknown dish gives NOT_FOUND; a failure after the delete rolls everything back", () => {
    const made = create({ name: "Temp" }).dish;
    expect(() =>
      fx.database.writeTx((tx) => {
        deleteDish(tx, fx.actors.manager, made.dishId, dir, inCart);
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(row(made.dishId)).toBeDefined();
    remove(made.dishId);
    expectDomainError(() => remove(made.dishId), "NOT_FOUND");
    expectDomainError(() => remove("missing"), "NOT_FOUND");
  });
});

describe("U3 dishes: who may write (BR15.9)", () => {
  test("SuperAdmin and Manager may; Waiter, Kitchen and a guest device may not", () => {
    expect(create({ name: "By owner" }, fx.actors.owner).dish.name).toBe("By owner");
    const s = openWithGuest(fx);
    const id = fx.dishes[0]?.id ?? "";
    const events = captureEvents(fx);
    for (const actor of [fx.actors.waiter, fx.actors.kitchen, s.guest]) {
      expectDomainError(() => create({ name: "Nope" }, actor), "FORBIDDEN");
      expectDomainError(() => patch(id, { bestPick: true }, actor), "FORBIDDEN");
      expectDomainError(() => remove(id, actor), "FORBIDDEN");
    }
    expect(events).toHaveLength(0);
    expect(row(id)?.bestPick).toBe(false);
  });
});
