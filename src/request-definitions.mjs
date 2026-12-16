// Selected Fialda request builders from SHONE 33ae02d. See SOURCE-MAP.
import {todayVN} from './inputs.mjs';
import {fialdaIndexCode,symbol,newsId,eventId,newsPage,newsPageSize,eventPage,eventPageSize,eventType,eventConditionCol,eventDateTime,derivativeDisplaySymbol,derivativeUnderlying,derivativeOffset,period,topExchanges,kqkdExchanges,heatmapMarket,heatmapMetric,allowed,worldIds,worldSymbolId,isDerivativeCode,isoDate,stockMinuteRange,fialdaLiquidityRange,derivativeHistoryRange,derivativeActiveRange,derivativeForeignPeriod,fialdaDerivativeChart,TRADING_SPEED_PERIODS,FOREIGN_SORT_RE,TOP_PRESETS,TOP_CHANGE_SORTS,TOP_INTEREST_SORTS,TOP_SESSIONS,TOP_GROWTH_METRICS,TOP_GROWTH_TIMES,TOP_MUTATION_PERIODS,TOP_MUTATION_LEVELS,TOP_MUTATION_SORTS,PROPRIETARY_PERIODS} from './request-helpers.mjs';
export const builders={
  'market.indexForeignOverview':input => ({method:'GET',path:'/Home/GetForeignerTradingMarketOverview',query:{indexCode:fialdaIndexCode(input),chartPedirod:derivativeForeignPeriod(input)}}),
  'market.indexForeignChart':input => ({method:'GET',path:'/Home/GetForeignerTradingChart',query:{indexCode:fialdaIndexCode(input),chartPedirod:derivativeForeignPeriod(input)}}),
  'market.securityChart':input=>({method:'GET',path:'/StockInfo/GetChart',query:{symbol:input.symbol,chartPedirod:period(input)}}),
  'market.rotationHistory':input=>{const now=Date.now();return {method:'GET',path:'/StockInfo/GetHistoricalData',query:{symbol:input.symbol,pageNumber:'1',pageSize:'80',fromDate:isoDate(now-150*86400000),toDate:isoDate(now-86400000)}}},
  'market.basket':input=>({method:'GET',path:'/StockInfo/GetStockFromBasket',query:{basket:input.basket}}),
"market.breadth": input => ({ method: 'GET', path: '/Market/GetTyLeBienDong', query: { basket: fialdaIndexCode(input) } }),
"market.cashFlow": input => ({ method: 'GET', path: '/Market/GetCashFlow', query: { indexCode: fialdaIndexCode(input) } }),
"market.influence": input => ({ method: 'GET', path: '/Derivative/GetTopInfluentialStocks', query: { indexCode: `TOPINFLUENTIALSTOCK_${fialdaIndexCode(input)}` } }),
"market.sectors": () => ({ method: 'GET', path: '/Market/GetAllICBInfos' }),
"market.news": input => ({ method: 'POST', path: '/News/GetNews', body: { pageNumber: newsPage(input), pageSize: newsPageSize(input), symbols: input && input.symbol ? [symbol(input)] : [], wlIds: [], plIds: [], thiTruong: !(input && input.symbol) } }),
"market.newsDetail": input => ({ method: 'GET', path: '/News/GetNewsDetail', query: { id: newsId(input) } }),
"market.events": input => {
      const hasSymbol = !!String(input && input.symbol || '').trim();
      const selectedEventType = eventType(input);
      return { method: 'POST', path: '/Event/GetBriefEvents', body: {
        pageNumber: eventPage(input), pageSize: eventPageSize(input), symbols: hasSymbol ? [symbol(input)] : [], wlIds: [], plIds: [], thiTruong: !hasSymbol,
        ...(selectedEventType === undefined ? {} : { eventType: selectedEventType }),
        conditionCol: eventConditionCol(input), fromDate: eventDateTime(input, 'fromDate', -31), toDate: eventDateTime(input, 'toDate', 31, true),
      } };
    },
"market.eventDetail": input => ({ method: 'GET', path: '/Event/GetDetail', query: { id: eventId(input) } }),
"market.derivativeChart": function fialdaDerivativeChart(input) {
  const range = derivativeHistoryRange(input);
  return { requests: [
    { key: 'future', method: 'GET', path: '/Derivative/GetChartData', query: { symbol: derivativeDisplaySymbol(input), ...range } },
    { key: 'underlying', method: 'GET', path: '/Home/GetVNIndexChart', query: { indexCode: derivativeUnderlying(input), chartPedirod: period(input, 'today') } },
  ] };
},
"market.intradayMatches": input => ({ method: 'GET', path: '/Stock/GetIntradayPaging', query: { tradingTime: stockMinuteRange(input).toTime, symbol: derivativeDisplaySymbol(input), offSet: derivativeOffset(input) } }),
"market.derivativeTrades": input => ({ method: 'GET', path: '/Stock/GetIntradayPaging', query: { tradingTime: stockMinuteRange(input).toTime, symbol: derivativeDisplaySymbol(input), offSet: derivativeOffset(input) } }),
"market.activeTrading": input => ({ method: 'GET', path: '/StockInfo/GetTradingChartData', query: { symbol: derivativeDisplaySymbol(input), ...derivativeActiveRange(input) } }),
"market.derivativeActiveTrading": input => ({ method: 'GET', path: '/StockInfo/GetTradingChartData', query: { symbol: derivativeDisplaySymbol(input), ...derivativeActiveRange(input) } }),
"market.foreignChart": input => ({ method: 'GET', path: '/Home/GetForeignerTradingChart', query: { indexCode: derivativeDisplaySymbol(input), chartPedirod: derivativeForeignPeriod(input) } }),
"market.foreignOverview": input => input.period==='1D'
  ? {...builders['market.foreignChart'](input),key:'netChart'}
  : {method:'GET',path:'/Home/GetForeignerTradingMarketOverview',query:{indexCode:derivativeDisplaySymbol(input),chartPedirod:derivativeForeignPeriod(input)}},
"market.maData": input => ({ method: 'GET', path: '/StockInfo/GetMaData', query: { symbol: derivativeDisplaySymbol(input) } }),
"market.derivativeTechnical": input => ({ method: 'POST', path: '/TechnicalAnalysis/GetStockTARatings', body: [{ text: derivativeDisplaySymbol(input), dateTime: null }] }),
"market.liquidity": input => ({ method: 'GET', path: '/Derivative/GetChartData', query: { symbol: fialdaIndexCode(input), interval: '1m', ...fialdaLiquidityRange(input) } }),
"market.liquidityDaily": input => {
      const code = fialdaIndexCode(input);
      const now = Date.now();
      if (isDerivativeCode(code)) {
        return { method: 'GET', path: '/Derivative/GetChartData', query: { symbol: code, interval: '1d', fromDate: isoDate(now - 400 * 86400000, now - 400 * 86400000), toDate: isoDate(now, now) } };
      }
      return { method: 'GET', path: '/StockInfo/GetHistoricalData', query: { symbol: code, pageNumber: '1', pageSize: '400', fromDate: isoDate(now - 400 * 86400000, now - 400 * 86400000), toDate: isoDate(now, now) } };
    },
"market.liquidityHistory": input => ({ method: 'GET', path: '/Derivative/GetChartData', query: { symbol: fialdaIndexCode(input), interval: '1m', ...fialdaLiquidityRange(input, true) } }),
"market.tradingSpeed": input => ({ method: 'GET', path: '/Market/GetTradingSpeed', query: { indexCode: fialdaIndexCode(input), period: allowed(input, 'period', TRADING_SPEED_PERIODS, '1d') } }),
"market.heatmap": input => ({ method: 'GET', path: '/StatisticalAnalysis/GetHeatMap', query: { basket: heatmapMarket(input) === 'All' ? '' : heatmapMarket(input), propName: heatmapMetric(input) } }),
"market.topStocks": input => {
      const exchanges = topExchanges(input);
      const preset = allowed(input, 'preset', TOP_PRESETS, 'volMutation');
      if (preset === 'changePercent') {
        return { method: 'GET', path: '/StatisticalAnalysis/GetTopChangePercent', query: { exchanges, sortBy: allowed(input, 'changeSort', TOP_CHANGE_SORTS, 'ChangePercent1W') } };
      }
      if (preset === 'rsLine') {
        return { method: 'GET', path: '/StatisticalAnalysis/GetTopRsLine', query: { exchanges, isStrong: String(input && input.isStrong) === 'false' ? 'false' : 'true', sortBy: 'TotalDealVol' } };
      }
      if (preset === 'cashDividend') {
        return { method: 'GET', path: '/StatisticalAnalysis/GetTopCashDividend', query: { exchanges, isPlan: 'false', isYield: 'false', useCurrentPrice: 'true' } };
      }
      if (preset === 'symbolInterested') {
        return { method: 'GET', path: '/StatisticalAnalysis/GetTopSymbolInterested', query: { exchanges, sortBy: allowed(input, 'interestSort', TOP_INTEREST_SORTS, '1W') } };
      }
      if (preset === 'foreignTrading') {
        const sort = String(input && input.foreignSort || 'NetBuying_Value_1D');
        return { method: 'GET', path: '/StatisticalAnalysis/GetTopForeignTrading', query: { exchanges, sortBy: FOREIGN_SORT_RE.test(sort) ? sort : 'NetBuying_Value_1D' } };
      }
      if (preset === 'breakout') {
        return { method: 'POST', path: '/StatisticalAnalysis/CloseOverTopStaticAnalysis', body: { exchanges: exchanges.split(','), isOverTop: String(input && input.isOverTop) !== 'false', numberOfItems: 20, numberOfSessions: Number(allowed(input, 'numberOfSessions', TOP_SESSIONS, '10')), sortBy: 'Vol' } };
      }
      if (preset === 'ma') {
        return { method: 'POST', path: '/StatisticalAnalysis/CloseOverMAStaticAnalysis', body: { exchanges: exchanges.split(','), isOver: String(input && input.isOver) !== 'false', numberOfItems: 20, numberOfSessions: Number(allowed(input, 'numberOfSessions', TOP_SESSIONS, '10')), sortBy: 'Vol' } };
      }
      if (preset === 'growth') {
        return { method: 'GET', path: '/StatisticalAnalysis/GetTopGrowth', query: { exchanges, sortBy: `${allowed(input, 'growthMetric', TOP_GROWTH_METRICS, 'NetSale_Growth')}_${allowed(input, 'growthTime', TOP_GROWTH_TIMES, 'TTM')}` } };
      }
      return { method: 'GET', path: '/StatisticalAnalysis/GetTopVolMutation', query: {
        exchanges,
        sortByVol: allowed(input, 'sortByVol', TOP_MUTATION_PERIODS, 'Percent20D'),
        mutation: allowed(input, 'mutation', TOP_MUTATION_LEVELS, '120'),
        sortBy: allowed(input, 'sortBy', TOP_MUTATION_SORTS, 'Vol'),
      } };
    },
"market.foreignTop": input => ({ method: 'GET', path: '/StatisticalAnalysis/GetTopForeignTrading', query: { exchanges: 'HSX', sortBy: String(input && input.sort || 'NetBuying_Value_1D') } }),
"market.indexChart": input => ({ method: 'GET', path: '/Home/GetVNIndexChart', query: { indexCode: fialdaIndexCode(input), chartPedirod: period(input, 'today') } }),
"market.world": input => ({ method: 'POST', path: '/Common/GetWMarkets', body: worldIds(input).map(id => ({ text: id, dateTime: null })) }),
"market.worldChart": input => ({ method: 'GET', path: '/Home/GetWorldDataChart', query: { symbolId: worldSymbolId(input), chartPedirod: period(input, 'today') } }),
"macro.series": input => {
      const metrics = {
        gdp: ['/Macro/GetGDPTheoGiaHienHanh', { timeFrame: 'ytd' }],
        cpi: ['/Macro/GetCPI', { timeFrame: 'monthly' }],
        trade: ['/Macro/GetXuatKhauNhapKhau', { timeFrame: 'monthly' }],
        credit: ['/Macro/GetTinDungDetail', { timeFrame: 'monthly', numberOfSessions: '12' }],
        industrial: ['/Macro/GetTangTruongSanXuatCongNghiep', { timeFrame: 'monthly' }],
        fdi: ['/Macro/GetFDIDetail', { timeFrame: 'monthly', numberOfSessions: '12' }],
        retail: ['/Macro/GetTongMucBanLeHHVaDichVuValue', { timeFrame: 'monthly' }],
        pmi: ['/Macro/GetPMI', {}],
      };
      const selected = metrics[String(input && input.metric || 'cpi')] || metrics.cpi;
      return { method: 'GET', path: selected[0], query: selected[1] };
    },
"stock.profile": input => ({ method: 'GET', path: '/StockInfo/GetCompanyProfile', query: { symbol: symbol(input) } }),
"stock.financialSnapshot": input => ({ method: 'POST', path: '/TechnicalAnalysis/GetAllFinancialHighlights', body: [{ text: symbol(input), dateTime: null }] }),
"stock.chart": input => ({ method: 'GET', path: '/StockInfo/GetChart', query: { symbol: symbol(input), chartPedirod: period(input, 'today') } }),
"stock.tradingFlow": input => ({ method: 'GET', path: '/StockInfo/GetTradingChartData', query: { symbol: symbol(input), interval: '15m', ...stockMinuteRange(input) } }),
"stock.liquidity": input => ({ method: 'GET', path: '/Derivative/GetChartData', query: { symbol: symbol(input), interval: '1m', fromDate: stockMinuteRange(input).fromTime, toDate: stockMinuteRange(input).toTime } }),
"stock.liquidityHistory": input => ({ method: 'GET', path: '/Derivative/GetChartData', query: { symbol: symbol(input), interval: '1m', fromDate: stockMinuteRange(input).fromTime, toDate: stockMinuteRange(input).toTime } }),
"stock.foreignFlow": input => ({ method: 'GET', path: '/Home/GetForeignerTradingChart', query: { indexCode: symbol(input), chartPedirod: String(input && input.period || '1D').trim().toUpperCase() === '1D' ? 'oneDay' : period(input, '1M') } }),
"stock.proprietaryFlow": input => ({ method: 'GET', path: '/Market/GetTuDoanhByPeriod', query: { symbol: symbol(input), period: allowed(input, 'period', PROPRIETARY_PERIODS, '1W') } }),
"stock.history": input => {
      const now = Date.now();
      return { method: 'GET', path: '/StockInfo/GetHistoricalData', query: { symbol: symbol(input), pageNumber: '1', pageSize: String(Math.max(20, Math.min(1000, Number(input && input.pageSize) || 260))), fromDate: isoDate(input && input.fromDate, now - 370 * 86400000), toDate: isoDate(input && input.toDate, now) } };
    },
"stock.financialHighlights": input => ({ method: 'GET', path: '/TechnicalAnalysis/GetFinancialHighlights', query: { symbol: symbol(input) } }),
"stock.growth": input => ({ method: 'GET', path: '/StockInfo/GetGrowth', query: { symbol: symbol(input) } }),
"stock.technical": input => ({ method: 'POST', path: '/TechnicalAnalysis/GetStockTARatings', body: [{ text: symbol(input), dateTime: new Date().toISOString() }] }),
"stock.pivots": input => ({ method: 'GET', path: '/TechnicalAnalysis/GetPivots', query: { symbol: symbol(input) } }),
"stock.holders": input => ({ method: 'GET', path: '/StockInfo/GetMajorShareHolders', query: { symbol: symbol(input) } }),
"stock.holderDeals": input => ({ method: 'GET', path: '/StockInfo/GetMajorShareHolderDeals', query: { symbol: symbol(input) } }),
"stock.events": input => {
  const today=Date.parse(todayVN());
  const day=delta=>new Date(today+delta*86400000).toISOString().slice(0,10);
  return builders['market.events']({symbol:symbol(input),page:1,pageSize:30,conditionCol:'exrightDate',fromDate:day(-365),toDate:day(31)});
},
"stock.dividends": input => ({requests:['13','15'].map(typeId=>({
  key:typeId,method:'GET',path:'/Event/GetAll',
  query:{symbol:symbol(input),typeId,pageNumber:'1',pageSize:'50',sortColumn:'exrightDate',isDesc:'true'}
}))}),
"stock.leadership": input => ({ method: 'GET', path: '/StockInfo/GetCompanyLeaderships', query: { symbol: symbol(input) } }),
"stock.subCompanies": input => ({ method: 'GET', path: '/StockInfo/GetSubCompanies', query: { symbol: symbol(input) } }),
"stock.ownership": input => ({ method: 'GET', path: '/StockInfo/GetCompanyOwnerships', query: { symbol: symbol(input) } }),
"stock.charterCapitals": input => ({ method: 'GET', path: '/StockInfo/GetCharterCapitals', query: { symbol: symbol(input) } }),
"stock.analysisSummary": input => ({ method: 'GET', path: '/StockInfo/GetAnalysisSummary', query: { symbol: symbol(input) } }),
"stock.alerts": input => ({ method: 'GET', path: '/HistoricalAlert/GetAllBySymbol', query: { pageSize: '30', symbol: symbol(input) } }),
"stock.ma": input => ({ method: 'GET', path: '/StockInfo/GetMaData', query: { symbol: symbol(input) } }),
"stock.financialStatements": input => {
      const sym = symbol(input);
      const tab = String(input && (input.type || input.tab) || 'IncomeStatement').trim();
      let comp = String(input && (input.compType || input.compTypeCode) || 'General').trim();
      if (/securit/i.test(comp)) comp = 'Security';
      else if (/bank/i.test(comp)) comp = 'Bank';
      else if (/insur/i.test(comp)) comp = 'Insurance';
      else if (!/security|bank|insurance/i.test(comp)) comp = 'General';
      const isQuarter = input && (input.time === 'year' || input.isQuarterReport === false) ? 'false' : 'true';
      return {
        method: 'GET',
        path: `/StockInfo/GetFS_${tab}_${comp}`,
        query: { symbol: sym, isQuarterReport: isQuarter }
      };
    },
"market.kqkdOverview": input => ({ method: 'GET', path: '/ReportSymbol/GetReportSymbolOverviews', query: { exchanges: kqkdExchanges(input) } })
};
