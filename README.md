# SHOne MCP

Next App Router, Node.js 24 và Streamable HTTP. Endpoint `/api/mcp` và `/api/health`. Cài đặt bằng `npm ci` rồi chạy `npm run dev`. Cấu hình quyền theo .env.example. Không chuyển thông tin xác thực MCP cho nguồn dữ liệu.

Xem [tool Thị trường](DASHBOARD.md), [bản đồ operation](src/config/operation-map.json) và [các truy vấn mẫu](tests/request-vectors.json). Chạy `npm run contract:docs` để sinh schema và mapping trong docs. Các lần đọc thật chỉ chạy khi bật kiểm tra mạng.

## Kết nối và xác nhận phát hành

- Mở trang gốc trong trình duyệt để xem hướng dẫn. POST tại đường gốc dùng chung handler và kiểm tra quyền của MCP. Địa chỉ chính cho Streamable HTTP là `https://sh-one-mcp.vercel.app/api/mcp`.
- Địa chỉ cũ `https://shone-fialda-mcp.vercel.app/api/mcp` tiếp tục phục vụ client đã cấu hình trước đây. Hai đường `/api/mcp` và `/api/health` dùng rewrite trong [compat/vercel.json](compat/vercel.json). Không chuyển hướng client và không giữ bản server riêng ở địa chỉ cũ.
- Dự án Vercel `sh-one-mcp` build từ root của repo. Dự án `shone-fialda-mcp` chỉ triển khai thư mục `compat/` khi cần đổi cấu hình địa chỉ cũ. Không liên kết root của repo với dự án chuyển tiếp.

Sau khi Vercel báo production sẵn sàng, chạy `npm run verify:production` trên Node 24. Script dùng client chính thức với từng URL để kiểm tra phiên bản, khởi tạo giao thức, đối chiếu danh sách tool và operation, đọc đủ 30 mã VN30 từ Fialda và snapshot chỉ số VN từ SHSmart. Lệnh có gọi mạng và tách khỏi kiểm thử offline. Khi đổi địa chỉ, cần kiểm tra cả client đã lưu URL cũ.
