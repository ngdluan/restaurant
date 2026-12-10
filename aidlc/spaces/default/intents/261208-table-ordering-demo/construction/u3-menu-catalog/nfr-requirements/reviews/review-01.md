## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/nfr-requirements/security-requirements.md > NFR6.20 | NFR6.20 nói "thân vượt giới hạn của route ảnh trả 400 ở ô ảnh, không 413" và liệt kê test "thân 6 MB + 1 byte vào route ảnh" mà không nêu kết quả mong đợi. Thực tế ở `apps/server/src/server.ts` Bun dùng `maxRequestBodySize: HARD_BODY_CAP`, nên thân lớn hơn trần (6 MB) bị Bun trả 413 trơn trước khi tới ApiLayer; test hiện có `apps/server/test/body-limit.test.ts` (dòng 94-114) đã khẳng định đúng điều này cho trần 4 MB, và NFR6.16 của U2 ghi rõ phần này. Chỉ thân trong khoảng (5 MB + 64 KB, 6 MB] mới đạt 400. Test 6 MB + 1 byte viết như trên sẽ đỏ hoặc bị hiểu sai. | Sửa NFR6.20 theo cách của NFR6.16 U2: thân đến 6 MB nhận 400 ở ô ảnh; thân trên 6 MB nhận 413 trơn của Bun. Ghi rõ giá trị mong đợi từng ca test (5 MB + 1 byte, 5 MB + 64 KB + 1 byte, 6 MB + 1 byte). Thêm yêu cầu M5 kiểm kích thước file trước khi gửi và hiện cùng thông báo lỗi (cũng khi nhận 413), như M8 của U2. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/nfr-requirements/security-requirements.md > NFR6.19 | `UPLOAD_NAME` trong `apps/server/src/api/uploads.ts` hiện ghép mọi tiền tố với cùng một tập đuôi `png\|jpg\|webp\|svg`. Chỉ thêm `dish-` vào `UPLOAD_PREFIXES` sẽ làm `dish-<hex>.svg` được phục vụ (kèm kiểu `image/svg+xml`), trái với yêu cầu chỉ `jpg\|png\|webp` cho `dish-`. | Ghi rõ trong NFR6.19 là tập đuôi phải theo từng tiền tố (logo gồm svg, dish không) và thêm ca test `dish-<hex>.svg` trả 404. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/nfr-requirements/observability-requirements.md > NFR14.15 | Tên dòng nhật ký `uploads.orphan_purged` không khớp dòng đã có ở `apps/server/src/server.ts`: `logger.info("uploads.purged", { count })`. Ngoài ra `purgeOrphanLogos` chỉ đụng tiền tố `logo-` (`LOGO_LEFTOVER`), nên dọn ảnh món cần hàm mới; NFR4.7 viết "như purgeOrphanLogos" dễ bị hiểu là dùng lại nguyên hàm. | Dùng lại tên `uploads.purged` (thêm trường tiền tố hoặc chạy cả hai hàm dọn và cộng số lượng), hoặc ghi rõ lý do đổi tên. Nêu trong NFR4.7 rằng cần hàm dọn riêng cho `dish-` đối chiếu với `Dish.imagePath`. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/nfr-requirements/observability-requirements.md > NFR14.14 và security-requirements.md > NFR6.17 | `NAME_TAKEN` chưa có trong `packages/contracts/src/errors.ts` (chỉ có `TABLE_NAME_TAKEN`, `USERNAME_TAKEN`) và không có trong `contract-summary.md` (bảng lỗi dòng 86-87, enum dòng 135). Đồng thời NFR6.17 chỉ nhắc cập nhật `x-roles` cho route ảnh, không nhắc bảng lỗi. | Thêm vào NFR6.17 hoặc NFR14.14 yêu cầu cập nhật `contract-summary.md` (mã `NAME_TAKEN` 409 và hai route ảnh) cùng `errors.ts`, kèm test kiểm khớp. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/nfr-requirements/performance-requirements.md > NFR2.14 và security-requirements.md > NFR6.20 (liên quan code) | Mã hiện hard-code ánh xạ lỗi quá lớn thành lỗi ô logo theo khóa `"PUT /admin/shop/logo"` ở `apps/server/src/api/app.ts` (dòng 98) và `apps/server/src/api/routes.ts` (dòng 260). Các NFR không nói chỗ này phải tổng quát hóa cho route ảnh món, trong khi NFR6.20 phụ thuộc vào nó. Ngoài ra NFR2.14 chỉ lazy-load, không giới hạn byte ảnh nhận ở C1: 200 thẻ với ảnh tới 5 MB qua tunnel là rủi ro hiệu năng điện thoại chưa có số đo. | Thêm ghi chú cho NFR Design: ánh xạ lỗi theo bảng khóa route (không hard-code logo). Với NFR2.14, ghi rõ chấp nhận rủi ro ảnh lớn ở bản demo hoặc đặt ngưỡng đo (ví dụ thời gian tải C1 với 20 ảnh 5 MB). | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/nfr-requirements/scalability-requirements.md > NFR8.9; reliability-requirements.md > NFR14.12 | Cả hai dùng "Đọc `infrastructure-specification.md` của U3" làm cách kiểm, nhưng file này chưa tồn tại (thư mục U3 mới có `functional-design` và `nfr-requirements`). | Ghi là việc của Infrastructure Design (có chủ sở hữu) hoặc đổi cách kiểm sang artifact đã có. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Đối chiếu đánh số NFR (grep các bảng U1, U2) | Không va chạm: U3 dùng NFR2.10-2.15, 3.3, 4.6-4.8, 5.3, 6.17-6.22, 7.5, 8.7-8.9, 9.3, 10.3, 11.3, 13.3, 14.11-14.16, đều nối đúng sau U2 (2.9, 4.5, 5.2, 6.16, 7.4, 8.6, 9.2, 10.2, 11.2, 13.2, 14.10) | Hợp lệ |
| Đối chiếu code hiện có | `readLimited`, `logoTooLarge`, `BODY_LIMITS`, `HARD_BODY_CAP` (4 MB), `purgeOrphanLogos`, `admin.action`, `tableNameKey` (ở `packages/db`), `UPLOAD_PREFIXES`, `sniffImage`, header `/uploads` (nosniff, max-age immutable) đều có và mô tả đúng. 5 MB + 64 KB (~5,06 MB) < 6 MB nên nhất quán với trần mới | Đúng, trừ các điểm đã nêu ở trên |
| traceability.json | Phủ đủ NFR1-NFR16; 4 dòng N/A (NFR1, NFR12, NFR15, NFR16) có lý do hợp lý; NFR3 map tới NFR3.3 hợp với ngữ nghĩa NFR2 realtime của yêu cầu | Hợp lệ |
| Đối chiếu BR15.x-BR17.x, functional-spec | Các BR được viện dẫn (BR15.1-15.9, BR16.3-16.4, BR17.2) đều tồn tại; không mâu thuẫn trừ chỗ BR15.4 "không bao giờ 413" vốn không thực hiện được trên trần Bun, đã nêu ở Major | Một điểm lệch ở thiết kế chức năng gốc |

### Summary

Bộ NFR của U3 đo được, đánh số nối tiếp không va chạm và các tuyên bố về code U2 đều đúng. Điểm cần sửa chính là NFR6.20: ca 6 MB + 1 byte không thể trả 400 vì Bun trả 413 trơn, cần nêu rõ ba lớp giới hạn như U2; còn lại là các điểm Minor, vì vậy READY.
