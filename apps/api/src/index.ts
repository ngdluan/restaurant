import { createDatabase } from "./db";
import { RestaurantRepository } from "./repository";
import { createApp } from "./app";

const secret = process.env.SESSION_SECRET;
const origin = process.env.PUBLIC_ORIGIN;
if (!secret || secret.length < 32 || !origin)
  throw new Error("Cần SESSION_SECRET (tối thiểu 32 ký tự) và PUBLIC_ORIGIN");
const { sqlite } = createDatabase(
  process.env.DATABASE_PATH ?? "restaurant.sqlite",
);
const app = createApp(new RestaurantRepository(sqlite), { origin, secret });
app.listen({
  port: Number(process.env.API_PORT ?? 3001),
  hostname: "127.0.0.1",
});
console.log("API local đang chạy");
