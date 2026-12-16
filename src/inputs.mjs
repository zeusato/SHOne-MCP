import { z } from 'zod';
import { DataError } from './errors.mjs';

export const symbol = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,12}$/);
export const alias = z.enum(['VN30F1M','VN30F2M','VN30F1Q','VN30F2Q','VN100F1M','VN100F2M','VN100F1Q','VN100F2Q']);
export const index = z.enum(['VNINDEX','VN30','VN100','VNXALLSHARE','HNXINDEX','UPINDEX','UPCOMINDEX']);
export const period = z.enum(['1D','1W','1M','3M','6M','1Y','MAX','YTD']);
export const day = z.iso.date();
export const todayVN = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const object = z.strictObject;
const sym = {symbol};
const idx = {indexCode:index};
const id = z.string().regex(/^\d{1,15}$/);
const page = z.number().int().min(1).max(100).default(1);
const exchanges = z.array(z.enum(['HSX','HNX','UPCOM'])).min(1).max(3).refine(v=>new Set(v).size===v.length,'Duplicate exchange').default(['HSX']);
const foreignSort = z.string().regex(/^(NetBuying|NetSale)_(Vol|Value)_(1D|1W|1M|3M|6M|YTD|1Y)$/);
const sessions = z.enum(['10','20','50','100','150','200']).default('10');
export const worldCatalog = {
  indices:['169','14958','166','942611','178','40820','179','28930','37426','27','172','167'],
  futures:['8873','8874','8839','8826','8853','8838','8859','44486','8984','8987'],
  commodities:['8831','68','8836','8830','8918','8834','8849','8833','8910','8917','8911'],
  crypto:['1158819','1099576','1177183','1057391','1061443','1061448','1061453','1062537','1057392','1061445','1061410','1061444'],
  forex:['2214','55','5','57','51','1','6','13','2111','155','58','56','12','9','50','7','49','3','52','47','11','2','42','15','2186','14','53','16','8','4','10','54','48']
};
const topBase={exchanges};
const topVariants = [
  object({...topBase,preset:z.literal('volMutation'),sortByVol:z.enum(['Percent5D','Percent10D','Percent20D','Percent50D']).default('Percent20D'),mutation:z.enum(['110','120','150','200']).default('120'),sortBy:z.enum(['PercentMutation','Vol','CloseUp','CloseDown']).default('Vol')}),
  object({...topBase,preset:z.literal('changePercent'),changeSort:z.enum(['ChangePercent1W','ChangePercent1M','ChangePercent3M','ChangePercent6M','ChangePercentYTD','ChangePercent52W']).default('ChangePercent1W')}),
  object({...topBase,preset:z.literal('rsLine'),isStrong:z.boolean().default(true)}),
  object({...topBase,preset:z.literal('cashDividend')}),
  object({...topBase,preset:z.literal('symbolInterested'),interestSort:z.enum(['1W','1M','3M','6M','YTD','1Y']).default('1W')}),
  object({...topBase,preset:z.literal('foreignTrading'),foreignSort:foreignSort.default('NetBuying_Value_1D')}),
  object({...topBase,preset:z.literal('breakout'),isOverTop:z.boolean().default(true),numberOfSessions:sessions}),
  object({...topBase,preset:z.literal('ma'),isOver:z.boolean().default(true),numberOfSessions:sessions}),
  object({...topBase,preset:z.literal('growth'),growthMetric:z.enum(['NetSale_Growth','Profit_Growth','Eps_Growth','MG_EBIT_Growth','ME_ROE_Growth','ME_ROA_Growth']).default('NetSale_Growth'),growthTime:z.enum(['TTM','MRQ']).default('TTM')})
];
const derivative={symbol:alias,period:z.enum(['1D','1W','1M','3M','6M','1Y']).default('1D'),date:day};
const marketIndex={indexCode:z.enum(['VNINDEX','HNXINDEX','UPCOMINDEX','VN30']),period:derivative.period};
export const inputSchemas = {
  'market.indexForeignOverview':object({...marketIndex}),
  'market.indexForeignChart':object({...marketIndex}),
  'market.securityChart':object({symbol,period:z.enum(['1D','1W','1M','1Y','MAX']).default('1D')}),
  'market.rotationHistory':object({symbol:z.enum(['VNINDEX','0001','1000','2000','3000','4000','5000','6000','7000','8000','9000'])}),
  'market.basket':object({basket:z.literal('VN30')}),
  'market.breadth':object(idx),'market.cashFlow':object(idx),'market.influence':object(idx),
  'market.sectors':object({level:z.enum(['1','2']).optional()}),
  'market.news':object({symbol:symbol.optional(),page,pageSize:z.number().int().min(1).max(30).default(12)}),
  'market.newsDetail':object({id}),
  'market.events':object({symbol:symbol.optional(),page,pageSize:z.number().int().min(1).max(100).default(30),eventType:z.number().int().min(1).max(100).optional(),conditionCol:z.enum(['recordDate','exrightDate','issuedDate','startDate','endDate']).default('exrightDate'),fromDate:day,toDate:day}),
  'market.eventDetail':object({id}),
  'market.derivativeChart':object({...derivative,underlying:z.enum(['VN30','VN100'])}),
  'market.intradayMatches':object({symbol:alias,date:day,offset:z.number().int().min(0).max(10000).default(0)}),
  'market.derivativeTrades':object({symbol:alias,date:day,offset:z.number().int().min(0).max(10000).default(0)}),
  'market.activeTrading':object(derivative),'market.derivativeActiveTrading':object(derivative),
  'market.foreignChart':object({symbol:alias,period:derivative.period}),'market.foreignOverview':object({symbol:alias,period:derivative.period}),
  'market.maData':object({symbol:alias}),'market.derivativeTechnical':object({symbol:alias}),
  'market.liquidity':object(idx),'market.liquidityHistory':object({...idx,date:day}),
  'market.liquidityDaily':object({indexCode:z.union([index,alias])}),
  'market.tradingSpeed':object({...idx,period:z.enum(['1d','1w','1m','6m','1y','ytd']).default('1d')}),
  'market.heatmap':object({market:z.enum(['All','HSX','HNX','UPCOM']).default('All'),metric:z.enum(['MarketCap','MarketCapChange','TotalDealValue','TotalDealVol','NetForeign_Value','NetForeign_Vol','TuDoanh','TuDoanhVol']).default('MarketCap')}),
  'market.topStocks':z.discriminatedUnion('preset',topVariants),
  'market.foreignTop':object({sort:foreignSort.default('NetBuying_Value_1D')}),
  'market.indexChart':object({...idx,period}),
  'market.world':object({category:z.enum(Object.keys(worldCatalog))}),
  'market.worldChart':object({symbolId:z.enum(Object.values(worldCatalog).flat()),period}),
  'macro.series':object({metric:z.enum(['gdp','cpi','trade','credit','industrial','fdi','retail','pmi'])}),
  'stock.chart':object({...sym,period}),
  'stock.tradingFlow':object({...sym,date:day}),'stock.liquidity':object({...sym,date:day}),'stock.liquidityHistory':object({...sym,date:day}),
  'stock.foreignFlow':object({...sym,period:z.enum(['1D','1W','1M','3M','6M','1Y']).default('1D')}),
  'stock.proprietaryFlow':object({...sym,period:z.enum(['1W','1M','6M','1Y','YTD'])}),
  'stock.history':object({...sym,fromDate:day,toDate:day,pageSize:z.number().int().min(20).max(1000).default(400)}),
  'stock.financialStatements':object({...sym,type:z.enum(['IncomeStatement','BalanceSheet']),compType:z.enum(['General','Bank','Security','Insurance']),time:z.enum(['quarter','year'])}),
  'market.kqkdOverview':object({exchanges:exchanges.default(['HSX','HNX','UPCOM'])})
};
for(const name of ['profile','financialSnapshot','financialHighlights','growth','technical','pivots','holders','holderDeals','events','dividends','leadership','subCompanies','ownership','charterCapitals','analysisSummary','alerts','ma'])inputSchemas['stock.'+name]=object(sym);

export function parseInput(operation, input) {
  if(!Object.hasOwn(inputSchemas,operation))throw new DataError('UNSUPPORTED_OPERATION');
  const result=inputSchemas[operation].safeParse(input);
  if(!result.success)throw new DataError('INVALID_ARGUMENT');
  const value=result.data;
  if(value.fromDate && (value.fromDate>value.toDate || Date.parse(value.toDate)-Date.parse(value.fromDate)>366*86400000))throw new DataError('INVALID_DATE_RANGE');
  if(operation!=='market.events' && ((value.date && value.date>todayVN()) || (value.toDate && value.toDate>todayVN())))throw new DataError('INVALID_DATE_RANGE');
  if(operation==='market.derivativeChart'&&!value.symbol.startsWith(value.underlying+'F'))throw new DataError('INVALID_ARGUMENT');
  return value;
}
