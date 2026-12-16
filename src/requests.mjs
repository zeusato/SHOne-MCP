import dashboard from './config/dashboard.json' with {type:'json'};
import routes from './config/routes.json' with {type:'json'};
import {builders} from './request-definitions.mjs';
import {parseInput} from './inputs.mjs';
import {DataError} from './errors.mjs';
export const BASE='https://api1f.fialda.vn/api/v2/';
const allowedPaths=new Set(dashboard);
export function baseFor(path){
  if(!allowedPaths.has(path))throw new DataError('INVALID_UPSTREAM');
  return BASE;
}
export function assertRequest(request){
  const url=new URL(request.url);
  if(!routes[request.method]?.includes(request.path)||url.origin+url.pathname!==baseFor(request.path)+request.path.slice(1)||url.username||url.password||url.hash)throw new DataError('INVALID_UPSTREAM');
  if(request.method==='GET'&&request.body!==undefined)throw new DataError('INVALID_UPSTREAM');
  return request;
}
export function buildRequests(operation,args){
  const input=parseInput(operation,args);
  const built=builders[operation](input);
  const requests=(built.requests??[built]).map((r,index)=>{
    const url=new URL(r.path.replace(/^\//,''),baseFor(r.path));
    for(const [key,value] of Object.entries(r.query??{}))if(value!==undefined&&value!==null)url.searchParams.set(key,String(value));
    return assertRequest({key:r.key??String(index),method:r.method,path:r.path,url:url.href,query:Object.fromEntries(url.searchParams),...(r.body===undefined?{}:{body:r.body})});
  });
  return {input,requests};
}
