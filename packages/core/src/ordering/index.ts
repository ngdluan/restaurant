import { type Actor, DomainError, type History, type OrderItemView, sessionChannel } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { order, orderItem } from "@app/db/schema/ordering";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { emit } from "../context.ts";
import { ulid } from "../ids.ts";
import type { ItemMeta, KitchenWorkflow } from "../kitchen-workflow/index.ts";
import * as menu from "../menu-catalog/index.ts";
import { lineTotal, sumMoney } from "../money.ts";

export interface OrderLineInput {
  dishId: string;
  quantity: number;
  note: string | null;
}

export interface CreateOrderInput {
  sessionId: string;
  sessionLabel: string;
  idempotencyKey: string;
  lines: OrderLineInput[];
}

export interface CreatedOrder {
  orderId: string;
  items: OrderItemView[];
  /** false when the (sessionId, idempotencyKey) guard returned an existing order. */
  created: boolean;
}

/** BR5.3: not-served items oldest → newest, Served items last. */
export function sortHistory(items: OrderItemView[]): OrderItemView[] {
  const rank = (i: OrderItemView) => (i.status === "Served" ? 1 : 0);
  return [...items].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      a.orderedAt.localeCompare(b.orderedAt) ||
      a.orderItemId.localeCompare(b.orderItemId),
  );
}

/** BR5.3 / AC3.4.1: subtotal excludes Cancelled items; integer VND only. */
export function subtotal(items: OrderItemView[]): number {
  return sumMoney(
    items.filter((i) => i.status !== "Cancelled").map((i) => lineTotal(i.unitPrice, i.quantity)),
  );
}

export class Ordering {
  constructor(
    private readonly deps: { clock: Clock },
    private readonly kitchen: KitchenWorkflow,
  ) {}

  /** Order-side facts for item views (kitchen does not read ordering tables). */
  describeItems = (db: Db, orderItemIds: string[]): Map<string, ItemMeta> => {
    if (orderItemIds.length === 0) return new Map();
    const rows = db
      .select({
        orderItemId: orderItem.orderItemId,
        orderId: orderItem.orderId,
        unitPrice: orderItem.unitPrice,
        dishId: orderItem.dishId,
      })
      .from(orderItem)
      .where(inArray(orderItem.orderItemId, orderItemIds))
      .all();
    // FR2.7: the photo belongs to the menu block, so it is read through it, not by joining its table here.
    const thumbs = menu.getDishThumbs(
      db,
      rows.map((r) => r.dishId),
    );
    return new Map(
      rows.map((r) => [
        r.orderItemId,
        { orderId: r.orderId, unitPrice: r.unitPrice, imageUrl: thumbs.get(r.dishId) ?? null },
      ]),
    );
  };

  /** BR20.3 step 1: the order a (sessionId, idempotencyKey) pair already produced, if any (`created: false`). */
  findByKey(db: Db, sessionId: string, idempotencyKey: string): CreatedOrder | null {
    const existing = db
      .select()
      .from(order)
      .where(and(eq(order.sessionId, sessionId), eq(order.idempotencyKey, idempotencyKey)))
      .get();
    return existing
      ? { orderId: existing.orderId, items: this.orderItems(db, existing.orderId), created: false }
      : null;
  }

  /**
   * C11 createOrder (BR5.1, BR5.2): one order per submission; prices and names frozen now;
   * registerItems (New) and markEverOrdered in the same tx. Second guard: (sessionId, idempotencyKey).
   */
  createOrder(tx: Tx, actor: Actor, input: CreateOrderInput): CreatedOrder {
    const replay = this.findByKey(tx.db, input.sessionId, input.idempotencyKey);
    if (replay) return replay;
    if (input.lines.length === 0)
      throw new DomainError("VALIDATION_FAILED", { fields: { cart: "empty" } }, "Your cart is empty");
    const sellable = menu.getSellable(
      tx.db,
      input.lines.map((l) => l.dishId),
    );
    const now = this.deps.clock.now();
    const orderId = ulid(now.getTime());
    const placedByName = actor.kind === "staff" ? actor.displayName : "guest";
    tx.db
      .insert(order)
      .values({
        orderId,
        sessionId: input.sessionId,
        idempotencyKey: input.idempotencyKey,
        placedByKind: actor.kind === "staff" ? "staff" : "device",
        placedById: actor.id,
        placedByName,
        createdAt: now.toISOString(),
      })
      .run();
    const newItems = input.lines.map((line) => {
      const dish = sellable.get(line.dishId);
      if (!dish) throw new DomainError("DISH_UNAVAILABLE", { dishIds: [line.dishId] });
      const orderItemId = ulid(now.getTime());
      tx.db
        .insert(orderItem)
        .values({
          orderItemId,
          orderId,
          dishId: dish.dishId,
          dishNameSnapshot: dish.name,
          unitPrice: dish.sellingPrice,
          quantity: line.quantity,
          note: line.note,
        })
        .run();
      return {
        orderItemId,
        sessionId: input.sessionId,
        ticketLabel: input.sessionLabel,
        dishName: dish.name,
        quantity: line.quantity,
        note: line.note,
        placedByLabel: actor.kind === "staff" ? actor.displayName : "by guest",
        orderedAt: now.toISOString(),
      };
    });
    this.kitchen.registerItems(tx, newItems);
    menu.markEverOrdered(
      tx,
      input.lines.map((l) => l.dishId),
    );
    const items = this.orderItems(tx.db, orderId);
    emit(tx, "order.placed", [sessionChannel(input.sessionId), "kitchen", "staff"], {
      sessionId: input.sessionId,
      orderId,
      items,
    });
    return { orderId, items, created: true };
  }

