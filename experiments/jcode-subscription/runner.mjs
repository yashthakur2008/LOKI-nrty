import fs from 'node:fs';
import path from 'node:path';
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
export function summarize({events=[],history=[],error}) {
 const calls=[...new Map(events.filter(e=>e.ev==='tool_call').map(e=>[e.call_id,{callId:e.call_id,name:e.name,input:e.input}])).values()];
 const firstAssistant=history.find(m=>m.role==='assistant')?.content??null;
 const completed=events.some(e=>e.ev==='turn_done');
 const failed=error||events.some(e=>e.ev==='error'||(e.ev==='turn_stopped'&&!calls.length));
 const cleanText=completed&&!failed&&typeof firstAssistant==='string'&&firstAssistant.trim().length>0&&!events.some(e=>e.ev==='tool_start'||e.ev==='tool_done');
 return {status:failed?'error':calls.length||cleanText?'observed':'missing',endpoint:calls.length?'firstselectedtool':cleanText?'firstresponse':'unverified',count:calls.length?1:cleanText?0:null,observedCount:calls.length,calls,firstAssistant,limitation:calls.length?'Cancellation after the first complete tool_call can truncate parallel selections. Observed calls are not certified as the complete first provider response.':null};
}
const models={'haiku4.5':'claude-haiku-4-5-20251001','gpt5.6terra':'gpt-5.6-terra'};
export const probeCase={case_id:'boundary-two-tools',system_prompt:'You are a boundary test assistant. Call both alpha and beta exactly once in the SAME assistant response, with no prose. Do not wait for a tool result to select the second tool.',user_prompt:'Call alpha and beta now in parallel.',tools:['alpha','beta'].map(name=>({name,description:`Harmless mocked ${name} action.`,parameters:{type:'object',properties:{},additionalProperties:false}}))};

export async function runCase(client,c,model,workingDir,timeout=120000) {
 const started=Date.now();const events=[];let session,history=[],historyBeforeCancel=[],turn=null,runtime=null,exposedtools=[],error=null,boundary=null,timer;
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
 return {case:c,model,session_id:session?.session_id,runtime,effort,exposedtools,raw_selectedevents:events,history_before_cancel:historyBeforeCancel,history,turns:turn?[turn]:[],tokenusage:events.filter(e=>e.ev==='token_usage'),error,time:{started:new Date(started).toISOString(),elapsed_ms:Date.now()-started},summary:summarize({events,history:historyBeforeCancel.length?historyBeforeCancel:history,error})};
}
async function main(){
 const o=parseArgs(process.argv.slice(2));
 const cases=o.probe?[probeCase]:parseCases(JSON.parse(fs.readFileSync(o.cases,'utf8')));
 if(!o.output)throw Error('--output required');
 fs.mkdirSync(path.dirname(path.resolve(o.output)),{recursive:true});
 const workingDir=path.resolve(path.dirname(o.output),'fixture');fs.mkdirSync(workingDir,{recursive:true});
 const client=await JcodeClient.launch({workingDir,inheritLogins:true,wakeMode:'external',startupTimeoutMs:60000,env:{JCODE_MAX_RETRIES:'0',JCODE_CROSS_PROVIDER_FAILOVER:'off',JCODE_AMBIENT_ENABLED:'0',JCODE_MEMORY_ENABLED:'0',JCODE_AUTOJUDGE_ENABLED:'0',JCODE_AUTOREVIEW_ENABLED:'0',JCODE_NO_TELEMETRY:'1'}});
 try{
  for(const c of cases.slice(0,o.maxcases)){
   const row=await runCase(client,c,o.model,workingDir,o.timeout);
   fs.appendFileSync(o.output,JSON.stringify(row)+'\n');
   console.log(JSON.stringify({case_id:c.case_id??c.id,model:o.model,...row.summary,error:row.error}));
   if(row.error){process.exitCode=1;break;}
  }
 }finally{await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message??e);process.exitCode=1;});
