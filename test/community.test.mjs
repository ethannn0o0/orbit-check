import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Library, readPack, pack, normalize } from '../src/library.mjs';
import { makeDesktop } from '../src/desktop.mjs';
import { forumCard } from '../src/forum.mjs';
const demoForum = 'https://forum-demo.example.org';
import { makeRegistry, endpoint, refresh, submit } from '../src/registry.mjs';

const records = readPack(await readFile(new URL('../data/reference.json', import.meta.url), 'utf8'));
const [pass, fail, mixed] = records;
const changed = (r, fields) => normalize({ ...r, report: { ...r.report, ...fields } });
function library(t, role = 'desktop') {
  const db = new Library(':memory:', role);
  t.after(() => db.close());
  return db;
}
async function serve(t, s) {
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  t.after(
    () =>
      new Promise((ok) => {
        s.close(ok);
        s.closeAllConnections();
      }),
  );
  return 'http://127.0.0.1:' + s.address().port;
}
async function app(t, db, registry) {
  const ui = await makeDesktop({ db, registry, forum: demoForum });
  const base = await serve(t, ui.server);
  const post = async (path, data = {}, headers = {}) => {
    const response = await fetch(base + '/api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-orbit': 'desktop', origin: base, ...headers },
      body: JSON.stringify(data),
    });
    return { status: response.status, ...(await response.json()) };
  };
  return { base, post };
}

test('bundled lab data covers fourteen builds and 42 independent edits, including failures', () => {
  const edits = records.flatMap((r) => r.report.stages.filter((s) => s.id === 'edit'));
  assert.equal(new Set(records.map((r) => r.report.model.digest)).size, 14);
  assert.equal(edits.length, 42);
  assert.equal(edits.filter((s) => s.ok).length, 17);
  assert.equal(edits.filter((s) => s.code === 'RECOVERED').length, 1);
  assert.equal(new Set(records.map((r) => r.report.version)).size, 3);
  assert.deepEqual(readPack(JSON.stringify(pack(records))), records);
});

test('disregard provenance, arbitrary metadata and paths on all import paths', () => {
  const sample = structuredClone(pass);
  Object.assign(sample, { origin: 'local', id: 'fake', topic: '99', log: 'private' });
  sample.report.stages[4].evidence.prompt = 'private';
  sample.report.model.path = 'private';
  sample.device.user = 'private';
  assert.deepEqual(normalize(sample), pass);
  const [r] = readPack(JSON.stringify(sample.report));
  assert.equal(r.device, null);
  assert.equal(r.id, pass.id);
  assert.throws(
    () => readPack({ format: 'orbit-check/1', records: Array(501).fill(pass) }),
    /INVALID_RECORD/,
  );
});

test('reject inconsistent successes, cloud models, missing evidence, stage tampering and invalid devices', () => {
  for (const change of [
    (s) => delete s.report.stages[4].evidence,
    (s) => (s.report.stages[4].evidence.reads = 0),
    (s) => (s.report.stages[4].evidence.toolErrors = 0),
    (s) => (s.report.stages[1].attempt = 4),
    (s) => s.report.stages.pop(),
    (s) => (s.report.stages[3].code = 'NO_TOOLS'),
    (s) => (s.report.model.name = 'qwen:cloud'),
    (s) => (s.report.model.name = '<script>'),
    (s) => (s.report.model.tools = false),
    (s) => (s.report.ok = false),
    (s) => (s.device.gpu = 'gpu\nprivate'),
    (s) => (s.device.vramMiB = -1),
    (s) => (s.report.utc = '2026-02-30T12:00:00.000Z'),
  ]) {
    const row = structuredClone(pass);
    change(row);
    assert.throws(() => normalize(row), /INVALID_RECORD/);
  }
});

test('failed batch import is atomic, and hiding hardware does not duplicate a test', (t) => {
  const db = library(t);
  assert.throws(() => db.store([pass, {}]), /INVALID_RECORD/);
  assert.deepEqual(db.rows(), []);
  db.store([pass], 'local');
  assert.equal(db.store([pass.report]).duplicates, 1);
  assert.equal(db.find(pass.id).origin, 'local');
  assert.deepEqual(db.find(pass.id).device, pass.device);
});

test('SQLite persists report and discussion links and separates the moderation store', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'orbit-db-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const path = join(root, 'checks.sqlite');
  let db = new Library(path);
  const repeat = changed(pass, { utc: '2026-01-01T11:11:11.000Z' });
  const other = changed(pass, { opencode: '2.0.0' });
  db.store([pass, repeat, other], 'local');
  db.attach(pass.id, 62);
  db.close();
  assert.throws(() => new Library(path, 'registry'), /separate files/);
  db = new Library(path);
  try {
    assert.equal(db.find(repeat.id).topic, '62');
    db.forum = 'https://another.example.org';
    assert.equal(db.find(repeat.id).topic, null);
    db.forum = '';
    assert.equal(db.find(other.id).topic, null);
    assert.throws(() => db.attach(pass.id, '../../outside'), /INVALID_RECORD/);
    db.attach(repeat.id, '');
    assert.equal(db.find(pass.id).topic, null);
  } finally {
    db.close();
  }
});

