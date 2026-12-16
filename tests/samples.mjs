// Synthetic response fixtures, independent from validators; never raw live payloads.
const time='2026-10-08T09:15:00+07:00';
const chart=[{dateTime:time,value:100}];
const candle=[{tradingDate:time,open:100,high:102,low:99,close:101,volume:10}];
const history=[{tradingTime:'2026-10-08',open:100,high:102,low:99,close:101,adjClose:98,changePercent:0.01,totalVolume:12,totalDealVolume:10,ptVol:2}];
const active=[{tradingTime:time,lastPrice:100,buyVol:null,sellVol:5}];
const flow={tradingVolumeChart:chart,tradingValueChart:chart};
const event={id:100,symbol:'FPT',eventName:'Synthetic event',exrightDate:'2026-10-08'};
const news={id:101,title:'Synthetic news',publishedTime:time,sourceLink:'https://example.com/news',shortContent:'External data'};
const ma={mA10:100,mA20:null};
const technical={ratings:{RSI14_Daily:{totalPoint:1,point_Description:'Synthetic',t0_Value:42,signalNote:null}},ratingOverviews:{},creationTime:time};
export const samples={
 'market.breadth':[{tradingTime:time,up:1,down:2,ref:3}],
 'market.cashFlow':{up:1,down:2,ref:3,buy:null,sell:7},
 'market.influence':{top10PositiveStocks:[{symbol:'FPT',affectValue:1,affectPercent:null}],top10NegativeStocks:[]},
 'market.sectors':[{icbCode:'1000',icbName:'Parent'},{icbCode:'1700',icbName:'Child'}],
 'market.news':{totalCount:2,items:[news]},'market.newsDetail':news,
 'market.events':{totalCount:1,items:[event]},'market.eventDetail':event,
 'market.derivativeChart':candle,'market.derivativeChart:underlying':chart,
 'market.intradayMatches':{fields:['TradingTime','LastPrice','LastVol','Side'],data:[[time,100,2,'B']]},
 'market.activeTrading':active,'market.derivativeActiveTrading':active,
 'market.foreignChart':flow,'market.foreignOverview':{totalForeignerBuyVol:null,totalForeignerSellVol:5},
 'market.maData':ma,'market.derivativeTechnical':{VN30F1M:technical},
 'market.liquidity':candle,'market.liquidityHistory':candle,'market.liquidityDaily':history,
 'market.tradingSpeed':[{tradingTime:time,tradingSpeed:10,tradingSpeedAvg:null}],
 'market.heatmap':{'8300':{item1:10,item2:[{text:'FPT',value:10}]}},
 'market.topStocks':[{symbol:'FPT',growth_MRQ:0.1,growth_TTM:0.2}],
 'market.foreignTop':[{symbol:'FPT',value_1D:null}],
 'market.indexChart':chart,'market.worldChart':chart,
 'market.world':{'169':{symbol:'DJI',name:'Synthetic index',lastPrice:100,priceChangePercent:0.1}},
 'macro.series':[{date:'2026-08',gdpHienHanh:10,gdpThucGrowth:0.1,gdpHienHanhGrowth:null,value:3,nhapKhau:4,xuatKhau:5,tinDung:6,fdiDangKy:7}],
 'stock.profile':{symbol:'FPT',companyName:'Synthetic company',exchange:'HSX',listedDate:null,foundingDate:'2000-01-01'},
 'stock.financialSnapshot':{FPT:{price:100,year:2026,quarter:2,eps_TTM:null}},
 'stock.chart':chart,'stock.tradingFlow':active,'stock.liquidity':candle,'stock.liquidityHistory':candle,'stock.foreignFlow':flow,
 'stock.proprietaryFlow':{summary:{khopLenh_Rong_Value:null},chartData:[{tradingTime:time,value:1,vol:2}]},
 'stock.history':history,'stock.financialHighlights':[{year:2026,quarter:2,netSale:null,profit:0}],
 'stock.growth':{revenues:[{year:2026,quarter:2,value:null,percent:null}],profits:[],epSs:[]},
 'stock.technical':{FPT:technical},'stock.pivots':{'1d':{Traditional:{p:100,s1:null,r1:101}}},
 'stock.holders':[{name:'Synthetic holder',ownership:null,shares:10}],
 'stock.holderDeals':[{year:2026,shareRegister_Buy:null,shareRegister_Sell:10,shareAcquire_Buy:20,shareAcquire_Sell:5}],
 'stock.events':{totalCount:0,items:[]},'stock.dividends':{totalCount:1,items:[event]},
 'stock.leadership':[{name:'Synthetic manager',position:null}],
 'stock.subCompanies':[{name:'Synthetic subsidiary',ownership:null}],
 'stock.ownership':{govermentOwnership_Volume:null,foreignmentOwnership_Ratio:0.5},
 'stock.charterCapitals':[{text:'2026',value:100}],
 'stock.analysisSummary':{foreignerTrading_1M_Volume:null,dividentYear:2025},
 'stock.alerts':{totalCount:1,items:[{id:1,name:'Synthetic alert',symbol:'FPT'}]},
 'stock.ma':ma,'stock.financialStatements':[{year:2026,quarter:2,isA1:100}],
 'market.kqkdOverview':{item1:[{symbol:'FPT',year:2026,quarter:2,hasDigitizing:false,netSale:null,profit:null}],item2:[news]}
};
samples['market.derivativeTrades']=samples['market.intradayMatches'];
samples['market.indexForeignOverview']={totalForeignerBuyVol:null,totalForeignerSellVol:5,totalForeignerBuyValue:12,totalForeignerSellValue:2,totalVolume:150,totalValue:400};
samples['market.indexForeignChart']=flow;
samples['market.securityChart']=chart;
samples['market.rotationHistory']=history;
samples['market.basket']=Array.from({length:30},(_,i)=>'T'+String(i).padStart(2,'0'));
export function sampleFor(operation,input={},key){
 let value=structuredClone(samples[operation+(key==='underlying'?':underlying':'')]);
 if(operation==='market.foreignOverview')value=(input.period??'1D')==='1D'?structuredClone(flow):{totalForeignerBuyVol:null,totalForeignerSellVol:5,totalForeignerBuyValue:9,totalForeignerSellValue:1};
 if(operation==='stock.financialStatements')value[0].quarter=input.time==='year'?5:2;
 if(['stock.technical','market.derivativeTechnical','stock.financialSnapshot'].includes(operation)){const first=Object.values(value)[0];value={[input.symbol??Object.keys(value)[0]]:first};}
 return value;
}
