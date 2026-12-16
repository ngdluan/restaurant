export * from "./actor.ts";
export * from "./avatar.ts";
export * from "./discount.ts";
export * from "./errors.ts";
export * from "./events.ts";
export * from "./roles.ts";
export * from "./schemas.ts";

/** Cookie names (contract securitySchemes). */
export const STAFF_COOKIE = "staff_session";
export const DEVICE_COOKIE = "guest_device";
export const STAFF_SESSION_HOURS = 12;
export const DEVICE_COOKIE_MAX_AGE_SECONDS = 24 * 60 * 60;
export const JOIN_CODE_TTL_MS = 15 * 60 * 1000;
export const MAX_BODY_BYTES = 64 * 1024;
/** U4: body limit of the small guest write routes (cart lines, orders, cancel requests). */
export const SMALL_BODY_BYTES = 8 * 1024;
/** Logo file limit (BR12.2) and the multipart body limit of its route: 2 MB + 64 KB of envelope. */
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
/** The one message of every logo error (BR12.2, AC1.2.3): wrong type, empty, too large. */
export const LOGO_ERROR_MESSAGE = "Logo must be a JPEG, PNG, WebP or SVG image up to 2 MB";
export const LOGO_BODY_BYTES = LOGO_MAX_BYTES + 64 * 1024;
/** Dish image limit (BR15.4) and the raw body limit of its route: 5 MB + 64 KB. */
export const DISH_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const DISH_IMAGE_BODY_BYTES = DISH_IMAGE_MAX_BYTES + 64 * 1024;
export const DISH_IMAGE_TYPE_MESSAGE = "Image must be JPEG, PNG or WebP.";
export const DISH_IMAGE_SIZE_MESSAGE = "Image must be 5 MB or smaller.";
export const DISH_IMAGE_PIXELS_MESSAGE = "Image dimensions are too large.";
/** Widths (px) of the WebP copies made from one dish image; the last is the largest and the one `image_path` names. */
export const DISH_IMAGE_WIDTHS = [400, 800, 1200] as const;
export const DISH_IMAGE_WEBP_QUALITY = 80;
/** Dish-edit redesign (FR2.3): a dish holds at most this many images; the first is the cover. */
export const MAX_DISH_IMAGES = 8;
/** Pixabay import (FR3.3, NFR1): the only hosts the server downloads from, over HTTPS. */
export const PIXABAY_IMAGE_HOSTS = ["pixabay.com", "cdn.pixabay.com"] as const;
/** Refuse a decoded image with more pixels than this (a small file can still expand into a huge bitmap). */
export const DISH_IMAGE_MAX_PIXELS = 40_000_000;
/** Last line of defence in Bun.serve (maxRequestBodySize); NFR6.16. U3 raised it from 4 MB to 6 MB (> 5 MB + 64 KB). */
export const HARD_BODY_CAP = 6 * 1024 * 1024;

/**
 * Body limit per route, keyed "METHOD routeTemplate" (contract path, no /api). Default MAX_BODY_BYTES;
 * a route that needs more adds one line here (U3 does for dish images). NFR6.16, NFR6.7.
 */
export const BODY_LIMITS: Record<string, number> = {
  // U4 (NFR6.25): cart, order and cancel-request bodies are tiny; 8 KB is plenty and stops abuse early.
  "POST /sessions/{sessionId}/cart/lines": SMALL_BODY_BYTES,
  "PATCH /sessions/{sessionId}/cart/lines/{cartLineId}": SMALL_BODY_BYTES,
  "POST /sessions/{sessionId}/orders": SMALL_BODY_BYTES,
  "POST /items/{orderItemId}/cancel-requests": SMALL_BODY_BYTES,
  "POST /cancel-requests/{cancelRequestId}/withdraw": SMALL_BODY_BYTES,
  // U5 (NFR6.31): revert, remake and the cancel decision carry a tiny JSON body.
  "POST /items/{orderItemId}/revert": SMALL_BODY_BYTES,
  "POST /items/{orderItemId}/remake": SMALL_BODY_BYTES,
  "POST /cancel-requests/{cancelRequestId}/decision": SMALL_BODY_BYTES,
  "PUT /admin/shop/logo": LOGO_BODY_BYTES,
  "PUT /admin/dishes/{dishId}/image": DISH_IMAGE_BODY_BYTES,
  // Dish-edit redesign: the gallery and the one-image routes of categories and ingredients take the same raw body.
  "POST /admin/dishes/{dishId}/images": DISH_IMAGE_BODY_BYTES,
  "PUT /admin/categories/{categoryId}/image": DISH_IMAGE_BODY_BYTES,
  "PUT /admin/ingredients/{ingredientId}/image": DISH_IMAGE_BODY_BYTES,
  // Profile avatar (NFR3): the same raw image body and limit as the other images.
  "PUT /me/avatar": DISH_IMAGE_BODY_BYTES,
};

/**
 * Routes whose "body too large" answer is a 400 on one named field instead of 413 (AC1.2.3, AC1.4.3), keyed like
 * BODY_LIMITS. ApiLayer step 1 and the route's own read both consult it (`tooLargeError`).
 */
export const TOO_LARGE_AS_FIELD: Record<string, { field: string; message: string }> = {
  "PUT /admin/shop/logo": { field: "logo", message: LOGO_ERROR_MESSAGE },
  "PUT /admin/dishes/{dishId}/image": { field: "image", message: DISH_IMAGE_SIZE_MESSAGE },
  "POST /admin/dishes/{dishId}/images": { field: "image", message: DISH_IMAGE_SIZE_MESSAGE },
  "PUT /admin/categories/{categoryId}/image": { field: "image", message: DISH_IMAGE_SIZE_MESSAGE },
  "PUT /admin/ingredients/{ingredientId}/image": { field: "image", message: DISH_IMAGE_SIZE_MESSAGE },
  "PUT /me/avatar": { field: "image", message: DISH_IMAGE_SIZE_MESSAGE },
};

export function bodyLimitFor(method: string, template: string): number {
  return BODY_LIMITS[`${method} ${template}`] ?? MAX_BODY_BYTES;
}

/** File-name prefixes in the uploads directory per owning block; serving and cleanup derive from this (NFR6.15). */
export const UPLOAD_PREFIXES = {
  logo: "logo-",
  dish: "dish-",
  /** Dish-edit redesign (NFR2): category and ingredient images, made like dish images. */
  category: "cat-",
  ingredient: "ing-",
  /** Profile pictures of users (FR4.1), made like dish images. */
  avatar: "avatar-",
} as const;
/** File extensions the server writes and serves per prefix: a dish image is never an SVG (BR15.4, NFR6.18). */
export const UPLOAD_EXTENSIONS = {
  logo: ["png", "jpg", "webp", "svg"],
  dish: ["png", "jpg", "webp"],
  category: ["png", "jpg", "webp"],
  ingredient: ["png", "jpg", "webp"],
  avatar: ["png", "jpg", "webp"],
} as const satisfies Record<keyof typeof UPLOAD_PREFIXES, readonly string[]>;
export const PAYMENT_METHOD = "Cash at counter" as const;
