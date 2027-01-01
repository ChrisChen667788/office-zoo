import { it, expect } from 'vitest';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  readdirSync,
  existsSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { planStems } from '../stems';
import { digest } from '../voiceCut';
import { checkBundle, resumeStems } from '../resumeStems';

function testRoom(fn: (root: string, load: (title?: string) => ReturnType<typeof planStems>) => void) {
  const root = mkdtempSync(join(tmpdir(), 'oz-edit-'));
  try {
    const audio = Buffer.alloc(4800044);
    audio.write('RIFF');
    audio.writeUInt32LE(audio.length - 8, 4);
    audio.write('WAVEfmt ', 8);
    audio.writeUInt32LE(16, 16);
    audio.writeUInt16LE(1, 20);
    audio.writeUInt16LE(1, 22);
    audio.writeUInt32LE(8000, 24);
    audio.writeUInt32LE(16000, 28);
    audio.writeUInt16LE(2, 32);
    audio.writeUInt16LE(16, 34);
    audio.write('data', 36);
    audio.writeUInt32LE(audio.length - 44, 40);
    const tracks = ['dialogue', 'props'].map((kind, i) => {
      audio[44] = i + 1;
      writeFileSync(join(root, kind + '.wav'), audio);
      return { kind, sha: digest(audio) };
    });
    fn(root, (text = 'A') => {
      const data = Buffer.from(
        JSON.stringify({
          format: 'oz-edit-1',
          episode: 'test',
          durationMs: 300000,
          tracks,
          cues: [{ id: 'a', startMs: 0, endMs: 500, text }],
        }),
      );
      return planStems(data, {
        source: digest(data),
        status: 'approved',
        scope: 'local-review',
        expires: '2099-01-01T00:00:00Z',
        allowed: tracks.map((t) => t.kind),
        subtitles: true,
      });
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
it('resumes after three interruptions, repairs only one damaged piece and never overwrites delivery', () =>
  testRoom((root, load) => {
    const out = join(root, 'out');
    for (let stop = 1; stop <= 3; stop++) {
      expect(() =>
        resumeStems(load, root, root, out, (n) => {
          if (n === stop) throw Error('interrupt');
        }),
      ).toThrow('interrupt');
      expect(existsSync(out)).toBe(false);
    }
    const work = join(root, 'oz-wav-srt-1-' + load().binding);
    const saved = readdirSync(work);
    expect(saved).toHaveLength(3);
    expect(resumeStems(load, root, root, out)).toMatchObject({ written: 1, reused: 3 });
    const last = readdirSync(work).find((n) => !saved.includes(n))!;
    writeFileSync(join(work, last), 'truncated');
    expect(resumeStems(load, root, root, out + '2')).toMatchObject({ written: 1, reused: 3 });
    expect(resumeStems(load, root, root, out)).toMatchObject({ written: 0, existing: true });
    expect(() => resumeStems(() => load('B'), root, root, out)).toThrow();
    expect(checkBundle(load(), out).tracks).toHaveLength(2);
    writeFileSync(join(out, 'captions.srt'), 'bad');
    expect(() => resumeStems(load, root, root, out)).toThrow('captions');
    expect(readFileSync(join(out, 'captions.srt'), 'utf8')).toBe('bad');
  }));
it('stops stale work, refuses extra files and rejects incomplete output', () =>
  testRoom((root, load) => {
    let changed = false;
    const out = join(root, 'out');
    expect(() =>
      resumeStems(
        () => load(changed ? 'B' : 'A'),
        root,
        root,
        out,
        () => {
          changed = true;
        },
      ),
    ).toThrow('changed');
    expect(existsSync(out)).toBe(false);
    mkdirSync(out);
    expect(() => resumeStems(load, root, root, out)).toThrow('contents');
    resumeStems(load, root, root, out + '2');
    writeFileSync(join(out + '2', 'draft.json'), '{}');
    expect(() => checkBundle(load(), out + '2')).toThrow('contents');
  }));
