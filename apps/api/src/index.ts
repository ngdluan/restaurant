import { Elysia } from "elysia";
import { db, schema } from "@quan/db";

const app = new Elysia({ prefix: "/api" })
  .get("/health", () => ({ ok: true }))
  .get("/settings", () => {
    const rows = db.select().from(schema.settings).all();
    const s = rows[0];
    return {
      restaurantName: s?.restaurantName ?? "Quán Vị Quê",
      logo: s?.logoPath ?? null,
    };
  })
  .get("/menu", () => {
    const items = db
      .select({
        id: schema.menuItems.id,
        name: schema.menuItems.name,
        price: schema.menuItems.price,
        available: schema.menuItems.available,
        categoryName: schema.menuCategories.name,
      })
      .from(schema.menuItems)
      .innerJoin(
        schema.menuCategories,
        schema.menuCategories.id,
        schema.menuItems.categoryId,
      )
      .all();
    return items;
  });

const port = Number(process.env.PORT ?? 3000);
app.listen(port);
console.log(`API listening on http://${app.server?.hostname}:${port}`);
