import { totals } from './report.mjs';
import { normalize, topicNumber } from './library.mjs';
import { endpoint } from './registry.mjs';
import { question } from './discussion.mjs';

import { project, publicRecord, discussionUrl } from './community.mjs';
export function isPreview(base) {
  return base !== project && /^forum-demo\./i.test(new URL(base).hostname);
}

export function forumCard(
  row,
  lang = 'zh',
  base = project,
  includeHardware = false,
  includeRecord = false,
) {
  const github = base === project;
  const home = github ? project : endpoint(base);
  const preview = isPreview(home);
  const { report: r, device, id } = normalize(row);
  const topic = topicNumber(row.topic);
  const t = (zh, en) => (lang === 'zh' ? zh : en);
  const { passed, ran, recovered } = totals(r);
  const native = r.stages.find((s) => s.id === 'native').code;
  const codes = r.stages.filter((s) => s.id === 'edit').map((s) => s.code);
  const title =
    '[Orbit Check] ' +
    r.model.name +
    ' · ' +
    r.os +
    ' · EDIT-01 · OpenCode ' +
    r.opencode +
    ' · ' +
    passed +
    '/' +
    ran;
  const hardware =
    includeHardware && device
      ? [
          device.gpu,
          device.vramMiB ? device.vramMiB + ' MiB VRAM' : '',
          device.ramGiB ? device.ramGiB + ' GiB RAM' : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : '';
  const body = [
    '**Orbit Check ' + r.version + ' · EDIT-01**',
    '',
    '- ' +
      t('模型', 'Model') +
      '  `' +
      r.model.name +
      '` · ' +
      (r.model.quant || '—') +
      ' · ' +
      (r.model.digest || '—'),
    '- ' +
      t('环境', 'Platform') +
      '  ' +
      r.os +
      ' / ' +
      r.arch +
      ' · Ollama ' +
      r.ollama +
      ' · OpenCode ' +
      r.opencode,
    ...(hardware ? ['- ' + t('硬件', 'Hardware') + '  ' + hardware] : []),
    '- ' + t('原生工具调用', 'Native tools') + '  ' + native,
    '- ' +
      t('文件编辑', 'File edits') +
      '  ' +
      passed +
      '/' +
      ran +
      ' · ' +
      t('纠错后通过', 'Recovered') +
      ' ' +
      recovered,
    '- ' + t('逐轮结果', 'Outcomes') + '  ' + codes.join(' / '),
    '- ' + t('记录编号', 'Record') + '  ' + id,
    ...(row.listed || row.origin === 'lab' ? ['', publicRecord(id)] : []),
    '',
    question(r, lang),
    t(
      '欢迎用你熟悉的语言补充复测结果，请注明版本和改动的条件。',
      'Replies in any language are welcome. Please include versions and what you changed.',
    ),
    ...(includeRecord
      ? [
          '',
          t(
            '复制下面的 JSON，在 Orbit Check 的「数据同步」页预览后导入。',
            'Copy the JSON into Data exchange in Orbit Check to preview and import.',
          ),
          '```json',
          JSON.stringify({ id, report: r, device: includeHardware ? device : null }),
          '```',
        ]
      : []),
  ].join('\n');
  const search = github
    ? discussionUrl(r.model.name)
    : home + '/search?' + new URLSearchParams({ q: '"' + r.model.name + '" "EDIT-01"' });
  const thread = topic ? home + (github ? '/discussions/' : '/t/topic/') + topic : null;
  const composer =
    preview || thread || includeRecord || github
      ? null
      : home + '/new-topic?' + new URLSearchParams({ title, body });
  return {
    title,
    body,
    preview,
    search,
    thread,
    composer,
    record: row.listed || row.origin === 'lab' ? publicRecord(id) : null,
    newDiscussion: github && !topic ? project + '/discussions/new?category=general' : null,
  };
}
