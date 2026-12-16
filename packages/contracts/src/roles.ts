import type { Role } from "./schemas.ts";

/**
 * `x-roles` table (contract-summary.md, R-04): roles allowed per "METHOD path".
 * SA = SuperAdmin, M = Manager, W = Waiter, K = Kitchen, G = guest device in that open session, C = Customer
 * (registered customer; the role exists in the data model but no customer flow is built yet, so no route lists it).
 * Any role not listed gets 403 FORBIDDEN from ApiLayer. Authorisation tests are generated from this table.
 * For an operation that also appears in OPERATION_PERMISSION the list is the DEFAULT: the real decision is the
 * role x permission matrix stored in the database (FR1.4), and DEFAULT_ROLE_PERMISSIONS is derived from this table.
 */
export type RoleCode = "SA" | "M" | "W" | "K" | "G" | "C";

export const X_ROLES = {
  "GET /auth/me": ["SA", "M", "W", "K"],
  "POST /auth/logout": ["SA", "M", "W", "K"],
  // Profile (FR3, FR4): every signed-in staff user, about themselves only.
  "PUT /me/password": ["SA", "M", "W", "K"],
  "PUT /me/profile": ["SA", "M", "W", "K"],
  "PUT /me/avatar": ["SA", "M", "W", "K"],
  "DELETE /me/avatar": ["SA", "M", "W", "K"],
  // The role x permission matrix (FR1.3).
  "GET /admin/permissions": ["SA", "M"],
  "PUT /admin/permissions": ["SA", "M"],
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
  // The four item/decision operations below are open to every staff role here by default; the real permission is
  // `kitchen.operate` in the role x permission matrix (it replaced the old kitchen_board_access switch).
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

export const ROLE_CODE: Record<Role | "Guest" | "Customer", RoleCode> = {
  SuperAdmin: "SA",
  Manager: "M",
  Waiter: "W",
  Kitchen: "K",
  Guest: "G",
  Customer: "C",
};

/**
 * The permission catalogue (FR1.1): stable identifiers, fixed in code. Managers switch them on and off per role in
 * the role x permission matrix (FR1.3); the server checks the matrix, never only the role name (FR1.4).
 */
export const PERMISSIONS = [
  "kitchen.operate",
  "orders.manage",
  "menu.manage",
  "tables.manage",
  "shop.manage",
  "users.manage",
  "permissions.manage",
  "checkout.process",
  "availability.toggle",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Short English label of each permission, for the matrix screen. */
export const PERMISSION_LABELS: Record<Permission, string> = {
  "kitchen.operate": "Operate the kitchen board",
  "orders.manage": "Open table sessions",
  "menu.manage": "Manage the menu",
  "tables.manage": "Manage tables",
  "shop.manage": "Edit the shop profile",
  "users.manage": "Manage users",
  "permissions.manage": "Change permissions",
  "checkout.process": "Check out a table",
  "availability.toggle": "Mark dishes sold out",
};

/** Permissions that the SuperAdmin role always keeps: nobody can lock themselves out of the system (FR1.5). */
export const SUPERADMIN_LOCKED_PERMISSIONS: readonly Permission[] = ["users.manage", "permissions.manage"];

/**
 * Operations whose decision is a permission of the matrix. Every other operation keeps the plain `X_ROLES` check
 * (public routes, guest routes, reads every staff role needs). The roles listed in `X_ROLES` for these operations
 * are the defaults that `DEFAULT_ROLE_PERMISSIONS` is derived from.
 */
export const OPERATION_PERMISSION = {
  "POST /sessions": "orders.manage",
  "POST /items/{orderItemId}/advance": "kitchen.operate",
  "POST /cancel-requests/{cancelRequestId}/decision": "kitchen.operate",
  "POST /items/{orderItemId}/revert": "kitchen.operate",
  "POST /items/{orderItemId}/remake": "kitchen.operate",
  "GET /sessions/{sessionId}/checkout-preview": "checkout.process",
  "POST /sessions/{sessionId}/checkout": "checkout.process",
  "GET /admin/accounts": "users.manage",
  "POST /admin/accounts": "users.manage",
  "PATCH /admin/accounts/{staffAccountId}": "users.manage",
  "GET /admin/permissions": "permissions.manage",
  "PUT /admin/permissions": "permissions.manage",
  "PUT /admin/shop": "shop.manage",
  "PUT /admin/shop/logo": "shop.manage",
  "DELETE /admin/shop/logo": "shop.manage",
  "GET /admin/tables": "tables.manage",
  "POST /admin/tables": "tables.manage",
  "PATCH /admin/tables/{tableId}": "tables.manage",
  "DELETE /admin/tables/{tableId}": "tables.manage",
  "GET /admin/categories": "menu.manage",
  "POST /admin/categories": "menu.manage",
  "PATCH /admin/categories/{categoryId}": "menu.manage",
  "DELETE /admin/categories/{categoryId}": "menu.manage",
  "GET /admin/dishes": "menu.manage",
  "POST /admin/dishes": "menu.manage",
  "PATCH /admin/dishes/{dishId}": "menu.manage",
  "DELETE /admin/dishes/{dishId}": "menu.manage",
  "PUT /admin/dishes/{dishId}/image": "menu.manage",
  "DELETE /admin/dishes/{dishId}/image": "menu.manage",
  "GET /admin/ingredients": "menu.manage",
  "POST /admin/ingredients": "menu.manage",
  "PATCH /admin/ingredients/{ingredientId}": "menu.manage",
  "DELETE /admin/ingredients/{ingredientId}": "menu.manage",
  "PATCH /dishes/{dishId}/availability": "availability.toggle",
  "POST /admin/dishes/ai-fill": "menu.manage",
  "POST /admin/dishes/{dishId}/images": "menu.manage",
  "PUT /admin/dishes/{dishId}/images/order": "menu.manage",
  "DELETE /admin/dishes/{dishId}/images/{imageId}": "menu.manage",
  "PUT /admin/categories/{categoryId}/image": "menu.manage",
  "DELETE /admin/categories/{categoryId}/image": "menu.manage",
  "PUT /admin/ingredients/{ingredientId}/image": "menu.manage",
  "DELETE /admin/ingredients/{ingredientId}/image": "menu.manage",
  "GET /admin/images/pixabay": "menu.manage",
  "POST /admin/images/pixabay/import": "menu.manage",
  "POST /admin/categories/ai-fill": "menu.manage",
} as const satisfies Partial<Record<keyof typeof X_ROLES, Permission>>;

/** The permission that decides `operationId`, or undefined when the operation uses `X_ROLES` only. */
export function permissionFor(operationId: OperationId): Permission | undefined {
  return (OPERATION_PERMISSION as Partial<Record<OperationId, Permission>>)[operationId];
}

const CODE_OF: Record<Role | "Customer", RoleCode> = {
  SuperAdmin: "SA",
  Manager: "M",
  Waiter: "W",
  Kitchen: "K",
  Customer: "C",
};

/**
 * Defaults of the matrix (FR1.2): a role has a permission when it is listed in `X_ROLES` for an operation that the
 * permission decides. Used when the database has no row for a (role, permission) and to seed migration 0007.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<Role | "Customer", Record<Permission, boolean>> = (() => {
  const out = {} as Record<Role | "Customer", Record<Permission, boolean>>;
  for (const role of Object.keys(CODE_OF) as (Role | "Customer")[]) {
    const row = {} as Record<Permission, boolean>;
    for (const permission of PERMISSIONS) row[permission] = false;
    for (const [op, permission] of Object.entries(OPERATION_PERMISSION) as [OperationId, Permission][]) {
      if ((X_ROLES[op] as readonly RoleCode[]).includes(CODE_OF[role])) row[permission] = true;
    }
    out[role] = row;
  }
  return out;
})();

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
export function policyAllows(role: Role | "Guest" | "Customer", operationId: OperationId): boolean {
  const allowed: readonly RoleCode[] = X_ROLES[operationId];
  return allowed.includes(ROLE_CODE[role]);
}
