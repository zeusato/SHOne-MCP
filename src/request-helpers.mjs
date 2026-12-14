// Selected, strict Fialda port of SHONE 33ae02d; validation precedes every builder.
import {worldCatalog,todayVN} from './inputs.mjs';
const periods={'1D':'today','1W':'oneWeek','1M':'oneMonth','3M':'threeMonths','6M':'sixMonths','1Y':'oneYear',MAX:'allTime',YTD:'YTD'};
export const fialdaIndexCode=i=>i.indexCode==='UPCOMINDEX'?'UPINDEX':i.indexCode;
export const symbol=i=>i.symbol;
export const newsId=i=>i.id;
export const eventId=i=>i.id;
export const newsPage=i=>i.page;
export const newsPageSize=i=>i.pageSize;
export const eventPage=i=>i.page;
export const eventPageSize=i=>i.pageSize;
export const eventType=i=>i.eventType;
export const eventConditionCol=i=>i.conditionCol;
export const eventDateTime=(i,k,_delta,end=false)=>`${i[k]}T${end?'23:59:59':'00:00:00'}+07:00`;
export const derivativeDisplaySymbol=i=>i.symbol;
export const derivativeUnderlying=i=>i.underlying;
export const derivativeOffset=i=>String(i.offset);
export const period=i=>periods[i.period];
export const topExchanges=i=>i.exchanges.join(',');
export const kqkdExchanges=topExchanges;
export const heatmapMarket=i=>i.market;
export const heatmapMetric=i=>({TotalDealValue:'TotalValue',TotalDealVol:'TotalVol'})[i.metric]??i.metric;
export const allowed=(i,key)=>i[key];
export const worldIds=i=>worldCatalog[i.category];
export const worldSymbolId=i=>i.symbolId;
export const isDerivativeCode=s=>/^VN(?:30|100)F(?:1M|2M|1Q|2Q)$/.test(s);
export const isoDate=v=>new Date(v).toISOString();
export const stockMinuteRange=i=>({fromTime:`${i.date}T00:00:00+07:00`,toTime:`${i.date}T23:59:59+07:00`});
export const fialdaLiquidityRange=(i,historical=false)=>({fromDate:`${historical?i.date:todayVN()}T00:00:00+07:00`,toDate:`${historical?i.date:todayVN()}T23:59:59+07:00`});
export function derivativeHistoryRange(i){
  if(i.period==='1D'){const r=stockMinuteRange(i);return {interval:'1m',fromDate:r.fromTime,toDate:r.toTime};}
  const end=new Date(`${i.date}T23:59:59+07:00`).getTime();
  return {interval:'1d',fromDate:new Date(end-({'1W':10,'1M':45,'3M':120,'6M':220,'1Y':400}[i.period])*86400000).toISOString(),toDate:new Date(end).toISOString()};
}
export const derivativeActiveRange=i=>{const r=derivativeHistoryRange(i);return {interval:r.interval,fromTime:r.fromDate,toTime:r.toDate};};
export const derivativeForeignPeriod=i=>i.period==='1D'?'oneDay':period(i);
export function fialdaDerivativeChart(i){return {requests:[
  {key:'future',method:'GET',path:'/Derivative/GetChartData',query:{symbol:i.symbol,...derivativeHistoryRange(i)}},
  {key:'underlying',method:'GET',path:'/Home/GetVNIndexChart',query:{indexCode:i.underlying,chartPedirod:period(i)}}
]};}
// Builder constants are identifiers in the source; accepted enums are owned by inputs.mjs.
export const TRADING_SPEED_PERIODS=null,TOP_PRESETS=null,TOP_CHANGE_SORTS=null,TOP_INTEREST_SORTS=null,TOP_SESSIONS=null,TOP_GROWTH_METRICS=null,TOP_GROWTH_TIMES=null,TOP_MUTATION_PERIODS=null,TOP_MUTATION_LEVELS=null,TOP_MUTATION_SORTS=null,PROPRIETARY_PERIODS=null;
export const FOREIGN_SORT_RE=/^(NetBuying|NetSale)_(Vol|Value)_(1D|1W|1M|3M|6M|YTD|1Y)$/;
