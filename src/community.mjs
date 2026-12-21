// Also shipped with the public registry. No network access from this module.
export const project = 'https://github.com/ethannn0o0/orbit-check';
export const portal = 'https://ethannn0o0.github.io/orbit-check-registry';
export const registryRepo = project + '-registry';
export const issueForm = registryRepo + '/issues/new?template=result.md';
export const consent =
  'I ran this test and agree to public redistribution of the following report under the MIT license.';
export const publicRecord = (id) => portal + '/r/' + id + '/';
export function contribution(row) {
  const { id, report, device } = row;
  return [
    consent,
    '',
    'Orbit Check · EDIT-01 · ' + report.model.name + ' · ' + id,
    '',
    '```json',
    JSON.stringify({ id, report, device: device ?? null }),
    '```',
  ].join('\n');
}
export function discussionUrl(model) {
  return project + '/discussions?' + new URLSearchParams({ query: '"' + model + '" "EDIT-01"' });
}
export function discussionId(url) {
  const match = String(url).match(
    /^https:\/\/github\.com\/ethannn0o0\/orbit-check\/discussions\/([1-9]\d{0,11})\/?$/,
  );
  return match?.[1] || null;
}
