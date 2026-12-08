import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/")({ component: Home });
function Home() {
  return (
    <main className="landing">
      <div className="logo">✳</div>
      <p className="eyebrow">BẾP NHÀ · DEMO</p>
      <h1>
        Chào mừng
        <br />
        đến với bàn ăn.
      </h1>
      <p>Những món ngon được chuẩn bị dành riêng cho bạn.</p>
      <div className="home-links">
        <a data-testid="home-manager-link" href="/manage">
          Quản lý phiên <span>↗</span>
        </a>
        <a data-testid="home-kitchen-link" href="/kitchen">
          Màn hình bếp <span>↗</span>
        </a>
      </div>
      <p className="muted">Khách vui lòng quét mã QR tại bàn để bắt đầu.</p>
    </main>
  );
}
