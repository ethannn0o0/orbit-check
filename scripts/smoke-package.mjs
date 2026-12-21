// Test the release asset, without system-wide changes or real inference.
import { spawn, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { existsSync, readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
const [dir, target, hashes] = process.argv.slice(2);
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;
const win = process.platform === 'win32';
const native = (win ? 'win' : process.platform) + '-' + process.arch;
assert.equal(target, native);
const pack = 'Orbit-Check-' + version + '-' + target + (win ? '.zip' : '.tar.gz');
const dist = resolve(dir);
const sum = (name) =>
  createHash('sha256')
    .update(readFileSync(join(dist, name)))
    .digest('hex');
if (hashes) assert.equal(sum('SHA256SUMS.txt'), hashes);
for (const filename of [pack, 'install.sh']) {
  assert.ok(
    readFileSync(join(dist, 'SHA256SUMS.txt'), 'utf8')
      .split(/\r?\n/)
      .includes(sum(filename) + '  ' + filename),
  );
}

const home = mkdtempSync(join(tmpdir(), 'Orbit check QA '));
const env = { ...process.env, HOME: home, USERPROFILE: home, ORBIT_CHECK_NO_OPEN: '1' };
const src = join(home, 'Orbit-Check');
const db = join(src, 'qa.sqlite');
const installer = join(dist, 'install.sh');
const archive = join(dist, pack);
const installed = join(home, '.local/bin/orbit-check');
const shell = (file, args = []) =>
  win ? [process.env.ComSpec, ['/d', '/c', 'call "' + file + '" ' + args.join(' ')]] : [file, args];
function run([file, args], cwd = home, success = true) {
  const r = spawnSync(file, args, {
    env,
    cwd,
    encoding: 'utf8',
    timeout: 115000,
    windowsHide: true,
    windowsVerbatimArguments: win && file === process.env.ComSpec,
  });
  if (success) assert.equal(r.status, 0, r.error?.message || r.stdout + '\n' + r.stderr);
  else assert.notEqual(r.status, 0);
  return r.stdout;
}
async function start(cwd, installedMode) {
  const cmd = shell(win ? 'Start Orbit Check.cmd' : installedMode ? installed : './orbit-check', [
    ...(win ? [] : ['desktop']),
    '--offline',
    '--port',
    '1',
    '--opencode',
    'missing-oc-binary',
    '--db',
    'qa.sqlite',
  ]);
  const proc = spawn(...cmd, {
    env,
    cwd,
    windowsHide: true,
    windowsVerbatimArguments: win,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exit = once(proc, 'exit');
  const timer = setTimeout(() => proc.kill(), 45000);
  try {
    let url;
    for await (const line of createInterface({ input: proc.stdout })) {
      url = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url) break;
    }
    assert.ok(url, 'No loopback URL from launcher');
    const post = async (path) => {
      const r = await fetch(url + '/api/' + path, {
        method: 'POST',
        headers: { origin: url, 'x-orbit': 'desktop', 'content-type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(17000),
      });
      assert.equal(r.status, 200);
      return r.json();
    };
    assert.match(await (await fetch(url)).text(), /Orbit Check/);
    const state = await post('state');
    assert.equal(state.version, version);
    assert.equal(state.rows.length, 14);
    assert.equal(state.registry, null);
    const info = await post('models');
    assert.equal(info.client.error, 'OC_MISSING');
    assert.equal(info.error, 'OLL_IO');
    assert.equal((await post('exit')).ok, true);
    assert.equal((await exit)[0], 0);
  } finally {
    clearTimeout(timer);
    if (proc.exitCode === null) proc.kill();
  }
}
try {
  // Git Bash may put GNU tar before Windows' native ZIP-capable bsdtar.
  const tar = win ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
  run([tar, ['-xf', archive]]);
  const cli = win ? 'orbit-check.cmd' : './orbit-check';
  assert.equal(run(shell(cli, ['--version']), src).trim(), version);
  await start(src, false);
  assert.ok(existsSync(db));
  if (!win) {
    const install = (a, ok = true) => run(['sh', [installer, ...a]], home, ok);
    const local = ['--archive', archive];
    writeFileSync(join(home, 'wrong.tar.gz'), 'not a valid archive');
    install(['--archive', 'wrong.tar.gz'], false);
    assert.ok(!existsSync(installed));
    mkdirSync(join(home, '.local/bin'), { recursive: true });
    writeFileSync(installed, 'user file');
    install(local, false);
    assert.equal(readFileSync(installed, 'utf8'), 'user file');
    rmSync(installed);
    install(local);
    // In CI, also test the end-user HTTPS download path from the pinned installer.
    if (process.env.GITHUB_ACTIONS === 'true') install([]);
    else install(local);
    assert.equal(run(shell(installed, ['--version'])).trim(), version);
    await start(src, true);
    mkdirSync(join(home, '.orbit-check'), { recursive: true });
    writeFileSync(join(home, '.orbit-check', 'local-note'), 'preserve');
    install(['--uninstall']);
    assert.ok(!existsSync(installed));
    assert.ok(existsSync(db));
    assert.equal(readFileSync(join(home, '.orbit-check', 'local-note'), 'utf8'), 'preserve');
  }
  console.log('Verified native package', target, version);
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5 });
}
