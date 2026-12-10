import { type Actor, type Cart, DomainError, sessionChannel } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { cart, cartLine } from "@app/db/schema/shared-cart";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { emit } from "../context.ts";
import { ulid } from "../ids.ts";
import { deviceLabels, staffLabels } from "../labels.ts";
import * as menu from "../menu-catalog/index.ts";
import type { CreatedOrder, Ordering } from "../ordering/index.ts";
import type { TableSessions } from "../table-sessions/index.ts";

export const MAX_QUANTITY = 20;
export const MAX_NOTE = 200;

/** BR4.2 validation (schema checks the same bounds at the API boundary). */
export function validateLine(quantity: number, note: string | null): void {
  const fields: Record<string, string> = {};
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY)
    fields.quantity = "Quantity must be 1-20";
  if (note !== null && note.length > MAX_NOTE) fields.note = "Note must be at most 200 characters";
  if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });
}

function normaliseNote(note: string | undefined | null): string | null {
  const trimmed = note?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

export class SharedCart {
  constructor(
    private readonly deps: { clock: Clock },
    private readonly sessions: TableSessions,
    private readonly ordering: Ordering,
  ) {}

  /** Called by TableSessions.openSession in the same tx (one cart per open session). */
  createCart(tx: Tx, sessionId: string): void {
    tx.db
      .insert(cart)
      .values({ cartId: ulid(), sessionId, updatedAt: this.deps.clock.now().toISOString() })
      .run();
  }

  private cartRow(db: Db, sessionId: string) {
    const row = db.select().from(cart).where(eq(cart.sessionId, sessionId)).get();
    if (!row) throw new DomainError("NOT_FOUND");
    return row;
  }

  /** True while any cart line still names the dish (MenuCatalog archives such a dish instead of deleting it, BR15.6). */
  dishInAnyCart(db: Db, dishId: string): boolean {
    return !!db
      .select({ id: cartLine.cartLineId })
      .from(cartLine)
      .where(eq(cartLine.dishId, dishId))
      .limit(1)
      .get();
  }

  getCart(db: Db, sessionId: string): Cart {
    const row = this.cartRow(db, sessionId);
    const lines = db
      .select()
      .from(cartLine)
      .where(eq(cartLine.cartId, row.cartId))
      .orderBy(asc(cartLine.cartLineId))
      .all();
    const dishes = menu.getDishes(
      db,
      lines.map((l) => l.dishId),
    );
    // BR20.7: the person who added a line is shown as a label, never an id.
    const devices = deviceLabels(db, sessionId);
    const staff = staffLabels(
      db,
      lines.filter((l) => l.addedByKind === "staff").map((l) => l.addedById),
    );
    return {
      sessionId,
      version: row.version,
      lines: lines.map((l) => ({
        cartLineId: l.cartLineId,
        dishId: l.dishId,
        dishName: dishes.get(l.dishId)?.name ?? "",
        unitPrice: dishes.get(l.dishId)?.sellingPrice ?? 0,
        quantity: l.quantity,
        note: l.note ?? "",
        addedBy: {
          kind: l.addedByKind,
          label:
            l.addedByKind === "device"
              ? (devices.get(l.addedById) ?? "Guest")
              : (staff.get(l.addedById) ?? "Manager"),
        },
      })),
    };
  }

  /** BR20.5: a line that is gone (removed, sent, or of another cart) is reported with the cart as it is now. */
  private lineGone(db: Db, sessionId: string): never {
    throw new DomainError("CART_LINE_REMOVED", { cart: this.getCart(db, sessionId) });
  }

  private bump(tx: Tx, sessionId: string): Cart {
    tx.db
      .update(cart)
      .set({ version: sql`${cart.version} + 1`, updatedAt: this.deps.clock.now().toISOString() })
      .where(eq(cart.sessionId, sessionId))
      .run();
    const current = this.getCart(tx.db, sessionId);
    emit(tx, "cart.changed", [sessionChannel(sessionId)], { sessionId, cart: current });
    return current;
  }

  /**
   * BR20.8, BR20.9: every add is a NEW line (no merging, no cap on the number of lines) that remembers who added it;
   * version += 1; cart.changed. A dish that cannot be sold now is refused with its id (BR20.10).
   */
  addLine(
    tx: Tx,
    actor: Actor,
    sessionId: string,
    input: { dishId: string; quantity: number; note?: string | null },
  ): Cart {
    this.sessions.assertSessionOpen(tx.db, sessionId);
    const note = normaliseNote(input.note);
    validateLine(input.quantity, note);
    menu.getSellable(tx.db, [input.dishId]);
    const row = this.cartRow(tx.db, sessionId);
    tx.db
      .insert(cartLine)
      .values({
        cartLineId: ulid(),
        cartId: row.cartId,
        dishId: input.dishId,
        quantity: input.quantity,
        note,
        addedByKind: actor.kind === "staff" ? "staff" : "device",
        addedById: actor.id,
        updatedAt: this.deps.clock.now().toISOString(),
      })
      .run();
    return this.bump(tx, sessionId);
  }

  /**
   * Edit quantity/note; the change that reaches the server last wins (BR20.6). A patch that changes nothing returns
   * the current cart without a version bump or an event (BR20.1).
   */
  updateLine(
    tx: Tx,
    _actor: Actor,
    sessionId: string,
    cartLineId: string,
    patch: { quantity?: number; note?: string | null },
  ): Cart {
    this.sessions.assertSessionOpen(tx.db, sessionId);
    const row = this.cartRow(tx.db, sessionId);
    const line = tx.db
      .select()
      .from(cartLine)
      .where(and(eq(cartLine.cartLineId, cartLineId), eq(cartLine.cartId, row.cartId)))
      .get();
    if (!line) this.lineGone(tx.db, sessionId);
    const quantity = patch.quantity ?? line.quantity;
    const note = patch.note === undefined ? (line.note ?? null) : normaliseNote(patch.note);
    validateLine(quantity, note);
    if (quantity === line.quantity && note === (line.note ?? null)) return this.getCart(tx.db, sessionId);
    tx.db
      .update(cartLine)
      .set({ quantity, note, updatedAt: this.deps.clock.now().toISOString() })
      .where(eq(cartLine.cartLineId, cartLineId))
      .run();
    return this.bump(tx, sessionId);
  }

  /** BR20.4: anyone in the session removes any line; the version goes up and the cart is broadcast. */
  removeLine(tx: Tx, _actor: Actor, sessionId: string, cartLineId: string): Cart {
    this.sessions.assertSessionOpen(tx.db, sessionId);
    const row = this.cartRow(tx.db, sessionId);
    const line = tx.db
      .select()
      .from(cartLine)
      .where(and(eq(cartLine.cartLineId, cartLineId), eq(cartLine.cartId, row.cartId)))
      .get();
    if (!line) this.lineGone(tx.db, sessionId);
    tx.db.delete(cartLine).where(eq(cartLine.cartLineId, cartLineId)).run();
    return this.bump(tx, sessionId);
  }

  /**
   * Send the cart (UC6, BR5.1, BR20.2, BR20.3): coordinator of the order tx — create exactly one order, then empty
   * the cart. Order of checks: same key (replay) -> session open -> cartVersion -> cart not empty -> every dish
   * sellable (all unsellable dishes reported at once).
   */
  submit(tx: Tx, actor: Actor, sessionId: string, idempotencyKey: string, cartVersion: number): CreatedOrder {
    const replay = this.ordering.findByKey(tx.db, sessionId, idempotencyKey);
    if (replay) return replay;
    const session = this.sessions.assertSessionOpen(tx.db, sessionId);
    const current = this.getCart(tx.db, sessionId);
    if (current.version !== cartVersion) throw new DomainError("CART_CHANGED", { cart: current });
    if (current.lines.length === 0)
      throw new DomainError("VALIDATION_FAILED", { fields: { cart: "empty" } }, "Your cart is empty");
    const result = this.ordering.createOrder(tx, actor, {
      sessionId,
      sessionLabel: session.label,
      idempotencyKey,
      lines: current.lines.map((l) => ({
        dishId: l.dishId,
        quantity: l.quantity,
        note: l.note === "" ? null : l.note,
      })),
    });
    if (result.created) {
      const row = this.cartRow(tx.db, sessionId);
      tx.db.delete(cartLine).where(eq(cartLine.cartId, row.cartId)).run();
      this.bump(tx, sessionId);
    }
    return result;
  }
}
