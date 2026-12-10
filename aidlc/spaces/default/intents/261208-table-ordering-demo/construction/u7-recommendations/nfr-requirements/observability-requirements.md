# Yêu cầu quan sát được — U7 `u7-recommendations`

Nguồn: NFR14 trong `requirements.md`; nền của U1–U5 (NFR14.1–NFR14.24). Mã số nối tiếp mã của U5 (NFR14.25 dành cho "không migration" ở `reliability-requirements.md`).

U7 dùng lại nhật ký JSON ra stdout, `request id`, `opLog` và `latency-report` của U1; không thêm công cụ giám sát.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.26 | Mỗi lần gọi thành công hai route ghi một dòng nhật ký có tên thao tác (`recommend.most_ordered`, `recommend.together`), `request id`, số phần tử trả về, và với `together` thêm `source` (`history` hoặc `bestPick`) và `cached` (chỉ Most Ordered); không ghi id món, id đơn, nội dung giỏ hay nhãn thiết bị. | Test bắt dòng nhật ký từng route |
| NFR14.27 | Lỗi của Recommendations (ngoại lệ không lường trước trong lõi) ghi dòng mức `error` có `request id` và loại lỗi theo NFR14.5, không có dữ liệu giỏ; lỗi từ chối của ApiLayer (`FORBIDDEN`, `NOT_FOUND`) theo NFR14.23. | Test ép lõi ném lỗi: có dòng nhật ký và phản hồi 500 gọn |
| NFR14.28 | Tỷ lệ `source = bestPick` trên tổng số lần `together`, số lần trúng bộ nhớ đệm và thời lượng hai route đếm được bằng `grep` và `jq` trên nhật ký, không cần công cụ thêm. | Chạy lệnh trên nhật ký của `load-demo` |
| NFR14.29 | Khi khởi động, nhật ký ghi một dòng cho biết `recommendationsEnabled` đang bật hay tắt (không ghi giá trị bí mật nào khác). | Test khởi động với hai giá trị |

Không đặt cảnh báo hay bảng điều khiển riêng cho U7.
