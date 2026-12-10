# Luồng người dùng — Demo đặt món tại bàn

Đầu vào: `intent-statement.md`, `scope-document.md`, `wireframes.md`, `rough-mockups-questions.md` (Q1–Q12).

Mã màn hình (C1, M3, K1...) theo `wireframes.md`. Sơ đồ chỉ dùng ký tự ASCII.

---

## 1. Luồng chính: một ca phục vụ hoàn chỉnh

Đây là kịch bản demo chính. Thành công khi chạy 3 lần liên tiếp không lỗi, đúng phiên, đúng số lượng và đúng tổng tiền.

```
 MANAGER (may tinh)        CUSTOMER 1-A / 1-B (dien thoai)     KITCHEN (man lon)      WAITER (dien thoai)
 ------------------        -------------------------------     -----------------      -------------------
 S1 Sign in
   |
 M1 Table 1 [+ Session] --> phien 1-A
   |
 M2 QR 1-A  ............> quet QR -> C1 Menu (1-A)
   |                         |
 M1 [+ Session] --> 1-B      |
 M2 QR 1-B  ............> quet QR -> C1 Menu (1-B)
                             |
                         C1/C2 chon mon -> C3 Cart
                             |
                         [Send order] -------------------> K1 the moi o cot NEW
                             |                                  |
                         C4 History: New                    [Start >] -> COOKING
                             |  <---- cap nhat realtime ----    |
                         C4 History: Cooking                [Ready >] -> READY
                             |  <---- cap nhat realtime ----    |  ----------------> W1 "Ready to serve"
                             |                                                         |
                             |  <---- cap nhat realtime ---------------------------- [Mark served]
                         C4 History: Served (xuong cuoi)
   |
 M1 chon 1-A -> [Checkout] -> M3 tong tien, tien mat tai quay
   |
 M3 [Confirm checkout] --> phien 1-A dong
                         C1 (1-A) -> C6 "Session closed"
                         gui don tu 1-A -> bi tu choi 100%
                         1-B van dat mon binh thuong
```

Các bước:

1. Quản lý đăng nhập (S1) và vào lưới bàn (M1).
2. Quản lý mở phiên 1-A trên Table 1. QR hiện toàn màn hình (M2) để khách quét.
3. Quản lý mở tiếp phiên 1-B trên cùng bàn. Khách thứ hai quét QR của 1-B.
4. Mỗi khách xem menu (C1), chọn món (C2), xem giỏ (C3) rồi gửi đơn. Đơn gắn đúng phiên của mình.
5. Đơn hiện ở cột New trên bảng bếp (K1), ghi "by guest".
6. Bếp chuyển đơn qua Cooking rồi Ready. Khách thấy trạng thái đổi trong History (C4) mà không cần tải lại.
7. Món Ready hiện ở "Ready to serve" trên máy phục vụ (W1). Phục vụ mang món ra và bấm `[Mark served]`.
8. Quản lý checkout phiên 1-A (M3) và xem tổng tiền; khách trả tiền mặt tại quầy.
9. Phiên 1-A đóng. Máy khách 1-A chuyển sang màn C6, và mọi lượt gửi đơn sau đó bị từ chối. Phiên 1-B không bị ảnh hưởng.

---

## 2. Luồng phụ

### 2.1 Phục vụ đặt hộ khách

```
W1 Open sessions
  |
  +-- [Order >] tren "Table 1 - B"
        |
        v
C1 (che do dat ho)  "Ordering for Table 1 - B"  [Change]
        |
   chon mon -> C3 -> [Send order]
        |
        v
K1 the moi "Table 1-B ... by waiter"
C4 cua khach 1-B cung thay don nay (realtime)
```

- *(Could)* W2 là màn đặt nhanh: chọn món, chọn bàn/phiên nếu chưa chọn, rồi bấm `[Place order]`.

### 2.2 Checkout khi còn món chưa phục vụ

```
M3 Buoc 1: tong tien + "! 2 items are not served yet"
  |
  v
M3 Buoc 2: voi tung mon
  +-- Take away --> van tinh tien; K1 gan nhan TAKE AWAY
  +-- Cancel    --> bo khoi tong tien; bien khoi K1
  +-- Wait      --> nut doi thanh [Keep session open]
  |
  +-- co it nhat 1 "Wait"?
        |-- co    --> huy luot checkout; phien van mo; checkout lai sau
        |-- khong --> [Confirm checkout] -> phien dong -> khach thay C6
```

### 2.3 Khách dùng trợ lý AI (IB-15, Should)

```
C1 [AI] -> C5
  |
khach go cau hoi (hoac noi qua [mic] - Could, chi khi trinh duyet ho tro)
  |
AI tra loi + the goi y mon
  |
  +-- [Confirm & add] --> mon vao C3 Cart (khach van phai tu bam Send)
  +-- [Skip]          --> bo qua goi y
  |
AI loi / khong san sang --> thong bao trong C5; C1 dat mon binh thuong
```

### 2.4 QR hết hạn hoặc phiên đã đóng

```
khach mo link / dang o C1
  |
  +-- QR het han hoac phien da checkout? --co--> C6 "Session closed"
  |                                              (ke ca dang mo trang: day qua realtime)
  +-- khong --> C1 binh thuong
  |
khach co gui don sau khi phien dong --> may chu tu choi --> C6
```

### 2.5 Mất kết nối realtime

```
C4 / K1 / W1 / M1 dang mo
  |
mat ket noi --> dai "Reconnecting..." (van thao tac duoc)
  |
ket noi lai --> tai lai trang thai moi nhat
            --> khong mat don, khong trung don (tieu chi thanh cong)
```

### 2.6 Quản lý chuẩn bị trước ca

```
S1 -> M8 Shop settings (ten, logo, lien he, mau chinh)
   -> M7 Tables setup (tao / sua ban)
   -> M4 Menu -> M5 Dish form (anh luu cuc bo; [Fill with AI] - Could)
   -> M6 Ingredients (Should) -> gan vao mon o M5
```

### 2.7 Super admin quản lý tài khoản

```
S1 (super admin) -> A1 Staff accounts
   +-- [+ New account] -> nhap ten, username, mat khau, vai tro -> luu
   +-- doi vai tro (Manager / Waiter / Kitchen) -> xac nhan -> luu
```

---

## 3. Điểm vào theo vai trò

| Vai trò | Thiết bị (Q1) | Điểm vào | Màn chính |
|---|---|---|---|
| Khách | Điện thoại (màn rộng dùng bố cục 2 cột, Q11) | Quét QR có thời hạn | C1 |
| Phục vụ | Điện thoại | S1 | W1 |
| Bếp | Màn hình lớn xoay ngang | S1 | K1 |
| Quản lý | Máy tính | S1 | M1 |
| Super admin | Máy tính | S1 | A1 |

## Assumptions & Open Questions

- [assumption] Phục vụ (W1) là người chuyển món sang "Served" trong luồng chính; bếp vẫn có nút `[Served >]` trên K1. Requirements Analysis sẽ chốt ai có quyền này.
- [assumption] Ở M3, chọn "Wait" thì hủy lượt checkout và phiên vẫn mở (giống `wireframes.md`).
- Câu hỏi để Requirements Analysis chốt: thời hạn QR; xử lý người đang dùng QR cũ khi tạo lại QR; có cho lùi trạng thái trên bảng bếp không.
