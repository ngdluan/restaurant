// Calls of the U2 admin screens. Writes that are not retried by key use `key: null` (PATCH/PUT/DELETE need no
// Idempotency-Key; POST creates carry one per click, made by `api`).
import type {
  AdminCategoryView,
  AdminDishView,
  AdminIngredientView,
  AdminTableView,
  AiFillCategoryResponse,
  AvailabilityBody,
  ChangePasswordBody,
  CreateAccountBody,
  CreateCategoryBody,
  CreateDishBody,
  CreateIngredientBody,
  CreateTableBody,
  DeleteDishResult,
  DeleteTableResult,
  Me,
  PatchAccountBody,
  PatchCategoryBody,
  PatchDishBody,
  PatchIngredientBody,
  PatchTableBody,
  PermissionMatrixData,
  PermissionsView,
  PixabaySearchResult,
  ShopProfile,
  StaffAccountView,
  UpdateProfileBody,
  UpdateShopBody,
} from "@app/contracts";
import {
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  LOGO_ERROR_MESSAGE,
  LOGO_MAX_BYTES,
} from "@app/contracts";
import { ApiError, api, apiBlob } from "./api.ts";

export const adminApi = {
  listAccounts: () => api<StaffAccountView[]>("GET", "/admin/accounts"),
  createAccount: (body: CreateAccountBody, key?: string) =>
    api<StaffAccountView>("POST", "/admin/accounts", { body, ...(key ? { key } : {}) }),
  patchAccount: (id: string, body: PatchAccountBody) =>
    api<StaffAccountView>("PATCH", `/admin/accounts/${id}`, { body, key: null }),

  getShop: () => api<ShopProfile>("GET", "/shop"),
  updateShop: (body: UpdateShopBody) => api<ShopProfile>("PUT", "/admin/shop", { body, key: null }),
  setLogo: (file: File) => {
    const form = new FormData();
    form.set("logo", file);
    return api<ShopProfile>("PUT", "/admin/shop/logo", { form, body: {}, key: null });
  },
  clearLogo: () => api<ShopProfile>("DELETE", "/admin/shop/logo", { key: null }),

  /** The role x permission matrix (it replaced the kitchen access table). */
  getPermissions: () => api<PermissionsView>("GET", "/admin/permissions"),
  setPermissions: (matrix: PermissionMatrixData) =>
    api<PermissionsView>("PUT", "/admin/permissions", { body: { matrix }, key: null }),

  // ---- Profile: the caller's own details, password and avatar ----
  updateProfile: (body: UpdateProfileBody) => api<Me>("PUT", "/me/profile", { body, key: null }),
  changePassword: (body: ChangePasswordBody) => api<void>("PUT", "/me/password", { body, key: null }),
  /** The picture goes as raw bytes; the server reads the type from the content. */
  setAvatar: (file: Blob) => api<Me>("PUT", "/me/avatar", { raw: file, key: null }),
  clearAvatar: () => api<Me>("DELETE", "/me/avatar", { key: null }),

  listTables: () => api<AdminTableView[]>("GET", "/admin/tables"),
  createTable: (body: CreateTableBody, key?: string) =>
    api<AdminTableView>("POST", "/admin/tables", { body, ...(key ? { key } : {}) }),
  patchTable: (id: string, body: PatchTableBody) =>
    api<AdminTableView>("PATCH", `/admin/tables/${id}`, { body, key: null }),
  deleteTable: (id: string) => api<DeleteTableResult>("DELETE", `/admin/tables/${id}`, { key: null }),

  // ---- U3: menu catalog (M4, M5, M6) ----
  listCategories: () => api<AdminCategoryView[]>("GET", "/admin/categories"),
  createCategory: (body: CreateCategoryBody, key?: string) =>
    api<AdminCategoryView>("POST", "/admin/categories", { body, ...(key ? { key } : {}) }),
  /** Rename and/or move; the answer is the whole renumbered list. */
  patchCategory: (id: string, body: PatchCategoryBody) =>
    api<AdminCategoryView[]>("PATCH", `/admin/categories/${id}`, { body, key: null }),
  deleteCategory: (id: string) =>
    api<{ result: "archived" }>("DELETE", `/admin/categories/${id}`, { key: null }),

  listDishes: () => api<AdminDishView[]>("GET", "/admin/dishes"),
  createDish: (body: CreateDishBody, key?: string) =>
    api<AdminDishView>("POST", "/admin/dishes", { body, ...(key ? { key } : {}) }),
  patchDish: (id: string, body: PatchDishBody) =>
    api<AdminDishView>("PATCH", `/admin/dishes/${id}`, { body, key: null }),
  deleteDish: (id: string) => api<DeleteDishResult>("DELETE", `/admin/dishes/${id}`, { key: null }),
  /** The image goes as raw bytes (no multipart); the server reads the type from the content. */
  setDishImage: (id: string, file: Blob) =>
    api<AdminDishView>("PUT", `/admin/dishes/${id}/image`, { raw: file, key: null }),
  clearDishImage: (id: string) => api<AdminDishView>("DELETE", `/admin/dishes/${id}/image`, { key: null }),
  // ---- Dish-edit redesign: gallery, category / ingredient images, Pixabay, category AI fill ----
  addDishImage: (id: string, file: Blob) =>
    api<AdminDishView>("POST", `/admin/dishes/${id}/images`, { raw: file, key: null }),
  removeDishImage: (id: string, imageId: string) =>
    api<AdminDishView>("DELETE", `/admin/dishes/${id}/images/${imageId}`, { key: null }),
  orderDishImages: (id: string, imageIds: string[]) =>
    api<AdminDishView>("PUT", `/admin/dishes/${id}/images/order`, { body: { imageIds }, key: null }),
  setCategoryImage: (id: string, file: Blob) =>
    api<AdminCategoryView>("PUT", `/admin/categories/${id}/image`, { raw: file, key: null }),
  clearCategoryImage: (id: string) =>
    api<AdminCategoryView>("DELETE", `/admin/categories/${id}/image`, { key: null }),
  setIngredientImage: (id: string, file: Blob) =>
    api<AdminIngredientView>("PUT", `/admin/ingredients/${id}/image`, { raw: file, key: null }),
  clearIngredientImage: (id: string) =>
    api<AdminIngredientView>("DELETE", `/admin/ingredients/${id}/image`, { key: null }),
  searchPixabay: (q: string, page = 1) =>
    api<PixabaySearchResult>(
      "GET",
      `/admin/images/pixabay?${new URLSearchParams({ q, page: String(page) })}`,
    ),
  importPixabay: (url: string) => apiBlob("POST", "/admin/images/pixabay/import", { body: { url } }),
  aiFillCategory: (name: string) =>
    api<AiFillCategoryResponse>("POST", "/admin/categories/ai-fill", {
      body: { name },
      key: null,
      retry: false,
      timeoutMs: 35_000,
    }),
  setAvailability: (id: string, body: AvailabilityBody) =>
    api<AdminDishView>("PATCH", `/dishes/${id}/availability`, { body, key: null }),

  listIngredients: () => api<AdminIngredientView[]>("GET", "/admin/ingredients"),
  createIngredient: (body: CreateIngredientBody, key?: string) =>
    api<AdminIngredientView>("POST", "/admin/ingredients", { body, ...(key ? { key } : {}) }),
  patchIngredient: (id: string, body: PatchIngredientBody) =>
    api<AdminIngredientView>("PATCH", `/admin/ingredients/${id}`, { body, key: null }),
  deleteIngredient: (id: string) =>
    api<{ result: "deleted" }>("DELETE", `/admin/ingredients/${id}`, { key: null }),
};

