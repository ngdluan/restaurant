# Build and Test Summary — share-popup-fit

## Trạng thái

- Build: thành công (`bun run build:web`).
- Test: 1280 pass, 0 fail (toàn bộ suite).
- Lint, typecheck, dò bí mật: đều qua.

## Loại test đã tạo

Chiến lược Minimal nên không có file hướng dẫn integration, performance hay security. Test đơn vị theo yêu cầu nằm ở `packages/ui/test/field.test.tsx` và `apps/web/test/guest-header.test.tsx` (stage Code Generation).

## Mức phủ kỳ vọng

Không có sàn phủ (quy ước nhóm).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-SUITE | `team.md`: bộ test hiện có phải xanh | 0 test fail | 1280 pass, 0 fail | test-results.md | build-and-test | Met |
| T-LOCAL-GATE | `team.md`: lint + type-check + test xanh trước commit | cả ba xanh | lint 0 lỗi, typecheck 6/6, test 0 fail | test-results.md | build-and-test | Met |
| T-NFR1 | requirements NFR1: các màn dùng `Dialog` giữ testid, `dialog-title`, Escape, `fixed inset-0` | test hiện có vẫn pass | pass (412 test web và ui) | `field.test.tsx` | build-and-test | Met |
| T-CSS | requirements FR1.1: lớp `dvh` thật sự có trong CSS build | có trong CSS | có `@supports (height:100dvh)` với `max-height: calc(100dvh - 2rem)` | `apps/web/dist/client/assets/styles-*.css` | build-and-test | Met |
| T-FIT | requirements FR1/FR2/NFR2: popup vừa vùng nhìn thấy trên điện thoại, nút đóng thấy được, chạm nền đóng được | hoạt động trên trình duyệt di động | Chưa chạy trên trình duyệt hay điện thoại thật | — | không có stage sau sở hữu | Unverified |
| T-CI | org.md: chạy test trên CI trước khi merge | — | Kế hoạch không có CI Pipeline | — | — | N/A (kế hoạch không chạy CI Pipeline) |

T-FIT là mục duy nhất `Unverified`: lỗi này chỉ tái hiện và kiểm chứng được trên trình duyệt di động thật (hoặc giả lập thiết bị), mà mình không chạy được ở đây. Đây là điểm cần bạn quyết ở cổng duyệt.

## Mức sẵn sàng

- Build-ready: có. Test-ready: có.
- Deployment-ready: có, theo quy trình thủ công của nhóm.

## Giới hạn

- Hành vi bố cục và chạm kiểm bằng chuỗi lớp, đọc nguồn và CSS build, chưa bằng trình duyệt thật.
- Mọi `Dialog` có `onDismiss` giờ có nút "×"; cần xem nhanh các màn khác trên giao diện thật.
