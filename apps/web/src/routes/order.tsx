import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ApiError, money, request, type MenuItem } from "../api-client";
export const Route = createFileRoute("/order")({ component: OrderPage });
type PendingOrder = {
  key: string;
  sessionId: string;
  items: { menuItemId: string; quantity: number }[];
};
function OrderPage() {
  const [session, setSession] = useState<{
      sessionId: string;
      label: string;
    } | null>(null),
    [menu, setMenu] = useState<MenuItem[]>([]),
    [cart, setCart] = useState<Record<string, number>>({}),
    [error, setError] = useState(""),
    [order, setOrder] = useState(""),
    [pending, setPending] = useState<PendingOrder | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    async function start() {
      try {
        const qr = new URLSearchParams(window.location.search).get("qr");
        const s = qr
          ? await request<{ sessionId: string; label: string }>(
              "/guest-grants",
              { method: "POST", body: JSON.stringify({ token: qr }) },
            )
          : await request<{ sessionId: string; label: string }>(
              "/guest-grants/current",
            );
        setSession(s);
        const saved = sessionStorage.getItem("pending-order:" + s.sessionId);
        if (saved) {
          const parsed = JSON.parse(saved) as PendingOrder;
          if (
            parsed.sessionId !== s.sessionId ||
            typeof parsed.key !== "string" ||
            !Array.isArray(parsed.items)
          )
            throw new Error("Không thể khôi phục đơn đang xử lý.");
          setPending(parsed);
          setCart(
            Object.fromEntries(
              parsed.items.map((item) => [item.menuItemId, item.quantity]),
            ),
          );
        }
        setMenu(await request<MenuItem[]>("/menu"));
        window.history.replaceState({}, "", window.location.pathname);
      } catch (e) {
        setError(
          e instanceof ApiError && e.status === 401
            ? "Vui lòng quét mã QR tại bàn."
            : (e as Error).message,
        );
      }
    }
    void start();
  }, []);
  async function submit() {
    if (!session) return;
    setBusy(true);
    const operation = pending ?? {
      key: crypto.randomUUID(),
      sessionId: session.sessionId,
      items: Object.entries(cart)
        .filter(([, q]) => q > 0)
        .map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
    };
    const storageKey = "pending-order:" + session.sessionId;
    sessionStorage.setItem(storageKey, JSON.stringify(operation));
    setPending(operation);
    const finish = (id: string) => {
      setOrder(id);
      setCart({});
      setPending(null);
      sessionStorage.removeItem(storageKey);
      setError("");
    };
    let attemptedSend = false;
    try {
      if (pending) {
        try {
          const found = await request<{ id: string }>(
            "/orders?submissionKey=" + encodeURIComponent(operation.key),
          );
          finish(found.id);
          return;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 404)) throw e;
        }
      }
      attemptedSend = true;
      const result = await request<{ id: string }>("/orders", {
        method: "POST",
        headers: { "idempotency-key": operation.key },
        body: JSON.stringify({
          sessionId: operation.sessionId,
          items: operation.items,
        }),
      });
      finish(result.id);
    } catch (e) {
      if (e instanceof TypeError) {
        try {
          const found = await request<{ id: string }>(
            "/orders?submissionKey=" + encodeURIComponent(operation.key),
          );
          finish(found.id);
          return;
        } catch {
          // Keep the cart and submission key when the outcome is still unknown.
        }
      }
      if (
        attemptedSend &&
        e instanceof ApiError &&
        e.status >= 400 &&
        e.status < 500 &&
        e.status !== 404 &&
        e.code !== "KEY_CONFLICT"
      ) {
        setPending(null);
        sessionStorage.removeItem(storageKey);
      }
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const total = menu.reduce((sum, m) => sum + m.price * (cart[m.id] ?? 0), 0),
    count = Object.values(cart).reduce((a, b) => a + b, 0);
  return (
    <main className="shell">
      <header>
        <a className="brand" href="/" data-testid="order-home-link">
          ✳ Bếp Nhà
        </a>
        <span className="tag">PHIÊN {session?.label ?? "—"}</span>
      </header>
      <p className="eyebrow">THỰC ĐƠN HÔM NAY</p>
      <h1>
        Món ngon cho bạn<span className="accent">.</span>
      </h1>
      <p className="sub">Chọn món yêu thích, chúng tôi sẽ chuẩn bị ngay.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {order && (
        <p className="success" data-testid="order-success">
          Đã gửi đơn thành công · {order.slice(0, 8)}
        </p>
      )}
      <div className="order-layout">
        <section>
          <div className="section-heading">
            <h2>Thực đơn</h2>
            <span>{menu.length} món</span>
          </div>
          <div className="menu-grid">
            {menu.map((m, i) => (
              <article className="dish card" key={m.id}>
                <div className={"dish-art art-" + (i % 2)}>
                  {i % 2 ? "☕" : "🍑"}
                </div>
                <div className="dish-body">
                  <p className="eyebrow">ĐỒ UỐNG</p>
                  <h3>{m.name}</h3>
                  <p className="price">{money(m.price)}</p>
                  <button
                    data-testid={"menu-add-" + m.id}
                    disabled={!m.available || busy || !!pending}
                    onClick={() =>
                      setCart({ ...cart, [m.id]: (cart[m.id] ?? 0) + 1 })
                    }
                  >
                    {m.available ? "+ Thêm món" : "Tạm hết"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
        <aside className="card basket">
          <h2>
            Giỏ của bạn <span>{count}</span>
          </h2>
          {count === 0 ? (
            <p className="muted">
              Chưa có món nào. Hãy chọn món bạn thích nhé!
            </p>
          ) : (
            menu
              .filter((m) => cart[m.id])
              .map((m) => (
                <div className="basket-row" key={m.id}>
                  <span>
                    {m.name}
                    <small>{money(m.price)}</small>
                  </span>
                  <div>
                    <button
                      data-testid={"cart-minus-" + m.id}
                      className="small"
                      disabled={busy || !!pending}
                      onClick={() =>
                        setCart({
                          ...cart,
                          [m.id]: Math.max(0, (cart[m.id] ?? 0) - 1),
                        })
                      }
                    >
                      −
                    </button>{" "}
                    {cart[m.id]}{" "}
                    <button
                      data-testid={"cart-plus-" + m.id}
                      className="small"
                      disabled={busy || !!pending}
                      onClick={() =>
                        setCart({ ...cart, [m.id]: (cart[m.id] ?? 0) + 1 })
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
          )}
          <div className="total">
            <span>Tạm tính</span>
            <strong>{money(total)}</strong>
          </div>
          <button
            data-testid="order-submit"
            disabled={!count || busy}
            onClick={() => void submit()}
          >
            {busy
              ? "Đang gửi…"
              : pending
                ? "Kiểm tra và thử lại →"
                : "Xác nhận đặt món →"}
          </button>
          <small>Đơn sẽ được gửi trực tiếp đến bếp.</small>
        </aside>
      </div>
    </main>
  );
}
