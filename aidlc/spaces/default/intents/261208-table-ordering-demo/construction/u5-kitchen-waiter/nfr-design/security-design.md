# Thiết kế bảo mật — U5 `u5-kitchen-waiter`

Nguồn: `security-requirements.md` của U5 (NFR6.29–NFR6.35, NFR7.7), nền của U1–U4 (NFR6.1, NFR6.22–NFR6.28, NFR5.1). Mã đã đọc: `apps/server/src/api/{pipeline,routes,rate-limit,limited-body}.ts`, `packages/core/src/kitchen-workflow/index.ts`, `packages/contracts/src/roles.ts`.

## 1. Quyền theo cạnh lùi (NFR6.29)

Bảng `BACK` cạnh `NEXT` của U1: `Served -> Ready` {Kitchen, Waiter}, `Ready -> Cooking` {Kitchen}, `Cooking -> New` {Kitchen}. `revert` kiểm kiểu actor và vai trò trước (khác Kitchen, Waiter thì `FORBIDDEN`), sau đó tra `BACK[expectedStatus]` và kiểm vai trò của cạnh. `remake`: Kitchen, Waiter. `x-roles` thô ở ApiLayer là lớp một, hàm miền là lớp hai (phòng thủ chiều sâu). Vai trò đọc lại trong `writeTx` (NFR5.1).

## 2. Quyết định hủy chỉ Kitchen (NFR6.30)

`decideCancel` kiểm `actor.kind === "staff" && role === "Kitchen"` trước mọi truy vấn khác trừ tồn tại yêu cầu (404 chỉ sau khi vai trò đúng, nên người sai vai trò luôn nhận 403 không dò được id). Route dùng `auth: "staff"`; thiết bị khách không có cookie nhân viên nên nhận 401.

## 3. Giới hạn thân (NFR6.31)

Thêm ba khóa vào `BODY_LIMITS` (`SMALL_BODY_BYTES`). `CancelDecisionBody` là schema TypeBox `{ decision: "approved" | "rejected", version: integer }`; `additionalProperties` không cho phép.

## 4. Trần tốc độ nhóm chuyển trạng thái (NFR6.32)

`rate-limit.ts` thêm khóa `item-status:<staffAccountId>` với trần 240 mỗi cửa sổ một phút, dùng cho `advance`, `revert`, `remake`, `decision`; các route ghi khác giữ khóa 120 của U4. Quá trần: `RATE_LIMITED` + `Retry-After`, log `rate_limited` một dòng mỗi khóa mỗi phút (NFR14.20). Máy khách dừng "All →" khi nhận 429.

## 5. XSS (NFR6.33)

Mọi trường văn bản người dùng (ghi chú món, ghi chú hủy, nhãn) hiện qua nút văn bản JSX; không dùng `dangerouslySetInnerHTML`. Test render chứa `<script>` kiểm không có phần tử script trong DOM.

## 6. Sau checkout (NFR6.34, NFR5.4)

`advance`, `revert`, `remake` không gọi `assertSessionOpen` (FR5.7). `decideCancel` không gọi nó nhưng yêu cầu đã đóng ở checkout nên rơi vào `CANCEL_REQUEST_CLOSED`. Đặt hộ đi qua route của phiên đã kiểm `SESSION_CLOSED` ở U1 (BR8.5).

## 7. Kênh (NFR6.35)

`canSubscribe` và `CHANNEL_ROLES` của U1 đủ; U5 thêm test ma trận và test đổi vai trò khi đang nghe (heartbeat BR11.5 đóng kênh). W1 chỉ đăng ký `session:{id}` của phiên có trong danh sách `staff`.

## 8. Phụ thuộc và bí mật (NFR7.7)

Thêm `@dnd-kit/core` ghim chính xác; `scan-secrets` không đổi; log của route mới chỉ có id và trạng thái (observability-design.md mục 1).
