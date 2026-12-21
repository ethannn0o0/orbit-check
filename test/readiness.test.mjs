import test from 'node:test';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { makeDesktop } from '../src/desktop.mjs';
import { Library } from '../src/library.mjs';
import { probeClient } from '../src/opencode.mjs';

test('require OpenCode 2.x even if another executable can print a version', async () => {
  assert.deepEqual(await probeClient(process.execPath), { error: 'OC_VERSION' });
});

test('inventory shows local models independently of a missing client and never generates', async (t) => {
  const calls = [];
  const local = createServer((req, res) => {
    calls.push([req.method, req.url]);
    res.end(
      JSON.stringify(
        req.url === '/api/version'
          ? { version: '1.0.1' }
          : { models: [{ name: 'demo:1b' }, { name: 'remote:cloud' }] },
      ),
    );
  });
  local.listen(0, '127.0.0.1');
  await once(local, 'listening');
  const db = new Library(':memory:');
  const { server } = await makeDesktop({
    db,
    port: local.address().port,
    opencode: 'missing-orbit-opencode-binary',
  });
  t.after(() => {
    server.close();
    local.close();
    db.close();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(origin + '/api/models', {
    method: 'POST',
    headers: { origin, 'x-orbit': 'desktop', 'content-type': 'application/json' },
    body: '{}',
  });
  const state = await response.json();
  assert.equal(state.version, '1.0.1');
  assert.equal(state.client.error, 'OC_MISSING');
  assert.deepEqual(
    state.models.map((m) => m.name),
    ['demo:1b'],
  );
  assert.deepEqual(calls, [
    ['GET', '/api/version'],
    ['GET', '/api/tags'],
  ]);
});
