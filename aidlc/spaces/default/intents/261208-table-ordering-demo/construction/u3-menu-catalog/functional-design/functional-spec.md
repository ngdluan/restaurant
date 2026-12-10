# Functional Spec — U3 `u3-menu-catalog`

Đặc tả hành vi của U3: các luồng theo từng bước, và các trạng thái của món và nhóm. Dữ liệu ở `entities.md`, quy tắc ở `rules.md`. Mọi route dưới đây là route đã có trong `contract-summary.md` (`x-owner: U3`), trừ phần "Thay đổi hợp đồng" ở cuối.

## Luồng 1 — Tạo hoặc sửa món (M5)

1. Quản lý mở M5 từ M4. Màn tải danh sách nhóm chưa lưu trữ và danh sách nguyên liệu.
2. Quản lý nhập tên, nhóm, mô tả, giá bán, giá gốc (tùy chọn), kcal (tùy chọn), cờ Best Pick và chọn nguyên liệu.
3. Quản lý bấm Lưu. Màn gửi `POST /admin/dishes` (món mới) hoặc `PATCH /admin/dishes/{dishId}` (món có sẵn) bằng JSON, không kèm ảnh.
4. Máy chủ chạy BR15.1, BR15.7 rồi, trong một giao dịch ghi, BR15.2 và BR15.3; cắt khoảng trắng, tính `nameKey` và `discountPct`, ghi món.
5. IF có lỗi THEN máy chủ trả toàn bộ lỗi theo từng ô và màn hiện lỗi dưới đúng ô, các ô khác giữ nguyên nội dung (AC1.4.2).
6. IF Quản lý đã chọn file ảnh THEN màn gửi tiếp `PUT /admin/dishes/{dishId}/image` (BR15.4). Lỗi ảnh hiện ở ô ảnh; món đã lưu rồi giữ nguyên và màn ở lại M5 ở chế độ sửa để thử lại ảnh (AC1.4.3).
7. Lưu xong, màn quay về M4 và thấy món mới ở đúng nhóm. Khách thấy món ở lần tải menu kế tiếp (AC1.4.1).

## Luồng 2 — Ảnh món

1. `PUT /admin/dishes/{dishId}/image` nhận thân là bytes ảnh. Máy chủ đọc thân theo giới hạn 5 MB cộng 64 KB (`readLimited` của U2), đọc định dạng từ byte đầu.
2. Hợp lệ thì lưu file `dish-<hex>.<đuôi>` vào thư mục uploads, trong giao dịch ghi đặt `imagePath`, sau commit xóa file cũ.
3. `DELETE /admin/dishes/{dishId}/image` đặt `imagePath` rỗng và xóa file.
4. Khách tải ảnh qua `GET /uploads/{file}` (route công khai của U2; tiền tố `dish-` được thêm vào `UPLOAD_PREFIXES`).

## Luồng 3 — Bật tắt Hidden và Sold out

1. Waiter (từ W1, U5) hoặc Quản lý (từ M4) gửi `PATCH /dishes/{dishId}/availability` với `soldOut` và/hoặc `hidden`.
2. Máy chủ kiểm quyền theo BR15.5; trong giao dịch ghi đọc lại món, đổi cờ.
3. Sau commit phát `dish.availability_changed`. Điện thoại của khách đang mở C1 nhận sự kiện và vẽ lại thẻ món: món Hidden biến mất, món Sold out mờ đi.
4. Giỏ chung đã có món vừa Sold out vẫn giữ dòng đó; lần gửi đơn kế tiếp bị từ chối `DISH_UNAVAILABLE` (hành vi của U1 và U4).

## Luồng 4 — Xóa món

1. Quản lý bấm Xóa ở M4 và xác nhận hộp thoại. Màn gửi `DELETE /admin/dishes/{dishId}`.
2. Máy chủ chạy BR15.6: lưu trữ món nếu đã từng được đặt hoặc còn trong giỏ, xóa hẳn nếu không; xóa file ảnh sau commit.
3. Món biến khỏi M4 trong cả hai trường hợp. Đơn cũ vẫn hiện đúng tên và giá (AC1.4.6).

