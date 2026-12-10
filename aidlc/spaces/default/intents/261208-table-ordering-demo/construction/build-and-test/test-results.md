# Kết quả build và test — table-ordering-demo

Ngày chạy: 2026-12-09. Branch: `claude`. Test Strategy: Standard. Mức phủ tối thiểu: không đặt (team.md, Q5).

## 1. Lệnh đã chạy

| # | Lệnh | Mã thoát | Ghi chú |
|---|---|---|---|
| 1 | `bun run verify` (người làm chạy trước stage, cùng ngày) | 0 | Biome, tsc, build, scan-secrets ok; 967 pass, 0 fail, 123 file, 11,22 giây |
| 2 | `bun run verify` (chạy lại trong stage này làm bằng chứng mới) | 0 | Xem chi tiết dưới đây; 967 pass, 0 fail, 123 file, 11,06 giây |
| 3 | `aidlc engine sensor-traceability --stage build-and-test` | 0 (in `pass:false`) | Xem `cross-unit-traceability.md` (lần chạy đầu, trước loop-back 1: 18 ID chưa phủ) |
| 4 | `bun run verify` (chạy lại sau loop-back 1, ngày 2026-12-09) | 0 | Biome, tsc, build, scan-secrets ok; **969 pass, 0 fail**, 14101 `expect()`, 123 file, 11,00 giây |
| 5 | `aidlc engine sensor-traceability --stage build-and-test` (chạy lại sau loop-back 1) | 0 (in `pass:false`) | 216 / 226 ID đã phủ; 10 ID chưa phủ (đều là nhóm NFR cấp cao). Xem `cross-unit-traceability.md` |

