# Tài liệu phạm vi (Scope Document) — Demo đặt món tại bàn

Đầu vào: `intent-statement.md` (intent-capture), `feasibility-assessment.md` và `constraint-register.md` (feasibility), cùng các câu trả lời trong `scope-definition-questions.md`.

## 1. Mục tiêu phạm vi

Bản demo (POC) giúp quán giảm thời gian khách chờ gọi món và giảm tải cho nhân viên, bằng cách để khách tự gọi món tại bàn. Phần cốt lõi là **một ca phục vụ hoàn chỉnh** (theo intent-statement):

- quản lý mở hai phiên 1-A và 1-B trên cùng một bàn vật lý
- khách quét QR có hạn để xem menu và xác nhận đơn
- phục vụ đặt hộ khi khách cần
- bếp nhận đơn và cập nhật trạng thái
- checkout thu hồi quyền đặt món của từng phiên

Bản demo được làm dần theo user story. Đến lúc demo POC, chỉ trình diễn các user story đã hoàn thành (Q5).

## 2. Thay đổi so với intent-statement đã duyệt

| Thay đổi | Trước | Nay | Nguồn |
|---|---|---|---|
| AI tư vấn ở màn chọn món | Ngoài bản đầu (backlog) | **Trong bản demo**, mức Should | Feasibility Q9; Scope Q1 |
| Quản lý menu | Không nêu | Trong bản demo: quản lý menu đầy đủ | Scope Q2 |
| Quản lý nguyên liệu (danh sách thành phần của món) | "Kho và nguyên liệu" nằm trong backlog | Danh sách nguyên liệu và gắn nguyên liệu vào món **trong bản demo**, ưu tiên thấp hơn món ăn. Phần tồn kho, thừa/thiếu, cảnh báo **vẫn trong backlog** | Scope Q9 |
| Quản lý tài khoản nhân viên | Không nêu ("phân quyền người dùng" thuộc cấu hình nâng cao) | Super admin thêm tài khoản nhân viên và đổi vai trò (mỗi người một vai trò) **trong bản demo**. Phân quyền chi tiết theo tính năng **vẫn trong backlog** | Scope Q3, Q10 |
| Kiểm tra CI | Có trong yêu cầu ban đầu | Không làm CI; kiểm tra chạy ở máy local | Feasibility Q6, Q11 |

## 3. Trong phạm vi (In Scope) — MoSCoW

| # | Khả năng | MoSCoW | Nguồn |
|---|---|---|---|
| S-01 | Kiểm chứng sớm S1–S4 (Bun + TanStack Start, ADK trên Bun, ADK gọi DeepSeek với dự phòng Google, SSE qua Cloudflare tunnel) | Must (việc nền) | feasibility-assessment; Scope Q6 |
| S-02 | Nền repo, môi trường local dựng được từ repo sạch; dữ liệu mẫu gồm user theo vai trò, món ăn, nguyên liệu, bàn | Must | Yêu cầu ban đầu; Scope Q3 |
| S-03 | Nhân viên đăng nhập; vai trò: Quản lý, Phục vụ, Bếp (mỗi người một vai trò); super admin nạp sẵn, thêm tài khoản nhân viên và đổi vai trò | Must | Scope Q3, Q10 |
| S-04 | Quản lý bàn (tạo/sửa); mở nhiều phiên trên cùng một bàn (không giới hạn số phiên); tạo QR có thời hạn cho từng phiên | Must | Yêu cầu ban đầu; Scope Q8 |
| S-05 | Khách quét QR: xem menu theo nhóm, tìm kiếm, xem chi tiết món, thêm vào giỏ, xác nhận và gửi đơn cho đúng phiên | Must | Yêu cầu ban đầu, intent-statement |
| S-06 | Phục vụ chọn bàn/phiên và đặt hộ khách | Must | Yêu cầu ban đầu |
| S-07 | Bếp nhận đơn mới và cập nhật trạng thái món; khách và phục vụ thấy trạng thái cập nhật realtime (SSE), tự khôi phục khi mất kết nối | Must | Yêu cầu ban đầu; intent-statement |
| S-08 | Checkout từng phiên: đóng phiên, hiển thị tổng tiền, thu hồi quyền đặt món (mọi thiết bị của phiên bị từ chối) | Must | intent-statement |
| S-09 | Quản lý menu: tạo/sửa/ẩn món, nhóm món, giá, mô tả, ảnh (upload, lưu trong thư mục cục bộ) | Must | Scope Q2, Q4 |
| S-10 | Cài đặt quán cơ bản: tên, logo, thông tin liên hệ | Must | intent-statement |
| S-11 | Thông tin nâng cao trên thẻ món: giá gốc + % giảm giá, nhãn "Best Pick" (quản lý chọn) và "Most Ordered" (tính từ số đơn thực tế), kcal nếu có | Should | Scope Q4 |
| S-12 | AI tư vấn ở màn chọn món: DeepSeek là chính, dự phòng Google AI Studio (cấu hình `.env`); toàn bộ món đang bán (kèm nguyên liệu) đưa vào context; AI chỉ gợi ý, khách bấm xác nhận thì món mới vào giỏ | Should | Feasibility Q8, Q9, Q10; Scope Q1 |
| S-13 | Quản lý nguyên liệu (danh sách) và gắn nguyên liệu vào món; dữ liệu món có trường lưu vector cho embedding sau này | Should (thấp hơn món ăn) | Scope Q9; Feasibility Q8 |
| S-14 | Tạo món nhanh bằng AI: quản lý nhập tên món, agent điền phần còn lại và nguyên liệu | Could | Scope Q4 |

