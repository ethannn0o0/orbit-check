import { ollama, inventory, inspectModel, toolProbe, Problem, isModelId } from './ollama.mjs';
import { withWorkspace, client } from './opencode.mjs';
import { parseArgs } from 'node:util';

export const VERSION = '0.3.0';

export function parse(argv) {
  const { values: v, positionals } = parseArgs({
    args: argv, allowPositionals: true, options: {
      model: {type:'string',short:'m'}, port: {type:'string',default:'11434'},
      opencode: {type:'string'}, repeat: {type:'string',default:'1'},
      timeout: {type:'string',default:'180'}, out: {type:'string'},
      lang: {type:'string',default:'en'}, json: {type:'boolean'},
      help: {type:'boolean',short:'h'}, version: {type:'boolean',short:'v'}
    }
  });
  function integer(raw, max) {
    if (!/^[1-9]\d*$/.test(raw) || +raw > max) throw new Problem('USAGE');
    return +raw;
  }
  const command = v.version ? 'version' : v.help || !argv.length ? 'help' : positionals[0];
  if (!['run','doctor','list','help','version'].includes(command) || positionals.length>1 ||
      !['en','zh'].includes(v.lang) ||
      (['run','doctor'].includes(command) && !isModelId(v.model)) ||
      (command !== 'run' && v.repeat !== '1') || (command === 'list' && (v.out || v.model)))
    throw new Problem('USAGE');
  return {...v, command, port:integer(v.port,65535), repeat:integer(v.repeat,10),
    timeout:integer(v.timeout,900)*1000};
}

export async function check(opts, progress=()=>{}) {
  const api = ollama(opts.port,opts.signal);
  const report = {
    schema:1, version:VERSION, task:'EDIT-01', command:opts.command, utc:new Date().toISOString(),
    os:process.platform, arch:process.arch, ollama:null, opencode:null, model:null,
    requestedRuns:opts.command==='run'?opts.repeat:0, stages:[], ok:false
  };
  async function stage(id, fn, attempt=0) {
    opts.signal?.throwIfAborted();
    const record={id,attempt,ok:false};
    report.stages.push(record);
    const start = performance.now();
    try {
      await fn(record);
      record.ok = true;
      record.code = record.evidence?.toolErrors ? 'RECOVERED' : 'PASS';
    } catch (e) {
      if (!(e instanceof Problem)) throw e;
      record.code = e.code;
    } finally {
      record.ms = Math.round(performance.now()-start);
      if (record.code) progress(record);
    }
    return record.ok;
  }

  let models;
  const connected=await stage('server',async()=>{
    const data=await inventory(api);
    report.ollama=data.version;
    models=data.models;
  });
  if (!connected) return report;
  if (opts.command==='list') return {...report,ok:true,models:models.map(m=>m.name)};
  if (!await stage('model',async()=>{report.model=await inspectModel(api,models,opts.model)})) return report;
  const init = async ctx => {
    const oc=client(opts,ctx);
    report.opencode=await oc.prepare(report.model);
    return oc;
  };
  // A new profile, process, session and task file for every attempt.
  const rounds=Math.max(report.requestedRuns,1);
  for (let i=1;i<=rounds;i++) {
    const proceed = await withWorkspace(async ctx=>{
      let oc;
      if (!await stage('client', async()=>{oc=await init(ctx)},i)) return false;
      if (opts.command==='doctor') return true;
      if (i===1) {
        // Native API and OpenCode exercise different protocols. Measure both.
        await stage('native',()=>toolProbe(api,report.model,opts.timeout));
        const native=report.stages.at(-1);
        if (['TIMEOUT','OLL_IO','OLL_HTTP','OLL_DATA'].includes(native.code)) return false;
      }
      await stage('edit',record=>oc.edit(report.model,e=>{record.evidence=e}),i);
      return !['TIMEOUT','OC_UNEXPECTED'].includes(report.stages.at(-1).code);
    });
    if (!proceed) break;
  }
  report.ok = report.stages.every(s=>s.ok) &&
    report.stages.filter(s=>s.id==='edit').length===report.requestedRuns;
  return report;
}
