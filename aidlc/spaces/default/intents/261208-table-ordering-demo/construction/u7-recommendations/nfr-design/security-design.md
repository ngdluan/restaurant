# Thiết kế bảo mật — U7 `u7-recommendations`

Nguồn: `security-requirements.md` của U7 (NFR6.36–NFR6.40, NFR7.8, NFR12.1), nền của U1–U5 (NFR6.1, NFR5.1, NFR6.22–NFR6.28). Mã đã đọc: `apps/server/src/api/{pipeline,routes}.ts` (dòng 154: thiết bị khách so `params.sessionId` với phiên của nó), `packages/contracts/src/roles.ts`.

## 1. Quyền theo vai trò (NFR6.36)

Hai route khai `auth: "any"`; bảng `x-roles` thô của ApiLayer đặt `[SA, M, W, G]` như `contract-summary.md`, nên Kitchen nhận 403 ở lớp một, chưa đăng nhập nhận 401. Hàm lõi không kiểm vai trò lần hai vì chỉ đọc dữ liệu thống kê không nhạy cảm; phòng thủ chiều sâu nằm ở việc phản hồi không chứa dữ liệu nhạy cảm (mục 3).

## 2. Cô lập phiên (NFR6.37)

Với `together`, bước pipeline có sẵn (thiết bị khách, `params.sessionId !== actor.sessionId` thì 403) chạy trước hàm lõi, nên không đọc giỏ hay đơn của phiên khác. Nhân viên đọc phiên bất kỳ; `getSession` ném `NOT_FOUND` khi không có (BR28.5). Phiên Closed trả rỗng sau khi qua các bước kiểm này.

## 3. Phản hồi tối thiểu (NFR6.38)

Schema `TogetherSuggestionSchema` và `MostOrderedSchema` là TypeBox với `additionalProperties: false` ở hợp đồng; hàm lõi trả `string[]` và `source`, không trả đối tượng đơn hay giỏ. Truy vấn chỉ chọn `dish_id` và số đếm; số đếm dùng để sắp rồi bỏ. Test so khóa phản hồi với danh sách cho phép.

## 4. Chống lạm dụng (NFR6.39)

Không thêm khóa tốc độ. Trần ghi `WRITES_PER_MINUTE` không áp dụng cho GET; chi phí mỗi lần gọi bị chặn bởi NFR2.29 và bộ nhớ đệm; máy khách có chậm 300 ms và hủy yêu cầu cũ. Nếu cần sau này, thêm khóa `recommend` vào `rate-limit.ts` theo cách của U4 là đảo ngược được.

## 5. Tham số và SQL (NFR6.40)

`sessionId` đi qua `params` của ApiLayer; mọi giá trị vào Drizzle là tham số ràng buộc (`inArray`, `notInArray`, `gte`), không nối chuỗi. `dishIds` đưa vào `coOccurrence` lấy từ `SharedCart.getCart`, không từ chuỗi truy vấn hay thân yêu cầu; hai route không nhận thân.

## 6. Không AI, không bí mật (NFR7.8, NFR12.1)

U7 không import SDK mô hình, không `fetch` ra ngoài. `RECOMMENDATIONS_ENABLED` là biến công khai, thêm vào `scripts/public-env.txt` và `.env.example` (không giá trị bí mật). `scan-secrets` chạy như cũ. Dữ liệu vào chỉ gồm id món, số lượng, id đơn, thời điểm; không đọc tên khách, ghi chú, nhãn thiết bị (không dữ liệu khách thật theo `project.md`).

## 7. XSS ở máy khách

Tên món vẽ bằng React; không `dangerouslySetInnerHTML`; `no-raw-html.test.ts` quét thư mục mới. Id không có trong menu bị bỏ, không vẽ.
