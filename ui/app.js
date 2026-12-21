import {
  project,
  portal,
  publicRecord,
  discussionId,
  contribution,
  issueForm,
  registryRepo,
} from '../src/community.mjs';
import { question } from '../src/discussion.mjs';
const $ = (s) => document.querySelector(s);
const root = $('#app'),
  dialog = $('#dialog');
let en =
  (
    localStorage.getItem('language') ||
    (/^#(zh|en)$/.test(location.hash) ? location.hash.slice(1) : navigator.language)
  ).slice(0, 2) !== 'zh';
const t = (a, b) => (en ? b : a);
let page = 'library',
  state,
  inventory = null,
  job = null,
  choice = '',
  times = 3,
  selected = [],
  filter = '',
  source = '',
  system = '',
  status = '',
  query = '',
  order = 'score',
  dir = -1,
  offset = 0;
let staged = '',
  toastTimer,
  poll,
  modelLoading = false,
  loadError = false,
  exiting = false;
const icons = {
  library: 'M4 5c0-4 16-4 16 0s-16 4-16 0v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0',
  run: 'M8 5v14l12-7z',
  compare: 'M4 5h6v15H4zM14 5h6v15h-6zM4 10h6m4 5h6',
  forum: 'M21 11c0 5-4 8-9 8l-3-.4L4 21l.8-4.6A8 8 0 0 1 3 11c0-4.6 4-8 9-8s9 3.4 9 8M8 10h8m-8 4h5',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2c6 6 6 14 0 20-6-6-6-14 0-20',
  plus: 'M12 4v16M4 12h16',
  settings:
    'M4 6h6m4 0h6M4 18h10m4 0h2M4 12h2m4 0h10M14 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  arrow: 'm9 6 6 6-6 6',
  back: 'm15 6-6 6 6 6',
  exit: 'M12 2v10M6 5a9 9 0 1 0 12 0',
  chip: 'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m8-3v3M8 19v3m8-3v3M2 8h3m-3 8h3m14-8h3m-3 8h3',
  share: 'M9 15 20 4m-8 0h8v8M7 6H4v14h14v-3',
  open: 'M12 3H5v18h14v-9m-9 2L21 3m-6 0h6v6',
  import: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  export: 'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  checkmark: 'm5 12 4.5 4.5L19 7',
  cross: 'M6 6l12 12M18 6 6 18',
  dash: 'M5 12h14',
  dots: 'M5 12h.1m6.8 0h.1m6.9 0h.1',
  sort: 'M8 20V4L4 8m12-4v16l4-4',
  menu: 'M3 6h18M3 12h18M3 18h18',
  history: 'M3 12a9 9 0 1 0 2-6L3 9M3 3v6h6m3-2v6l4 2',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.1',
  models: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  chart: 'M4 19 10 12l4 3 7-10m-6 0h6v6',
  copy: 'M9 8h11v13H9zM5 16H3V3h11v2',
  sync: 'M4 11a8 8 0 0 1 13-6l3 3m0-5v5h-5M20 13a8 8 0 0 1-13 6l-3-3m0 5v-5h5',
  link: 'M9 15l6-6M6 11l-2 2a5 5 0 0 0 7 7l2-2M11 6l2-2a5 5 0 0 1 7 7l-2 2',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
};
const icon = (name, cls = '') =>
  '<svg viewBox="0 0 24 24" class="ico ' +
  cls +
  '" aria-hidden="true"><path d="' +
  (icons[name] || icons.info) +
  '"/></svg>';
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const btn = (act, name, ico = '', cls = 'btn', extra = '') =>
  `<button class="${cls}" data-act="${act}" title="${esc(name)}" ${extra}>${ico ? icon(ico) : ''}${cls === 'icon' ? '' : esc(name)}</button>`;
const link = (url, name, ico = 'open') =>
  `<a href="${esc(url)}" class="btn" target="_blank" rel="noreferrer noopener">${icon(ico)}${esc(name)}</a>`;
const opt = (v, s, active) =>
  `<option value="${esc(v)}"${active === v ? ' selected' : ''}>${esc(s)}</option>`;
const uniq = (a) => [...new Set(a)];
function toast(message) {
  const el = $('#notice');
  (dialog.open ? dialog : document.body).append(el);
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3800);
}
function modal(title, content, kind = '') {
  if ($('#notice')) document.body.append($('#notice'));
  dialog.className = kind;
  dialog.innerHTML =
    '<div class="dhead between"><h2>' +
    esc(title) +
    '</h2>' +
    btn('close', t('关闭', 'Close'), 'cross', 'icon', 'aria-label="' + t('关闭', 'Close') + '"') +
    '</div><div class="dbody stack">' +
    content +
    '</div>';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.addEventListener('close', () => {
  if ($('#notice')) document.body.append($('#notice'));
});
async function api(method, data = {}) {
  const res = await fetch('/api/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Orbit': 'desktop' },
    body: JSON.stringify(data),
  });
  const r = await res.json();
  if (!res.ok) throw new Error(r.error);
  return r;
}
function msg(e) {
  return (
    {
      BUSY: t('有一项检测正在进行', 'A test is already running'),
      INVALID_RECORD: t(
        '记录无效。请选择完整的 EDIT-01 实测 JSON 或 Orbit 数据包。',
        'Choose a complete EDIT-01 result or an Orbit data pack.',
      ),
      OLL_IO: t('无法连接 Ollama，请检查服务和端口。', 'Cannot reach Ollama. Check the port.'),
      TOO_LARGE: t('文件过大，请拆分数据包。', 'Please split the data pack.'),
      REGISTRY_LIMIT: t('社区数据源超出本版容量，请分库同步。', 'Registry size limit reached.'),
      REGISTRY: t('无法同步，请检查社区地址。', 'Check the registry address.'),
      LOCAL_RESULTS_ONLY: t('仅允许提交本机完成的测试。', 'Submit your own local results only.'),
    }[e.message] || t('操作失败，请确认本地服务和文件格式。', 'Check the local service and file format.')
  );
}
function logo(name) {
  const kind = name.toLowerCase().split(/[:.]/)[0];
  let color = '#337779',
    shape = '<path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10"/>';
  if (kind.startsWith('qwen')) {
    color = '#7455d9';
    shape = Array.from(
      { length: 6 },
      (_, i) =>
        '<path transform="rotate(' +
        60 * i +
        ' 12 12)" d="M12 3 16 8 13 13 11 9 7 8z" stroke-width=".7" fill="currentColor"/>',
    ).join('');
  }
  if (kind.startsWith('llama')) {
    color = '#1b71eb';
    shape =
      '<path stroke-width="2.4" d="M12 12C9 7 8 6 6.3 6 2 6 .1 18 4 18c5 0 9-12 13-12 5 0 7 12 3 12-3 0-5-2-8-6Z"/>';
  }
  if (kind.startsWith('gemma')) {
    color = '#167bb6';
    shape =
      '<path d="M4 8 12 3l8 5v8l-8 5-8-5zM4 8l8 5 8-5M12 13v8" stroke-width="2.2"/><path d="M7 7.8 12 5l5 2.8-5 3z" fill="#76c9df" stroke="none"/>';
  }
  if (kind.startsWith('granite')) {
    color = '#365d98';
    shape = '<path d="M3 7 12 3l9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4" stroke-width="2.1"/>';
  }
  return (
    '<span class="logo" style="background:' +
    color +
    '12;color:' +
    color +
    '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    shape +
    '</svg></span>'
  );
}
function globe() {
  const land = [
    [
      [-18, 33],
      [9, 37],
      [36, 31],
      [47, 10],
      [36, -5],
      [34, -23],
      [19, -35],
      [11, -26],
      [7, -3],
      [-11, 5],
      [-17, 23],
    ],
    [
      [-9, 36],
      [-9, 45],
      [8, 56],
      [6, 66],
      [29, 71],
      [40, 65],
      [74, 74],
      [128, 71],
      [153, 61],
      [138, 47],
      [125, 42],
      [122, 21],
      [108, 10],
      [103, 1],
      [98, 14],
      [87, 22],
      [78, 6],
      [69, 24],
      [55, 25],
      [50, 15],
      [40, 14],
      [31, 39],
      [22, 39],
      [9, 44],
      [0, 38],
    ],
    [
      [112, -21],
      [132, -12],
      [151, -23],
      [147, -36],
      [116, -35],
    ],
    [
      [43, -12],
      [51, -14],
      [46, -27],
    ],
    [
      [94, 4],
      [122, -4],
      [130, -9],
      [108, -8],
    ],
    [
      [130, 32],
      [145, 45],
      [140, 34],
    ],
    [
      [-8, 51],
      [-5, 59],
      [2, 53],
    ],
  ];
  const inside = (poly, x, y) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = poly[i],
        [c, d] = poly[j];
      if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
    }
    return hit;
  };
  let dots = '';
  for (let y = -95; y < 96; y += 4.2)
    for (let x = -95; x < 96; x += 4.2) {
      if (x * x + y * y >= 9216) continue;
      const lat = (Math.asin(-y / 96) * 180) / Math.PI,
        lon = 50 + (Math.asin(x / Math.sqrt(9216 - y * y)) * 180) / Math.PI;
      if (land.some((p) => inside(p, lon, lat)))
        dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.44"/>';
    }
  return `<div class="art" aria-hidden="true"><svg viewBox="0 0 360 154" preserveAspectRatio="xMaxYMid slice">
 <defs><pattern id="net" width="21" height="21" patternUnits="userSpaceOnUse"><path d="M0 21V0H21" fill="none" stroke="#6fc4b7" opacity=".23"/></pattern><radialGradient id="ocean" cx=".33" cy=".31" r=".76"><stop stop-color="#fafffe"/><stop offset=".75" stop-color="#c0ece2"/><stop offset="1" stop-color="#73c9b6"/></radialGradient></defs>
 <path fill="url(#net)" d="M0 0H360V154H0Z"/><g transform="translate(205 97) rotate(-20)" fill="none" stroke="#36aa99"><ellipse rx="181" ry="65" stroke-dasharray="3 5" opacity=".6"/><ellipse rx="147" ry="45"/><circle r="96" fill="url(#ocean)" stroke-opacity=".6"/>
 <g stroke-width=".7" opacity=".4"><ellipse rx="36" ry="96"/><ellipse rx="75" ry="96"/><path d="M0 -96V96M-96 0H96M-83 -48H83M-83 48H83M-48 -83H48"/></g>
 <g fill="#1f9b88" stroke="none" opacity=".68">${dots}</g><path d="M-147 0A147 45 0 0 0 147 0" stroke="#087c70" stroke-width="1.6"/><circle cx="-128" cy="22" r="5" fill="#087768" stroke="white" stroke-width="2"/><circle cx="135" cy="-18" r="5" fill="#f2a755" stroke="white" stroke-width="2"/></g></svg></div>`;
}
const osName = (os) =>
  ({ win32: 'Windows', darwin: 'macOS', linux: 'Linux', freebsd: 'FreeBSD' })[os] || os;
