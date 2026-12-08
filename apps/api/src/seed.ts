import { createDatabase } from "./db";
import { staff, tables, menu } from "./schema";
export async function seed(
  db: ReturnType<typeof createDatabase>["db"],
  passwords: { manager: string; kitchen: string },
) {
  db.insert(tables)
    .values({ id: "table-1", label: "1" })
    .onConflictDoNothing()
    .run();
  db.insert(menu)
    .values([
      { id: "tea", name: "Trà đào", price: 35000, available: true },
      { id: "coffee", name: "Cà phê sữa", price: 39000, available: true },
    ])
    .onConflictDoNothing()
    .run();
  for (const role of ["manager", "kitchen"] as const) {
    const credentialHash = await Bun.password.hash(passwords[role]);
    db.insert(staff)
      .values({ id: role, username: role, role, credentialHash })
      .onConflictDoNothing()
      .run();
  }
}
if (import.meta.main) {
  const manager = process.env.DEMO_MANAGER_PASSWORD;
  const kitchen = process.env.DEMO_KITCHEN_PASSWORD;
  if (!manager || !kitchen)
    throw new Error("Set DEMO_MANAGER_PASSWORD and DEMO_KITCHEN_PASSWORD");
  const { db, sqlite } = createDatabase(
    process.env.DATABASE_PATH ?? "restaurant.sqlite",
  );
  await seed(db, { manager, kitchen });
  sqlite.close();
}
