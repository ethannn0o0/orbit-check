import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm, readdir, lstat, readFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, isAbsolute, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Problem } from './ollama.mjs';

const task = 'Read orbit.txt using the read tool, then use the edit tool to replace exactly status=pending with status=ready. Preserve every other line. Save the file. Never print the edit as plain text. No commands. Stop when the edit succeeds.';

const permissions = [
  { action: '*', resource: '*', effect: 'deny' },
  { action: 'read', resource: 'orbit.txt', effect: 'allow' },
  { action: 'edit', resource: 'orbit.txt', effect: 'allow' }
];

export function config(model, port) {
  return {
    update: 'disable', share: 'disabled', snapshots: false, lsp: false, formatter: false,
    warming: false, model: 'orbit/' + model,
    providers: {
      orbit: {
        name: 'Orbit local', package: '@opencode/ai/providers/openai-compatible',
        env: ['ORBIT_LOCAL_KEY'], settings: { baseURL: 'http://127.0.0.1:' + port + '/v1' },
        models: { [model]: { name: model, capabilities: { tools: true },
          limit: { context: 65536, output: 4096 } } }
      }
    },
    permissions,
    agents: { orbit: { mode: 'primary', steps: 6,
      system: 'You edit a single practice text file. Use the read tool, then use the edit tool. Do not execute commands. Do not use any other file. Respond DONE when finished.'
    } }
  };
}

// Start with an allowlist. Do not forward cloud credentials or a parent OpenCode session.
export function childEnv(home) {
  const env = {};
  for (const k of ['SystemRoot','WINDIR','ComSpec','PATHEXT','LANG','LC_ALL','PATH']) {
    if (process.env[k]) env[k] = process.env[k];
  }
  return Object.assign(env, {
    HOME: home, USERPROFILE: home, APPDATA: join(home,'roaming'), LOCALAPPDATA: join(home,'local'),
    XDG_DATA_HOME: join(home,'data'), XDG_CONFIG_HOME: join(home,'config'),
    XDG_CACHE_HOME: join(home,'cache'), XDG_STATE_HOME: join(home,'state'),
    TEMP: join(home,'tmp'), TMP: join(home,'tmp'), TMPDIR: join(home,'tmp'),
    NO_COLOR: '1', ORBIT_LOCAL_KEY: 'ollama', GIT_TERMINAL_PROMPT:'0',
    OPENCODE_DISABLE_AUTOUPDATE: '1', OPENCODE_DISABLE_SHARE: '1',
    OPENCODE_DISABLE_DEFAULT_PLUGINS: '1', OPENCODE_DISABLE_MODELS_FETCH: '1',
    OPENCODE_DISABLE_PROJECT_CONFIG: '1', OPENCODE_DISABLE_CLAUDE_CODE: '1',
    OPENCODE_DISABLE_EXTERNAL_SKILLS: '1', OPENCODE_DISABLE_LSP_DOWNLOAD: '1'
  });
}

export async function withWorkspace(fn) {
  const base = await realpath(tmpdir());
  const root = await mkdtemp(join(base, 'orbit-check-'));
  try {
    const work = join(root, 'practice'), env = childEnv(join(root, 'profile'));
    const configDir = join(env.XDG_CONFIG_HOME, 'opencode');
    for (const dir of [work, configDir, env.TEMP, env.APPDATA, env.LOCALAPPDATA])
      await mkdir(dir, {recursive:true, mode:0o700});
    return await fn({work, env, configDir});
  } finally {
    if (dirname(root) !== base || !root.startsWith(join(base, 'orbit-check-'))) throw new Problem('CLEANUP');
    try { await rm(root, {recursive:true,force:true,maxRetries:6,retryDelay:180}); }
    catch { throw new Problem('CLEANUP'); }
  }
}

function runFile(bin, args, ctx, ms, signal) {
  return new Promise((ok, fail) => {
    const child = execFile(bin, args, {
      cwd: ctx.work, env: ctx.env, windowsHide: true, shell: false,
      maxBuffer: 4*1024*1024, encoding:'utf8', timeout:ms, signal
    }, (err, out) => {
      if (err) return fail(new Problem(err.code === 'ENOENT' ? 'OC_MISSING' :
        err.killed ? 'TIMEOUT' : 'OC_EXIT'));
      ok(out);
    });
    child.stdin?.end();
  });
}

