# Thiết kế khả năng mở rộng — U7 `u7-recommendations`

Nguồn: `scalability-requirements.md` của U7 (NFR8.16–NFR8.19), nền của U1–U5 (NFR8.1, NFR8.11, NFR8.12). 

## 1. Quy mô và truy vấn (NFR8.16)

Chi phí tăng theo số dòng `order_item` trong 30 ngày (tuyến tính, 10,000 dòng ở quy mô demo) và số món trong giỏ (nhỏ, một truy vấn). Không có chi phí theo số kết nối SSE hay số phiên vì không có kênh mới và không có trạng thái theo phiên ở máy chủ. 60 thiết bị mở C1 mỗi người gọi `most-ordered` một lần: bộ nhớ đệm 60 giây gom thành tối đa một truy vấn nhóm mỗi phút.

## 2. Dữ liệu mẫu phóng to (NFR8.17)

`scripts/demo.ts` và `scripts/load-demo.ts` thêm (idempotent): đơn rải đều trong 45 ngày (một phần ngoài cửa sổ); vài món Cancelled; hai món bằng tổng để thử thứ tự tên; cặp "Pho Bo" cùng "Tra Da" có ≥ 2 đơn chung; một món chưa từng được đặt và một giỏ chỉ có món đó; bật Best Pick cho vài món; dữ liệu tổng hợp, không dữ liệu khách thật.

## 3. Chỉ mục có điều kiện (NFR8.18)

Quyết định dựa trên số đo (xem `performance-design.md` mục 4); mặc định không thêm. Nếu thêm thì là chỉ mục B-tree đơn trên `order(created_at)`, tên `order_created_at`, trong một migration của Drizzle.

## 4. Bộ nhớ (NFR8.19)

Một mục đệm (≤ 5 id chuỗi). Không có Map theo phiên, không có hàng đợi, không có tác vụ nền.

## 5. Không mở rộng ngang

Một tiến trình, một máy như U1. Không đồng bộ bộ nhớ đệm giữa tiến trình vì chỉ có một.
