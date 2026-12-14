## Bản 1.2.0 ngày 14/12/2026

26 tool, 63 operation gồm 59 Fialda và 4 SHSmart. Đích HTTP được chọn theo method và path cố định. 41 đường F dùng `https://api1f.fialda.vn/api/v2`, 24 đường còn lại dùng `https://v2papi.fialda.com/api/services/app`. Không nhận URL từ người gọi, không tự đổi máy chủ sau lỗi. SHSmart tiếp tục cung cấp snapshot công khai. Thời gian lấy dữ liệu `fetchedAt` không đại diện cho thời gian khớp lệnh.

| Tool | Operation và ví dụ input | Dữ liệu và giới hạn |
|---|---|---|
| get_index_foreign_overview | market.indexForeignOverview · `{"indexCode":"VNINDEX","period":"1D"}` | Tổng mua, bán, tổng thị trường. netVol và netValue bằng mua trừ bán, thiếu một vế trả null. |
| get_index_foreign_chart | market.indexForeignChart · `{"indexCode":"VNINDEX","period":"1W"}` | Tách chuỗi giá trị và khối lượng theo thời gian, giữ dấu gốc. |
| get_security_chart | market.securityChart · `{"symbol":"SHS","period":"1M"}` | Chuỗi dateTime và value theo kỳ 1D, 1W, 1M, 1Y hoặc MAX. |
| get_rotation_history | market.rotationHistory · `{"symbol":"9000"}` | time và close theo điểm, tăng dần, tối đa 80 phiên đến hôm qua. VNINDEX và 10 mã ngành ICB cấp 1. Ghép theo ngày trước khi tính tương quan. |
| get_index_constituents | market.basket · `{"basket":"VN30"}` | 30 mã duy nhất. Chưa có tỷ trọng và lịch sử thay đổi rổ. |

Mẫu arguments cho `get_index_constituents`

```json
{"requests":[{"operation":"market.basket","input":{"basket":"VN30"}}]}
```

Hai tool khối ngoại nhận VNINDEX, VN30, HNXINDEX, UPCOMINDEX và 1D, 1W, 1M, 3M, 6M, 1Y. Khối ngoại phái sinh giữ endpoint V2 riêng. Độ rộng dùng up, ref, down cùng một mốc, đổi UTC sang Asia/Ho_Chi_Minh. Bản đồ nhiệt đổi tham số TotalDealValue và TotalDealVol thành TotalValue và TotalVol khi gọi F. Kiểm tra status, coverage, evidence, warnings của từng phần. Không coi danh sách mẫu là toàn thị trường.

Chạy `npm test`, `npm run build`, `npm run test:http` để kiểm tra offline và giao thức với upstream giả lập. Lệnh `node scripts/dashboard-live.mjs --live` kiểm tra bảy truy vấn công khai, chỉ ghi trạng thái và số dòng. Các lần đọc thành công không bảo đảm độ trễ hay dữ liệu realtime.
