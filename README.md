# SHOne MCP

Next App Router, Node.js 24 và Streamable HTTP. Endpoint `/api/mcp` và `/api/health`. Cài đặt bằng `npm ci` rồi chạy `npm run dev`. Cấu hình quyền theo .env.example. Không chuyển thông tin xác thực MCP cho nguồn dữ liệu.

Xem [tool Thị trường](DASHBOARD.md), [bản đồ operation](src/config/operation-map.json) và [các truy vấn mẫu](tests/request-vectors.json). Chạy `npm run contract:docs` để sinh schema và mapping trong docs. Các lần đọc thật chỉ chạy khi bật kiểm tra mạng.
