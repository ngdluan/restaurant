// Scenario helpers shared by the block tests. Fake data only.
import type { Actor, BoardAccess, DomainEvent, OrderItemView } from "@app/contracts";
import { DomainError, ROLES } from "@app/contracts";
import type { CoreFixture } from "./fixtures.ts";

/** Switch the permission `kitchen.operate` per role (it replaced the old kitchen board access table). */
export function setBoardAccess(fx: CoreFixture, access: BoardAccess): void {
  fx.database.writeTx((tx) => {
    for (const role of ROLES) fx.core.permissions.setGrant(tx, role, "kitchen.operate", access[role]);
  });
}

export interface OpenedSession {
  sessionId: string;
  label: string;
  code: string;
  guest: Actor;
}

/** Open a session as the manager and join one guest device. */
export function openWithGuest(fx: CoreFixture, tableIndex = 0): OpenedSession {
  const opened = fx.database.writeTx((tx) =>
    fx.core.tableSessions.openSession(tx, fx.actors.manager, fx.tables[tableIndex]?.id ?? ""),
  );
  const joined = fx.database.writeTx((tx) =>
    fx.core.tableSessions.join(tx, opened.joinCode.code, undefined, false),
  );
  return {
    sessionId: opened.session.sessionId,
    label: opened.session.label,
    code: opened.joinCode.code,
    guest: { kind: "device", id: joined.guestDeviceId, role: "Guest", sessionId: opened.session.sessionId },
  };
}

export interface Line {
  dish: number;
  quantity?: number;
  note?: string;
}

/** Add lines to the cart and send them as one order. Returns the placed items. */
export function placeOrder(
  fx: CoreFixture,
  s: OpenedSession,
  lines: Line[],
  key: string = crypto.randomUUID(),
  actor: Actor = s.guest,
): { orderId: string; items: OrderItemView[]; created: boolean } {
  return fx.database.writeTx((tx) => {
    for (const l of lines) {
      fx.core.sharedCart.addLine(tx, actor, s.sessionId, {
        dishId: fx.dishes[l.dish]?.id ?? "",
        quantity: l.quantity ?? 1,
        ...(l.note ? { note: l.note } : {}),
      });
    }
    // U4 (BR20.2): the order carries the version of the cart that was just built.
    return fx.core.sharedCart.submit(
      tx,
      actor,
      s.sessionId,
      key,
      fx.core.sharedCart.getCart(tx.db, s.sessionId).version,
    );
  });
}

/** Collect every event the database publishes after a commit. */
export function captureEvents(fx: CoreFixture): DomainEvent[] {
  const events: DomainEvent[] = [];
  fx.database.setEventSink((batch) => events.push(...batch));
  return events;
}

export function expectDomainError(fn: () => unknown, code: string): DomainError {
  try {
    fn();
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    if (error.code !== code) throw new Error(`expected ${code}, got ${error.code}`);
    return error;
  }
  throw new Error(`expected DomainError ${code}`);
}

export function advance(
  fx: CoreFixture,
  actor: Actor,
  item: { orderItemId: string; status: string; version: number },
): OrderItemView {
  return fx.database.writeTx((tx) =>
    fx.core.kitchen.advance(tx, actor, item.orderItemId, {
      expectedStatus: item.status as OrderItemView["status"],
      version: item.version,
    }),
  );
}
