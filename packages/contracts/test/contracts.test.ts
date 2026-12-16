import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
  AvailabilityBodySchema,
  BODY_LIMITS,
  bodyLimitFor,
  CHANNEL_ROLES,
  CreateAccountBodySchema,
  CreateDishBodySchema,
  CreateTableBodySchema,
  DISH_IMAGE_BODY_BYTES,
  DISH_IMAGE_MAX_BYTES,
  ERROR_CODES,
  ERROR_MESSAGE,
  ERROR_STATUS,
  HARD_BODY_CAP,
  isValidEmail,
  LOGO_BODY_BYTES,
  MAX_BODY_BYTES,
  normalizeEmail,
  PatchAccountBodySchema,
  PatchCategoryBodySchema,
  PatchDishBodySchema,
  PatchTableBodySchema,
  PUBLIC_OPERATIONS,
  policyAllows,
  TOO_LARGE_AS_FIELD,
  UPLOAD_EXTENSIONS,
  UPLOAD_PREFIXES,
  UpdateProfileBodySchema,
  UpdateShopBodySchema,
  USERNAME_PATTERN,
  X_ROLES,
} from "../src/index.ts";

describe("U2 contracts", () => {
  test("NFR6.10 the x-roles table lists every new admin route for SuperAdmin and Manager only", () => {
    for (const op of [
      "PUT /admin/shop/logo",
      "DELETE /admin/shop/logo",
      "GET /admin/tables",
      "GET /admin/accounts",
      "POST /admin/accounts",
      "PATCH /admin/accounts/{staffAccountId}",
      "PUT /admin/shop",
      "POST /admin/tables",
      "PATCH /admin/tables/{tableId}",
      "DELETE /admin/tables/{tableId}",
    ] as const) {
      expect([...X_ROLES[op]], op).toEqual(["SA", "M"]);
      expect(policyAllows("Manager", op)).toBe(true);
      expect(policyAllows("Waiter", op)).toBe(false);
      expect(policyAllows("Kitchen", op)).toBe(false);
      expect(policyAllows("Guest", op)).toBe(false);
    }
    expect(PUBLIC_OPERATIONS).toContain("GET /uploads/{file}");
  });

  test("FR4.2 FR5 PatchAccountBody accepts role, status or a profile edit, and no longer a password", () => {
    const ok = (v: unknown) => Value.Check(PatchAccountBodySchema, v);
    expect(ok({ role: "Waiter" })).toBe(true);
    expect(ok({ status: "locked" })).toBe(true);
    expect(ok({ displayName: "New Name" })).toBe(true);
    expect(ok({ email: "a@example.test" })).toBe(true);
    expect(ok({ displayName: "New Name", email: "a@example.test" })).toBe(true);
    expect(ok({})).toBe(false);
    expect(ok({ role: "Waiter", status: "locked" })).toBe(false);
    expect(ok({ role: "Admin" })).toBe(false);
    expect(ok({ newPassword: "long-enough-1" })).toBe(false);
    expect(ok({ displayName: "X", newPassword: "long-enough-1" })).toBe(false);
  });

  test("FR1.2 FR2 NFR2 profile and create bodies require an email; email helpers normalise and validate", () => {
    expect(Value.Check(UpdateProfileBodySchema, { displayName: "A", email: "a@example.test" })).toBe(true);
    expect(Value.Check(UpdateProfileBodySchema, { displayName: "A" })).toBe(false);
    expect(
      Value.Check(UpdateProfileBodySchema, { displayName: "A", email: "a@example.test", role: "M" }),
    ).toBe(false);
    expect([...X_ROLES["PUT /me/profile"]]).toEqual(["SA", "M", "W", "K"]);
    const create = {
      username: "alice",
      displayName: "Alice",
      email: "alice@example.test",
      role: "Waiter",
      password: "12345678",
    };
    expect(Value.Check(CreateAccountBodySchema, create)).toBe(true);
    expect(Value.Check(CreateAccountBodySchema, { ...create, email: undefined })).toBe(false);
    expect(normalizeEmail("  Alice@Example.TEST ")).toBe("alice@example.test");
    expect(isValidEmail("alice@example.test")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail(`${"a".repeat(250)}@x.co`)).toBe(false);
    expect(ERROR_STATUS.EMAIL_TAKEN).toBe(409);
    expect(ERROR_STATUS.INVALID_EMAIL).toBe(400);
  });

  test("BR11.9 BR12.1 BR13.1 body schemas bound the shapes and the sizes", () => {
    const create = {
      username: "Alice",
      displayName: "Alice",
      email: "alice@example.test",
      role: "Waiter",
      password: "12345678",
    };
    expect(Value.Check(CreateAccountBodySchema, create)).toBe(true);
    expect(Value.Check(CreateAccountBodySchema, { ...create, password: "1234567" })).toBe(false);
    expect(Value.Check(CreateAccountBodySchema, { ...create, extra: 1 })).toBe(false);
    expect(new RegExp(USERNAME_PATTERN).test("a.b_9")).toBe(true);
    expect(new RegExp(USERNAME_PATTERN).test("Ab")).toBe(false);
    const shop = { name: "Test Restaurant", phone: "", address: "", primaryColor: "#112233" };
    expect(Value.Check(UpdateShopBodySchema, shop)).toBe(true);
    expect(Value.Check(UpdateShopBodySchema, { ...shop, primaryColor: "red" })).toBe(false);
    expect(Value.Check(UpdateShopBodySchema, { name: "x" })).toBe(false); // PUT replaces all four fields
    expect(Value.Check(CreateTableBodySchema, { name: "Bàn 1", seats: 4, area: null })).toBe(true);
    expect(Value.Check(CreateTableBodySchema, { name: "Bàn 1", seats: 0 })).toBe(false);
    expect(Value.Check(PatchTableBodySchema, {})).toBe(true);
  });

  test("NFR6.16 body limits: default 64 KB, logo route 2 MB + 64 KB, hard cap above both", () => {
    expect(bodyLimitFor("POST", "/sessions")).toBe(MAX_BODY_BYTES);
    expect(bodyLimitFor("PUT", "/admin/shop/logo")).toBe(LOGO_BODY_BYTES);
    // U3 uploads plus the five small U4 routes (NFR6.25).
    expect(Object.keys(BODY_LIMITS).sort()).toEqual(
      [
        "PATCH /sessions/{sessionId}/cart/lines/{cartLineId}",
        "POST /cancel-requests/{cancelRequestId}/withdraw",
        "POST /cancel-requests/{cancelRequestId}/decision",
        "POST /items/{orderItemId}/cancel-requests",
        "POST /items/{orderItemId}/remake",
        "POST /items/{orderItemId}/revert",
        "POST /sessions/{sessionId}/cart/lines",
        "POST /sessions/{sessionId}/orders",
        "PUT /admin/dishes/{dishId}/image",
        "PUT /admin/shop/logo",
        // Dish-edit redesign: gallery upload, category and ingredient image.
        "POST /admin/dishes/{dishId}/images",
        "PUT /admin/categories/{categoryId}/image",
        "PUT /admin/ingredients/{ingredientId}/image",
        "PUT /me/avatar",
      ].sort(),
    );
    expect(LOGO_BODY_BYTES).toBe(2 * 1024 * 1024 + 64 * 1024);
    expect(HARD_BODY_CAP).toBeGreaterThan(LOGO_BODY_BYTES);
  });

  test("NFR6.15 upload prefixes and error codes added by U2", () => {
    // The dish-edit redesign adds the category and ingredient prefixes.
    // The user-management work adds the avatar prefix.
    expect(UPLOAD_PREFIXES).toEqual({
      logo: "logo-",
      dish: "dish-",
      category: "cat-",
      ingredient: "ing-",
      avatar: "avatar-",
    });
    expect(ERROR_CODES).toContain("TABLE_NAME_TAKEN");
    expect(ERROR_STATUS.TABLE_NAME_TAKEN).toBe(409);
    expect(ERROR_MESSAGE.USERNAME_TAKEN).toBe("This username is taken.");
    expect(CHANNEL_ROLES.kitchen).toContain("Waiter"); // FR4.1: every staff role reads the kitchen channel
  });
});

