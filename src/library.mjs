import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { valid, field, number, cleanReport } from './schema.mjs';

export function normalize(input) {
  const { report, device } = cleanReport(input);
  const id = createHash('sha256').update(JSON.stringify(report)).digest('hex').slice(0, 24);
  return { id, report, device };
}

export function readPack(input) {
  let obj = input;
  if (typeof obj === 'string') {
    const content = obj.match(/```(?:json)?\s*\n([\s\S]*?)\n```/i)?.[1] ?? obj;
    try {
      obj = JSON.parse(content.trim());
    } catch {
      fail();
    }
  }
  const rows = obj?.format === 'orbit-check/1' ? obj.records : [obj];
  valid(Array.isArray(rows) && rows.length > 0 && rows.length <= 500);
  return rows.map(normalize);
}
export const pack = (records) => ({ format: 'orbit-check/1', records: records.map(normalize) });
export const groupKey = (report) =>
  [
    report.task,
    report.model.name,
    report.model.digest || '-',
    report.model.quant || '-',
    report.os,
    report.arch,
    report.ollama,
    report.opencode,
  ].join('|');
export function topicNumber(value) {
  if (value == null || value === '') return null;
  return field(String(value), /^[1-9][0-9]{0,11}$/);
}

export class Library {
  constructor(path = ':memory:', role = 'desktop') {
    valid(['desktop', 'registry'].includes(role));
    this.role = role;
    this.forum = '';
    this.db = new DatabaseSync(path);
    // A moderation queue must never be opened as a personal library.
    this.db.exec(
      'PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS purpose (singleton INTEGER PRIMARY KEY CHECK(singleton=1), role TEXT NOT NULL)',
    );
    this.db.prepare('INSERT OR IGNORE INTO purpose VALUES(1,?)').run(role);
    if (this.db.prepare('SELECT role FROM purpose').get().role !== role) {
      this.db.close();
      throw Error('Use separate files for the desktop and registry');
    }
    this.db.exec(`
      PRAGMA busy_timeout=4000;
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS samples(
        seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, combination TEXT NOT NULL,
        origin TEXT NOT NULL CHECK(origin IN ('lab','local','import','community','pending','rejected')),
        model TEXT NOT NULL, stamp TEXT NOT NULL, body TEXT NOT NULL, topic TEXT, topic_forum TEXT
      );
      CREATE INDEX IF NOT EXISTS by_model ON samples(model, stamp);
      CREATE INDEX IF NOT EXISTS by_combination ON samples(combination);
      CREATE INDEX IF NOT EXISTS by_origin ON samples(origin,seq);
      CREATE TABLE IF NOT EXISTS listed(id TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS links(combination TEXT PRIMARY KEY, topic TEXT NOT NULL);
    `);
    if (
      !this.db
        .prepare('PRAGMA table_info(samples)')
        .all()
        .some((c) => c.name === 'topic_forum')
    )
      this.db.exec('ALTER TABLE samples ADD COLUMN topic_forum TEXT');
  }
  store(inputs, origin = 'import') {
    valid(
      this.role === 'registry'
        ? origin === 'pending'
        : ['lab', 'import', 'local', 'community'].includes(origin),
    );
    const clean = inputs.map(normalize);
    const insert = this.db.prepare(
      'INSERT OR IGNORE INTO samples(id,combination,origin,model,stamp,body) VALUES(?,?,?,?,?,?)',
    );
    const receipt = { added: 0, duplicates: 0, ids: [] };
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const row of clean) {
        const r = row.report;
        const res = insert.run(row.id, groupKey(r), origin, r.model.name, r.utc, JSON.stringify(row));
        if (res.changes) receipt.added++;
        else receipt.duplicates++;
        receipt.ids.push(row.id);
      }
      this.db.exec('COMMIT');
      return receipt;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
  rows() {
    return this.db
      .prepare(this.query() + ' ORDER BY s.stamp DESC,s.id')
      .all(this.forum, this.forum)
      .map((x) => ({ ...JSON.parse(x.body), origin: x.origin, topic: x.topic, listed: !!x.listed }));
  }
  query() {
    return `SELECT s.body,s.origin,EXISTS(SELECT 1 FROM listed WHERE id=s.id) AS listed,COALESCE(l.topic,CASE WHEN s.topic_forum=? THEN s.topic END) AS topic FROM samples s
       LEFT JOIN links l ON ? || '|' || s.combination=l.combination WHERE s.origin NOT IN ('pending','rejected')`;
  }
  find(id) {
    const row = this.db.prepare(this.query() + ' AND s.id=?').get(this.forum, this.forum, id);
    return row
      ? { ...JSON.parse(row.body), origin: row.origin, topic: row.topic, listed: !!row.listed }
      : null;
  }
  attach(id, topic) {
    const row = this.db.prepare('SELECT combination FROM samples WHERE id=?').get(id);
    valid(row);
    const value = topicNumber(topic);
    const key = this.forum + '|' + row.combination;
    if (value) this.db.prepare('INSERT OR REPLACE INTO links VALUES(?,?)').run(key, value);
    else this.db.prepare('DELETE FROM links WHERE combination=?').run(key);
  }
  pending() {
    return this.db
      .prepare("SELECT body FROM samples WHERE origin='pending' ORDER BY seq")
      .all()
      .map((r) => JSON.parse(r.body));
  }
  moderate(id, approve, topic) {
    const changed = this.db
      .prepare("UPDATE samples SET origin=?,topic=? WHERE id=? AND origin='pending'")
      .run(approve ? 'community' : 'rejected', topicNumber(topic), id);
    valid(changed.changes === 1);
  }
  published(after = 0) {
    const rows = this.db
      .prepare(
        "SELECT seq,body,topic FROM samples WHERE origin='community' AND seq>? ORDER BY seq LIMIT 100",
      )
      .all(number(after, Number.MAX_SAFE_INTEGER));
    return {
      format: 'orbit-check/1',
      records: rows.map((s) => ({ ...JSON.parse(s.body), topic: s.topic })),
      next: rows.length === 100 ? rows.at(-1).seq : null,
    };
  }
  receive(rows, official = false) {
    const prepared = rows.map((r) => ({ ...normalize(r), topic: topicNumber(r.topic) }));
    const res = this.store(prepared, 'community');
    // Hardware is optional and not part of the record ID. Never label unreviewed
    // metadata from an earlier import as moderator-approved.
    const update = this.db.prepare(`UPDATE samples SET topic=?,topic_forum=?,
      body=CASE WHEN origin IN ('import','community') THEN ? ELSE body END,
      origin=CASE origin WHEN 'import' THEN 'community' ELSE origin END WHERE id=?`);
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const { topic, ...r } of prepared) update.run(topic, this.forum, JSON.stringify(r), r.id);
      if (official) {
        this.db.exec('DELETE FROM listed');
        const list = this.db.prepare('INSERT INTO listed VALUES(?)');
        const markLab = this.db.prepare(
          "UPDATE samples SET origin='lab' WHERE id=? AND origin='community'",
        );
        for (const r of rows) {
          list.run(r.id);
          if (r.source === 'lab') markLab.run(r.id);
        }
      }
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    return res;
  }
  close() {
    this.db.close();
  }
}
