import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchFialda} from '../src/transport.mjs';
import {buildRequests} from '../src/requests.mjs';
import {errorInfo} from '../src/errors.mjs';
const get=()=>buildRequests('stock.profile',{symbol:'FPT'}).requests[0];
const response=(body,init={})=>new Response(body,{headers:{'content-type':'application/json'},...init});
const rejects=(promise,code)=>assert.rejects(promise,e=>e.code===code);
test('HTTP-READ-POST: array query body, no credentials or redirected request',async()=>{
  const request=buildRequests('stock.financialSnapshot',{symbol:'FPT'}).requests[0];
  let actual;
  await fetchFialda(request,{fetchImpl:async(url,init)=>{actual={url,...init};return response('{"success":true,"result":[]}');}});
  assert.equal(actual.method,'POST');assert.ok(Array.isArray(JSON.parse(actual.body)));
  assert.equal(actual.credentials,'omit');assert.equal(actual.redirect,'error');
  assert.deepEqual(Object.keys(actual.headers).sort(),['accept','content-type']);
});
test('HTTP-ALLOWLIST: rejects arbitrary hosts, paths, credentials, fragments and GET bodies before fetch',async()=>{
  for(const change of [{url:'https://example.com/'},{path:'/unknown'},{url:get().url+'#secret'},{url:get().url.replace('https://','https://user:pass@')},{body:{}}]){
    let called=false;await rejects(fetchFialda({...get(),...change},{fetchImpl:async()=>{called=true;}}),'INVALID_UPSTREAM');assert.equal(called,false);
  }
});
test('HTTP-ENVELOPE: HTTP 200 cannot hide a business error or an invalid shape',async()=>{
  for(const [body,code] of [[{success:false,result:[]},'UPSTREAM_ENVELOPE_ERROR'],[{error:{message:'private upstream text'}},'UPSTREAM_ENVELOPE_ERROR'],[{unAuthorizedRequest:true},'UPSTREAM_ACCESS_DENIED'],[{success:'true'},'UPSTREAM_SCHEMA_CHANGED']]){
    await rejects(fetchFialda(get(),{fetchImpl:async()=>response(JSON.stringify(body))}),code);
  }
});
test('HTTP-ERRORS: status/MIME/JSON/byte limits have explicit safe errors',async()=>{
  for(const [r,code] of [[response('',{status:403}),'UPSTREAM_ACCESS_DENIED'],[response('',{status:503}),'UPSTREAM_UNAVAILABLE'],[response('<html>',{headers:{'content-type':'text/html'}}),'UPSTREAM_NOT_JSON'],[response('not json'),'UPSTREAM_INVALID_JSON'],[response('123456789'),'UPSTREAM_TOO_LARGE']]){
    await rejects(fetchFialda(get(),{fetchImpl:async()=>r,maxBytes:8}),code);
  }
  try{await fetchFialda(get(),{fetchImpl:async()=>response('',{status:429,headers:{'retry-after':'12'}})});}catch(e){assert.deepEqual(errorInfo(e),{code:'UPSTREAM_RATE_LIMITED',retryable:true,message:'Data unavailable. Missing data must not be treated as zero.',retryAfter:'12'});}
  assert.ok(!JSON.stringify(errorInfo(new Error('private credentials'))).includes('private'));
});
test('HTTP-CANCEL: already cancelled requests never call upstream',async()=>{
  let called=false;const c=new AbortController();c.abort();
  await assert.rejects(fetchFialda(get(),{signal:c.signal,fetchImpl:async()=>{called=true;}}),{name:'AbortError'});assert.equal(called,false);
});
