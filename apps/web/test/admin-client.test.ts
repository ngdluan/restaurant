import { afterEach, describe, expect, test } from "bun:test";
import { DISH_IMAGE_MAX_BYTES, LOGO_MAX_BYTES } from "@app/contracts";
import {
  adminApi,
  checkDishImageFile,
  checkLogoFile,
  dishImageErrorText,
  logoErrorText,
} from "../src/lib/admin.ts";
import { ApiError, api, notifySessionExpired, onSessionExpired } from "../src/lib/api.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

interface Seen {
  url: string;
  init: RequestInit;
}
function mockFetch(status: number, body: unknown): Seen[] {
  const seen: Seen[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return seen;
}

describe("U2 web API client (Step 15)", () => {
  test("PATCH, PUT and DELETE are sent without an Idempotency-Key; a POST create has one", async () => {
    const seen = mockFetch(200, {});
    await adminApi.patchAccount("a1", { status: "locked" });
    await adminApi.updateShop({ name: "N", phone: "", address: "", primaryColor: "#112233" });
    await adminApi.deleteTable("t1");
    await adminApi.createTable({ name: "T" });
    const keys = seen.map((s) => (s.init.headers as Record<string, string>)["Idempotency-Key"]);
    expect(keys.slice(0, 3)).toEqual([undefined, undefined, undefined]);
    expect(keys[3]).toBeString();
    expect(seen.map((s) => s.init.method)).toEqual(["PATCH", "PUT", "DELETE", "POST"]);
  });

  test("the logo goes as multipart FormData with no JSON Content-Type", async () => {
    const seen = mockFetch(200, {});
    await adminApi.setLogo(new File([new Uint8Array([1])], "l.png", { type: "image/png" }));
    const first = seen[0] as Seen;
    expect(first.init.body).toBeInstanceOf(FormData);
    expect((first.init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
    expect(first.url).toBe("/api/admin/shop/logo");
  });

  test("AC1.1.4 a 401 on a staff call tells the session-expired dialog and the error still reaches the caller", async () => {
    mockFetch(401, { code: "SESSION_EXPIRED", message: "Session expired — sign in again" });
    let opened = 0;
    const off = onSessionExpired(() => opened++);
    await expect(api("GET", "/admin/accounts")).rejects.toBeInstanceOf(ApiError);
    expect(opened).toBe(1);
    off();
    await expect(api("GET", "/admin/accounts")).rejects.toBeInstanceOf(ApiError);
    expect(opened).toBe(1); // unsubscribed
  });

  test("a failed sign-in, /auth/me and non-401 errors do not open the dialog", () => {
    let opened = 0;
    const off = onSessionExpired(() => opened++);
    notifySessionExpired("/auth/login", 401);
    notifySessionExpired("/auth/me", 401);
    notifySessionExpired("/admin/tables", 403);
    expect(opened).toBe(0);
    off();
  });

  test("AC1.2.3 logo errors: a file over 2 MB is refused before sending; 400 and 413 map to the logo field", () => {
    expect(checkLogoFile({ size: LOGO_MAX_BYTES })).toBeNull();
    expect(checkLogoFile({ size: LOGO_MAX_BYTES + 1 })).toContain("2 MB");
    expect(logoErrorText(new ApiError(413, "PAYLOAD_TOO_LARGE", "x"))).toContain("2 MB");
    expect(logoErrorText(new ApiError(400, "VALIDATION_FAILED", "x", { fields: { logo: "bad logo" } }))).toBe(
      "bad logo",
    );
    expect(logoErrorText(new ApiError(400, "VALIDATION_FAILED", "x", { fields: { name: "n" } }))).toBeNull();
    expect(logoErrorText(new Error("x"))).toBeNull();
  });
});

describe("U3 web API client (menu admin)", () => {
  test("PATCH, PUT and DELETE of the menu are sent without an Idempotency-Key; the three creates carry one", async () => {
    const seen = mockFetch(200, {});
    await adminApi.patchCategory("c1", { move: "up" });
    await adminApi.patchDish("d1", { bestPick: true });
    await adminApi.patchIngredient("i1", { unit: "g" });
    await adminApi.setAvailability("d1", { soldOut: true });
    await adminApi.deleteCategory("c1");
    await adminApi.deleteDish("d1");
    await adminApi.deleteIngredient("i1");
    await adminApi.clearDishImage("d1");
    await adminApi.createCategory({ name: "N" });
    await adminApi.createDish({ name: "D", categoryId: "c1", sellingPrice: 1 });
    await adminApi.createIngredient({ name: "I" });
    const keys = seen.map((s) => (s.init.headers as Record<string, string>)["Idempotency-Key"]);
    expect(keys.slice(0, 8).every((k) => k === undefined)).toBe(true);
    expect(keys.slice(8).every((k) => typeof k === "string")).toBe(true);
    expect(seen.map((s) => s.url)).toContain("/api/dishes/d1/availability");
  });

  test("AC1.4.3 the dish image goes as the raw file with no JSON Content-Type and no key", async () => {
    const seen = mockFetch(200, {});
    const file = new File([new Uint8Array([1, 2, 3])], "pho.png", { type: "image/png" });
    await adminApi.setDishImage("d1", file);
    const first = seen[0] as Seen;
    expect(first.url).toBe("/api/admin/dishes/d1/image");
    expect(first.init.method).toBe("PUT");
    expect(first.init.body).toBe(file);
    const headers = first.init.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBeUndefined();
    expect(headers["Idempotency-Key"]).toBeUndefined();
  });

  test("NFR6.20 layer 1: a file over 5 MB or of another type is refused before sending; an empty type goes to the server", () => {
    expect(checkDishImageFile({ size: DISH_IMAGE_MAX_BYTES, type: "image/png" })).toBeNull();
    expect(checkDishImageFile({ size: DISH_IMAGE_MAX_BYTES + 1, type: "image/png" })).toBe(
      "Image must be 5 MB or smaller.",
    );
    expect(checkDishImageFile({ size: 10, type: "image/bmp" })).toBe("Image must be JPEG, PNG or WebP.");
    expect(checkDishImageFile({ size: 10, type: "image/svg+xml" })).toBe("Image must be JPEG, PNG or WebP.");
    expect(checkDishImageFile({ size: 10, type: "" })).toBeNull();
  });

  test("a 413 with no envelope and a 400 on image both read as the image field's text; other errors do not", () => {
    expect(dishImageErrorText(new ApiError(413, "PAYLOAD_TOO_LARGE", "x"))).toBe(
      "Image must be 5 MB or smaller.",
    );
    expect(
      dishImageErrorText(new ApiError(400, "VALIDATION_FAILED", "x", { fields: { image: "bad image" } })),
    ).toBe("bad image");
    expect(dishImageErrorText(new ApiError(500, "INTERNAL", "x"))).toBeNull();
    expect(dishImageErrorText(new Error("x"))).toBeNull();
  });
});
