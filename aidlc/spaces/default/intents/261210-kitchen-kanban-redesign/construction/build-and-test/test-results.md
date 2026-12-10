# Test Results — Kitchen Kanban redesign

## Build
| Lệnh | Kết quả |
|---|---|
| `bun run lint` | Sạch (361 file kiểm tra, không lỗi; 1 info về cấu hình có từ trước) |
| `bun run typecheck` | 6/6 task pass |
| `bun run build` | Thành công (`@app/web` built) |

## Test
| Lệnh | Tổng | Pass | Fail |
|---|---|---|---|
| `bun run test` (nạp `.env` của máy), chạy trước khi sửa vị trí icon kéo thả | 1018 | 1017 | 1 |
| `bun test --no-env-file packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test`, chạy lại sau khi chuyển icon kéo thả ra ngoài cùng bên trái (thêm 1 test FR3.2) | 1019 | 1019 | 0 |

Sau lần chỉnh sửa thứ tư (thêm chip giờ phục vụ và giờ huỷ; giờ Ready luôn được ghi kể cả món cũ chưa có giờ bắt đầu; test cập nhật theo nhãn nút mới `-> Ready`, `Ready <-` mà người làm đã tự đổi trong `lib/kitchen.ts`): **1060/1060 pass**, lint sạch, typecheck 6/6, build thành công.

Sau bản chỉnh sửa FR5–FR7 (sửa lỗi nút, nút trực tiếp, cột Rejected today, giờ trên card, migration 0005), chạy lại cùng lệnh `--no-env-file`: **1059/1059 pass** (138 file). `bun run lint` sạch, `bun run typecheck` 6/6, `bun run build` thành công.

Sau khi chuyển nhãn bàn ra `absolute` ở góc trái trên của cả card, chạy lại: 1019/1019 pass.

Sau thay đổi vị trí icon kéo thả: `bun run lint` sạch, `bun run typecheck` 6/6, `bun run build` thành công.

### Chi tiết lỗi của lần chạy có `.env`
- `packages/core/test/smoke.test.ts` › "U1 smoke > test runner and preload are wired": `expect(process.env.SEED_STAFF_PASSWORD).toBe("test-only-password")` nhận `"123456abc!"`.
- Nguyên nhân: `test/setup.ts` đặt `SEED_STAFF_PASSWORD ??= "test-only-password"`, nên một giá trị có sẵn trong `.env` của người làm thắng. Không liên quan thay đổi này (file test và `test/setup.ts` không đổi). Chạy lại với `--no-env-file` thì pass.
- Chưa sửa: đây là cách test cô lập môi trường của dự án, sửa nó là quyết định của người làm. Mình không đổi `.env`, `test/setup.ts` hay assertion.

## Test của công việc này (scoped, 16 file)
146 pass, 0 fail (theo `unit-test-instructions.md`).

## Coverage
Nhóm không đặt mức phủ tối thiểu; không chạy báo cáo coverage.

## Target Verification Matrix
Xem `build-and-test-summary.md`.

## Chưa kiểm
- Hành vi kéo thả và hiển thị card trong trình duyệt thật: các test giao diện chạy trong DOM emulator (không phải trình duyệt thật).
- `bun run db:migrate` trên DB dev: chưa chạy (cần sao lưu SQLite trước).
