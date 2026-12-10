# Thiết kế khả năng mở rộng — U6 `u6-checkout-complete`

Nguồn: `scalability-requirements.md` của U6 (NFR8.25–NFR8.27), nền của U1–U8 (NFR8.1, NFR8.11, NFR8.12). Mã đã đọc: `packages/core/src/checkout/index.ts`, `apps/server/src/realtime/*`, `scripts/{demo,load-demo}.ts`.

## 1. Quy mô một lần checkout (NFR8.25)

Mọi chi phí của checkout tỷ lệ với số dòng món của **một** phiên (≤ 60) và số yêu cầu chờ của phiên (≤ 20), không với số phiên hay số bàn. Đọc: hai truy vấn. Ghi: O(số quyết định + số yêu cầu chờ) lệnh nhỏ trong một giao dịch (performance-design.md mục 2). Giới hạn cứng 200 quyết định chặn thân lớn bất thường mà không ảnh hưởng nghiệp vụ thật.

## 2. Đóng phiên khi nhiều thiết bị nghe (NFR8.26)

`session.closed` phát tới ba kênh: `session:{id}`, `staff`, `kitchen`. Hub U1 đẩy một sự kiện cho mọi kết nối đăng ký kênh, tức tối đa số thiết bị của phiên (≤ 6) cộng số màn nhân viên và bếp; không quét 60 kết nối. Thiết bị của phiên khác không đăng ký kênh phiên này nên không nhận. Khi client khách nhận `session.closed` nó tự đóng `EventSource`; phía máy chủ kết nối bị dọn khi ngắt như U1 (không giữ bộ nhớ). Test: mở 60 kết nối, 6 thuộc phiên đóng, kiểm đúng 6 nhận và số kênh sau khi ngắt.

## 3. Bộ nhớ và lưu trữ (NFR8.25)

Mỗi checkout thêm một dòng `checkout_record` và JSON `itemDecisions` ≤ 200 phần tử × ~150 byte = 30 KB tối đa, thực tế dưới 3 KB (một phiên có vài món chưa phục vụ). Không bộ nhớ đệm, không cấu trúc trong tiến trình tăng theo số lần checkout.

## 4. Dữ liệu mẫu phóng to (NFR8.27)

`scripts/demo.ts` và `scripts/load-demo.ts` thêm các tình huống: phiên không đơn, mọi món Served, trộn Take away và Cancel, có yêu cầu hủy chờ, và bước bếp làm tiếp món Take away sau khi phiên đóng. Chạy lại hai lần dựa vào kiểm "đã có" theo nhãn phiên để không nhân đôi; kết quả kiểm bằng `assertCheckoutInvariants` ở cuối `load-demo`.

## 5. Không mở rộng ngang

Một tiến trình, một máy, như U1. Không phân mảnh, không hàng đợi. Khi vượt quy mô, giới hạn đầu tiên chạm là số kết nối SSE (NFR8.1), không phải checkout.
