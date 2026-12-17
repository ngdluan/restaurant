# Build and Test Summary — guest-table-menu

## Trạng thái

- Build: thành công (`bun run build:web`).
- Test: 1274 pass, 0 fail (toàn bộ suite).
- Lint, typecheck, dò bí mật: đều qua.

## Loại test đã tạo

Chiến lược Minimal nên không có file hướng dẫn integration, performance hay security. Test đơn vị theo từng yêu cầu nằm ở `apps/web/test/guest-header.test.tsx` (stage Code Generation).

## Mức phủ kỳ vọng

Không có sàn phủ (quy ước nhóm). Mỗi yêu cầu có một test hoặc dựa vào test hiện có của `InviteQrDialog`, `InviteView`.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-SUITE | `team.md` Testing Posture: bộ test hiện có phải xanh | 0 test fail | 1274 pass, 0 fail | `bun test ...` (test-results.md) | build-and-test | Met |
| T-LOCAL-GATE | `team.md`: lint + type-check + test xanh trước commit | cả ba xanh | lint 0 lỗi, typecheck 6/6, test 0 fail | test-results.md | build-and-test | Met |
| T-NFR2 | requirements NFR2: `GuestHeader` render không cần router/context | test cũ vẫn pass | pass | `guest-header.test.tsx` | build-and-test | Met |
| T-NFR3 | requirements NFR3: vừa màn 360 px, vùng bấm ≥ 40 px | hiển thị đúng trên điện thoại | Có `min-h-10` và `max-w-[calc(100vw-2rem)]`; chưa xem trong trình duyệt thật | `guest-header.tsx` | không có stage sau sở hữu | Unverified |
| T-CI | org.md: chạy test trên CI trước khi merge | — | Kế hoạch không có CI Pipeline | — | — | N/A (kế hoạch không chạy CI Pipeline) |

T-NFR3 là mục duy nhất `Unverified`: nó chỉ kiểm chứng được bằng mắt trong trình duyệt thật hoặc trên điện thoại, và mình không chạy được ở đây. Đây là điểm cần bạn quyết ở cổng duyệt.

## Mức sẵn sàng

- Build-ready: có.
- Test-ready: có.
- Deployment-ready: có, theo quy trình thủ công của nhóm (không có CI/CD).

## Giới hạn

- Hành vi tương tác (mở menu, chọn mục, mở popup) kiểm bằng render tĩnh trong Node, chưa bằng trình duyệt thật.
- `aria-haspopup` của nút tên bàn bị `PopoverTrigger` dùng chung đặt thành `dialog` trong khi menu có `role="menu"`.
