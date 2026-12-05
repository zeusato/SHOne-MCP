import {z} from 'zod';
import {symbol} from './inputs.mjs';

export const marketInstructions = 'SHOne cung cấp dữ liệu Fialda và snapshot SHSmart. Với câu hỏi kỹ thuật, chọn prompt về xu hướng, vùng giá, hiệu suất hoặc xác nhận phá vỡ nếu phù hợp. Với độ rộng và dòng tiền toàn thị trường, chọn market_breadth. Với câu hỏi đơn giản, gọi trực tiếp công cụ cần thiết. Lấy số liệu bằng tool, ghi ngày phiên và đơn vị theo nguồn; fetchedAt là thời điểm truy xuất.';

const stockArgs = z.strictObject({
  symbol: symbol.describe('Mã chứng khoán, ví dụ HPG'),
  period: z.enum(['1D','1M','3M','6M','1Y']).optional().describe('Khoảng phân tích; bỏ trống để chọn theo câu hỏi')
});
const indexArgs = z.strictObject({
  indexCode: z.enum(['VNINDEX','VN30','VN100','HNXINDEX','UPCOMINDEX']).describe('Chỉ số dùng làm phạm vi thống kê')
});

const shared = 'Đọc status, coverage và warnings trước khi kết luận. Ghi khoảng phiên thực tế, độ trễ và đơn vị đã xác minh. Khi kỳ yêu cầu rỗng, ghi rõ; nếu dùng phiên trước, nêu đúng ngày. Với khoảng dài, kiểm tra nextOutputOffset và trang dữ liệu trước khi khẳng định đủ mẫu. Nêu giới hạn khi không có dữ liệu.';

const history = 'get_stock_history nhận symbol, fromDate, toDate theo YYYY-MM-DD (ngày Việt Nam), tối đa 366 ngày mỗi khoảng. Chuỗi ngày dùng OHLC, close, adjClose, matchedVolume và totalVolume theo ý nghĩa từng trường.';
const technical = 'get_technical_data nhận requests gồm {operation,input:{symbol}}. Chọn stock.ma, stock.pivots hoặc stock.technical khi cần.';

export const guides = [
  {name:'technical_review', title:'Xu hướng và tín hiệu kỹ thuật', description:'Phân tích một mã theo xu hướng, động lượng và thanh khoản; dành cho báo cáo kỹ thuật.',
   steps:[history,technical,'Chọn dữ liệu tối thiểu cho luận điểm. Khi cần giá mới nhất, gọi get_shsmart_quotes với symbols và sections:["quote"]; đọc freshness.recordAsOf và marketSession. Đối chiếu tín hiệu cùng kỳ. Trình bày xu hướng, bằng chứng, điểm mâu thuẫn, điều kiện xác nhận và vô hiệu.']},
  {name:'price_range', title:'Vùng giá và thanh khoản', description:'Xác định biên dao động, phiên đạt cực trị và thanh khoản trong kỳ.',
   steps:[history,'Dùng min(low), max(high) của các phiên có dữ liệu và ghi ngày đạt mốc. Báo số phiên và bình quân matchedVolume trên các phiên có giá trị. Nếu đánh giá vị trí giá đóng cửa trong biên, kiểm tra biên lớn hơn 0. Phân biệt biên quan sát được với hỗ trợ/kháng cự diễn giải.']},
  {name:'price_performance', title:'Hiệu suất giá qua các phiên', description:'Đo mức tăng giảm và hiệu suất giá lũy kế của một mã trên kỳ có dữ liệu.',
   steps:[history,'Chốt quy ước đầu kỳ: nếu tính thay đổi của cả phiên đầu thì lấy thêm close phiên liền trước. Công bố hai ngày mốc và giá dùng làm cơ sở; tính (close cuối / close cơ sở − 1) × 100 khi mẫu số dương. Không cộng phần trăm từng phiên. Nếu dùng adjClose, dùng nhất quán và nói rõ giới hạn điều chỉnh; không suy ra tổng lợi nhuận có cổ tức.']},
  {name:'breakout_volume', title:'Kiểm tra phá vỡ bằng khối lượng', description:'Đối chiếu giá vượt vùng cản với thanh khoản và chất lượng phiên xác nhận.',
   steps:[history,technical,'Xác định vùng cản hoặc hỗ trợ từ các phiên trước phiên kiểm tra. So close với vùng đó; tính tỷ lệ matchedVolume so với trung bình các phiên trước, ghi kích thước mẫu, bỏ giá trị thiếu. Không đưa chính phiên kiểm tra vào đường cơ sở. Nếu đang trong phiên, tách tín hiệu tạm thời và tín hiệu sau đóng cửa. Nêu trường hợp phá vỡ giả và điều kiện vô hiệu.']},
  {name:'market_breadth',title:'Độ rộng và dòng tiền thị trường',description:'Đánh giá mức lan tỏa của chuyển động chỉ số và dòng tiền theo phạm vi chỉ định.',argsSchema:indexArgs,
   steps:['Gọi get_market_overview với requests gồm market.breadth và/hoặc market.cashFlow, mỗi input có indexCode của câu hỏi. Nếu cần bối cảnh giá, dùng get_index_chart với market.indexChart cho cùng indexCode và period theo schema.','Ghi số tăng, giảm, đứng giá và mẫu số khi tính tỷ lệ. Đối chiếu chuyển động chỉ số với độ rộng, nêu trường hợp tăng tập trung ở ít mã. Ghi phạm vi dữ liệu; tách snapshot khác thời điểm, tránh cộng chồng các cấp ngành.']}
];

export function registerPrompts(server) {
  for (const guide of guides) {
    server.registerPrompt(guide.name, {
      title:guide.title, description:guide.description, argsSchema:guide.argsSchema ?? stockArgs
    }, args => {
      const subject = args.symbol ? 'Mã ' + args.symbol + (args.period ? ', kỳ ' + args.period : ', tự chọn kỳ phù hợp câu hỏi') : 'Chỉ số ' + args.indexCode;
      const text = [guide.title + ' — ' + subject, ...guide.steps, shared].join('\n');
      return {description:guide.description, messages:[{role:'user',content:{type:'text',text}}]};
    });
  }
}
