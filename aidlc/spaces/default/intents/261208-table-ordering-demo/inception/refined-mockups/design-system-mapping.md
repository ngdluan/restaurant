# Bản đồ design system — Demo đặt món tại bàn

Đầu vào: `refined-mockups-questions.md` (Q1, Q2, Q5, Q6, Q7), `mockups.md`, `requirements.md` (FR10.1–FR10.3, NFR10, NFR11), `team-practices.md` (TypeScript strict, Biome).

## 1. Nền tảng

| Mục | Lựa chọn | Nguồn |
|---|---|---|
| Bộ component | shadcn/ui, mã component nằm trong `packages/ui` của monorepo và dùng chung cho các app | Stack đã chọn, Q1 |
| CSS | Tailwind CSS, token bằng biến CSS của shadcn | Q1 |
| Theme gốc | Theme mặc định của shadcn/ui: base color `neutral`, bo góc `--radius: 0.5rem`, chữ hệ thống | Q1 |
| Sáng/tối | Theo `prefers-color-scheme` của thiết bị (class `dark` do `ThemeProvider` đặt theo hệ thống), áp dụng mọi màn | Q2 |
| Màu thương hiệu | Chỉ `--primary` và `--ring` lấy từ cài đặt quán; `--primary-foreground` tự chọn đen hoặc trắng theo độ tương phản | FR10.1, Q1 |
| Biểu tượng | `lucide-react` (đi kèm shadcn) | — |
| Toast | `sonner` | Q7 |
| Kéo thả | `@dnd-kit/core`, `@dnd-kit/sortable` | Q3 |
| QR | Vẽ QR ở máy khách, ví dụ `qrcode.react`; thư viện cụ thể chốt ở Code Generation | FR3.2 |

## 2. Token

### 2.1 Màu

Theme mặc định shadcn (`neutral`) cho cả `:root` (sáng) và `.dark`. Bảng dưới chỉ liệt kê token dự án dùng và nghĩa của chúng.

| Token | Dùng cho | Ghi chú |
|---|---|---|
| `background` / `foreground` | Nền trang, chữ chính | Mặc định shadcn |
| `card` / `card-foreground` | Thẻ món, thẻ bàn, thẻ bếp | Mặc định shadcn |
| `muted` / `muted-foreground` | Chữ phụ (mô tả, giờ), ô ảnh trống, tin nhắn của AI | Mặc định shadcn |
| `accent` | Hover; dòng vừa cập nhật realtime sáng lên 2 giây | Mặc định shadcn |
| `primary` / `primary-foreground` | Nút chính (Send, Confirm, View cart), tin nhắn của khách, viền thẻ mới | **Lấy từ cài đặt quán**; mặc định giữ màu của shadcn |
| `ring` | Viền focus | Bằng `primary` |
| `destructive` | Hủy, xóa, nhãn giảm giá, lỗi | Mặc định shadcn |
| `warning` *(token thêm)* | Dải "Reconnecting...", cảnh báo checkout, cảnh báo tương phản | Thêm vào `globals.css`: sáng `oklch(0.77 0.16 70)`, tối `oklch(0.67 0.16 58)`; chữ trên nền dùng `foreground` |
| `success` *(token thêm)* | Chỉ báo `● Live`, toast thành công | Thêm vào `globals.css`: sáng `oklch(0.6 0.13 155)`, tối `oklch(0.7 0.13 155)` |

**Ánh xạ màu chính:**

1. Quản lý lưu mã hex ở M8.
2. Máy chủ trả cài đặt quán kèm `primaryColor`.
3. App đặt `--primary`, `--ring` và `--primary-foreground` trên `:root` khi tải. Ở theme tối dùng cùng màu đó (giả định ở `mockups.md`).
4. `--primary-foreground` là đen hoặc trắng, chọn cái có độ tương phản cao hơn với màu chính.
5. M8 cảnh báo khi độ tương phản giữa màu chính và chữ trên nó dưới 4.5:1, hoặc giữa màu chính và nền dưới 3:1 ở một trong hai theme.

**Trạng thái món:** dùng `Badge` có chữ, không thêm màu riêng (NFR10).

| Trạng thái | Biến thể Badge |
|---|---|
| New | `outline` |
| Cooking | `secondary` |
| Ready | `default` (màu `primary`) |
| Served | `outline` + `text-muted-foreground` |
| Cancelled | `outline` + gạch ngang |
| Sold out | `secondary` |
| Hidden | `outline` |
| TAKE AWAY | `destructive` |

### 2.2 Chữ

Chữ hệ thống mặc định của Tailwind (`font-sans`), theo Q1.

| Vai trò | Class | Dùng ở |
|---|---|---|
| Tiêu đề trang | `text-2xl font-semibold` | h1 các màn quản lý |
| Tiêu đề vùng | `text-lg font-semibold` | h2 |
| Nội dung | `text-sm` (khách: `text-base`) | Mặc định |
| Giá | `text-base font-semibold tabular-nums` | Thẻ món, giỏ |
| Phụ | `text-xs text-muted-foreground` | Giờ, ghi chú |
| Bảng bếp | Tên món `text-xl`, bàn/phiên `text-2xl font-bold` | K1, đọc từ xa (mục K1 trong `mockups.md`) |
| QR | `text-4xl font-bold` | M2 |

### 2.3 Khoảng cách, kích thước, bo góc

