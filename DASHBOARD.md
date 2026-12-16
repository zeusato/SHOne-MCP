## Bản 1.3.0 ngày 16/12/2026

26 tool, 63 nghiệp vụ. Cả 59 nghiệp vụ Fialda dùng duy nhất `https://api1f.fialda.vn/api/v2` với 64 cặp phương thức và đường dẫn cho phép. 4 tool SHSmart không đổi. Bản đồ chi tiết nằm trong `src/config/operation-map.json`, mẫu trong `tests/request-vectors.json`. Dùng `npm run contract:docs` để xuất schema và `npm run verify:production` để kiểm tra trực tiếp sau phát hành.

| Thay đổi | Cách đọc |
|---|---|
| Hồ sơ và tài chính | Dùng đường dẫn chi tiết doanh nghiệp v2. Highlights bỏ dòng có quarter=0 kèm cảnh báo. Kỳ 5 là năm. Báo cáo tài chính vẫn kiểm tra đúng kỳ và loại doanh nghiệp. |
| Sự kiện và cổ tức | stock.events dùng POST GetBriefEvents từ 365 ngày trước đến 31 ngày sau theo giờ Việt Nam. stock.dividends trả riêng hai phần 13 và 15. Cùng quyền có thể xuất hiện hai lần, cần đối chiếu ngày và nội dung trước khi tổng hợp. |
| Tự doanh, pivot, cảnh báo | Bỏ hậu tố V2 ở ba đường dẫn. Tự doanh nhận 1W, 1M, 6M, 1Y, YTD. Nguồn trả 500 với 3M nên MCP từ chối kỳ này, không tự đổi kỳ. |
| Khối ngoại phái sinh | 1D lấy điểm ròng mới nhất của từng chuỗi từ GetForeignerTradingChart, trả netVol, netValue và thời điểm riêng trong evidence.period. Mua, bán và tổng riêng giữ null. Từ 1W đến 1Y dùng GetForeignerTradingMarketOverview cho đúng hợp đồng. |
| Khớp lệnh | Nếu nguồn trả null cho ngày cũ, UPSTREAM_NO_DATA phân biệt thiếu dữ liệu với lỗi cấu trúc. Không thay ngày yêu cầu. |
| Mã được quan tâm | symbolInterested chấp nhận danh sách mã dạng chuỗi và trả từng dòng có trường symbol. Không tự thêm giá. |
| Kết quả kinh doanh | Đọc data.item1 tối đa 100 dòng mỗi lần, không kèm tin item2. Đặt requests[i].outputOffset bằng coverage.nextOutputOffset của phần tương ứng đến khi null. Mỗi trang là lần đọc mới, thứ tự có thể thay đổi. |

Đối chiếu SHA PC d147e1a và truy vấn công khai ngày 16/12/2026. Không đổi nguồn sau lỗi. Kết quả kiểm tra giao thức không chứng nhận đơn vị hay độ trễ.

## Lịch sử bản 1.2.0 ngày 14/12/2026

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
