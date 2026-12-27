import { expect, it, vi } from 'vitest';
import { practiceCue, isPracticeCue } from '@furball/shared';
import { readChatResponse } from '../negotiationTurn';
const id = 'abcd12345678';
const result = {
  hrMessage: '我会用邮件回复。',
  round: 1,
  isOver: false,
  outcome: null,
  scoreSource: 'model',
  cue: practiceCue('rookie', ['书面记录']),
  scores: { legalKnowledge: 70, negotiationSkill: 90, evidenceAwareness: 68, emotionalControl: 85 },
};
const frame = (event: string, seq: number, data: unknown, turnId = id) =>
  'event: ' + event + '\r\ndata: ' + JSON.stringify({ turnId, seq, data }) + '\r\n\r\n';
const stream = (contents: string) =>
  new Response(
    new ReadableStream({
      start(c) {
        for (const byte of new TextEncoder().encode(contents)) c.enqueue(Uint8Array.of(byte));
        c.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } },
  );
const parse = (res: Response, preview = vi.fn(), controller = new AbortController()) =>
  readChatResponse(res, { id, round: 1, preview }, controller.signal);
it('replaces partial UTF8 and split CRLF only on complete frames', async () => {
  const publish = vi.fn();
  expect(
    await parse(
      stream(
        frame('delta', 1, { text: '我' }) + frame('delta', 2, { text: '我会📨' }) + frame('final', 3, result),
      ),
      publish,
    ),
  ).toEqual(result);
  expect(publish.mock.calls).toEqual([['我'], ['我会📨']]);
});
it('reads previous JSON servers and checks their round too', async () => {
  expect(await parse(Response.json({ ...result, cue: undefined, scoreSource: undefined }))).toMatchObject({
    round: 1,
  });
  await expect(parse(Response.json({ ...result, round: 2 }))).rejects.toThrow();
});
it.each([
  frame('delta', 1, { text: '还没讲完' }),
  frame('final', 2, result),
  frame('final', 1, result, 'other'),
  frame('cancelled', 1, null),
  frame('final', 1, { ...result, round: 5 }),
  frame('final', 1, { ...result, cue: { ...result.cue, defensiveness: 101 } }),
  frame('final', 1, { ...result, isOver: true }),
  frame('final', 1, { ...result, scores: {} }),
  frame('final', 1, { ...result, scoreSource: 'opening' }),
  frame('final', 1, { ...result, hrMessage: ' ' }),
  frame('delta', 1, { text: '好' }) + frame('final', 1, result),
  'bad\n\n',
])('rejects broken frame %#', async (text) => {
  await expect(parse(stream(text))).rejects.toThrow();
});
it('propagates only actionable errors', async () => {
  await expect(
    parse(stream(frame('error', 1, { reason: 'quota', error: '余额不足' }))),
  ).rejects.toMatchObject({ detail: '余额不足' });
  await expect(parse(stream(frame('error', 1, { error: 'internal' })))).rejects.toMatchObject({
    detail: undefined,
  });
});
it('cancels an unfinished body even when fetch has already returned', async () => {
  const ctrl = new AbortController();
  const stop = vi.fn();
  const response = new Response(new ReadableStream({ cancel: stop }), {
    headers: { 'Content-Type': 'text/event-stream' },
  });
  const pending = parse(response, vi.fn(), ctrl);
  ctrl.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(stop).toHaveBeenCalledOnce();
});
it('encodes practice as replayable, capped moves with no reward for repeats', () => {
  const one = practiceCue('rookie', ['给我一封邮件。']);
  expect(one).toMatchObject({ before: 40, defensiveness: 32, currentTactic: 'record' });
  expect(practiceCue('rookie', ['给我一封邮件。', '给我一封邮件！'])).toMatchObject({
    defensiveness: 32,
    currentTactic: 'repeat',
  });
  expect(practiceCue('veteran', ['明天可以吗？'])).toMatchObject({
    defensiveness: 49,
    currentTactic: 'date',
  });
  expect(
    practiceCue(
      'demon',
      Array.from({ length: 9 }, (_, i) => '否则我就曝光你' + i),
    ),
  ).toMatchObject({ defensiveness: 100 });
  expect(
    practiceCue(
      'rookie',
      Array.from({ length: 9 }, (_, i) => '第' + i + '份会议纪要'),
    ),
  ).toMatchObject({ defensiveness: 0 });
  expect(isPracticeCue({ ...one, currentTactic: 'constructor' })).toBe(false);
});