const DISH_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Checked before sending so a large or wrong file never travels (NFR6.20 layer 1). An empty `type` is let through:
 * the server reads the content and has the last word.
 */
export function checkDishImageFile(file: { size: number; type: string }): string | null {
  if (file.size > DISH_IMAGE_MAX_BYTES) return DISH_IMAGE_SIZE_MESSAGE;
  if (file.type !== "" && !DISH_IMAGE_TYPES.includes(file.type)) return DISH_IMAGE_TYPE_MESSAGE;
  return null;
}

/** Image errors for the image field: 400 on `image`, and the bare 413 of a body over the hard cap. */
export function dishImageErrorText(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 413) return DISH_IMAGE_SIZE_MESSAGE;
  return fieldErrors(error).image ?? null;
}

/** Where a field error from a 400 (`details.fields`) belongs; other errors have no field. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const fields = error.details?.fields;
  return fields && typeof fields === "object" ? (fields as Record<string, string>) : {};
}

/** Logo errors that the form shows under the Upload area: 400 on `logo`, and a 413 from a very large body. */
export function logoErrorText(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 413) return LOGO_ERROR_TEXT;
  return fieldErrors(error).logo ?? null;
}

export const LOGO_ERROR_TEXT = LOGO_ERROR_MESSAGE;

/** Checked before sending so a large file never travels (AC1.2.3). */
export function checkLogoFile(file: { size: number }): string | null {
  return file.size > LOGO_MAX_BYTES ? LOGO_ERROR_TEXT : null;
}
