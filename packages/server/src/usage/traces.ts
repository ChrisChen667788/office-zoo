import { createHash } from 'node:crypto';
import type { Snapshot } from './ledger';

// Opt-in offline OTLP/JSON export for an operator's self-hosted collector.
// No SDK auto-instrumentation, resource detection, logs or network transport.
function attribute(key: string, value: string | number) {
  return { key, value: typeof value === 'number' ? { intValue: String(value) } : { stringValue: value } };
}
const ns = (ms: number) => (BigInt(ms) * 1000000n).toString();
export function traceLines(data: Snapshot) {
  const lines: string[] = [];
  for (const entry of data.entries) {
    const r = entry.result;
    if (!r) continue;
    const q = entry.request;
    const digest = (name: string) =>
      createHash('sha256')
        .update('office-zoo/usage/' + q.job + '/' + name)
        .digest('hex');
    const attributes = [
      attribute('zoo.mode', q.mode),
      attribute('zoo.task', q.task),
      attribute('zoo.model', q.model),
      attribute('zoo.attempt', q.attempt),
      attribute('zoo.result', r.outcome),
    ];
    if (r.first !== null) attributes.push(attribute('zoo.first_ms', r.first));
    if (r.input !== null) attributes.push(attribute('zoo.input_tokens', r.input));
    if (r.output !== null) attributes.push(attribute('zoo.output_tokens', r.output));
    if (r.billed !== null) attributes.push(attribute('zoo.billed_characters', r.billed));
    if (r.audioMs !== null) attributes.push(attribute('zoo.audio_ms', r.audioMs));
    const span = {
      traceId: digest('trace').slice(0, 32),
      spanId: digest(String(q.attempt)).slice(0, 16),
      name: 'office-zoo.' + q.task.toLowerCase(),
      kind: 3,
      startTimeUnixNano: ns(entry.started),
      endTimeUnixNano: ns(entry.started + r.elapsed),
      status: { code: r.outcome === 'ok' ? 1 : 2 },
      attributes,
    };
    lines.push(
      JSON.stringify({
        resourceSpans: [
          {
            resource: { attributes: [attribute('service.name', 'office-zoo')] },
            scopeSpans: [{ scope: { name: 'office-zoo.usage' }, spans: [span] }],
          },
        ],
      }),
    );
  }
  return lines.length ? lines.join('\n') + '\n' : '';
}
