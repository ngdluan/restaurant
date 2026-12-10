# Build and Test Summary

## Trạng thái
- Build: thành công. Lint, typecheck, quét bí mật: xanh.
- Test: 992/992 pass trên cả bộ (xem `test-results.md` về một test phụ thuộc môi trường).

## Loại test
Chiến lược Minimal: không có file hướng dẫn tích hợp, hiệu năng hay bảo mật riêng. Test đơn vị và tích hợp nhẹ đã chạy theo `code-generation/unit-test-instructions.md`.

## Kỳ vọng mức phủ
Không đặt mức phủ tối thiểu (lựa chọn của nhóm).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1 | requirements.md | Bản WebP 400 px của ảnh 3000×2000 nhỏ hơn 150 KB | Đạt | `packages/core/test/dish-image-variants.test.ts` pass | build-and-test | Met |
| NFR2 | requirements.md | Upload ảnh 5 MB gồm resize dưới 3 giây | Đạt | `apps/server/test/menu-perf.test.ts` pass (ngưỡng ≤ 3 s) | build-and-test | Met |
| CI-obligation | Testing Contract | Chạy test trên CI trước khi merge | Không áp dụng | Kế hoạch không chạy CI Pipeline; cổng là lệnh kiểm tra local | build-and-test | N/A |
| Coverage-floor | team.md | Mức phủ tối thiểu | Không đặt | Nhóm chủ động bỏ sàn phủ | build-and-test | N/A |

## Mức sẵn sàng
- Build-ready: có. Test-ready: có. Deployment-ready: bản demo chạy thủ công trên máy người làm; không có môi trường triển khai.

## Hạn chế và việc còn lại
- Bố cục card (lưới 2 cột, ảnh cover 4:3, nhãn đè ảnh) chỉ được kiểm tra bằng test trong Node và DOM giả lập, chưa kiểm trong trình duyệt thật hay trên điện thoại. Cần xem tay (xem `docs/RUNNING-AND-MANUAL-TESTING.md`).
- Chưa kiểm tay tab Network để xác nhận điện thoại chỉ tải bản 400 px.
