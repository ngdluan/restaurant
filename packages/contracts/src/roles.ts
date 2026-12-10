import type { Role } from "./schemas.ts";

/**
 * `x-roles` table (contract-summary.md, R-04): roles allowed per "METHOD path".
 * SA = SuperAdmin, M = Manager, W = Waiter, K = Kitchen, G = guest device in that open session.
 * Any role not listed gets 403 FORBIDDEN from ApiLayer. Authorisation tests are generated from this table.
 */
export type RoleCode = "SA" | "M" | "W" | "K" | "G";

export const X_ROLES = {
  "GET /auth/me": ["SA", "M", "W", "K"],
  "POST /auth/logout": ["SA", "M", "W", "K"],
  "GET /tables": ["SA", "M", "W"],
  "GET /sessions": ["SA", "M", "W"],
  "POST /sessions": ["SA", "M"],
  "POST /sessions/{sessionId}/join-codes": ["SA", "M", "W", "G"],
  "GET /menu": ["SA", "M", "W", "G"],
  "GET /sessions/{sessionId}/cart": ["SA", "M", "W", "G"],
  "POST /sessions/{sessionId}/cart/lines": ["SA", "M", "W", "G"],
  "PATCH /sessions/{sessionId}/cart/lines/{cartLineId}": ["SA", "M", "W", "G"],
  "DELETE /sessions/{sessionId}/cart/lines/{cartLineId}": ["SA", "M", "W", "G"],
  "POST /sessions/{sessionId}/orders": ["SA", "M", "W", "G"],
  "GET /sessions/{sessionId}/history": ["SA", "M", "W", "G"],
  "GET /kitchen/board": ["SA", "M", "W", "K"],
  "GET /kitchen/access": ["SA", "M", "W", "K"],
  "GET /admin/kitchen-access": ["SA", "M"],
  "PUT /admin/kitchen-access": ["SA", "M"],
  // The four item/decision operations below are open to every staff role here; the real permission is the
  // per-role board switch (kitchen_board_access), checked by core on every call (FR4.4, NFR3).
  "POST /items/{orderItemId}/advance": ["SA", "M", "W", "K"],
  "POST /items/{orderItemId}/cancel": ["SA", "M", "W", "G"],
  "POST /items/{orderItemId}/cancel-requests": ["SA", "M", "W", "G"],
  "POST /cancel-requests/{cancelRequestId}/decision": ["SA", "M", "W", "K"],
  "POST /cancel-requests/{cancelRequestId}/withdraw": ["SA", "M", "W", "G"],
  "POST /items/{orderItemId}/revert": ["SA", "M", "W", "K"],
  "POST /items/{orderItemId}/remake": ["SA", "M", "W", "K"],
  "GET /waiter/ready": ["SA", "M", "W"],
  "GET /sessions/{sessionId}/checkout-preview": ["SA", "M"],
  "POST /sessions/{sessionId}/checkout": ["SA", "M"],
  "GET /realtime/snapshot": ["SA", "M", "W", "K", "G"],
  "GET /realtime/stream": ["SA", "M", "W", "K", "G"],
  "GET /admin/accounts": ["SA", "M"],
  "POST /admin/accounts": ["SA", "M"],
  "PATCH /admin/accounts/{staffAccountId}": ["SA", "M"],
  "PUT /admin/shop": ["SA", "M"],
  "PUT /admin/shop/logo": ["SA", "M"],
  "DELETE /admin/shop/logo": ["SA", "M"],
  "GET /admin/tables": ["SA", "M"],
  "POST /admin/tables": ["SA", "M"],
  "PATCH /admin/tables/{tableId}": ["SA", "M"],
  "DELETE /admin/tables/{tableId}": ["SA", "M"],
  "GET /admin/categories": ["SA", "M"],
  "POST /admin/categories": ["SA", "M"],
  "PATCH /admin/categories/{categoryId}": ["SA", "M"],
  "DELETE /admin/categories/{categoryId}": ["SA", "M"],
  "GET /admin/dishes": ["SA", "M"],
  "POST /admin/dishes": ["SA", "M"],
  "PATCH /admin/dishes/{dishId}": ["SA", "M"],
  "DELETE /admin/dishes/{dishId}": ["SA", "M"],
  "PUT /admin/dishes/{dishId}/image": ["SA", "M"],
  "DELETE /admin/dishes/{dishId}/image": ["SA", "M"],
  "GET /admin/ingredients": ["SA", "M"],
  "POST /admin/ingredients": ["SA", "M"],
  "PATCH /admin/ingredients/{ingredientId}": ["SA", "M"],
  "DELETE /admin/ingredients/{ingredientId}": ["SA", "M"],
  "PATCH /dishes/{dishId}/availability": ["SA", "M", "W"],
  "GET /recommendations/most-ordered": ["SA", "M", "W", "G"],
  "GET /sessions/{sessionId}/recommendations/together": ["SA", "M", "W", "G"],
  "POST /sessions/{sessionId}/assistant": ["G"],
  "POST /admin/dishes/ai-fill": ["SA", "M"],
  // Dish-edit redesign: dish gallery, category/ingredient images, Pixabay proxy, category AI fill.
  "POST /admin/dishes/{dishId}/images": ["SA", "M"],
  "PUT /admin/dishes/{dishId}/images/order": ["SA", "M"],
  "DELETE /admin/dishes/{dishId}/images/{imageId}": ["SA", "M"],
  "PUT /admin/categories/{categoryId}/image": ["SA", "M"],
  "DELETE /admin/categories/{categoryId}/image": ["SA", "M"],
  "PUT /admin/ingredients/{ingredientId}/image": ["SA", "M"],
  "DELETE /admin/ingredients/{ingredientId}/image": ["SA", "M"],
  "GET /admin/images/pixabay": ["SA", "M"],
  "POST /admin/images/pixabay/import": ["SA", "M"],
  "POST /admin/categories/ai-fill": ["SA", "M"],
} as const satisfies Record<string, readonly RoleCode[]>;