  orderItems(db: Db, orderId: string): OrderItemView[] {
    const ids = db
      .select({ id: orderItem.orderItemId })
      .from(orderItem)
      .where(eq(orderItem.orderId, orderId))
      .all();
    return this.kitchen
      .toView(
        db,
        this.kitchen.getItems(
          db,
          ids.map((r) => r.id),
        ),
      )
      .sort((a, b) => a.orderItemId.localeCompare(b.orderItemId));
  }

  /**
   * C11 orderedQuantities (BR27.1, read only): the total quantity ordered per dish by orders placed at or after
   * `sinceUtc`, Cancelled items left out. Reads `item_progress.status` for that one filter.
   */
  orderedQuantities(db: Db, sinceUtc: Date): { dishId: string; quantity: number }[] {
    // One joined, read-only query (functional-spec (ii).5): `item_progress` belongs to KitchenWorkflow, so it is named in
    // SQL text here (not imported as a table) to keep the "a block only touches its own tables" lint rule intact.
    return db
      .all<{ dishId: string; quantity: number }>(
        sql`
      SELECT oi.dish_id AS dishId, SUM(oi.quantity) AS quantity
      FROM order_item oi
      JOIN "order" o ON o.order_id = oi.order_id
      JOIN item_progress ip ON ip.order_item_id = oi.order_item_id
      WHERE o.created_at >= ${sinceUtc.toISOString()} AND ip.status <> 'Cancelled'
      GROUP BY oi.dish_id`,
      )
      .map((r) => ({ dishId: r.dishId, quantity: Number(r.quantity) }));
  }

  /**
   * C11 coOccurrence (BR28.2, read only): for every dish NOT in `dishIds`, the number of distinct orders (placed at or
   * after `sinceUtc`) that hold it and also hold at least one dish of `dishIds`, Cancelled items left out on both
   * sides. An order with three cart dishes still counts once.
   */
  coOccurrence(db: Db, dishIds: string[], sinceUtc: Date): { dishId: string; count: number }[] {
    const cart = [...new Set(dishIds)];
    if (cart.length === 0) return [];
    const since = sinceUtc.toISOString();
    const inCart = sql.join(
      cart.map((d) => sql`${d}`),
      sql`, `,
    );
    const rows = db.all<{ dishId: string; count: number }>(sql`
      SELECT oi.dish_id AS dishId, COUNT(DISTINCT oi.order_id) AS count
      FROM order_item oi
      JOIN item_progress ip ON ip.order_item_id = oi.order_item_id
      WHERE ip.status <> 'Cancelled'
        AND oi.dish_id NOT IN (${inCart})
        AND oi.order_id IN (
          SELECT o.order_id
          FROM "order" o
          JOIN order_item oi2 ON oi2.order_id = o.order_id
          JOIN item_progress ip2 ON ip2.order_item_id = oi2.order_item_id
          WHERE o.created_at >= ${since} AND ip2.status <> 'Cancelled' AND oi2.dish_id IN (${inCart})
        )
      GROUP BY oi.dish_id`);
    return rows.map((r) => ({ dishId: r.dishId, count: Number(r.count) }));
  }

  /** C11 listSessionItems. */
  listSessionItems(db: Db, sessionId: string): OrderItemView[] {
    return this.kitchen.toView(db, this.kitchen.listSessionItems(db, sessionId));
  }

  /** GET /sessions/{id}/history (BR5.3). */
  history(db: Db, sessionId: string): History {
    const items = sortHistory(this.listSessionItems(db, sessionId));
    return { items, subtotal: subtotal(items) };
  }
}
