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

## Route quản trị thực đơn (apps/server/src/api/menu-routes.ts)
Bảng dưới là trạng thái lúc quét `dish-edit-redesign`; mục "Cập nhật" kế tiếp là hiện trạng đã kiểm lại ở commit bda241b.
| Route | Thân / ghi chú |
|---|---|
| `GET|POST /admin/categories`, `PATCH|DELETE /admin/categories/{categoryId}` | `CreateCategoryBody {name}`, `PatchCategoryBody` (`name`, `move`); lúc đó `AdminCategoryView` chỉ id, tên, thứ tự |
| `GET|POST /admin/dishes`, `PATCH|DELETE /admin/dishes/{dishId}` | `CreateDishBody {name, categoryId, description, sellingPrice, originalPrice, kcal, bestPick, ingredientIds[]}`; `ingredientIds` là mảng id, không có định lượng (lúc đó) |
| `PUT /admin/dishes/{dishId}/image` | `bodyKind: "raw"`, `idempotency: false`, tối đa `DISH_IMAGE_MAX_BYTES` 5 MB (+64 KB), kiểu theo nội dung (JPEG/PNG/WebP, không SVG), tối đa `DISH_IMAGE_MAX_PIXELS`; trả `AdminDishView` có `imageUrl` |
| `DELETE /admin/dishes/{dishId}/image` | xoá ảnh |
| `GET|POST /admin/ingredients`, `PATCH|DELETE /admin/ingredients/{ingredientId}` | `CreateIngredientBody {name, unit}`; `AdminIngredientView` có số món dùng (BR17.2) |
| `POST /admin/dishes/ai-fill` | `AiFillBody {name}` -> `{ingredientIds<=12, categoryId, newIngredientNames<=5, description, kcal...}`; auth staff, không write transaction, log chỉ số liệu |
| `GET /uploads/:file` | công khai; tên khớp `^(logo-|dish-)<32hex>(-w400|-w800)?.<ext>`; kiểu theo đuôi; `Cache-Control: public, max-age=31536000, immutable`; SVG có CSP sandbox; bản `-wN` thiếu thì trả bản lớn nhất |

### Cập nhật hiện trạng (quét `category-edit-form`, menu-routes.ts và admin.ts)
- Ảnh danh mục: `PUT /admin/categories/{categoryId}/image` (thân thô, dòng 329-356, qua `readImageBody`, `menuCatalog.setCategoryImage`) và `DELETE /admin/categories/{categoryId}/image` (dòng 358-372); client: `adminApi.setCategoryImage`, `clearCategoryImage`.
- Ảnh nguyên liệu: `PUT|DELETE /admin/ingredients/{ingredientId}/image` (dòng 374-416).
- Gallery món: `POST /admin/dishes/{dishId}/images`, `PUT /admin/dishes/{dishId}/images/order`, `DELETE /admin/dishes/{dishId}/images/{imageId}` (dòng 199-255).
- Pixabay proxy (khoá giữ ở server): `GET /admin/images/pixabay?q=&page=` -> `PixabaySearchResult {hits[], totalHits}` (dòng 418-444; lỗi `IMAGE_SEARCH_UNAVAILABLE` khi thiếu khoá/lỗi); `POST /admin/images/pixabay/import {url}` -> tải ảnh về (host nằm trong `PIXABAY_IMAGE_HOSTS`, `https` thôi, dòng 446-470) trả blob; client `adminApi.searchPixabay`, `importPixabay` (lib/admin.ts:99-104).
- AI fill danh mục: `adminApi.aiFillCategory(name)` (lib/admin.ts:105) -> trả `{description}`.
- Luồng lưu danh mục (client): `PATCH|POST /admin/categories` JSON -> `applySingleImage` (PUT/DELETE ảnh hoặc import Pixabay rồi PUT) -> `reload()` cả hai danh sách (`run` trong _staff.m4.tsx:40-55). Nếu ảnh lỗi, danh mục đã lưu, form giữ `editing = savedId` (dòng 80-84).
- Bất ngờ cần giữ: bấm Search trong Drawer Pixabay không gọi API danh mục, nhưng do submit lồng nổi bọt nên có thể kích hoạt `PATCH|POST /admin/categories` ngoài ý muốn (xem architecture.md).

Hằng số ảnh (packages/contracts/src/index.ts): `DISH_IMAGE_MAX_BYTES` 5 MB, `DISH_IMAGE_WIDTHS` [400, 800, 1200], `DISH_IMAGE_WEBP_QUALITY` 80, `LOGO_MAX_BYTES` 2 MB, `UPLOAD_PREFIXES {logo, dish}` (lúc đó; có thể đã mở rộng), `UPLOAD_EXTENSIONS`.

## Cách web gọi API
- Client duy nhất: `api<T>(method, path, opts)` (apps/web/src/lib/api.ts): fetch cùng origin, cookie; ghi mang `Idempotency-Key`, lỗi mạng thử lại một lần; lỗi `ApiError {status, code, message, details, requestId}`; 401 nhân viên mở hộp thoại hết phiên.
- `adminApi` (lib/admin.ts) bọc route admin; `useAsync(load, key)` nạp một lần, có `reload()`.
- Danh sách lấy TRỌN BỘ một lần; tìm, lọc, sắp xếp, phân trang chạy phía client.

## Route bếp và SSE (rút gọn, không đổi)
`GET /kitchen/board` (SA, M, K); `POST /items/{id}/advance|revert|remake`, `/cancel-requests/{id}/decision` theo `X_ROLES` + `NEXT`/`BACK`; thân `ItemCommand {expectedStatus, version, note?}`, lỗi `STATUS_CONFLICT` kèm `details.item`. SSE `GET /realtime/stream` kênh `kitchen`, envelope `epoch`, `seq`. `OrderItemView` không có `dishId`/`imageUrl`; ảnh món là `Dish.imageUrl`, `imageSrcSet`.

## Hợp đồng liên quan `qr-localhost-link`
`POST /sessions` trả 201 `{session, joinUrl, expiresAt}`; `POST /sessions/{sessionId}/join-codes` trả 201 `{joinUrl, expiresAt}`; `joinUrl` = `<joinBaseUrl>/join/<code>`.