const srcName = (s) =>
  ({
    local: t('本机实测', 'My tests'),
    lab: t('基准实测', 'Lab'),
    community: t('社区审核', 'Reviewed'),
    import: t('文件导入', 'Imported'),
  })[s];
const stateName = (k) =>
  ({
    ok: t('通过', 'Pass'),
    mixed: t('部分通过', 'Partial'),
    fail: t('未通过', 'Failed'),
    na: t('未完成', 'Incomplete'),
  })[k];
const tag = (k) =>
  '<span class="tag ' +
  k +
  '">' +
  icon(k === 'ok' ? 'checkmark' : k === 'fail' ? 'cross' : k === 'mixed' ? 'dash' : 'info') +
  stateName(k) +
  '</span>';
function info(r) {
  const a = r.report,
    ed = a.stages.filter((s) => s.id === 'edit'),
    passed = ed.filter((s) => s.ok).length,
    native = a.stages.find((s) => s.id === 'native').code;
  const score = passed / a.requestedRuns;
  const k = a.ok ? 'ok' : ed.length < a.requestedRuns ? 'na' : passed ? 'mixed' : 'fail';
  return { a, ed, passed, native, score, k };
}
function displayName(r) {
  const name = r.report.model.name;
  return (
    {
      __proto__: null,
      'qwen3.5:4b': 'Qwen 3.5 4B',
      'qwen2.5-coder:1.5b': 'Qwen 2.5 Coder 1.5B',
      'llama3.2:3b': 'Llama 3.2 3B',
      'gemma3:1b': 'Gemma 3 1B',
      'granite3.3:2b': 'Granite 3.3 2B',
    }[name] || name
  );
}
function modelTitle(r) {
  return (
    '<div class="row">' +
    logo(r.report.model.name) +
    '<div class="model"><strong>' +
    esc(displayName(r)) +
    '</strong><small>' +
    esc(r.report.model.quant || '—') +
    ' · ' +
    srcName(r.origin) +
    '</small></div></div>'
  );
}
function pages() {
  return {
    library: t('全球兼容库', 'Compatibility'),
    run: t('本机检测', 'Run check'),
    history: t('检测历史', 'My history'),
    forum: t('论坛联动', 'Forum'),
    exchange: t('数据同步', 'Data exchange'),
    settings: t('设置与隐私', 'Settings & privacy'),
  };
}
const goBtn = () => btn('nav:run', t('新建检测', 'New check'), 'plus', 'btn primary big');
const headings = (title, desc, action = '') =>
  '<div class="pageHead"><div><h1>' + title + '</h1><p>' + desc + '</p></div>' + action + '</div>';
const gpuName = (d) => (d?.gpu || '').replace('NVIDIA GeForce ', '');
const mem = (d) =>
  [d?.vramMiB ? Math.round(d.vramMiB / 1024) + ' GB VRAM' : '', d?.ramGiB ? d.ramGiB + ' GB RAM' : '']
    .filter(Boolean)
    .join(' · ');
function layout() {
  const nav = (items) =>
    items
      .map(
        ([id, ic]) =>
          `<button data-act="nav:${id}" class="${id === page ? 'on' : ''}">${icon(ic)}${pages()[id]}${id === 'run' && job?.running ? icon('sync', 'spin') : ''}</button>`,
      )
      .join('');
  const d = state.device;
  root.innerHTML = `<aside><div class="brand"><img src="/orbit.svg" alt="">Orbit Check</div>
 <div class="k">${t('工作台', 'Workspace')}</div><nav>${nav([
   ['library', 'globe'],
   ['run', 'run'],
   ['history', 'history'],
 ])}</nav>
 <div class="k">${t('社区', 'Community')}</div><nav>${nav([
   ['forum', 'forum'],
   ['exchange', 'sync'],
 ])}</nav>
 <div class="push"></div><div class="machine"><div class="row">${icon('chip')}${t('本机硬件', 'This device')}</div><strong>${esc(gpuName(d) || 'CPU')}</strong><small>${esc(mem(d)).replace(' · ', '<wbr> · ')}</small></div>
 <nav>${nav([['settings', 'settings']])}</nav><div class="version between"><span>v${state.version}</span>${btn('exit', t('退出', 'Quit'), 'exit', 'icon')}</div></aside>
 <main><div class="top"><div class="row">${btn('menu', t('导航', 'Menu'), 'menu', 'icon mobilenav')}<span class="hide-sm">Orbit Check</span><span class="hide-sm">${icon('arrow')}</span><span class="here">${pages()[page]}</span></div>
 <div class="row"><span class="inline hide-sm"><span class="dot"></span>${t('本地数据库', 'Local database')}</span><span class="divid hide-sm"></span>${btn('lang', en ? '中文' : 'English', 'globe', 'locale')}${btn('nav:settings', t('设置', 'Settings'), 'settings', 'icon')}</div></div><div class="area" id="area"></div></main>`;
  document.documentElement.lang = en ? 'en' : 'zh-CN';
  if (page === 'library' || page === 'history') library();
  else if (page === 'run') runPage();
  else if (page === 'forum') forumPage();
  else if (page === 'exchange') exchangePage();
  else settingsPage();
}

