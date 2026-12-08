# Câu hỏi thiết kế kết nối

## Q1. [Phát triển] Phạm vi API trong demo

API Elysia phục vụ web và tablet của quán. Ngoài các màn hình thuộc ứng dụng này, bản demo có cần công bố API cho hệ thống bên ngoài không?

- A. Chỉ phục vụ web và tablet trong demo. Để hợp đồng có phiên bản để có thể mở rộng về sau.
- B. Có hệ thống ngoài cần dùng API ngay. Cho biết hệ thống và thao tác cần hỗ trợ.
- X. Other (please specify)

[Answer]: X. q1 agent sử dụng trong này dự kiến mình sẽ sử dụng api của các nhà cung cấp trước mắt dự kiến sử dụng api từ google ai studio, và từ deepseek. mình dự kiến sử dụng google adk. (khi gọi ai thì sẽ ưu tiên dùng deepseek api và fallback về google ai). Mình dự định sẽ sử dụng rag với sqlite để embeding dữ liệu hỗ trợ tìm kiếm tương tác sau này. (phần embeding tạm thời có thể để vào backlog db chỉ cần chuẩn bị field để lưu vector thôi)

## Q2. [Phát triển] Truy cập web và API qua HTTPS

Khi thử tại quán, các route web và API nên được truy cập qua cùng một tên miền HTTPS hay qua hai tên miền riêng?

- A. Cùng một tên miền HTTPS, định tuyến phần web và API theo đường dẫn.
- B. Hai tên miền riêng, web gọi API qua cấu hình chia sẻ nguồn truy cập.
- X. Other (please specify)

[Answer]: X. q2- web và api dùng chung tên miền hiện tại phần https và domain có thể cho vào backlog trước. mvp chỉ focus vào môi trường local để test trước.

## Q3. [Phát triển] API cho hệ thống khác

Các API DeepSeek và Google AI Studio là dịch vụ ứng dụng sẽ gọi trong tương lai. Trong MVP chạy local, có hệ thống ngoài nào cần gọi API của ứng dụng ngoài web và tablet của quán không?

- A. Không. API MVP chỉ phục vụ web và tablet của ứng dụng.
- B. Có. Ghi rõ hệ thống và thao tác cần hỗ trợ.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- API của MVP phục vụ web và tablet của ứng dụng, chưa mở cho hệ thống khác.
- Ưu tiên chạy và kiểm thử local. Khi triển khai sau này, web và API dùng chung tên miền; HTTPS và tên miền nằm trong backlog.
- AI tư vấn dùng Google ADK, dự kiến gọi DeepSeek trước và fallback về Google AI Studio. Tích hợp AI, RAG và tạo embedding thuộc backlog.
- Thiết kế dữ liệu chuẩn bị khả năng lưu vector. Chi tiết loại vector, kích thước và cách tìm kiếm cần chốt khi triển khai embedding.

Các quyết định trên đã đúng để tôi viết hợp đồng kết nối chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