## Luồng 5 — Quản lý nhóm món (M4)

1. M4 liệt kê nhóm theo `sortOrder` kèm số món chưa lưu trữ.
2. **Tạo:** nhập tên, `POST /admin/categories`; BR16.1, BR16.2.
3. **Đổi tên:** `PATCH /admin/categories/{id}` có `name`; BR16.1.
4. **Đổi thứ tự:** nút lên hoặc xuống gửi `PATCH` có `move` (BR16.3). Màn vẽ lại danh sách từ phản hồi.
5. **Xóa:** `DELETE /admin/categories/{id}`; BR16.4. Bị từ chối thì màn hiện số món ("2 dishes") và nhóm giữ nguyên (AC1.4.5).

## Luồng 6 — Quản lý nguyên liệu (M6)

1. M6 liệt kê nguyên liệu kèm số món chưa lưu trữ đang dùng.
2. **Tạo và sửa:** `POST /admin/ingredients`, `PATCH /admin/ingredients/{id}`; BR17.1. Đổi tên một nguyên liệu hiện ở C2 ở lần tải kế tiếp.
3. **Xóa:** `DELETE`; BR17.2. Bị từ chối thì màn hiện "Used in 2 dishes".

## Luồng 7 — Khách xem menu (C1 và C2)

1. C1 gọi `GET /menu` và nhận nhóm, món theo BR18.1.
2. Mỗi thẻ món vẽ theo BR18.2: ảnh hoặc chữ cái đầu, tên, mô tả, giá; nhãn giảm giá, kcal, Best Pick, Sold out khi có.
3. Bấm một món mở C2 với dòng Ingredients (BR18.2), số lượng 1 đến 20 và ghi chú (hành vi của U1).
4. `dish.availability_changed` làm C1 và C2 vẽ lại (Luồng 3).

## Trạng thái của món

```mermaid
stateDiagram-v2
    [*] --> Active: tạo món
    Active --> Active: sửa, bật tắt Hidden hoặc Sold out
    Active --> Archived: xóa khi everOrdered hoặc còn trong giỏ
    Active --> [*]: xóa khi chưa từng đặt và không còn trong giỏ
    Archived --> [*]: không có đường quay lại
```

Mỗi trạng thái Active có hai cờ độc lập, nên có bốn tổ hợp (hiện và đang bán, Hidden, Sold out, cả hai). Khách chỉ thấy tổ hợp `hidden = false`; trong đó đặt được khi `soldOut = false`.

## Trạng thái của nhóm

```mermaid
stateDiagram-v2
    [*] --> Active: tạo nhóm
    Active --> Active: đổi tên, đổi thứ tự
    Active --> Archived: xóa khi không còn món chưa lưu trữ
    Archived --> [*]
```

## Quan hệ giữa các thực thể

```mermaid
erDiagram
    Category ||--o{ Dish : contains
    Dish }o--o{ Ingredient : "ingredientIds"
```

Sơ đồ chỉ để dễ đọc; `entities.md` là nguồn chính.

## Bảng quy tắc theo luồng

| Luồng | Quy tắc |
|---|---|
| 1 Tạo hoặc sửa món | BR15.1, BR15.2, BR15.3, BR15.7, BR15.8, BR15.9 |
| 2 Ảnh món | BR15.4 |
| 3 Hidden và Sold out | BR15.5 |
| 4 Xóa món | BR15.6 |
| 5 Nhóm món | BR16.1, BR16.2, BR16.3, BR16.4 |
| 6 Nguyên liệu | BR17.1, BR17.2 |
| 7 Khách xem menu | BR18.1, BR18.2 |

## Sửa tài liệu thượng nguồn

