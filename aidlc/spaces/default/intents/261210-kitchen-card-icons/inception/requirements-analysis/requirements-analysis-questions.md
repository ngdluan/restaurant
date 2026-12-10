# Requirements Analysis — Questions

Initial description: thẻ món ở màn Kitchen đang hiển thị nút theo thứ tự ngược ("-> Ready" rồi "New <-"); cần xếp theo đúng chiều chuyển cột trái–phải và dùng icon (lucide-react) thay cho nhãn chữ.

## Q1. [Giao diện] Nút chỉ có icon hay icon kèm chữ?

Nút "quay lại cột trước" sẽ nằm bên trái, nút "sang cột kế" bên phải. Câu hỏi này quyết định hiển thị của từng nút (Remake tách riêng ở Q2).

A. Chỉ icon (mũi tên trái / mũi tên phải), có tooltip và aria-label nêu tên cột đích (ví dụ "Move to Ready")
B. Icon kèm tên cột đích ngắn (ví dụ "← New" và "Ready →")
X. Other (please specify)

[Answer]: A

## Q2. [Giao diện] Nút Remake (chỉ hiện ở thẻ Ready và Served) hiển thị thế nào?

A. Icon xoay vòng (RotateCcw), có tooltip/aria-label "Remake", đặt ngoài cùng bên phải
B. Giữ nguyên nhãn chữ "Remake"
X. Other (please specify)

[Answer]: A
