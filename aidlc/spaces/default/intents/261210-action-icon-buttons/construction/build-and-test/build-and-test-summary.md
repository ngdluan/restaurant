# Build and Test Summary

## Trạng thái build

Build thành công; lint, type-check và toàn bộ test đều xanh (xem `test-results.md`).

## Các loại test

Chiến lược Minimal: không tạo thêm tệp hướng dẫn test; test đơn vị đã có từ Code Generation (10 test mới).

## Kỳ vọng về mức phủ

Team không đặt mức phủ tối thiểu; bộ test hiện có phải vẫn xanh.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1 | requirements.md NFR1 | Mọi nút chỉ icon có `aria-label` không rỗng; nút bật/tắt giữ `aria-pressed` | Có (test `aria-label` ở a1, m4, m6, m7, w1, u4-ui và icon-button) | `bun run test`: 1103 pass | build-and-test | Met |
| NFR2 | requirements.md NFR2 | Không đổi hành vi; `data-testid` giữ nguyên; bộ test hiện có xanh | 305 test cũ xanh, 10 test mới, 0 fail | `bun run test` | build-and-test | Met |
| NFR3 | requirements.md NFR3 | Vùng bấm tối thiểu 36px | `size="icon"` 44px (`w-11`, `min-h-11`) | `packages/ui/src/icon-button.tsx` và test `icon-button.test.tsx` (kiểm tra qua lớp CSS, không đo trên trình duyệt) | build-and-test | Met |
| NFR4 | requirements.md NFR4 / team.md | Biome, `tsc --noEmit`, `bun test` đều xanh | Cả ba xanh; build web thành công | `test-results.md` | build-and-test | Met |

## Đánh giá sẵn sàng

- Build-ready: có. Test-ready: có.
- Deployment-ready: không áp dụng (không có môi trường staging hay production; bản demo chạy cục bộ).

## Hạn chế và việc còn lại

- Chưa kiểm tra bằng mắt hoặc trên trình duyệt thật; test chỉ render tĩnh trong Node.
- `waiter/ReadyList.tsx` vẫn còn nút chữ "Mark served" (ngoài phạm vi plan).
