import { defineConfig } from "drizzle-kit";

// drizzle-kit only generates SQL migration files from the schema; it never touches data/app.db.
export default defineConfig({
  dialect: "sqlite",
  schema: "./packages/db/src/schema/index.ts",
  out: "./packages/db/drizzle",
});
