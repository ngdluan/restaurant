import { createDatabase } from "./db";

const { sqlite } = createDatabase(
  process.env.DATABASE_PATH ?? "restaurant.sqlite",
);
sqlite.close();
console.log("Migrations đã được áp dụng.");
