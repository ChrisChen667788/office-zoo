// Shared between the offline contact editor and the CLI. No filesystem or media.
import { z } from 'zod';
import { captions } from '../../../client/src/first-show/performance';
export interface Sheet {
  format: string;
  language: string;
  binding: string;
  clips: {
    name: 'stub' | 'hand' | 'bench' | 'lift';
    video: string;
    until: number;
    framesUs: number[];
  }[];
  beats: { beat: number; line: number; from: number; until: number }[];
}
export const event = z
  .object({
    clip: z.enum(['hand', 'lift', 'stub', 'bench']),
    frame: z.number().int().min(0).max(95),
    beat: z.number().int().min(1).max(captions.length),
    kind: z.enum(['p', 'b', 'm', 'pause', 'occluded']),
    // All times measured from the start of the master, in microseconds.
    soundUs: z.number().int().nonnegative().max(180e6).nullable(),
  })
  .strict();
export type ContactMark = z.infer<typeof event>;
const evidence = z
  .object({
    format: z.literal('oz-contacts-1'),
    language: z.literal('zh-CN'),
    binding: z.string().regex(/^[a-f0-9]{64}$/),
    marks: z.array(event).max(384),
  })
  .strict();
export function inspectContacts(sheet: Sheet, input: unknown) {
  const { binding, marks } = evidence.parse(input);
  if (sheet.language !== 'zh-CN' || sheet.format !== 'oz-contacts-1') throw Error('unsupported');
  if (binding !== sheet.binding) throw Error('stale');
  const seen = new Set<string>();
  const unique = new Set<number>();
  const lines = new Map<number, number>();
  const samples = marks.map(({ clip, frame, beat, kind, soundUs }) => {
    const cut = sheet.clips.find((c) => c.name === clip)!;
    const imageUs = cut.framesUs[frame];
    const slot = sheet.beats[beat - 1];
    const key = clip + '/' + frame;
    if (seen.has(key)) throw Error('duplicate');
    seen.add(key);
    const nearest = [Math.max(0, frame - 1), frame, Math.min(frame + 1, cut.framesUs.length - 1)];
    const position = {
      clip,
      frame,
      beat,
      line: slot.line,
      kind,
      imageUs,
      neighboursUs: nearest.map((i) => cut.framesUs[i]),
    };
    if (kind === 'pause' || kind === 'occluded') {
      if (soundUs !== null || imageUs < slot.from - 500000 || imageUs >= slot.until + 500000)
        throw Error('silence');
      return { ...position, status: 'excluded', deltaMs: null };
    }
    if (
      soundUs === null ||
      !Number.isSafeInteger(imageUs) ||
      soundUs < slot.from ||
      soundUs >= slot.until ||
      unique.has(soundUs) ||
      soundUs < cut.framesUs[0] - 500000 ||
      soundUs >= cut.until + 500000
    )
      throw Error('invalid');
    unique.add(soundUs);
    const delta = imageUs - soundUs;
    const status =
      Math.abs(delta) <= 150000 ? 'within' : delta > 0 ? 'picture-late' : 'picture-early';
    lines.set(slot.line, Math.max(lines.get(slot.line) ?? 0, Math.abs(delta)));
    return { ...position, soundUs, deltaMs: delta / 1000, status };
  });
  const worst = [...lines.values()].sort((x, y) => x - y);
  return {
    language: sheet.language,
    lines: worst.length,
    needsMore: Math.max(0, 30 - worst.length),
    p95Ms: worst.length ? worst[Math.ceil(0.95 * worst.length) - 1] / 1000 : null,
    // Count each spoken line once, even if many sounds were marked.
    redo: [...lines]
      .filter(([, d]) => d > 150000)
      .map(([n]) => n)
      .sort((a, b) => a - b),
    samples,
  };
}
