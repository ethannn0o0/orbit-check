import { translations, phrases } from './languages.mjs';
import { registry, website, repo, stats, matches, command, retest, evidence } from './lab.mjs';
import { results } from './results.mjs';
import { compare } from './compare.mjs';
import { asset, bundles, launchCommand, verifyCommand } from './packages.mjs';

const $ = (s) => document.querySelector(s);
const lang = $('#lang'),
  search = $('#search'),
  filter = $('#filter'),
  more = $('#more'),
  dialog = $('dialog');
const defaults = new Map(Array.from(document.querySelectorAll('[data-t]'), (el) => [el, el.textContent]));
const languages = ['en', 'zh', 'ja'];
const param = (key) => new URL(location.href).searchParams.get(key);
const t = (key) =>
  phrases[key]?.[lang.selectedIndex] ?? [...defaults].find(([el]) => el.dataset.t === key)?.[0].textContent;
const icon = (name) => '<img class="icon" src="assets/icons/' + name + '.svg" alt="">';
const link = (url, text) =>
  '<a class="link" target="_blank" rel="noopener noreferrer" href="' +
  url +
  '">' +
  text +
  icon('arrow-up-right') +
  '</a>';
let expanded = false,
  timer,
  returnFocus;
let initial = navigator.language.slice(0, 2);
try {
  initial = localStorage.getItem('orbitLanguage') || initial;
} catch {}
if (languages.includes(param('lang'))) initial = param('lang');
lang.value = languages.includes(initial) ? initial : 'en';

const localText = (en, zh, ja) => [en, zh, ja][lang.selectedIndex];
let platform = /Windows/i.test(navigator.userAgent)
  ? 'win'
  : /Macintosh/i.test(navigator.userAgent)
    ? 'darwin'
    : /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent)
      ? 'linux'
      : 'win';
