import { isModelId, isCloud } from './schema.mjs';
export { isModelId, isCloud };
import { request } from 'node:http';

export class Problem extends Error {
  constructor(code) { super(code); this.code = code; }
}

// No environment proxy, arbitrary URL, redirects or automatic model downloads.
export function ollama(port, signal) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Problem('BAD_PORT');
  return (path, body, timeout = 12000) => new Promise((resolve, reject) => {
    const deadline = AbortSignal.timeout(timeout);
    const req = request({
      hostname: '127.0.0.1', port, path, method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' }, agent: false,
      signal: signal ? AbortSignal.any([deadline, signal]) : deadline
    }, res => {
      const chunks = [];
      let total = 0;
      res.on('error', () => reject(new Problem('OLL_IO')));
      res.on('data', chunk => {
        total += chunk.length;
        if (total > 8 * 1024 * 1024) {
          reject(new Problem('OLL_DATA'));
          res.destroy();
        } else chunks.push(chunk);
      });
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Problem('OLL_HTTP'));
        try {
          const data = JSON.parse(Buffer.concat(chunks).toString());
          if (!data || typeof data !== 'object' || data.error) throw new Error();
          resolve(data);
        } catch { reject(new Problem('OLL_DATA')); }
      });
    });
    req.on('error', () => reject(new Problem(deadline.aborted ? 'TIMEOUT' : 'OLL_IO')));
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

export async function inventory(api) {
  const version = (await api('/api/version')).version;
  const { models } = await api('/api/tags');
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+[\w.+-]*$/.test(version) || !Array.isArray(models))
    throw new Problem('OLL_DATA');
  return { version, models: models.filter(m => isModelId(m?.name) && !isCloud(m)) };
}

export async function inspectModel(api, available, requested) {
  if (!isModelId(requested)) throw new Problem('BAD_MODEL');
  if (isCloud({name: requested})) throw new Problem('CLOUD');
  const model = available.find(m => m.name === requested) ||
    available.find(m => m.name === requested + ':latest');
  if (!model) throw new Problem('MISSING');
  const details = await api('/api/show', { model: model.name });
  if (isCloud(details) || isCloud(model)) throw new Problem('CLOUD');
  if (!Array.isArray(details.capabilities) || !details.details) throw new Problem('OLL_DATA');
  const quant = details.details.quantization_level;
  return {
    name: model.name,
    digest: /^[a-f0-9]{64}$/i.test(model.digest) ? model.digest.slice(0,12) : null,
    quant: typeof quant === 'string' && /^[a-z0-9_.-]{1,20}$/i.test(quant) ? quant : null,
    tools: details.capabilities.includes('tools'),
    thinking: details.capabilities.includes('thinking')
  };
}

export function validateTool(message) {
  const calls = message?.tool_calls;
  if (!Array.isArray(calls) || !calls.length) throw new Problem('TOOL_TEXT');
  const fn = calls[0]?.function;
  const args = fn?.arguments;
  if (calls.length !== 1 || fn?.name !== 'lookup_label' || args?.id !== 'orbit' ||
      Object.keys(args).length !== 1) throw new Problem('TOOL_ARGS');
}

// A single synthetic tool with fixed parameters. No model output is executed.
export async function toolProbe(api, model, timeout) {
  if (!model.tools) throw new Problem('NO_TOOLS');
  const data = await api('/api/chat', {
    model: model.name, stream: false, ...(model.thinking ? {think: false} : {}),
    messages: [{role:'user', content:'Call lookup_label exactly once with id "orbit". Use a structured tool call. No prose.'}],
    tools: [{type:'function', function:{
      name:'lookup_label', description:'Return the practice label for an ID',
      parameters:{type:'object',properties:{id:{type:'string',enum:['orbit']}},required:['id']}
    }}],
    options:{temperature:0, num_predict:256}
  },timeout);
  validateTool(data.message);
}
