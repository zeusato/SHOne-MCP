import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inputSchemas,parseInput} from '../src/inputs.mjs';
import {buildRequests} from '../src/requests.mjs';
import {validateRaw} from '../src/raw.mjs';
import {normalize} from '../src/normalize.mjs';
import {executeOperations,envelopeSchema,toolResult,MAX_RESULT_BYTES} from '../src/service.mjs';
import {authorizeRequest} from '../src/security.mjs';
import {boundedBody} from '../src/http.mjs';
import {sampleFor} from './samples.mjs';
const vectors=JSON.parse(fs.readFileSync(new URL('./request-vectors.json',import.meta.url),'utf8'));
import dashboard from '../src/config/dashboard.json' with {type:'json'};
const routes=JSON.parse(fs.readFileSync(new URL('../src/config/routes.json',import.meta.url),'utf8'));
for(const operation of Object.keys(inputSchemas)){
 test('REQ-'+operation,()=>{
  const cases=vectors.filter(v=>v.operation===operation);assert.ok(cases.length);
  for(const v of cases){const plan=buildRequests(operation,v.input);for(const r of plan.requests){assert.ok(dashboard.includes(r.path));assert.equal(new URL(r.url).origin,'https://api1f.fialda.vn');assert.ok(routes[r.method].includes(r.path));}assert.throws(()=>buildRequests(operation,{...v.input,arbitraryUrl:'https://evil.invalid'}));}
 });
 test('RAW-'+operation,()=>{
  const v=vectors.find(v=>v.operation===operation);const raw=sampleFor(operation,v.input);assert.doesNotThrow(()=>validateRaw(operation,raw,v.input));
  assert.throws(()=>validateRaw(operation,{unexpected:'shape'},v.input));assert.throws(()=>validateRaw(operation,'not data',v.input));
 });
}
test('COVERAGE-59-64 all request branches cover the runtime allowlist',()=>{
 const actual=new Set(vectors.flatMap(v=>buildRequests(v.operation,v.input).requests.map(r=>r.method+' '+r.path)));
 assert.deepEqual([...actual].sort(),Object.entries(routes).flatMap(([m,paths])=>paths.map(p=>m+' '+p)).sort());
 assert.equal(actual.size,64);assert.equal(vectors.length,96);
});
test('STRICT invalid enum/date/unknown keys never silently default',()=>{
 for(const [op,input] of [['macro.series',{metric:'bad'}],['market.indexChart',{indexCode:'bad',period:'1D'}],['stock.history',{symbol:'FPT',fromDate:'2026-02-30',toDate:'2026-03-01'}],['stock.financialStatements',{symbol:'FPT',type:'BalanceSheet',compType:'unknown',time:'quarter'}],['market.topStocks',{preset:'growth',growthMetric:'bad'}]])assert.throws(()=>parseInput(op,input));
});
test('SEMANTICS raw numeric type, duplicate day, wrong period/company',()=>{
 const input={symbol:'FPT',fromDate:'2026-10-01',toDate:'2026-10-08'};const r=sampleFor('stock.history');
 assert.throws(()=>validateRaw('stock.history',[{...r[0],close:true}],input));
 assert.throws(()=>validateRaw('stock.history',[...r,...r],input));
 assert.throws(()=>validateRaw('stock.history',[{...r[0],tradingTime:'2026-09-30'}],input));
 assert.throws(()=>validateRaw('stock.profile',{symbol:'ABC'},input));
 assert.throws(()=>validateRaw('stock.financialStatements',[{year:2026,quarter:5,isA1:10}],{symbol:'FPT',time:'quarter'}));
});
test('SEMANTICS preserve null, financial annual kind, technical keyed object and top growth',()=>{
 const r=normalize('stock.holderDeals',sampleFor('stock.holderDeals'),{}).data[0];assert.equal(r.registerNet,null);assert.equal(r.acquireNet,15);
 assert.equal(normalize('stock.profile',sampleFor('stock.profile'),{}).data.listedDate,null);
 assert.equal(normalize('stock.financialStatements',[{year:2025,quarter:5,isA1:null}],{time:'year'}).data[0].reportKind,'annual');
 assert.equal(normalize('market.derivativeTechnical',sampleFor('market.derivativeTechnical'),{symbol:'VN30F1M'}).data.ratings.RSI14_Daily.t0_Value,42);
 assert.equal(normalize('market.topStocks',sampleFor('market.topStocks'),{}).data[0].growth_TTM,0.2);
});
test('SEMANTICS source industry levels are filtered without adding parent and child',()=>{
 assert.deepEqual(normalize('market.sectors',sampleFor('market.sectors'),{level:'1'}).data.map(r=>r.icbCode),['1000']);
});
test('SERVICE validates whole plan and budget before network',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return Response.json({result:{symbol:'FPT'}});};
 await assert.rejects(executeOperations([{operation:'stock.profile',input:{symbol:'FPT'}},{operation:'macro.series',input:{metric:'bad'}}],{fetchImpl}));assert.equal(calls,0);
 await assert.rejects(executeOperations(Array.from({length:5},()=>({operation:'market.derivativeChart',input:{symbol:'VN30F1M',underlying:'VN30',period:'1D',date:'2026-10-08'}})),{fetchImpl}));assert.equal(calls,0);
});
test('SERVICE partial errors and max three upstream requests preserve successful sections',async()=>{
 let active=0,max=0;
 const result=await executeOperations(Array.from({length:6},(_,i)=>({operation:'stock.profile',input:{symbol:i===3?'BAD':'FPT'}})),{fetchImpl:async url=>{
  active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,10));active--;
  return new URL(url).searchParams.get('symbol')==='BAD'?new Response('secret upstream',{status:503}):Response.json({result:sampleFor('stock.profile')});
 }});
 assert.equal(max,3);assert.equal(result.status,'partial');assert.equal(result.results.filter(r=>r.error).length,1);assert.ok(!JSON.stringify(result).includes('secret upstream'));envelopeSchema.parse(result);
});
test('SERVICE output window advertises continuation and actual MCP byte cap',async()=>{
 const rows=Array.from({length:30},(_,i)=>({name:'Synthetic '+i,description:'x'.repeat(12000)}));
 const first=await executeOperations([{operation:'stock.leadership',input:{symbol:'FPT'}}],{fetchImpl:async()=>Response.json({result:rows})});
 assert.ok(first.results[0].coverage.truncated);const offset=first.results[0].coverage.nextOutputOffset;assert.ok(offset>0&&offset<30);
 const next=await executeOperations([{operation:'stock.leadership',input:{symbol:'FPT'},outputOffset:offset}],{fetchImpl:async()=>Response.json({result:rows})});assert.equal(next.results[0].data[0].name,'Synthetic '+offset);
});

