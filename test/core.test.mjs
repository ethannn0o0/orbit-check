import {test} from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { stat, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse, check } from '../src/check.mjs';
import { withWorkspace, config, parseEvidence, verify, childEnv } from '../src/opencode.mjs';
import { inventory, inspectModel, ollama, validateTool, toolProbe } from '../src/ollama.mjs';
import { save, htmlReport, totals } from '../src/report.mjs';

const model = {name:'test:4b',tools:true};
const valid = {tool_calls:[{function:{name:'lookup_label',arguments:{id:'orbit'}}}]};
const task='task=abcd\nstatus=pending\nkeep=blue\n';
const correct=task.replace('pending','ready');
const count={reads:1,edits:1,toolErrors:0};
const event=(tool,status='completed')=>JSON.stringify({type:'tool_use',part:{tool,state:{status}}});

test('CLI validates limits and accepts only local numeric ports',()=>{
  assert.equal(parse(['run','-m',model.name,'--repeat','3']).repeat,3);
  for (const args of [['--model','-bad'],['--port','0'],['--port','65536'],['--port','example.com'],
    ['--repeat','11'],['--repeat','-1'],['--lang','invalid'],['--timeout','1.5']])
    assert.throws(()=>parse(['run','-m',model.name,...args]));
  assert.throws(()=>parse(['run']));
  assert.throws(()=>parse(['doctor','-m','foo/../x']));
  assert.throws(()=>parse(['list','--repeat','2']));
  assert.throws(()=>parse(['exec']));
});
test('no inherited credentials or OpenCode connection',()=>{
  const env=childEnv('/temporary');
  assert.equal(env.OPENAI_API_KEY,undefined);
  assert.equal(env.OPENCODE_SERVER_URL,undefined);
  assert.equal(env.HTTP_PROXY,undefined);
  assert.equal(env.HOME,'/temporary');
});
test('config denies by default and limits edits to the exercise',()=>{
  const cfg=config('test:4b',1111);
  assert.deepEqual(cfg.permissions.map(p=>[p.action,p.resource,p.effect]),[
    ['*','*','deny'],['read','orbit.txt','allow'],['edit','orbit.txt','allow']
  ]);
  assert.equal(cfg.providers.orbit.settings.baseURL,'http://127.0.0.1:1111/v1');
  assert.equal(cfg.share,'disabled');
});
test('one well-formed inert tool call required',()=>{
  validateTool(valid);
  for (const bad of [null,{}, {content:'lookup_label()'}, {tool_calls:[]},
    {tool_calls:[...valid.tool_calls,...valid.tool_calls]}, {tool_calls:[{function:{name:'other'}}]},
    {tool_calls:[{function:{name:'lookup_label',arguments:{id:'orbit',extra:true}}}]}])
    assert.throws(()=>validateTool(bad));
});
test('models without tool support skip the native inference request',async()=>{
  await assert.rejects(toolProbe(()=>assert.fail(),{tools:false},10),{code:'NO_TOOLS'});
});
test('cloud tags, remote metadata and missing models never reach inference',async()=>{
  let count=0;
  const inspect=async()=>{ count++; return {remote_model:'anything'} };
  await assert.rejects(inspectModel(inspect,[],'foo:cloud'),{code:'CLOUD'});
  await assert.rejects(inspectModel(inspect,[],'missing'),{code:'MISSING'});
  assert.equal(count,0);
  await assert.rejects(inspectModel(inspect,[model],model.name),{code:'CLOUD'});
  assert.equal(count,1);
});
test('local inventory, latest alias and synthetic tool parameters',async()=>{
  const api=async(path,body)=>{
    if(path==='/api/version')return {version:'0.40.25'};
    if(path==='/api/tags')return {models:[{name:'demo:latest'},{name:'offline:cloud'},{name:'hosted',remote_host:'remote'}]};
    if(path==='/api/show')return {capabilities:['tools'],details:{quantization_level:'Q4'}};
    assert.equal(path,'/api/chat');
    assert.equal(body.model,'demo:latest');
    assert.equal(body.tools.length,1);
    assert.equal(body.stream,false);
    return {message:valid};
  };
  const result=await inventory(api);
  assert.deepEqual(result.models.map(x=>x.name),['demo:latest']);
  await toolProbe(api,await inspectModel(api,result.models,'demo'),100);
});
test('non-200 responses are rejected without following a redirect',async t=>{
  let received=0;
  const server=createServer((req,res)=>{
    received++; res.writeHead(302,{Location:'/target'});res.end();
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  t.after(()=>server.close());
  await assert.rejects(ollama(server.address().port)('/api/version'),{code:'OLL_HTTP'});
  assert.equal(received,1);
});
test('deadline is enforced',async t=>{
  const server=createServer(()=>{});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  t.after(()=>{server.closeAllConnections();server.close()});
  await assert.rejects(ollama(server.address().port)('/api/version',undefined,45),{code:'TIMEOUT'});
});
test('real NDJSON layout preserves recovered failures, drops raw tool inputs',()=>{
  const evidence=parseEvidence([event('read'),event('edit','error'),event('edit')].join('\n'));
  assert.deepEqual(evidence,{...count,toolErrors:1});
  assert.throws(()=>parseEvidence('not json'),{code:'OC_EVENTS'});
  assert.throws(()=>parseEvidence(event('shell')),{code:'OC_UNEXPECTED'});
  assert.throws(()=>parseEvidence('{"type":"error"}'),{code:'OC_EXIT'});
});
test('disk contents and a real read plus edit must both agree',()=>{
  verify(task,correct,count);
  verify(task,correct.replaceAll('\n','\r\n'),count);
  assert.throws(()=>verify(task,task,count),{code:'F01'});
  assert.throws(()=>verify(task,correct+'extra',count),{code:'F02'});
  assert.throws(()=>verify(task,correct.replace('blue','pink'),count),{code:'F02'});
  assert.throws(()=>verify(task,task.replace('pending','oops'),count),{code:'F03'});
  assert.throws(()=>verify(task,correct,{edits:0,reads:1}),{code:'OC_EVENTS'});
});
test('workspace removed after failure',async()=>{
  let temp;
  await assert.rejects(withWorkspace(async ctx=>{
    temp=ctx.work;
    assert.deepEqual(await readdir(temp),[]);
    await writeFile(join(temp,'orbit.txt'),'scratch');
    throw new Error('expected');
  }),/expected/);
  await assert.rejects(stat(temp),{code:'ENOENT'});
});
test('absent model stops before spawning any external program',async t=>{
  const server=createServer((req,res)=>{
    res.end(JSON.stringify(req.url==='/api/version'?{version:'1.0.0'}:{models:[]}));
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));t.after(()=>server.close());
  const r=await check(parse(['run','--model','missing','--port',String(server.address().port)]));
  assert.equal(r.ok,false);assert.equal(r.stages.at(-1).code,'MISSING');
  assert.equal(totals(r).ran,0);
});
test('report output is escaped, minimal and never overwrites',async()=>{
  const r={model:{name:'<script>test</script>'},command:'run',requestedRuns:1,stages:[
    {id:'edit',code:'RECOVERED',ok:true,attempt:1,ms:45,evidence:{...count,toolErrors:1}}],ok:true};
  assert.equal(totals(r).recovered,1);
  assert(!htmlReport(r,'en').includes('<script>'));
  await withWorkspace(async ctx=>{
    const out=join(ctx.work,'result');
    await save(r,'zh',out);
    assert.deepEqual((await readdir(out)).sort(),['index.html','reply.md','report.json']);
    assert.deepEqual(JSON.parse(await readFile(join(out,'report.json'),'utf8')),r);
    await assert.rejects(save(r,'en',out),{code:'OUTPUT'});
  });
});
