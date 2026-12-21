import assert from 'node:assert/strict';
import { compare } from '../web/compare.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { results } from '../web/results.mjs';
import { translations, phrases } from '../web/languages.mjs';
import { matches, command, stats, evidence, retest, website } from '../web/lab.mjs';
import { parse } from '../src/check.mjs';
const html = readFileSync('web/index.html', 'utf8');
for (const [, key] of html.matchAll(/data-t="([^"]+)"/g)) assert.equal(translations[key]?.length, 2, key);
for (const values of Object.values(phrases)) assert.equal(values.length, 3);
for (const [, path] of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g))
  assert.ok(existsSync('web/' + path), path);
assert.equal(new Set(results.map((r) => r.id)).size, results.length);
assert.equal(new Set(results.map((r) => r.name)).size, results.length);
for (const r of results) {
  assert.match(r.id, /^[0-9a-f]{24}$/);
  assert.match(r.digest, /^[0-9a-f]{12}$/);
  assert.match(r.label, /^[A-Za-z0-9. -]+$/);
  assert.match(r.logo, /^[a-z0-9-]+$/);
  assert.ok(existsSync('web/assets/icons/' + r.logo + '.svg'));
  assert.equal(r.codes.length, 3);
  for (const value of [r.quant, r.native, r.oc, r.ollama, ...r.codes])
    assert.match(value, /^[A-Za-z0-9_.-]+$/);
  assert.ok(matches(r, r.name, 'all'));
  assert.equal(new URL(retest(r), website).searchParams.get('model'), r.name);
  assert.ok(evidence(r).endsWith('/' + r.id + '/'));
  const args = parse(command(r).split(' ').slice(2));
  assert.equal(args.model, r.name);
  assert.equal(args.repeat, 3);
}
const llama = results.find((r) => r.name === 'llama3.1:8b');
assert.deepEqual(llama.codes, ['F03', 'F03', 'F03']);
assert.ok(matches(llama, 'LLAMA', 'gap'));
assert.ok(!matches(llama, '', 'clean'));
assert.equal(stats(results.find((r) => r.name === 'qwen3.5:4b')).passed, 3);
assert.throws(() => command({ name: 'unknown; other command' }));
assert.equal(readFileSync('web/schema.mjs', 'utf8'), readFileSync('src/schema.mjs', 'utf8'));
const { records } = JSON.parse(readFileSync('data/reference.json', 'utf8'));
for (const row of records) {
  const ref = results.find((x) => x.id === row.id);
  const outcome = compare(ref, JSON.stringify(row.report));
  assert.ok(outcome.sameBuild && outcome.sameCodes);
  assert.equal(outcome.lab, outcome.mine);
  const changed = structuredClone(row);
  changed.report.model.digest = '000000000000';
  changed.extra = 'must not appear in the result';
  const test = compare(ref, JSON.stringify({ format: 'orbit-check/1', records: [changed] }));
  assert.ok(!test.sameBuild && test.sameCodes && !JSON.stringify(test).includes(changed.extra));
  if (row.id !== llama.id) assert.throws(() => compare(llama, JSON.stringify(row)), /OTHER_MODEL/);
}
assert.throws(() => compare(llama, 'a'.repeat(65537)));
assert.throws(() => compare(llama, JSON.stringify({ format: 'orbit-check/1', records })));
console.log('Site checks passed for', results.length, 'models and three languages.');