test('FIN-ORDER reports newest first before row cap; annual remains distinct; source immutable',()=>{
 const source=[{year:2025,quarter:4},{year:2026,quarter:1},{year:2025,quarter:5},{year:2026,quarter:2}];
 const before=JSON.stringify(source);
 const r=normalize('stock.financialHighlights',source,{});
 assert.deepEqual(r.data.map(x=>[x.year,x.quarter,x.reportKind]),[[2026,2,'quarterly'],[2026,1,'quarterly'],[2025,5,'annual'],[2025,4,'quarterly']]);
 assert.equal(JSON.stringify(source),before);
 const long=Array.from({length:1005},(_,i)=>({year:1900+Math.floor(i/5),quarter:1+i%5}));
 const capped=normalize('stock.financialHighlights',long,{});
 assert.equal(capped.data[0].year,2100);assert.equal(capped.data[0].quarter,5);assert.equal(capped.data.length,1000);assert.equal(capped.coverage.upstreamCount,1005);assert.equal(capped.coverage.truncated,true);
});

for(const operation of ['stock.financialHighlights','stock.financialStatements'])test('FIN-WINDOW-'+operation,async()=>{
 const input={symbol:'FPT',...(operation==='stock.financialStatements'?{type:'IncomeStatement',compType:'General',time:'quarter'}:{})};
 const rows=Array.from({length:44},(_,i)=>({year:2016+Math.floor(i/4),quarter:1+i%4,isA1:null,description:'x'.repeat(6000)}));
 const call={operation,input},fetchImpl=async()=>Response.json({result:rows});
 let offset=0;const seen=[];
 do{
  const envelope=await executeOperations([{...call,outputOffset:offset},call],{fetchImpl});
  assert.ok(Buffer.byteLength(JSON.stringify(toolResult(envelope)))<=MAX_RESULT_BYTES);
  const r=envelope.results[0];assert.equal(r.status,'ok');
  assert.deepEqual(r.evidence.period.periods,r.data.map(({year,quarter,reportKind})=>({year,quarter,reportKind})));
  assert.deepEqual(r.evidence.period.latestAvailablePeriod,{year:2026,quarter:4,reportKind:'quarterly'});
  if(offset===0){assert.equal(r.data[0].year,2026);assert.equal(r.data[0].quarter,4);assert.ok(r.coverage.nextOutputOffset>0);}
  seen.push(...r.data.map(r=>r.year+'Q'+r.quarter));
  offset=r.coverage.nextOutputOffset;
 }while(offset!==null);
 assert.deepEqual(seen,rows.slice().reverse().map(r=>r.year+'Q'+r.quarter));
 const empty=await executeOperations([{...call,outputOffset:rows.length}],{fetchImpl});
 assert.equal(empty.results[0].status,'empty');assert.deepEqual(empty.results[0].evidence.period.periods,[]);
});