describe("U3 contracts", () => {
  test("NFR6.17 the x-roles table lists every U3 route and only SuperAdmin and Manager may use the admin ones", () => {
    for (const op of [
      "GET /admin/categories",
      "POST /admin/categories",
      "PATCH /admin/categories/{categoryId}",
      "DELETE /admin/categories/{categoryId}",
      "GET /admin/dishes",
      "POST /admin/dishes",
      "PATCH /admin/dishes/{dishId}",
      "DELETE /admin/dishes/{dishId}",
      "PUT /admin/dishes/{dishId}/image",
      "DELETE /admin/dishes/{dishId}/image",
      "GET /admin/ingredients",
      "POST /admin/ingredients",
      "PATCH /admin/ingredients/{ingredientId}",
      "DELETE /admin/ingredients/{ingredientId}",
    ] as const) {
      expect([...X_ROLES[op]], op).toEqual(["SA", "M"]);
      expect(policyAllows("Waiter", op)).toBe(false);
      expect(policyAllows("Guest", op)).toBe(false);
    }
    expect([...X_ROLES["PATCH /dishes/{dishId}/availability"]]).toEqual(["SA", "M", "W"]);
  });

  test("BR15.3 PatchDishBody and CreateDishBody accept but never type a client discountPct", () => {
    const create = { name: "Pho Bo", categoryId: "c1", sellingPrice: 65000 };
    expect(Value.Check(CreateDishBodySchema, create)).toBe(true);
    expect(Value.Check(CreateDishBodySchema, { ...create, discountPct: 50 })).toBe(true); // ignored, not rejected
    expect(Object.keys(CreateDishBodySchema.properties)).not.toContain("discountPct");
    expect(Object.keys(PatchDishBodySchema.properties)).not.toContain("discountPct");
    expect(Value.Check(PatchDishBodySchema, {})).toBe(true);
    expect(Value.Check(PatchDishBodySchema, { originalPrice: null, kcal: null })).toBe(true);
    expect(Value.Check(PatchDishBodySchema, { sellingPrice: "free" })).toBe(false);
  });

  test("BR16.3 PatchCategoryBody takes a name and/or move up or down, nothing else", () => {
    expect(Value.Check(PatchCategoryBodySchema, { move: "up" })).toBe(true);
    expect(Value.Check(PatchCategoryBodySchema, { name: "Mains", move: "down" })).toBe(true);
    expect(Value.Check(PatchCategoryBodySchema, { move: "sideways" })).toBe(false);
    expect(Value.Check(AvailabilityBodySchema, { soldOut: true })).toBe(true);
    expect(Value.Check(AvailabilityBodySchema, { hidden: "yes" })).toBe(false);
  });

  test("NFR6.18 NFR6.20 limits: image route 5 MB + 64 KB, hard cap 6 MB, oversize answers are a field error", () => {
    expect(DISH_IMAGE_MAX_BYTES).toBe(5 * 1024 * 1024);
    expect(bodyLimitFor("PUT", "/admin/dishes/{dishId}/image")).toBe(DISH_IMAGE_BODY_BYTES);
    expect(HARD_BODY_CAP).toBe(6 * 1024 * 1024);
    expect(HARD_BODY_CAP).toBeGreaterThan(DISH_IMAGE_BODY_BYTES);
    // Only the upload routes answer "too large" as a field error; the U4 routes keep 413.
    expect(Object.keys(TOO_LARGE_AS_FIELD).sort()).toEqual(
      [
        "PUT /admin/dishes/{dishId}/image",
        "PUT /admin/shop/logo",
        "POST /admin/dishes/{dishId}/images",
        "PUT /admin/categories/{categoryId}/image",
        "PUT /admin/ingredients/{ingredientId}/image",
        "PUT /me/avatar",
      ].sort(),
    );
    expect(TOO_LARGE_AS_FIELD["PUT /admin/dishes/{dishId}/image"]?.field).toBe("image");
    expect(TOO_LARGE_AS_FIELD["PUT /admin/shop/logo"]?.field).toBe("logo");
  });

  test("NFR6.18 a dish image is never an SVG, a logo still may be", () => {
    expect([...UPLOAD_EXTENSIONS.dish]).not.toContain("svg");
    expect([...UPLOAD_EXTENSIONS.logo]).toContain("svg");
    expect(Object.keys(UPLOAD_EXTENSIONS).sort()).toEqual(Object.keys(UPLOAD_PREFIXES).sort());
  });

  test("NAME_TAKEN is a 409 shared by dishes, categories and ingredients", () => {
    expect(ERROR_CODES).toContain("NAME_TAKEN");
    expect(ERROR_STATUS.NAME_TAKEN).toBe(409);
    expect(ERROR_MESSAGE.NAME_TAKEN.length).toBeGreaterThan(0);
  });
});
