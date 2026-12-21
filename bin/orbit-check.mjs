#!/usr/bin/env node
import { parse, check, VERSION } from '../src/check.mjs';
import { Problem } from '../src/ollama.mjs';
import { label } from '../src/labels.mjs';
import { save, stageText, summary } from '../src/report.mjs';

const help = `Orbit Check ${VERSION} · Node.js 22.14+ · OpenCode 2.x
  orbit-check list
  orbit-check doctor --model qwen3.5:4b
  orbit-check run --model qwen3.5:4b --repeat 3 --out my-results

list       Local Ollama tags only
doctor     Confirm the model in a fresh, temporary OpenCode profile
run        Test the native Ollama API and verify a real edit in a temporary folder

  -m, --model NAME     Exact local Ollama tag
  --opencode PATH      Native OpenCode executable (default: opencode on PATH)
  --port NUMBER        127.0.0.1 Ollama port (default: 11434)
  --timeout SECONDS    Inference deadline per probe, 1–900 (default: 180)
  --repeat N           Independent edit attempts, 1–10 (default: 1)
  --lang en|zh         Output language
  --json               JSON on stdout
  --out NEW_DIRECTORY  Write HTML, JSON and Markdown. Parent must exist.
  -h, --help           Show usage
  -v, --version        Show version

No auto-downloads or posting. Use trusted local software. A temporary profile is not an OS sandbox.`;

async function main() {
  let opts;
  const stop=new AbortController();
  const abort=()=>stop.abort();
  process.once('SIGINT',abort);
  process.once('SIGTERM',abort);
  try {
    try { opts=parse(process.argv.slice(2)); } catch { throw new Problem('USAGE'); }
    if (opts.command==='help') return console.log(help);
    if (opts.command==='version') return console.log(VERSION);
    const zh=opts.lang==='zh';
    opts.signal=stop.signal;
    if (!opts.json) console.error('Orbit Check '+VERSION+'  /  '+opts.command);
    const r=await check(opts,s=>{
      if (!opts.json) {
        console.error((s.ok?'✓ ':'× ')+stageText(s,opts.lang));
        if (!s.ok) console.error('  '+label(s.code,opts.lang));
      }
    });
    stop.signal.throwIfAborted();
    if (opts.out) await save(r,opts.lang,opts.out);
    if (opts.json) console.log(JSON.stringify(r,null,2));
    else if (r.models) console.log(r.models.join('\n') || (zh?'没有本地模型':'No local models'));
    else {
      console.log([r.model?.name,r.model?.quant,r.ollama&&'Ollama '+r.ollama,r.opencode&&'OpenCode '+r.opencode].filter(Boolean).join(' · '));
      console.log(summary(r,opts.lang));
      if (opts.out) console.log(opts.out+'/index.html');
    }
    if (!r.ok) process.exitCode=1;
  } catch (e) {
    if (stop.signal.aborted) { process.exitCode=130; return; }
    const code=e instanceof Problem?e.code:'INTERNAL';
    if(opts?.json) console.log(JSON.stringify({ok:false,code}));
    else console.error(code+' · '+label(code,opts?.lang));
    process.exitCode=2;
  } finally {
    process.removeListener('SIGINT',abort);
    process.removeListener('SIGTERM',abort);
  }
}
await main();
