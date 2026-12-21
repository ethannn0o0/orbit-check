#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { Library } from '../src/library.mjs';
import { makeRegistry } from '../src/registry.mjs';
const { positionals: p, values: o } = parseArgs({
  allowPositionals: true,
  options: {
    db: { type: 'string' },
    port: { type: 'string', default: '9472' },
    topic: { type: 'string' },
  },
});
if (!o.db || !['serve', 'pending', 'approve', 'reject'].includes(p[0])) {
  console.log(
    'node bin/registry.mjs serve|pending|approve ID|reject ID --db <registry.sqlite> [--port 9472] [--topic TOPIC_ID]',
  );
  process.exit(2);
}
const db = new Library(o.db, 'registry');
if (p[0] === 'serve') {
  const service = makeRegistry(db);
  service.listen(Number(o.port), '127.0.0.1', () =>
    console.log('Registry on http://127.0.0.1:' + service.address().port),
  );
  const stop = () => service.close(() => db.close());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} else {
  try {
    if (p[0] === 'pending') console.log(JSON.stringify(db.pending(), null, 2));
    else {
      db.moderate(p[1], p[0] === 'approve', o.topic);
      console.log('OK');
    }
  } finally {
    db.close();
  }
}
