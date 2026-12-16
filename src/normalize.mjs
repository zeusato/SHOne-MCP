import {DataError} from './errors.mjs';
const priceKeys=['open','high','low','close','avgPrice','adjClose','change'];
const text=value=>value===null||value===undefined?null:String(value).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const count=value=>value===null?0:Array.isArray(value)?value.length:Array.isArray(value?.items)?value.items.length:1;
export function sanitize(value,state={truncated:false},depth=0){
  if(depth>12)throw new DataError('UPSTREAM_TOO_COMPLEX');
  if(typeof value==='string'){const clean=text(value);if(clean.length>24000)state.truncated=true;return clean.slice(0,24000);}
  if(Array.isArray(value)){if(value.length>1000)state.truncated=true;return value.slice(0,1000).map(v=>sanitize(v,state,depth+1));}
  if(value && typeof value==='object'){
    const entries=Object.entries(value);if(entries.length>500)state.truncated=true;
    return Object.fromEntries(entries.slice(0,500).filter(([key])=>!['__proto__','constructor','prototype'].includes(key)).map(([k,v])=>[k,sanitize(v,state,depth+1)]));
  }
  return value;
}
export function normalize(operation,value,input,key){
  const financialSeries=['stock.financialStatements','stock.financialHighlights'].includes(operation);
  // Prioritize recent reports before either the row cap or the output byte window.
  const reports=financialSeries?(Array.isArray(value)?value:value.items):[];
  const excluded=operation==='stock.financialHighlights'?reports.filter(r=>r.quarter===0):[];
  const earnings=operation==='market.kqkdOverview';
  const ordered=financialSeries?reports.filter(r=>r.quarter!==0).sort((a,b)=>b.year-a.year||b.quarter-a.quarter):earnings?null:value;
  const state={truncated:false};let data=sanitize(ordered,state);const warnings=[];const units={};const transformations=[];const fieldNotes={};
  let rawCount=count(value),totalCount=typeof value?.totalCount==='number'?value.totalCount:null;
  let period=null;
  if(earnings){
    // Window item1 before the generic 1,000-element sanitizer can drop filings.
    rawCount=value.item1.length;
    data={item1:value.item1.map(row=>sanitize(row,state))};
    transformations.push('Window item1 disclosures in source order. Ancillary item2 news excluded.');
  }
  if(operation==='market.topStocks' && input.preset==='symbolInterested' && Array.isArray(data) && typeof data[0]==='string'){
    data=data.map(symbol=>({symbol}));
    transformations.push('Symbol strings mapped to symbol only');
    warnings.push('SYMBOLS_ONLY_NO_QUOTE_FIELDS');
  }
  if(operation==='market.foreignOverview' && key==='netChart'){
    const latest=rows=>rows.reduce((a,b)=>!a||Date.parse(b.dateTime)>Date.parse(a.dateTime)?b:a,null);
    const vol=latest(value.tradingVolumeChart),amount=latest(value.tradingValueChart);
    if(!vol&&!amount)rawCount=0;
    data={totalForeignerBuyVol:null,totalForeignerSellVol:null,totalForeignerBuyValue:null,totalForeignerSellValue:null,
      totalVolume:null,totalValue:null,netVol:vol?.value??null,netValue:amount?.value??null};
    period={requested:'1D',volumeAsOf:vol?.dateTime??null,valueAsOf:amount?.dateTime??null};
    transformations.push('Latest signed chart points independently by dateTime. No summation or gross inference.');
    warnings.push('ONE_DAY_NET_CHART_ONLY_GROSS_UNAVAILABLE');
  }
  if(operation==='market.indexForeignOverview'||(operation==='market.foreignOverview'&&key!=='netChart')){
    for(const k of ['Vol','Value']){
      const buy=data['totalForeignerBuy'+k],sell=data['totalForeignerSell'+k];
      data['net'+k]=buy==null||sell==null?null:buy-sell;
    }
    transformations.push('netVol and netValue = totalForeignerBuy minus totalForeignerSell when both are known');
  }
  if(operation==='market.rotationHistory'){
    data=(Array.isArray(data)?data:data.items).map(r=>({time:r.tradingTime,close:r.close})).sort((a,b)=>a.time.localeCompare(b.time));
    if(new Set(data.map(r=>r.time.slice(0,10))).size!==data.length)throw new DataError('UPSTREAM_DUPLICATE_PERIOD');
    units.close='index points';warnings.push('PAGE_ONE_ONLY','NOT_RRG_COORDINATES');
    period={first:data[0]?.time??null,last:data.at(-1)?.time??null};
    transformations.push('tradingTime -> time, unscaled close, ascending');
  }
  if(operation==='market.heatmap'&&['TotalDealValue','TotalDealVol'].includes(input.metric)){
    units['item2[].value']=input.metric==='TotalDealVol'?'shares':'VND';
    if(!Object.values(data).some(group=>group.item2.some(row=>row.value>0)))warnings.push('NO_POSITIVE_TRADES_VERIFY_SESSION');
  }
  if(operation==='market.breadth'){
    units.up=units.down=units.ref='securities';
    fieldNotes.tradingTime='UTC point timestamp. Display in Asia/Ho_Chi_Minh. Use all three counts from the same latest minute, not a sum or exchange tick.';
  }
  if(operation==='stock.profile'){
    const r=data;
    data={...r,companyName:r.companyName??r.organName??r.name??null,exchange:r.exchange??r.exchangeCode??r.initialExchange??null,about:r.aboutCompany??r.about??r.description??null,foundingDate:r.foundingDate??null,listedDate:r.listedDate??null};
    units.sharesOutstanding='shares';units.listingVolume='shares';units.charterCapital='VND';
  }
  if(operation==='stock.history'){
    const rows=Array.isArray(data)?data:data.items;
    data=rows.map(r=>{
      const out={time:r.tradingTime};for(const p of priceKeys)out[p]=r[p]==null?null:r[p]*1000;
      return {...out,changePercent:r.changePercent==null?null:r.changePercent*100,matchedVolume:r.totalDealVolume??null,totalVolume:r.totalVolume??null,putThroughVolume:r.ptVol??null};
    }).sort((a,b)=>a.time.localeCompare(b.time));
    for(const p of priceKeys)units[p]='VND/share';
    units.changePercent='percentage points';for(const p of ['matchedVolume','totalVolume','putThroughVolume'])units[p]='shares';
    transformations.push('Raw OHLC/adjClose/change ×1000 (historical source contract)','Raw changePercent ×100 (historical source contract)');
    period={requestedFrom:input.fromDate,requestedTo:input.toDate,first:data[0]?.time??null,last:data.at(-1)?.time??null};
    warnings.push('PRICE_SCALE_REQUIRES_SEMANTIC_ACCEPTANCE','ADJCLOSE_ADJUSTMENT_UNVERIFIED','PAGE_ONE_ONLY');
    fieldNotes.adjClose='Source adjusted close, scaled like close. The warning means adjustment methodology is unverified, not that the series is unadjusted. Do not infer total return or a missing rights adjustment from the warning alone.';
  }
  if(['stock.technical','market.derivativeTechnical','stock.financialSnapshot'].includes(operation))data={symbol:input.symbol,...data[input.symbol]};
  if(['market.intradayMatches','market.derivativeTrades'].includes(operation)){
    rawCount=data.data.length;const fields=data.fields;data=data.data.map(values=>Object.fromEntries(fields.map((f,i)=>[f,values[i]])));
    units.LastPrice='index points';units.LastVol='contracts';warnings.push('OFFSET_PAGINATION_NOT_FULL_COVERAGE');
  }
  if(operation==='stock.holderDeals'){
    const rows=Array.isArray(data)?data:data.items;
    data=rows.map(r=>({...r,registerNet:r.shareRegister_Buy==null||r.shareRegister_Sell==null?null:r.shareRegister_Buy-r.shareRegister_Sell,acquireNet:r.shareAcquire_Buy==null||r.shareAcquire_Sell==null?null:r.shareAcquire_Buy-r.shareAcquire_Sell}));
    for(const f of ['shareRegister_Buy','shareRegister_Sell','shareAcquire_Buy','shareAcquire_Sell','registerNet','acquireNet'])units[f]='shares';
    transformations.push('registerNet/acquireNet=buy-sell only when both operands exist');
  }
  if(operation==='market.sectors'){
    if(input.level){const rows=Array.isArray(data)?data:data.items;data=rows.filter(r=>(r.icbCode==='0001'||/^\d000$/.test(r.icbCode)?'1':'2')===input.level);rawCount=data.length;warnings.push('ICB_LEVEL_FROM_SOURCE_CODE_RULE');}
    else warnings.push('MIXED_ICB_LEVELS_DO_NOT_SUM_PARENT_AND_CHILD');
  }
  if(financialSeries){
    if(excluded.length){
      warnings.push('NON_REPORT_QUARTER_ZERO_EXCLUDED');
      transformations.push('Excluded quarter=0 rows: '+excluded.length);
      if(!data.length)rawCount=0;
    }
    data=data.map(r=>({...r,reportKind:r.quarter===5?'annual':'quarterly'}));
    const periods=data.map(r=>({year:r.year,quarter:r.quarter,reportKind:r.reportKind}));
    period={requestedFrequency:input.time??null,sort:'year_desc_quarter_desc',latestAvailablePeriod:periods[0]??null,periods};
    transformations.push('Sort reports by year descending, quarter descending before row/output limits; quarter 5 remains annual');
    warnings.push('FIELD_UNITS_REQUIRE_DICTIONARY_LOOKUP');
  }
  if(operation==='macro.series')warnings.push('MACRO_UNITS_UNVERIFIED_NO_SCALE_CONVERSION');
  if(operation==='stock.financialSnapshot'){
    period={year:data.year??null,quarter:data.quarter??null,reportKind:data.quarter===5?'annual':data.quarter>=1&&data.quarter<=4?'quarterly':null,priceAsOf:null};
    warnings.push('FINANCIAL_PRICE_IS_NOT_CURRENT_QUOTE');
    fieldNotes.price='Financial snapshot price, not a current quote. year/quarter describe the financial report; an exact price date is not certified. creationTime/fsCreationTime are not quote timestamps. Use dated stock.history for a session close.';
    fieldNotes.marketcap='Snapshot valuation; do not describe as current market capitalization or combine with a current price without reconciling dates and units.';
  }
  if(['stock.financialSnapshot','stock.financialHighlights','stock.charterCapitals'].includes(operation)){
    warnings.push('UPSTREAM_CAPITAL_LABEL_AMBIGUOUS');
    fieldNotes[operation==='stock.charterCapitals'?'value':'charterCapital']='Upstream label is not certified as legal charter capital. In the SHB 2026Q2 observation it matches balance-sheet equity (bsA78), while profile.charterCapital differs. Preserve the source value; check profile and the same-period balance sheet. Do not silently rename equity to charter capital.';
  }
  if(operation==='stock.pivots'){
    period={timeframes:Object.keys(data),asOf:null};
    warnings.push('PIVOT_ASOF_AND_PRICE_BASIS_UNVERIFIED');
    fieldNotes.pivots='Upstream pivot values are preserved without local recalculation. No verified session/as-of date, OHLC basis or price adjustment basis: do not label as current support/resistance. Negative formula extensions alone do not prove a calculation error.';
    for(const [timeframe,methods] of Object.entries(data))for(const [method,levels] of Object.entries(methods))for(const [level,value] of Object.entries(levels)){
      if(typeof value==='number'&&value<0){
        if(!warnings.includes('NEGATIVE_PIVOT_LEVEL_NOT_ACTIONABLE_PRICE'))warnings.push('NEGATIVE_PIVOT_LEVEL_NOT_ACTIONABLE_PRICE');
        fieldNotes[`${timeframe}.${method}.${level}`]='Negative upstream formula extension; not an actionable stock price. Kept unchanged for audit, not clamped to zero.';
      }
    }
  }
  if(operation==='stock.dividends')warnings.push('SEPARATE_EVENT_TYPES_13_15_MAY_OVERLAP_CHECK_ENTITLEMENT_BEFORE_SUMMING');
  if(operation==='stock.events')warnings.push('EXRIGHT_DATE_MINUS_365_PLUS_31_DAYS_FIRST_PAGE');
  if(operation==='market.derivativeChart')warnings.push('FUTURE_AND_UNDERLYING_HAVE_SEPARATE_REQUEST_PERIODS_NO_IMPLIED_ALIGNMENT');
  if(operation==='market.kqkdOverview')warnings.push('DISCLOSURE_METADATA_IS_NOT_DIGITIZED_FINANCIAL_DATA');
  if(operation.startsWith('market.top')||operation==='market.foreignTop'||operation==='market.heatmap')warnings.push('UPSTREAM_SUBSET_NOT_FULL_UNIVERSE');
  if(operation==='market.world')warnings.push('INSTRUMENT_SPECIFIC_UNITS_AND_PERCENT_SCALE_UNVERIFIED');
  const pageSize=input.pageSize??({'stock.events':30,'stock.dividends':50,'stock.alerts':30}[operation]);
  const page=input.page??1;
  const paginated=['market.news','market.events'].includes(operation);
  const hasMore=totalCount===null?null:(page-1)*(pageSize??rawCount)+rawCount<totalCount;
  const nextPage=paginated&&hasMore&&page<100?page+1:null;
  const truncated=state.truncated || hasMore===true || (totalCount===null&&pageSize!==undefined&&rawCount>=pageSize);
  if(truncated)warnings.push('RESULT_TRUNCATED_OR_MORE_PAGES');
  return {data,units,transformations,fieldNotes,period,warnings,
    coverage:{complete:false,truncated,returnedCount:earnings?data.item1.length:count(data),upstreamCount:rawCount,totalCount,hasMore,nextPage},
    status:rawCount===0?'empty':'ok'};
}
