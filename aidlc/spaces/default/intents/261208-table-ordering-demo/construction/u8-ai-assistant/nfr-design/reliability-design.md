# Thiết kế độ tin cậy — U8 `u8-ai-assistant`

Nguồn: `reliability-requirements.md` của U8 (NFR12.4–NFR12.10, NFR4.19–NFR4.21, NFR5.7, NFR3.8, NFR14.34), nền của U1–U7 (NFR3.1, NFR4.1, NFR5.1, NFR12.1–NFR12.3, NFR14.2). Mã đã đọc: `apps/server/src/api/{pipeline,routes}.ts`, `apps/web/src/lib/{api,hooks,guest}.ts`, spike `s3-adk-fallback/fallback.ts`.

## 1. Chuỗi nhà cung cấp (NFR12.4, NFR12.5)

```mermaid
sequenceDiagram
  participant C as C5
  participant R as Route assistant
  participant A as AiAssistant.ask
  participant D as DeepSeek
  participant G as Google AI Studio
  C->>R: POST assistant (khong retry, 35 s)
  R->>A: ask(sessionId, question)
  A->>A: chuan hoa, cong tac, dong thoi, han muc
  A->>A: readTx: menu -> prompt
  A->>D: generate(prompt, signal 15 s)
  alt DeepSeek loi / het han / rong
    A-->>A: ghi provider_failed
    A->>G: generate(prompt, signal min(15 s, con lai))
  end
  alt co chuoi tra loi
    A->>A: parse, kiem canary, readTx: loc goi y
    A-->>R: AssistantAnswer
    R-->>C: 200
  else ca hai loi
    A-->>R: ProviderChainFailed
    R-->>C: 502 ASSISTANT_UNAVAILABLE
  end
```

Văn bản thay thế: route gọi lõi; lõi chuẩn hóa và trừ hạn mức, đọc menu, gọi DeepSeek (15 giây); lỗi thì gọi Google; có chuỗi trả lời thì kiểm rồi trả 200; cả hai lỗi thì 502.

```text
runChain(providers, prompt, totalSignal):
  for p in providers:
    if totalSignal.aborted or remaining < 1000ms: break
    signal = AbortSignal.any([totalSignal, AbortSignal.timeout(15000)])
    try: text = await raceAbort(p.generate(prompt, signal), signal)
         if text.trim() == "": throw Empty
         return { provider: p.id, text }
    except e: log provider_failed(p.id, kind(e), elapsed); continue
  throw ProviderChainFailed
```

`kind(e)` ánh xạ lỗi thành `timeout | network | http_4xx | http_5xx | empty | aborted`; thông điệp gốc bị loại bỏ. Trả lời sai cấu trúc **không** nằm trong vòng lặp này: nó là việc của `validate` sau khi chuỗi đã có văn bản (BR33.1, NFR12.5).

## 2. Hủy thật và giới hạn khi hủy không chắc (NFR12.4)

- DeepSeek: `fetch` nhận `signal`, nên hủy thật.
- Google qua ADK: chưa xác nhận ADK truyền được tín hiệu hủy tới yêu cầu Gemini. `raceAbort` trả về lỗi `timeout` đúng hạn dù yêu cầu nền có thể chạy nốt; hậu quả bị chặn: bộ đếm đồng thời chỉ giải phóng khi `ask` kết thúc (đúng hạn), nên có thể có tối đa 4 yêu cầu nền "mồ côi" trong tối đa vài chục giây, không tích lũy vô hạn vì mỗi câu hỏi mới vẫn bị hạn mức. Nếu S2 cho thấy ADK không hủy được, chấp nhận (ghi vào kết quả spike) hoặc chuyển sang adapter HTTP trực tiếp với `signal`.

## 3. Đảm bảo giải phóng (NFR4.19)

`ask` chiếm chỗ ngay trước `try` và giải phóng trong `finally` (cả khóa phiên và bộ đếm toàn cục). Hạn mức đã trừ không bị hoàn (BR30.3). Test: ném lỗi tại mỗi bước (dựng prompt, nhà cung cấp, parse, đọc lại menu), rồi hỏi lại thành công và `inflight` về 0.

## 4. Đọc thuần và cô lập (NFR4.20, NFR12.6)

Hai `readTx` ngắn, mỗi cái tự đóng trước và sau khi gọi mạng; không `writeTx`, không `emit`. Route AI không import module ghi. Ngoại lệ không lường trước đi qua `errorResponse` của U1 thành 500 gọn có `request id`; lỗi đầu ra mô hình đã được hấp thụ ở `validate` nên không thành 500 (NFR12.9).

## 5. Nhất quán kết quả (NFR4.21, NFR5.7)

Sau khi có văn bản: (1) `getSession` còn mở? Không thì 409 `SESSION_CLOSED` (khách đang ở C6 sẽ không thấy gợi ý vô nghĩa); (2) đọc lại `listOnSale` và lọc gợi ý; (3) cắt và làm sạch chữ. Hàm `validate(raw, menuSet, canary)` là hàm thuần, test thuộc tính với đầu vào ngẫu nhiên có hạt giống.

## 6. Suy giảm êm (NFR12.9)

| Đầu ra mô hình | Kết quả |
|---|---|
| JSON đúng | `text` + gợi ý đã lọc |
| JSON đúng nhưng mọi gợi ý sai | chỉ `text` |
| Không phải JSON | `text` = nội dung thô cắt 1000 ký tự, không gợi ý |
| Rỗng | lỗi nhà cung cấp (`empty`) → dự phòng |
| Chứa canary | lời từ chối cố định, không gợi ý |
| Quá lớn (> 1 MB) | cắt trước khi phân tích |

## 7. Công tắc (NFR12.10)

`enabled=false` hoặc chuỗi rỗng (không khóa nào): `ask` trả `Unavailable` trước khi trừ hạn mức; route đổi thành 502. Công tắc đọc lúc khởi động (cần khởi động lại để đổi, như `RECOMMENDATIONS_ENABLED`); không cần dựng lại gói giao diện.

## 8. Máy khách (NFR3.8, NFR12.7)

`useAssistant` giữ một `AbortController` cho yêu cầu đang chờ; hủy khi `AssistantPanel` unmount hoặc đóng, và đặt `pending=false` để Send không treo. Số thứ tự yêu cầu bỏ kết quả muộn. `api(..., { key: null, retry: false, timeoutMs: 35000 })`; lỗi `ApiError` 502, 0 (mạng, hết giờ) cùng hiện thông báo không khả dụng; 429 hiện thông điệp của máy chủ; 409 `SESSION_CLOSED` chuyển sang C6 qua cơ chế hiện có của `useGuest`. `AssistantPanel` được bọc `ErrorBoundary` cục bộ: lỗi vẽ ở C5 chỉ làm bảng báo lỗi, không làm sập C1.

## 9. Không migration và quay lui (NFR14.34)

Không đổi lược đồ. Quay lui theo `team.md`: checkout commit trước, hoặc `ASSISTANT_ENABLED=false` rồi khởi động lại để vô hiệu U8 ngay. Không có dữ liệu U8 để dọn.
