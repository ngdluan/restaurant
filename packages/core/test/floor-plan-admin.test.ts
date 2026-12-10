import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DomainError } from "@app/contracts";
import { createTable, deleteTable, listAdminTables, patchTable } from "../src/floor-plan/admin.ts";
import { normalizeTableName } from "../src/floor-plan/name-key.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});
afterEach(() => fx.database.close());

const manager = () => fx.actors.manager;
const create = (body: Parameters<typeof createTable>[2]) =>
  fx.database.writeTx((tx) => createTable(tx, manager(), body));
const patch = (id: string, body: Parameters<typeof patchTable>[3]) =>
  fx.database.writeTx((tx) => patchTable(tx, manager(), id, body));
const remove = (id: string) => fx.database.writeTx((tx) => deleteTable(tx, manager(), id));
const code = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "OK";
};

describe("U2 FloorPlan administration", () => {
  test("BR13.1 normalizeTableName trims, applies NFC and lower-cases with the Vietnamese locale", () => {
    expect(normalizeTableName("  BÀN 7 ")).toEqual({ name: "BÀN 7", nameKey: "bàn 7" });
    expect(normalizeTableName("Bàn 7").nameKey).toBe(normalizeTableName("Bàn 7").nameKey);
  });

  test("AC1.3.1 BR13.5 a new table appears at once in the admin list and in the staff table view", () => {
    const { table } = create({ name: "  Bàn 9 ", seats: 4, area: " Patio " });
    expect(table).toMatchObject({ name: "Bàn 9", seats: 4, area: "Patio", openSessionCount: 0 });
    expect(listAdminTables(fx.database.db).map((t) => t.name)).toContain("Bàn 9");
    expect(fx.core.views.tables(fx.database.db).map((t) => t.name)).toContain("Bàn 9");
  });

  test("AC1.3.2 BR13.1 a name that differs only in case or edge spaces is 409 TABLE_NAME_TAKEN, on create and on rename", () => {
    create({ name: "Bàn 7" });
    for (const name of ["BÀN 7", " bàn 7 "]) expect(code(() => create({ name }))).toBe("TABLE_NAME_TAKEN");
    const other = create({ name: "Bàn 8" }).table;
    expect(code(() => patch(other.tableId, { name: "BÀN 7" }))).toBe("TABLE_NAME_TAKEN");
    expect(code(() => patch(other.tableId, { name: "BÀN 8" }))).toBe("OK"); // its own name, other case: fine
    expect(listAdminTables(fx.database.db).filter((t) => t.name.toLowerCase() === "bàn 7")).toHaveLength(1);
  });

  test("BR13.1 field limits are 400 with a message per field", () => {
    const err = (() => {
      try {
        create({ name: "x".repeat(21), seats: 0, area: "y".repeat(41) });
      } catch (e) {
        return e as DomainError;
      }
    })();
    expect(err?.code).toBe("VALIDATION_FAILED");
    expect(Object.keys((err?.details?.fields ?? {}) as object).sort()).toEqual(["area", "name", "seats"]);
  });

  test("BR13.3 AC1.3.3 AC1.3.4 delete has three branches: blocked by an open session, archived with history, deleted when never used", () => {
    const fresh = create({ name: "Spare" }).table;
    expect(remove(fresh.tableId).result).toEqual({ result: "deleted" });
    expect(listAdminTables(fx.database.db).some((t) => t.tableId === fresh.tableId)).toBe(false);

    const used = fx.tables[0];
    if (!used) throw new Error("fixture has tables");
    const opened = fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, manager(), used.id));
    expect(code(() => remove(used.id))).toBe("CONFLICT_IN_USE");
    expect(listAdminTables(fx.database.db).some((t) => t.tableId === used.id)).toBe(true); // untouched

    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, manager(), opened.session.sessionId));
    expect(remove(used.id).result).toEqual({ result: "archived" });
    expect(listAdminTables(fx.database.db).some((t) => t.tableId === used.id)).toBe(false);
    expect(fx.core.views.tables(fx.database.db).some((t) => t.tableId === used.id)).toBe(false);
    // the old session stays readable with the table's name
    expect(fx.core.tableSessions.getSession(fx.database.db, opened.session.sessionId).tableNameSnapshot).toBe(
      used.name,
    );
  });

  test("BR13.1 BR13.4 an archived table's name can be reused; an archived table cannot be edited or opened", () => {
    const first = fx.tables[0];
    if (!first) throw new Error("fixture has tables");
    const s = fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, manager(), first.id));
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, manager(), s.session.sessionId));
    remove(first.id);
    expect(create({ name: first.name }).table.name).toBe(first.name); // reuse the archived name
    expect(code(() => patch(first.id, { seats: 3 }))).toBe("NOT_FOUND");
    expect(
      code(() => fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, manager(), first.id))),
    ).toBe("NOT_FOUND");
  });

  test("BR13.2 a rename changes no session name: open and closed sessions keep the captured name", () => {
    const t = fx.tables[1];
    if (!t) throw new Error("fixture has tables");
    const a = fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, manager(), t.id));
    patch(t.id, { name: "Window", seats: 6 }); // allowed with an open session
    const staff = fx.core.views.staffState(fx.database.db);
    expect(staff.sessions.find((s) => s.session.sessionId === a.session.sessionId)?.tableName).toBe(t.name);
    // a session opened after the rename uses the new name and the next free letter (A is still taken)
    const b = fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, manager(), t.id));
    expect(b.session.label).toBe("Window-B");
    expect(
      fx.core.views
        .staffState(fx.database.db)
        .sessions.find((s) => s.session.sessionId === b.session.sessionId)?.tableName,
    ).toBe("Window");
    expect(fx.core.views.tables(fx.database.db).find((x) => x.tableId === t.id)?.name).toBe("Window"); // lists show the current name
  });

  test("BR13.6 only Manager and SuperAdmin may administer tables", () => {
    for (const actor of [fx.actors.waiter, fx.actors.kitchen]) {
      expect(code(() => fx.database.writeTx((tx) => createTable(tx, actor, { name: "Nope" })))).toBe(
        "FORBIDDEN",
      );
    }
    expect(code(() => fx.database.writeTx((tx) => createTable(tx, fx.actors.owner, { name: "Fine" })))).toBe(
      "OK",
    );
  });
});
