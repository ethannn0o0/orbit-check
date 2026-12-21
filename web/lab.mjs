export const registry = 'https://ethannn0o0.github.io/orbit-check-registry/';
export const website = 'https://ethannn0o0.github.io/orbit-check/';
export const repo = 'https://github.com/ethannn0o0/orbit-check';
export function stats(row) {
  const passed = row.codes.filter((c) => c === 'PASS' || c === 'RECOVERED').length;
  return { passed, score: passed + '/' + row.codes.length, total: row.codes.length };
}
export function matches(row, query, filter) {
  const { passed, total } = stats(row);
  const text = [row.name, row.label, row.digest, row.quant, row.native, ...row.codes]
    .join(' ')
    .toLowerCase();
  if (!text.includes(query.trim().toLowerCase())) return false;
  return (
    filter === 'all' ||
    (filter === 'gap' && row.native === 'PASS' && passed < total) ||
    (filter === 'clean' && passed === total) ||
    (filter === 'fail' && !passed)
  );
}
// Only the release's reviewed snapshot can supply a command argument.
export function command(row) {
  if (!/^[a-z0-9][a-z0-9.-]*:[a-z0-9][a-z0-9.-]*$/.test(row.name)) throw Error('Unexpected tag');
  return (
    'node bin/orbit-check.mjs run --model ' +
    row.name +
    ' --repeat 3 --out retest-' +
    row.name.replace(':', '-')
  );
}
export const retest = (row) => '?model=' + encodeURIComponent(row.name) + '#retest';
export const evidence = (row) => registry + 'r/' + row.id + '/';