export function parseEvidence(ndjson) {
  const counts = { reads:0, edits:0, toolErrors:0 };
  for (const raw of ndjson.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    let event;
    try { event = JSON.parse(raw); } catch { throw new Problem('OC_EVENTS'); }
    if (event?.type === 'error') throw new Problem('OC_EXIT');
    if (event?.type !== 'tool_use') continue;
    const {tool, state} = event.part ?? {};
    if (state?.status === 'error') { counts.toolErrors++; continue; }
    if (state?.status !== 'completed') continue;
    if (tool === 'read') counts.reads++;
    else if (['edit','write','patch'].includes(tool)) counts.edits++;
    else throw new Problem('OC_UNEXPECTED');
  }
  return counts;
}

export function verify(original, final, evidence) {
  const normalized = final.replace(/\r\n/g,'\n');
  if (normalized === original) throw new Problem('F01');
  if (normalized !== original.replace('status=pending', 'status=ready'))
    throw new Problem(normalized.split('\n').includes('status=ready') ? 'F02' : 'F03');
  if (!evidence.reads || !evidence.edits) throw new Problem('OC_EVENTS');
}

function binary(file) { return file ? resolve(file) : 'opencode'; }

async function versionOf(call) {
  const raw = (await call(['--version'])).trim();
  const version = raw.match(/^(?:opencode\s+)?v?(2\.\d+\.\d+[\w.-]*)$/i)?.[1];
  if (!version) throw new Problem('OC_VERSION');
  return version;
}

// Inspect only the native executable in a disposable profile. Do not send a prompt.
export async function probeClient(file) {
  try {
    const version = await withWorkspace(ctx =>
      versionOf(args => runFile(binary(file), args, ctx, 10000)));
    return { version };
  } catch (e) {
    return { error: e instanceof Problem ? e.code : 'OC_EXIT' };
  }
}

export function client(options, ctx) {
  const { port, signal, timeout } = options;
  const bin = binary(options.opencode);
  const call = (args, ms=20000) => runFile(bin, args, ctx, ms, signal);
  return {
    async prepare(model) {
      const version = await versionOf(call);
      const conf = config(model.name, port);
      const file = join(ctx.configDir,'opencode.json');
      await writeFile(file, JSON.stringify(conf), {flag:'wx',mode:0o600});
      let sources;
      const result = await call(['debug','config','--standalone']);
      try { sources = JSON.parse(result); } catch { throw new Problem('OC_CONFIG'); }
      if (!Array.isArray(sources) || sources.some(x => typeof x.path !== 'string' ||
          !isAbsolute(x.path) || ![ctx.configDir,file].includes(resolve(x.path)))) throw new Problem('OC_CONFIG');
      const active = sources.find(x => x.type === 'document' && resolve(x.path) === file)?.info;
      if (!isDeepStrictEqual(active?.permissions,permissions) ||
          active?.providers?.orbit?.settings?.baseURL !== conf.providers.orbit.settings.baseURL)
        throw new Problem('OC_CONFIG');
      const listed = (await call(['models','--standalone'])).split(/\s+/);
      if (!listed.includes(conf.model)) throw new Problem('OC_LIST');
      return version;
    },
    async edit(model, onEvidence) {
      const file = join(ctx.work,'orbit.txt');
      const original = 'task=' + randomUUID().slice(0,8) + '\nstatus=pending\nkeep=blue\n';
      await writeFile(file, original, {flag:'wx',mode:0o600});
      const events = await call(['run','--standalone','--agent','orbit','--model','orbit/'+model.name,
        '--format','json','--title','Orbit EDIT-01',task],timeout);
      const evidence = parseEvidence(events);
      onEvidence(evidence);
      const entries = await readdir(ctx.work);
      if (entries.length !== 1 || entries[0] !== 'orbit.txt') throw new Problem('F02');
      const stat = await lstat(file);
      if (!stat.isFile() || stat.nlink !== 1 || stat.size > 4096) throw new Problem('F02');
      verify(original, await readFile(file,'utf8'),evidence);
      return evidence;
    }
  };
}
