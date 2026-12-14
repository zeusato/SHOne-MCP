import test from 'node:test';
import assert from 'node:assert/strict';
import { assertRequest, buildRequests } from '../src/requests.mjs';
import { executeOperations } from '../src/service.mjs';
import { toolDefinitions } from '../src/tools.mjs';
import { sampleFor } from './samples.mjs';
import vectors from './request-vectors.json' with { type: 'json' };

test('DASH-01 exact origins and new heatmap metrics', () => {
  for (const [metric,name] of [['TotalDealValue','TotalValue'],['TotalDealVol','TotalVol']]) {
    const [r] = buildRequests('market.heatmap',{metric}).requests;
    assert.equal(r.query.propName,name);
    assert.equal(new URL(r.url).hostname,'api1f.fialda.vn');
    assert.throws(()=>assertRequest({...r,url:r.url.replace('api1f.fialda.vn','v2papi.fialda.com')}));
  }
  assert.match(buildRequests('market.foreignOverview',{symbol:'VN30F1M'}).requests[0].url,/v2papi/);
});
test('DASH-02 dashboard tools enforce input, provider and null operands',async()=>{
  const calls=vectors.slice(-5).map(({operation,input})=>({operation,input}));
  for (const call of calls) {
    const tool=toolDefinitions.find(t=>t.operations.includes(call.operation));
    tool.inputSchema.parse({requests:[call]});
    const result=await executeOperations([call],{fetchImpl:async()=>Response.json({success:true,result:sampleFor(call.operation,call.input)})});
    assert.equal(result.status,'ok');
    const row=result.results[0];
    assert.match(row.evidence.sourceEvidence,/api1f/);
    if(call.operation==='market.indexForeignOverview'){assert.equal(row.data.netVol,null);assert.equal(row.data.netValue,10);}
    if(call.operation==='market.rotationHistory')assert.equal(row.data[0].close,101);
  }
  assert.throws(()=>buildRequests('market.rotationHistory',{symbol:'AAA'}));
  assert.throws(()=>buildRequests('market.basket',{basket:'VN100'}));
});
