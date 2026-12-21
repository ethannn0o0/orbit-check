// Optional convenience runner for a pre-populated, private Windows runtime.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { access, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { ollama } from './ollama.mjs';
import { childEnv } from './opencode.mjs';

async function portNumber() {
  const s = createServer();
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  const port = s.address().port;
  await new Promise((ok) => s.close(ok));
  return port;
}

export async function withRuntime(directory, controller, callback) {
  if (process.platform !== 'win32' || !directory)
    throw Error('Usage on Windows: node bin/portable.mjs <runtime-directory> [model:tag]');
  const root = resolve(directory);
  const exe = join(root, 'runtime', 'ollama.exe');
  const oc = join(root, 'oc', 'opencode.exe');
  const models = join(root, 'models');
  for (const p of [exe, oc, models]) {
    try {
      await access(p);
    } catch {
      throw Error('未找到便携运行环境。请核对 runtime、oc 与 models 目录。');
    }
  }
  const port = await portNumber();
  const env = childEnv(join(root, 'oll-home'));
  for (const dir of [env.TEMP, env.APPDATA, env.LOCALAPPDATA]) await mkdir(dir, { recursive: true });
  Object.assign(env, {
    OLLAMA_HOST: '127.0.0.1:' + port,
    OLLAMA_MODELS: models,
    OLLAMA_NO_CLOUD: '1',
    OLLAMA_NUM_PARALLEL: '1',
    OLLAMA_MAX_LOADED_MODELS: '1',
    OLLAMA_KEEP_ALIVE: '1m',
    OLLAMA_CONTEXT_LENGTH: '65536',
  });
  const proc = spawn(exe, ['serve'], { env, cwd: root, stdio: 'ignore', windowsHide: true });
  let exited = false,
    ready = false;
  const finished = new Promise((ok) => {
    const close = () => {
      exited = true;
      ok();
    };
    proc.once('exit', close);
    proc.once('error', close);
  });
  const api = ollama(port);
  try {
    for (let n = 0; n < 100 && !exited && !controller.signal.aborted; n++) {
      await sleep(175);
      try {
        if ((await api('/api/version', null, 900)).version && !exited) {
          ready = true;
          break;
        }
      } catch {
        /* listener still starting */
      }
    }
    if (!ready || exited) throw Error('本地服务未能启动。');
    return await callback({ port, opencode: oc, api, signal: controller.signal });
  } finally {
    if (ready && !exited) {
      try {
        const live = await api('/api/ps', null, 3000);
        for (const item of live.models || []) {
          if (exited) break;
          await api('/api/generate', { model: item.name, keep_alive: 0, stream: false }, 10000);
        }
      } catch {
        /* stop the private service even if unloading failed */
      }
    }
    if (!exited) proc.kill();
    await finished;
  }
}
