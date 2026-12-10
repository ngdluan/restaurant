# Team Allocation — Demo đặt món tại bàn

Một **Bolt** là một lượt xây một phần việc, kết thúc bằng thứ chạy được. Một **mob** là nhóm người hoặc agent cùng xây một Bolt.

Phạm vi `mvp` không có bước Team Formation, và dự án chỉ có một người làm cùng trợ lý AI (`team.md`). Vì vậy chỉ có một mob, và không cần Program Board, tức bảng điều phối nhiều đội.

| Bolt | Unit | Mob xây | Người duyệt |
|---|---|---|---|
| 0 | Spike S1–S4 | `aidlc-developer-agent` (AI) | Bạn |
| 1–4 | U1 `u1-walking-skeleton` | `aidlc-developer-agent` (AI) | Bạn; xác nhận lát cắt sau Bolt 4 |
| 5 | U3 `u3-menu-catalog` | `aidlc-developer-agent` (AI) | Bạn |
| 6 | U4 `u4-sessions-cart` | `aidlc-developer-agent` (AI) | Bạn |
| 7 | U5 `u5-kitchen-waiter` | `aidlc-developer-agent` (AI) | Bạn |
| 8 | U6 `u6-checkout-complete` | `aidlc-developer-agent` (AI) | Bạn |
| 9 | U2 `u2-staff-shop-floor` | `aidlc-developer-agent` (AI) | Bạn |
| 10 | U7 `u7-recommendations` | `aidlc-developer-agent` (AI) | Bạn |
| 11 | U8 `u8-ai-assistant` | `aidlc-developer-agent` (AI) | Bạn |

- Các Bolt chạy **tuần tự**, mỗi lần một Unit (Q3).
- Bạn tự làm các việc cần tay người:
  - chuẩn bị Cloudflare tunnel;
  - điền khóa API vào `.env`;
  - chạy thử trên iPhone và Android;
  - xác nhận lát cắt U1.
