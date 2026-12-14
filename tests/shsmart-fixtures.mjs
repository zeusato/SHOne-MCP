export const SHS_NOW=Date.parse('2026-10-09T07:10:00Z');
const day=ms=>new Date(ms).toISOString().slice(0,10).replaceAll('-','');
export function shsmartFixture(now=SHS_NOW){
 const master=[...['SHB','FPT'].map(s=>({s,t:'STOCK',m:'HOSE',re:10000,ce:10700,fl:9300,dts:day(now)})),...['VN','VN30','HNX','UPCOM','VN100'].map(s=>({s,t:'INDEX',m:s==='HNX'?'HNX':s==='UPCOM'?'UPCOM':'HOSE',re:1000,dts:day(now)})),...['VN30','VN100'].map((b,i)=>({s:'41TEST'+i,t:'FUTURES',m:'HNX',b,rc:i?'V100F1M':'VN30F1M',md:day(now+30*86400000),re:1000,dts:day(now)}))];
 const quotes=master.map(m=>({s:m.s,ti:now-1000,c:m.t==='STOCK'?10200:m.t==='FUTURES'?1005:1000,ch:200,r:0.02,mv:10,o:10000,h:10300,l:9900,a:10100,vo:1000,va:10200000,bb:[{p:10150,v:200},{p:10100,v:300},{p:10050,v:400}],bo:[{p:10200,v:500}],bbOd:[{p:10150,v:7}],boOd:[{p:10200,v:9}],tbo:900,too:500,frBvo:100,frSvo:null,frBva:1020000,frSva:200000,mbo:600,mso:400,odC:10150,odCh:150,odR:0.015,odMv:3,odVo:30,odVa:304500,ic:m.t==='INDEX'?{up:10,dw:8,uc:null,ce:1}:null,oi:m.t==='FUTURES'?2000:0,ss:''}));
 const sessions=[['HOSE','EQUITY'],['HNX','EQUITY'],['UPCOM','EQUITY'],['HNX','DERIVATIVES']].map(([market,type])=>({market,type,status:'LO',time:now-3600000,lastTradingDate:Date.parse(day(now).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')+'T00:00:00+07:00'),lastMarketInit:now-5*3600000,previousTradingDate:now-86400000}));
 return {master,quotes,sessions,clock:{timestamp:now}};
}
export function fixtureFetch(fixture=shsmartFixture(),onRequest=()=>{}){
 return async(url,options)=>{
  onRequest(url,options);const u=new URL(url);
  if(u.origin!=='https://shsmart.shs.com.vn')throw Error('Unexpected origin');
  if(u.pathname==='/media/symbol_static_data_pilot.json')return Response.json(fixture.master);
  if(u.pathname==='/api/v1/market/symbolLatest')return Response.json(fixture.quotes.filter(r=>u.searchParams.get('symbolList').split(',').includes(r.s)));
  if(u.pathname==='/api/v1/market/marketStatus')return Response.json(fixture.sessions);
  if(u.pathname==='/api/v1/currentTimestamp')return Response.json(fixture.clock);
  throw Error('Unexpected SHSmart route');
 };
}
