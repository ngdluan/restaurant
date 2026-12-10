# Thiết kế hiệu năng — U8 `u8-ai-assistant`

Nguồn: `performance-requirements.md` của U8 (NFR2.35–NFR2.43), nền của U1–U7 (NFR2.1, NFR2.2, NFR2.10, NFR2.32). Mã đã đọc: `apps/server/src/api/{pipeline,routes,rate-limit}.ts`, `apps/server/src/server.ts` (`IDLE_TIMEOUT_SECONDS = 60`), `packages/core/src/menu-catalog/index.ts` (`listOnSale`: đúng ba truy vấn), `apps/web/src/components/menu-screen.tsx`, `lib/api.ts`.

## 1. Ngân sách thời gian của một câu hỏi (NFR2.36)

```text
t=0        vào route; kiểm xác thực, đầu vào, hạn mức (nội bộ ≤ 50 ms, NFR2.38)
t≈0.05     readTx #1: listOnSale -> MenuContext (≤ 100 ms ở 200 món)
t≈0.15     DeepSeek: AbortSignal.timeout(15 s)             [≤ 15 s]
t≤15.15    lỗi/quá hạn -> Google: min(15 s, 30 s - đã dùng) [≤ 15 s]
t≤30.15    chuỗi hết -> 502
t≤30.3     (nếu có trả lời) readTx #2 + kiểm kết quả (≤ 50 ms)
trần cứng  35 s ở máy khách (R-01); Bun idleTimeout 60 s > 35 s nên không bị cắt
```

Hạn tổng đặt bằng một `AbortController` toàn câu (30 giây tính từ lúc bắt đầu chuỗi, không phải từ lúc vào route) kết hợp với hạn 15 giây từng bên bằng `AbortSignal.any([total.signal, AbortSignal.timeout(15_000)])`. Nhà cung cấp thứ hai chỉ được gọi nếu còn ≥ 1 giây trong hạn tổng; nếu không, chuỗi kết thúc với 502.

## 2. Không chặn đặt món (NFR2.39)

Chờ nhà cung cấp là `await` trên `fetch` (không chặn vòng lặp sự kiện của Bun) và nằm **ngoài** mọi transaction: chỉ có hai `readTx` ngắn (đọc menu trước, đọc lại sau). SQLite ở chế độ ghi của U1 không bị giữ khóa trong lúc chờ. Bộ đếm đồng thời tối đa 4 (NFR8.21) giới hạn số yêu cầu nền còn chạy tới khi hết hạn (kể cả khi ADK không hủy được yêu cầu Gemini, xem `reliability-design.md` mục 2). Test tải nhỏ: 4 `FakeProvider` treo 15 giây trong khi chạy 50 lần thêm giỏ.

## 3. Chi phí dựng ngữ cảnh (NFR2.35, NFR2.40, NFR2.41)

- Một `listOnSale` (ba truy vấn, NFR2.10) trước, một sau. Dựng `MenuContext` bằng một lượt `map` trên mảng đã có: cắt mô tả 200 ký tự, loại món Sold out, thêm tên nhóm từ `categories` đã trả cùng `listOnSale` (không truy vấn thêm).
- Đo kích thước bằng độ dài chuỗi JSON đã dựng (một lần `JSON.stringify`); trên 120,000 ký tự thì lỗi rõ ràng (BR31.2). Không giữ bộ nhớ đệm menu (menu đổi bởi SSE; dựng lại chỉ vài ms).
- "Fill with AI": một lần đọc nhóm và nguyên liệu, một lượt dựng.

## 4. Kiểm kết quả (NFR2.35)

Phân tích JSON một lần (giới hạn đầu vào 1 MB: văn bản dài hơn bị cắt trước khi phân tích để tránh tốn CPU), kiểm TypeBox, kiểm canary bằng `includes`, lọc gợi ý bằng `Set` các dishId đang bán (O(n)). Tất cả ở mức mili giây.

## 5. Từ chối sớm (NFR2.38)

Thứ tự kiểm rẻ trước đắt (BR30.1): xác thực/quyền (ApiLayer) → công tắc → độ dài và ký tự câu hỏi → hạn mức → đồng thời. Câu bị từ chối không đọc menu và không gọi nhà cung cấp.

## 6. Máy khách (NFR2.42)

- `AssistantFab` nằm trong gói C1 (nhỏ, vài trăm byte); `AssistantPanel` và `SuggestionCard` tải bằng `React.lazy` + `Suspense` khi bấm lần đầu, nên gói ban đầu tăng ≤ 3 KB gzip và danh sách món C1 không chậm thêm (NFR2.32).
- "Thinking..." đặt đồng bộ trong trình xử lý Send (trước khi `await`), nên hiện ngay trong một khung hình.
- Yêu cầu dùng `AbortController` với `timeoutMs = 35000`; huỷ khi đóng bảng hay unmount.

## 7. Hồi quy (NFR2.43)

Sau khi thêm U8: chạy lại `bun run verify` và `latency-report` trên `load-demo`; route U1–U7 không xấu đi. Hai route AI bị loại khỏi ngưỡng NFR2.1 trong `latency-report` (có ghi chú), vì thời lượng của chúng thuộc về dịch vụ ngoài; chỉ báo cáo, không đặt ngưỡng.
