import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import net from 'node:net';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=await new Promise((resolve,reject)=>{const server=net.createServer();server.on('error',reject);server.listen(0,'127.0.0.1',()=>{const value=server.address().port;server.close(()=>resolve(value));});});
const env={...process.env,MCP_AUTH_MODE:process.env.MCP_AUTH_MODE??'none',MCP_BEARER_TOKEN:randomBytes(32).toString('hex'),MCP_TEST_URL:'http://127.0.0.1:'+port+'/api/mcp',MCP_TEST_SYNTHETIC:'1',NEXT_TELEMETRY_DISABLED:'1'};
const child=spawn(process.execPath,['--import',pathToFileURL(path.join(root,'tests/mock-upstream.mjs')).href,path.join(root,'node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(port)],{cwd:root,env,stdio:['ignore','pipe','pipe'],windowsHide:true});
let log='';child.stdout.on('data',b=>{log+=b;});child.stderr.on('data',b=>{log+=b;});
try{
 let ready=false;
 for(let i=0;i<60;i++){if(child.exitCode!==null)throw Error('Server exited: '+log);try{ready=(await fetch('http://127.0.0.1:'+port+'/api/health',{signal:AbortSignal.timeout(1000)})).ok;}catch{}if(ready)break;await new Promise(resolve=>setTimeout(resolve,500));}
 if(!ready)throw Error('Server did not start: '+log);
 for (const endpoint of ['/api/mcp','/']) {
   const url = new URL(endpoint, env.MCP_TEST_URL);
   console.log('Testing', endpoint);
   const smoke=spawn(process.execPath,['scripts/official-smoke.mjs'],{
     cwd:root,env:{...env, MCP_TEST_URL:url.href},stdio:'inherit',windowsHide:true
   });
   const exit=await new Promise(resolve=>smoke.once('exit',resolve));
   if(exit!==0)throw Error('HTTP smoke failed on '+endpoint);
 }
}finally{child.kill();await new Promise(resolve=>{if(child.exitCode!==null)resolve();else child.once('exit',resolve);});}
