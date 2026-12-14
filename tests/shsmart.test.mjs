import test from 'node:test';
import assert from 'node:assert/strict';
import {executeShsmart,fetchShsmart,shsmartRequest} from '../src/shsmart.mjs';
import {shsmartInputs,shsmartOutputSchema,shsmartDefinitions} from '../src/shsmart-contract.mjs';
import {capabilities,dictionary,TOOL_COUNT,OPERATION_COUNT} from '../src/tools.mjs';
import {toolResult,MAX_RESULT_BYTES} from '../src/service.mjs';
import {SHS_NOW,shsmartFixture,fixtureFetch} from './shsmart-fixtures.mjs';
const opts=(fixture=shsmartFixture())=>({now:()=>SHS_NOW,fetchImpl:fixtureFetch(fixture)});

test('SHS-INPUT strict enums, symbols, duplicates, batch and mutually exclusive contracts before network',async()=>{
 let count=0;const fetchImpl=async()=>{count++;throw Error('must not call');};
 for(const [op,input] of [
  ['shsmart.quotes',{symbols:['../../admin']}],['shsmart.quotes',{symbols:['SHB','shb']}],['shsmart.quotes',{symbols:['SHB'],url:'https://evil.invalid'}],['shsmart.quotes',{symbols:['SHB'],lot:'bad'}],['shsmart.quotes',{symbols:Array(21).fill('SHB')}],
  ['shsmart.indices',{indices:['VNINDEX']}],['shsmart.derivatives',{}],['shsmart.derivatives',{underlying:'VN30'}],['shsmart.derivatives',{symbol:'41TEST0',underlying:'VN30',expiry:'1M'}],['shsmart.marketSession',{market:'HOSE',type:'DERIVATIVES'}]
 ])await assert.rejects(executeShsmart(op,input,{fetchImpl}));
 assert.equal(count,0);assert.equal(shsmartInputs['shsmart.quotes'].parse({symbols:[' shb ']}).symbols[0],'SHB');
});

test('SHS-TRANSPORT fixed public GETs, no auth/cookies/redirect/cache, bounded stream, safe errors',async()=>{
 assert.throws(()=>shsmartRequest('https://evil.invalid'));assert.throws(()=>shsmartRequest('quotes',['A&url=x']));assert.throws(()=>shsmartRequest('master',['SHB']));
 const good=await fetchShsmart('quotes',['SHB'],{fetchImpl:async(url,o)=>{
  assert.equal(new URL(url).origin,'https://shsmart.shs.com.vn');assert.equal(o.method,'GET');assert.deepEqual(o.headers,{accept:'application/json'});assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.cache,'no-store');assert.equal(o.body,undefined);return Response.json([{s:'SHB',c:null}]);
 }});assert.equal(good.evidence.status,'ok');
 for(const [response,code] of [[new Response('secret',{status:403}),'UPSTREAM_ACCESS_DENIED'],[new Response('secret',{status:429,headers:{'retry-after':'2'}}),'UPSTREAM_RATE_LIMITED'],[new Response('html',{headers:{'content-type':'text/html'}}),'UPSTREAM_NOT_JSON'],[Response.json({success:false,error:{secret:'credential'}}),'UPSTREAM_ENVELOPE_ERROR'],[new Response('bad',{headers:{'content-type':'application/json'}}),'UPSTREAM_INVALID_JSON']]){
  const r=await fetchShsmart('clock',[],{fetchImpl:async()=>response});assert.equal(r.evidence.error.code,code);assert.ok(!JSON.stringify(r).includes('secret'));assert.ok(!JSON.stringify(r).includes('credential'));
 }
 const big=await fetchShsmart('clock',[],{maxBytes:5,fetchImpl:async()=>Response.json({timestamp:SHS_NOW})});assert.equal(big.evidence.error.code,'UPSTREAM_TOO_LARGE');
 let called=0;const cancelled=await fetchShsmart('clock',[],{signal:AbortSignal.abort(),fetchImpl:async()=>{called++;}});assert.equal(called,0);assert.equal(cancelled.evidence.error.code,'UPSTREAM_TIMEOUT');
});

test('SHS-RAW rejects wrong envelopes/types, duplicate rows, timestamp seconds and wrong-company results',async()=>{
 for(const raw of [{data:[]},[{s:'SHB',c:'10200'}],[{s:'SHB',c:10200,ti:1791529757}],[{s:'SHB',c:1},{s:'SHB',c:2}],[{s:'FPT',c:1}]]){
  const r=await fetchShsmart('quotes',['SHB'],{fetchImpl:async()=>Response.json(raw)});assert.equal(r.evidence.error.code,'UPSTREAM_SCHEMA_CHANGED');
 }
});

