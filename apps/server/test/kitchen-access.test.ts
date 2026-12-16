import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { BoardAccess, ErrorEnvelope, OrderItemView } from "@app/contracts";
import {
  createHarness,
  type Harness,
  orderOverHttp,
  parseSse,
  putKitchenAccess,
  readMatrix,
  sseReader,
} from "./helpers.ts";

let h: Harness;
let owner: string;
let manager: string;
let waiter: string;
let kitchen: string;
beforeEach(async () => {
  h = await createHarness();
  owner = await h.login("owner");
  manager = await h.login("manager");
  waiter = await h.login("waiter");
  kitchen = await h.login("kitchen");
});
afterEach(() => h.close());

const ALL_ON: BoardAccess = { Waiter: true, Kitchen: true, Manager: true, SuperAdmin: true };
/** The board switches are `kitchen.operate` in the matrix: save them through PUT /admin/permissions. */
const put = (cookie: string, access: BoardAccess) => putKitchenAccess(h, cookie, owner, access);
const putRaw = (cookie: string | undefined, body: unknown) =>
  h.call("PUT", "/api/admin/permissions", { ...(cookie ? { cookie } : {}), body });
const canOperate = async (cookie: string) =>
  ((await (await h.call("GET", "/api/kitchen/access", { cookie })).json()) as { canOperate: boolean })
    .canOperate;

describe("kitchen board access routes", () => {
  test("FR4.2 GET /kitchen/access answers true for every role by default and the board is readable by a Waiter", async () => {
    for (const cookie of [owner, manager, waiter, kitchen]) expect(await canOperate(cookie)).toBe(true);
    expect((await h.call("GET", "/api/kitchen/board", { cookie: waiter })).status).toBe(200);
    expect((await h.call("GET", "/api/kitchen/access")).status).toBe(401);
  });

  test("FR2.2 FR4.3 the old /admin/kitchen-access routes are gone (404); the matrix routes are refused to Waiter and Kitchen (403) and to anonymous (401)", async () => {
    expect((await h.call("GET", "/api/admin/kitchen-access", { cookie: manager })).status).toBe(404);
    expect((await h.call("PUT", "/api/admin/kitchen-access", { cookie: manager, body: ALL_ON })).status).toBe(
      404,
    );
    for (const cookie of [waiter, kitchen]) {
      expect((await put(cookie, ALL_ON)).status).toBe(403);
      expect((await h.call("GET", "/api/admin/permissions", { cookie })).status).toBe(403);
    }
    expect((await putRaw(undefined, { matrix: {} })).status).toBe(401);
    const read = await h.call("GET", "/api/admin/permissions", { cookie: manager });
    expect(read.status).toBe(200);
    const view = (await read.json()) as { roles: string[]; matrix: Record<string, Record<string, boolean>> };
    expect(view.roles).toEqual(["SuperAdmin", "Manager", "Waiter", "Kitchen"]);
    expect(view.matrix.Waiter?.["kitchen.operate"]).toBe(true);
  });

  test("FR1.3 FR4.3 the PUT body is validated: a missing role, an unknown permission or a wrong type is 400", async () => {
    const missing = await putRaw(manager, { matrix: { Waiter: { "kitchen.operate": false } } });
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as ErrorEnvelope).code).toBe("VALIDATION_FAILED");
    const full = await readMatrix(h, owner);
    const bad = structuredClone(full);
    bad.Waiter = { ...(bad.Waiter ?? {}), "nope.nope": true };
    expect((await putRaw(manager, { matrix: bad })).status).toBe(400);
    expect((await putRaw(manager, { matrix: full, extra: 1 })).status).toBe(400);
    expect((await putRaw(manager, { matrix: { ...full, Waiter: { "kitchen.operate": "no" } } })).status).toBe(
      400,
    );
    expect(await canOperate(waiter)).toBe(true); // nothing was saved
  });

  test("FR4.4 FR4.7 NFR3 Manager switches Waiter off and the Waiter's advance is 403 at once, without a new login", async () => {
    const opened = await h.openSession(0, manager);
    const guest = (await h.join(opened.code)).cookie;
    const [placed] = await orderOverHttp(h, guest, opened.sessionId, [{ dish: 0 }]);
    if (!placed) throw new Error("no item");
    const advanceAs = (cookie: string, item: { orderItemId: string; status: string; version: number }) =>
      h.call("POST", `/api/items/${item.orderItemId}/advance`, {
        cookie,
        body: { expectedStatus: item.status, version: item.version },
      });

    // An open kitchen stream hears about the change.
    const stream = sseReader(
      await h.call("GET", "/api/realtime/stream?channels=kitchen", { cookie: kitchen }),
    );
    await stream.drain();

    const saved = await put(manager, { ...ALL_ON, Waiter: false });
    expect(saved.status).toBe(200);
    const savedView = (await saved.json()) as { matrix: Record<string, Record<string, boolean>> };
    expect(savedView.matrix.Waiter?.["kitchen.operate"]).toBe(false);
    expect(savedView.matrix.Kitchen?.["kitchen.operate"]).toBe(true);
    expect(await canOperate(waiter)).toBe(false);
    expect(await canOperate(kitchen)).toBe(true);

    const refused = await advanceAs(waiter, placed);
    expect(refused.status).toBe(403);
    expect(((await refused.json()) as ErrorEnvelope).code).toBe("FORBIDDEN");

    const done = await advanceAs(kitchen, placed);
    expect(done.status).toBe(200);
    expect(((await done.json()) as OrderItemView).status).toBe("Cooking");

    const types = parseSse(await stream.drain()).map((e) => (e.data as { type: string }).type);
    expect(types).toContain("kitchen.access_changed");
    await stream.cancel();

    // SuperAdmin can switch it back on.
    expect((await put(owner, ALL_ON)).status).toBe(200);
    expect(await canOperate(waiter)).toBe(true);
  });
});
