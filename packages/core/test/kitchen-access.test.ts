import { beforeEach, describe, expect, test } from "bun:test";
import { type BoardAccess, ROLES } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import {
  captureEvents,
  expectDomainError,
  type OpenedSession,
  openWithGuest,
  placeOrder,
} from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const ALL_ON: BoardAccess = { Waiter: true, Kitchen: true, Manager: true, SuperAdmin: true };

/** The board switches are the permission `kitchen.operate` of the matrix; save them through the matrix. */
const setAccess = (actor: CoreFixture["actors"]["manager"], access: BoardAccess): BoardAccess =>
  fx.database.writeTx((tx) => {
    const matrix = fx.core.permissions.matrix(tx.db);
    for (const role of ROLES) matrix[role]["kitchen.operate"] = access[role];
    fx.core.permissions.setMatrix(tx, actor, matrix);
    return fx.core.kitchen.getBoardAccess(tx.db);
  });

describe("kitchen board access: repository", () => {
  test("FR4.2 with no rows every role is allowed", () => {
    expect(fx.core.kitchen.getBoardAccess(fx.database.db)).toEqual(ALL_ON);
  });

  test("FR4.2 setBoardAccess saves the four switches and reads them back", () => {
    setAccess(fx.actors.manager, { ...ALL_ON, Waiter: false, Manager: false });
    expect(fx.core.kitchen.getBoardAccess(fx.database.db)).toEqual({
      Waiter: false,
      Kitchen: true,
      Manager: false,
      SuperAdmin: true,
    });
    // A second save updates the same rows instead of adding new ones (4 roles x 9 permissions).
    setAccess(fx.actors.owner, ALL_ON);
    expect(fx.database.db.select().from(schema.rolePermission).all()).toHaveLength(36);
    expect(fx.core.kitchen.getBoardAccess(fx.database.db)).toEqual(ALL_ON);
  });

  test("FR2.7 the item view carries the small dish image, and null when the dish has no image", () => {
    const withImage = fx.dishes[0];
    if (!withImage) throw new Error("no dish");
    const name = `dish-${"a".repeat(32)}.webp`;
    fx.database.db
      .update(schema.dish)
      .set({ imagePath: name })
      .where(eq(schema.dish.dishId, withImage.id))
      .run();
    const placed = placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]).items;
    const byName = new Map(placed.map((i) => [i.dishName, i]));
    expect(byName.get(withImage.name)?.imageUrl).toBe(`/uploads/dish-${"a".repeat(32)}-w400.webp`);
    expect(byName.get(fx.dishes[1]?.name ?? "")?.imageUrl).toBeNull();
    const board = fx.core.views.kitchenState(fx.database.db).tickets.flatMap((t) => t.items);
    expect(board.find((i) => i.dishName === withImage.name)?.imageUrl).toBe(
      `/uploads/dish-${"a".repeat(32)}-w400.webp`,
    );
  });
});

describe("kitchen board access: business rules", () => {
  test("FR4.3 Manager and SuperAdmin change the switches; Waiter and Kitchen are FORBIDDEN", () => {
    expectDomainError(() => setAccess(fx.actors.waiter, ALL_ON), "FORBIDDEN");
    expectDomainError(() => setAccess(fx.actors.kitchen, ALL_ON), "FORBIDDEN");
    expectDomainError(() => setAccess(s.guest as never, ALL_ON), "FORBIDDEN");
    expect(setAccess(fx.actors.manager, { ...ALL_ON, Kitchen: false }).Kitchen).toBe(false);
    expect(setAccess(fx.actors.owner, ALL_ON).Kitchen).toBe(true);
  });

  test("FR4.7 a change tells the staff and kitchen channels", () => {
    const events = captureEvents(fx);
    setAccess(fx.actors.manager, { ...ALL_ON, Waiter: false });
    const changed = events.find((e) => e.type === "kitchen.access_changed");
    expect(changed?.channels).toEqual(["staff", "kitchen"]);
    const data = changed?.data as { access: BoardAccess } | undefined;
    expect(data?.access.Waiter).toBe(false);
  });

  test("FR4.4 FR4.6 NFR3 a role whose switch is off is FORBIDDEN on advance, revert, remake and cancel decision", () => {
    const [item] = placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]).items;
    if (!item) throw new Error("no item");
    const cmd = (i: { status: string; version: number }) => ({
      expectedStatus: i.status as "New",
      version: i.version,
    });
    const cooking = fx.database.writeTx((tx) =>
      fx.core.kitchen.advance(tx, fx.actors.kitchen, item.orderItemId, cmd(item)),
    );
    const request = fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, fx.actors.waiter, item.orderItemId, cmd(cooking)),
    );
    setAccess(fx.actors.manager, { Waiter: false, Kitchen: false, Manager: false, SuperAdmin: false });
    for (const actor of Object.values(fx.actors)) {
      expectDomainError(
        () => fx.database.writeTx((tx) => fx.core.kitchen.advance(tx, actor, item.orderItemId, cmd(cooking))),
        "FORBIDDEN",
      );
      expectDomainError(
        () => fx.database.writeTx((tx) => fx.core.kitchen.revert(tx, actor, item.orderItemId, cmd(cooking))),
        "FORBIDDEN",
      );
      expectDomainError(
        () => fx.database.writeTx((tx) => fx.core.kitchen.remake(tx, actor, item.orderItemId, cmd(cooking))),
        "FORBIDDEN",
      );
      expectDomainError(
        () =>
          fx.database.writeTx((tx) =>
            fx.core.kitchen.decideCancel(tx, actor, request.cancelRequestId, {
              decision: "rejected",
              version: 1,
            }),
          ),
        "FORBIDDEN",
      );
    }
  });

  test("FR4.4 a role whose switch is on can operate, including Waiter starting a dish and Manager rejecting a cancel", () => {
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    const cooking = fx.database.writeTx((tx) =>
      fx.core.kitchen.advance(tx, fx.actors.waiter, item.orderItemId, { expectedStatus: "New", version: 1 }),
    );
    expect(cooking.status).toBe("Cooking");
    const request = fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, fx.actors.waiter, item.orderItemId, {
        expectedStatus: "Cooking",
        version: cooking.version,
      }),
    );
    const decided = fx.database.writeTx((tx) =>
      fx.core.kitchen.decideCancel(tx, fx.actors.manager, request.cancelRequestId, {
        decision: "rejected",
        version: cooking.version,
      }),
    );
    expect(decided.decision).toBe("rejected");
    // Turning only Waiter off leaves Kitchen working.
    setAccess(fx.actors.owner, { ...ALL_ON, Waiter: false });
    const ready = fx.database.writeTx((tx) =>
      fx.core.kitchen.advance(tx, fx.actors.kitchen, item.orderItemId, {
        expectedStatus: "Cooking",
        version: cooking.version,
      }),
    );
    expect(ready.status).toBe("Ready");
  });
});