const getRow = (id) => state.rows.find((r) => r.id === id);
const setArea = (s) => ($('#area').innerHTML = s);
function challenge() {
  const baseline = getRow('808099d719ff8bfb2362da2e');
  if (!baseline || state.forum !== project) return '';
  return `<div class="invite panel">
    <div class="inviteMark">${icon('forum')}</div>
    <div class="inviteText"><strong>${t('首轮社区复测', 'Community retest')} · Llama 3.1 8B</strong>
      <p>${t('Windows 上原生调用通过，三次编辑都缺少目标行。你的设备呢？', 'Native tools passed on Windows. All three edits missed the target line. What happens on your machine?')}</p></div>
    <div class="row wrap">${link(project + '/discussions',t('加入讨论','Discuss'),'forum')}${btn('retest:' + baseline.id,t('复测三轮','Try 3 edits'),'run','btn primary')}</div>
  </div>`;
}
function library() {
  const all = state.rows,
    hist = page === 'history',
    count = all.map(info);
  const models = uniq(all.map((r) => r.report.model.name)).length,
    ed = count.flatMap((i) => i.ed),
    pass = ed.filter((s) => s.ok).length;
  const stat = (ico, title, num, desc) =>
    '<div class="stat"><div class="row">' +
    icon(ico) +
    title +
    '</div><div class="num">' +
    num +
    '</div><small>' +
    desc +
    '</small></div>';
  setArea(
    headings(
      hist ? pages().history : t('全球模型兼容库', 'Model compatibility'),
      hist
        ? t('仅显示由这个工作台完成的检测。', 'Tests completed in this workspace.')
        : t(
            '按模型、硬件与版本对照真实的 OpenCode 文件编辑结果。',
            'Explore real OpenCode edits across models, hardware and versions.',
          ),
      goBtn(),
    ) +
      (hist
        ? ''
        : `<div class="banner panel">${globe()}<div class="stats">
 ${stat('models', t('收录模型', 'Models'), models, t('按模型标签去重', 'Distinct tags'))}
 ${stat('cube', t('编辑实测', 'Edit trials'), ed.length, all.length + t(' 份检测报告', ' reports'))}
 ${stat('chart', t('编辑通过率', 'Edit pass rate'), ed.length ? ((100 * pass) / ed.length).toFixed(1) + '%' : '—', pass + ' / ' + ed.length + t(' 轮通过', ' passed'))}</div></div>`) +
      (hist ? '' : challenge()) +
      `<div class="panel"><div class="tools"><div class="finder">${icon('search')}<input id="search" type="search" placeholder="${t('搜索模型、显卡、版本、错误码或编号', 'Model, GPU, version, code or ID')}" aria-label="${t('搜索', 'Search')}" value="${esc(query)}"></div>
 <select id="status" aria-label="${t('状态', 'Status')}">${opt('', t('全部状态', 'Any status'), status)}${['ok', 'mixed', 'fail', 'na'].map((k) => opt(k, stateName(k), status)).join('')}</select>
 ${hist ? '' : `<select id="source" aria-label="${t('来源', 'Source')}">${opt('', t('全部来源', 'All sources'), source)}${['lab', 'local', 'community', 'import'].map((s) => opt(s, srcName(s), source)).join('')}</select>`}
 <div class="spacer"></div>${btn('filters', t('筛选', 'Filters') + (system || filter ? ' •' : ''), 'settings')}${btn('import', t('导入', 'Import'), 'import', 'btn hide-sm')}</div><div id="list"></div></div>
 <div class="note row">${icon('info')}<span>${hist ? t('数据保存在本机，不会自动同步。', 'Stored locally without automatic sync.') : t('基准实测来自同一台电脑。社区记录须经审核，导入记录由提供者自行报告。', 'Lab data comes from one machine. Community data is moderated. Imports are self-reported.')}</span></div>`,
  );
  $('#search').oninput = (e) => {
    query = e.target.value;
    offset = 0;
    renderRows();
  };
  $('#status').onchange = (e) => {
    status = e.target.value;
    offset = 0;
    renderRows();
  };
  if ($('#source'))
    $('#source').onchange = (e) => {
      source = e.target.value;
      offset = 0;
      renderRows();
    };
  renderRows();
}
function filtered() {
  return state.rows
    .filter((r) => {
      const { a, k, native } = info(r);
      if (
        (page === 'history' && r.origin !== 'local') ||
        (source && r.origin !== source) ||
        (status && k !== status) ||
        (system && a.os !== system) ||
        (filter && filter !== native)
      )
        return false;
      const raw = [
        r.id,
        r.topic ? '#' + r.topic : '',
        displayName(r),
        a.model.name,
        a.model.quant,
        a.model.digest,
        osName(a.os),
        a.ollama,
        a.opencode,
        a.arch,
        r.device?.gpu,
        ...a.stages.map((s) => s.code),
      ]
        .join(' ')
        .toLowerCase();
      return query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((x) => raw.includes(x));
    })
    .sort((x, y) => {
      const val = (r) =>
        order === 'score' ? info(r).score : order === 'model' ? displayName(r) : r.report.utc;
      return (
        dir * (typeof val(x) === 'string' ? val(x).localeCompare(val(y)) : val(x) - val(y)) ||
        y.report.utc.localeCompare(x.report.utc)
      );
    });
}
const metric = (r) => {
  const { ed, passed } = info(r);
  return `<div class="metric"><span class="bars">${ed.map((e) => '<i class="' + (!e.ok ? 'no' : e.code === 'RECOVERED' ? 'recovered' : 'yes') + '" title="' + e.code + '"></i>').join('')}</span>${passed}/${ed.length}</div>`;
};
const time = (s) =>
  new Date(s).toLocaleDateString(en ? 'en-US' : 'zh-CN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
function empty(title, reason, action) {
  return `<div class="empty"><h2>${title}</h2><p>${reason}</p>${action}</div>`;
}
function renderRows() {
  const rows = filtered(),
    chunk = rows.slice(offset, offset + 10);
  const sort = (key, s) => btn('sort:' + key, s, 'sort', '');
  const comparison = btn(
    'compare',
    t('对比', 'Compare') + ' (' + selected.length + '/3)',
    'compare',
    'btn',
    selected.length < 2 ? 'disabled' : '',
  );
  $('#list').innerHTML = !rows.length
    ? empty(
        t('暂无匹配记录', 'No matching results'),
        t('调整筛选条件，或完成一次本机检测。', 'Change your filters or run a new test.'),
        btn('reset', t('清除筛选', 'Reset')) + goBtn(),
      )
    : `
 <div class="tableArea"><table class="recordlist"><thead><tr><th></th><th>${sort('model', t('模型', 'Model'))}</th><th class="hide-sm">${t('测试环境', 'Environment')}</th><th>${t('兼容状态', 'Status')}</th><th>${sort('score', t('文件编辑', 'File edits'))}</th><th class="hide-md">${sort('time', t('检测日期', 'Date'))}</th><th>${t('操作', 'Actions')}</th></tr></thead>
 <tbody>${chunk
   .map((r) => {
     const { a, k } = info(r);
     return `<tr data-id="${r.id}" tabindex="0" class="${selected.includes(r.id) ? 'chosen' : ''}">
 <td><input type="checkbox" data-choose="${r.id}" aria-label="${esc(t('对比 ', 'Compare ') + a.model.name)}" ${selected.includes(r.id) ? 'checked' : ''}></td>
 <td>${modelTitle(r)}</td><td class="hide-sm">${esc(osName(a.os))} · ${esc(gpuName(r.device) || a.arch)}<small>OC ${esc(a.opencode)} · Ollama ${esc(a.ollama)}</small></td>
 <td>${tag(k)}</td><td class="mobileDetail">${metric(r)}</td><td class="hide-md muted">${time(a.utc)}</td>
 <td class="miniAction"><div class="row">${btn('card:' + r.id, t('论坛联动', 'Forum'), 'forum', 'icon')}${btn('detail:' + r.id, t('查看详情', 'Details'), 'arrow', 'icon')}</div></td></tr>`;
   })
   .join('')}</tbody></table></div>
 <div class="foot between"><div class="row"><span>${t('共 ', '') + rows.length + t(' 条记录', ' records')}</span>${comparison}</div><div class="row">${btn('previous', t('上一页', 'Previous'), 'back', 'icon', offset ? '' : 'disabled')}${1 + offset / 10} / ${Math.ceil(rows.length / 10)}${btn('next', t('下一页', 'Next'), 'arrow', 'icon', offset + 10 >= rows.length ? 'disabled' : '')}</div></div>`;
}
function kv(rows) {
  return (
    '<div class="kv">' +
    rows
      .map(([k, v]) => '<div><small>' + k + '</small><strong>' + esc(v || '—') + '</strong></div>')
      .join('') +
    '</div>'
  );
}
function details(r) {
  const { a, native } = info(r);
  return kv([
    [t('模型标签', 'Tag'), a.model.name],
    [
      t('摘要与量化', 'Digest & quantization'),
      [a.model.digest, a.model.quant].filter(Boolean).join(' · '),
    ],
    [t('系统', 'OS'), osName(a.os) + ' · ' + a.arch],
    [t('硬件', 'Hardware'), gpuName(r.device) || '—'],
    [t('显存与内存', 'Memory'), mem(r.device)],
    ['OpenCode', a.opencode],
    ['Ollama', a.ollama],
    [t('原生工具调用', 'Native tool call'), native],
    [t('请求上下文', 'Requested context'), r.device?.requestedContext],
    [t('测试时间 · UTC', 'Tested · UTC'), a.utc.slice(0, 19).replace('T', ' ')],
    ['Orbit Check', a.version],
  ]);
}
const reasons = {
  F01: [
    '文件未更改。核对工具调用是否只作为文字输出。',
    'Unchanged file. Check for text-only tool responses.',
  ],
  F02: ['其他内容发生变化。', 'Other content changed.'],
  F03: ['目标行未正确替换。', 'Target line missing.'],
  NO_TOOLS: ['模型没有声明工具支持。', 'No native tool support advertised.'],
  TOOL_TEXT: ['未返回结构化调用。', 'No structured call returned.'],
  TOOL_ARGS: ['工具或参数错误。', 'Unexpected tool or arguments.'],
  OC_EXIT: ['客户端返回错误，未确认编辑。', 'Client error. No edit confirmed.'],
  RECOVERED: ['工具出错后恢复。', 'Recovered after a tool error.'],
  TIMEOUT: ['请求超时。', 'Timed out.'],
  OC_CONFIG: ['无法确认配置隔离。', 'Unable to verify isolation.'],
  OC_EVENTS: ['缺少工具执行证据。', 'Missing tool evidence.'],
  MISSING: ['模型未安装。', 'Model missing.'],
  OC_VERSION: ['需要 OpenCode 2.x。', 'OpenCode 2.x required.'],
  OC_MISSING: ['未找到 OpenCode。', 'OpenCode not found.'],
};
function steps(stages) {
  return stages
    .map((s) => {
      const title = {
        server: t('检测 Ollama', 'Check Ollama'),
        client: t('OpenCode 独立配置', 'OpenCode profile'),
        model: t('本地模型', 'Local model'),
        native: t('结构化工具调用', 'Native tools'),
        edit: t('验证磁盘文件', 'Verify file'),
      }[s.id];
      const reasonsText = reasons[s.code] ? t(...reasons[s.code]) : '';
      return `<div class="step">${icon(s.ok ? 'checkmark' : 'cross', s.ok ? 'checkmark' : 'cross')}<div class="grow"><strong>${title}${s.attempt ? ' · ' + s.attempt : ''}</strong> <code>${esc(s.code)}</code><small>${reasonsText}${s.evidence ? t(' 读取 ' + s.evidence.reads + ' 次 · 编辑 ' + s.evidence.edits + ' 次 · 工具错误 ' + s.evidence.toolErrors, ' ' + s.evidence.reads + ' reads · ' + s.evidence.edits + ' edits · ' + s.evidence.toolErrors + ' errors') : ''}</small></div><span class="mono muted">${s.ms} ms</span></div>`;
    })
    .join('');
}
function buildResults(r) {
  const { name, digest } = r.report.model;
  if (!digest) return '';
  const reports = state.rows.filter(
    (o) => o.report.model.name === name && o.report.model.digest === digest,
  );
  const edits = reports.flatMap((o) => info(o).ed);
  const systems = uniq(reports.map((o) => osName(o.report.os))).join(' / ');
  const byEnvironment = new Map();
  for (const sample of reports) {
    const { a, ed, passed } = info(sample);
    const label = [
      osName(a.os),
      a.arch,
      gpuName(sample.device) || t('硬件未知', 'Unknown GPU'),
      'OC ' + a.opencode,
      'Ollama ' + a.ollama,
    ].join(' · ');
    const bucket = byEnvironment.get(label) || { passed: 0, count: 0 };
    bucket.count += ed.length;
    bucket.passed += passed;
    byEnvironment.set(label, bucket);
  }
  const summary =
    byEnvironment.size < 2
      ? ''
      : '<details><summary>' +
        t('按测试环境对比', 'Break down by environment') +
        '</summary>' +
        [...byEnvironment]
          .map(
            ([key, b]) =>
              '<div class="between"><span>' +
              esc(key) +
              '</span><strong>' +
              b.passed +
              '/' +
              b.count +
              '</strong></div>',
          )
          .join('') +
        '</details>';
  return `<div class="callout"><strong>${t('同一模型版本', 'Same model build')} · ${edits.filter((s) => s.ok).length}/${edits.length} ${t('轮编辑通过', 'edits passed')}</strong><br>${reports.length + t(' 份报告', ' reports')} · ${systems} · ${uniq(reports.map((o) => o.report.opencode)).length + t(' 个 OpenCode 版本', ' OpenCode versions')}${summary}</div>`;
}
function detail(r) {
  modal(
    t('检测详情', 'Test details'),
    `<div class="between">${modelTitle(r)}${tag(info(r).k)}</div>
 <div class="row wrap">${btn('retest:' + r.id, t('复测', 'Retest'), 'run', 'btn primary')}${btn('card:' + r.id, t('论坛讨论', 'Discuss'), 'forum')}${btn('export:' + r.id, t('导出', 'Export'), 'export')}${r.origin === 'local' && state.registry && !r.listed ? btn('submit:' + r.id, t('提交审核', 'Submit'), 'share') : ''}</div>
 ${buildResults(r)}${details(r)}<div><div class="between"><h3>EDIT-01</h3>${metric(r)}</div>${steps(r.report.stages)}</div>
 <small>${t('记录编号', 'Record ID')} · ${r.id}</small>`,
    'drawer',
  );
}
function compare() {
  const rows = selected.map(getRow);
  modal(
    t('并排对比', 'Comparison'),
    `<p>${t('同一任务 EDIT-01。耗时包含加载过程，不同机器之间仅供参考。', 'Same EDIT-01 task. Times include loading and vary by machine.')}</p><div class="comparison" style="--columns:${rows.length}">${rows.map((r) => `<div class="stack">${modelTitle(r)}<div>${tag(info(r).k)}</div>${metric(r)}${details(r)}${btn('detail:' + r.id, t('查看报告', 'Details'), 'file')}</div>`).join('')}</div>`,
    'wide',
  );
}

function readiness(models) {
  if (modelLoading || !inventory) return '';
  const client = inventory.client || {};
  const item = (ok, title, value) => '<div class="setupItem ' + (ok?'ready':'pending') + '"><span></span><div><small>' + title + '</small><strong>' + esc(value) + '</strong></div></div>';
  const missing = t('未找到','Not found');
  const count = models.length;
  const oll = !!inventory.version;
  const oc = !!client.version;
  return `<div class="panel setup">
    <div class="setupList">${item(oll, 'Ollama', inventory.version || t('未连接','Not connected'))}
    ${item(oc, 'OpenCode', client.version || (client.error === 'OC_VERSION' ? t('需要 2.x','Requires 2.x') : client.error === 'OC_MISSING' ? missing : t('检查失败','Check failed')))}
    ${item(count,t('本地模型','Local models'),oll ? count : '—')}</div>
    ${oll && oc && count ? '' : '<div class="helpSteps">' +
      (!oll ? '<p>'+ t('打开本机 Ollama 应用或运行 ollama serve，随后刷新。','Start your local Ollama app or run ollama serve, then refresh.') + ' <a target="_blank" rel="noreferrer" href="https://ollama.com/download">Ollama ↗</a></p>' : '') +
      (!oc ? '<p>'+ t('安装原生 OpenCode 2.x，把程序加入 PATH 后重启工作台。','Install native OpenCode 2.x, add it to PATH and reopen the workspace.')+' <a target="_blank" rel="noreferrer" href="https://github.com/anomalyco/opencode/releases">OpenCode ↗</a></p>' : '') +
      (oll && !count ? '<p>'+ t('请先安装一个本地模型，核对许可和磁盘空间，再点刷新。','Install a local model after checking its license and size, then refresh.')+' <a target="_blank" rel="noreferrer" href="https://ollama.com/library">Ollama Library ↗</a></p>':'') +
      '</div>'}
    <button class="btn" data-act="models" ${job?.running?'disabled':''}>${icon('sync')}${t('重新检查','Check again')}</button>
  </div>`;
}
function runPage() {
  const busy = job?.running;
  const models = (inventory?.models || [])
    .map((m) => {
      const tests = state.rows.filter(
        (r) => r.report.model.name === m.name && m.digest && r.report.model.digest === m.digest,
      );
      const ed = tests.flatMap((r) => info(r).ed);
      const fit =
        state.device.vramMiB && m.bytes ? m.bytes < state.device.vramMiB * 1048576 * 0.75 : null;
      return { ...m, passed: ed.filter((e) => e.ok).length, total: ed.length, fit };
    })
    .sort(
      (a, b) =>
        (b.fit === false ? -1 : b.passed / (b.total || 1)) -
        (a.fit === false ? -1 : a.passed / (a.total || 1)),
    );
  if (!choice && models.length) choice = models[0].name;
  const selectedModel = models.find((m) => m.name === choice);
  const statusTitle = busy
    ? t('检测中', 'Running')
    : job?.error
      ? t('检测中止', 'Stopped')
      : job?.result
        ? t('检测完成', 'Completed')
        : t('等待开始', 'Ready');
  setArea(
    headings(
      t('本机兼容检测', 'Local compatibility test'),
      t('使用实际工具调用和独立的三行练习文件。', 'Real tool calls and an isolated three-line file.'),
    ) +
      `
 ${readiness(models)}
 <div class="runGrid"><section class="stack">
 <div class="panel pad stack"><div class="between"><h2>${t('选择本地模型', 'Local models')}</h2>${btn('models', t('刷新', 'Refresh'), 'sync', 'icon', busy || modelLoading ? 'disabled' : '')}</div>
 <p class="sub">${esc(gpuName(state.device) || 'CPU')} · ${mem(state.device)}</p>
 ${
   modelLoading
     ? '<div class="row">' +
       icon('sync', 'spin') +
       t('正在读取模型列表…', 'Reading inventory…') +
       '</div>'
     : models.length
       ? `
 <select id="model" aria-label="${t('选择模型', 'Select model')}" ${busy ? 'disabled' : ''}>${opt('', t('选择已安装的模型', 'Select an installed model'), selectedModel ? choice : '')}${models.map((m) => opt(m.name, m.name + ' · ' + (m.bytes / 1073741824).toFixed(1) + ' GB', choice)).join('')}</select>
 ${selectedModel ? `<div class="callout ${selectedModel.fit === false ? 'warn' : ''}">${selectedModel.total ? t('相同模型摘要的编辑实测 ', 'Same build, edits passed ') + selectedModel.passed + '/' + selectedModel.total : t('该模型版本待验证。', 'This build is untested.')}<br>${selectedModel.fit === false ? t('文件超过显存的 75%，留意上下文带来的额外开销。', 'Weights exceed 75% of VRAM. Context needs extra memory.') : t('按实测和显存余量排序。文件大小仅作估算。', 'Ranked by trials and VRAM headroom. Size is only an estimate.')}</div>` : '<p>' + esc(choice) + ' · ' + t('未安装，或请选择其他本地模型。', 'Missing. You can choose another installed model.') + '</p>'}`
       : `<div class="callout warn">${loadError || inventory?.error ? t('无法读取本机服务，请检查 Ollama。', 'Cannot reach the local service. Check Ollama.') : t('未发现已安装的本地模型。', 'No installed local models found.')}</div>`
 }
 <h3>${t('独立编辑轮数', 'Edit trials')}</h3><div class="choice">${[1, 3, 5].map((n) => btn('times:' + n, n + t(' 轮', n === 1 ? ' trial' : ' trials'), '', times === n ? 'active' : 'plain', busy ? 'disabled' : '')).join('')}</div>
 ${busy ? btn('stop', t('停止检测', 'Stop check'), 'cross', 'btn danger') : btn('start', t('开始检测', 'Start test'), 'run', 'btn big primary', !selectedModel || !inventory?.client?.version || modelLoading ? 'disabled' : '')}
 <small>${state.portable ? t('结束时自动关闭独立 Ollama。', 'Private Ollama shuts down after the run.') : t('使用已有的本机 Ollama 服务。', 'Using your running Ollama instance.')} ${t('无自动投稿。', 'No uploads.')}</small></div></section>
 <div class="panel pad stack"><div class="between"><h2>${statusTitle}</h2>${busy ? icon('sync', 'spin') : '<code>EDIT-01</code>'}</div>
 ${
   job
     ? `<div><strong>${esc(job.model)}</strong>${steps(job.stages)}</div>${job.error ? '<div class="callout warn">' + esc(job.error) + ' · ' + t('请重新检查本机环境。','Check the local setup above and retry.') + '</div>' : ''}${job.result && !busy ? '<div class="between wrap">' + tag(info(getRow(job.result)).k) + btn('detail:' + job.result, t('打开本次报告', 'Open report'), 'file', 'btn primary') + '</div>' : ''}`
     : `<p>${t('先核对结构化调用，再让 OpenCode 实际修改文件。每次重建会话，保留失败记录。', 'Verify a structured call, then ask OpenCode to edit a file in a fresh session per trial.')}</p><div class="kv"><div><small>${t('修改前', 'Before')}</small><code>status=pending</code></div><div><small>${t('目标', 'Target')}</small><code>status=ready</code></div></div>`
 }
 </div></div>`,
  );
  if ($('#model'))
    $('#model').onchange = (e) => {
      choice = e.target.value;
      runPage();
    };
}
async function modelsLoad() {
  if (modelLoading || job?.running) return;
  modelLoading = true;
  loadError = false;
  runPage();
  try {
    inventory = await api('models');
  } catch (e) {
    loadError = true;
    inventory = null;
    toast(msg(e));
  } finally {
    modelLoading = false;
    if (page === 'run') runPage();
  }
}
async function load() {
  state = await api('state');
  job = state.job;
  selected = selected.filter((id) => getRow(id));
  layout();
  pollJob();
}
function pollJob() {
  clearTimeout(poll);
  if (!job?.running) return;
  poll = setTimeout(async () => {
    try {
      job = (await api('job')).job;
      if (!job?.running) {
        await load();
        toast(t('检测已结束', 'Test finished'));
        return;
      }
      if (page === 'run') runPage();
      pollJob();
    } catch (e) {
      toast(msg(e));
      pollJob();
    }
  }, 800);
}
function forumPage() {
  const linked = state.rows.filter((r) => r.topic);
  setArea(
    headings(
      pages().forum,
      t('按版本关联讨论，支持任何语言的补充。', 'Connect results with discussions in any language.'),
    ) +
      `<div class="panel pad stack"><div class="between wrap"><h2>${state.forum === project ? 'GitHub Discussions' : 'Discourse'}</h2>${state.forum === project ? link(project + '/discussions', t('打开讨论区', 'All discussions')) : '<code>' + esc(new URL(state.forum).host) + '</code>'}</div>
 <div class="callout">${state.forum === project ? t('先搜索已有讨论，再复制报告草稿。发布后粘贴讨论链接即可关联同一环境的复测。', 'Search first. Copy a draft and link a discussion URL to connect retests of the same setup.') : state.preview ? t('当前是只读预览站，可以查找主题、关联编号或复制草稿。不会发送帖子。', 'The preview forum is read-only. Search, link a topic or copy a draft. No posts are sent.') : t('先查找已有讨论。打开新主题只会预填草稿，需在论坛自行确认。', 'Search first. Opening a composer only fills a draft. Review it on the forum.')}</div>
 <div class="between wrap"><h3>${t('从实测发起讨论', 'Discuss a result')}</h3><small>${linked.length + t(' 条报告已关联主题', ' linked reports')}</small></div>
 <div class="between wrap">
 <div class="finder">${icon('search')}<input type="search" id="findDiscussion" aria-label="${t('查找报告', 'Find a report')}" placeholder="${t('搜索模型、错误码、记录或主题编号', 'Search model, outcome, record or topic')}" value="${esc(query)}"></div>
 <select id="links" aria-label="${t('主题关联', 'Topic links')}">${opt('', t('全部报告', 'All reports'), linkedFilter)}${opt('yes', t('已关联', 'Linked'), linkedFilter)}${opt('no', t('未关联', 'Unlinked'), linkedFilter)}</select>
 </div><div id="forumReports"></div></div>`,
  );
  $('#findDiscussion').oninput = (e) => {
    query = e.target.value;
    offset = 0;
    forumResults();
  };
  $('#links').onchange = (e) => {
    linkedFilter = e.target.value;
    offset = 0;
    forumResults();
  };
  forumResults();
}
let linkedFilter = '';
function forumResults() {
  const rows = filtered()
    .filter((r) => !linkedFilter || Boolean(r.topic) === (linkedFilter === 'yes'))
    .sort((a, b) => b.report.utc.localeCompare(a.report.utc));
  const count = rows.length;
  if (offset >= count) offset = 0;
  $('#forumReports').innerHTML = count
    ? rows
        .slice(offset, offset + 10)
        .map(
          (r) => `
 <div class="discussion">
 <div>${modelTitle(r)}</div>
 <div class="prompt"><strong>${esc(question(r.report, en ? 'en' : 'zh'))}</strong><small>${time(r.report.utc)} · OC ${r.report.opencode} · ${r.id.slice(0, 8)}</small></div>
 <div class="row">${r.topic ? '<code>#' + r.topic + '</code>' : tag(info(r).k)}${btn('card:' + r.id, t('讨论', 'Discuss'), 'forum')}</div>
 </div>`,
        )
        .join('') +
      (count <= 10
        ? ''
        : `<div class="foot between"><small>${count + t(' 条报告', ' reports')}</small><div class="row">${btn('forumPrev', t('上一页', 'Previous'), 'back', 'icon', offset ? '' : 'disabled')}${1 + offset / 10} / ${Math.ceil(count / 10)}${btn('forumNext', t('下一页', 'Next'), 'arrow', 'icon', offset + 10 >= count ? 'disabled' : '')}</div></div>`)
    : empty(
        t('暂无匹配报告', 'No matching reports'),
        t('调整搜索条件或选择另一份报告。', 'Try another search or filter.'),
        goBtn(),
      );
}
async function card(id, hardware = false, includeRecord = false) {
  const r = getRow(id),
    d = await api('forum', { id, lang: en ? 'en' : 'zh', hardware, includeRecord });

  modal(
    t('论坛联动', 'Forum'),
    `<div class="between wrap">${modelTitle(r)}${tag(info(r).k)}</div>
 <p class="sub">${state.forum === project ? t('复制草稿并在 GitHub 自行发布。已收录报告的链接可用于导入及复测。', 'Copy the draft and post on GitHub yourself. Registry links can be imported for retesting.') : d.preview ? t('只读预览站。可以打开已有主题或复制草稿。', 'Read-only preview. Open an existing discussion or copy a draft.') : t('发帖前请检查标签和版本。预填会将草稿放入论坛网址。', 'Review tags and versions. A prefilled draft is included in the forum URL.')}</p>
 <div class="row wrap">${d.record ? link(d.record, t('公开报告', 'Public report')) : ''}${link(d.search, t('搜索相同模型', 'Search discussions'), 'search')}${d.thread ? link(d.thread, t('打开主题 #', 'Open topic #') + r.topic) : ''}</div>
 <label class="field">${t('关联已有主题编号', 'Link topic number')}<div class="row"><input class="grow" id="topic" value="${r.topic || ''}" placeholder="${t('输入编号或本论坛主题链接', 'Number or topic URL')}">${btn('link:' + id, t('保存', 'Save'), 'link')}</div></label>
 <div class="details stack"><div class="between"><h3>${t('讨论草稿', 'Discussion draft')}</h3>${r.device ? '<label class="check"><input type="checkbox" id="hardware" ' + (hardware ? 'checked' : '') + '>' + t('包含硬件', 'Include hardware') + '</label>' : ''}</div>
 <label class="check"><input type="checkbox" id="includeRecord" ${includeRecord ? 'checked' : ''}>${t('附上可导入的 JSON，含时间戳和各阶段用时', 'Embed importable JSON with timestamp and timings')}</label>
 <textarea readonly rows="10" id="draft" aria-label="Markdown">${esc(d.title + '\n\n' + d.body)}</textarea>
 <div class="row wrap">${btn('copy', t('复制草稿', 'Copy draft'), 'copy', 'btn primary')}${d.newDiscussion ? link(d.newDiscussion, t('打开新讨论', 'New discussion')) : ''}${d.composer ? link(d.composer, t('打开论坛编辑器', 'Open forum editor')) : ''}${btn('export:' + id, t('导出附件', 'Export JSON'), 'export')}</div>
 <small>${t('默认省略硬件。草稿包含模型标签，请在分享前确认。工具不代发。', 'Model names appear in drafts. Hardware is optional. Nothing is posted automatically.')}</small></div>`,
  );
  const refreshDraft = () =>
    card(id, !!$('#hardware')?.checked, $('#includeRecord').checked).catch((e) => toast(msg(e)));
  if ($('#hardware')) $('#hardware').onchange = refreshDraft;
  $('#includeRecord').onchange = refreshDraft;
}
function exchangePage() {
  const local = state.rows.filter((r) => r.origin === 'local');
  setArea(
    headings(
      pages().exchange,
      t(
        '选择导入文件、离线交换数据包，或连接审核后的社区数据源。',
        'Exchange files or sync a curated community registry.',
      ),
    ) +
      `
 <div class="stack"><div class="grid2">
 <section class="panel pad stack"><h2 class="row">${icon('import')}${t('导入实测', 'Import results')}</h2><p>${t('读取 Orbit Check 的 report.json 或兼容库数据包，导入前先预览，重复记录自动跳过。', 'Preview a report.json or data pack. Duplicate records are skipped.')}</p>${btn('import', t('选择文件或粘贴', 'Select or paste'), 'import')}</section>
 <section class="panel pad stack"><h2 class="row">${icon('export')}${t('导出数据包', 'Export a pack')}</h2><p>${t('仅包含测试结果与环境字段，不包含日志。多个报告可在其他设备合并。', 'Portable results without raw logs. Merge reports on another device.')}</p>${btn('export:all', t('导出全部', 'Export all'), 'export', 'btn', !state.rows.length ? 'disabled' : '')}</section></div>
 <section class="panel pad stack"><div class="between"><h2 class="row">${icon('globe')}${t('全球社区数据源', 'Community registry')}</h2>${state.registry ? btn('sync', t('同步已审核数据', 'Sync approved'), 'sync', 'btn primary') : '<span class="tag na">' + t('未连接', 'Offline') + '</span>'}</div>
 ${state.registry === portal ? '<div class="row wrap">' + link(portal + '/', t('查看公共数据库', 'Browse public data'), 'globe') + link(registryRepo + '/issues', t('查看投稿', 'Submissions'), 'file') + '</div><div class="callout">' + t('手动同步只下载已收录的报告。投稿需要登录 GitHub，议题提交后立即公开，审核通过才进入数据库。', 'Sync downloads reviewed reports only. Contributions require GitHub sign-in. Issues are public immediately and reviewed before inclusion.') + '</div>' : state.registry ? '<p>' + esc(state.registry) + '</p>' : '<p>' + t('本机可离线使用。要与其他设备同步，请在启动时指定已部署的社区服务地址。', 'Offline mode. Start the app with a configured registry for shared results.') + '</p><code>--registry https://registry.example.org</code>'}
 <small>${t('仅本机测试可主动提交，入库前须经管理员逐条审核。未连接时仍可导出 JSON。', 'Only your own tests can be submitted. Every submission is moderated. Offline JSON export remains available.')}</small>
 ${local.map((r) => `<div class="between wrap"><div>${modelTitle(r)}<small>${time(r.report.utc)} · ${r.id.slice(0, 8)}</small></div>${state.registry === portal && r.listed ? link(publicRecord(r.id), t('已收录', 'Published')) : state.registry ? btn('submit:' + r.id, t('预览提交', 'Review submission'), 'share') : btn('export:' + r.id, t('导出', 'Export'), 'export')}</div>`).join('')}
 </section></div>`,
  );
}
function settingsPage() {
  setArea(
    headings(pages().settings, t('仅在你的设备上运行', 'On your device')) +
      `<div class="panel pad stack">
 <div class="between"><h2>${t('界面语言', 'Interface language')}</h2>${btn('lang', en ? '中文' : 'English', 'globe')}</div>
 ${kv([
   [t('数据库', 'Database'), 'SQLite · ' + state.rows.length + t(' 条记录', ' reports')],
   [
     t('服务模式', 'Mode'),
     state.portable ? t('独立便携服务', 'Private runtime') : t('已有 Ollama', 'Existing Ollama'),
   ],
   [t('论坛', 'Forum'), state.forum],
   [t('社区源', 'Registry'), state.registry || t('离线', 'Offline')],
 ])}
 <p>${t('只使用临时练习文件和独立配置。分享前请核对模型标签与版本。数据库不会自动上传，未开启后台同步。', 'The test uses an isolated profile and temporary practice file. Check model tags before sharing. No automatic upload or background sync.')}</p>
 <div class="row wrap">${btn('nav:exchange', pages().exchange, 'sync')}${btn('exit', t('退出工作台', 'Quit workspace'), 'exit', 'btn danger')}</div></div>`,
  );
}

function importBox() {
  staged = '';
  modal(
    t('导入兼容记录', 'Import reports'),
    `<p class="sub">${t('选择不超过 4 MB 的 report.json、共享数据包，或粘贴论坛中分享的 JSON。', 'Select a report or pack up to 4 MB, or paste JSON from a forum post.')}${state.registry === portal ? t(' 也可粘贴公共报告链接，预览时只访问官方数据库。', ' Or paste a public report URL. Preview fetches only from the official registry.') : ''}</p>
 <input id="file" type="file" accept=".json,application/json"><textarea id="raw" aria-label="JSON" rows="6" placeholder="JSON"></textarea>
 <div id="preview"></div><div class="row">${btn('preview', t('预览数据', 'Preview'), 'file')}${btn('confirmImport', t('确认导入', 'Import'), 'import', 'btn primary', 'id="confirm" disabled')}</div>`,
  );
  const invalidate = () => {
    staged = '';
    $('#confirm').disabled = true;
    $('#preview').textContent = '';
  };
  $('#raw').oninput = invalidate;
  $('#file').onchange = async (e) => {
    invalidate();
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 4000000) return toast(msg(Error('TOO_LARGE')));
    $('#raw').value = await f.text();
    await previewImport().catch((e) => toast(msg(e)));
  };
}
async function previewImport() {
  const text = $('#raw').value,
    r = await api('import', { text });
  if ($('#raw')?.value !== text) return;
  staged = r.snapshot || text;
  $('#preview').textContent = r.count + t(' 条 · ', ' reports · ') + r.models.join(', ');
  $('#confirm').disabled = false;
}
function filters() {
  modal(
    t('筛选实测记录', 'Filter records'),
    `<label class="field">${t('操作系统', 'OS')}<select id="os">${opt('', t('全部系统', 'Any OS'), system)}${uniq(
      state.rows.map((r) => r.report.os),
    )
      .map((os) => opt(os, osName(os), system))
      .join('')}</select></label>
 <label class="field">${t('原生工具调用', 'Native tool call')}<select id="tool">${opt('', t('全部结果', 'Any result'), filter)}${uniq(
   state.rows.map((r) => info(r).native),
 )
   .map((n) => opt(n, n, filter))
   .join('')}</select></label>
 <div class="between">${btn('reset', t('清除筛选', 'Reset'))}${btn('apply', t('应用筛选', 'Apply'), 'checkmark', 'btn primary')}</div>`,
  );
}
const clear = () => {
  query = system = source = status = filter = '';
  offset = 0;
  selected = [];
};
function navigate(id) {
  linkedFilter = '';
  dialog.close();
  clear();
  page = id;
  layout();
  window.scrollTo(0, 0);
  if (id === 'run' && !inventory && !job?.running) modelsLoad();
}
let exportData;
async function shareBox(type, id, hardware = false) {
  const batch = id.match(/^batch(\d+)$/);
  const ids =
    id === 'all'
      ? state.rows.map((r) => r.id)
      : batch
        ? state.rows.slice(Number(batch[1]) * 500, (Number(batch[1]) + 1) * 500).map((r) => r.id)
        : [id];
  if (ids.length > 500) {
    const pages = Array.from({ length: Math.ceil(ids.length / 500) }, (_, k) =>
      btn('export:batch' + k, k * 500 + 1 + ' – ' + Math.min(ids.length, (k + 1) * 500), 'export'),
    );
    return modal(
      t('分批导出', 'Export batches'),
      '<p>' +
        t('按时间从新到旧，每批最多 500 条。', 'Newest first, up to 500 records per file.') +
        '</p><div class="row wrap">' +
        pages.join('') +
        '</div>',
    );
  }
  exportData = await api('export', { ids, hardware });
  const posting = type === 'submit';
  if (posting && state.registry === portal) {
    const row = exportData.records[0];
    if (!row.report.model.digest || getRow(id)?.origin !== 'local') throw Error('INVALID_RECORD');
    modal(
      t('贡献真实报告', 'Contribute a test'),
      `<p class="sub">${esc(row.report.model.name)} · ${esc(row.id)}</p>
      <div class="callout warn">${t('提交到 GitHub 的内容和署名将立即公开。请核对模型名、系统、版本、UTC 时间及用时。审核后才会收录。', 'GitHub issues and your profile are public on submission. Review tags, platform, versions, UTC time and timings before posting. Inclusion requires review.')}</div>
      <label class="check"><input id="hw" type="checkbox" ${hardware ? 'checked' : ''}>${t('附带硬件与上下文信息', 'Include hardware and context')}</label>
      <textarea id="submission" readonly rows="8" aria-label="GitHub">${esc(contribution(row))}</textarea>
      <label class="check"><input id="attest" type="checkbox">${t('这是我本人的实测，同意以 MIT 许可公开这份报告。', 'I ran this test and agree to publish this report under the MIT license.')}</label>
      <div class="row wrap">${btn('copySubmission', t('复制投稿', 'Copy submission'), 'copy', 'btn primary', 'id="copyResult" disabled')}<span hidden id="issue">${link(issueForm, t('前往 GitHub 粘贴并提交', 'Paste on GitHub'))}</span></div>`,
    );
    $('#attest').onchange = (e) => {
      $('#copyResult').disabled = !e.target.checked;
      $('#issue').hidden = !e.target.checked;
    };
    $('#hw').onchange = (e) => shareBox(type, id, e.target.checked).catch((e) => toast(msg(e)));
    return;
  }
  modal(
    posting ? t('提交前预览', 'Review submission') : t('导出数据', 'Export data'),
    `<p class="sub">${posting ? t('发送到 ', 'Send to ') + esc(state.registry) : t('仅在本地保存文件。', 'Save a local file only.')} ${t('包含系统、时间戳和模型标签，请先检查。', 'Review OS, timestamps and model names first.')}</p>
 <label class="check"><input id="hw" type="checkbox" ${hardware ? 'checked' : ''}>${t('附带硬件与上下文信息', 'Include hardware and context')}</label>
 <textarea readonly rows="10" aria-label="JSON">${esc(JSON.stringify(posting ? exportData.records[0] : exportData, null, 2))}</textarea>
 ${posting ? btn('send:' + id, t('确认提交审核', 'Submit for review'), 'share', 'btn primary') : btn('download', t('保存 JSON', 'Save JSON') + ' · ' + ids.length, 'export', 'btn primary')}`,
  );
  $('#hw').onchange = (e) => shareBox(type, id, e.target.checked).catch((e) => toast(msg(e)));
}
async function act(action, el) {
  const [a, id] = action.split(':');
  if (a === 'nav') return navigate(id);
  if (a === 'forumPrev' || a === 'forumNext') {
    offset += a === 'forumPrev' ? -10 : 10;
    return forumResults();
  }
  if (a === 'menu') return $('aside').classList.toggle('visible');
  if (a === 'lang') {
    en = !en;
    localStorage.setItem('language', en ? 'en' : 'zh');
    return layout();
  }
  if (a === 'close') return dialog.close();
  if (a === 'exit') {
    if (!dialog.open)
      return modal(
        t('退出工作台？', 'Quit workspace?'),
        '<p>' +
          t('本地记录将保留，退出后可重新启动。', 'Your local results will remain available.') +
          '</p>' +
          btn('exit', t('确认退出', 'Quit'), 'exit', 'btn danger'),
      );
    await api('exit');
    exiting = true;
    dialog.close();
    root.innerHTML =
      '<div class="empty"><h1>Orbit Check</h1><p>' +
      t('服务已关闭，可以关闭窗口。', 'Service stopped. You can close this window.') +
      '</p></div>';
    return;
  }
  if (a === 'filters') return filters();
  if (a === 'apply') {
    system = $('#os').value;
    filter = $('#tool').value;
    offset = 0;
    dialog.close();
    return library();
  }
  if (a === 'reset') {
    dialog.close();
    clear();
    return library();
  }
  if (a === 'sort') {
    dir = order === id ? -dir : id === 'model' ? 1 : -1;
    order = id;
    offset = 0;
    return renderRows();
  }
  if (a === 'previous' || a === 'next') {
    offset += a === 'previous' ? -10 : 10;
    return renderRows();
  }
  if (a === 'detail') return detail(getRow(id));
  if (a === 'compare') return compare();
  if (a === 'models') return modelsLoad();
  if (a === 'times') {
    times = Number(id);
    return runPage();
  }
  if (a === 'retest') {
    if (job?.running) return toast(msg(Error('BUSY')));
    choice = getRow(id).report.model.name;
    times = 3;
    inventory = null;
    return navigate('run');
  }
  if (a === 'start') {
    el.disabled = true;
    try {
      job = (await api('run', { model: choice, repeat: times })).job;
      layout();
      pollJob();
    } finally {
      el.disabled = false;
    }
    return;
  }
  if (a === 'stop') {
    el.disabled = true;
    await api('cancel');
    return;
  }
  if (a === 'card') return card(id);
  if (a === 'copySubmission' && $('#attest')?.checked) {
    try {
      await navigator.clipboard.writeText($('#submission').value);
      toast(
        t('已复制，请在 GitHub 粘贴后自行提交。', 'Copied. Paste into the GitHub issue and review.'),
      );
    } catch {
      $('#submission').select();
      toast(t('请手动复制选中文字', 'Copy the selected text manually'));
    }
    return;
  }
  if (a === 'copy') {
    try {
      await navigator.clipboard.writeText($('#draft').value);
      toast(t('草稿已复制', 'Draft copied'));
    } catch {
      $('#draft').select();
      toast(t('请手动复制选中文字', 'Copy the selected text manually'));
    }
    return;
  }
  if (a === 'link') {
    let topic = $('#topic').value.trim();
    if (topic && state.forum === project && !/^[1-9]\d{0,11}$/.test(topic)) {
      topic = discussionId(topic);
      if (!topic)
        return toast(
          t(
            '请输入 Orbit Check 的 GitHub 讨论地址或编号',
            'Enter an Orbit Check discussion URL or number',
          ),
        );
    }
    if (topic && !/^[1-9]\d{0,11}$/.test(topic)) {
      let u;
      try {
        u = new URL(topic);
      } catch {}
      const match =
        u?.origin === state.forum &&
        u.pathname.match(/^\/t\/(?:(?!\d+\/)[^/]+\/)?([1-9]\d{0,11})(?:\/\d+)?\/?$/);
      if (!match)
        return toast(
          t('请输入正确的主题编号或本站主题链接', 'Enter a topic number or a URL from this forum'),
        );
      topic = match[1];
    }
    const hw = $('#hardware')?.checked,
      embed = $('#includeRecord').checked;
    await api('link', { id, topic });
    await load();
    await card(id, hw, embed);
    toast(t('已更新关联', 'Link updated'));
    return;
  }
  if (a === 'import') return importBox();
  if (a === 'preview') return previewImport();
  if (a === 'confirmImport' && staged) {
    const r = await api('import', { text: staged, confirm: true });
    dialog.close();
    await load();
    toast(
      t(
        '新增 ' + r.added + ' 条，跳过 ' + r.duplicates + ' 条重复记录',
        r.added + ' added, ' + r.duplicates + ' duplicates skipped',
      ),
    );
    return;
  }
  if (a === 'export' || a === 'submit') return shareBox(a, id, !!$('#hardware')?.checked);
  if (a === 'download') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(exportData)], { type: 'application/json' }));
    a.download =
      'orbit-' +
      new Date().toISOString().slice(0, 10) +
      '-' +
      exportData.records[0].id.slice(0, 8) +
      '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    dialog.close();
    return;
  }
  if (a === 'send') {
    el.disabled = true;
    try {
      const r = await api('submit', { id, hardware: !!exportData.records[0].device, confirm: true });
      dialog.close();
      toast(
        r.duplicate
          ? t('记录已存在', 'Already received')
          : t('已提交，等待审核', 'Submitted for review'),
      );
    } finally {
      el.disabled = false;
    }
    return;
  }
  if (a === 'sync') {
    el.disabled = true;
    try {
      const r = await api('sync');
      await load();
      toast(t('新增 ' + r.added + ' 条已审核记录', r.added + ' approved results added'));
    } finally {
      el.disabled = false;
    }
    return;
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (e.target.closest('main') && $('aside.visible')) {
    $('aside').classList.remove('visible');
    return;
  }
  if (el) return act(el.dataset.act, el).catch((err) => toast(msg(err)));
  const id = e.target.closest('tr[data-id]')?.dataset.id;
  if (id && !e.target.matches('input')) detail(getRow(id));
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dialog.close();
  }
});
document.addEventListener('change', (e) => {
  const id = e.target.dataset.choose;
  if (!id) return;
  if (!e.target.checked) selected = selected.filter((s) => s !== id);
  else if (selected.length === 3) {
    toast(t('最多同时对比 3 份报告', 'Compare up to 3 reports'));
    e.target.checked = false;
    return;
  } else selected.push(id);
  renderRows();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('tr[data-id]')) detail(getRow(e.target.dataset.id));
});
setInterval(async () => {
  if (exiting) return;
  try {
    await api('job');
  } catch {
    toast(t('本地服务已断开，请重新启动。', 'Local service disconnected. Please restart.'));
  }
}, 25000);
load().catch((e) => {
  root.textContent = msg(e);
});