let cliMode = platform === 'win' ? 'win' : 'portable';
function renderDownloads() {
  for (const btn of document.querySelectorAll('[data-os]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.os === platform));
    btn.onclick = () => {
      platform = btn.dataset.os;
      cliMode = platform === 'win' ? 'win' : 'portable';
      renderDownloads();
    };
  }
  const win = platform === 'win',
    mac = platform === 'darwin';
  const option = (id, label, desc, primary = false) =>
    `<a class="build ${primary ? 'recommended' : ''}" href="${asset(id)}"><span><strong>${label}</strong><small>${desc} · ${id === 'installer' ? '6 KB' : bundles[id].size + ' MB'}</small></span>${icon('download')}</a>`;
  const row = (cpu) => {
    const arm = cpu === 'arm64';
    const label = mac
      ? arm
        ? 'Apple silicon · ' + localText('Preview', '预览', 'プレビュー')
        : 'Intel Mac'
      : (win ? 'Windows ' : 'Linux ') + (arm ? 'ARM64' : 'x64');
    return option(
      platform + '-' + cpu,
      label,
      win ? (arm ? 'Snapdragon · ZIP' : 'Intel / AMD · ZIP') : (mac ? 'Portable' : 'glibc') + ' · tar.gz',
      win && !arm,
    );
  };
  const notes = win
    ? localText(
        'Extract the entire ZIP, then double-click Start Orbit Check.cmd. Keep the terminal open.',
        '先解压全部文件，再双击 Start Orbit Check.cmd。使用时请保留终端窗口。',
        'ZIP をすべて展開し、Start Orbit Check.cmd をダブルクリック。ターミナルは閉じないでください。',
      )
    : localText(
        'Save install.sh in an empty folder. Review the script, then run this command there to verify and start. No sudo.',
        '将 install.sh 保存到空目录，检查脚本后在该目录执行下面的校验和启动命令。无需 sudo。',
        '空のフォルダーに install.sh を保存し、内容を確認。そこで次のコマンドを実行して検証・起動します。sudo は不要です。',
      );
  const portable = localText(
    'Or unpack the matching archive and run ./orbit-check',
    '也可解压对应架构的文件，执行 ./orbit-check',
    '展開先で ./orbit-check を直接実行することもできます',
  );
  const auto = localText('Automatic installer', '自动安装工具', '自動インストーラー');
  $('#builds').innerHTML =
    (win
      ? '<div class="buildpair">' + row('x64') + row('arm64') + '</div>'
      : option('installer', auto, 'install.sh · x64 + ARM64', true)) +
    '<p>' +
    (mac
      ? '<strong>' +
        localText(
          'Apple silicon is in preview. ',
          'Apple 芯片版目前为预览版。',
          'Apple シリコン版はプレビューです。',
        ) +
        '</strong>'
      : '') +
    notes +
    '</p>' +
    (win
      ? ''
      : `<div class="step"><code>${verifyCommand(platform)}</code><button id="installCopy" class="square" aria-label="${t('copy')}" title="${t('copy')}">${icon('copy')}</button></div>
    <details><summary>${portable}</summary><div class="buildpair">${mac ? row('arm64') + row('x64') : row('x64') + row('arm64')}</div></details>`) +
    '<a class="link" href="' +
    repo +
    '#install-the-desktop-workspace">' +
    localText('Setup, security & removal', '安装、安全说明与卸载', '導入と削除の手順') +
    icon('arrow-up-right') +
    '</a>';
  if (!win) $('#installCopy').onclick = () => copy(verifyCommand(platform));
}
function render() {
  const subset = results.filter((row) => matches(row, search.value, filter.value));
  const visible = expanded ? subset : subset.slice(0, 5);
  $('#rows').innerHTML =
    visible
      .map((row) => {
        const { name, label, native, codes, logo } = row;
        const passed = native === 'PASS';
        const status = passed
          ? t('pass')
          : native === 'TOOL_TEXT'
            ? t('miss')
            : native === 'NO_TOOLS'
              ? t('none')
              : native;
        const bars = codes
          .map(
            (c) =>
              '<i title="' +
              c +
              '" class="' +
              (c === 'PASS' ? 'good' : c === 'RECOVERED' ? 'recovered' : '') +
              '"></i>',
          )
          .join('');
        const codesLabel = codes.every((c) => c === codes[0])
          ? codes[0] + ' × ' + codes.length
          : codes.join(' / ');
        return `<div class="data-grid">
      <a href="${evidence(row)}" class="tag" aria-label="${label} · ${t('report')}"><img src="assets/icons/${logo}.svg" alt=""><span><b>${label}</b><small>${row.quant} · ${row.digest}</small></span></a>
      <span class="badge ${passed ? 'ok' : 'miss'}" title="${native}">${icon(passed ? 'circle-check' : 'circle-x')}${status}</span>
      <span class="score" data-label="${t('edits')}" aria-label="${t('edits')} ${stats(row).score}"><strong>${stats(row).score}</strong>${bars}</span>
      <span class="codes">${codesLabel}</span>
      <a href="${retest(row)}" data-model="${name}" class="again" aria-label="${t('repeat')} ${name}">${t('repeat')}${icon('arrow-right')}</a>
    </div>`;
      })
      .join('') || '<div class="empty">' + t('empty') + '</div>';
  more.hidden = subset.length <= 5;
  more.setAttribute('aria-expanded', expanded);
  more.innerHTML = expanded
    ? t('less')
    : t('more') + ' ' + subset.length + ' ' + t('models') + icon('chevron-down');
}
function translate() {
  const i = lang.selectedIndex;
  document.documentElement.lang = ['en', 'zh-CN', 'ja'][i];
  $('#language').textContent = ['EN', '中文', '日本語'][i];
  for (const [el, en] of defaults) el.textContent = translations[el.dataset.t]?.[i - 1] || en;
  search.placeholder = t('search');
  search.setAttribute('aria-label', t('search'));
  filter.setAttribute('aria-label', t('filter'));
  $('#summary').textContent = [
    results.length + ' ' + t('models'),
    results.reduce((sum, r) => sum + r.codes.length, 0) + ' ' + t('trials'),
    'Windows 11',
    'RTX 5080',
  ].join(' · ');
  render();
  renderDownloads();
}
lang.onchange = () => {
  try {
    localStorage.setItem('orbitLanguage', lang.value);
  } catch {}
  if (param('lang')) {
    const url = new URL(location.href);
    url.searchParams.set('lang', lang.value);
    history.replaceState(history.state, '', url);
  }
  translate();
};
filter.onchange = search.oninput = () => {
  expanded = false;
  render();
};
more.onclick = () => {
  expanded = !expanded;
  render();
  if (!expanded) $('#results').scrollIntoView();
};
function menu(open) {
  $('#links').classList.toggle('open', open);
  $('.menu').setAttribute('aria-expanded', String(open));
  $('.menu img').src = 'assets/icons/' + (open ? 'x' : 'menu') + '.svg';
}
$('.menu').onclick = () => menu(!$('#links').classList.contains('open'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && $('#links').classList.contains('open')) {
    menu(false);
    $('.menu').focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.menu') && $('#links').classList.contains('open')) menu(false);
  const a = event.target.closest('a[data-model]');
  if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
  event.preventDefault();
  returnFocus = a;
  history.pushState(
    { fromList: true },
    '',
    retest({ name: a.dataset.model }).replace('#', '&lang=' + lang.value + '#'),
  );
  route();
});
async function copy(value) {
  try {
    await navigator.clipboard.writeText(value);
    const notice = $('#notice');
    (dialog.open ? $('#panel') : document.body).append(notice);
    notice.textContent = t('copied');
    clearTimeout(timer);
    timer = setTimeout(() => {
      notice.textContent = '';
    }, 1800);
  } catch {
    window.prompt(t('manual'), value);
  }
}
function finding(row) {
  const summary = {
    F03: [
      'The file changed, but the expected status=ready line was missing.',
      '文件被改动，但缺少预期的 status=ready 整行。',
      'ファイルは変更されましたが、期待した status=ready の行がありませんでした。',
    ],
    F01: [
      'The file stayed unchanged in all three attempts.',
      '三轮结束后文件都没有变化。',
      '3 回ともファイルに変更はありませんでした。',
    ],
    OC_EXIT: [
      'The OpenCode process exited with an error each time.',
      '三轮 OpenCode 进程均异常退出。',
      '3 回とも OpenCode がエラーで終了しました。',
    ],
    RECOVERED: [
      'One edit recovered from a tool error. All three final files matched.',
      '其中一次发生工具错误后恢复，最终三轮都匹配。',
      '1 回はツールエラーから復帰し、最終的に 3 回とも一致しました。',
    ],
    MIXED: [
      'Only some edits passed. Try the same build in fresh sessions.',
      '部分编辑通过，请在新会话里复测同一版本。',
      '一部のみ成功しました。同じビルドを新しいセッションで再テストしてください。',
    ],
    PASS: [
      'All three attempts had completed read and edit events and an exact match on disk.',
      '三轮均完成读取和编辑，磁盘文件也完全匹配。',
      '3 回とも読み取りと編集が完了し、ファイルが完全に一致しました。',
    ],
  };
  const code = row.codes.includes('RECOVERED')
    ? 'RECOVERED'
    : row.codes.every((c) => c === row.codes[0])
      ? row.codes[0]
      : 'MIXED';
  return summary[code]?.[lang.selectedIndex] || row.codes.join(' / ');
}
function openPanel(row) {
  const cmd = () => launchCommand(command(row), cliMode);
  const firstRetest = row.id === '808099d719ff8bfb2362da2e';
  const draft = [
    'EDIT-01 · ' + row.name,
    evidence(row),
    'Baseline · ' + row.digest + ' · ' + row.quant + ' · ' + row.native + ' · ' + row.codes.join(' / '),
    'My OS / OpenCode / Ollama / context …',
    'My digest / quantization …',
    'My native call / three edit codes …',
    'What changed …',
  ].join('\n');
  if ($('#panel').contains($('#notice'))) document.body.append($('#notice'));
  $('#panel').innerHTML = `<div class="title-row"><h2 id="target">${t('repeat')} · ${row.label}</h2>
    <button class="square" id="close" aria-label="${t('close')}" autofocus>${icon('x')}</button></div>
    <p>${row.name} · ${row.quant} · ${row.digest}<br>OpenCode ${row.oc} · Ollama ${row.ollama} · ${t('limit')} 65,536<br>${t('native')} · ${row.native} &nbsp; / &nbsp; ${t('edits')} · ${row.codes.join(' / ')}</p>
    <p class="finding">${finding(row)}</p>
    <div class="links">${link(evidence(row), t('report'))}<button class="link" id="share">${t('share')}${icon('copy')}</button></div>
    <h3>${t('setup')}</h3><p>${t('install')}</p>
    <div class="links">${link(website + '?lang=' + lang.value + '#download', t('download'))}${link(repo + '#quick-start', t('docs'))}${link('https://ollama.com/library/' + row.name, t('modelPage'))}</div>
    <h3>${t('run')}</h3>
    <select id="cliMode" aria-label="${localText('Command for', '命令适用平台', 'コマンドの種類')}">
      <option value="win">Windows · PowerShell</option>
      <option value="portable">macOS / Linux · ${localText('Extracted folder', '解压目录', '展開先')}</option>
      <option value="installed">macOS / Linux · install.sh</option>
    </select><div class="step"><code id="cli">${cmd()}</code><button class="square" aria-label="${t('copy')}" title="${t('copy')}" id="copy">${icon('copy')}</button></div>
    <p>${t('output')}</p>
    <h3>${t('next')}</h3>
    <div class="local"><div class="picker"><button class="link" id="choose">${t('compare')}</button><span>${t('private')}</span></div>
      <input type="file" id="local-file" hidden accept=".json,application/json">
      <output aria-live="polite" id="comparison"></output>
      <button id="clear" hidden>${t('clear')}</button>
    </div>
    <p>${t('contribute')}</p>
    <div class="links">${link(repo + '/discussions?query=' + encodeURIComponent('"' + row.name + '" "EDIT-01"'), ['Find related discussions', '查找相关讨论', '関連する議論を探す'][lang.selectedIndex])}</div>
    <div class="cta"><a class="btn ink" target="_blank" rel="noreferrer" href="${registry}#contribute">${t('submit')}${icon('arrow-up-right')}</a>
      <a class="btn" target="_blank" rel="noreferrer" href="${repo}/discussions/${firstRetest ? '1' : 'new?category=general'}">${t(firstRetest ? 'discuss' : 'newTopic')}</a>
      <button class="link" id="draft">${['Copy draft', '复制讨论草稿', '下書きをコピー'][lang.selectedIndex]}${icon('copy')}</button></div><p class="foot">${t('privacy')}</p>`;
  $('#cliMode').value = cliMode;
  $('#cliMode').onchange = (e) => {
    cliMode = e.target.value;
    $('#cli').textContent = cmd();
  };
  $('#copy').onclick = () => copy(cmd());
  $('#share').onclick = () => copy(website + retest(row).replace('#', '&lang=' + lang.value + '#'));
  const input = $('#local-file'),
    output = $('#comparison'),
    clear = $('#clear');
  let revision = 0;
  const reset = () => {
    revision++;
    input.value = '';
    clear.hidden = true;
    output.textContent = '';
    $('#draft').onclick = () => copy(draft);
  };
  reset();
  clear.onclick = reset;
  $('#choose').onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    reset();
    const now = revision;
    try {
      if (file.size > 65536) throw Error('INVALID_RECORD');
      const result = compare(row, await file.text());
      if (revision !== now || !input.isConnected || !dialog.open) return;
      const note =
        t(result.sameBuild ? 'sameBuild' : 'otherBuild') +
        ' · ' +
        t(result.sameCodes ? 'sameCodes' : 'otherCodes');
      const preview = [
        note,
        t('lab') + '   ' + result.lab,
        t('mine') + '   ' + result.mine,
        result.versions,
        result.build,
      ].join('\n');
      output.textContent = preview;
      $('#draft').onclick = () => copy(['EDIT-01 · ' + row.name, evidence(row), preview].join('\n'));
    } catch (err) {
      if (revision !== now || !input.isConnected || !dialog.open) return;
      output.textContent = t(err.message === 'OTHER_MODEL' ? 'another' : 'invalid');
    }
    clear.hidden = false;
  };
  $('#close').onclick = closePanel;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function closePanel() {
  if (history.state?.fromList) history.back();
  else {
    const url = new URL(location.href);
    url.searchParams.delete('model');
    url.hash = 'results';
    history.replaceState(null, '', url);
    route();
    $('#results').scrollIntoView();
  }
}
function route() {
  const row = results.find((r) => r.name === param('model'));
  if (location.hash === '#retest' && row) openPanel(row);
  else if (dialog.open) {
    $('#clear')?.click();
    dialog.close();
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
}
dialog.oncancel = (event) => {
  event.preventDefault();
  closePanel();
};
dialog.onclick = (event) => {
  if (event.target === dialog) closePanel();
};
window.addEventListener('popstate', route);
translate();
route();