test('SHS-QUOTES one batch, VND unchanged, ratio scale, null operands and source provenance',async()=>{
 const f=shsmartFixture();f.master.push({s:'HNXMid/SmallCapIndex',t:'INDEX',m:'HNX'},{s:'VNAllShareUtilities',t:'INDEX',m:'HOSE'});
 const calls=[];const r=await executeShsmart('shsmart.quotes',{symbols:['SHB','FPT']},{now:()=>SHS_NOW,fetchImpl:fixtureFetch(f,(url)=>calls.push(url))});
 assert.equal(r.status,'ok');assert.equal(r.provider,'shsmart');assert.equal(r.transport,'rest_snapshot');assert.equal(calls.length,4);assert.equal(calls.filter(s=>s.includes('symbolLatest')).length,1);
 const d=r.results[0].data;assert.equal(d.quote.lastPrice,10200);assert.equal(d.quote.changePercent,2);assert.equal(d.foreign.netVolume,null);assert.equal(d.foreign.netValue,820000);assert.equal(d.active.netVolume,200);
 assert.equal(d.units.price,'VND/share');assert.deepEqual(d.book.bids[0],{price:10150,volume:200});assert.ok(!Object.hasOwn(d.book.bids[0],'orders'));assert.equal(d.freshness.recordAsOf,'2026-10-09T07:09:59.000Z');assert.equal(d.freshness.quoteTimestamp,null);assert.equal(d.sourceSessionCode,null);assert.equal(d.marketSession.status,'LO');shsmartOutputSchema.parse(r);
 const selected=await executeShsmart('shsmart.quotes',{symbols:['SHB'],sections:['book']},opts());assert.equal(selected.results[0].data.quote,null);assert.equal(selected.results[0].data.foreign,null);
});

test('SHS-ODD lot fields and book stay separate from regular and no invented flows/OHLC',async()=>{
 const r=await executeShsmart('shsmart.quotes',{symbols:['SHB'],lot:'odd'},opts());const d=r.results[0].data;
 assert.equal(d.quote.lastPrice,10150);assert.equal(d.quote.totalVolume,30);assert.equal(d.quote.open,null);assert.deepEqual(d.book.bids,[{price:10150,volume:7}]);assert.equal(d.book.sourceTotalBid,null);assert.equal(d.foreign,null);assert.equal(d.active,null);
 assert.ok(r.results[0].warnings.includes('ODD_LOT_OHLC_FOREIGN_ACTIVE_UNAVAILABLE'));
});

test('SHS-FRESHNESS stale/absent/future source times cannot become current fetch time',async()=>{
 for(const [ti,expected] of [[SHS_NOW-3600000,'stale'],[null,'unknown'],[SHS_NOW+30000,'clock_skew']]){
  const f=shsmartFixture();f.quotes[0].ti=ti;const r=await executeShsmart('shsmart.quotes',{symbols:['SHB']},opts(f));assert.equal(r.results[0].data.freshness.classification,expected);if(ti===null)assert.equal(r.results[0].data.freshness.recordAsOf,null);
 }
 const f=shsmartFixture();delete f.quotes[0].ti;delete f.quotes[0].c;const r=await executeShsmart('shsmart.quotes',{symbols:['SHB']},opts(f));assert.equal(r.results[0].data.quote.lastPrice,null);assert.equal(r.results[0].data.freshness.recordAsOf,null);
});

test('SHS-PARTIAL preserves available symbols and context failures; unknown type never falls back',async()=>{
 const r=await executeShsmart('shsmart.quotes',{symbols:['SHB','MISSING','VN30']},opts());assert.equal(r.status,'partial');assert.deepEqual(r.coverage.missingKeys,['MISSING','VN30']);assert.equal(r.results[0].data.symbol,'SHB');assert.equal(r.results[1].error.code,'UNKNOWN_INSTRUMENT');assert.equal(r.results[2].error.code,'UNSUPPORTED_INSTRUMENT_TYPE');
 const base=fixtureFetch();const partial=await executeShsmart('shsmart.quotes',{symbols:['SHB']},{now:()=>SHS_NOW,fetchImpl:(url,o)=>url.includes('marketStatus')?new Response('down',{status:503}):base(url,o)});
 assert.equal(partial.status,'partial');assert.equal(partial.results[0].data.marketSession,null);assert.ok(partial.results[0].warnings.includes('MARKET_SESSION_UNAVAILABLE'));
 const f=shsmartFixture();f.quotes=[];const absent=await executeShsmart('shsmart.quotes',{symbols:['SHB']},opts(f));assert.equal(absent.status,'unavailable');assert.equal(absent.results[0].error.code,'SYMBOL_NOT_RETURNED');
 const failed=await executeShsmart('shsmart.quotes',{symbols:['SHB']},{fetchImpl:async()=>new Response('down',{status:503})});assert.equal(failed.status,'unavailable');assert.equal(toolResult(failed).isError,true);
});

