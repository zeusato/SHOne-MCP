// Opt-in. Only public read operations with fixed parameters, no raw response capture.
import { executeOperations } from '../src/service.mjs';
import vectors from '../tests/request-vectors.json' with { type: 'json' };

if (!process.argv.includes('--live')) throw new Error('Pass --live to run the public dashboard probe');
const operations = new Set(['market.indexForeignOverview','market.indexForeignChart','market.securityChart','market.rotationHistory','market.basket','market.breadth','market.heatmap']);
const calls = vectors.filter(v => operations.has(v.operation));
if (calls.length !== operations.size) throw new Error('Missing or duplicate dashboard vector');
for (const {operation,input} of calls) {
  const result = await executeOperations([{operation,input}]);
  for (const {status,error,coverage} of result.results) {
    console.log(JSON.stringify({operation,status,code:error?.code,count:coverage?.returnedCount}));
    if (status !== 'ok') process.exitCode=1;
  }
}
