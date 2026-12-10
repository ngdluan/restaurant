# Truy vết chéo giữa các Unit — cổng phủ cuối

Nguồn: `aidlc engine sensor-traceability --stage build-and-test` (chạy 2026-12-09), cộng `construction/u*/code-generation/traceability.json` và test trong repo.

## Verdict: FAIL (`pass:false`) — cập nhật sau loop-back 1

Sensor chạy lại 2026-12-09 sau loop-back 1 (U6 thêm AC6.2.x vào `upstream_ids`, U2 sửa `target` NFR14.7, U6 thêm dòng log và test NFR14.37). Số liệu lần chạy đầu giữ ở cột "Trước".

| Chỉ số | Trước (lần đầu) | Sau loop-back 1 |
|---|---|---|
| ID được truy vết | 226 (81 FR, 16 NFR nhóm, 129 AC) | 226 (81 FR, 16 NFR nhóm, 129 AC) |
| Đã phủ | 208 (77 FR, 6 NFR nhóm, 125 AC) | 216 (81 FR, 6 NFR nhóm, 129 AC) |
| Chưa phủ | 18 | 10 (toàn là nhóm NFR cấp cao) |
| `handed_off` | không có | không có |
| Lý do sensor báo | `NFR14.7: target file does not exist: packages/db/src/ensure-table-keys.ts` | không còn lỗi file đích; chỉ còn 10 nhóm NFR chưa phủ |

Mỗi ID chưa phủ là một phát hiện của Build and Test, nêu ở gate. Không có phát hiện nào được "sửa" bằng cách đổi sensor hay hạ tiêu chuẩn. F1 và F2 dưới đây đã đóng; F3 còn mở và là trung thực: sensor vẫn `pass:false` vì các nhóm NFR cấp cao có mục con `Deferred`.

## Phát hiện

> **Trạng thái:** F1 ĐÃ ĐÓNG (FR 81/81, AC 129/129 phủ). F2 ĐÃ ĐÓNG (NFR14.7 trỏ `ensure-name-keys.ts`). F3 CÒN MỞ (10 nhóm NFR). Nội dung F1, F2 giữ nguyên bên dưới làm lịch sử chẩn đoán.

### F1. AC6.2.1 đến AC6.2.4 (và FR5.7, FR8.3, FR8.6, FR8.7 phụ thuộc chúng) không có Unit nào truy vết

- Story map gán US6.2 cho `u6-checkout-complete` (`inception/units-generation/unit-of-work-story-map.md`), và functional spec của U6 mô tả đủ bốn tiêu chí. Nhưng `u6-checkout-complete/code-generation/traceability.json` không có `AC6.2.*` trong `upstream_ids`, và không Unit nào khác có. Sensor ghi `not_built: AC6.2.1..AC6.2.4`.
- Đây là khoảng trống truy vết (ánh xạ), không phải thiếu mã đã được chứng minh: test có tên tiêu chí tồn tại cho ba trong bốn:
  - AC6.2.1: `apps/server/test/checkout-routes.test.ts` ("AC6.2.1 POST with decisions: 200 ...") và `apps/web/test/m3.test.tsx` (chạy bằng `renderToStaticMarkup` trong Node).
  - AC6.2.2: `apps/server/test/checkout-routes.test.ts` ("AC6.2.2 BR40.4 one Wait gives 422 CHECKOUT_WAIT ...").
  - AC6.2.4: `apps/server/test/checkout-routes.test.ts` ("AC6.2.4 BR39.3 ... 409 ORDER_CHANGED ...").
  - AC6.2.3 (M3 tự cập nhật khi bếp chuyển món sang Served): không có test nào gọi tên. Phần tải lại sau 300 ms nằm trong hook `useCheckout`, chỉ qua typecheck và build (U6 `BR44.2` Deferred). Chưa có bằng chứng chạy được trong trình duyệt.
- Cách đóng: thêm `AC6.2.1..AC6.2.4` vào `upstream_ids` và `coverage` của `u6-checkout-complete/code-generation/traceability.json` (AC6.2.3 là `Deferred` có lý do, các mục còn lại `OK` trỏ file test ở trên). Việc này thuộc code-generation của U6.

### F2. NFR14.7 (U2): target trỏ file không tồn tại

- `u2-staff-shop-floor/code-generation/traceability.json` ghi `{ "id": "NFR14.7", "target": "packages/db/src/ensure-table-keys.ts" }`. File đó không còn; hàm `ensureTableKeys` hiện nằm trong `packages/db/src/ensure-name-keys.ts` (dòng 145, xuất khẩu `ensureTableKeys`). Test `packages/db/test/table-keys.test.ts` và `scripts/test/db-migrate.test.ts` vẫn chạy và pass. Sai lệch tài liệu, không phải lỗi hành vi.
- Cách đóng: sửa `target` thành `packages/db/src/ensure-name-keys.ts`.

### F3. Mười nhóm NFR cấp cao chưa phủ vì có mục con `Deferred` hoặc `not_built` (CÒN MỞ)

