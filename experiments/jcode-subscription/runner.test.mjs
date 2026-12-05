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

import * as runner from './runner.mjs';
import { EventEmitter } from 'node:events';
const isolatedCase={case_id:'isolated',system_prompt:'test',user_prompt:'hello',tools:[]};
class FakeClient extends EventEmitter {
 constructor(id,pre=[],text='current'){super();this.instanceHome=`/fake/runtime/${Math.random()}`;this.id=id;this.pre=pre;this.text=text;this.runs=0;this.closed=false;}
 async createSession(){return {session_id:this.id};}
 async getHistory(){return this.runs?[{role:'user',content:'hello'},{role:'assistant',content:this.text}]:this.pre;}
 async setModel(){} async setReasoningEffort(){}
 async getRuntimeInfo(){return {model:'claude-haiku-4-5-20251001',provider:'Claude'};}
 async listTools(){return [];}
 async cancel(){}
 async run(id,prompt,{onEvent}){this.runs++;onEvent({ev:'text_delta',text:this.text});onEvent({ev:'text_done'});onEvent({ev:'turn_done'});return {text:this.text};}
 async close(){this.closed=true;}
}
test('prior history blocks model call and cannot supply current assistant',async()=>{
 const c=new FakeClient('prior',[{role:'assistant',content:'STALE'}]);
 const r=await runner.runCase(c,isolatedCase,'haiku4.5','.',1000);
 assert.equal(c.runs,0);assert.match(r.error,/history/i);assert.equal(r.summary.firstAssistant,null);
});
test('worker launches and closes one runtime for every case',async()=>{
 const clients=[],rows=[];
 await runner.runWorker([isolatedCase,{...isolatedCase,case_id:'two'}],{model:'haiku4.5',workingDir:'.',maxcases:2,timeout:1000}, {
  launch:async()=>{const c=new FakeClient(`s${clients.length}`,[],`answer${clients.length}`);clients.push(c);return c;},checkpoint:r=>rows.push(r)});
 assert.equal(clients.length,2);assert.ok(clients.every(c=>c.closed&&c.runs===1));
 assert.deepEqual(rows.map(r=>r.history_before_run),[[],[]]);
 assert.deepEqual(rows.map(r=>r.summary.firstAssistant),['answer0','answer1']);
 assert.notEqual(rows[0].isolation.runtime_instance_id,rows[1].isolation.runtime_instance_id);
});
test('worker rejects reused session before sending second model request',async()=>{
 const clients=[],rows=[];
 await runner.runWorker([isolatedCase,isolatedCase,isolatedCase],{model:'haiku4.5',workingDir:'.',maxcases:3,timeout:1000},{launch:async()=>{const c=new FakeClient('same');clients.push(c);return c;},checkpoint:r=>rows.push(r)});
 assert.equal(clients.length,2);assert.equal(clients[1].runs,0);assert.match(rows[1].error,/reused session/i);
});
test('worker stops on missing summary, even without row error',async()=>{
 const clients=[];
 await runner.runWorker([isolatedCase,isolatedCase],{model:'haiku4.5',workingDir:'.',maxcases:2,timeout:1000},{launch:async()=>{const c=new FakeClient('s',[],'');clients.push(c);return c;},checkpoint:()=>{}});
 assert.equal(clients.length,1);
});
test('post-run history must contain exactly current user, not empty or prior users',async()=>{
 for(const bad of [[],[{role:'user',content:'wrong'}],[{role:'user',content:'hello'},{role:'user',content:'hello'}]]){
  const c=new FakeClient('post');c.getHistory=async()=>c.runs?bad:[];
  const r=await runner.runCase(c,isolatedCase,'haiku4.5','.',1000);
  assert.match(r.error,/post-run history/i);assert.equal(r.summary.status,'error');assert.equal(r.summary.firstAssistant,null);
 }
});

test('worker fingerprints actual runtime home and rejects reused launch homes',async()=>{
 const rows=[],clients=[];
 await runner.runWorker([isolatedCase,isolatedCase],{model:'haiku4.5',workingDir:'.',maxcases:2,timeout:1000},{launch:async()=>{const c=new FakeClient(`s${clients.length}`);c.instanceHome='/not-a-secret/fake-home';clients.push(c);return c;},checkpoint:r=>rows.push(r)});
 assert.equal(clients[1].runs,0);assert.match(rows[1].error,/reused runtime/i);
 assert.match(rows[0].isolation.runtime_instance_id,/^[a-f0-9]{64}$/);
 assert.ok(!JSON.stringify(rows).includes('/not-a-secret/fake-home'));
});
test('worker rejects absent runtime home identity before any model request',async()=>{
 const c=new FakeClient('missing');delete c.instanceHome;const rows=[];
 await runner.runWorker([isolatedCase],{model:'haiku4.5',workingDir:'.',maxcases:1,timeout:1000},{launch:async()=>c,checkpoint:r=>rows.push(r)});
 assert.equal(c.runs,0);assert.match(rows[0].error,/runtime.*identity/i);
});
test('native failure after selection stops worker rather than being observed',()=>{
 const events=[{ev:'tool_call',call_id:'a',name:'x',input:{}},{ev:'turn_stopped',reason:'failure'},{ev:'turn_done'}];
 assert.equal(summarize({events}).status,'error');
 events[1].reason='interrupted';
 assert.equal(summarize({events}).status,'error');
 assert.equal(summarize({events,cancellationRequested:true}).status,'observed');
});
