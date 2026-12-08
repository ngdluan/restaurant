import { useState } from "react";
import { request } from "./api-client";
export function Login({
  role,
  onDone,
}: {
  role: "manager" | "kitchen";
  onDone: () => void;
}) {
  const [username, setUsername] = useState<string>(role);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await request("/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <main className="login card">
      <p className="eyebrow">BẾP NHÀ · NHÂN VIÊN</p>
      <h1>Đăng nhập</h1>
      <p>
        Đăng nhập để tiếp tục vào{" "}
        {role === "manager" ? "quản lý" : "màn hình bếp"}.
      </p>
      <form onSubmit={submit}>
        <label>
          Tên đăng nhập
          <input
            data-testid="login-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          Mật khẩu
          <input
            data-testid="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button data-testid="login-submit" type="submit">
          Đăng nhập
        </button>
      </form>
      <a data-testid="login-home-link" href="/">
        ← Trang chủ
      </a>
    </main>
  );
}
