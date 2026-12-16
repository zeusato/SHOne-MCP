import {z} from 'zod';
import {DataError} from './errors.mjs';
const num=z.number().finite().nullable();
const str=z.string().nullable();
const json=z.json();
const obj=shape=>z.object(shape).catchall(json);
const optionalNumbers=names=>Object.fromEntries(names.split(' ').filter(Boolean).map(k=>[k,num.optional()]));
const optionalStrings=names=>Object.fromEntries(names.split(' ').filter(Boolean).map(k=>[k,str.optional()]));
const row=(shape)=>obj(shape);
const list=s=>z.union([z.array(s),obj({items:z.array(s),totalCount:z.number().int().nonnegative().optional()})]);
const time=z.string().min(1).refine(v=>Number.isFinite(Date.parse(v)),'Invalid upstream timestamp');
const year=z.number().int().min(1900).max(2200);
const quarter=z.number().int().min(1).max(5);
const periodRow=row({year,quarter});
const chart=row({dateTime:time,value:num});
const candle=row({tradingDate:time,...optionalNumbers('open high low close volume')});
const history=row({tradingTime:time,...optionalNumbers('open high low close avgPrice adjClose change changePercent totalVolume totalDealVolume ptVol rS1M rS3M rS6M rS52W oi')});
const active=row({tradingTime:time,...optionalNumbers('lastPrice buyVol buyValue sellVol sellValue buyVolAvg buyValueAvg sellVolAvg sellValueAvg buyVolAvg_Top10 buyValueAvg_Top10 sellVolAvg_Top10 sellValueAvg_Top10 buyPriceAvg buyPriceAvg_Top10 sellPriceAvg sellPriceAvg_Top10 buyVolRatio buyValueRatio buySellVolAvgRatio buySellVolAvgTop10Ratio buySellValueAvgRatio buySellValueAvgTop10Ratio totalDealVolume')});
const flow=obj({tradingVolumeChart:z.array(chart),tradingValueChart:z.array(chart)});
const event=row({id:z.union([z.string().min(1),z.number().int()]),eventName:z.string().min(1),...optionalStrings('symbol recordDate exrightDate issuedDate startDate endDate listingDate'),...optionalNumbers('eventTypeId dividendYear eventRatio eventValue shareBeforeTrade shareRegister shareAcquire shareAfterTrade ownershipBeforeTrade ownershipAfterTrade price')});
const news=row({id:z.union([z.string().min(1),z.number().int()]),title:z.string().min(1),...optionalStrings('shortContent source sourceLink publishedTime fullContent content'),symbols:z.union([str,z.array(z.string())]).optional()});
const ma=obj(optionalNumbers('mA10 mA20 mA50 mA100 mA150 mA200')).refine(v=>Object.keys(v).some(k=>/^mA(?:10|20|50|100|150|200)$/.test(k)));
const rating=obj({totalPoint:num.optional(),point_Description:str.optional(),t0_Value:num.optional(),signalNote:str.optional()}).refine(v=>['totalPoint','point_Description','t0_Value','signalNote'].some(k=>Object.hasOwn(v,k)));
const technical=obj({ratings:z.record(z.string(),rating),ratingOverviews:z.record(z.string(),rating).optional(),creationTime:str.optional()});
const symbolTechnical=z.record(z.string(),technical).refine(v=>Object.keys(v).length>0);
const tradeTable=obj({fields:z.array(z.string()).min(1),data:z.array(z.array(z.union([z.string(),z.number(),z.null()])))})
  .refine(v=>['TradingTime','LastPrice','LastVol','Side'].every(k=>v.fields.includes(k))&&v.data.every(r=>r.length===v.fields.length));
