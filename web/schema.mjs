export function isModelId(name) {
  return (
    typeof name === 'string' &&
    name.length <= 180 &&
    /^[a-zA-Z0-9][\w.-]*(?:\/[a-zA-Z0-9][\w.-]*)*(?::[a-zA-Z0-9][\w.-]*)?$/.test(name)
  );
}

export function isCloud(model) {
  return (
    /(?:^|[:./_-])cloud(?:$|[:./_-])/i.test(model.name || model.model || '') ||
    Boolean(
      model.remote_model ||
        model.remote_host ||
        model.details?.remote_model ||
        model.details?.remote_host,
    )
  );
}

const fail = () => {
  throw new Error('INVALID_RECORD');
};
export const valid = (condition) => {
  if (!condition) fail();
};
export function number(n, limit = 1000000) {
  valid(Number.isSafeInteger(n) && n >= 0 && n <= limit);
  return n;
}
export function field(s, re) {
  valid(typeof s === 'string' && re.test(s));
  return s;
}
const version = (s) => field(s, /^\d{1,4}\.\d{1,4}\.\d{1,5}[a-zA-Z0-9._+-]{0,20}$/);
const outcomes = {
  server: ['PASS', 'OLL_IO', 'OLL_DATA', 'OLL_HTTP', 'TIMEOUT'],
  model: ['PASS', 'MISSING', 'CLOUD', 'OLL_HTTP', 'OLL_IO', 'OLL_DATA', 'TIMEOUT'],
  native: ['PASS', 'TOOL_TEXT', 'TOOL_ARGS', 'NO_TOOLS'],
  client: ['PASS', 'OC_CONFIG', 'OC_VERSION', 'OC_MISSING', 'OC_LIST', 'OC_EXIT', 'TIMEOUT'],
  edit: ['PASS', 'RECOVERED', 'F01', 'F02', 'F03', 'OC_EVENTS', 'OC_EXIT', 'OC_UNEXPECTED', 'TIMEOUT'],
};

// Rebuild from an allowlist. A report never supplies its provenance or its approval.
export function cleanReport(input) {
  const r = input?.report ?? input;
  valid(r && r.command === 'run' && r.schema === 1 && r.task === 'EDIT-01');
  valid(r.model && isModelId(r.model.name) && !isCloud(r.model));
  const model = {
    name: r.model.name,
    quant: r.model.quant === null ? null : field(r.model.quant, /^[A-Za-z0-9_.-]{1,20}$/),
    digest: r.model.digest === null ? null : field(r.model.digest, /^[a-f0-9]{12}$/i),
    tools: r.model.tools,
    thinking: r.model.thinking,
  };
  valid(typeof model.tools === 'boolean' && typeof model.thinking === 'boolean');
  const count = number(r.requestedRuns, 10);
  valid(
    count > 0 && Array.isArray(r.stages) && r.stages.length >= 5 && r.stages.length <= 3 + 2 * count,
  );
  const expected = [
    ['server', 0],
    ['model', 0],
    ['client', 1],
    ['native', 0],
    ['edit', 1],
  ];
  for (let i = 2; i <= count; i++) expected.push(['client', i], ['edit', i]);
  let terminal = false;
  const stages = r.stages.map((s, i) => {
    const [id, attempt] = expected[i];
    valid(!terminal && s?.id === id && s.attempt === attempt && outcomes[id].includes(s.code));
    const ok = ['PASS', 'RECOVERED'].includes(s.code);
    if (id === 'native') valid(model.tools === (s.code !== 'NO_TOOLS'));
    valid(s.ok === ok && (ok || !['server', 'model', 'client'].includes(id)));
    if (s.code === 'TIMEOUT' || s.code === 'OC_UNEXPECTED') terminal = true;
    const row = { id, attempt, code: s.code, ok, ms: number(s.ms, 3600000) };
    if (id === 'edit' && s.evidence) {
      const { reads, edits, toolErrors } = s.evidence;
      row.evidence = {
        reads: number(reads, 256),
        edits: number(edits, 256),
        toolErrors: number(toolErrors, 256),
      };
      if (ok) valid(reads > 0 && edits > 0 && toolErrors > 0 === (s.code === 'RECOVERED'));
    }
    if (id === 'edit' && ok && !row.evidence) fail();
    return row;
  });
  valid(stages.at(-1).id === 'edit' && (stages.length === expected.length || terminal));
  const ok = stages.every((s) => s.ok);
  valid(ok === r.ok);
  const utc = field(r.utc, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  valid(
    Number.isFinite(Date.parse(utc)) &&
      new Date(utc).toISOString() === utc &&
      Date.parse(utc) <= Date.now() + 86400000,
  );
  const report = {
    schema: 1,
    version: version(r.version),
    task: r.task,
    command: 'run',
    utc,
    os: field(r.os, /^(win32|linux|darwin|freebsd)$/),
    arch: field(r.arch, /^(arm64|x64|arm|ia32|riscv64)$/),
    ollama: version(r.ollama),
    opencode: version(r.opencode),
    model,
    requestedRuns: count,
    stages,
    ok,
  };
  const d = input?.device;
  const device = d
    ? {
        gpu: d.gpu ? field(d.gpu, /^[A-Za-z0-9 .()_+-]{2,70}$/) : null,
        vramMiB: number(d.vramMiB ?? 0, 1048576),
        ramGiB: number(d.ramGiB ?? 0, 32768),
        requestedContext: number(d.requestedContext ?? 0, 4194304),
      }
    : null;
  return { report, device };
}
