Yêu cầu về mặt tính năng theo user (user là toàn bộ người có thể đăng nhập hệ thống có thể switch qua lại trừ supper admin khởi tạo lúc đầu với hệ thống)

- QUản lý nhà hàng
  - quản lý nhà hàng có thể cài đặt phần mềm (ngôn ngữ hiển thị, thời gian khi không hoạt động hiển thị quảng cáo, quản lý permission của user...)
- người chế biến, phục vụ: tùy theo permission được quản lý được truy cập vào các tính năng tương ứng
- Khách hàng: có thể đăng nhập bằng thiết bị ở quán trước bởi quản lý hoặc người làm việc ở cửa hàng theo mapping bàn - phòng - quán (order ở thiết bị sẽ được điều về bàn) Lưu ý khi bàn sử dụng cho 2 nhóm khách khác nhau có thể custom theo kiểu bàn 1 -a , bàn 1 -b ... , ngoài ra khi tới quán khách hàng có thể được cung cấp 1 qr chứa token giới hạn thời gian đăng nhập để vào đặt món từ thiết bị của người dùng. ngoài ra đối với khách hàng có thể đăng nhập bằng account của mình đã đăng ký vào hệ thống (support basic auth và sso) để đặt chỗ trước. khi tới phục vụ hoặc quản lý có thể mapping thiết bị đã đăng nhập của user với bàn được dành cho user đó trong khoảng thời gian phục vụ. mapping này được release khi checkout. ngoài ra người phục vụ có thể được cấp quyền để có thể order hộ khách. khiểu phục vụ chọn bàn rồi đặt món khi khách yêu cầu hỗ trợ

Tính năng của hệ thống

- Đặt hàng món ăn, xem danh sách món ăn, tìm kiếm , phân nhóm món ăn, xem món ăn cụ thể. hỗ trợ rag và agent trên hệ thống để hỗ trợ tư vấn đặt hàng hộ khách (có confirm)
- Quản lý món, điền thông tin món chi tiết (món có thể cài đặt sản phẩm có thể order hạn chế về số lượng kiểu quản lý kho trong kho chỉ có 9 món hoặc nguyên liệu chỉ đủ cho 9 món... hoặc có thể setting để đặt món không giới hạn...)
- quản lý nguyên liệu có thể setup món được phụ thuộc vào nguyên liệu nào theo tỉ lệ bao nhiêu. phần món có thể settup alert để thông báo cho nhân viên hoặc quản lý biết nguyên liệu sắp hết cần nhập thêm (có thể setup từ món hoặc nguyên liệu ví dụ món A dùng nguyên liệu a1 và a2 nếu setup ở món A tối thiểu phải là 10 -> khi total của A có sẵn + phần nguyên liệu tạo A >10 nếu =10 sẽ có alert)....
