# Build and Test Summary — common-data-table

## Trạng thái
Build thành công; cổng kiểm tra local (lint, typecheck, test, build web, quét bí mật) xanh. Chiến lược Minimal: không có file hướng dẫn test bổ sung (integration, performance, security).

## Kỳ vọng mức phủ
Không đặt mức phủ tối thiểu (team.md). Mỗi nhóm yêu cầu có ít nhất một test (xem bảng dưới).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1 | requirements.md NFR1 | `data-testid` và nhãn nút A1, M4, M6, M7 giữ nguyên; test cũ xanh | test cũ không đổi, 1093 pass | test-results.md | build-and-test | Met |
| NFR2 | requirements.md NFR2 | `<table>` ngữ nghĩa, `aria-sort`, dùng được bằng bàn phím, vùng bấm 44 px | `aria-sort` và `<table>` có test; `Button` `sm` giữ 44 px; hai nút xoá nhỏ (`icon-xs`: ô tìm kiếm, chip lọc) nhỏ hơn 44 px có chủ ý; thao tác bàn phím chưa kiểm trong trình duyệt thật | apps/web/test/data-table.test.tsx | build-and-test | Met (ngoại lệ `icon-xs` và bàn phím nêu ở cổng duyệt) |
| NFR3 | requirements.md NFR3 | 500 hàng tìm/sắp xếp/đổi trang dưới 200 ms | test 500 hàng dưới 200 ms đạt | apps/web/test/data-table-query.test.ts | build-and-test | Met |
| NFR4 | requirements.md NFR4 | lint, typecheck, test xanh; `no-raw-html.test.ts` qua | tất cả xanh | test-results.md | build-and-test | Met |
| NFR5 | requirements.md NFR5 | không đổi API, contracts, DB | `git status` không có thay đổi ở `apps/server`, `packages/contracts`, `packages/db`, `packages/core`, màn Bếp | git status | build-and-test | Met |
| CI | Testing Contract | chạy test trên CI trước khi merge | không có CI Pipeline trong plan; cổng local thay thế (team.md) | team.md Testing Posture | build-and-test | N/A (the plan runs no CI Pipeline) |

## Mức sẵn sàng
- Build-ready: có. Test-ready: có. Deployment-ready: có theo quy trình demo thủ công của nhóm (không có production).

## Hạn chế còn lại
- Hành vi tương tác (popover lọc, bấm tiêu đề sắp xếp, phân trang, hàng đặt lại mật khẩu A1, bàn phím) chỉ kiểm bằng render tĩnh trong Node, chưa kiểm trong trình duyệt thật.
- `bun.lock`, `apps/web/.turbo/turbo-build.log` và `data/app.db-shm` bị đổi do cài thư viện và build.
