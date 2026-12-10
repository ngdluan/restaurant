import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { id, instant } from "./columns.ts";

// ApiLayer technical table (contract "Idempotency", R-02/R-09/R-10). Not business data; deleted after 24 h.
export const idempotencyRecord = sqliteTable(
  "idempotency_record",
  {
    actorKind: text("actor_kind", { enum: ["staff", "device", "joinCode"] }).notNull(),
    actorId: text("actor_id").notNull(),
    method: text("method").notNull(),
    routeTemplate: text("route_template").notNull(),
    key: text("key").notNull(),
    requestHash: text("request_hash").notNull(),
    status: integer("status").notNull(),
    responseBody: text("response_body", { mode: "json" }).$type<unknown>().notNull(),
    guestDeviceId: id("guest_device_id"),
    createdAt: instant("created_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.actorKind, t.actorId, t.method, t.routeTemplate, t.key] }),
    index("idempotency_record_created").on(t.createdAt),
  ],
);