const meaningful=keys=>obj({}).refine(v=>keys.some(k=>Object.hasOwn(v,k)));
const grossFlow=obj({totalForeignerBuyVol:num,totalForeignerSellVol:num,totalForeignerBuyValue:num,totalForeignerSellValue:num,totalVolume:num.optional(),totalValue:num.optional()});
const interested=z.array(z.string().regex(/^[A-Z0-9]{2,12}$/));
const ranked=list(row({symbol:z.string(),...optionalNumbers('percent5D percent10D percent20D percent50D eps_TTM pe rS52W growth_MRQ growth_TTM')}));
export const rawSchemas={
  'market.indexForeignOverview':obj({totalForeignerBuyVol:num,totalForeignerSellVol:num,totalForeignerBuyValue:num,totalForeignerSellValue:num,totalVolume:num,totalValue:num}),
  'market.indexForeignChart':flow,
  'market.securityChart':list(chart),
  'market.rotationHistory':list(row({tradingTime:time,close:num})),
  'market.basket':z.array(z.string().regex(/^[A-Z0-9]{3}$/)).length(30).refine(rows=>new Set(rows).size===rows.length),
  'market.breadth':list(row({tradingTime:time,up:num,down:num,ref:num})),
  'market.cashFlow':obj({up:num,down:num,ref:num,...optionalNumbers('up_Vol down_Vol ref_Vol buy buy_Vol sell sell_Vol bs bS_Vol'),creationTime:str.optional()}),
  'market.influence':obj({top10PositiveStocks:z.array(row({symbol:z.string(),affectValue:num,affectPercent:num.optional()})),top10NegativeStocks:z.array(row({symbol:z.string(),affectValue:num,affectPercent:num.optional()})),...optionalNumbers('increase increasePercent decrease decreasePercent overallChange overallChangePercent')}),
  'market.sectors':list(row({icbCode:z.string(),icbName:z.string(),...optionalNumbers('changePercent1D changePercent1W changePercent1M changePercent3M changePercent6M changePercent1Y changePercentYTD marketCap pe pb')})),
  'market.news':list(news),'market.newsDetail':news,
  'market.events':list(event),'market.eventDetail':event,
  'market.derivativeChart':list(candle),'market.derivativeChart:underlying':list(chart),
  'market.intradayMatches':tradeTable,'market.derivativeTrades':tradeTable,
  'market.activeTrading':list(active),'market.derivativeActiveTrading':list(active),
  'market.foreignChart':flow,
  'market.foreignOverview':z.union([grossFlow,flow]),
  'market.maData':ma,'market.derivativeTechnical':symbolTechnical,
  'market.liquidity':list(candle),'market.liquidityHistory':list(candle),'market.liquidityDaily':z.union([list(history),list(candle)]),
  'market.tradingSpeed':list(row({tradingTime:time,tradingSpeed:num,tradingSpeedAvg:num.optional()})),
  'market.heatmap':z.record(z.string(),obj({item1:num,item2:z.array(row({text:z.string(),value:num}))})).refine(v=>Object.keys(v).length>0),
  'market.topStocks':z.union([ranked,interested]),
  'market.foreignTop':list(row({symbol:z.string(),...optionalNumbers('value_1D value_1W value_1M value_3M value_6M value_YTD value_1Y')})),
  'market.indexChart':list(chart),'market.worldChart':list(chart),
  'market.world':z.record(z.string(),row({symbol:z.string(),name:z.string(),...optionalNumbers('lastPrice prevClosePrice priceChange priceChangePercent openPrice highPrice lowPrice closePrice totalVolume'),tradingTime:str.optional()})).refine(v=>Object.keys(v).length>0),
  'macro.series':list(row({date:z.string().min(1),...optionalNumbers('value gdpHienHanh gdpThucGrowth gdpHienHanhGrowth nhapKhau xuatKhau tinDung huyDong cungTienM2 tangTruongHuyDongYoY tangTruongTinDungYoY tangTruongCungTienM2YoY fdiDangKy fdiThucHien fdiDangKyGrowthYoY fdiThucHienGrowthYoY')})),
  'stock.profile':obj({symbol:z.string().min(1),...optionalStrings('companyName organName name exchange exchangeCode listedDate foundingDate aboutCompany about description businessLine website address icbCode'),...optionalNumbers('sharesOutstanding listingVolume charterCapital freeFloat initialPrice firstDayPrice numberOfEmployees numberOfBranches numberOfSubCompanies initialVolume')}),
  'stock.financialSnapshot':z.record(z.string(),meaningful(['symbol','year','quarter','price','eps_TTM','creationTime','fsCreationTime','marketcap'])).refine(v=>Object.keys(v).length>0),
  'stock.chart':list(chart),'stock.tradingFlow':list(active),'stock.liquidity':list(candle),'stock.liquidityHistory':list(candle),'stock.foreignFlow':flow,
  'stock.proprietaryFlow':obj({summary:obj(optionalNumbers('khopLenh_Rong_Value khopLenh_Rong_Vol thoaThuan_Rong_Value thoaThuan_Rong_Vol')),chartData:z.array(row({tradingTime:time,...optionalNumbers('value vol')}))}),
  'stock.history':list(history),'stock.financialHighlights':list(row({year,quarter:z.number().int().min(0).max(5)})),
  'stock.growth':obj({revenues:z.array(row({year,quarter,value:num,percent:num})),profits:z.array(row({year,quarter,value:num,percent:num})),epSs:z.array(row({year,quarter,value:num,percent:num}))}),
  'stock.technical':symbolTechnical,
  'stock.pivots':z.record(z.string(),z.record(z.string(),obj({p:num,...optionalNumbers('s1 s2 s3 s4 r1 r2 r3 r4')}))).refine(v=>Object.keys(v).some(k=>['1d','1w'].includes(k))),
  'stock.holders':list(row({name:z.string(),...optionalNumbers('ownership shares'),symbol:str.optional()})),
  'stock.holderDeals':list(row({year,...optionalNumbers('shareRegister_Buy shareAcquire_Buy shareRegister_Sell shareAcquire_Sell')})),
  'stock.events':list(event),'stock.dividends':list(event),
  'stock.leadership':list(row({name:z.string(),...optionalStrings('position'),...optionalNumbers('age ownership shares')})),
  'stock.subCompanies':list(row({name:z.string(),...optionalNumbers('ownership shares charterCapital')})),
  'stock.ownership':obj(optionalNumbers('govermentOwnership_Volume govermentOwnership_Ratio foreignmentOwnership_Volume foreignmentOwnership_Ratio otherOwnership_Volume otherOwnership_Ratio')).refine(v=>Object.keys(v).some(k=>/Ownership_(Volume|Ratio)$/.test(k))),
  'stock.charterCapitals':list(row({text:z.string(),value:num})),
  'stock.analysisSummary':meaningful(['foreignerTrading_1M_Volume','majorHolderDeal_1M_Volume','dividentYear']),
  'stock.alerts':list(row({id:z.union([z.string(),z.number()]),name:z.string(),symbol:z.string(),content:str.optional(),tradingTime:str.optional()})),
  'stock.ma':ma,'stock.financialStatements':list(periodRow),
  'market.kqkdOverview':obj({item1:z.array(row({symbol:z.string(),year,quarter,hasDigitizing:z.boolean().nullable().optional(),...optionalNumbers('netSale profit eps eps_TTM')})),item2:z.array(news).optional()})
};

