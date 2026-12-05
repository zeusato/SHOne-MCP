import { timingSafeEqual } from 'node:crypto';
export function authorizeRequest(request,env=process.env){
 const mode=env.MCP_AUTH_MODE??'none';
 if(mode==='bearer')return authorize(request,env);
 if(mode!=='none')return new Response('Invalid authentication configuration',{status:503});
 const origin=request.headers.get('origin');
 const allowed=(env.MCP_ALLOWED_ORIGINS??'').split(',').map(s=>s.trim()).filter(Boolean);
 if(origin&&!allowed.includes(origin))return new Response('Origin not allowed',{status:403});
 return null;
}
export function authorize(request, env=process.env) {
 const token=env.MCP_BEARER_TOKEN||'';
 if(token.length<32) return new Response('Authentication is not configured',{status:503});
 const origin=request.headers.get('origin');
 const allowed=(env.MCP_ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
 if(origin&&!allowed.includes(origin))return new Response('Origin not allowed',{status:403});
 const header=request.headers.get('authorization')||'';
 const supplied=Buffer.from(header.startsWith('Bearer ')?header.slice(7):'');
 const expected=Buffer.from(token);
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))
  return new Response('Unauthorized',{status:401,headers:{'www-authenticate':'Bearer realm="shone-market"','cache-control':'no-store'}});
 return null;
}