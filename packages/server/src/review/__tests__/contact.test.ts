import { it, expect } from 'vitest';
import { contactSheet, inspectContacts } from '../contact';
const load = (id: string) => Buffer.from(id);
const frames = () => Array.from({ length: 96 }, (_, n) => Math.round((n * 1e6) / 24));
const sheet = contactSheet(load, frames);
const { format, language, binding } = sheet;
const form = { format, language, binding };
const cue = (frame: number, delay: number) => ({
  clip: 'stub',
  frame,
  kind: 'm',
  beat: 22,
  soundUs: sheet.clips[0].framesUs[frame] - delay,
});
it('checks real PTS, keeps signs and counts at most one outlier per spoken line', () => {
  const r = inspectContacts(sheet, {
    ...form,
    marks: [cue(10, -200000), cue(20, 200000), cue(21, 150000), cue(25, -150000)],
  });
  expect(r.samples.map((s) => s.status)).toEqual([
    'picture-early',
    'picture-late',
    'within',
    'within',
  ]);
  expect(r.samples[0].neighboursUs).toEqual(sheet.clips[0].framesUs.slice(9, 12));
  expect(r.p95Ms).toBe(200);
  expect(r.needsMore).toBe(29);
  expect(r.redo).toEqual([sheet.beats[21].line]);
});
it('never substitutes a pause, missing annotations or excluded frames for measured speech', () => {
  for (const marks of [
    [],
    [
      { ...cue(5, 0), kind: 'pause', soundUs: null },
      { ...cue(12, 0), kind: 'occluded', soundUs: null },
    ],
  ]) {
    expect(inspectContacts(sheet, { ...form, marks })).toMatchObject({
      needsMore: 30,
      p95Ms: null,
      lines: 0,
      redo: [],
    });
  }
});
it('invalidates unrelated or malformed input', () => {
  for (const bad of [{ language: 'en' }, { extra: true }, { binding: 'invalid' }, { format: 'x' }])
    expect(() => inspectContacts(sheet, { ...form, marks: [], ...bad })).toThrow();
  const e = cue(10, 0);
  for (const marks of [
    [e, e],
    [e, { ...e, frame: 11 }],
    [{ ...e, frame: -1 }],
    [{ ...e, frame: 96 }],
    [{ ...e, soundUs: null }],
    [{ ...e, kind: 'pause' }],
    [{ ...e, beat: 23 }],
    [{ ...e, clip: 'lift' }],
    [{ ...e, beat: 0 }],
    [{ ...e, beat: 22.5 }],
  ]) {
    expect(() => inspectContacts(sheet, { ...form, marks })).toThrow();
  }
  for (const name of ['show.mp3', 'stub.mp4']) {
    const newer = contactSheet((id) => (id === name ? Buffer.from('changed') : load(id)), frames);
    expect(() => inspectContacts(newer, { ...form, marks: [e] })).toThrow();
  }
});
it('rejects missing frames, duplicate timestamps or clips extending beyond the master cut', () => {
  for (const probe of [
    () => frames().slice(1),
    () => frames().fill(0),
    () => frames().map((t, i) => (i === 95 ? 4e6 : t)),
  ]) {
    expect(() => contactSheet(load, probe)).toThrow();
  }
});
it('blocks unsupported language and sheet changes even with the original binding', () => {
  for (const patch of [{ language: 'en' }, { format: 'test' }]) {
    expect(() => inspectContacts({ ...sheet, ...patch }, { ...form, marks: [] })).toThrow(
      'unsupported',
    );
  }
});
