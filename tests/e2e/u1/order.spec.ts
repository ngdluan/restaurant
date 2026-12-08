import { test, expect } from "@playwright/test";
test("quản lý mở phiên, khách đặt món và bếp thấy đơn", async ({ browser }) => {
  const manager = await browser.newContext();
  const p = await manager.newPage();
  await p.goto("/manage");
  await p.getByTestId("login-password").fill("incorrect-password");
  await p.getByTestId("login-submit").click();
  await expect(p.getByRole("alert")).toBeVisible();
  await p.getByTestId("login-password").fill("test-manager-password");
  await p.getByTestId("login-submit").click();
  await p.getByTestId("manage-create").click();
  const link = p.getByTestId("manage-qr-link");
  await expect(link).toBeVisible();
  const url = await link.getAttribute("href");
  expect(url).toBeTruthy();
  const kitchen = await browser.newContext();
  const k = await kitchen.newPage();
  await k.goto("/kitchen");
  await k.getByTestId("login-password").fill("test-kitchen-password");
  await k.getByTestId("login-submit").click();
  await expect(k.getByText("Đơn đang chờ")).toBeVisible();
  await expect(k.getByText("Đã kết nối")).toBeVisible();
  await kitchen.setOffline(true);
  await expect(k.getByText("Đang kết nối lại")).toBeVisible();
  const guest = await browser.newContext();
  const g = await guest.newPage();
  await g.goto(url!);
  await expect(g.getByTestId("menu-add-tea")).toBeVisible();
  await expect(g).not.toHaveURL(/qr=/);
  await g.reload();
  await g.getByTestId("menu-add-tea").click();
  await g.getByTestId("order-submit").click();
  await expect(g.getByTestId("order-success")).toBeVisible();
  await kitchen.setOffline(false);
  await expect(k.getByText("Đã kết nối")).toBeVisible();
  await expect(
    k.getByTestId("kitchen-orders").getByText("Trà đào"),
  ).toBeVisible();
  await expect(k.getByText("Phiên 1-A")).toBeVisible();
  await expect(
    k.getByTestId("kitchen-orders").getByText("Trà đào"),
  ).toHaveCount(1);
  await manager.close();
  await kitchen.close();
  await guest.close();
});
