import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Login } from "../Login";
import { request } from "../api-client";
import { Button } from "../components/ui/button";
export const Route = createFileRoute("/manage")({ component: Manage });
function Manage() {
  const [tables, setTables] = useState<{ id: string; label: string }[]>([]),
    [logged, setLogged] = useState(false),
    [table, setTable] = useState(""),
    [label, setLabel] = useState("1-A"),
    [qr, setQr] = useState(""),
    [error, setError] = useState("");
  async function load() {
    try {
      const rows = await request<{ id: string; label: string }[]>("/tables");
      setTables(rows);
      setTable(rows[0]?.id ?? "");
      setLogged(true);
    } catch {
      setLogged(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function open() {
    try {
      const session = await request<{ id: string }>("/sessions", {
        method: "POST",
        body: JSON.stringify({ tableId: table, label }),
      });
      const result = await request<{ url: string }>(
        "/sessions/" + session.id + "/qr",
        { method: "POST", body: "{}" },
      );
      setQr(result.url);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (!logged) return <Login role="manager" onDone={() => void load()} />;
  return (
    <main className="shell">
      <header>
        <a href="/" data-testid="manage-home-link" className="brand">
          ✳ Bếp Nhà
        </a>
        <span className="tag">QUẢN LÝ</span>
      </header>
      <p className="eyebrow">PHIÊN PHỤC VỤ</p>
      <h1>Mở bàn mới</h1>
      <p className="sub">Tạo mã QR để khách bắt đầu gọi món tại bàn.</p>
      <div className="manager-grid">
        <section className="card">
          <h2>Thông tin phiên</h2>
          <label>
            Bàn
            <select
              data-testid="manage-table"
              value={table}
              onChange={(e) => setTable(e.target.value)}
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  Bàn {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mã phiên
            <input
              data-testid="manage-session-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
          <Button data-testid="manage-create" onClick={() => void open()}>
            Tạo phiên và mã QR →
          </Button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
        <section className="card qr">
          <h2>Mã QR tại bàn</h2>
          {qr ? (
            <>
              <QRCodeSVG value={qr} size={210} />
              <p>Hiệu lực 30 phút</p>
              <a data-testid="manage-qr-link" href={qr}>
                Mở trang khách
              </a>
            </>
          ) : (
            <p className="muted">Mã QR sẽ xuất hiện sau khi tạo phiên.</p>
          )}
        </section>
      </div>
    </main>
  );
}
