# API Documentation

REST dưới tiền tố `/api` (Elysia), khoảng 59 route; schema trong packages/contracts/src/schemas.ts. SSE cho thời gian thực. Ghi yêu cầu header Origin nằm trong `ALLOWED_ORIGINS` (`originAllowed`, apps/server/src/api/app.ts).

## Bề mặt phục vụ web
- `GET /health` (cũng `/api/health`).
- Thứ tự khớp trong `createApi`: `/api/*` -> 404 envelope -> `GET /uploads/:file` -> `app.all("*")` (GET/HEAD cho `web.fetch`).
- Cổng 3000 mặc định, hostname 127.0.0.1, `idleTimeout` 60 s.

## Nhóm route (apps/server/src/api)
- Công khai: `GET /health`, `GET /shop`, `POST /auth/login`, `POST|GET /join/{code}`.
- Auth: `POST /auth/logout`, `GET /auth/me`.
- Admin: `/admin/accounts`, `/admin/shop`, `/admin/shop/logo`, `/admin/tables`, `/admin/categories`, `/admin/dishes`, `/admin/ingredients`.
- Phiên và giỏ, khác: như trước (`/sessions...`, `GET /menu`, `/recommendations/*`, `/realtime/*`).

## Route quản trị thực đơn (vùng phân tích của intent `dish-edit-redesign`, apps/server/src/api/menu-routes.ts)
| Route | Thân / ghi chú |
|---|---|
| `GET|POST /admin/categories`, `PATCH|DELETE /admin/categories/{categoryId}` | `CreateCategoryBody {name}`, `PatchCategoryBody` (`name`, `move`); `AdminCategoryView` chỉ id, tên, thứ tự... Không mô tả, không ảnh |
| `GET|POST /admin/dishes`, `PATCH|DELETE /admin/dishes/{dishId}` | `CreateDishBody {name, categoryId, description, sellingPrice, originalPrice, kcal, bestPick, ingredientIds[]}`; `ingredientIds` là mảng id, không có định lượng |
| `PUT /admin/dishes/{dishId}/image` | `bodyKind: "raw"`, `idempotency: false`, tối đa `DISH_IMAGE_MAX_BYTES` 5 MB (+64 KB), kiểu theo nội dung (JPEG/PNG/WebP, không SVG), tối đa `DISH_IMAGE_MAX_PIXELS`; trả `AdminDishView` có `imageUrl`. MỘT ảnh cho mỗi món |
| `DELETE /admin/dishes/{dishId}/image` | xoá ảnh |
| `GET|POST /admin/ingredients`, `PATCH|DELETE /admin/ingredients/{ingredientId}` | `CreateIngredientBody {name, unit}`; `AdminIngredientView` có số món dùng (BR17.2); không ảnh, không tồn kho |
| `POST /admin/dishes/ai-fill` | `AiFillBody {name}` -> `{ingredientIds<=12, categoryId, newIngredientNames<=5, description, kcal...}`; auth staff, không write transaction, log chỉ số liệu |
| `GET /uploads/:file` | công khai; tên khớp `^(logo-|dish-)<32hex>(-w400|-w800)?.<ext>`; kiểu theo đuôi; `Cache-Control: public, max-age=31536000, immutable`; SVG có CSP sandbox; bản `-wN` thiếu thì trả bản lớn nhất |
Chưa tồn tại: upload nhiều ảnh, upload ảnh danh mục/nguyên liệu, route tìm ảnh Pixabay, AI fill danh mục, cập nhật tồn kho nguyên liệu, định lượng nguyên liệu theo món. Khoá `PIXABAY_API_KEY` chưa có ở `loadAssistantSecrets`/`.env.example`.

Hằng số ảnh (packages/contracts/src/index.ts): `DISH_IMAGE_MAX_BYTES` 5 MB, `DISH_IMAGE_WIDTHS` [400, 800, 1200], `DISH_IMAGE_WEBP_QUALITY` 80, `LOGO_MAX_BYTES` 2 MB, `UPLOAD_PREFIXES {logo, dish}`, `UPLOAD_EXTENSIONS`.

## Cách web gọi API
- Client duy nhất: `api<T>(method, path, opts)` (apps/web/src/lib/api.ts): fetch cùng origin, cookie; ghi mang `Idempotency-Key`, lỗi mạng thử lại một lần; lỗi `ApiError {status, code, message, details, requestId}`; 401 nhân viên mở hộp thoại hết phiên.
- `adminApi` (lib/admin.ts) bọc route admin (gồm `setDishImage`, `clearDishImage`, `patchDish`, `createDish`, `listCategories/Ingredients/Dishes`); `useAsync(load, key)` nạp một lần, có `reload()`.
- Danh sách lấy TRỌN BỘ một lần; tìm, lọc, sắp xếp, phân trang chạy phía client.

## Route bếp và SSE (rút gọn, không đổi)
`GET /kitchen/board` (SA, M, K); `POST /items/{id}/advance|revert|remake`, `/cancel-requests/{id}/decision` theo `X_ROLES` + `NEXT`/`BACK`; thân `ItemCommand {expectedStatus, version, note?}`, lỗi `STATUS_CONFLICT` kèm `details.item`. SSE `GET /realtime/stream` kênh `kitchen`, envelope `epoch`, `seq`. `OrderItemView` không có `dishId`/`imageUrl`; ảnh món là `Dish.imageUrl`, `imageSrcSet`.

## Hợp đồng liên quan `qr-localhost-link`
`POST /sessions` trả 201 `{session, joinUrl, expiresAt}`; `POST /sessions/{sessionId}/join-codes` trả 201 `{joinUrl, expiresAt}`; `joinUrl` = `<joinBaseUrl>/join/<code>`.
