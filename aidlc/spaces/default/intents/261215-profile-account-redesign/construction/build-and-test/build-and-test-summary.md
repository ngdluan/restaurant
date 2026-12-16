# Tóm tắt Build and Test — profile-account-redesign

## Trạng thái build và điều kiện
Build web và cổng `bun run verify` thành công. Điều kiện: Bun đã cài, `.env` cục bộ có sẵn (không thêm biến mới).

## Loại test
Chiến lược Minimal: chỉ test đơn vị và test route theo từng yêu cầu (không có tệp hướng dẫn tích hợp, hiệu năng hay bảo mật bổ sung). Test giao diện là markup tĩnh (Node, `renderToStaticMarkup`), không phải trình duyệt thật.

## Mức phủ kỳ vọng
Không đặt mức phủ tối thiểu (lựa chọn của nhóm). Mỗi yêu cầu FR/NFR có ít nhất một test hoặc dòng truy vết (xem `cross-unit-traceability.md`).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T1 | Testing Contract (scope floor express) | Bộ test hiện có vẫn xanh | 1236 đạt, 0 lỗi | `test-results.md` (`bun run test`) | build-and-test | Met |
| T2 | Testing Contract (Minimal strategy) | Mỗi yêu cầu có test, mỗi thành phần có test đường đi đúng | 60 test theo phạm vi, đạt hết; FR/NFR đều có đích trong truy vết | `test-results.md`, `cross-unit-traceability.md` | build-and-test | Met |
| T3 | team.md Testing Posture (cổng cục bộ) | Biome + `tsc --noEmit` + test xanh trước commit | `bun run verify` mã thoát 0 | `test-results.md` | build-and-test | Met |
| T4 | NFR7 (requirements.md) | Test cũ về đặt lại mật khẩu được cập nhật, không xoá | 9 tệp test cũ đổi sang hành vi mới, không xoá test nào | `code-summary.md` | build-and-test | Met |
| T5 | org.md/Testing Contract "chạy test trên CI trước khi merge" | Chỉ áp dụng khi kế hoạch có CI Pipeline | N/A: kế hoạch express không chạy CI Pipeline | `aidlc-state.md` | n/a | N/A |
| T6 | NFR5 (khả năng dùng, giao diện) | Nhãn, lỗi cạnh trường, thao tác bàn phím | Markup tĩnh có nhãn và `data-testid`; hành vi bàn phím và bố cục điện thoại chưa chạy trên trình duyệt thật | `apps/web/test/profile-view.test.tsx`, `apps/web/test/a1.test.tsx` | build-and-test | Unverified (trình duyệt) |

T6 chỉ thiếu việc kiểm tra bằng trình duyệt thật, nên nêu ở bước duyệt thay vì coi là lỗi.

## Đánh giá sẵn sàng
- Build-ready: có.
- Test-ready: có.
- Deployment-ready: có điều kiện. Nên mở `/profile`, `/a1` và tab Users của M9 trên trình duyệt (kể cả màn hình điện thoại) trước khi demo. Triển khai thủ công theo thực hành của nhóm: pull, cài thư viện, khởi động lại (không có migration).

## Hạn chế và việc còn lại
- Tài khoản cũ có `email = null` phải nhập email ở lần sửa tiếp theo.
- Backlog (ngoài phạm vi): quên mật khẩu bằng token, xác thực email, SSO Google, dịch vụ gửi mail. Khi làm SSO không tự liên kết tài khoản chỉ theo email chưa xác thực.
