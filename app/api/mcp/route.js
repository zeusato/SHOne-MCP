import pkg from '../../../package.json' with { type: 'json' };
import {createMcpHandler} from 'mcp-handler';
import {authorizeRequest} from '../../../src/security.mjs';
import {registerTools} from '../../../src/tools.mjs';
import {marketInstructions,registerPrompts} from '../../../src/prompts.mjs';
import {boundedBody} from '../../../src/http.mjs';
export const runtime='nodejs';
export const maxDuration=60;
const handler=createMcpHandler(server=>{registerTools(server);registerPrompts(server);},{instructions:marketInstructions,serverInfo:{name:'shone-fialda-mcp',version:pkg.version},maxSubscriptions:0});
async function route(request){
  const denied=authorizeRequest(request);if(denied)return denied;
  try{return await handler(await boundedBody(request));}
  catch(error){if(error instanceof Response)return error;return new Response('Request failed',{status:500});}
}
export {route as GET,route as POST,route as DELETE};