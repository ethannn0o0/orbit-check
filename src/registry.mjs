import { createServer } from 'node:http';
import { normalize, topicNumber } from './library.mjs';
import { portal, project, publicRecord } from './community.mjs';

export function send(res, data, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}
export async function jsonBody(req, limit = 65536) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
    throw Error('JSON_REQUIRED');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    if ((bytes += chunk.length) > limit) throw Error('TOO_LARGE');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function makeRegistry(db) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/v1/catalog') {
        return send(res, db.published(Number(url.searchParams.get('after') ?? 0)));
      }
      if (req.method === 'POST' && url.pathname === '/v1/submissions') {
        const row = normalize(await jsonBody(req));
        const receipt = db.store([row], 'pending');
        return send(res, { id: row.id, received: true, duplicate: !!receipt.duplicates }, 202);
      }
      send(res, { error: 'NOT_FOUND' }, 404);
    } catch {
      send(res, { error: 'INVALID_RECORD' }, 400);
    }
  });
  server.requestTimeout = 15000;
  return server;
}

export function endpoint(base) {
  const u = new URL(base);
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== '/' ||
    !(u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === '127.0.0.1'))
  )
    throw Error('Expected a dedicated HTTPS origin or loopback address');
  return u.origin;
}

async function exchange(base, path, input) {
  const res = await fetch((base === portal ? portal : endpoint(base)) + path, {
    method: input ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    ...(input ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) } : {}),
  });
  if (!res.ok) throw Error('REGISTRY');
  let length = 0;
  const chunks = [];
  for await (const part of res.body) {
    if ((length += part.length) > 2097152) throw Error('REGISTRY');
    chunks.push(part);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function submit(base, record) {
  const row = normalize(record);
  const resp = await exchange(base, '/v1/submissions', row);
  if (!resp.received || resp.id !== row.id) throw Error('REGISTRY');
  return { duplicate: !!resp.duplicate };
}
export function publicEntry(row, forum = project) {
  const clean = normalize(row);
  if (row.id !== clean.id || !['lab', 'community'].includes(row.source)) throw Error('REGISTRY');
  let topic = forum === project ? topicNumber(row.discussion) : null;
  if (row.discourse && forum !== project) {
    const u = new URL(row.discourse);
    if (u.origin === forum) topic = topicNumber(u.pathname.match(/^\/t\/topic\/(\d+)$/)?.[1]);
  }
  return { ...clean, source: row.source, topic };
}
export async function fetchRecord(text) {
  const id = text.trim().split('/').filter(Boolean).at(-1);
  if (
    !/^[0-9a-f]{24}$/.test(id) ||
    ![publicRecord(id), publicRecord(id).slice(0, -1)].includes(text.trim())
  )
    throw Error('INVALID_RECORD');
  const entry = publicEntry(await exchange(portal, '/v1/records/' + id + '.json'));
  if (entry.id !== id) throw Error('REGISTRY');
  return entry;
}
export async function refresh(base, db) {
  const official = base === portal;
  const ids = new Set();
  let total;
  let after = 0;
  const rows = [];
  // Revisit pages each time so late approvals of old rows are included.
  for (let i = 0; i <= 100; i++) {
    const part = await exchange(
      base,
      official ? '/v1/catalog' + (after ? '-' + after : '') + '.json' : '/v1/catalog?after=' + after,
    );
    if (part.format !== 'orbit-check/1' || !Array.isArray(part.records) || part.records.length > 100)
      throw Error('REGISTRY');
    if (rows.length + part.records.length > 10000) throw Error('REGISTRY_LIMIT');
    if (official) {
      total ??= part.total;
      if (!Number.isSafeInteger(total) || total < 1 || total > 10000 || part.total !== total)
        throw Error('REGISTRY');
      for (const r of part.records) {
        const entry = publicEntry(r, db.forum);
        if (ids.has(entry.id)) throw Error('REGISTRY');
        ids.add(entry.id);
        rows.push(entry);
      }
      if (part.next === null ? rows.length !== total : part.next !== rows.length)
        throw Error('REGISTRY');
    } else rows.push(...part.records);
    if (part.next === null) return db.receive(rows, official);
    if (!Number.isSafeInteger(part.next) || part.next <= after) throw Error('REGISTRY');
    after = part.next;
  }
  throw Error('REGISTRY_LIMIT');
}
