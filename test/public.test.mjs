import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Library, readPack, pack } from '../src/library.mjs';
import { project, portal, publicRecord, contribution, discussionId } from '../src/community.mjs';
import { forumCard } from '../src/forum.mjs';
import { publicEntry, fetchRecord, refresh } from '../src/registry.mjs';
const rows = readPack(await readFile(new URL('../data/reference.json', import.meta.url), 'utf8'));
const sample = {
  ...rows[0],
  source: 'lab',
  discussion: 23,
  discourse: 'https://talk.example.org/t/topic/52',
};
test('repository discussion and Discourse topic bindings are scoped to the selected destination', () => {
  assert.equal(publicEntry(sample).topic, '23');
  assert.equal(publicEntry(sample, 'https://talk.example.org').topic, '52');
  assert.equal(publicEntry(sample, 'https://different.example.org').topic, null);
  assert.equal(discussionId(project + '/discussions/42'), '42');
  assert.equal(discussionId('https://github.com/example/repo/discussions/42'), null);
  assert.equal(discussionId(project + '/issues/42'), null);
  const draft = forumCard({ ...sample, origin: 'lab', topic: '23' }, 'en');
  assert.equal(draft.thread, project + '/discussions/23');
  assert.ok(draft.body.includes(publicRecord(sample.id)));
  assert.equal(draft.newDiscussion, null);
  assert.equal(forumCard({ ...sample, origin: 'local' }).record, null);
});
test('arbitrary post URLs and altered record identifiers are rejected without a fetch', async () => {
  for (const url of [
    'http://127.0.0.1:9472/r/' + sample.id,
    portal + '/r/hello/',
    portal + '/r/' + sample.id + '?q=1',
    'https://example.org/r/' + sample.id,
  ])
    await assert.rejects(fetchRecord(url), /INVALID_RECORD/);
  assert.throws(() => publicEntry({ ...sample, id: 'fake' }), /REGISTRY/);
});
test('reviewed data does not overwrite personal results or carry provenance into user exports', (t) => {
  const db = new Library();
  t.after(() => db.close());
  db.forum = project;
  db.store([sample], 'local');
  db.receive([publicEntry(sample)], true);
  assert.equal(db.find(sample.id).origin, 'local');
  assert.equal(db.find(sample.id).listed, true);
  const report = pack(db.rows()).records[0];
  assert.deepEqual(Object.keys(report), ['id', 'report', 'device']);
  const message = contribution({ ...report, device: null });
  assert.ok(!message.includes('5080'));
  assert.equal(readPack(message)[0].id, sample.id);
});
test('public catalog pagination, duplicate detection and record previews use fixed HTTPS paths', async (t) => {
  const old = globalThis.fetch,
    db = new Library();
  db.forum = project;
  t.after(() => {
    globalThis.fetch = old;
    db.close();
  });
  let duplicate = false;
  globalThis.fetch = async (url, opts) => {
    assert.equal(opts.method, 'GET');
    assert.equal(opts.redirect, 'error');
    if (url === portal + '/v1/records/' + sample.id + '.json') return Response.json(sample);
    const second = url === portal + '/v1/catalog-1.json';
    assert.ok(second || url === portal + '/v1/catalog.json');
    return Response.json({
      format: 'orbit-check/1',
      records: [second && !duplicate ? { ...rows[1], source: 'community' } : sample],
      total: 2,
      next: second ? null : 1,
    });
  };
  assert.equal((await refresh(portal, db)).added, 2);
  assert.equal(db.find(sample.id).origin, 'lab');
  assert.equal(db.find(rows[1].id).origin, 'community');
  assert.equal((await fetchRecord(publicRecord(sample.id))).id, sample.id);
  duplicate = true;
  await assert.rejects(refresh(portal, db), /REGISTRY/);
  assert.equal(db.rows().length, 2);
});