## 4. Ngoài phạm vi (Out of Scope)

| Khả năng | Trạng thái | Nguồn |
|---|---|---|
| Cấu hình quán nâng cao: ngôn ngữ hiển thị, quảng cáo khi không hoạt động, phân quyền chi tiết theo tính năng | Backlog — thứ tự 1 | intent-statement; Scope Q7 |
| Kho và nguyên liệu: tồn kho, giới hạn số lượng món, trừ nguyên liệu khi đặt, cảnh báo sắp hết | Backlog — thứ tự 2 | intent-statement; Scope Q7, Q9 |
| Thiết bị đặt món cố định tại quán (gắn thiết bị với bàn) | Backlog — thứ tự 3 | intent-statement; Scope Q7 |
| Đặt chỗ trước | Backlog — thứ tự 4 | intent-statement; Scope Q7 |
| SSO và tài khoản khách tự đăng ký | Backlog — thứ tự 5 | intent-statement; Scope Q7 |
| Thanh toán trực tuyến | Backlog — thứ tự 6 | intent-statement; Scope Q7 |
| Embedding / tìm kiếm vector (RAG) | Sau này; bản demo chỉ chừa trường lưu vector | Feasibility Q8 |
| CI | Không làm cho bản demo | Feasibility Q11 |
| Nhiều quán trên một hệ thống | Không làm; chỉ cần không cản trở mở rộng sau này | intent-statement |
| Đa ngôn ngữ | Không làm; giao diện chỉ tiếng Anh | intent-statement |
| Lưu ảnh trên dịch vụ ngoài (ví dụ S3) | Không làm; lưu thư mục cục bộ | Scope Q4 |

## 5. Bản đồ dòng giá trị (Value Stream Map)

```mermaid
flowchart LR
  A["Quản lý mở phiên 1-A / 1-B trên bàn"] --> B["Khách quét QR có hạn"]
  B --> C["Xem menu / hỏi AI tư vấn"]
  C --> D["Thêm vào giỏ và gửi đơn"]
  P["Phục vụ đặt hộ"] --> E
  D --> E["Bếp nhận đơn"]
  E --> F["Bếp cập nhật trạng thái"]
  F --> G["Khách và phục vụ thấy trạng thái realtime"]
  G --> H["Checkout từng phiên: tổng tiền, thu hồi quyền"]
```

<!-- Text fallback: Quản lý mở phiên 1-A/1-B → khách quét QR có hạn → xem menu hoặc hỏi AI tư vấn → thêm vào giỏ và gửi đơn (hoặc phục vụ đặt hộ) → bếp nhận đơn → bếp cập nhật trạng thái → khách và phục vụ thấy trạng thái realtime → checkout từng phiên (tổng tiền, thu hồi quyền). -->

Các khả năng hỗ trợ dòng giá trị: quản lý menu (S-09), cài đặt quán (S-10), tài khoản nhân viên (S-03), quản lý bàn (S-04), nguyên liệu (S-13).

## 6. Thứ tự thực hiện (rủi ro trước)

Theo Scope Q6:

1. Kiểm chứng S1–S4 trong 1–2 ngày đầu (S-01).
2. Dựng ca phục vụ đầu-cuối ở mức đơn giản nhất: nền repo + dữ liệu mẫu + đăng nhập → mở phiên + QR → khách đặt món → bếp nhận và cập nhật trạng thái qua SSE → checkout (S-02 tới S-08, mức tối thiểu).
3. Làm dày từng phần: phục vụ đặt hộ, quản lý bàn, quản lý menu, cài đặt quán, tài khoản nhân viên, thông tin nâng cao trên thẻ món (S-04 tới S-11).
4. Nguyên liệu (S-13), rồi AI tư vấn (S-12), cuối cùng AI tạo món nhanh (S-14) nếu còn thời gian.

## 7. Kiểm tra phạm vi với thời hạn

Phạm vi Must (S-01 tới S-10) cho một người làm trong dưới 2 tuần là **chặt** (rủi ro R1 trong raid-log). Người yêu cầu chọn không cắt trước phần nào: bản demo POC trình diễn các user story đã hoàn thành (Q5). Thứ tự ở mục 6 đảm bảo ca phục vụ đầu-cuối có sớm nhất. Các phần Should/Could làm sau và có thể chưa xong lúc demo.

## Assumptions & Open Questions

- [assumption] "Quản lý" là vai trò quản lý quán (mở phiên, checkout, quản lý bàn, menu, nguyên liệu, cài đặt quán); "super admin" chỉ quản lý tài khoản nhân viên và vai trò. Ranh giới chính xác sẽ chốt ở Requirements Analysis.
- [assumption] Thời hạn QR, cách tính "Most Ordered" và các quy tắc trạng thái món sẽ chốt ở Requirements Analysis.