test('SHS-DERIVATIVES resolve dynamic raw codes including V100 alias and aligned basis',async()=>{
 for(const underlying of ['VN30','VN100']){
  const r=await executeShsmart('shsmart.derivatives',{underlying,expiry:'1M'},opts());assert.equal(r.status,'ok');const d=r.results[0].data;assert.match(d.symbol,/^41TEST/);assert.equal(d.contract.underlying,underlying);assert.equal(d.contract.basisPoints,5);assert.equal(d.units.price,'index points');assert.equal(d.units.volume,'contracts');assert.equal(d.openInterest,2000);
 }
 const exact=await executeShsmart('shsmart.derivatives',{symbol:'41TEST0'},opts());assert.equal(exact.results[0].data.symbol,'41TEST0');
 const alias=await executeShsmart('shsmart.derivatives',{symbol:'VN30F1M'},opts());assert.equal(alias.status,'unavailable');
 const missing=await executeShsmart('shsmart.derivatives',{underlying:'VN30',expiry:'2M'},opts());assert.equal(missing.results[0].error.code,'CONTRACT_NOT_FOUND');
 const f=shsmartFixture();f.master.find(r=>r.s==='41TEST0').md='20260901';const expired=await executeShsmart('shsmart.derivatives',{symbol:'41TEST0'},opts(f));assert.equal(expired.results[0].error.code,'EXPIRED_OR_INVALID_CONTRACT');
});

test('SHS-DERIVATIVES basis suppressed for missing, stale or misaligned underlying',async()=>{
 for(const variant of ['missing','stale','skew']){
  const f=shsmartFixture();const u=f.quotes.find(r=>r.s==='VN30');
  if(variant==='missing')f.quotes=f.quotes.filter(r=>r.s!=='VN30');else u.ti=SHS_NOW-(variant==='stale'?120000:45000);
  const r=await executeShsmart('shsmart.derivatives',{underlying:'VN30',expiry:'1M'},opts(f));assert.equal(r.results[0].data.contract.basisPoints,null);assert.equal(r.results[0].data.contract.basisStatus,'unavailable_or_unaligned');
 }
});

test('SHS-SESSION preserves null breadth and distinguishes status timestamp, clock and trading date',async()=>{
 const indices=await executeShsmart('shsmart.indices',{},opts());assert.equal(indices.results.length,4);assert.equal(indices.results[0].data.breadth.unchanged,null);assert.equal(indices.results[0].data.breadth.floor,null);assert.equal(indices.results[0].data.units.price,'index points');
 const sessions=await executeShsmart('shsmart.marketSession',{market:'HNX',type:'DERIVATIVES'},opts());assert.equal(sessions.evidence.length,2);assert.equal(sessions.results.length,1);assert.equal(sessions.results[0].data.statusChangedAt,'2026-10-09T06:10:00.000Z');assert.equal(sessions.context.serverTime,'2026-10-09T07:10:00.000Z');assert.equal(sessions.results[0].data.tradingDate,'2026-10-09');
});

test('SHS-SIZE full 20 symbol batch and oversized book are bounded with explicit depth coverage',async()=>{
 const f=shsmartFixture();f.master=Array.from({length:20},(_,i)=>({...f.master[0],s:'AA'+i}));f.quotes=f.master.map(m=>({...shsmartFixture().quotes[0],s:m.s,bb:Array.from({length:10},(_,i)=>({p:10200-i*50,v:100}))}));
 const r=await executeShsmart('shsmart.quotes',{symbols:f.master.map(m=>m.s)},opts(f));assert.equal(r.status,'ok');assert.equal(r.results.length,20);assert.equal(r.results[0].data.book.truncated,true);assert.equal(r.results[0].data.book.sourceBidLevels,10);assert.equal(r.results[0].data.book.bids.length,3);assert.ok(Buffer.byteLength(JSON.stringify(toolResult(r)))<MAX_RESULT_BYTES);
});

test('SHS-METADATA discover 4 explicit tools and dictionary without changing Fialda baseline',()=>{
 assert.equal(TOOL_COUNT,26);assert.equal(OPERATION_COUNT,63);const all=capabilities();assert.equal(all.operations.filter(o=>o.provider==='fialda').length,59);assert.equal(all.operations.filter(o=>o.provider==='shsmart').length,4);
 for(const d of shsmartDefinitions){assert.equal(capabilities(d.name).operations.length,1);const value=dictionary({operation:d.operation});assert.equal(value.provider,'shsmart');assert.ok(value.mapping['ti']);assert.ok(value.tests.includes('SHS-TRANSPORT'));assert.ok(Buffer.byteLength(JSON.stringify(toolResult(value)))<MAX_RESULT_BYTES);}
});