Sau loop-back 1 danh sách nhóm không đổi (NFR2, 3, 4, 5, 6, 7, 8, 11, 12, 14). Hai mục con đã đóng và không còn nằm trong nhóm NFR14: NFR14.7 (U2, F2) và NFR14.37 (U6, nay `Met`). Đầu ra của sensor chỉ liệt kê tên nhóm, không liệt kê mục con, nên bảng dưới (lấy từ lần chạy đầu) là tham khảo; các mục con còn lại của NFR14 (14.12, 14.1, 14.16, 14.2, 14.34, 14.39, 14.25) vẫn chưa xác nhận là hết `Deferred`. Không có hàng `Unverified` nào đổi.

Sensor coi nhóm `NFRn` là chưa phủ khi một mục con trong Unit chưa xây hoặc là `Deferred`. Chúng khớp với các hàng `Unverified`/`Not Met` trong `## Target Verification Matrix`:

| Nhóm | Mục con chưa phủ (theo sensor) | Hàng ma trận |
|---|---|---|
| NFR2 | U6: 2.1, 2.2, 2.4, 2.10, 2.22, 2.28, 2.43, 2.44, 2.47, 2.49; U7: 2.32, 2.33, 2.34; U8: 2.32, 2.34, 2.35, 2.39, 2.42, 2.43 | `U1-PERF-LAT`, `U6-PERF-LIVE`, `U7-PERF-LIVE`, `U8-PERF-LIVE`, `X-LATENCY` |
| NFR3 | U6: 3.1, 3.8; U8: 3.8 (và U7 3.7 là `N/A` do không thêm SSE) | `U8-REL-HOOK`, `U1-PERF-RESYNC` |
| NFR4 | U4: 4.8; U6: 4.1, 4.21 (mục kế thừa của Unit trước, ghi `N/A` kèm lý do) | các hàng `Met` của U1, U3, U8 |
| NFR5 | U6: 5.1, 5.7 (kế thừa) | các hàng `Met` của U1, U8 |
| NFR6 | U4: 6.22; U6: 6.1, 6.29, 6.49, 6.50, 6.54 (kế thừa hoặc chưa ánh xạ trong U6) | các hàng `Met` `U1-SEC`, `U3-SEC`, `U5-SEC`, `U6-SEC`, `U8-SEC` |
| NFR7 | U6: 7.1, 7.12, 7.13 | `U1-SEC-SECRETS`, `U6-SEC`, `U8-SEC` |
| NFR8 | U1: 8.1, 8.2; U3: 8.1, 8.9; U4: 8.1, 8.9; U5: 8.1, 8.11-8.14; U6: 8.1, 8.24-8.27; U7: 8.1; U8: 8.1, 8.23 | `U1-SCAL-60SSE`, `U3-SCAL-DISK`, `U4-SCAL-LOAD`, `U5-SCAL-LOAD`, `U6-SCAL`, `U8-SCAL-DATA`, `X-LOAD` |
| NFR11 | U6: 11.8 (hiển thị Chrome/Edge máy tính và 768 px) | `X-BROWSER` |
| NFR12 | U6: 12.1, 12.10, 12.11 | `U6-REL-FAULT` |
| NFR14 | U2: 14.7 (F2); U3: 14.12; U4: 14.1, 14.16; U6: 14.1, 14.2, 14.34, 14.37, 14.39; U7: 14.2, 14.25; U8: 14.2, 14.34 | `U1-REL-DB`, `U3-REL-DOC`, `U6-OBS-LINE` (Not Met), `X-OBS-MANUAL` |

Ghi chú: nhiều mục "kế thừa" (U4 NFR4.8, U6 NFR6.1...) là luật của Unit trước mà Unit sau không đổi; chúng vẫn được phủ bởi test của Unit trước (các hàng `Met` ở bảng trên). Việc sensor liệt kê chúng ở `not_built` là hệ quả của cách đánh dấu `N/A`, không phải thiếu bằng chứng riêng; việc đó không làm đổi verdict ma trận.

## Phủ theo họ ID (đã phủ)

| Họ | Phủ / tổng | Ghi chú |
|---|---|---|
| FR1.1 đến FR15.3 | 81 / 81 (trước: 77 / 81) | FR5.7, FR8.3, FR8.6, FR8.7 đã phủ sau loop-back 1 |
| AC | 129 / 129 (trước: 125 / 129) | AC6.2.1..AC6.2.4 đã phủ sau loop-back 1 |
| NFR nhóm | 6 / 16 (không đổi) | Đã phủ: NFR1, NFR9, NFR10, NFR13, NFR15, NFR16. Chưa phủ: 10 nhóm ở F3 |

Phủ theo từng ID (FR/AC/NFR → Unit → file đích) nằm trong `construction/u*/code-generation/traceability.json` của từng Unit và trong đầu ra đầy đủ của sensor (cột `through` của mỗi ID). Unit sở hữu theo story map: U1 (đăng nhập, phiên, SSE, lát cắt), U2 (nhân viên, bàn, cấu hình quán), U3 (menu, danh mục), U4 (phiên, giỏ, yêu cầu hủy), U5 (bếp, phục vụ), U6 (checkout), U7 (gợi ý), U8 (trợ lý AI).

Lưu ý về mức chi tiết: traceability của U1 đến U3 ánh xạ ID tới file nguồn, của U4 đến U8 ánh xạ tới file test. Vì vậy ma trận dùng test dò theo tên (`grep` ID trong test) cho U1-U3.
