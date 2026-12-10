# Thiết kế bảo mật — U4 `u4-sessions-cart`

Nguồn: `security-requirements.md` của U4 (NFR6.23–NFR6.28, NFR7.6), nền của U1–U3 (NFR6.1, NFR6.22). Mã đã đọc: `apps/server/src/api/{pipeline,routes,idempotency,limited-body}.ts`, `packages/contracts/src/{index,errors}.ts`, `packages/core/src/table-sessions/index.ts`.

## 1. Xác thực thiết bị cho mọi route ghi (NFR6.23)

Route giỏ, gửi đơn, hủy, rút dùng `auth: "device"`; `authenticateDevice` đọc thiết bị trong `writeTx`, từ chối khi `leftAt` khác rỗng hoặc phiên đã đóng (`SESSION_CLOSED`). Nhánh "cookie khớp" của `onReplay` ở `POST /join` gọi cùng hàm kiểm (phiên mở và thiết bị chưa rời), nếu không đạt trả `SESSION_CLOSED`; cookie của thiết bị đã rời không tính là cookie phiên khác (BR19.8). Test gọi toàn bộ route ghi sau checkout.

## 2. Phạm vi theo phiên và quyền rút (NFR6.24)

Mọi truy vấn món và yêu cầu hủy có điều kiện `session_id = ctx.sessionId`; không khớp trả 404 (không lộ tồn tại). Rút yêu cầu: cho phép khi `request.deviceId = ctx.deviceId` hoặc vai trò thuộc {Waiter, Manager, SuperAdmin}; `x-roles` của route rút ghi như vậy, Kitchen bị 403.

## 3. Giới hạn thân (NFR6.25)

Thêm vào `BODY_LIMITS` (`packages/contracts/src/index.ts`): `POST /cart/lines`, `PATCH /cart/lines/{lineId}`, `POST /cart/submit`, `POST /cancel-requests`, `POST /cancel-requests/{id}/withdraw` = 8 KB. Ghi chú hủy kiểm ≤ 200 ký tự bằng schema TypeBox và lại ở hàm miền.

## 4. Trần tốc độ (NFR6.26)

Bộ đếm cửa sổ cố định trong bộ nhớ, khóa `d:<deviceId>` hoặc `s:<staffId>`, 120 ghi/phút; khóa riêng `invite:<deviceId>` 10/phút cho tạo mã mời. Đặt ở ApiLayer sau xác thực, trước `write`, nên yêu cầu bị từ chối không mở giao dịch. Vượt trần ném `RATE_LIMITED` (429, đã có trong `errors.ts`) kèm `Retry-After`. Bộ đếm dọn khóa cũ mỗi phút. Không đổi quyết định nghiệp vụ không giới hạn (Q4, Q6).

## 5. Mã mời và replay (NFR6.27)

Mã mời sinh bằng CSPRNG ≥ 128 bit đã có ở U1; U4 không đổi. Thân idempotency chỉ lưu `{sessionId, label, deviceLabel}` và `guestDeviceId`; `storeBody` bỏ mã thô. Cửa sổ 60 giây của BR19.8 tính theo thao tác ghi đầu tiên của thiết bị (`lastSeenAt` chỉ đổi trong giao dịch ghi); lưu ý đây là giảm thiểu, không phải bảo đảm.

## 6. Văn bản do người dùng nhập (NFR6.28)

Ghi chú hủy, nhãn thiết bị, nhãn nhân viên chung ("Waiter"/"Manager") hiện qua JSX văn bản; không dùng `dangerouslySetInnerHTML` (kiểm bằng quét mã nguồn trong test). `PendingCancelInfo.requestedByLabel` là vai trò chung, không `displayName`.

## 7. Bí mật và log (NFR7.6)

Log của U4 không chứa token thiết bị hay nội dung ghi chú đầy đủ; xem `observability-design.md`. Không thêm khóa; `scan-secrets` giữ nguyên.

## 8. Quyết định không làm

Không CAPTCHA, không chặn IP, không thêm lớp mã hóa trường.
