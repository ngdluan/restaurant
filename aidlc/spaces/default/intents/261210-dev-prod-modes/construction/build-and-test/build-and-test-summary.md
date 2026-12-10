# Tóm tắt Build and Test

## Trạng thái

- Build web: thành công. Test: 1068/1068 qua. Lint và type-check: sạch.
- Chiến lược Minimal: không tạo thêm file hướng dẫn integration, performance, security.

## Loại test

Chỉ test đơn vị (8 test mới trong `scripts/test/`), cộng toàn bộ test sẵn có của repo.

## Kỳ vọng độ phủ

Không đặt mức phủ tối thiểu (quyết định của nhóm).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-LOCAL-CHECK | team.md Testing Posture: lệnh kiểm tra local phải xanh trước commit | lint, type-check và test đều xanh | lint 0, typecheck 6/6, test 1068/1068 | `test-results.md` | build-and-test | Met |
| T-CI | team.md / Testing Contract: chạy test trên CI trước khi merge | N/A | N/A | Kế hoạch không chạy CI Pipeline và dự án không có CI | build-and-test | N/A |
| T-COVERAGE | team.md Testing Posture: mức phủ tối thiểu | N/A | N/A | Nhóm có chủ ý không đặt mức phủ | build-and-test | N/A |

## Đánh giá sẵn sàng

- Build-ready: có (`build:web`).
- Test-ready: có.
- Deployment-ready: chưa kết luận; luồng `bun run build` rồi `bun run start` và hot reload của `bun run dev` chưa được chạy thử trên máy thật.

## Hạn chế và việc còn lại

- Chạy tay `bun run dev`, và `bun run build` rồi `bun run start` (build sẽ migrate DB thật, hãy dừng server trước).
- FR1.5 và NFR2 chưa kiểm chứng ở chế độ dev.
- Ngoài phạm vi yêu cầu: sửa `test/setup.ts` (một dòng) để test không phụ thuộc `SEED_STAFF_PASSWORD` trong `.env` cục bộ; và `verify` dùng `build:web`.
