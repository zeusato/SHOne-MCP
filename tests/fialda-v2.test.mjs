import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRequests, assertRequest} from '../src/requests.mjs';
import {executeOperations, toolResult, MAX_RESULT_BYTES} from '../src/service.mjs';
import {validateRaw} from '../src/raw.mjs';
import vectors from './request-vectors.json' with {type:'json'};

const fpt={symbol:'FPT'};
const run=async(operation,input,raw,outputOffset=0)=>{
  const r=await executeOperations([{operation,input,outputOffset}],{fetchImpl:async()=>Response.json({success:true,result:raw})});
  assert.ok(Buffer.byteLength(JSON.stringify(toolResult(r)))<=MAX_RESULT_BYTES);
  return r.results[0];
};
test('V2-ROUTES',()=>{
  for(const {operation,input} of vectors)for(const req of buildRequests(operation,input).requests){
    assert.ok(req.url.startsWith('https://api1f.fialda.vn/api/v2/'));
    assert.ok(!req.path.endsWith('V2'));
    assert.throws(()=>assertRequest({...req,url:req.url.replace('api1f.fialda.vn','v2papi.fialda.com')}));
  }
  assert.throws(()=>buildRequests('stock.proprietaryFlow',{...fpt,period:'3M'}));
  assert.equal(buildRequests('stock.proprietaryFlow',{...fpt,period:'YTD'}).requests[0].query.period,'YTD');
});
test('V2-EVENTS',async()=>{
  const [events]=buildRequests('stock.events',fpt).requests;
  assert.equal(events.method,'POST');
  assert.equal(events.path,'/Event/GetBriefEvents');
  assert.deepEqual(events.body.symbols,['FPT']);
  assert.equal(events.body.thiTruong,false);
  assert.equal(events.body.conditionCol,'exrightDate');
  assert.equal(Date.parse(events.body.toDate)-Date.parse(events.body.fromDate),397*86400000-1000);
  const dividends=buildRequests('stock.dividends',fpt).requests;
  assert.deepEqual(dividends.map(r=>r.query.typeId),['13','15']);
  const r=await executeOperations([{operation:'stock.dividends',input:fpt}],{
    fetchImpl:async url=>new URL(url).searchParams.get('typeId')==='15'?new Response(null,{status:500}):Response.json({result:[{id:9,eventName:'Sample'}]})
  });
  assert.equal(r.status,'partial');
  assert.deepEqual(r.results.map(x=>[x.part,x.status]),[['13','ok'],['15','unavailable']]);
});
test('V2-Q0',async()=>{
  const rows=[{year:2026,quarter:0},{year:2025,quarter:5},{year:2026,quarter:3}];
  const r=await run('stock.financialHighlights',fpt,rows);
  assert.deepEqual(r.data.map(x=>x.quarter),[3,5]);
  assert.equal(r.coverage.upstreamCount,3);
  assert.ok(r.warnings.includes('NON_REPORT_QUARTER_ZERO_EXCLUDED'));
  assert.equal((await run('stock.financialHighlights',fpt,rows.slice(0,1))).status,'empty');
  assert.throws(()=>validateRaw('stock.financialHighlights',[{year:2026,quarter:6}],fpt));
  assert.throws(()=>validateRaw('stock.financialStatements',[{...rows[0],isA1:null}],{...fpt,time:'quarter'}));
});
test('V2-INTEREST',async()=>{
  const op='market.topStocks',input={preset:'symbolInterested'};
  assert.deepEqual((await run(op,input,['FPT','SHB'])).data,[{symbol:'FPT'},{symbol:'SHB'}]);
  assert.throws(()=>validateRaw(op,['FPT'],{preset:'growth'}));
  assert.throws(()=>validateRaw(op,['FPT',null],input));
});
test('V2-FILINGS',async()=>{
  const raw={item1:Array.from({length:1153},(_,i)=>({symbol:'S'+i,year:2026,quarter:3,profit:null,titles:'x'.repeat(500)})),item2:[]};
  const seen=[];
  let offset=0;
  do{
    const r=await run('market.kqkdOverview',{},raw,offset);
    assert.equal(r.status,'ok');
    assert.equal(r.coverage.upstreamCount,1153);
    assert.ok(r.data.item1.length<=100);
    assert.equal(r.data.item1[0].profit,null);
    seen.push(...r.data.item1.map(x=>x.symbol));
    offset=r.coverage.nextOutputOffset;
    if(offset!==null)assert.equal(offset,seen.length);
  }while(offset!==null);
  assert.deepEqual(seen,raw.item1.map(x=>x.symbol));
  assert.equal((await run('market.kqkdOverview',{},raw,1153)).status,'empty');
});
test('V2-FOREIGN',async()=>{
  const input={symbol:'VN30F1M',period:'1D'},op='market.foreignOverview';
  const last={dateTime:'2026-12-16T14:30:00+07:00',value:-5};
  const first={dateTime:'2026-12-16T09:20:00+07:00',value:7};
  const r=await run(op,input,{tradingVolumeChart:[last,first],tradingValueChart:[first]});
  assert.equal(r.evidence.path,'/Home/GetForeignerTradingChart');
  assert.equal(r.evidence.query.indexCode,input.symbol);
  assert.equal(r.data.netVol,-5);
  assert.equal(r.data.netValue,7);
  assert.equal(r.evidence.period.volumeAsOf,last.dateTime);
  assert.equal(r.evidence.period.valueAsOf,first.dateTime);
  assert.equal(r.data.totalForeignerBuyVol,null);
  const week=await run(op,{...input,period:'1W'},{totalForeignerBuyVol:12,totalForeignerSellVol:2,totalForeignerBuyValue:null,totalForeignerSellValue:8});
  assert.equal(week.evidence.path,'/Home/GetForeignerTradingMarketOverview');
  assert.equal(week.data.netVol,10);
  assert.equal(week.data.netValue,null);
});
test('V2-INTRADAY',async()=>{
  for(const op of ['market.intradayMatches','market.derivativeTrades']){
    const r=await run(op,{symbol:'VN30F1M',date:'2026-10-08'},null);
    assert.equal(r.error.code,'UPSTREAM_NO_DATA');
    assert.equal(r.data,null);
  }
});
