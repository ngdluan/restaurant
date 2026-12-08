import { Database } from "bun:sqlite";
import { createHash, randomUUID, randomBytes } from "node:crypto";

type Item = { menuItemId: string; quantity: number };
type MenuRow = { id: string; name: string; price: number; available: number };
type Session = { id: string; tableId: string; label: string; status: string };
type StoredOrder = {
  id: string;
  sessionId: string;
  createdAt: number;
  revision: number;
};
export class DomainError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const token = () => randomBytes(32).toString("base64url");
export class RestaurantRepository {
  constructor(public sqlite: Database) {}
  listTables() {
    return this.sqlite
      .query("SELECT id,label FROM tables ORDER BY label")
      .all();
  }
  listMenu() {
    return this.sqlite
      .query("SELECT id,name,price,available FROM menu ORDER BY name")
      .all();
  }
  findStaff(username: string) {
    return this.sqlite
      .query(
        "SELECT id,username,role,credential_hash AS credentialHash FROM staff WHERE username=?",
      )
      .get(username) as {
      id: string;
      username: string;
      role: "manager" | "kitchen";
      credentialHash: string;
    } | null;
  }
  getSession(id: string) {
    return this.sqlite
      .query(
        "SELECT id,table_id AS tableId,label,status FROM sessions WHERE id=?",
      )
      .get(id) as Session | null;
  }
  openSession(tableId: string, label: string) {
    if (
      typeof tableId !== "string" ||
      !tableId ||
      typeof label !== "string" ||
      !label.trim()
    )
      throw new DomainError("INVALID_SESSION", 422, "Thiếu bàn hoặc tên phiên");
    if (!this.sqlite.query("SELECT id FROM tables WHERE id=?").get(tableId))
      throw new DomainError("TABLE_NOT_FOUND", 404, "Không tìm thấy bàn");
    const session = {
      id: randomUUID(),
      tableId,
      label: label.trim(),
      status: "open",
    };
    this.sqlite
      .query("INSERT INTO sessions (id,table_id,label,status) VALUES (?,?,?,?)")
      .run(session.id, tableId, session.label, session.status);
    return session;
  }
  issueQr(sessionId: string, now = Date.now()) {
    const s = this.getSession(sessionId);
    if (!s || s.status !== "open")
      throw new DomainError("SESSION_NOT_OPEN", 409, "Phiên không mở");
    const raw = token();
    const expiresAt = now + 30 * 60_000;
    this.sqlite
      .query("INSERT INTO qr_credentials VALUES (?,?,?,?)")
      .run(randomUUID(), sessionId, hash(raw), expiresAt);
    return { token: raw, expiresAt };
  }
  redeemQr(raw: string, now = Date.now()) {
    const row = this.sqlite
      .query(
        "SELECT q.session_id AS sessionId,q.expires_at AS expiresAt,s.label,s.status FROM qr_credentials q JOIN sessions s ON s.id=q.session_id WHERE q.token_hash=?",
      )
      .get(hash(raw)) as {
      sessionId: string;
      expiresAt: number;
      label: string;
      status: string;
    } | null;
    if (!row || row.expiresAt <= now)
      throw new DomainError(
        "QR_INVALID",
        401,
        "Mã QR không hợp lệ hoặc hết hạn",
      );
    if (row.status !== "open")
      throw new DomainError("SESSION_NOT_OPEN", 409, "Phiên không mở");
    const rawGrant = token();
    this.sqlite
      .query("INSERT INTO guest_grants VALUES (?,?,?,?)")
      .run(randomUUID(), row.sessionId, hash(rawGrant), "active");
    return { token: rawGrant, sessionId: row.sessionId, label: row.label };
  }
  guest(raw: string) {
    return this.sqlite
      .query(
        "SELECT g.session_id AS sessionId,s.label FROM guest_grants g JOIN sessions s ON s.id=g.session_id WHERE g.token_hash=? AND g.status='active' AND s.status='open'",
      )
      .get(hash(raw)) as { sessionId: string; label: string } | null;
  }
  getOrder(orderId: string) {
    const order = this.sqlite
      .query(
        "SELECT id,session_id AS sessionId,created_at AS createdAt,revision FROM orders WHERE id=?",
      )
      .get(orderId) as StoredOrder | null;
    if (!order) return null;
    const items = this.sqlite
      .query(
        "SELECT i.id,i.menu_item_id AS menuItemId,m.name,i.quantity,i.price_snapshot AS priceSnapshot,i.status FROM order_items i JOIN menu m ON m.id=i.menu_item_id WHERE order_id=?",
      )
      .all(order.id);
    return { ...order, items };
  }
  submission(sessionId: string, key: string) {
    const row = this.sqlite
      .query(
        "SELECT order_id AS orderId FROM submissions WHERE session_id=? AND key=?",
      )
      .get(sessionId, key) as { orderId: string } | null;
    return row ? this.getOrder(row.orderId) : null;
  }
  submit(sessionId: string, key: string, items: Item[]) {
    if (
      !key ||
      key.length > 128 ||
      !Array.isArray(items) ||
      !items.length ||
      items.length > 100
    )
      throw new DomainError(
        "INVALID_ORDER",
        422,
        "Giỏ hoặc mã xác nhận không hợp lệ",
      );
    if (
      items.some(
        (i) =>
          !i ||
          typeof i.menuItemId !== "string" ||
          !Number.isSafeInteger(i.quantity) ||
          i.quantity < 1 ||
          i.quantity > 100,
      )
    )
      throw new DomainError("INVALID_ORDER", 422, "Số lượng không hợp lệ");
    const payloadHash = hash(JSON.stringify(items));
    const tx = this.sqlite.transaction(() => {
      const existing = this.sqlite
        .query(
          "SELECT payload_hash AS payloadHash,order_id AS orderId FROM submissions WHERE session_id=? AND key=?",
        )
        .get(sessionId, key) as { payloadHash: string; orderId: string } | null;
      if (existing) {
        if (existing.payloadHash !== payloadHash)
          throw new DomainError(
            "KEY_CONFLICT",
            409,
            "Mã xác nhận đã dùng cho giỏ khác",
          );
        return { order: this.getOrder(existing.orderId), created: false };
      }
      const s = this.getSession(sessionId);
      if (!s || s.status !== "open")
        throw new DomainError("SESSION_NOT_OPEN", 409, "Phiên không mở");
      const selected = items.map((item) => {
        const m = this.sqlite
          .query("SELECT id,name,price,available FROM menu WHERE id=?")
          .get(item.menuItemId) as MenuRow | null;
        if (!m?.available)
          throw new DomainError(
            "ITEM_UNAVAILABLE",
            409,
            "Món không còn nhận đặt: " + item.menuItemId,
          );
        return { ...item, price: m.price };
      });
      const id = randomUUID();
      this.sqlite
        .query("INSERT INTO orders VALUES (?,?,?,?)")
        .run(id, sessionId, Date.now(), 1);
      for (const item of selected)
        this.sqlite
          .query("INSERT INTO order_items VALUES (?,?,?,?,?,?)")
          .run(
            randomUUID(),
            id,
            item.menuItemId,
            item.quantity,
            item.price,
            "received",
          );
      this.sqlite
        .query("INSERT INTO submissions VALUES (?,?,?,?)")
        .run(sessionId, key, payloadHash, id);
      return { order: this.getOrder(id), created: true };
    });
    return tx.immediate();
  }
  kitchen() {
    const rows = this.sqlite
      .query("SELECT o.id FROM orders o ORDER BY o.created_at,o.id")
      .all() as { id: string }[];
    return rows.map((row) => ({
      ...this.getOrder(row.id),
      sessionLabel: (
        this.sqlite
          .query(
            "SELECT s.label FROM sessions s JOIN orders o ON o.session_id=s.id WHERE o.id=?",
          )
          .get(row.id) as { label: string }
      ).label,
    }));
  }
}
