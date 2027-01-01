import { it, expect } from 'vitest';
import { digest, prepareCut } from '../voiceCut';
function wav(frames: number, value = 3, rate = 8000, channels = 1) {
  const stride = channels * 2,
    b = Buffer.alloc(44 + frames * stride, value);
  b.write('RIFF');
  b.writeUInt32LE(b.length - 8, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(channels, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * stride, 28);
  b.writeUInt16LE(stride, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(b.length - 44, 40);
  return b;
}
function fixture() {
  const master = wav(8000),
    take = wav(400, 17);
  const lines = Array.from({ length: 10 }, (_, i) => ({
    id: 'l' + i,
    track: ['thought', 'direction', 'narration'][i] ?? 'dialogue',
    inFrame: 800 * i,
    outFrame: 800 * i + 400,
    text: digest('line' + i),
    revision: 1,
    pronunciation: digest('reading-v1'),
  }));
  const book = {
    master: digest(master),
    actor: 'zhou-yu',
    episode: 'meeting-light',
    voice: 'desk-test',
    format: 'oz-recut-1',
    lines,
  };
  const session = prepareCut(book, master),
    stamp = {
      source: book.master,
      actor: book.actor,
      voice: book.voice,
      expires: '2042-01-01T00:00:00.000Z',
      status: 'approved',
      edits: [3, 5, 8].map((i) => ({
        id: lines[i].id,
        binding: session.index.lines[i].binding,
        take: digest(take),
      })),
    };
  return { session, master, take, book, stamp };
}
it('replaces three approved lines, leaves padding, neighbours and the original master untouched', () => {
  const { session, master, take, book, stamp } = fixture();
  const { output, report } = session.render(stamp, () => take, 1);
  expect(digest(master)).toBe(book.master);
  expect(output.length).toBe(master.length);
  const expected = Buffer.from(master);
  for (const i of [3, 5, 8]) take.copy(expected, 44 + 1600 * i, 44);
  expect(output.equals(expected)).toBe(true);
  expect(report.lines.filter((l) => l.after !== l.original).map((l) => l.id)).toEqual(['l3', 'l5', 'l8']);
  expect(JSON.stringify(report)).not.toContain('desk-test');
});
it.each([0, 1, 2])('never accepts non-dialogue slot %i even if it contains a quotation', (i) => {
  const { book, master, stamp, take } = fixture();
  book.lines[i].text = digest('“我来了。”');
  const session = prepareCut(book, master);
  expect(session.index.lines[i].binding).toBeNull();
  stamp.edits[0].id = 'l' + i;
  expect(() => session.render(stamp, () => take, 1)).toThrow('line-changed');
});
it.each([
  { revision: 2 },
  { pronunciation: digest('new') },
  { text: digest('other') },
  { inFrame: 2401 },
  { track: 'thought' },
])('invalidates new markup or a changed cut %#', (patch) => {
  const { book, master, stamp, take } = fixture();
  Object.assign(book.lines[3], patch);
  expect(() => prepareCut(book, master).render(stamp, () => take, 1)).toThrow('line-changed');
});
it.each([
  { status: 'revoked' },
  { actor: 'liang-ce' },
  { voice: 'old' },
  { expires: '1970-01-01T00:00:00.001Z' },
  { source: digest('other') },
])('checks all rights before reading any recording %#', (change) => {
  const { session, stamp, take } = fixture();
  let count = 0;
  expect(() =>
    session.render(
      { ...stamp, ...change },
      () => {
        count++;
        return take;
      },
      1,
    ),
  ).toThrow();
  expect(count).toBe(0);
});
it.each([
  wav(399),
  wav(401),
  wav(400, 3, 16000),
  wav(400, 4, 8000, 2),
  wav(400, 0),
  wav(400),
  Buffer.alloc(40),
])('rejects a broken take and accepts a corrected retry %#', (bad) => {
  const { session, stamp, take } = fixture();
  expect(() =>
    session.render({ ...stamp, edits: stamp.edits.map((e) => ({ ...e, take: digest(bad) })) }, () => bad, 1),
  ).toThrow();
  expect(() => session.render(stamp, () => take, 1)).not.toThrow();
});
it('detects an edit applied to the wrong original or wrong actor', () => {
  const { master, book, stamp, take, session } = fixture();
  expect(() => prepareCut({ ...book, actor: 'xu-che' }, master)).toThrow('casting');
  expect(() => session.render(stamp, () => wav(400, 13), 1)).toThrow('take-changed');
  master[100]++;
  expect(() => session.render(stamp, () => take, 1)).toThrow('master-changed');
});
it('denies duplicate IDs, duplicated decisions and overlapping edits', () => {
  const { master, book, stamp, take, session } = fixture();
  expect(() => session.render({ ...stamp, edits: stamp.edits.concat(stamp.edits) }, () => take, 1)).toThrow(
    'line-changed',
  );
  book.lines[2].inFrame = 810;
  expect(() => prepareCut(book, master)).toThrow('line-bounds');
  book.lines[2].inFrame = 1600;
  book.lines[2].id = book.lines[1].id;
  expect(() => prepareCut(book, master)).toThrow('line-bounds');
});

it('compares each approved change with identical handles and no adjacent dialogue', () => {
  const { session, master, stamp, take } = fixture();
  const { clips, report } = session.compare(stamp, () => take, 1);
  expect(clips.map((c) => c.cue.id)).toEqual(['l3', 'l5', 'l8']);
  for (const { before, after, cue } of clips) {
    expect(cue.offset).toBe(400);
    expect(cue.frames).toBe(1200);
    expect(before.length).toBe(2444);
    expect(before.subarray(44)).toEqual(
      master.subarray(44 + 2 * (cue.inFrame - 400), 44 + 2 * (cue.outFrame + 400)),
    );
    expect(after.subarray(44, 844)).toEqual(before.subarray(44, 844));
    expect(after.subarray(844, 1644)).toEqual(take.subarray(44));
    expect(after.subarray(1644)).toEqual(before.subarray(1644));
    expect(digest(after)).toBe(cue.after);
    expect(digest(before)).toBe(cue.before);
  }
  expect(report.source).toBe(digest(master));
  expect(report.copy).toBe(session.render(stamp, () => take, 1).report.copy);
});
it('rejects revoked or stale comparison requests before loading any sample', () => {
  const { session, stamp, take } = fixture();
  let count = 0;
  const load = () => {
    count++;
    return take;
  };
  expect(() => session.compare({ ...stamp, status: 'revoked' }, load, 1)).toThrow('rights');
  expect(() => session.compare(stamp, load, Date.parse(stamp.expires))).toThrow('rights');
  expect(count).toBe(0);
});
