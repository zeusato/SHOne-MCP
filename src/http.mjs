export async function boundedBody(request,{maxBytes=64*1024,timeoutMs=10000}={}){
  if(Number(request.headers.get('content-length'))>maxBytes)throw new Response('Request too large',{status:413});
  if(request.method!=='POST')return request;
  const reader=request.body?.getReader();if(!reader)throw new Response('Missing body',{status:400});
  let size=0;const chunks=[];let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;reader.cancel().catch(()=>{});},timeoutMs);
  const cancel=()=>reader.cancel().catch(()=>{});request.signal.addEventListener('abort',cancel,{once:true});
  try{while(true){const {value,done}=await reader.read();if(timedOut)throw new Response('Request timeout',{status:408});if(request.signal.aborted)throw new Response('Request cancelled',{status:400});if(done)break;size+=value.byteLength;if(size>maxBytes)throw new Response('Request too large',{status:413});chunks.push(Buffer.from(value));}}
  finally{clearTimeout(timer);request.signal.removeEventListener('abort',cancel);await reader.cancel().catch(()=>{});reader.releaseLock();}
  const headers=new Headers(request.headers);headers.delete('content-length');headers.delete('transfer-encoding');
  return new Request(request.url,{method:'POST',headers,body:Buffer.concat(chunks),signal:request.signal});
}