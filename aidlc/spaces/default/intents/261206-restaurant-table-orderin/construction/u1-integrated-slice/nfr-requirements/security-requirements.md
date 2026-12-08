# Bảo mật U1

Nguồn: [functional-spec](../functional-design/functional-spec.md), [rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), [contract-summary](../../../inception/contract-design/contract-summary.md).

| ID | Yêu cầu và cách kiểm tra |
|---|---|
| NFR3.1 | Mỗi thao tác kiểm tra xác thực và quyền phía server; thử tài khoản sai vai trò và quyền khách khác phiên đều bị từ chối. |
| NFR3.2 | QR ngẫu nhiên hết hạn 30 phút, không cấp quyền mới sau hạn; kiểm thử trước và sau hạn. Lưu bản băm token và không ghi token vào log. |
| NFR3.3 | Cookie quyền dùng HttpOnly và SameSite; kiểm tra Origin/CSRF cho thao tác thay đổi; xác minh yêu cầu sai nguồn bị từ chối. |
| NFR3.4 | Dùng tài khoản và dữ liệu mẫu; mật khẩu được băm, không hardcode bí mật; kiểm tra cấu hình và log. |

Mô hình đe dọa: lộ QR, truy cập sai phiên, giả yêu cầu, gửi lặp; HTTPS thuộc backlog nên demo local chỉ dùng mạng thử được kiểm soát, chưa dùng dữ liệu thật.