test('QUALITY-CAPITAL-SNAPSHOT warns about source labels without overwriting values or inventing quote dates',()=>{
 const snapshot={FPT:{symbol:'FPT',year:2026,quarter:2,price:13,charterCapital:75000,creationTime:'2026-10-09T00:00:00'}};
 const r=normalize('stock.financialSnapshot',snapshot,{symbol:'FPT'});
 assert.equal(r.data.charterCapital,75000);assert.equal(r.data.price,13);assert.equal(r.period.priceAsOf,null);
 assert.equal(r.period.year,2026);assert.ok(r.warnings.includes('UPSTREAM_CAPITAL_LABEL_AMBIGUOUS'));assert.ok(r.fieldNotes.price.includes('not quote timestamps'));
 assert.ok(normalize('stock.charterCapitals',[{text:'2/2026',value:75000}],{}).fieldNotes.value.includes('equity'));
 assert.equal(normalize('stock.profile',{symbol:'FPT',charterCapital:53000},{}).data.charterCapital,53000);
});

test('QUALITY-PIVOTS preserves negative and null levels while flagging unknown as-of',()=>{
 const raw={'1d':{Traditional:{p:11,s1:null}},'1w':{Traditional:{p:14,s3:-2}}};
 const r=normalize('stock.pivots',validateRaw('stock.pivots',raw,{symbol:'FPT'}),{});
 assert.deepEqual(r.data,raw);assert.equal(r.period.asOf,null);
 assert.ok(r.warnings.includes('PIVOT_ASOF_AND_PRICE_BASIS_UNVERIFIED'));assert.ok(r.warnings.includes('NEGATIVE_PIVOT_LEVEL_NOT_ACTIONABLE_PRICE'));assert.ok(r.fieldNotes['1w.Traditional.s3']);
});

test('QUALITY-ADJCLOSE unverified is not unadjusted; scaled ratio and null are preserved',()=>{
 const r=normalize('stock.history',[{tradingTime:'2026-04-02',close:15,adjClose:14.8},{tradingTime:'2026-04-03',close:15,adjClose:null}],{});
 assert.equal(r.data[0].adjClose,14800);assert.equal(r.data[0].close,15000);assert.equal(r.data[1].adjClose,null);
 assert.ok(r.warnings.includes('ADJCLOSE_ADJUSTMENT_UNVERIFIED'));assert.ok(r.fieldNotes.adjClose.includes('not that the series is unadjusted'));
});
test('AUTH public none mode is deliberate; invalid configuration fails closed',()=>{
 assert.equal(authorizeRequest(new Request('https://example.com'),{MCP_AUTH_MODE:'none'}),null);
 assert.equal(authorizeRequest(new Request('https://example.com'),{MCP_AUTH_MODE:'bad'}).status,503);
 assert.equal(authorizeRequest(new Request('https://example.com',{headers:{origin:'https://evil.invalid'}}),{MCP_AUTH_MODE:'none'}).status,403);
});
test('HTTP chunked body is bounded without trusting Content-Length',async()=>{
 const req=new Request('https://example.com',{method:'POST',body:new ReadableStream({start(c){c.enqueue(new Uint8Array(20));c.close();}}),duplex:'half'});
 await assert.rejects(boundedBody(req,{maxBytes:10}),e=>e instanceof Response&&e.status===413);
});
