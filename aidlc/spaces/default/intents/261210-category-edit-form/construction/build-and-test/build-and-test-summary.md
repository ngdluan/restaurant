# Build and Test Summary

Nguồn đầu vào: `construction/code-generation/code-generation-plan.md`, `unit-test-instructions.md`, `code-summary.md`.

## Trạng thái build

Build giao diện web và toàn bộ cổng kiểm tra local (lint, typecheck, test, quét bí mật) đều thành công. Chi tiết trong `test-results.md`.

## Các loại test

- Đơn vị và cấu trúc (render tĩnh) cho web: có, theo Code Generation.
- Test hồi quy cho lỗi: có (`submitPixabaySearch` gọi `preventDefault`, `stopPropagation` và `search`); xem lưu ý ở Giới hạn.
- Chiến lược Minimal: không sinh thêm file hướng dẫn integration, performance hay security.

## Kỳ vọng phủ

Không có mức phủ tối thiểu (lựa chọn có chủ ý của nhóm). Không có ngưỡng nào bị hạ để vượt qua bước này.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T1-regression | Testing Contract (scope bugfix): test hồi quy nhắm đúng lỗi | Có ít nhất một test hồi quy và nó đạt | 1 test hồi quy trong `image-drawer.test.tsx`, đạt | `test-results.md`, 48 đạt trong lệnh của Code Generation | build-and-test | Met |
| T2-suite-green | Testing Contract (scope bugfix): bộ test hiện có vẫn xanh | 0 test hỏng | 1176 đạt, 0 hỏng, 153 file | `bun run test` | build-and-test | Met |
| T3-local-gate | `team.md` Testing Posture: lint, type-check và test xanh trước mỗi commit | Cả ba xanh | lint sạch, typecheck 6 trên 6, test 1176 đạt | `test-results.md` | build-and-test | Met |
| T4-build | Yêu cầu NFR2 và thực hành của nhóm: web build được | `bun run build:web` thành công | Thành công | `test-results.md` | build-and-test | Met |
| T5-coverage-floor | `team.md` Testing Posture: không đặt mức phủ tối thiểu | Không có ngưỡng | Không có ngưỡng để kiểm tra | Thực hành của nhóm | build-and-test | N/A (nhóm có chủ ý không đặt mức phủ) |
| T6-ci | Quy tắc mặc định của org: chạy CI trước khi merge | CI chạy test | Kế hoạch không chạy CI Pipeline; nhóm không có CI | `team.md` (lệnh local thay cho CI) | build-and-test | N/A (kế hoạch không chạy CI Pipeline) |
| T7-browser | FR1.1, FR1.2, FR3.x: hành vi form và Pixabay trong trình duyệt | Chọn ảnh Pixabay không lưu hay xoá form; form mở/đóng đúng | Chưa chạy trong trình duyệt thật | Chỉ có render tĩnh trong Bun | build-and-test | Unverified (chưa có trình duyệt thật chạy; báo tại cổng duyệt) |

## Đánh giá sẵn sàng

- Build-ready: có.
- Test-ready: có, bộ test tự động xanh.
- Deployment-ready: chưa xác nhận trên trình duyệt thật (T7). Khuyến nghị chạy danh sách kiểm tra thủ công trong `unit-test-instructions.md` trên `/m4` và `/m6` trước khi dùng.

## Giới hạn và việc còn lại

- Test hồi quy chỉ gọi hàm `submitPixabaySearch` với sự kiện giả, không render panel trong một form cha, nên chưa khoá được hồi quy nếu ai đó đổi lại cách xử lý cũ (điểm R-01 của reviewer ở Code Generation, đã được chấp nhận làm rủi ro).
- Logic mở/đóng form ở route chưa có test tự động (R-02).
- Sửa danh mục B khi A có thay đổi chưa lưu thì thay đổi của A bị bỏ, không hỏi lại (R-03).
