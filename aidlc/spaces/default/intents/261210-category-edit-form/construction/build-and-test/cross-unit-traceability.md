# Cross-Unit Traceability

Công việc này không có Unit (bugfix, một lượt cấp stage). Bảng dưới lấy từ `aidlc engine sensor-traceability --stage build-and-test`.

**Kết quả: đạt.** Không có ID nào chưa được phủ, không có ID bị chuyển giao giữa các Unit.

Căn cứ: `inception/requirements-analysis/requirements.md` và `construction/code-generation/traceability.json`.

| ID | Phủ | Stage sở hữu | File đích |
|---|---|---|---|
| FR1.1 | Có | code-generation | `apps/web/src/components/image-drawer.tsx` |
| FR1.2 | Có | code-generation | `apps/web/test/image-drawer.test.tsx` |
| FR1.3 | Có | code-generation | `apps/web/src/routes/_staff.m4.tsx` |
| FR2.1 | Có | code-generation | `apps/web/test/menu-admin-tabs.test.tsx` |
| FR2.2 | Có | code-generation | `apps/web/src/components/menu-admin-view.tsx` |
| FR3.1 | Có | code-generation | `apps/web/test/menu-admin-tabs.test.tsx` |
| FR3.2 | Có | code-generation | `apps/web/test/menu-admin-tabs.test.tsx` |
| FR3.3 | Có | code-generation | `apps/web/test/m4.test.tsx` |
| FR3.4 | Có | code-generation | `apps/web/src/routes/_staff.m4.tsx` |
| FR3.5 | Có | code-generation | `apps/web/test/m4.test.tsx` |
| FR4.1 | Có | code-generation | `apps/web/src/components/image-drawer.tsx` |
| NFR1 | Có | code-generation | `apps/web/test/image-drawer.test.tsx` |
| NFR2 | Có | code-generation | `apps/web/test/m6.test.tsx` |
| NFR3 | Có | code-generation | `package.json` |

## Lưu ý về mức bằng chứng

"Phủ" ở đây nghĩa là mỗi ID trỏ tới một file mã hoặc test tồn tại, không có nghĩa là hành vi đã được xác nhận trong trình duyệt. FR1.3, FR3.4 và FR3.5 trỏ tới route `_staff.m4.tsx`, nơi chưa có test tự động. FR1.2 và NFR1 chỉ được kiểm ở mức hàm xử lý với sự kiện giả. Các hành vi này chưa được chạy trong trình duyệt thật (Target T7 trong `build-and-test-summary.md`).
