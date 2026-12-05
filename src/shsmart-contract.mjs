import {z} from 'zod';
import {symbol} from './inputs.mjs';
const obj=z.strictObject;
const n=z.number().finite().nullable();
const unique=s=>s.refine(v=>new Set(v).size===v.length,'Duplicate values');
const age={maxAgeSeconds:z.number().int().min(5).max(3600).default(60)};
export const shsmartInputs={
 'shsmart.quotes':obj({symbols:unique(z.array(symbol).min(1).max(20)),sections:unique(z.array(z.enum(['quote','book','foreign','active'])).min(1).max(4)).default(['quote','book','foreign','active']),lot:z.enum(['regular','odd']).default('regular'),...age}),
 'shsmart.indices':obj({indices:unique(z.array(z.enum(['VN','VN30','HNX','UPCOM'])).min(1).max(4)).default(['VN','VN30','HNX','UPCOM']),...age}),
 'shsmart.derivatives':obj({symbol:symbol.optional(),underlying:z.enum(['VN30','VN100']).optional(),expiry:z.enum(['1M','2M','1Q','2Q','all']).optional(),...age}).refine(v=>v.symbol?!v.underlying&&!v.expiry:!!v.underlying&&!!v.expiry,'Choose symbol OR underlying + expiry'),
 'shsmart.marketSession':obj({market:z.enum(['HOSE','HNX','UPCOM']).optional(),type:z.enum(['EQUITY','DERIVATIVES']).optional()}).refine(v=>v.type!=='DERIVATIVES'||!v.market||v.market==='HNX','Derivatives market is HNX')
};
const fields=keys=>Object.fromEntries(keys.split(' ').map(k=>[k,n.optional()]));
const stamp=z.number().int().min(946684800000).max(4102444800000).nullable();
const level=z.object({p:n,v:n});
export const shsmartRaw={
 master:z.array(z.object({s:z.string().min(1).max(100),t:z.string().min(1).max(40),m:z.string().min(1).max(40)})).max(10000),
 instrument:z.object({s:symbol,t:z.string(),m:z.string(),...fields('re ce fl'),b:z.string().nullable().optional(),rc:z.string().nullable().optional(),md:z.string().nullable().optional(),ltd:z.string().nullable().optional(),dts:z.string().regex(/^\d{8}$/).nullable().optional()}),
 quotes:z.array(z.object({s:symbol,ti:stamp.optional(),...fields('c ch r mv o h l a vo va tbo too frBvo frSvo frBva frSva mbo mso oi odC odCh odR odMv odVo odVa'),bb:z.array(level).max(100).nullable().optional(),bo:z.array(level).max(100).nullable().optional(),bbOd:z.array(level).max(100).nullable().optional(),boOd:z.array(level).max(100).nullable().optional(),ss:z.string().max(40).nullable().optional(),ic:z.object(fields('up dw uc ce fl')).nullable().optional()}).refine(v=>['c','bb','bo','ic','odC'].some(k=>Object.hasOwn(v,k)),'Missing quote fields')).max(24),
 sessions:z.array(z.object({market:z.string().min(1).max(20),type:z.string().min(1).max(30),status:z.string().min(1).max(40),time:stamp.optional(),lastTradingDate:stamp.optional(),previousTradingDate:stamp.optional(),lastMarketInit:stamp.optional()})).max(100),
 clock:z.object({timestamp:stamp.refine(v=>v!==null)})
};
export const shsmartRoutes={master:'/media/symbol_static_data_pilot.json',quotes:'/api/v1/market/symbolLatest',sessions:'/api/v1/market/marketStatus',clock:'/api/v1/currentTimestamp'};
const iso=z.iso.datetime().nullable();
const session=obj({market:z.string(),type:z.string(),status:z.string(),statusChangedAt:iso,tradingDate:z.iso.date().nullable(),previousTradingDate:z.iso.date().nullable(),marketInitializedAt:iso});
const freshness=obj({recordAsOf:iso,recordTimestampMs:n,ageMs:n,classification:z.enum(['recent','stale','unknown','clock_skew']),thresholdSeconds:z.number().int(),recordDate:z.iso.date().nullable(),quoteTimestamp: z.null(),bookTimestamp:z.null()});
const q=obj({lastPrice:n,change:n,changePercent:n,lastMatchVolume:n,open:n,high:n,low:n,average:n,totalVolume:n,totalValue:n});
const bookLevel=obj({price:n,volume:n});
const book=obj({bids:z.array(bookLevel).max(3).nullable(),offers:z.array(bookLevel).max(3).nullable(),depthLimit:z.literal(3),sourceBidLevels:z.number().int().nullable(),sourceOfferLevels:z.number().int().nullable(),truncated:z.boolean(),sourceTotalBid:n,sourceTotalOffer:n,totalsScope:z.literal('upstream_scope_unverified')});
const foreign=obj({buyVolume:n,sellVolume:n,netVolume:n,buyValue:n,sellValue:n,netValue:n});
const active=obj({buyVolume:n,sellVolume:n,netVolume:n,scope:z.literal('upstream_cumulative_not_an_interval')});
const breadth=obj({up:n,down:n,unchanged:n,ceiling:n,floor:n});
const underlying=obj({symbol:z.string(),lastPrice:n,freshness});
const contract=obj({underlying:z.string(),sourceAlias:z.string().nullable(),maturityDate:z.iso.date(),underlyingQuote:underlying.nullable(),basisPoints:n,basisTimestampSkewMs:n,basisStatus:z.enum(['calculated','unavailable_or_unaligned'])});
export const shsmartQuoteDto=obj({symbol:z.string(),instrumentType:z.enum(['STOCK','ETF','CW','FUND','INDEX','FUTURES']),market:z.string(),lot:z.enum(['regular','odd']),metadataDate:z.iso.date().nullable(),reference:n,ceiling:n,floor:n,units:obj({price:z.enum(['VND/share','index points']),volume:z.enum(['shares','contracts']),value:z.literal('VND'),changePercent:z.literal('percentage points')}),freshness,marketSession:session.nullable(),sourceSessionCode:z.string().nullable(),quote:q.nullable(),book:book.nullable(),foreign:foreign.nullable(),active:active.nullable(),breadth:breadth.nullable(),openInterest:n,contract:contract.nullable(),missingFields:z.array(z.string())});
const err=obj({code:z.string(),message:z.string(),retryable:z.boolean(),retryAfter:z.string().optional()});
const evidence=obj({key:z.string(),method:z.literal('GET'),path:z.string(),query:z.record(z.string(),z.string()),requestedAt:z.iso.datetime(),fetchedAt:iso,httpStatus:z.number().int().nullable(),status:z.enum(['ok','unavailable']),error:err.nullable()});
export const shsmartOutputSchema=obj({schemaVersion:z.literal('1'),requestId:z.string(),provider:z.literal('shsmart'),transport:z.literal('rest_snapshot'),operation:z.enum(Object.keys(shsmartInputs)),status:z.enum(['ok','partial','empty','unavailable']),requestedAt:z.iso.datetime(),fetchedAt:z.iso.datetime(),results:z.array(obj({key:z.string(),status:z.enum(['ok','unavailable']),data:z.union([shsmartQuoteDto,session]).nullable(),error:err.nullable(),warnings:z.array(z.string())})).max(20),context:obj({serverTime:iso,serverTimeFetchedAt:iso,sessions:z.array(session).max(100)}),coverage:obj({complete:z.literal(false),requestedCount:z.number().int(),returnedCount:z.number().int(),missingKeys:z.array(z.string())}),evidence:z.array(evidence).max(4),warnings:z.array(z.string())});
export const shsmartDefinitions=[
 {name:'get_shsmart_quotes',operation:'shsmart.quotes',description:'Fetch the latest available SHSmart REST snapshot for 1–20 stocks/ETFs/CWs/funds. Choose quote, 3-level book, foreign or active-volume sections; regular or odd lot. All selected sections use one snapshot. Prices are VND/share; never multiply them by 1000. Includes record age and market session; not a realtime guarantee, trade tape or total-return series. Foreign/active fields are unavailable for odd lot.'},
 {name:'get_shsmart_indices',operation:'shsmart.indices',description:'Latest available SHSmart snapshots for VN (VNINDEX), VN30, HNX and UPCOM: index points, volume/value and breadth. Missing breadth stays null. Inspect per-record time and session; the batch is not an atomic market snapshot.'},
 {name:'get_shsmart_derivatives',operation:'shsmart.derivatives',description:'Latest available VN30/VN100 futures snapshots. Supply a current raw contract symbol OR underlying + expiry (1M/2M/1Q/2Q/all). Resolve contracts from the current SHSmart master; no hardcoded aliases. Price in index points, volume/OI in contracts. Includes top 3 book levels and underlying; basis only when both records are recent, same day and within 30 seconds.'},
 {name:'get_shsmart_market_session',operation:'shsmart.marketSession',description:'Read SHSmart market session, trading dates and server clock. Optional market/type filters. Status-change time is not current server time; never infer the session from a stale price tick.'}
].map(d=>({...d,inputSchema:shsmartInputs[d.operation],outputSchema:shsmartOutputSchema}));
export function shsmartDictionary(operation){
 const def=shsmartDefinitions.find(d=>d.operation===operation);
 const keys=operation==='shsmart.marketSession'?['sessions','clock']:['master','sessions','clock','quotes'];
 const liveCases={'shsmart.quotes':['quotes','odd','partial'],'shsmart.indices':['indices'],'shsmart.derivatives':['vn30','vn100'],'shsmart.marketSession':['session']}[operation];
 return {operation,tool:def.name,provider:'shsmart',transport:'rest_snapshot',inputSchema:z.toJSONSchema(def.inputSchema),outputSchema:z.toJSONSchema(shsmartOutputSchema),rawSchemas:Object.fromEntries(Object.entries(shsmartRaw).map(([k,v])=>[k,z.toJSONSchema(v)])),routes:shsmartRoutes,
  requestPlan:keys.map(key=>({key,method:'GET',path:shsmartRoutes[key],query:key==='quotes'?{symbolList:operation==='shsmart.derivatives'?'current master contract symbol(s), plus underlying; comma separated':operation==='shsmart.indices'?'input.indices, comma separated':'input.symbols, comma separated'}:{},body:null})),
  provenance:['Electron Shell b1ff34c8350efb06eedd46e3e24b7a0ca573c07b public snapshot services','SHA PC 8363a1a1bec8b0d11251ff6f6830d6ea4f747306 sBoard docs/normalizer','Anonymous REST observation 2026-10-09; rewritten standalone ESM, no Electron or socket'],
  mapping:{'s/t/m':'symbol/instrumentType/market; type and market from current master','master.re/ce/fl/dts':'reference/ceiling/floor/metadataDate','c/ch/r/mv/o/h/l/a/vo/va':'quote.lastPrice/change/changePercent(r×100)/lastMatchVolume/open/high/low/average/totalVolume/totalValue','bb/bo[].p/v':'regular book price/volume, first 3 levels only','bbOd/boOd[].p/v':'odd-lot book price/volume, never order counts','odC/odCh/odR/odMv/odVo/odVa':'odd quote; OHLC/average unavailable','frBvo/frSvo/frBva/frSva':'foreign buy/sell volume/value; net=buy-sell only if both exist','mbo/mso':'active buy/sell volume; cumulative source scope','tbo/too':'sourceTotalBid/sourceTotalOffer, full-book scope unverified','ic.up/dw/uc/ce/fl':'breadth up/down/unchanged/ceiling/floor','ti':'recordAsOf, not a certified timestamp for every merged field','oi':'openInterest for futures only','master.s/b/rc/md/ltd':'dynamic contract selection, underlying, source alias, maturity','marketStatus.time':'statusChangedAt, not current time','currentTimestamp.timestamp':'context.serverTime; not quote timestamp'},
  unitPolicy:'Stocks/ETF/CW/funds: VND/share and shares. Index/futures: points; futures volume/OI: contracts. Values: VND; source r ratio ×100. Unknown/missing numbers stay null. No adjusted return.',
  limits:{symbols:20,bookDepth:3,maxHttp:4,maxConcurrentHttp:3,rawBytes:2097152,resultBytes:262144,toolTimeoutMs:25000,httpTimeoutMs:10000},
  tests:['SHS-INPUT','SHS-TRANSPORT','SHS-RAW','SHS-QUOTES','SHS-ODD','SHS-FRESHNESS','SHS-PARTIAL','SHS-DERIVATIVES','SHS-SESSION','SHS-SIZE','SHS-METADATA',...liveCases.map(id=>'SHS-LIVE-'+id)],semanticAcceptance:false};
}