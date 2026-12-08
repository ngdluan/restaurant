# Kế hoạch viết mã U1

## Summary

- Builds: Lát cắt local một phiên từ QR đến đơn trong SQLite và bếp nhận SSE.
- Touches: apps/web, apps/api, packages, cấu hình Turborepo/Bun, migration và test U1.
- Tests: 5–8 ca cho mỗi thành phần, tích hợp API/SQLite và một luồng trình duyệt đầu cuối.

## Phạm vi và thứ tự

Không xây checkout hay hai phiên, đặt hộ, AI, HTTPS và kiểm thử hiệu năng trong U1. Các phần đó tiếp tục theo backlog và U2–U5. Test-after: triển khai từng lớp rồi viết và chạy test lớp đó.

- [x] Step 1: Tạo nền workspace Bun, Turborepo, hai app TypeScript web/API, cấu hình chung format/lint/typecheck và runner. Xác minh tương thích phiên bản, lockfile và lệnh runner trước khi dùng. (US5.2, NFR4.1–NFR4.3)
- [x] Step 2: Khai báo schema/migration Drizzle/SQLite cho StaffAccount(id, username, role, credentialHash), Table(id, label), ServiceSession(id, tableId, label, status), QrCredential(id, sessionId, tokenHash, expiresAt), GuestGrant(id, sessionId, tokenHash, status), MenuItem(id, name, price, available), Order(id, sessionId, createdAt, revision), OrderItem(id, orderId, menuItemId, quantity, priceSnapshot, status) và Submission(sessionId, key, payloadHash, orderId); khóa ngoại và chỉ mục/duy nhất cần cho các đối tượng này. Seed bàn, menu và tài khoản mẫu bằng cấu hình local. (US1.1, US1.2, US2.1, US2.2, US3.1; entities.md)
- [x] Step 3: Viết và chạy test schema, ràng buộc và migration local sau khi hoàn thành lớp dữ liệu. (BR1.1–BR2.4)
- [x] Step 4: Xây repository cho truy vấn bàn, phiên, quyền, menu, đơn, snapshot và giao dịch chống trùng; rollback khi ghi lỗi. (BR1.1–BR3.2)
- [x] Step 5: Viết và chạy test SQLite riêng biệt cho giao dịch, ràng buộc và gửi lại. (US2.2, NFR3.5)
- [x] Step 6: Xây nghiệp vụ đăng nhập, quyền theo phiên, phát/đổi QR 30 phút, kiểm tra giỏ và xác nhận đơn. Xác định cụ thể CSRF trước đăng nhập và đổi QR bằng token tạm cùng nguồn, rồi luân chuyển khi cấp cookie nhân viên hoặc khách; bảo vệ các lệnh thay đổi, kiểm tra Origin. (US1.1–US2.2, NFR3.1–NFR3.4; khắc phục lưu ý bảo mật R-01)
- [x] Step 7: Viết và chạy 5–8 ca mỗi thành phần nghiệp vụ; gồm token hết hạn, sai quyền, món không hợp lệ, khóa trùng cùng/khác nội dung và lỗi ghi. (US1.2, US2.2)
- [x] Step 8: Xây API Elysia cho đăng nhập, cấp CSRF, danh sách bàn, phiên, QR, quyền khách, menu, xác nhận/tra cứu đơn, snapshot bếp và SSE; validate đầu vào, log có cấu trúc đã lọc bí mật. (US1.1–US3.1, NFR5.3–NFR5.4)
- [x] Step 9: Viết và chạy 5–8 ca mỗi thành phần API và test tích hợp HTTP/SQLite: sai vai trò/phiên, CSRF trước và sau cấp quyền, QR hết hạn, giao dịch thất bại, idempotency, SSE và khôi phục snapshot. (US1.2, US2.2, US3.1)
- [x] Step 10: Xây web TanStack Start/shadcn cho quản lý chọn bàn, tạo QR; khách xem menu, giỏ và xác nhận; bếp xem snapshot và SSE. Một nguồn local định tuyến /api, địa chỉ QR cấu hình truy cập LAN, trạng thái/lỗi bằng chữ và data-testid. (US1.1–US3.1, NFR1.1)
- [x] Step 11: Viết và chạy test UI và một luồng trình duyệt thực từ quản lý → QR → khách đặt → bếp; kiểm tra thất bại và khôi phục kết nối. (US1.1–US3.1, NFR5.1–NFR5.2)
- [x] Step 12: Hoàn thiện script migrate/seed/dev/build, các lệnh kiểm tra local/CI, hướng dẫn tái lập và cấu hình địa chỉ LAN; kiểm tra format/lint/typecheck/build/test. (US5.2)
- [x] Step 13: Đo coverage toàn bộ mã thuộc phạm vi đã thống nhất, tối thiểu 80% dòng; ghi kết quả, tệp nguồn và truy vết. Giải quyết phần truy vết NFR còn thiếu NFR5.3/NFR5.4 trong bằng chứng bàn giao, không coi kết quả sensor tự động là đầy đủ. (NFR4.3, NFR5.3–NFR5.4)

Lệnh kiểm chứng tích hợp phải chạy thật qua web, API, SQLite và bếp; chọn và trình lệnh cụ thể trước lần kiểm chứng bắt buộc. Không sửa tài liệu, tệp cấu hình có sẵn của người dùng trừ khi cần để xây dựng và đã nêu rõ trong kế hoạch.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Chúng tôi triển khai từng lớp có thể kiểm thử, sau đó viết và chạy kiểm thử tự động cho lớp đó.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người dùng chọn phương án A ở câu Q3 và xác nhận bản tổng hợp. Tiêu chí nghiệm thu được duyệt trước khi triển khai.\n- **Ordering**: Chúng tôi triển khai từng lớp có thể kiểm thử, sau đó viết và chạy kiểm thử tự động cho lớp đó.\n- Với Test Strategy Standard, chúng tôi dùng kiểm thử đơn vị cho quy tắc nghiệp vụ, kiểm thử tích hợp cho API và SQLite, và kiểm thử trình duyệt cho luồng trọng yếu. Các trường hợp ưu tiên gồm sai quyền hoặc sai phiên, QR hết hạn, thu hồi quyền theo phiên sau checkout, món tạm hết và phục hồi kết nối SSE với danh sách đơn hợp lệ đầy đủ và duy nhất.\n- Chúng tôi áp dụng mức tối thiểu 80% độ phủ dòng theo phạm vi MVP. Kế hoạch kiểm thử sẽ ghi rõ cách đo và phạm vi mã được đo. Các lệnh cài theo lockfile, kiểm tra định dạng, lint, kiểm tra kiểu, build, kiểm thử và đo độ phủ dùng được tại máy local và trong CI. Khi chọn nền tảng CI, chúng tôi sẽ cấu hình CI chạy cùng các lệnh khi cập nhật `main`."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:03843b958a18d471b111913e77264bc27601c1884bb7f0fc1cdeda7e44f98a77",
  "contract_sha256": "sha256:e974b0dc5a90357dc1de9ef6a281d8275e08302ea30bb1031aaed62c79ec268d"
}
```
