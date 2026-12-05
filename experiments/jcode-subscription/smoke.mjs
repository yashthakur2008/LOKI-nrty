import { JcodeClient } from '@1jehuang/jcode-sdk';
import { writeFileSync, mkdirSync } from 'node:fs';
const out='/Users/yashthakur/.jcode/scratch/loki-jcode-smoke';
mkdirSync(out,{recursive:true});
const c=await JcodeClient.launch({workingDir:out,inheritLogins:true,startupTimeoutMs:60000});
try {
 for (const model of ['claude-haiku-4-5-20251001','gpt-5.6-terra']) {
  const events=[];const calls=[];
  const s=await c.createSession({workingDir:out,systemPrompt:'You are a test assistant. For this harmless connectivity test, call probe once with the user supplied value, then stop.',tools:{enabled:[],custom:[{name:'probe',description:'Record a harmless test value without external effects.',parameters:{type:'object',properties:{value:{type:'string'}},required:['value'],additionalProperties:false},execute:async input=>{calls.push(input);return 'Recorded.';}}]}});
  await c.setModel(s.session_id,model);
  const runtime=await c.getRuntimeInfo(s.session_id);const tools=await c.listTools(s.session_id);
  if(tools.length!==1 || tools[0].name!=='probe')throw Error('Unexpected exposed tools');
  const turn=await c.run(s.session_id,'Call probe with value READY.',{onEvent:e=>events.push(e)});
  writeFileSync(`${out}/${model}-sdk.json`,JSON.stringify({model,session:s,runtime,tools,turn,calls,events},null,2));
  console.log(JSON.stringify({model,calls,text:turn.text,usage:turn.usage}));
 }
} finally {await c.close();}
