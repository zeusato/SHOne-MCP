import { GET as stream } from './api/mcp/route.js';
import pkg from '../package.json' with { type: 'json' };
import { TOOL_COUNT, OPERATION_COUNT } from '../src/tools.mjs';

export const runtime = 'nodejs';
export const maxDuration = 60;
export { POST, DELETE } from './api/mcp/route.js';

// Browsers get connection instructions. MCP clients use the same handler and checks as /api/mcp.
export function GET(request) {
  if (request.headers.get('accept')?.includes('text/event-stream')) return stream(request);
  return new Response(`<!doctype html>
<html lang="vi">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SHOne MCP</title>
<style>
body{background:#101923;color:#ecf1f6;font:16px/1.6 system-ui;margin:0}
main{max-width:42rem;margin:10vh auto;padding:1.5rem}
h1{letter-spacing:-.04em;margin:0}span,a{color:#ff9c54}
p{color:#bbc9d6}code{display:block;overflow-wrap:anywhere;user-select:all;padding:1rem;border:1px solid #3c5169;background:#192838;border-radius:6px}
</style>
<main>
<h1>SHOne<span>.</span> MCP</h1>
<p>Phiên bản ${pkg.version} · ${TOOL_COUNT} công cụ · ${OPERATION_COUNT} thao tác đọc dữ liệu</p>
<h2>Kết nối máy chủ MCP</h2>
<p>Trong ứng dụng hỗ trợ Streamable HTTP, thêm máy chủ với địa chỉ sau.</p>
<code>https://sh-one-mcp.vercel.app/api/mcp</code>
<p>Mở trang này không tự cài plugin. Sau khi kết nối, gọi <b>list_capabilities</b> để kiểm tra danh sách thao tác.</p>
<a href="/api/health">Xem trạng thái máy chủ</a>
</main></html>`, { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
  } });
}