Quyết định Q1, Q5 và Q6 của người làm lệch với các tài liệu dưới đây. Thiết kế này theo quyết định; các tài liệu cần sửa trước khi Build and Test so với chúng (cùng đợt sửa ADR-003 trước U4), và đây là danh sách đầy đủ:

- `requirements.md` FR9.2 (dòng "Khi có FR11, giá bán được tính từ giá gốc và % giảm chứ không nhập tay"): giá bán nhập tay, % giảm do hệ thống tính.
- `requirements.md` bảng A8 (dòng giới hạn "% giảm 0–90"): bỏ giới hạn này.
- `requirements.md` FR11.1: giá gốc và giá bán nhập, % giảm tính và làm tròn gần nhất, bỏ giới hạn 0 đến 90; kcal và Best Pick không đổi.
- `stories.md` AC7.1.1: giá gốc 100,000 và giá bán 85,000 cho nhãn "-15%". AC7.1.2: giá gốc 99,999 và giá bán 84,999 cho nhãn "-15%" (làm tròn gần nhất, không còn là làm tròn xuống giá bán). AC7.1.3: % giảm 0 thì không có nhãn; giá bán lớn hơn giá gốc bị từ chối; mức giảm lớn hơn 90% được lưu.
- `components.md` MenuCatalog (đoạn "Khi bật FR11, giá bán = giá gốc × (100 − % giảm) / 100, làm tròn xuống; % giảm 0–90").
- `unit-of-work.md` mục U3 ("Ghi chú: ... % giảm 0–90, làm tròn xuống").
- `contract-summary.md`: dòng `discountPct` của schema Dish (`maximum: 90`, tùy chọn) và mô tả `POST /admin/dishes` ("multipart; ảnh ≤ 5 MB") và `Dish.discountPct` (chỉ ra, không vào).

`traceability.json` giữ `OK` cho AC7.1.1–AC7.1.3 vì BR15.3 và BR18.2 phủ nội dung đã sửa của chúng; nội dung gốc của ba AC này đổi theo danh sách trên.

AC7.1.5 gồm hai nửa: nhãn Best Pick trên thẻ món thuộc U3 (BR18.2); dòng "Suggested for you" thuộc U7.

## Thay đổi hợp đồng và mã dùng chung

Các điểm U3 cần thêm hoặc đổi, để Code Generation sửa `packages/contracts` và các file dùng chung và ghi lại ở `memory.md` của stage Code Generation:

- `PUT` và `DELETE /admin/dishes/{dishId}/image` (route mới, vai trò SA và M). Thân của PUT là byte ảnh thô. `POST /admin/dishes` ở hợp đồng ghi "multipart; ảnh ≤ 5 MB", nhưng U3 tách ảnh ra route riêng giống logo ở U2 để giữ một cách đọc thân cho mọi route.
- `BODY_LIMITS` thêm `PUT /admin/dishes/{dishId}/image` (5 MB cộng 64 KB); `HARD_BODY_CAP` nâng từ 4 MB lên 6 MB; `UPLOAD_PREFIXES` thêm `dish-`. Lỗi quá lớn của route này đổi thành lỗi ở ô ảnh như `logoTooLarge` (cả ở `routes.ts` lẫn `app.ts`).
- `seed.ts` ghi `nameKey` (xem "Migration của U3" ở `entities.md`).
- `PATCH /admin/categories/{id}` thêm trường `move` (`up` hoặc `down`).
- Mã lỗi `NAME_TAKEN` (409) dùng chung cho món, nhóm, nguyên liệu; `USERNAME_TAKEN` và `TABLE_NAME_TAKEN` của U2 giữ nguyên.
- `Dish.discountPct` chỉ ra, không vào: máy khách không gửi (Q1, Q5).
- `Dish.ingredients` ở `GET /menu` là danh sách tên; ở `GET /admin/dishes` thêm `ingredientIds`, `hidden`, `archived`, `everOrdered` cho M4 và M5.
