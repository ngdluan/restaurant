// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Route as HomeRoute } from "../../apps/web/src/routes/index";
import { Route as ManageRoute } from "../../apps/web/src/routes/manage";
import { Route as OrderRoute } from "../../apps/web/src/routes/order";
import { Route as KitchenRoute } from "../../apps/web/src/routes/kitchen";
import { ApiError, request } from "../../apps/web/src/api-client";

vi.mock("../../apps/web/src/api-client", () => ({
  request: vi.fn(),
  money: (n: number) => String(n),
  ApiError: class extends Error {
    constructor(
      public status: number,
      public code: string,
      message: string,
    ) {
      super(message);
    }
  },
}));
const req = vi.mocked(request);
const Home = HomeRoute.options.component!;
const Manage = ManageRoute.options.component!;
const OrderPage = OrderRoute.options.component!;
const Kitchen = KitchenRoute.options.component!;
class FakeStream {
  static last: FakeStream;
  onopen: (() => void) | null = null;
  onmessage: (() => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn();
  constructor() {
    FakeStream.last = this;
  }
}
beforeEach(() => {
  req.mockReset();
  window.history.replaceState({}, "", "/");
  sessionStorage.clear();
  vi.stubGlobal("EventSource", FakeStream);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("màn quản lý", () => {
  it("liên kết trang chủ dẫn đến các vai trò", () => {
    render(<Home />);
    expect(screen.getByTestId("home-manager-link").getAttribute("href")).toBe(
      "/manage",
    );
  });
  it("chọn bàn và tạo mã QR", async () => {
    req
      .mockResolvedValueOnce([{ id: "t", label: "1" }])
      .mockResolvedValueOnce({ id: "s" })
      .mockResolvedValueOnce({ url: "http://localhost/order?qr=x" });
    render(<Manage />);
    await screen.findByTestId("manage-create");
    fireEvent.change(screen.getByTestId("manage-session-label"), {
      target: { value: "1-B" },
    });
    fireEvent.click(screen.getByTestId("manage-create"));
    expect(
      (await screen.findByTestId("manage-qr-link")).getAttribute("href"),
    ).toContain("qr=x");
  });
  it("hiện lỗi tạo phiên", async () => {
    req
      .mockResolvedValueOnce([{ id: "t", label: "1" }])
      .mockRejectedValueOnce(new Error("Không thể mở"));
    render(<Manage />);
    fireEvent.click(await screen.findByTestId("manage-create"));
    expect((await screen.findByRole("alert")).textContent).toBe("Không thể mở");
  });
  it("yêu cầu đăng nhập nếu không đọc được bàn", async () => {
    req.mockRejectedValueOnce(new Error("unauthenticated"));
    render(<Manage />);
    await waitFor(() =>
      expect(screen.getByTestId("login-submit")).toBeTruthy(),
    );
  });
});

describe("màn khách", () => {
  it("yêu cầu mã QR khi không có mã", async () => {
    req.mockRejectedValueOnce(new Error("Vui lòng quét mã QR tại bàn."));
    render(<OrderPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("QR");
  });
  it("hiện lỗi mã không hợp lệ", async () => {
    window.history.replaceState({}, "", "/?qr=bad");
    req.mockRejectedValueOnce(new Error("Mã sai"));
    render(<OrderPage />);
    expect((await screen.findByRole("alert")).textContent).toBe("Mã sai");
  });
  it("chọn và điều chỉnh món rồi gửi một đơn", async () => {
    window.history.replaceState({}, "", "/?qr=x");
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
        { id: "old", name: "Hết", price: 5, available: false },
      ])
      .mockResolvedValueOnce({ id: "order-123" });
    render(<OrderPage />);
    fireEvent.click(await screen.findByTestId("menu-add-tea"));
    fireEvent.click(screen.getByTestId("cart-plus-tea"));
    fireEvent.click(screen.getByTestId("cart-minus-tea"));
    expect(
      (screen.getByTestId("menu-add-old") as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByTestId("order-success")).textContent).toContain(
      "order-12",
    );
  });
  it("giữ giỏ khi gửi thất bại", async () => {
    window.history.replaceState({}, "", "/?qr=x");
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
      ])
      .mockRejectedValueOnce(new Error("Mạng lỗi"));
    render(<OrderPage />);
    fireEvent.click(await screen.findByTestId("menu-add-tea"));
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByRole("alert")).textContent).toBe("Mạng lỗi");
    expect(screen.getByTestId("cart-plus-tea")).toBeTruthy();
  });
  it("đối chiếu đơn đã lưu khi kết nối bị gián đoạn", async () => {
    window.history.replaceState({}, "", "/?qr=x");
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
      ])
      .mockRejectedValueOnce(new TypeError("Mất mạng"))
      .mockResolvedValueOnce({ id: "saved-order" });
    render(<OrderPage />);
    fireEvent.click(await screen.findByTestId("menu-add-tea"));
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByTestId("order-success")).textContent).toContain(
      "saved-or",
    );
    expect(req.mock.calls.at(-1)?.[0]).toContain("submissionKey=");
  });
  it("khôi phục quyền và đơn chờ sau khi tải lại mà không đổi QR", async () => {
    sessionStorage.setItem(
      "pending-order:s",
      JSON.stringify({
        key: "frozen",
        sessionId: "s",
        items: [{ menuItemId: "tea", quantity: 1 }],
      }),
    );
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
      ])
      .mockResolvedValueOnce({ id: "already-saved" });
    render(<OrderPage />);
    expect(
      ((await screen.findByTestId("cart-plus-tea")) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByTestId("order-success")).textContent).toContain(
      "already-",
    );
    expect(req.mock.calls[0]?.[0]).toBe("/guest-grants/current");
    expect(req.mock.calls[2]?.[0]).toContain("submissionKey=frozen");
  });
  it("khóa giỏ sau khi mất phản hồi và lần đối chiếu đầu cũng thất bại", async () => {
    window.history.replaceState({}, "", "/?qr=x");
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
      ])
      .mockRejectedValueOnce(new TypeError("Mất phản hồi"))
      .mockRejectedValueOnce(new TypeError("Mất đối chiếu"))
      .mockResolvedValueOnce({ id: "saved-order" });
    render(<OrderPage />);
    fireEvent.click(await screen.findByTestId("menu-add-tea"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await screen.findByRole("alert");
    expect(
      (screen.getByTestId("cart-plus-tea") as HTMLButtonElement).disabled,
    ).toBe(true);
    const sent = JSON.parse(String(req.mock.calls[2]?.[1]?.body));
    expect(sent.items).toEqual([{ menuItemId: "tea", quantity: 1 }]);
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByTestId("order-success")).textContent).toContain(
      "saved-or",
    );
    expect(req.mock.calls.filter(([path]) => path === "/orders")).toHaveLength(
      1,
    );
  });
  it("gửi lại chính nội dung và khóa khi đối chiếu xác định chưa có đơn", async () => {
    window.history.replaceState({}, "", "/?qr=x");
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
      ])
      .mockRejectedValueOnce(new TypeError("Mất mạng"))
      .mockRejectedValueOnce(new TypeError("Mất đối chiếu"))
      .mockRejectedValueOnce(new ApiError(404, "NOT_FOUND", "Chưa tìm thấy"))
      .mockResolvedValueOnce({ id: "retry-order" });
    render(<OrderPage />);
    fireEvent.click(await screen.findByTestId("menu-add-tea"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await screen.findByRole("alert");
    const first = req.mock.calls.find(([path]) => path === "/orders")?.[1];
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByTestId("order-success")).textContent).toContain(
      "retry-or",
    );
    const posts = req.mock.calls.filter(([path]) => path === "/orders");
    expect(posts).toHaveLength(2);
    expect(posts[1]?.[1]).toEqual(first);
  });
  it("giữ khóa pending khi không có quyền tra cứu", async () => {
    sessionStorage.setItem(
      "pending-order:s",
      JSON.stringify({
        key: "frozen",
        sessionId: "s",
        items: [{ menuItemId: "tea", quantity: 1 }],
      }),
    );
    req
      .mockResolvedValueOnce({ sessionId: "s", label: "1-A" })
      .mockResolvedValueOnce([
        { id: "tea", name: "Trà", price: 10, available: true },
      ])
      .mockRejectedValueOnce(new ApiError(403, "FORBIDDEN", "Không đủ quyền"));
    render(<OrderPage />);
    await screen.findByTestId("cart-plus-tea");
    fireEvent.click(screen.getByTestId("order-submit"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Không đủ quyền",
    );
    expect(sessionStorage.getItem("pending-order:s")).toContain("frozen");
    expect(
      (screen.getByTestId("cart-plus-tea") as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

describe("màn bếp", () => {
  it("nhận danh sách, cập nhật kết nối và phục hồi", async () => {
    req.mockResolvedValue([
      {
        id: "order-1",
        sessionId: "s",
        sessionLabel: "1-A",
        createdAt: 0,
        items: [
          {
            id: "i",
            name: "Trà",
            quantity: 1,
            status: "received",
            priceSnapshot: 10,
          },
        ],
      },
    ]);
    render(<Kitchen />);
    expect(await screen.findByText("Phiên 1-A")).toBeTruthy();
    act(() => FakeStream.last.onopen?.());
    expect(screen.getByText(/Đã kết nối/)).toBeTruthy();
    act(() => FakeStream.last.onmessage?.());
    act(() => FakeStream.last.onerror?.());
    expect(screen.getByText(/Đang kết nối lại/)).toBeTruthy();
    act(() => window.dispatchEvent(new Event("offline")));
    act(() => window.dispatchEvent(new Event("online")));
  });
  it("chờ đăng nhập nếu đọc hàng đợi thất bại", async () => {
    req.mockRejectedValueOnce(new Error("unauthenticated"));
    render(<Kitchen />);
    await waitFor(() =>
      expect(screen.getByTestId("login-submit")).toBeTruthy(),
    );
  });
});
