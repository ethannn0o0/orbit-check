#!/usr/bin/env node
import { mkdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { check, parse } from '../src/check.mjs';
import { label } from '../src/labels.mjs';
import { save, stageText, summary } from '../src/report.mjs';
import { withRuntime } from '../src/runtime.mjs';

async function portable() {
  const model = process.argv[3] || 'qwen3.5:4b';
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  console.log('Orbit Check · ' + model + ' · 正在启动独立的本地 Ollama，首次加载可能需要几分钟。');
  try {
    await withRuntime(process.argv[2], controller, async ({ port, opencode: oc }) => {
      const opts = parse(['run', '-m', model, '--opencode', oc, '--port', String(port), '--lang', 'zh']);
      opts.signal = controller.signal;
      const result = await check(opts, (s) => {
        console.log((s.ok ? '✓ ' : '× ') + stageText(s, 'zh'));
        if (!s.ok) console.log('  ' + label(s.code, 'zh'));
      });
      controller.signal.throwIfAborted();
      const dir = resolve('reports', 'orbit-' + result.utc.replace(/[:.]/g, '-'));
      await mkdir(dirname(dir), { recursive: true });
      await save(result, 'zh', dir);
      console.log(summary(result, 'zh'));
      console.log('报告  ' + join(dir, 'index.html'));
      if (!result.ok) process.exitCode = 1;
    });
  } finally {
    process.removeListener('SIGINT', cancel);
    process.removeListener('SIGTERM', cancel);
    console.log('临时 Ollama 已关闭。');
  }
}
portable().catch((e) => {
  console.error(e.name === 'AbortError' ? '已取消。' : e.message);
  process.exitCode = 2;
});