export function validateRaw(operation,raw,input,key){
  if(raw===null && ['market.newsDetail','market.eventDetail'].includes(operation))return null;
  if(raw===null && ['market.intradayMatches','market.derivativeTrades'].includes(operation))throw new DataError('UPSTREAM_NO_DATA');
  let schema=rawSchemas[operation+(key==='underlying'?':underlying':'')];
  if(operation==='market.topStocks' && input.preset!=='symbolInterested')schema=ranked;
  if(operation==='market.foreignOverview')schema=(input.period??'1D')==='1D'?flow:grossFlow;
  if(!schema)throw new DataError('UPSTREAM_SCHEMA_CHANGED');
  const result=schema.safeParse(raw);if(!result.success)throw new DataError('UPSTREAM_SCHEMA_CHANGED');
  const value=result.data;
  if(operation==='stock.profile' && value.symbol.toUpperCase()!==input.symbol)throw new DataError('UPSTREAM_SCHEMA_CHANGED');
  if(['stock.technical','market.derivativeTechnical','stock.financialSnapshot'].includes(operation)&&(!Object.hasOwn(value,input.symbol)||Object.keys(value).some(k=>k!==input.symbol)))throw new DataError('UPSTREAM_SCHEMA_CHANGED');
  const rows=Array.isArray(value)?value:value?.items;
  if(operation==='macro.series'){
    const field={gdp:'gdpHienHanh',cpi:'value',trade:'nhapKhau',credit:'tinDung',industrial:'value',fdi:'fdiDangKy',retail:'value',pmi:'value'}[input.metric];
    if(rows.some(r=>!Object.hasOwn(r,field)))throw new DataError('UPSTREAM_SCHEMA_CHANGED');
  }
  if(rows && ['stock.financialStatements','stock.financialHighlights'].includes(operation)){
    const periods=new Set();
    for(const r of rows){
      for(const [k,v] of Object.entries(r))if(/^(?:is|bs)[a-zA-Z]\d/.test(k) && v!==null && typeof v!=='number')throw new DataError('UPSTREAM_SCHEMA_CHANGED');
      if(operation==='stock.financialStatements'&&!Object.keys(r).some(k=>/^(?:is|bs)[a-zA-Z]\d/.test(k)))throw new DataError('UPSTREAM_SCHEMA_CHANGED');
      if(r.symbol && r.symbol!==input.symbol)throw new DataError('UPSTREAM_SCHEMA_CHANGED');
      if(operation==='stock.financialStatements' && (input.time==='year'?r.quarter!==5:r.quarter===5))throw new DataError('UPSTREAM_PERIOD_MISMATCH');
      const period=r.year+':'+r.quarter;if(periods.has(period))throw new DataError('UPSTREAM_DUPLICATE_PERIOD');periods.add(period);
    }
  }
  if(operation==='stock.history'){
    const dates=new Set();for(const r of rows){
      const date=r.tradingTime.slice(0,10);
      if(date<input.fromDate||date>input.toDate)throw new DataError('UPSTREAM_PERIOD_MISMATCH');
      if(dates.has(date))throw new DataError('UPSTREAM_DUPLICATE_PERIOD');dates.add(date);
      if(r.high!=null&&r.low!=null&&r.high<r.low)throw new DataError('UPSTREAM_SCHEMA_CHANGED');
      if([r.open,r.close].some(v=>v!=null&&((r.high!=null&&v>r.high)||(r.low!=null&&v<r.low))))throw new DataError('UPSTREAM_SCHEMA_CHANGED');
    }
  }
  return value;
}
export function rawContract(operation){return z.toJSONSchema(rawSchemas[operation],{unrepresentable:'any'});}
