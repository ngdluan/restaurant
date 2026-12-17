# Unit Test Instructions — share-popup-fit

## Framework và thiết lập

- `bun test` (có sẵn trong repo; không cần cài thêm hay thêm cấu hình).
- Test `Dialog` gọi component như hàm rồi duyệt cây phần tử (hàm `expand` trong `packages/ui/test/field.test.tsx`), không có DOM. Vì vậy `Dialog` không được dùng hook.
- Test `GuestHeader` dùng `renderToStaticMarkup` và đọc file nguồn, giống `apps/web/test/guest-header.test.tsx` hiện có.

## Lệnh chạy (từ gốc workspace)

```
bun test packages/ui/test/field.test.tsx apps/web/test/guest-header.test.tsx
```

Kiểm tra các màn khác dùng `Dialog` (phải vẫn xanh):

```
bun test apps/web/test packages/ui/test
```

## Phạm vi (Minimal)

Mỗi yêu cầu một test hẹp nhất, mỗi thành phần ít nhất một test happy-path: 5 test mới (A–E trong plan) cộng bộ test hiện có.

## Mức phủ

Nhóm không đặt sàn phủ tối thiểu (team.md); không có ngưỡng để kiểm.

## Mock và dữ liệu thử

Không mock mạng. Dữ liệu thử là nhãn giả như "Table 5" và tiêu đề giả như "Send 2 items?".

## Ghi chú

Test không đo được bố cục thật. Chiều cao, cuộn và bấm nền chỉ kiểm bằng chuỗi lớp và đọc nguồn; việc xem trên điện thoại thật do người làm thực hiện.
