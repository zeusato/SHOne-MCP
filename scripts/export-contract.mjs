import fs from 'node:fs';
import {z} from 'zod';
import {inputSchemas} from '../src/inputs.mjs';
import {rawContract} from '../src/raw.mjs';
import {buildRequests} from '../src/requests.mjs';
import {toolDefinitions} from '../src/tools.mjs';
import {shsmartDefinitions,shsmartDictionary,shsmartRoutes} from '../src/shsmart-contract.mjs';
import {envelopeSchema} from '../src/service.mjs';
import {sampleFor} from '../tests/samples.mjs';
import {normalize} from '../src/normalize.mjs';
const project=new URL('../',import.meta.url);
const workspace=fs.existsSync(new URL('../docs/api/catalog.json',project));
const root=workspace?new URL('../',project):project;
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const write=(p,v)=>fs.writeFileSync(new URL(p,root),JSON.stringify(v,null,2)+'\n');
fs.mkdirSync(new URL('docs/',root),{recursive:true});
const runtime=workspace?'starter/':'';
const catalog=workspace?read('docs/api/catalog.json'):{operations:read('src/config/operation-map.json').map(o=>({id:o.operation,normalizerName:o.legacyNormalizer}))};
const vectors=read(runtime+'tests/request-vectors.json');
const groups=read(workspace?'docs/mcp-tools.json':'src/config/tools.json');
const special={
 'market.foreignOverview':{'1D':'latest tradingVolumeChart and tradingValueChart points -> netVol and netValue with separate times. Gross and totals null','1W..1Y':'overview fields preserved, gross buy minus gross sell when both available'},
 'market.topStocks':{'symbolInterested':'string[] -> {symbol}[] with no implied quote'},
 'market.kqkdOverview':{'item1':'source order, pages up to 100 via outputOffset before cap. item2 news omitted'},
 'stock.events':{'symbol':'POST GetBriefEvents, exrightDate window -365..+31 days in Vietnam, first 30 rows'},
 'stock.dividends':{'typeId':'13 and 15 returned as distinct parts, possible overlapping entitlements. Do not sum blindly'},
 'stock.history':{'tradingTime':'time (unchanged)','open|high|low|close|avgPrice|adjClose|change':'same key ×1000 when non-null','changePercent':'changePercent ×100 when non-null','totalDealVolume':'matchedVolume','totalVolume':'totalVolume','ptVol':'putThroughVolume','other fields':'omitted'},
 'stock.profile':{'companyName|organName|name':'companyName (first non-null)','exchange|exchangeCode|initialExchange':'exchange (first non-null)','aboutCompany|about|description':'about (first non-null)','listedDate':'listedDate, missing→null; no founding-date fallback','foundingDate':'foundingDate, missing→null'},
 'stock.holderDeals':{'shareRegister_Buy-shareRegister_Sell':'registerNet (null if either operand missing)','shareAcquire_Buy-shareAcquire_Sell':'acquireNet (null if either operand missing)'},
 'stock.financialStatements':{'quarter':'reportKind: 5→annual, 1..4→quarterly','year/quarter':'descending before row/byte limits; evidence.period.periods describes returned window; latestAvailablePeriod describes newest upstream report'},
 'stock.financialHighlights':{'quarter':'0 excluded with warning. reportKind: 5→annual, 1..4→quarterly','year/quarter':'descending before row/byte limits; evidence.period.periods describes returned window; latestAvailablePeriod describes newest upstream report'},
 'stock.financialSnapshot':{'[requestedSymbol].*':'data.* plus requested symbol'},
 'stock.technical':{'[requestedSymbol].*':'data.* plus requested symbol'},
 'market.derivativeTechnical':{'[requestedSymbol].*':'data.* plus requested symbol'},
 'market.intradayMatches':{'fields[i]+data[row][i]':'data[row][fields[i]]'},
 'market.derivativeTrades':{'fields[i]+data[row][i]':'data[row][fields[i]]'},
 'market.sectors':{'icbCode':'optional level filter uses 0001 or digit000→level1, other→level2'}
};
const regression={
 'market.kqkdOverview':['V2-FILINGS'],
 'stock.events':['V2-EVENTS'],'stock.dividends':['V2-EVENTS'],
 'market.topStocks':['V2-INTEREST'],'market.foreignOverview':['V2-FOREIGN'],
 'market.intradayMatches':['V2-INTRADAY'],'market.derivativeTrades':['V2-INTRADAY'],
 'stock.financialStatements':['FIN-ORDER','FIN-WINDOW-stock.financialStatements'],
 'stock.financialHighlights':['V2-Q0','FIN-ORDER','FIN-WINDOW-stock.financialHighlights','QUALITY-CAPITAL-SNAPSHOT'],
 'stock.financialSnapshot':['QUALITY-CAPITAL-SNAPSHOT'],
 'stock.charterCapitals':['QUALITY-CAPITAL-SNAPSHOT'],
 'stock.pivots':['QUALITY-PIVOTS'],
 'stock.history':['QUALITY-ADJCLOSE']
};
const operations=Object.keys(inputSchemas).map(id=>catalog.operations.find(o=>o.id===id)??{id}).map(o=>{
 const example=vectors.find(v=>v.operation===o.id);const plan=buildRequests(o.id,example.input);
 const normalized=normalize(o.id,sampleFor(o.id,plan.input),plan.input,plan.requests[0].key);
 return {operation:o.id,tool:groups.groups.find(g=>g.operations.includes(o.id)).name,source:'SHOne 72e3192 + SHA PC d147e1a / Fialda public v2 2026-12-16',legacyNormalizer:o.normalizerName??'passthrough',runtimeNormalizer:'src/normalize.mjs',
  inputSchema:z.toJSONSchema(inputSchemas[o.id]),rawSchema:rawContract(o.id),
  requests:vectors.filter(v=>v.operation===o.id).map(v=>({caseId:v.id,input:v.input,requests:buildRequests(o.id,v.input).requests})),
  rawToDto:{default:'Preserve validated JSON keys and nulls; sanitize source text; bounded arrays/strings; unknown field units upstream_unverified',exceptions:special[o.id]??{},units:normalized.units,transformations:normalized.transformations,fieldNotes:normalized.fieldNotes,warnings:normalized.warnings,outputEnvelope:'envelopeSchema/results[]'},
  tests:['V2-ROUTES',`REQ-${o.id}`,`RAW-${o.id}`,`LIVE-${o.id}`,...(regression[o.id]??[])],liveNode:null,liveVercel:null,semanticAcceptance:false};
});
write('docs/runtime-contract.json',{version:'1',note:'Generated from runtime. JSON Schema cannot express all JS refinements; see inputs.mjs/raw.mjs and test IDs. Additional source fields are preserved with unverified units.',envelopeSchema:z.toJSONSchema(envelopeSchema),tools:toolDefinitions.map(t=>({name:t.name,description:t.description,inputSchema:z.toJSONSchema(t.inputSchema),operations:t.operations})),metadataTools:['list_capabilities','get_data_dictionary'],operations});
write(runtime+'src/config/operation-map.json',operations.map(o=>({operation:o.operation,tool:o.tool,source:o.source,legacyNormalizer:o.legacyNormalizer,runtimeNormalizer:o.runtimeNormalizer,routes:[...new Set(o.requests.flatMap(v=>v.requests.map(r=>r.method+' '+r.path)))],rawToDto:o.rawToDto,testIds:o.tests,semanticAcceptance:false})));
groups.status='IMPLEMENTED_WITH_DOCUMENTED_DATA_LIMITS';groups.compatibilityTools=['get_stock_history'];groups.toolCount=26;groups.fialdaOperationCount=59;groups.shsmartOperationCount=4;
groups.extensions={shsmart:{provider:'shsmart',transport:'rest_snapshot',tools:shsmartDefinitions.map(d=>({name:d.name,operation:d.operation}))}};
write('docs/mcp-tools.json',groups);write(runtime+'src/config/tools.json',groups);
write('docs/shsmart-contract.json',{version:'1.1.0',provider:'shsmart',origin:'https://shsmart.shs.com.vn',routes:shsmartRoutes,operations:shsmartDefinitions.map(d=>shsmartDictionary(d.operation))});
if(workspace){
const backlog=read('docs/implementation-backlog.json');backlog.note='All 59 implemented. Live status is observed schema/runtime acceptance, never unit or permission certification.';
for(const task of backlog.operations){const op=operations.find(o=>o.operation===task.operation);Object.assign(task,{requestBuilder:'static native ESM + strict input',mcpRuntime:'implemented',rawSchema:'known-field validation + preserved extra JSON',liveNode:op.liveNode,liveVercel:op.liveVercel,semanticAcceptance:false});}
write('docs/implementation-backlog.json',backlog);
}
console.log(JSON.stringify({operations:operations.length+shsmartDefinitions.length,tools:toolDefinitions.length+shsmartDefinitions.length+2,contracts:['docs/runtime-contract.json','docs/shsmart-contract.json']}));
