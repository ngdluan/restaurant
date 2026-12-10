# Cổng chất lượng

## Sources

- [memory:M1] `team.md` mục Testing Posture và Code Style.
- `build-and-test/test-results.md`: lệnh và kết quả đã ghi.

## Cổng bắt buộc (chặn commit khi lỗi)

| Cổng | Lệnh | Đạt khi | Bằng chứng hiện tại |
|---|---|---|---|
| Format và lint | `bun run lint` | Biome không lỗi | Xanh (chỉ có cảnh báo cấu hình `recommended` đã lỗi thời, không chặn) |
| Kiểu | `bun run typecheck` | `tsc --noEmit` strict không lỗi | Xanh |
| Test | `bun run test` | 0 test lỗi | 969 pass, 0 fail, 123 file |
| Build | `bun run build` | Build thành công | Xanh |
| Quét bí mật | `bun scripts/scan-secrets.ts` | Không có giá trị bí mật trong mã | `ok (0 secret values checked)` |

Cả năm cổng chạy trong một lệnh: `bun run verify`. Đây là đúng các lệnh Build and Test đã ghi, nên cổng khớp với Build and Test.

## Cổng ưu tiên theo rủi ro

Test cho hai tiêu chí thành công phải luôn xanh trước khi demo:
- Sau checkout, mọi lần đặt món của phiên bị từ chối 100% (`apps/server/test/after-checkout-matrix.test.ts`, `checkout-race.test.ts`).
- SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.

## Không áp dụng

- Mức phủ tối thiểu: không đặt, có chủ ý (`team.md`).
- Kiểm tra trình duyệt thật, tải và độ trễ: kiểm tay, xem mục Unverified trong `build-and-test-summary.md` và `docs/RUNNING-AND-MANUAL-TESTING.md`.
