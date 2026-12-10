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
- Phiên và giỏ, khác: `/sessions...`, `GET /menu`, `/recommendations/*`, `/realtime/*`.

## Route quản trị thực đơn (apps/server/src/api/menu-routes.ts, đã kiểm ở 40a5050)
| Route | Thân / ghi chú |
|---|---|
| `GET /admin/categories`, `POST /admin/categories` (201), `PATCH|DELETE /admin/categories/{categoryId}` | `AdminCategoryView {categoryId, name, description, imageUrl, imageSrcSet, sortOrder, dishCount}`; `CreateCategoryBody {name, description?}`; `PatchCategoryBody {name?, description?, move?: "up"|"down"}`. KHÔNG có `title`. Vai trò `SA`, `M`. Lỗi trùng tên: `NAME_TAKEN`; xoá khi còn món: `CONFLICT_IN_USE`; lỗi từng trường qua `details.fields` (client: `fieldErrors`) |
| `PUT /admin/categories/{categoryId}/image` (dòng 329-356), `DELETE` (358-372) | `bodyKind: "raw"`, `idempotency: false`, qua `readImageBody`, `menuCatalog.setCategoryImage`/`clearCategoryImage`; trả `AdminCategoryView` |
| `GET|POST /admin/ingredients`, `PATCH|DELETE /admin/ingredients/{ingredientId}`; `PUT|DELETE .../image` (374-416) | `CreateIngredientBody {name, unit?, stockQty}`; `AdminIngredientView` có `stockQty`, `usedIn`, `imageUrl`, `imageSrcSet` |
| `GET|POST /admin/dishes`, `PATCH|DELETE /admin/dishes/{dishId}` | `CreateDishBody {name, categoryId, description, sellingPrice, originalPrice, kcal, bestPick, ingredientIds[], ingredients[{ingredientId, quantity}]}` |
| Gallery món | `POST /admin/dishes/{dishId}/images`, `PUT .../images/order`, `DELETE .../images/{imageId}` (199-255); `PUT|DELETE /admin/dishes/{dishId}/image` |
| `GET /admin/images/pixabay?q=&page=` (418-444), `POST /admin/images/pixabay/import {url}` (446-470) | `PixabaySearchResult {hits[], totalHits}`; lỗi `IMAGE_SEARCH_UNAVAILABLE`; import chỉ host trong `PIXABAY_IMAGE_HOSTS`, https |
| `POST /admin/categories/ai-fill {name<=60}` | `{description<=300, aiSuggested: true}`; client `adminApi.aiFillCategory` |
| `POST /admin/dishes/ai-fill` | `{ingredientIds<=12, categoryId, newIngredientNames<=5, description, kcal...}` |
| `GET /uploads/:file` | công khai; tên khớp `^(logo-|dish-|cat-|...)<32hex>(-w400|-w800)?.<ext>`; `Cache-Control` immutable; SVG có CSP sandbox (mẫu chính xác của prefix: xem packages/contracts, chưa kiểm sâu) |

Hằng số ảnh (packages/contracts/src/index.ts): giới hạn 5 MB (`DISH_IMAGE_MAX_BYTES`), `DISH_IMAGE_WIDTHS` [400, 800, 1200], WebP quality 80, `UPLOAD_PREFIXES` gồm `category: "cat-"`.

Luồng lưu danh mục/nguyên liệu (client): `PATCH|POST` JSON -> `applySingleImage` (PUT/DELETE ảnh hoặc import Pixabay rồi PUT) -> `reload()` danh sách. Nếu ảnh lỗi, bản ghi đã lưu, form giữ `editing = savedId`. Thêm trường vào danh mục (ví dụ `title`) đòi sửa cả `CreateCategoryBodySchema`, `PatchCategoryBodySchema`, `AdminCategoryViewSchema`, core `admin-categories.ts` (kiểm độ dài, `checkName`/`checkDescription` làm mẫu), route và `adminApi`.

## Cách web gọi API
- Client duy nhất: `api<T>(method, path, opts)` (apps/web/src/lib/api.ts): fetch cùng origin, cookie; ghi mang `Idempotency-Key`, lỗi mạng thử lại một lần; lỗi `ApiError {status, code, message, details, requestId}`; 401 nhân viên mở hộp thoại hết phiên.
- `adminApi` (lib/admin.ts) bọc route admin; `useAsync(load, key)` nạp một lần, có `reload()`.
- Danh sách lấy TRỌN BỘ một lần; tìm, lọc, sắp xếp, phân trang chạy phía client.

## Route bếp và SSE (rút gọn, không đổi)
`GET /kitchen/board` (SA, M, K); `POST /items/{id}/advance|revert|remake`, `/cancel-requests/{id}/decision` theo `X_ROLES` + `NEXT`/`BACK`; thân `ItemCommand {expectedStatus, version, note?}`, lỗi `STATUS_CONFLICT` kèm `details.item`. SSE `GET /realtime/stream` kênh `kitchen`, envelope `epoch`, `seq`.

## Hợp đồng liên quan `qr-localhost-link`
`POST /sessions` trả 201 `{session, joinUrl, expiresAt}`; `POST /sessions/{sessionId}/join-codes` trả 201 `{joinUrl, expiresAt}`; `joinUrl` = `<joinBaseUrl>/join/<code>`.
