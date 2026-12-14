import test from 'node:test';
import assert from 'node:assert/strict';
import {authorize} from '../src/security.mjs';
import {buildRequest,fetchFialda,normalizeHistory,normalizeProfile,query,safeToolError} from '../src/fialda.mjs';
const token='synthetic-test-only-token-32-characters';
test('AUTH-001 unset/short config fails closed',()=>{
 assert.equal(authorize(new Request('http://localhost'),{}).status,503);
 assert.equal(authorize(new Request('http://localhost'),{MCP_BEARER_TOKEN:'short'}).status,503);
});
test('AUTH-002 wrong/missing token rejects; valid token passes',()=>{
 const env={MCP_BEARER_TOKEN:token};assert.equal(authorize(new Request('http://localhost'),env).status,401);
 assert.equal(authorize(new Request('http://localhost',{headers:{authorization:'Bearer wrong'}}),env).status,401);
 assert.equal(authorize(new Request('http://localhost',{headers:{authorization:'Bearer '+token}}),env),null);
});
test('AUTH-003 untrusted browser origin rejects',()=>{
 const req=new Request('http://localhost',{headers:{authorization:'Bearer '+token,origin:'https://evil.invalid'}});
 assert.equal(authorize(req,{MCP_BEARER_TOKEN:token}).status,403);
});
test('HIST-001 real dates/range/page size and symbol are checked',()=>{
 const ok={symbol:'FPT',fromDate:'2026-10-01',toDate:'2026-10-08'};
 assert.equal(buildRequest('history',ok).searchParams.get('pageNumber'),'1');
 for(const input of [{...ok,fromDate:'2026-02-30'},{...ok,fromDate:'2026-10-09'},{...ok,fromDate:'2020-01-01'},{...ok,pageSize:0},{...ok,symbol:'../../admin'}])assert.throws(()=>buildRequest('history',input));
});
test('HIST-002 units, volume categories, null and time order stay distinct',()=>{
 const rows=normalizeHistory([{tradingTime:'2026-10-08',open:100,close:102,adjClose:99,changePercent:0.02,totalDealVolume:900,totalVolume:1000,ptVol:100},{tradingTime:'2026-10-07',close:null}]);
 assert.equal(rows[0].close,null);assert.equal(rows[1].close,102000);assert.equal(rows[1].adjClose,99000);assert.equal(rows[1].changePercent,2);assert.equal(rows[1].matchedVolume,900);assert.equal(rows[1].totalVolume,1000);assert.equal(rows[1].putThroughVolume,100);assert.equal(rows[1].high,null);
});
test('RAW-001 schema drift and wrong-company data are not silently normalized',()=>{
 assert.throws(()=>normalizeProfile({symbol:'ABC'},'FPT'),/SCHEMA/);
 assert.throws(()=>normalizeHistory({unexpected:[{}]}),/SCHEMA/);
 assert.throws(()=>normalizeHistory([{tradingTime:'nonsense'}]),/SCHEMA/);
 assert.deepEqual(normalizeHistory([]),[]);
});
test('TR-STARTER-001 no auth passthrough; only fixed routes allowed',async()=>{
 const url=buildRequest('profile',{symbol:'FPT'});let options;
 await fetchFialda(url,{fetchImpl:async(u,o)=>{options=o;return new Response('{"result":{},"success":true}',{headers:{'content-type':'application/json'}});}});
 assert.deepEqual(options.headers,{accept:'application/json'});assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
 await assert.rejects(fetchFialda(new URL('https://evil.invalid/api')),/INVALID_UPSTREAM/);
});
test('TR-STARTER-002 HTTP/envelope/byte/type checks',async()=>{
 const url=buildRequest('profile',{symbol:'FPT'});
 const mock=(text,status=200,headers={'content-type':'application/json'})=>async()=>new Response(text,{status,headers});
 await assert.rejects(fetchFialda(url,{fetchImpl:mock('{}',500)}),/HTTP_500/);
 await assert.rejects(fetchFialda(url,{fetchImpl:mock('{"success":false}') }),/ENVELOPE/);
 await assert.rejects(fetchFialda(url,{fetchImpl:mock('<html>',200,{'content-type':'text/html'})}),/NOT_JSON/);
 await assert.rejects(fetchFialda(url,{fetchImpl:mock('{"big":true}'),maxBytes:3}),/TOO_LARGE/);
 await assert.rejects(fetchFialda(url,{fetchImpl:mock('bad')}),/INVALID_JSON/);
});
test('EVID-001 fetchedAt is not used as source timestamp; no invented completeness',async()=>{
 const value=await query('history',{symbol:'FPT',fromDate:'2026-10-01',toDate:'2026-10-08'},{fetchImpl:async()=>new Response('{"result":[]}',{headers:{'content-type':'application/json'}})});
 assert.equal(value.status,'empty');assert.equal(value.evidence.sourceTimestamp,null);assert.equal(value.coverage.complete,false);assert.ok(value.fetchedAt);
});
test('ERR-001 error message does not leak upstream secrets',()=>{
 const result=safeToolError(Error('Private upstream token=secret'));assert.equal(result.isError,true);assert.ok(!JSON.stringify(result).includes('secret'));
});