| Token | Giá trị | Dùng ở |
|---|---|---|
| Vùng chạm tối thiểu | 44 × 44 px (`size-11`) | Mọi nút trên màn khách, phục vụ và bếp (NFR9, NFR10) |
| Khoảng cách trong thẻ | `p-3` (điện thoại), `p-4` (màn rộng) | Card |
| Khoảng cách giữa thẻ | `gap-3` / `gap-4` | Danh sách, lưới |
| Bo góc | `--radius` mặc định (0.5rem); ảnh món `rounded-md` | Q1 |
| Header | Cao 56 px (`h-14`) | Mọi màn |
| Thanh giỏ đáy | Cao 56 px, có `pb-[env(safe-area-inset-bottom)]` | C1 điện thoại |

### 2.4 Breakpoint (Q6)

Dùng mặc định của Tailwind, không cần cấu hình thêm.

| Tailwind | Giá trị | Áp dụng |
|---|---|---|
| (base) | < 768 px | Khách và phục vụ 1 cột |
| `md` | ≥ 768 px | Khách 2 cột (C1w), carousel 2×2 |
| `lg` | ≥ 1024 px | Quản lý có `Sidebar` cố định; carousel khách 3×2 |
| `xl` | ≥ 1280 px | Bảng bếp 4 cột (thêm `landscape:`); cột phải của khách 400 px |

### 2.5 Chuyển động

| Hiệu ứng | Thời lượng | Ghi chú |
|---|---|---|
| Dòng vừa cập nhật | Nền `accent` mờ dần trong 2 giây | Tắt khi `prefers-reduced-motion` |
| Thẻ bếp mới | `ring-2 ring-primary` trong 5 giây | Không nhấp nháy |
| Thẻ quay về khi bị từ chối | 200 ms | — |
| Drawer, Dialog | Mặc định của shadcn | — |

## 3. Định dạng dữ liệu

| Dữ liệu | Định dạng | Ghi chú |
|---|---|---|
| Tiền | `formatMoney(amount)` → `85,000 ₫`. Dùng `Intl.NumberFormat("en-US")` cho phần số, nối thêm ` ₫`. Số tiền là số nguyên đồng | Q5, NFR13. Tách thành hàm dùng chung để BL-13 thay được cấu hình |
| Giờ | `HH:mm` theo giờ Việt Nam (UTC+7); lịch sử có thêm `dd/MM` | NFR13 |
| Thời gian tương đối | "2 min ago" trên thẻ bếp, cập nhật mỗi 30 giây | K1 |
| Đếm ngược QR | `mm:ss` | M2, C7 |

## 4. Ánh xạ component

| Thành phần UI | Component shadcn/ui | Màn |
|---|---|---|
| Header, menu `...` | `DropdownMenu`, `Avatar`, `Button` | Mọi màn |
| Menu trái quản lý | `Sidebar` (thu vào `Sheet` khi < 1024 px) | M1–M8 |
| Nhóm món | `ToggleGroup` (single), `ScrollArea` ngang | C1 |
| Thẻ món | `Card`, `Badge`, `Button` (icon) | C1, C1w |
| Carousel món | `Carousel`, `Pagination` | C1w |
| Chi tiết món, giỏ, History, Invite | `Drawer` (điện thoại) / `Dialog` / `Sheet` (màn rộng) | C2, C3, C4, C7 |
| Ô nhập, ghi chú | `Input`, `Textarea`, `Label`, `Form` (react-hook-form + zod) | C2, S1, M5, M8 |
| Trợ lý AI | `Sheet` / `Drawer`, `Card`, `Textarea`, `Button` | C5 |
| Xác nhận | `AlertDialog` | Mọi thao tác không đảo ngược |
| Thông báo | `Sonner` (toast), `Alert` (tại chỗ) | Mọi màn |
| Lưới bàn | `Card`, `Badge` | M1 |
| Bảng dữ liệu | `Table` + TanStack Table (`DataTable`) | M4, M6, M7, A1 |
| Checkout | `Dialog`, `Table`, `RadioGroup`, `Alert` | M3 |
| Phục vụ | `Tabs`, `Switch` (Sold out) | W1 |
| Bảng bếp | `Card`, `Badge`, `DropdownMenu` + `@dnd-kit` | K1 |
| Vai trò | `Select` | A1 |
| Cài đặt | `Input type=color`, `Switch`, vùng xem trước | M8 |
| Trạng thái tải | `Skeleton` | Mọi màn |
| Kết nối | `Alert` (warning) — ConnectionBanner | C1, C4, K1, W1, M1 |

## 5. Chỗ để mở rộng sau (backlog)

| Mục | Chuẩn bị trong MVP | Backlog |
|---|---|---|
| Theme theo quán / sự kiện | Mọi màu đi qua biến CSS. `ThemeProvider` nhận theme từ máy chủ, MVP chỉ truyền `primary` | BL-12 (đề xuất, Q2) |
| Định dạng tiền | Một hàm `formatMoney()` duy nhất, đọc cấu hình mặc định | BL-13 (đề xuất, Q5) |
| Đa ngôn ngữ | Chuỗi giao diện tiếng Anh gom vào một chỗ | Ngoài phạm vi |

## Assumptions & Open Questions

- [assumption] Hai token `warning` và `success` được thêm vì shadcn mặc định không có. Giá trị oklch ở trên là gợi ý; Code Generation kiểm tra lại độ tương phản thực tế.
- [assumption] Component shadcn được đặt chung trong một package UI của monorepo. Tên package và vị trí chốt ở Units Generation.