**Số liệu hiện hành (sau loop-back 1): 969 pass, 0 fail, 123 file** (thay cho 967 ở các lần chạy #1, #2 bên trên, giữ lại làm lịch sử). Hai test mới của U6 (dòng log `session.closed`) làm tăng 967 lên 969.

Không chạy: `scripts/load-demo.ts` với máy chủ thật, `scripts/latency-report.ts` trên log thật, spike S2/S3/S4, trình duyệt thật, `bun test --coverage` (không có sàn mức phủ). Lý do: cần máy chủ đang chạy, khoá thật, thiết bị thật hoặc không được yêu cầu.

## 2. Build (lần chạy #2)

| Bước (`bun run verify` chạy `&&`) | Kết quả |
|---|---|
| `biome check .` | Thành công. In cảnh báo không chặn: `biome.json:19:13 deserialize DEPRECATED ... "recommended" ... Use preset instead` |
| `turbo run typecheck` | Thành công. `tsc --noEmit -p .` cho `@app/db`, `@app/contracts`, `@app/core`, `@app/server`, `@app/web`, `@app/ui`, không lỗi |
| `bun run test` | `967 pass`, `0 fail`, `Ran 967 tests across 123 files. [11.06s]` |
| `turbo run build` | Thành công. `@app/web:build` tạo `dist/client/assets/*` và `dist/server/assets/*` (có chunk `AssistantPanel-*.js`, `hooks-*.js`) |
| `bun scripts/scan-secrets.ts` | `scan-secrets: ok (0 secret values checked)` |

Hai lần chạy cho cùng số liệu (967/0/123), nên bộ test ổn định trong hai lần liên tiếp. Dòng log `{"level":"info",... "errorCode":"SESSION_CLOSED"}` trong đầu ra là log mong đợi của test (4xx ghi mức `info`), không phải lỗi.

## 3. Test

| Chỉ số | Giá trị |
|---|---|
| Tổng test | 969 (sau loop-back 1; trước đó 967) |
| Pass | 969 |
| Fail | 0 |
| Skipped | 0 (không có dòng skip trong đầu ra) |
| File test | 123 (`packages/contracts` 7, `packages/core` 36, `packages/db` 6, `packages/ui` 2, `apps/server` 45, `apps/web` 23, `scripts` 4) |

Lệnh test là một lệnh dùng chung của dự án (`bun run test`), chạy một lần; các lệnh trong `unit-test-instructions.md` của từng Unit là tập con của nó (lọc theo thư mục), nên không chạy lại và không tính hai lần.

Chi tiết lỗi test: không có.

## 4. Mức phủ

Không đo. team.md cố ý không đặt sàn mức phủ; không có lệnh phủ toàn dự án nào để chạy. Không có hàng sàn mức phủ nào trong ma trận mục tiêu có verdict (xem hàng `X-COV` là `N/A`).

## 5. Phân loại theo thang xử lý lỗi (failure predicate)

> Cập nhật sau loop-back 1: mục `Not Met` (NFR14.37) và sai lệch truy vết (U2 NFR14.7, U6 AC6.2.x) đã được sửa; xem mục 7. Các gạch đầu dòng dưới đây là phân loại ban đầu, giữ làm lịch sử. Hiện còn 0 `Not Met` và 26 `Unverified`.

Predicate: stage coi là thất bại khi một lệnh lỗi, hoặc có mục tiêu `Not Met` hay `Unverified`. Lệnh build/test đều exit 0, nhưng ma trận còn mục tiêu `Unverified` và một mục tiêu `Not Met`, nên stage ở trạng thái "chưa thành công". Kết quả cuối của stage thuộc về người duyệt (rung 4: halt-and-ask), không phải stage này.

- **Rung 1 (sửa trong stage):** không có nguyên nhân thuộc cấu hình test/build/môi trường để sửa. Các mục `Unverified` cần máy chủ chạy, trình duyệt thật hoặc khoá thật, không phải do cấu hình. Không sửa gì trong stage này.
- **Rung 2 (phân loại và ước lượng tác động):**
  - `NFR14.37` (U6) `Not Met`: nguồn thiếu dòng log `session.closed` (`reason = checkout`). Cách sửa: thêm một lệnh `logger.info("session.closed", {sessionId, reason: "checkout", listeners})` sau commit ở đường checkout (`apps/server/src/api/routes.ts` quanh `checkout.confirmed`, hoặc `apps/server/src/realtime/index.ts`), cộng một test bắt dòng log. Tác động ước lượng: khoảng 20-30 dòng, nửa giờ, rủi ro thấp (chỉ thêm log, không đổi hành vi); cần mở lại code-generation của `u6-checkout-complete`.
  - Các mục `Unverified` về thời gian/tải/trình duyệt/AI thật: không có "sửa mã"; cách đóng là chạy kiểm tay (xem `integration-test-instructions.md` mục 6). Tác động ước lượng: chạy `load-demo` 10 phút + `latency-report`, hai điện thoại cho S4, một trình duyệt cho kéo thả, khoá DeepSeek/Google cho S2/S3; khoảng nửa ngày của người làm, không tốn chi phí ngoài chi phí gọi API thật (hạn mức 20 câu mỗi 10 phút mỗi phiên).
  - Sai lệch tài liệu truy vết (không phải lỗi mã): `u2-staff-shop-floor/code-generation/traceability.json` dòng `NFR14.7` trỏ `packages/db/src/ensure-table-keys.ts` (không còn tồn tại; hàm `ensureTableKeys` nay nằm trong `packages/db/src/ensure-name-keys.ts`). Làm sensor traceability báo `pass:false`. Sửa: cập nhật `target` trong file đó (một dòng).
- **Rung 3 (loop-back tự động):** không chạy. `Construction Autonomy Mode` không ghi trong `aidlc-state.md` (coi như gated). Không có mục trong `## Loop-Back Log`.
- **Rung 4 (halt-and-ask):** người điều phối trình tại gate với các ứng viên ở rung 2 kèm tác động ước lượng.

Không có tiêu chuẩn nào bị nới lỏng, hạ thấp hay tắt để làm cho stage qua.

## 6. Bằng chứng về trình duyệt

Mọi test giao diện trong 967 test là test trong Node: `renderToStaticMarkup` (không có DOM) hoặc EventSource giả. Chúng là bằng chứng tích hợp, không phải bằng chứng trình duyệt thật hay end-to-end. Không có trình duyệt nào chạy trong stage này. Mục tiêu yêu cầu hành vi trong trình duyệt (kéo thả, cảm ứng, hook `useTogether`/`useAssistant`, 768 px) vì vậy là `Unverified`.

## 7. Loop-Back Log

Mục này chỉ thêm vào, không xóa; khi vào lại, chọn Modify, không chọn Redo.

### Loop-back 1 — 2026-12-09T16:30:00Z

- **Diagnosis:** NFR14.37 (U6) Not Met: không có dòng log `session.closed` với `reason=checkout`. Traceability chéo báo 18 ID chưa phủ.
- **Root-cause stage:** code-generation của `u6-checkout-complete`.
- **Planned fix:** thêm `logger.info("session.closed", {sessionId, reason: "checkout", listeners})` sau commit ở đường checkout kèm một test bắt dòng log; bổ sung AC6.2.1–6.2.4, FR5.7, FR8.3, FR8.6, FR8.7 vào `upstream_ids` của U6 (và test gọi tên AC6.2.3); sửa `target` của dòng NFR14.7 trong traceability của U2 sang `ensure-name-keys.ts`.
- **Estimated impact:** khoảng nửa giờ, không tốn chi phí, rủi ro thấp (chỉ thêm log và sửa tài liệu truy vết). 26 mục Unverified không đổi vì cần kiểm tay.
- **Người duyệt:** chọn "Retry with fix" (message fcd0cdac).
- **Outcome (2026-12-09, sau sửa):**
  - NFR14.37 chuyển `Not Met` sang `Met`: `apps/server/src/realtime/index.ts` (dòng 145) ghi `logger.info("session.closed", { sessionId, reason, listeners })`; test `apps/server/test/checkout-routes.test.ts` ("NFR14.37 a confirmed checkout logs session.closed with reason, sessionId and listener count, no customer data") pass.
  - `bun run verify`: exit 0, 969 pass, 0 fail (tăng 2 test so với 967), scan-secrets ok.
  - Sensor traceability: 216 / 226 đã phủ (trước: 208 / 226). Mọi FR (81/81) và AC (129/129) đã phủ; còn 10 nhóm NFR cấp cao chưa phủ vì có mục con `Deferred`/`not_built` (khớp các hàng `Unverified`). `pass:false` vẫn còn vì các nhóm này; không nới sensor.
  - 26 hàng `Unverified` không đổi (cần kiểm tay).
