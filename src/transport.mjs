import {assertRequest} from './requests.mjs';
import {DataError} from './errors.mjs';
export function unwrap(payload){
  if(payload && typeof payload==='object'){
    if(payload.unAuthorizedRequest===true)throw new DataError('UPSTREAM_ACCESS_DENIED');
    if(payload.success===false || payload.error!=null)throw new DataError('UPSTREAM_ENVELOPE_ERROR');
    if('success' in payload && typeof payload.success!=='boolean')throw new DataError('UPSTREAM_SCHEMA_CHANGED');
    if(Object.hasOwn(payload,'result'))return payload.result;
  }
  return payload;
}
export async function fetchFialda(request,{fetchImpl=fetch,signal,maxBytes=8*1024*1024,timeoutMs=10000}={}){
  assertRequest(request);
  const deadline=AbortSignal.timeout(timeoutMs);
  const abort=signal?AbortSignal.any([signal,deadline]):deadline;
  abort.throwIfAborted();
  const response=await fetchImpl(request.url,{method:request.method,headers:{accept:'application/json',...(request.body===undefined?{}:{'content-type':'application/json'})},body:request.body===undefined?undefined:JSON.stringify(request.body),credentials:'omit',redirect:'error',signal:abort});
  if(!response.ok){
    await response.body?.cancel();
    const code=[401,403].includes(response.status)?'UPSTREAM_ACCESS_DENIED':response.status===429?'UPSTREAM_RATE_LIMITED':'UPSTREAM_UNAVAILABLE';
    const retry=response.headers.get('retry-after');
    throw new DataError(code,{retryAfter:retry && /^\d{1,6}$/.test(retry)?retry:undefined});
  }
  if(!/^application\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type')??'')){await response.body?.cancel();throw new DataError('UPSTREAM_NOT_JSON');}
  if(Number(response.headers.get('content-length'))>maxBytes){await response.body?.cancel();throw new DataError('UPSTREAM_TOO_LARGE');}
  const reader=response.body?.getReader();if(!reader)throw new DataError('UPSTREAM_EMPTY_BODY');
  let bytes=0;const chunks=[];
  try{while(true){abort.throwIfAborted();const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes)throw new DataError('UPSTREAM_TOO_LARGE');chunks.push(Buffer.from(value));}}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  let envelope;try{envelope=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new DataError('UPSTREAM_INVALID_JSON');}
  return {raw:unwrap(envelope),bytes,fetchedAt:new Date().toISOString(),upstreamStatus:response.status};
}