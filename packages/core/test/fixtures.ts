// Test data builder (unit-test-instructions.md). FAKE DATA ONLY: no real customer data (project.md).
import type { Role } from "@app/contracts";
import { type AppDatabase, nameKey, openDatabase, schema, tableNameKey } from "@app/db";
import { FakeClock } from "../src/clock.ts";
import { ulid } from "../src/ids.ts";

export const TEST_PASSWORD = process.env.SEED_STAFF_PASSWORD ?? "test-only-password";

let cachedHash: string | null = null;
async function passwordHash(): Promise<string> {
  // Cheap bcrypt-free argon2id parameters keep tests fast; production uses Bun defaults.
  cachedHash ??= await Bun.password.hash(TEST_PASSWORD, {
    algorithm: "argon2id",
    memoryCost: 1024,
    timeCost: 1,
  });
  return cachedHash;
}

export interface Fixture {
  database: AppDatabase;
  clock: FakeClock;
  accounts: Record<"kitchen" | "manager" | "waiter" | "owner", { id: string; username: string; role: Role }>;
  tables: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  dishes: { id: string; name: string; price: number; categoryId: string }[];
}

export const FIXTURE_DISHES = [
  { name: "Phở Bò (Beef Pho)", price: 65000, category: 0 },
  { name: "Bún Chả (Grilled Pork Noodles)", price: 60000, category: 0 },
  { name: "Cơm Tấm (Broken Rice)", price: 55000, category: 1 },
  { name: "Gỏi Cuốn (Fresh Spring Rolls)", price: 40000, category: 2 },
  { name: "Cà Phê Sữa Đá (Iced Milk Coffee)", price: 30000, category: 3 },
  { name: "Trà Đá (Iced Tea)", price: 10000, category: 3 },
];

export async function createFixture(path = ":memory:"): Promise<Fixture> {
  const database = openDatabase(path, { migrate: true });
  const clock = new FakeClock("2026-12-08T02:00:00.000Z");
  const hash = await passwordHash();
  const now = clock.now().toISOString();

  const mk = (username: string, role: Role, isOwner = false) => ({ id: ulid(), username, role, isOwner });
  const accounts = {
    kitchen: mk("kitchen", "Kitchen"),
    manager: mk("manager", "Manager"),
    waiter: mk("waiter", "Waiter"),
    owner: mk("owner", "SuperAdmin", true),
  };
  const tables = [
    { id: ulid(), name: "1" },
    { id: ulid(), name: "2" },
  ];
  const categories = ["Noodles", "Rice", "Sides", "Drinks"].map((name) => ({ id: ulid(), name }));
  const dishes = FIXTURE_DISHES.map((d) => ({
    id: ulid(),
    name: d.name,
    price: d.price,
    categoryId: (categories[d.category] ?? categories[0])?.id ?? "",
  }));

  database.writeTx(({ db }) => {
    for (const a of Object.values(accounts)) {
      db.insert(schema.staffAccount)
        .values({
          staffAccountId: a.id,
          username: a.username,
          displayName: `${a.role} (test)`,
          passwordHash: hash,
          role: a.role,
          isOwner: a.isOwner,
          createdAt: now,
        })
        .run();
    }
    db.insert(schema.shopSettings)
      .values({ shopSettingsId: ulid(), name: "Test Shop", primaryColor: "#B4532A" })
      .run();
    for (const t of tables)
      db.insert(schema.diningTable)
        .values({ tableId: t.id, name: t.name, nameKey: tableNameKey(t.name) })
        .run();
    categories.forEach((c, i) => {
      db.insert(schema.category)
        .values({ categoryId: c.id, name: c.name, nameKey: nameKey(c.name), sortOrder: i + 1 })
        .run();
    });
    for (const d of dishes) {
      db.insert(schema.dish)
        .values({
          dishId: d.id,
          categoryId: d.categoryId,
          name: d.name,
          nameKey: nameKey(d.name),
          description: `${d.name} (test)`,
          discountPct: 0,
          sellingPrice: d.price,
        })
        .run();
    }
  });

  return { database, clock, accounts, tables, categories, dishes };
}

// ---------- wired core + actors (used by the block tests) ----------
import type { Actor } from "@app/contracts";
import { createCore } from "../src/index.ts";

export type TestCore = ReturnType<typeof createCore>;

export interface CoreFixture extends Fixture {
  core: TestCore;
  actors: {
    manager: Actor;
    owner: Actor;
    waiter: Actor;
    kitchen: Actor;
  };
}

export async function createCoreFixture(path = ":memory:"): Promise<CoreFixture> {
  const fx = await createFixture(path);
  const core = createCore({ database: fx.database, clock: fx.clock });
  const staff = (a: Fixture["accounts"]["manager"]): Actor => ({
    kind: "staff",
    id: a.id,
    role: a.role,
    displayName: `${a.role} (test)`,
  });
  return {
    ...fx,
    core,
    actors: {
      manager: staff(fx.accounts.manager),
      owner: staff(fx.accounts.owner),
      waiter: staff(fx.accounts.waiter),
      kitchen: staff(fx.accounts.kitchen),
    },
  };
}
