import pkg from '../../../package.json' with { type: 'json' };
import {TOOL_COUNT,OPERATION_COUNT} from '../../../src/tools.mjs';
export function GET(){
 const mode=process.env.MCP_AUTH_MODE??'none';
 const ready=mode==='none'||(mode==='bearer'&&(process.env.MCP_BEARER_TOKEN??'').length>=32);
 return Response.json({service:'shone-fialda-mcp',version:pkg.version,transport:'streamable-http',tools:TOOL_COUNT,operations:OPERATION_COUNT,authMode:mode,ready},{status:ready?200:503,headers:{'cache-control':'no-store'}});
}
