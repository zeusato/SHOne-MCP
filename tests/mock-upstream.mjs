// Loaded ONLY by scripts/test-http.mjs via --import. Not imported by production.
import {fixtureFetch,shsmartFixture} from './shsmart-fixtures.mjs';
const realFetch=globalThis.fetch;
globalThis.fetch=async function(input,options){
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.hostname==='shsmart.shs.com.vn')return fixtureFetch(shsmartFixture(Date.now()))(url,options);
 if(!['api1f.fialda.vn','v2papi.fialda.com'].includes(url.hostname))return realFetch(input,options);
 if(url.pathname.endsWith('/StockInfo/GetCompanyProfile'))return Response.json({success:true,result:{symbol:'FPT',companyName:'Synthetic company',exchange:'HSX'}});
 if(url.pathname.endsWith('/StockInfo/GetHistoricalData'))return Response.json({success:true,result:[{tradingTime:'2026-10-08',close:100,changePercent:0.01,totalDealVolume:10,totalVolume:12,ptVol:2}]});
 throw Error('Unexpected Fialda request during synthetic HTTP test');
};
