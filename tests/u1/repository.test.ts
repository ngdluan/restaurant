import { beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../apps/api/src/db";
import { RestaurantRepository } from "../../apps/api/src/repository";
import { seed } from "../../apps/api/src/seed";

describe("repository and session access", () => {
  let repo: RestaurantRepository;
  beforeEach(async () => {
    const { db, sqlite } = createDatabase();
    await seed(db, { manager: "manager-example", kitchen: "kitchen-example" });
    repo = new RestaurantRepository(sqlite);
  });
  it("creates and lists a table session", () => {
    const s = repo.openSession("table-1", "1-A");
    expect(repo.getSession(s.id)?.label).toBe("1-A");
  });
  it("rejects unknown tables", () =>
    expect(() => repo.openSession("missing", "x")).toThrow());
  it("redeems QR until expiry", () => {
    const s = repo.openSession("table-1", "1-A");
    const qr = repo.issueQr(s.id, 1000);
    expect(repo.redeemQr(qr.token, 2000).sessionId).toBe(s.id);
    expect(() => repo.redeemQr(qr.token, qr.expiresAt)).toThrow();
  });
  it("saves an order once for same key", () => {
    const s = repo.openSession("table-1", "1-A");
    const items = [{ menuItemId: "tea", quantity: 2 }];
    const a = repo.submit(s.id, "k", items);
    const b = repo.submit(s.id, "k", items);
    expect(b.created).toBe(false);
    expect(a.order?.id).toBe(b.order?.id);
    expect(repo.kitchen()).toHaveLength(1);
  });
  it("rejects a key reused with another cart", () => {
    const s = repo.openSession("table-1", "1-A");
    repo.submit(s.id, "k", [{ menuItemId: "tea", quantity: 1 }]);
    expect(() =>
      repo.submit(s.id, "k", [{ menuItemId: "tea", quantity: 2 }]),
    ).toThrow();
  });
  it("rolls back invalid carts", () => {
    const s = repo.openSession("table-1", "1-A");
    expect(() =>
      repo.submit(s.id, "k", [{ menuItemId: "unknown", quantity: 1 }]),
    ).toThrow();
    expect(repo.kitchen()).toHaveLength(0);
  });
  it("refuses blank session labels", () => {
    expect(() => repo.openSession("table-1", "  ")).toThrow();
    expect(() =>
      repo.openSession("table-1", undefined as unknown as string),
    ).toThrow();
  });
  it("refuses QR issuance for a nonexistent session", () => {
    expect(() => repo.issueQr("missing")).toThrow();
  });
  it("does not redeem a QR after the session closes", () => {
    const session = repo.openSession("table-1", "1-A");
    const qr = repo.issueQr(session.id, 1000);
    repo.sqlite
      .query("UPDATE sessions SET status='closed' WHERE id=?")
      .run(session.id);
    expect(() => repo.redeemQr(qr.token, 2000)).toThrow();
  });
  it("rejects missing keys and nonpositive quantities", () => {
    const session = repo.openSession("table-1", "1-A");
    expect(() =>
      repo.submit(session.id, "", [{ menuItemId: "tea", quantity: 1 }]),
    ).toThrow();
    expect(() =>
      repo.submit(session.id, "key", [{ menuItemId: "tea", quantity: 0 }]),
    ).toThrow();
  });
  it("rejects new submissions when a session is closed", () => {
    const session = repo.openSession("table-1", "1-A");
    repo.sqlite
      .query("UPDATE sessions SET status='closed' WHERE id=?")
      .run(session.id);
    expect(() =>
      repo.submit(session.id, "key", [{ menuItemId: "tea", quantity: 1 }]),
    ).toThrow();
  });
  it("retrieves a submission only within its own session", () => {
    const session = repo.openSession("table-1", "1-A");
    const result = repo.submit(session.id, "key", [
      { menuItemId: "tea", quantity: 1 },
    ]);
    expect(repo.submission(session.id, "key")?.id).toBe(result.order?.id);
    expect(repo.submission("other", "key")).toBeNull();
  });
});
