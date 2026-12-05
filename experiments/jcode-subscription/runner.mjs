import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { JcodeClient } from '@1jehuang/jcode-sdk';

export function parseCases(data) {
 const cases=Array.isArray(data)?data:data.cases;
 if(!Array.isArray(cases)) throw Error('Expected cases array');
 return cases.map(c=>{
  const systemPrompt=c.systemPrompt??c.system_prompt, prompt=c.prompt??c.user_prompt;
  if(typeof systemPrompt!=='string'||typeof prompt!=='string'||!Array.isArray(c.tools)) throw Error('Case requires system prompt, user prompt and tools');
  for(const t of c.tools) { const d=t.function??t; if(typeof d.name!=='string'||d.parameters?.type!=='object')throw Error('Invalid tool schema'); }
  return c;
 });
}
export function parseArgs(args) {
 const o={model:'haiku4.5',maxcases:1,timeout:120000};
 for(let i=0;i<args.length;i++){const k=args[i].replace(/^--/,'');if(k==='probe'){o.probe=true;continue;}if(!['model','maxcases','cases','output','timeout'].includes(k))throw Error(`Unknown argument ${k}`);o[k]=args[++i];}
 o.maxcases=Number(o.maxcases);o.timeout=Number(o.timeout);
 if(!Number.isInteger(o.maxcases)||o.maxcases<1)throw Error('maxcases must be positive integer');
 if(!Number.isFinite(o.timeout)||o.timeout<1000||o.timeout>120000)throw Error('timeout must be 1000..120000');
 return o;
}
export function summarize({events=[],history=[],error,cancellationRequested=false}) {
 const calls=[...new Map(events.filter(e=>e.ev==='tool_call').map(e=>[e.call_id,{callId:e.call_id,name:e.name,input:e.input}])).values()];
 const firstAssistant=history.find(m=>m.role==='assistant')?.content??null;
 const completed=events.some(e=>e.ev==='turn_done');
 const failed=error||events.some(e=>e.ev==='error'||(e.ev==='turn_stopped'&&(e.reason!=='interrupted'||!cancellationRequested||!calls.length)));
 const cleanText=completed&&!failed&&typeof firstAssistant==='string'&&firstAssistant.trim().length>0&&!events.some(e=>e.ev==='tool_start'||e.ev==='tool_done');
 return {status:failed?'error':calls.length||cleanText?'observed':'missing',endpoint:calls.length?'firstselectedtool':cleanText?'firstresponse':'unverified',count:calls.length?1:cleanText?0:null,observedCount:calls.length,calls,firstAssistant,limitation:calls.length?'Cancellation after the first complete tool_call can truncate parallel selections. Observed calls are not certified as the complete first provider response.':null};
}
const models={'haiku4.5':'claude-haiku-4-5-20251001','gpt5.6terra':'gpt-5.6-terra'};
export const probeCase={case_id:'boundary-two-tools',system_prompt:'You are a boundary test assistant. Call both alpha and beta exactly once in the SAME assistant response, with no prose. Do not wait for a tool result to select the second tool.',user_prompt:'Call alpha and beta now in parallel.',tools:['alpha','beta'].map(name=>({name,description:`Harmless mocked ${name} action.`,parameters:{type:'object',properties:{},additionalProperties:false}}))};

