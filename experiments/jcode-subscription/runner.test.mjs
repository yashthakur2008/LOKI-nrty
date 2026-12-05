import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCases, summarize, parseArgs } from './runner.mjs';
test('case parsing preserves exact prompt and schemas', () => {
 const c={id:'x',systemPrompt:' exact\n',prompt:'hi',tools:[{name:'a',description:'a',parameters:{type:'object'}}]};
 assert.deepEqual(parseCases({cases:[c]}),[c]);
 assert.throws(()=>parseCases([{id:'bad'}]), /prompt/i);
});
test('missing output is unknown, not zero calls',()=>{
 const s=summarize({events:[],history:[],error:'timeout'});
 assert.equal(s.count,null); assert.equal(s.status,'error');
});
test('completed no-tool response is zero with first assistant text',()=>{
 const s=summarize({events:[{ev:'turn_done'}],history:[{role:'user',content:'hi'},{role:'assistant',content:'hello'}]});
 assert.equal(s.count,0); assert.equal(s.firstAssistant,'hello'); assert.equal(s.endpoint,'firstresponse');
});
test('multiple unique raw tool calls count once each but endpoint stays partial',()=>{
 const events=[{ev:'tool_call',call_id:'a',name:'one',input:{}},{ev:'tool_call',call_id:'b',name:'two',input:{}},{ev:'tool_call',call_id:'a',name:'one',input:{}}];
 const s=summarize({events,history:[]});
 assert.equal(s.observedCount,2); assert.equal(s.count,1); assert.equal(s.endpoint,'firstselectedtool');
 assert.equal(s.calls.length,s.observedCount);
});
test('tool_done alone never invents selected-call inputs',()=>{
 assert.equal(summarize({events:[{ev:'tool_done',call_id:'a'},{ev:'turn_done'}],history:[]}).count,null);
});
test('CLI bounds cases and rejects invalid limits',()=>{
 assert.equal(parseArgs(['--model','haiku4.5','--maxcases','2']).maxcases,2);
 assert.throws(()=>parseArgs(['--maxcases','-1']),/maxcases/);
});
test('root exporter wrappers and snake case are accepted unchanged',()=>{
 const c={case_id:'root',system_prompt:'s',user_prompt:'u',tools:[{type:'function',function:{name:'x',parameters:{type:'object',properties:{}}}}]};
 assert.deepEqual(parseCases({models:[],cases:[c]}),[c]);
});
test('errors preserve observations but never classify successful endpoint',()=>{
 const s=summarize({events:[{ev:'tool_call',call_id:'a',name:'x',input:{}}],error:'failed'});
 assert.equal(s.status,'error');assert.equal(s.observedCount,1);
});
test('empty assistant output is missing rather than zero',()=>{
 assert.equal(summarize({events:[{ev:'turn_done'}],history:[{role:'assistant',content:''}]}).count,null);
});
