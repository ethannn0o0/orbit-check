import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Problem } from './ollama.mjs';
import { label } from './labels.mjs';

export function totals(r) {
  const rows=r.stages.filter(s=>s.id==='edit');
  return {passed:rows.filter(s=>s.ok).length, ran:rows.length,
    recovered:rows.filter(s=>s.code==='RECOVERED').length};
}

export function summary(r,lang) {
  const t=totals(r), zh=lang==='zh';
  const status = r.ok ? (zh?'通过':'Passed') : (zh?'需检查':'Needs review');
  if (r.command!=='run') return status;
  return status+' · '+(zh?'文件实测成功 ':'Edits passed ')+t.passed+'/'+r.requestedRuns+
    (zh?' · 完成 ':' · Ran ')+t.ran+(zh?' · 纠错后通过 ':' · Recovered ')+t.recovered;
}

export function stageText(s,lang) {
  return label(s.id,lang)+(s.attempt?' #'+s.attempt:'')+' · '+s.code+' · '+s.ms+' ms';
}

function device(r) {
  return [r.os+' / '+r.arch, r.model?.name, r.model?.quant,r.model?.digest,
    r.ollama?'Ollama '+r.ollama:null, r.opencode?'OpenCode '+r.opencode:null].filter(Boolean);
}

export function markdown(r,lang) {
  return [
    '## Orbit Check '+r.version+' · '+r.task+' · '+r.command,
    '',r.utc,'',device(r).join(' · '),'','**'+summary(r,lang)+'**','',
    ...r.stages.map(s=>'- '+stageText(s,lang)+(s.evidence?' · read '+s.evidence.reads+' / edit '+s.evidence.edits+' / errors '+s.evidence.toolErrors:'')+
      (!s.ok?' — '+label(s.code,lang):'')),
    '',lang==='zh'?'独立临时配置。模型标签可能包含自定义名称，分享前请检查。':'Isolated test profile. Check for private model names before sharing.',
    '',lang==='zh'?'我改变的一项设置及复测结果：____':'One change and retest result ____',''
  ].join('\n');
}

const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function htmlReport(r,lang) {
  const T=(zh,en)=>lang==='zh'?zh:en;
  const rows = r.stages.map(s=>{
    const title=label(s.id,lang)+(s.attempt?' · '+s.attempt:'');
    const note=s.evidence
      ? T('读取 '+s.evidence.reads+' 次 · 修改 '+s.evidence.edits+' 次 · 工具报错 '+s.evidence.toolErrors+' 次',
          s.evidence.reads+' reads · '+s.evidence.edits+' edits · '+s.evidence.toolErrors+' tool errors')
      : '';
    return '<li><div><strong>'+esc(title)+'</strong><small>'+esc(note)+'</small>'+
      (s.ok?'':'<p>'+esc(label(s.code,lang))+'</p>')+'</div><div class="end"><b class="'+
      (s.ok?(s.code==='RECOVERED'?'retry':'good'):'bad')+'">'+esc(s.code)+'</b><small>'+s.ms+' ms</small></div></li>';
  }).join('');
  return `<!doctype html>
<html lang="${T('zh-CN','en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>Orbit Check · ${esc(r.model?.name??r.task)}</title>
<style>
*{box-sizing:border-box}body{background:#f7f6f0;color:#19394a;font:15px/1.55 system-ui,sans-serif;margin:0}main{max-width:880px;margin:auto;padding:28px 4%}header,li{display:flex;align-items:center;justify-content:space-between;gap:12px}header{margin-bottom:18px;font-size:19px;font-weight:750}em{color:#ec652d;font-style:normal}article{border-radius:18px;background:#163747;color:white;padding:26px}h1{font-size:clamp(24px,4vw,36px);margin:8px 0 3px;overflow-wrap:anywhere}article small{color:#bde1df}article p{margin:12px 0 0;color:#ffdda1;font-weight:650}small{display:block;color:#516d79;font-size:13px}ul,details{background:white;padding:0 22px;border:1px solid #dfe5df;border-radius:15px}li{padding:13px 0;border-bottom:1px solid #e3ebe9}li:last-child{border:0}li p{font-size:14px;margin:5px 0 0}b{font:600 13px/1.4 monospace;border-radius:6px;display:inline-block;padding:3px 8px}.good{color:#155e53;background:#dff4ea}.bad{color:#912b0c;background:#ffe7db}.retry{color:#805012;background:#fff2cd}.end{text-align:right}details{padding:16px 20px;margin:16px 0}summary{cursor:pointer;font-weight:bold}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}footer{margin-top:15px}@media(max-width:500px){article{padding:19px}ul{padding:0 14px}header{flex-wrap:wrap}b{font-size:11px}li{gap:5px}strong{font-size:14px}}
</style></head><body><main><header><div><em>◉</em> Orbit Check</div><small>${esc(r.utc)}</small></header>
<article><small>${esc(r.task+' / '+r.command+'  ·  v'+r.version)}</small><h1>${esc(r.model?.name||T('连接检查','Connection check'))}</h1>
<small>${device(r).filter(v=>v!==r.model?.name).map(esc).join(' · ')}</small><p>${esc(summary(r,lang))}</p></article>
<ul>${rows}</ul><small>${T('使用独立配置。文件实测同时核对工具事件与磁盘内容。耗时包含客户端启动或模型加载。','Isolated profile. Edit checks require tool evidence and correct file contents. Timings may include startup and model loading.')}</small>
<details><summary>${T('查看可分享的 Markdown 草稿','View Markdown draft')}</summary><pre>${esc(markdown(r,lang))}</pre></details>
<footer><small>${T('仅保存在本机，没有自动投稿。分享前请检查模型标签。','Saved locally. Review model names before sharing. No automatic posting.')}</small></footer>
</main></body></html>`;
}

export async function save(r,lang,dir) {
  try {
    // Never replace an existing report or user directory.
    await mkdir(dir, {mode:0o700});
    for (const [file, content] of [['report.json',JSON.stringify(r,null,2)+'\n'],
      ['reply.md',markdown(r,lang)],['index.html',htmlReport(r,lang)]]) {
      await writeFile(join(dir,file),content,{flag:'wx',mode:0o600});
    }
  } catch { throw new Problem('OUTPUT'); }
}