test('Discourse preview is read-only, opt-in JSON round trips across languages', () => {
  assert.match(forumCard(records[4]).body, /OpenCode 没有改动文件/);
  assert.match(forumCard(mixed, 'en').body, /fresh sessions/);
  const draft = forumCard(pass, 'zh', demoForum);
  assert.equal(draft.composer, null);
  assert.equal(draft.thread, null);
  assert.equal(new URL(draft.search).origin, demoForum);
  assert.doesNotMatch(draft.body, /5080|14:27|timestamp/);
  const embedded = forumCard(pass, 'en', demoForum, false, true);
  assert.match(embedded.body, /RECOVERED/);
  assert.equal(readPack(embedded.body)[0].id, pass.id);
  assert.equal(readPack(embedded.body)[0].device, null);
  const hw = forumCard(pass, 'zh', demoForum, true, true);
  assert.deepEqual(readPack(hw.body)[0], pass);
  const custom = forumCard(mixed, 'en', 'https://forum.example.org');
  const url = new URL(custom.composer);
  assert.equal(url.pathname, '/new-topic');
  assert.equal(url.searchParams.get('body'), custom.body);
  assert.equal(url.searchParams.get('title'), custom.title);
  const linked = forumCard({ ...mixed, topic: 22 }, 'en', 'https://forum.example.org');
  assert.equal(linked.thread, 'https://forum.example.org/t/topic/22');
  assert.equal(linked.composer, null);
});

test('configuration rejects arbitrary paths, credentials and cleartext remote services', () => {
  for (const v of [
    'http://example.com',
    'https://example.com/test',
    'https://example.com?q=token',
    'https://me:pass@example.com/',
    'file:///tmp',
  ])
    assert.throws(() => endpoint(v));
  assert.equal(endpoint('https://example.org/'), 'https://example.org');
});

test('local GUI permits navigating to static shell but restricts data and writes to its origin', async (t) => {
  const db = library(t);
  const { base, post } = await app(t, db);
  const html = await fetch(base + '/');
  assert.equal(html.status, 200);
  assert.match(html.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.ok((await html.text()).includes('app.js'));
  assert.equal((await fetch(base + '/api/state')).status, 403);
  assert.equal((await post('state', {}, { origin: 'https://example.org' })).status, 403);
  assert.equal((await post('state', {}, { 'x-orbit': '' })).status, 403);
  assert.equal((await post('state', {}, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await post('run', { model: 'qwen:cloud', repeat: 3 })).status, 400);
  assert.equal((await post('state')).registry, null);
  assert.equal((await post('sync')).status, 404);
});

test('preview requires confirmation, hardware export is opt-in and topic linkage stays local', async (t) => {
  const db = library(t);
  const { post } = await app(t, db);
  const text = JSON.stringify(pack([pass, mixed]));
  assert.equal((await post('import', { text })).count, 2);
  assert.equal(db.rows().length, 0);
  assert.equal((await post('import', { text, confirm: true })).added, 2);
  assert.equal((await post('import', { text, confirm: true })).duplicates, 2);
  const ids = [mixed.id];
  const saved = await post('export', { ids });
  assert.equal(saved.records[0].device, null);
  assert.deepEqual((await post('export', { ids, hardware: true })).records[0], mixed);
  await post('link', { id: mixed.id, topic: '123' });
  const card = await post('forum', { id: mixed.id, lang: 'en', includeRecord: true });
  assert.equal(card.thread, demoForum + '/t/topic/123');
  assert.equal(readPack(card.body)[0].id, mixed.id);
  assert.equal((await post('export', { ids })).records[0].topic, undefined);
});

test('two workspaces, opt-in submission, moderation, topic assignment, sync, duplicate and rejection', async (t) => {
  const queue = library(t, 'registry'),
    sender = library(t),
    viewer = library(t);
  const remote = await serve(t, makeRegistry(queue));
  sender.store([pass], 'local');
  sender.store([mixed], 'import');
  sender.store([fail], 'lab');
  const client = await app(t, sender, remote);
  const reader = await app(t, viewer, remote);
  assert.equal((await client.post('submit', { id: pass.id })).status, 404);
  for (const id of [mixed.id, fail.id])
    assert.equal((await client.post('submit', { id, confirm: true })).error, 'LOCAL_RESULTS_ONLY');
  assert.deepEqual(queue.pending(), []);
  assert.equal((await client.post('submit', { id: pass.id, confirm: true })).duplicate, false);
  assert.equal(queue.pending()[0].device, null);
  assert.equal((await reader.post('sync')).added, 0);
  assert.equal((await submit(remote, pass)).duplicate, true);
  await submit(remote, fail);
  queue.moderate(fail.id, false);
  queue.moderate(pass.id, true, 12);
  assert.deepEqual(queue.pending(), []);
  assert.equal((await reader.post('sync')).added, 1);
  assert.equal((await reader.post('sync')).duplicates, 1);
  assert.equal(viewer.find(pass.id).origin, 'community');
  assert.equal(viewer.find(fail.id), null);
  assert.equal(viewer.find(pass.id).topic, '12');
  assert.equal((await client.post('sync')).duplicates, 1);
  assert.equal(sender.find(pass.id).origin, 'local');
  assert.deepEqual(sender.find(pass.id).device, pass.device);
  assert.equal(
    (await reader.post('submit', { id: pass.id, confirm: true })).error,
    'LOCAL_RESULTS_ONLY',
  );
});

test('late approvals across a page boundary are picked up and replace unreviewed metadata', async (t) => {
  const queue = library(t, 'registry'),
    db = library(t);
  const remote = await serve(t, makeRegistry(queue));
  const examples = Array.from({ length: 102 }, (_, n) =>
    changed(pass, { utc: new Date(1700000000000 + n).toISOString() }),
  );
  queue.store(examples, 'pending');
  for (const row of examples.slice(1)) queue.moderate(row.id, true);
  db.store([{ ...examples[1], device: { gpu: 'unreviewed' } }]);
  assert.equal((await refresh(remote, db)).added, 100);
  assert.deepEqual(db.find(examples[1].id).device, pass.device);
  queue.moderate(examples[0].id, true);
  assert.equal((await refresh(remote, db)).added, 1);
  assert.equal(db.rows().length, 102);
});
