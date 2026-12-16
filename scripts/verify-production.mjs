// Read-only release check. Both published addresses must work without client overrides.
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import pkg from '../package.json' with { type: 'json' };
import { OPERATION_COUNT, TOOL_COUNT } from '../src/tools.mjs';

if (!process.argv.includes('--live')) throw new Error('Pass --live to check both production URLs');

async function check(host, path = '/api/mcp') {
  const url = new URL('https://' + host + path);
  const response = await fetch(new URL('/api/health', url), {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000)
  });
  assert.equal(response.status, 200, 'health HTTP ' + response.status);
  const health = await response.json();
  assert.equal(health.ready, true);
  assert.equal(health.version, pkg.version);
  const client = new Client({ name: 'shone-release-check', version: pkg.version });
  async function call(name, args = {}) {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError && result.structuredContent, name + ' failed');
    return result.structuredContent;
  }
  try {
    await client.connect(new StreamableHTTPClientTransport(url));
    assert.equal(client.getServerVersion()?.version, pkg.version);
    const { tools } = await client.listTools();
    const names = tools.map(t => t.name).sort();
    assert.equal(new Set(names).size, TOOL_COUNT);
    assert.equal(tools.length, health.tools);
    const operations = (await call('list_capabilities')).data.operations;
    assert.equal(operations.length, OPERATION_COUNT);
    assert.equal(operations.length, health.operations);
    if(host==='sh-one-mcp.vercel.app' && path==='/api/mcp'){
      const profile=await call('get_company_profile',{symbol:'FPT'});
      assert.equal(profile.results[0].data.symbol,'FPT');
      const read=async(name,operation,input,outputOffset=0)=>{
        const result=await call(name,{requests:[{operation,input,outputOffset}]});
        assert.equal(result.status,'ok',operation);
        return result.results[0];
      };
      const highlights=await read('get_financial_data','stock.financialHighlights',{symbol:'FPT'});
      assert.ok(highlights.data.length&&highlights.data.every(r=>r.quarter>=1&&r.quarter<=5));
      const interested=await read('get_top_stocks','market.topStocks',{preset:'symbolInterested',exchanges:['HSX','HNX','UPCOM']});
      assert.ok(interested.data.length&&interested.data.every(x=>x.symbol));
      const filings=await read('get_earnings_overview','market.kqkdOverview',{});
      assert.ok(filings.data.item1.length>0);
      if(filings.coverage.nextOutputOffset!==null){
        const next=await read('get_earnings_overview','market.kqkdOverview',{},filings.coverage.nextOutputOffset);
        assert.equal(next.coverage.outputOffset,filings.coverage.nextOutputOffset);
        assert.ok(next.data.item1.length>0);
      }
    }
    const basket = await call('get_index_constituents', {
      requests: [{ operation: 'market.basket', input: { basket: 'VN30' } }]
    });
    assert.equal(basket.provider, 'fialda');
    assert.equal(basket.status, 'ok');
    const codes = basket.results[0].data;
    assert.equal(codes.length, 30);
    assert.equal(new Set(codes).size, 30);
    const snapshot = await call('get_shsmart_indices', { indices: ['VN'] });
    assert.equal(snapshot.provider, 'shsmart');
    assert.equal(snapshot.status, 'ok');
    assert.ok(snapshot.results.some(r => r.key === 'VN' && r.status === 'ok' && r.data));
    console.log(JSON.stringify({ host, path, version: health.version, tools: tools.length,
      operations: operations.length, VN30: codes.length, VN: snapshot.status }));
    return names;
  } finally {
    await client.close();
  }
}

const results = [];
for (const [host,path] of [['sh-one-mcp.vercel.app','/api/mcp'], ['shone-fialda-mcp.vercel.app','/api/mcp'], ['sh-one-mcp.vercel.app','/']]) {
  try { results.push(await check(host,path)); }
  catch (error) {
    console.error(host, error.message.slice(0, 240));
    process.exitCode = 1;
  }
}
for (const names of results.slice(1)) assert.deepEqual(results[0], names);
