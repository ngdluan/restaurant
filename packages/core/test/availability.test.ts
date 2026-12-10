import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Actor, DomainEvent } from "@app/contracts";
import { type Db, schema } from "@app/db";
import { eq } from "drizzle-orm";
import { canSetHidden, listOnSale, setAvailability } from "../src/menu-catalog/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError, openWithGuest } from "./scenario.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});
afterEach(() => fx.database.close());

const openIds = (db: Db) => fx.core.tableSessions.listOpenSessions(db).map((s) => s.sessionId);
const id = () => fx.dishes[0]?.id ?? "";
const set = (
  body: { soldOut?: boolean; hidden?: boolean },
  actor: Actor = fx.actors.manager,
  dishId = id(),
) => fx.database.writeTx((tx) => setAvailability(tx, actor, dishId, body, openIds));
const row = () => fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, id())).get();
const onSale = () => listOnSale(fx.database.db).dishes.some((d) => d.dishId === id());

describe("U3 availability (BR15.5, BR15.9)", () => {
  test("canSetHidden is true for SuperAdmin and Manager only", () => {
    expect(
      ["SuperAdmin", "Manager", "Waiter", "Kitchen", "Guest"].map((r) => canSetHidden(r as never)),
    ).toEqual([true, true, false, false, false]);
  });

  test("AC1.3.1 Manager and Waiter may send soldOut; Manager may send hidden", () => {
    expect(set({ soldOut: true }, fx.actors.waiter).dish.soldOut).toBe(true);
    expect(set({ soldOut: false }, fx.actors.manager).dish.soldOut).toBe(false);
    const both = set({ soldOut: true, hidden: true }, fx.actors.owner);
    expect(both.dish).toMatchObject({ soldOut: true, hidden: true });
    expect(both.info).toEqual({ action: "dish.availability", targetId: id(), fields: ["soldOut", "hidden"] });
    expect(onSale()).toBe(false);
  });

  test("AC1.3.2 a Waiter sending hidden gets FORBIDDEN even with soldOut, even for a missing dish, and changes nothing", () => {
    expectDomainError(() => set({ hidden: true }, fx.actors.waiter), "FORBIDDEN");
    expectDomainError(() => set({ hidden: false }, fx.actors.waiter), "FORBIDDEN"); // same as current: still refused
    expectDomainError(() => set({ soldOut: true, hidden: true }, fx.actors.waiter), "FORBIDDEN");
    expectDomainError(() => set({ hidden: true }, fx.actors.waiter, "missing"), "FORBIDDEN"); // 403, not 404
    expect(row()).toMatchObject({ soldOut: false, hidden: false });
  });

  test("BR15.5 Kitchen and a guest device are refused; an archived or unknown dish is NOT_FOUND", () => {
    const s = openWithGuest(fx);
    expectDomainError(() => set({ soldOut: true }, fx.actors.kitchen), "FORBIDDEN");
    expectDomainError(() => set({ soldOut: true }, s.guest), "FORBIDDEN");
    expectDomainError(() => set({ soldOut: true }, fx.actors.manager, "missing"), "NOT_FOUND");
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ archived: true }).where(eq(schema.dish.dishId, id())).run(),
    );
    expectDomainError(() => set({ soldOut: true }), "NOT_FOUND");
  });

  test("AC1.3.3 a change emits dish.availability_changed once to staff and every OPEN session, not closed ones", () => {
    const a = openWithGuest(fx, 0);
    const b = openWithGuest(fx, 1);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, b.sessionId));
    const events: DomainEvent[] = captureEvents(fx);
    set({ soldOut: true }, fx.actors.waiter);
    const sent = events.filter((e) => e.type === "dish.availability_changed");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.channels.slice().sort()).toEqual(["staff", `session:${a.sessionId}`].sort() as never);
    expect(sent[0]?.data).toEqual({ dishId: id(), soldOut: true, hidden: false });
  });

  test("BR15.5 sending the current values changes nothing: no write, no event, no log info", () => {
    set({ soldOut: true });
    const events = captureEvents(fx);
    const again = set({ soldOut: true, hidden: false });
    expect(again.info).toBeNull();
    expect(events).toHaveLength(0);
    expect(set({}).info).toBeNull();
  });

  test("AC1.3.4 a sold-out dish stays on the customer menu; a hidden one leaves it", () => {
    set({ soldOut: true });
    const shown = listOnSale(fx.database.db).dishes.find((d) => d.dishId === id());
    expect(shown?.soldOut).toBe(true);
    set({ hidden: true });
    expect(onSale()).toBe(false);
    set({ hidden: false });
    expect(onSale()).toBe(true);
  });
});
