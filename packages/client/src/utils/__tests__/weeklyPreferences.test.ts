import { expect, it } from 'vitest';
import { readPreferences } from '../weeklyPreferences';

const prefs = {
  counts: { alibaba: 0, pua: 0, posh: 1, direct: 3 },
  dominantStyle: 'direct',
  dominantLabel: '直球版',
  total: 4,
};

it('supports older counts without events and new histories', async () => {
  expect(await readPreferences(Response.json(prefs))).toEqual({ ...prefs, events: [] });
  const events = [{ style: 'direct', ts: Date.now() }];
  expect((await readPreferences(Response.json({ ...prefs, events }))).events).toEqual(events);
});

it('distinguishes HTTP errors, incomplete histories and malformed events from empty preferences', async () => {
  await expect(readPreferences(Response.json(prefs, { status: 429 }))).rejects.toThrow();
  for (const bad of [
    null,
    {},
    { total: 0 },
    { ...prefs, total: -1 },
    { ...prefs, events: [null] },
    { ...prefs, dominantStyle: 'unknown' },
    { ...prefs, recent: {} },
    { ...prefs, events: [{ style: 'odd', ts: 0 }] },
  ]) {
    await expect(readPreferences(Response.json(bad))).rejects.toThrow();
  }
});
