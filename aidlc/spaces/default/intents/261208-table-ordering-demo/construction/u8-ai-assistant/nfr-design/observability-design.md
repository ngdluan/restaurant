# Thiết kế quan sát — U8 `u8-ai-assistant`

Nguồn: `observability-requirements.md` của U8 (NFR14.30–NFR14.33); `apps/server/src/api/logger.ts` (JSON một dòng ra stdout, lọc theo tên khóa và giá trị bí mật); `routes.ts` (cách U7 ghi `recommend.*`).

## 1. Dòng nhật ký (NFR14.30–NFR14.32)

| Dòng | Mức | Trường | Khi nào |
|---|---|---|---|
| `assistant.ask` | info | `requestId`, `outcome`, `provider?`, `attempts`, `durationMs`, `questionLen`, `suggestionsKept`, `suggestionsDropped` | mỗi câu hỏi hoàn tất (kể cả bị từ chối: `rejected`, `rate_limited`, `unavailable`) |
| `assistant.fill` | info | `requestId`, `outcome`, `provider?`, `attempts`, `durationMs`, `nameLen` | mỗi lần "Fill with AI" |
| `assistant.provider_failed` | warn | `requestId`, `provider`, `kind`, `durationMs` | mỗi lần một nhà cung cấp thất bại |
| `assistant.unavailable` | error | `requestId`, `attempts` | cả chuỗi lỗi |
| `assistant.leak_blocked` | warn | `requestId` | canary bị chặn |
| `assistant.menu_too_large` | error | `requestId`, `dishCount`, `sizeChars` | vượt ngưỡng ngữ cảnh |
| `config.assistant` | info | `enabled`, `deepseekConfigured`, `googleConfigured`, `deepseekModel`, `googleModel` | khi khởi động |

`outcome`: `ok` (nhà cung cấp đầu), `fallback` (nhà cung cấp sau), `text_only` (đã trả lời nhưng không có thẻ vì đầu ra sai cấu trúc), `unavailable` (502), `rate_limited` (429), `rejected` (400, 409, công tắc tắt trước khi trừ hạn mức).

Không có trường nào chứa câu hỏi, câu trả lời, `dishId`, `sessionId`, tên món, khóa hay thân lỗi (NFR7.10). `requestId` có sẵn từ U1 và đủ để nối với dòng `request` của ApiLayer.

## 2. Cách ghi

Một hàm `logAsk(logger, requestId, summary)` ở `apps/server/src/ai/` nhận `AskSummary` (kiểu hẹp do lõi trả về cùng kết quả): lõi không import `Logger`, chỉ trả `{ outcome, provider, attempts, durationMs, kept, dropped, failures[] }`; route ghi các dòng. Như vậy lõi vẫn thuần, và kiểu `AskSummary` không có chỗ để nhét nội dung. Thời lượng đo bằng `Clock` đã tiêm (test dùng giả).

## 3. Truy vấn nhật ký (NFR14.33)

```text
# tỷ lệ dự phòng
jq -r 'select(.msg=="assistant.ask") | .outcome' log | sort | uniq -c
# thời lượng p95 theo nhà cung cấp
jq -r 'select(.msg=="assistant.ask" and .provider!=null) | [.provider,.durationMs]|@tsv' log
# lỗi nhà cung cấp theo loại
jq -r 'select(.msg=="assistant.provider_failed") | [.provider,.kind]|@tsv' log | sort | uniq -c
```

`latency-report` tách theo `route` cho `POST /sessions/{sessionId}/assistant` và `POST /admin/dishes/ai-fill` và đánh dấu "ngoài ngưỡng" (xem `performance-design.md` mục 7).

## 4. Lọc bí mật (NFR7.9)

`Logger` lọc theo tên khóa `.../Key$/` và theo giá trị. Hai khóa API được thêm vào danh sách giá trị bí mật từ `process.env` (xem `security-design.md` mục 1). Lỗi nhà cung cấp được bọc thành `ProviderError { provider, kind }` trước khi tới `logger`, nên không có chuỗi từ dịch vụ ngoài trong nhật ký. Test chạy với nhà cung cấp giả ném lỗi chứa khóa giả và chuỗi riêng.

## 5. Không thêm

Không bảng điều khiển, không cảnh báo, không đo token (nhà cung cấp tính ở phía họ; xem `monitoring-design.md`).