export type OperationId = keyof typeof X_ROLES;

/** Routes with `security: []` (no authentication). U1 addition: GET /health. */
export const PUBLIC_OPERATIONS = [
  "GET /shop",
  "POST /auth/login",
  "GET /join/{code}",
  "POST /join/{code}",
  "GET /health",
  "GET /uploads/{file}",
] as const;
export type PublicOperationId = (typeof PUBLIC_OPERATIONS)[number];

export const ROLE_CODE: Record<Role | "Guest", RoleCode> = {
  SuperAdmin: "SA",
  Manager: "M",
  Waiter: "W",
  Kitchen: "K",
  Guest: "G",
};

/**
 * Staff roles allowed to open each SSE channel kind (BR7.2). Shared by `canSubscribe` when a channel is
 * opened and by the 15 s heartbeat that re-checks open channels (BR11.5). Guests only get their own session.
 */
export const CHANNEL_ROLES: Record<"kitchen" | "staff" | "session", readonly Role[]> = {
  kitchen: ["Kitchen", "Waiter", "Manager", "SuperAdmin"],
  staff: ["Manager", "SuperAdmin", "Waiter"],
  session: ["Manager", "SuperAdmin", "Waiter"],
};

/** Channel kind of a channel name ("session:<id>" -> "session"). */
export function channelKind(channel: string): "kitchen" | "staff" | "session" {
  return channel === "kitchen" || channel === "staff" ? channel : "session";
}

/** Policy check used by ApiLayer (C10 StaffAccess.policyAllows). */
export function policyAllows(role: Role | "Guest", operationId: OperationId): boolean {
  const allowed: readonly RoleCode[] = X_ROLES[operationId];
  return allowed.includes(ROLE_CODE[role]);
}
