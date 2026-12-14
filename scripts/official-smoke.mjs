import assert from 'node:assert/strict';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
const url=new URL(process.env.MCP_TEST_URL??'http://127.0.0.1:3000/api/mcp');
const mode=process.env.MCP_AUTH_MODE??'none';
const token=process.env.MCP_BEARER_TOKEN;
if(mode==='bearer'&&(!token||token.length<32))throw Error('Bearer smoke requires a test token in the environment.');
const client=new Client({name:'shone-official-client-smoke',version:'1.0.0'},{capabilities:{}});
try{
 if(mode==='bearer'){
  const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(r.status,401);
 }
 await client.connect(new StreamableHTTPClientTransport(url,{requestInit:{headers:mode==='bearer'?{authorization:'Bearer '+token}:{}}}));
 const tools=await client.listTools();assert.equal(tools.tools.length,26);assert.ok(tools.tools.every(t=>t.outputSchema&&t.annotations.readOnlyHint));
 const capabilities=await client.callTool({name:'list_capabilities',arguments:{}});assert.equal(capabilities.structuredContent.data.operations.length,63);
 const dictionary=await client.callTool({name:'get_data_dictionary',arguments:{operation:'stock.history'}});assert.ok(!dictionary.isError);assert.equal(dictionary.structuredContent.data.operation,'stock.history');
 const shsDictionary=await client.callTool({name:'get_data_dictionary',arguments:{operation:'shsmart.quotes'}});assert.ok(!shsDictionary.isError);assert.equal(shsDictionary.structuredContent.provider,'shsmart');
 let rejected=false;try{const r=await client.callTool({name:'get_company_profile',arguments:{symbol:'../../admin'}});rejected=Boolean(r.isError);}catch{rejected=true;}assert.ok(rejected);
 if(process.env.MCP_TEST_SYNTHETIC==='1'||process.env.MCP_TEST_LIVE==='1'){
  const profile=await client.callTool({name:'get_company_profile',arguments:{symbol:'FPT'}});assert.equal(profile.structuredContent?.results[0]?.data?.symbol,'FPT');
  const history=await client.callTool({name:'get_stock_history',arguments:{symbol:'FPT',fromDate:'2026-10-01',toDate:'2026-10-08'}});assert.equal(history.structuredContent?.status,'ok');
  if(process.env.MCP_TEST_SYNTHETIC==='1')assert.equal(history.structuredContent.results[0].data[0].close,100000);
  for(const [name,args] of [['get_shsmart_quotes',{symbols:['SHB']}],['get_shsmart_indices',{}],['get_shsmart_derivatives',{underlying:'VN30',expiry:'1M'}],['get_shsmart_market_session',{}]]){
   const r=await client.callTool({name,arguments:args});assert.equal(r.structuredContent?.status,'ok');assert.equal(r.structuredContent.provider,'shsmart');
  }
 }
 console.log(JSON.stringify({status:'PASS',runtime:process.version,authMode:mode,tools:tools.tools.length,operations:capabilities.structuredContent.data.operations.length,officialClient:true,validDataCalls:process.env.MCP_TEST_SYNTHETIC==='1'?'synthetic':process.env.MCP_TEST_LIVE==='1'?'live':'not requested'}));
}finally{await client.close();}
