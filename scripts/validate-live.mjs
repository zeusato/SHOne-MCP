import fs from 'node:fs';
import {executeOperations} from '../src/service.mjs';
import {buildRequests} from '../src/requests.mjs';
import {fetchFialda} from '../src/transport.mjs';
if(!process.argv.includes('--live'))throw Error('Network disabled; pass --live explicitly.');
const vectors=JSON.parse(fs.readFileSync(new URL('../tests/request-vectors.json',import.meta.url),'utf8'));
const report={checkedAt:new Date().toISOString(),runtime:process.version,environment:'Node local',semanticAcceptance:false,results:[]};
const currentIds={};
for(const [list,detail] of [['market.news','market.newsDetail'],['market.events','market.eventDetail']]){
 const v=vectors.find(v=>v.operation===list);const r=await fetchFialda(buildRequests(list,v.input).requests[0]);const rows=Array.isArray(r.raw)?r.raw:r.raw?.items;
 if(rows?.length)currentIds[detail]=String(rows[0].id);
}
for(const v of vectors){
 const input=currentIds[v.operation]?{id:currentIds[v.operation]}:v.input;
 const r=await executeOperations([{operation:v.operation,input}]);
 report.results.push({caseId:v.id,operation:v.operation,input,status:r.status,results:r.results.map(x=>({part:x.part,status:x.status,error:x.error,coverage:x.coverage,evidence:x.evidence,dataShape:x.data===null?'null':Array.isArray(x.data)?'array':typeof x.data}))});
}
const docs=new URL(fs.existsSync(new URL('../../docs/api/catalog.json',import.meta.url))?'../../docs/':'../docs/',import.meta.url);
fs.mkdirSync(docs,{recursive:true});
fs.writeFileSync(new URL('live-node-validation.json',docs),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({cases:report.results.length,ok:report.results.filter(x=>x.status==='ok').length,empty:report.results.filter(x=>x.status==='empty').length,issues:report.results.filter(x=>['partial','unavailable'].includes(x.status)).map(x=>({operation:x.operation,input:x.input,errors:x.results.map(r=>r.error)})),semanticAcceptance:false},null,2));
