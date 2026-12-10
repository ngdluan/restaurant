# Thiết kế quan sát — U7 `u7-recommendations`

Nguồn: `observability-requirements.md` của U7 (NFR14.26–NFR14.29), nền của U1–U5 (NFR14.5, NFR14.18–NFR14.24).

## 1. Dòng nhật ký theo thao tác (NFR14.26)

Dùng `opLog` của route: `recommend.most_ordered` mang `{ count, cached }`; `recommend.together` mang `{ sessionId, count, source }`. `sessionId` đã có trong các opLog khác của U4 (không phải dữ liệu nhạy cảm); không ghi id món, nội dung giỏ hay nhãn thiết bị. Nếu `opLog` hiện tại không cho trường tùy ý, thêm khóa `detail` nhỏ có kiểu ở `pipeline.ts` (thay đổi nhỏ ở Code Generation).

## 2. Lỗi (NFR14.27)

Ngoại lệ trong lõi đi qua `errorResponse` (ghi `requestId` và loại lỗi, không có dữ liệu giỏ). Lỗi từ chối của ApiLayer (`FORBIDDEN`, `NOT_FOUND`) giữ cách ghi hiện có.

## 3. Đếm và đo (NFR14.28)

Công thức tham khảo cho vận hành: `grep '"op":"recommend.together"' logs/demo-*.log | jq -r .source | sort | uniq -c` cho tỷ lệ `bestPick` và `history`; `grep recommend.most_ordered | jq -r .cached | sort | uniq -c` cho tỷ lệ trúng đệm. Thời lượng lấy từ `durationMs` trong dòng `request` theo `route` (`latency-report` của U1). Không thêm bộ đếm trong tiến trình.

## 4. Dòng khởi động (NFR14.29)

`createServer` ghi một dòng `info` `config.recommendations` với `{ enabled: true|false }` cùng các dòng cấu hình công khai hiện có.

## 5. Cảnh báo và bảng điều khiển

Không thêm.
