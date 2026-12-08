// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Login } from "../../apps/web/src/Login";
import { Button } from "../../apps/web/src/components/ui/button";
import { money, request } from "../../apps/web/src/api-client";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("giao diện và HTTP", () => {
  it("định dạng giá theo đồng Việt Nam", () =>
    expect(money(35000)).toContain("35.000"));
  it("đọc menu qua API", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify([{ id: "tea" }]), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetch);
    expect(await request("/menu")).toEqual([{ id: "tea" }]);
    expect(fetch).toHaveBeenCalledWith("/api/v1/menu", expect.anything());
  });
  it("lấy CSRF trước khi gửi thay đổi", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ csrfToken: "test" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetch);
    await request("/sessions", { method: "POST", body: "{}" });
    expect(fetch.mock.calls[1]?.[1]?.headers).toMatchObject({
      "x-csrf-token": "test",
    });
  });
  it("báo lỗi khi không cấp được CSRF", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 403 })),
    );
    await expect(request("/login", { method: "POST" })).rejects.toThrow(
      "Không thể xác thực",
    );
  });
  it("báo lỗi trả về từ API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Sai quyền" }), {
          status: 403,
        }),
      ),
    );
    await expect(request("/menu")).rejects.toThrow("Sai quyền");
  });
  it("gọi xử lý sau khi đăng nhập", async () => {
    const done = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ csrfToken: "x" }), { status: 200 }),
        )
        .mockResolvedValueOnce(new Response("{}", { status: 200 })),
    );
    render(<Login role="manager" onDone={done} />);
    fireEvent.change(screen.getByTestId("login-password"), {
      target: { value: "demo" },
    });
    fireEvent.click(screen.getByTestId("login-submit"));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
  });
  it("hiển thị lỗi đăng nhập", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ csrfToken: "x" }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: "Sai mật khẩu" }), {
            status: 401,
          }),
        ),
    );
    render(<Login role="kitchen" onDone={() => {}} />);
    fireEvent.click(screen.getByTestId("login-submit"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Sai mật khẩu",
    );
  });
  it("nút chuyển tiếp thao tác và hỗ trợ asChild", () => {
    const click = vi.fn();
    const view = render(<Button onClick={click}>Mở</Button>);
    fireEvent.click(screen.getByText("Mở"));
    expect(click).toHaveBeenCalledOnce();
    view.rerender(
      <Button asChild>
        <a href="/manage">Quản lý</a>
      </Button>,
    );
    expect(screen.getByRole("link").getAttribute("href")).toBe("/manage");
  });
});
