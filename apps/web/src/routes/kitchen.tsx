import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Login } from "../Login";
import { request, type Order } from "../api-client";
export const Route = createFileRoute("/kitchen")({ component: Kitchen });
function Kitchen() {
  const [logged, setLogged] = useState(false),
    [orders, setOrders] = useState<Order[]>([]),
    [connected, setConnected] = useState(false),
    [connectionVersion, setConnectionVersion] = useState(0),
    [error, setError] = useState("");
  const seq = useRef(0);
  async function load() {
    const current = ++seq.current;
    try {
      const result = await request<Order[]>("/orders");
      if (current === seq.current) {
        setOrders(result);
        setLogged(true);
        setError("");
      }
    } catch (e) {
      if (current === seq.current) {
        setError((e as Error).message);
        setConnected(false);
      }
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!logged) return;
    const stream = new EventSource("/api/v1/events/kitchen");
    stream.onopen = () => {
      setConnected(true);
      void load();
    };
    stream.onmessage = () => void load();
    stream.onerror = () => setConnected(false);
    const offline = () => setConnected(false);
    const online = () => setConnectionVersion((version) => version + 1);
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    const timer = setInterval(() => void load(), 10000);
    return () => {
      stream.close();
      clearInterval(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [logged, connectionVersion]);
  if (!logged)
    return (
      <Login
        role="kitchen"
        onDone={() => {
          setLogged(true);
          void load();
        }}
      />
    );
  return (
    <main className="shell">
      <header>
        <a className="brand" href="/" data-testid="kitchen-home-link">
          ✳ Bếp Nhà
        </a>
        <span className={connected ? "online" : "offline"}>
          {connected ? "● Đã kết nối" : "● Đang kết nối lại"}
        </span>
      </header>
      <p className="eyebrow">KHU VỰC BẾP</p>
      <h1>
        Đơn đang chờ<span className="accent">.</span>
      </h1>
      <p className="sub">Theo dõi các món khách vừa gửi đến.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="kitchen-grid" data-testid="kitchen-orders">
        {orders.length === 0 ? (
          <div className="card muted">Chưa có đơn mới.</div>
        ) : (
          orders.map((o) => (
            <article className="card ticket" key={o.id}>
              <div className="ticket-top">
                <strong>Phiên {o.sessionLabel}</strong>
                <span className="tag">MỚI NHẬN</span>
              </div>
              <p className="muted">
                #{o.id.slice(0, 8)} ·{" "}
                {new Date(o.createdAt).toLocaleTimeString("vi-VN")}
              </p>
              {o.items.map((item) => (
                <div className="ticket-item" key={item.id}>
                  <strong>{item.quantity}×</strong>
                  <span>{item.name}</span>
                </div>
              ))}
            </article>
          ))
        )}
      </section>
    </main>
  );
}
