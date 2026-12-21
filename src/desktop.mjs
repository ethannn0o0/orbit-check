import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { totalmem } from 'node:os';
import { join } from 'node:path';
import { probeClient } from './opencode.mjs';
import { check, parse, VERSION } from './check.mjs';
import { withRuntime } from './runtime.mjs';
import { ollama, inventory, isModelId, isCloud } from './ollama.mjs';
import { normalize, readPack, pack } from './library.mjs';
import { isPreview, forumCard } from './forum.mjs';
import { portal, project } from './community.mjs';
import { send, jsonBody, endpoint, refresh, submit, fetchRecord } from './registry.mjs';
import { label } from './labels.mjs';

export async function deviceInfo() {
  const ramGiB = Math.round(totalmem() / 1073741824);
  try {
    const exe =
      process.platform === 'win32'
        ? join(process.env.SystemRoot, 'System32', 'nvidia-smi.exe')
        : 'nvidia-smi';
    const { stdout } = await promisify(execFile)(
      exe,
      ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'],
      { windowsHide: true, timeout: 3000 },
    );
    const [gpu, mb] = stdout
      .split(/\r?\n/)[0]
      .split(',')
      .map((x) => x.trim());
    if (/^[A-Za-z0-9 .()_+-]{2,70}$/.test(gpu) && /^\d{1,6}$/.test(mb))
      return { gpu, vramMiB: +mb, ramGiB };
  } catch {
    /* Non-NVIDIA or unavailable utility. */
  }
  return { gpu: null, vramMiB: 0, ramGiB };
}

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/src/community.mjs', ['../src/community.mjs', 'text/javascript']],
  ['/src/discussion.mjs', ['../src/discussion.mjs', 'text/javascript']],
  ['/orbit.svg', ['orbit.svg', 'image/svg+xml']],
]);
export async function makeDesktop({
  db,
  lab,
  port = 11434,
  opencode,
  forum = project,
  registry,
  onClose = () => {},
  ping = () => {},
}) {
  const home = forum === project ? project : endpoint(forum);
  db.forum = home;
  const remote = registry === portal ? portal : registry ? endpoint(registry) : null;
  const device = { ...(await deviceInfo()), requestedContext: lab ? 65536 : 0 };
  let job = null,
    control = null,
    reading = false;
  const runtime = (ac, fn) =>
    lab
      ? withRuntime(lab, ac, fn)
      : fn({ port, opencode, api: ollama(port, ac.signal), signal: ac.signal });
  const busy = () => reading || job?.running;
  const find = (id) => {
    const row = db.find(id);
    if (!row) throw Error('UNKNOWN_RECORD');
    return row;
  };
  const run = async (task, ac, model, n) => {
    try {
      await runtime(ac, async (ctx) => {
        const opts = parse([
          'run',
          '--port',
          String(ctx.port),
          '-m',
          model,
          '--repeat',
          String(n),
          ...(ctx.opencode ? ['--opencode', ctx.opencode] : []),
        ]);
        const report = await check({ ...opts, signal: ac.signal }, (s) => task.stages.push(s));
        ac.signal.throwIfAborted();
        if (report.stages.at(-1)?.id === 'edit') {
          task.result = db.store([{ report, device }], 'local').ids[0];
        } else task.error = report.stages.at(-1)?.code || 'INTERNAL';
      });
    } catch (e) {
      task.error = ac.signal.aborted
        ? 'CANCELLED'
        : e.message === 'INVALID_RECORD'
          ? 'INVALID_RECORD'
          : 'INTERNAL';
    } finally {
      task.running = false;
      control = null;
    }
  };
  const server = createServer(async (req, res) => {
    const host = '127.0.0.1:' + server.address().port;
    const origin = 'http://' + host;
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'",
    );
    // Opening the static shell from a desktop launcher or a browser extension
    // can be a cross-site navigation. No data or actions are served on GET.
    if (req.headers.host !== host) return send(res, { error: 'LOCAL_ONLY' }, 403);
    try {
      if (req.method === 'GET' && assets.has(req.url)) {
        const [name, type] = assets.get(req.url);
        const buf = await readFile(new URL('../ui/' + name, import.meta.url));
        res.writeHead(200, {
          'Content-Type': type + '; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        return res.end(buf);
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['x-orbit'] !== 'desktop' ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      )
        return send(res, { error: 'LOCAL_ONLY' }, 403);
      const data = await jsonBody(req, 4 * 1024 * 1024);
      const path = req.url;
      ping();
      if (path === '/api/state')
        return send(res, {
          version: VERSION,
          device,
          rows: db.rows(),
          job,
          forum: home,
          registry: remote,
          portable: !!lab,
          preview: isPreview(home),
        });
      if (path === '/api/job') return send(res, { job });
      if (path === '/api/exit') {
        if (busy()) return send(res, { error: 'BUSY' }, 409);
        send(res, { ok: true });
        setImmediate(onClose);
        return;
      }
      if (path === '/api/cancel') {
        control?.abort();
        return send(res, { ok: true });
      }
      if (path === '/api/models') {
        if (busy()) return send(res, { error: 'BUSY' }, 409);
        reading = true;
        try {
          const [info, client] = await runtime(new AbortController(), (ctx) => Promise.all([
            inventory(ctx.api).catch((err) => ({ error: err.code || 'OLL_IO', version: null, models: [] })),
            probeClient(ctx.opencode),
          ]));
          return send(res, {
            version: info.version,
            error: info.error,
            client,
            models: info.models.map((m) => ({
              name: m.name,
              bytes: Number(m.size) || 0,
              digest: m.digest?.slice(0, 12),
              quant: m.details?.quantization_level,
            })),
          });
        } finally {
          reading = false;
        }
      }
      if (path === '/api/run') {
        if (busy()) return send(res, { error: 'BUSY' }, 409);
        if (!isModelId(data.model) || isCloud({ name: data.model }) || ![1, 3, 5].includes(data.repeat))
          throw Error('INVALID_RECORD');
        control = new AbortController();
        job = {
          running: true,
          model: data.model,
          repeat: data.repeat,
          stages: [],
          utc: new Date().toISOString(),
        };
        void run(job, control, data.model, data.repeat);
        return send(res, { job }, 202);
      }
      if (path === '/api/import') {
        const fromLink =
          remote === portal &&
          data.confirm !== true &&
          typeof data.text === 'string' &&
          data.text.trim().startsWith(portal + '/r/');
        const rows = fromLink ? [await fetchRecord(data.text)] : readPack(data.text);
        if (data.confirm !== true)
          return send(res, {
            count: rows.length,
            ...(fromLink ? { snapshot: JSON.stringify(pack(rows)) } : {}),
            models: [...new Set(rows.map((x) => x.report.model.name))],
          });
        return send(res, db.store(rows));
      }
      if (path === '/api/export') {
        const chosen = data.ids;
        if (!Array.isArray(chosen) || !chosen.length || chosen.length > 500)
          throw Error('INVALID_RECORD');
        if (new Set(chosen).size !== chosen.length) throw Error('INVALID_RECORD');
        const rows = chosen.map(find);
        return send(
          res,
          pack(rows.map((row) => ({ ...row, device: data.hardware === true ? row.device : null }))),
        );
      }
      if (path === '/api/link') {
        db.attach(data.id, data.topic);
        return send(res, { ok: true });
      }
      if (path === '/api/forum')
        return send(
          res,
          forumCard(find(data.id), data.lang, home, data.hardware === true, data.includeRecord === true),
        );
      if (path === '/api/submit' && remote && remote !== portal && data.confirm === true) {
        const row = find(data.id);
        if (row.origin !== 'local') throw Error('LOCAL_RESULTS_ONLY');
        return send(
          res,
          await submit(
            remote,
            normalize({ ...row, device: data.hardware === true ? row.device : null }),
          ),
        );
      }
      if (path === '/api/sync' && remote) return send(res, await refresh(remote, db));
      return send(res, { error: 'NOT_FOUND' }, 404);
    } catch (e) {
      const code = [
        'INVALID_RECORD',
        'LOCAL_RESULTS_ONLY',
        'TOO_LARGE',
        'REGISTRY',
        'REGISTRY_LIMIT',
      ].includes(e.message)
        ? e.message
        : e.code === 'OLL_IO'
          ? 'OLL_IO'
          : 'REQUEST_FAILED';
      if (!res.headersSent) send(res, { error: code, info: label(code, 'en') }, 400);
    }
  });
  return { server, busy, abort: () => control?.abort() };
}
