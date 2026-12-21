import { cleanReport } from './schema.mjs';
import { stats } from './lab.mjs';

// Read a CLI report or a single desktop export. Keep only comparison fields.
// File content never becomes markup, a URL, or a shell argument.
export function compare(row, text) {
  if (typeof text !== 'string' || text.length > 65536) throw Error('INVALID_RECORD');
  let data = JSON.parse(text);
  if (data?.format === 'orbit-check/1') {
    if (!Array.isArray(data.records) || data.records.length !== 1) throw Error('INVALID_RECORD');
    data = data.records[0];
  }
  const { report: r } = cleanReport(data);
  if (r.model.name !== row.name) throw Error('OTHER_MODEL');
  const codes = r.stages.filter((s) => s.id === 'edit').map((s) => s.code);
  const native = r.stages.find((s) => s.id === 'native').code;
  const sameBuild = Boolean(r.model.digest && r.model.digest === row.digest && r.model.quant === row.quant);
  const sameCodes = native === row.native && codes.join() === row.codes.join();
  const os = { darwin: 'macOS', linux: 'Linux', win32: 'Windows', freebsd: 'FreeBSD' }[r.os];
  const versions = os + ' ' + r.arch + ' · OpenCode ' + r.opencode + ' · Ollama ' + r.ollama;
  const build = (r.model.digest || '?') + ' · ' + (r.model.quant || '?');
  return {
    sameBuild,
    sameCodes,
    versions,
    build,
    mine: [stats({ codes }).score, native, codes.join(' / ')].join(' · '),
    lab: [stats(row).score, row.native, row.codes.join(' / ')].join(' · '),
  };
}