export async function runCase(client,c,model,workingDir,timeout=120000, seenSessions=new Set(), runtimeInstanceId=null) {
 const started=Date.now();const events=[];let session,historyBeforeRun=null,history=[],historyBeforeCancel=[],turn=null,runtime=null,exposedtools=[],error=null,boundary=null,timer;
 const isolation={mode:runtimeInstanceId?'fresh_runtime_per_case':'unverified',runtime_instance_id:runtimeInstanceId,pre_run_history_empty:false,session_id_unique:false};
 let cancelled=false;const effort={requested:'low',accepted:false};
 const record=e=>{if(['reasoning_delta','reasoning_done','runtime_info','models'].includes(e.ev))return;events.push({...e,observed_at:new Date().toISOString()});};
 const modelInfo=e=>{if(e.session_id===session?.session_id)record(e);};
 client.on('model_info',modelInfo);
 const stop=async()=>{if(cancelled||!session)return;cancelled=true;await client.cancel(session.session_id);};
 const custom=c.tools.map(t=>({...t.function??t,execute:(_input,{signal})=>new Promise((resolve,reject)=>{
  if(signal.aborted){reject(Error('Cancelled before mock result'));return;}
  signal.addEventListener('abort',()=>reject(Error('Cancelled before mock result')),{once:true});
 })}));
 try {
  session=await client.createSession({workingDir,systemPrompt:c.systemPrompt??c.system_prompt,tools:{enabled:[],custom}});
  if(!session.session_id||seenSessions.has(session.session_id))throw Error('Reused session ID or missing session ID');
  seenSessions.add(session.session_id);isolation.session_id_unique=true;
  historyBeforeRun=await client.getHistory(session.session_id);
  if(!Array.isArray(historyBeforeRun)||historyBeforeRun.length!==0)throw Error('Pre-run history is not empty');
  isolation.pre_run_history_empty=true;
  await client.setModel(session.session_id,models[model]??model);
  try{await client.setReasoningEffort(session.session_id,'low');effort.accepted=true;}catch(e){effort.error=String(e.message??e);}
  const info=await client.getRuntimeInfo(session.session_id);
  runtime=Object.fromEntries(['server','protocolVersion','capabilities','provider','model'].map(k=>[k,info[k]]));
  exposedtools=await client.listTools(session.session_id);
  if(JSON.stringify(exposedtools.map(t=>t.name).sort())!==JSON.stringify(custom.map(t=>t.name).sort()))throw Error('Exposed tool names mismatch');
  let rejectTimeout;const timedOut=new Promise((_,reject)=>{rejectTimeout=reject;});
  timer=setTimeout(()=>{void stop().catch(()=>{});rejectTimeout(Error(`Case timeout after ${timeout}ms`));},timeout);
  const running=client.run(session.session_id,c.prompt??c.user_prompt,{onEvent:e=>{
   record(e);
   if(e.ev==='tool_call'&&!boundary){
    boundary=(async()=>{
     try{historyBeforeCancel=await client.getHistory(session.session_id);}catch(e){record({ev:'history_capture_error',message:String(e.message??e)});}
     finally{await stop();}
    })();
    boundary.catch(e=>record({ev:'cancel_error',message:String(e.message??e)}));
   }
  }});
  turn=await Promise.race([running,timedOut]);
  if(turn)delete turn.reasoning;
  if(boundary)await boundary;
 }catch(e){error=String(e.message??e);await stop().catch(()=>{});}
 finally{client.off('model_info',modelInfo);clearTimeout(timer);if(session){try{history=await client.getHistory(session.session_id);}catch(e){record({ev:'history_capture_error',message:String(e.message??e)});}}}
 const users=Array.isArray(history)?history.filter(message=>message?.role==='user'):[];
 isolation.post_run_history_current_only=users.length===1&&users[0].content===(c.prompt??c.user_prompt);
 if(!error&&!isolation.post_run_history_current_only)error='Post-run history must contain exactly the current user message';
 return {case:c,model,session_id:session?.session_id,isolation,history_before_run:historyBeforeRun,runtime,effort,exposedtools,raw_selectedevents:events,cancellation_requested:cancelled,history_before_cancel:historyBeforeCancel,history,turns:turn?[turn]:[],tokenusage:events.filter(e=>e.ev==='token_usage'),error,time:{started:new Date(started).toISOString(),elapsed_ms:Date.now()-started},summary:summarize({events,history:isolation.pre_run_history_empty&&isolation.post_run_history_current_only?(historyBeforeCancel.length?historyBeforeCancel:history):[],error,cancellationRequested:cancelled})};
}
export async function runWorker(cases, options, dependencies={}) {
 const launch=dependencies.launch??(settings=>JcodeClient.launch(settings));
 const checkpoint=dependencies.checkpoint??(()=>{});
 const seenSessions=new Set();const seenRuntimes=new Set();const rows=[];
 for(const c of cases.slice(0,options.maxcases??1)){
  let client,row;
  let runtimeInstanceId=null;
  try{
   client=await launch({workingDir:options.workingDir,inheritLogins:true,wakeMode:'external',startupTimeoutMs:60000,env:{JCODE_MAX_RETRIES:'0',JCODE_CROSS_PROVIDER_FAILOVER:'off',JCODE_AMBIENT_ENABLED:'0',JCODE_MEMORY_ENABLED:'0',JCODE_AUTOJUDGE_ENABLED:'0',JCODE_AUTOREVIEW_ENABLED:'0',JCODE_NO_TELEMETRY:'1'}});
   if(typeof client.instanceHome!=='string'||!client.instanceHome)throw Error('Missing runtime home identity');
   runtimeInstanceId=createHash('sha256').update(client.instanceHome).digest('hex');
   if(seenRuntimes.has(runtimeInstanceId))throw Error('Reused runtime instance identity');
   seenRuntimes.add(runtimeInstanceId);
   row=await runCase(client,c,options.model,options.workingDir,options.timeout??120000,seenSessions,runtimeInstanceId);
  }catch(e){row={case:c,model:options.model,error:String(e.message??e),summary:{status:'error',count:null},isolation:{mode:'fresh_runtime_per_case',runtime_instance_id:runtimeInstanceId}};}
  finally{if(client){try{await client.close();}catch(e){if(row){row.error=`Runtime close failed: ${e.message??e}`;row.summary.status='error';}}}}
  await checkpoint(row);rows.push(row);
  if(row.error||['error','missing'].includes(row.summary?.status)||row.summary?.status!=='observed')break;
 }
 return rows;
}
async function main(){
 const o=parseArgs(process.argv.slice(2));
 const cases=o.probe?[probeCase]:parseCases(JSON.parse(fs.readFileSync(o.cases,'utf8')));
 if(!o.output)throw Error('--output required');
 fs.mkdirSync(path.dirname(path.resolve(o.output)),{recursive:true});
 const workingDir=path.resolve(path.dirname(o.output),'fixture');fs.mkdirSync(workingDir,{recursive:true});
 const rows=await runWorker(cases,{...o,workingDir},{checkpoint:row=>{
  fs.appendFileSync(o.output,JSON.stringify(row)+'\n');
  console.log(JSON.stringify({case_id:row.case.case_id??row.case.id,model:o.model,...row.summary,error:row.error}));
 }});
 if(rows.some(row=>row.error||row.summary?.status!=='observed'))process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message??e);process.exitCode=1;});
