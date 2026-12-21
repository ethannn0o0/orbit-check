#!/usr/bin/env node
import { portal } from '../src/community.mjs';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';
import { readFile, mkdir, access } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { Library, readPack } from '../src/library.mjs';
import { makeDesktop } from '../src/desktop.mjs';
const { values: o } = parseArgs({
  options: {
    lab: { type: 'string' },
    opencode: { type: 'string' },
    port: { type: 'string', default: '11434' },
    forum: { type: 'string' },
    registry: { type: 'string' },
    db: { type: 'string' },
    listen: { type: 'string', default: '0' },
    lang: { type: 'string' },
    open: { type: 'boolean' },
    empty: { type: 'boolean' },
    offline: { type: 'boolean' },
    help: { type: 'boolean' },
    idle: { type: 'string', default: '0' },
  },
});
if (o.help) {
  console.log(
    'node bin/desktop.mjs [--open] [--lang zh|en] [--lab DIRECTORY | --opencode FILE --port 11434] [--offline | --registry HTTPS_ORIGIN] [--forum HTTPS_ORIGIN] [--db FILE] [--empty] [--listen 0] [--idle seconds]',
  );
  process.exit(0);
}
if (o.lang && !['zh', 'en'].includes(o.lang)) throw Error('Expected --lang zh or en');
const dbFile = resolve(o.db || join(homedir(), '.orbit-check', 'desktop.sqlite'));
await mkdir(dirname(dbFile), { recursive: true, mode: 0o700 });
const db = new Library(dbFile);
if (!o.empty)
  db.store(readPack(await readFile(new URL('../data/reference.json', import.meta.url), 'utf8')), 'lab');
let ended = false,
  last = Date.now();
function close() {
  if (ended) return;
  if (ui.busy()) {
    ui.abort();
    setTimeout(close, 350);
    return;
  }
  ended = true;
  ui.server.close(() => db.close());
}
const ui = await makeDesktop({
  ...o,
  registry: o.offline ? null : o.registry || portal,
  port: Number(o.port),
  db,
  onClose: close,
  ping: () => {
    last = Date.now();
  },
});
process.once('SIGINT', close);
process.once('SIGTERM', close);
ui.server.listen(Number(o.listen), '127.0.0.1', async () => {
  const url = 'http://127.0.0.1:' + ui.server.address().port + '/' + (o.lang ? '#' + o.lang : '');
  console.log('Orbit Check  ' + url);
  if (+o.idle > 0)
    setInterval(() => {
      if (!ui.busy() && Date.now() - last > Number(o.idle) * 1000) close();
    }, 5000).unref();
  if (!o.open) return;
  const launch = (exe, args) => {
    const p = spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: false });
    p.on('error', () => console.error('Open ' + url));
    p.unref();
  };
  if (process.platform === 'win32') {
    for (const root of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean)) {
      const edge = join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe');
      try {
        await access(edge);
        launch(edge, ['--app=' + url, '--window-size=1390,920']);
        return;
      } catch {}
    }
    launch('explorer.exe', [url]);
  } else launch(process.platform === 'darwin' ? 'open' : 'xdg-open', [url]);
});
