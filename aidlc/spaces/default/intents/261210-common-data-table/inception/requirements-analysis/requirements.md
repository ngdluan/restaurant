# Yêu cầu — common-data-table

## Intent analysis
Initial description: người làm muốn dùng một bảng dữ liệu dùng chung (4 file `data-table.tsx`, `data-table-search.tsx`, `data-table-filters.tsx`, `pagination.tsx`) cho các màn hình danh sách và làm mới giao diện để hiện đại, dễ dùng; màn Bếp (K1) giữ nguyên [desc].

Mục tiêu: người quản lý tìm, lọc, sắp xếp và duyệt danh sách dài (thực đơn lớn, nhiều tài khoản) nhanh hơn so với chồng thẻ `Card` hiện tại [desc]. Phạm vi đã chốt: A1, M4, M6, M7 dùng bảng chung [Q1]; thêm `@tanstack/react-table`, xử lý phía trình duyệt, không đổi API [Q2]; làm mới phần danh sách và bố cục trang quanh nó, không làm lại khung ứng dụng [Q3].

## Functional requirements

### FR1. Thành phần bảng dùng chung
- FR1.1 Hệ thống cung cấp một `DataTable` dùng chung trong `apps/web` (dựa trên `@tanstack/react-table`), nhận cấu hình cột và dữ liệu, hiển thị hàng, tiêu đề cột và ô tuỳ biến [Q2].
- FR1.2 `DataTable` hỗ trợ sắp xếp theo cột (tăng/giảm), tìm kiếm văn bản (không phân biệt dấu và hoa thường, dùng lại `lib/search.ts`), bộ lọc theo cột và phân trang (kích thước trang chọn được) [desc].
- FR1.3 `DataTable` có trạng thái đang tải, rỗng (kèm gợi ý) và lỗi; hàng có khoá ổn định (`getRowId`) để cập nhật không làm mất vị trí.
- FR1.4 Bốn file bảng người làm đưa vào biên dịch được trong `apps/web` (các phụ thuộc còn thiếu: Table, Popover, `buttonVariants`, size nhỏ, `cn`, `data-table-search`) và qua `tsc --noEmit` cùng Biome [codekb].
- Acceptance: Given danh sách 50 mục, When người dùng gõ từ khoá, chọn sắp xếp hoặc đổi trang, Then bảng chỉ hiển thị kết quả khớp, đúng thứ tự, đúng trang; Given không có kết quả, Then thấy trạng thái rỗng thay vì bảng trống.

### FR2. Áp dụng cho các màn quản trị [Q1]
- FR2.1 A1 (tài khoản) hiển thị bằng `DataTable`, vẫn đủ hành động theo `rowActions` (account-rules.ts) và form thêm.
- FR2.2 M4 (thực đơn) hiển thị danh mục và món bằng `DataTable`, giữ lên/xuống danh mục, xoá/lưu trữ món và `dishCountText`.
- FR2.3 M6 (nguyên liệu) hiển thị bằng `DataTable`, giữ `usedInText`.
- FR2.4 M7 (quản lý bàn) hiển thị bằng `DataTable` (tên, chỗ ngồi, khu vực).
- FR2.5 Mỗi màn có tìm kiếm, sắp xếp và phân trang; bộ lọc chỉ ở cột có ý nghĩa lọc (vai trò, danh mục, khu vực, trạng thái).
- Acceptance: Given một màn trong FR2.1-FR2.4, When mở màn, Then danh sách là bảng và mọi hành động trước đây vẫn dùng được với cùng nhãn; Given dữ liệu lớn (seed-large-menu), When mở M4, Then chỉ một trang được hiển thị.

### FR3. Làm mới giao diện phần danh sách [Q3]
- FR3.1 Các màn FR2 có bố cục nhất quán: tiêu đề trang, thanh công cụ (tìm kiếm + bộ lọc + nút thêm), bảng, phân trang; dùng token trong `theme.css`.
- FR3.2 Hàng có trạng thái hover/focus rõ, trạng thái bằng `Badge`, hành động hàng gọn (nút icon có nhãn truy cập).
- FR3.3 Trên màn hẹp bảng cuộn ngang trong khung, không làm vỡ trang.

## Non-functional requirements
- NFR1 Giữ các `data-testid` và nhãn nút hiện có của A1, M4, M6, M7 để test cũ vẫn xanh; thêm test cho `DataTable` và mỗi màn đổi (một test mỗi yêu cầu FR1-FR3).
- NFR2 Truy cập: bảng dùng ngữ nghĩa `<table>`, tiêu đề cột có `aria-sort`, mọi điều khiển thao tác được bằng bàn phím; vùng bấm tối thiểu 44 px nơi `Button` hiện áp dụng (NFR9.1 của dự án).
- NFR3 Hiệu năng: tìm, sắp xếp, đổi trang trên 500 hàng phản hồi dưới 200 ms trên máy phát triển.
- NFR4 Chất lượng: lệnh kiểm tra local (Biome + `tsc --noEmit` + `bun test`) xanh trước commit; `no-raw-html.test.ts` vẫn qua.
- NFR5 Không đổi API, hợp đồng (`packages/contracts`) hay cơ sở dữ liệu.

## Constraints
- Thêm đúng một thư viện mới: `@tanstack/react-table` [Q2]; không thêm thư viện UI khác nếu không cần.
- Chuỗi giao diện và định danh bằng tiếng Anh (team.md). Không dùng dữ liệu khách thật.
- Màn Bếp (K1) không đổi [desc]; commit thẳng vào nhánh `claude`.

## Assumptions
- [assumption] Dữ liệu mỗi danh sách đủ nhỏ để tải một lần và xử lý phía trình duyệt (chưa xác minh kích thước phản hồi).
- [assumption] Có thể đặt Table/Popover/`buttonVariants` trong `apps/web` hoặc `@app/ui`; chỗ đặt do Code Generation quyết định.

## Out of scope
- Màn M1, W1, M3, M9 (giữ bố cục hiện tại) và màn khách C1, C3, C4 [Q1]; màn Bếp K1 [desc].
- Làm mới khung ứng dụng nhân viên (điều hướng, tiêu đề toàn cục) [Q3].
- Phân trang/lọc phía máy chủ, đổi API.

## Open questions
- Bảng có nên lưu trạng thái tìm/lọc/trang trong URL không (hiện giả định: không).
