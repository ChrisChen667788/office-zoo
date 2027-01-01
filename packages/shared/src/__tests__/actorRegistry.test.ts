import { expect, it } from 'vitest';
import { publicReading, readEntry, stageActor } from '../data/actorRegistry';
it('keeps stable aliases separate from skin, occupation and voice', () => {
  expect(stageActor('p0:ticket')).toMatchObject({ actorId: 'zhou-yu', name: '周屿' });
  expect(stageActor('p0:pens')).toEqual(stageActor('liang-ce'));
  for (const input of ['grinder', 'qingnian', '周屿', 'toString', '__proto__', null, 123])
    expect(stageActor(input)).toBeNull();
});
it('only carries explicitly allowed cast and public episode pairs', () => {
  const route = publicReading('meeting-light', 'home');
  expect(readEntry(route)).toEqual(route);
  expect(readEntry(route)).not.toBe(route);
  expect(readEntry(publicReading('open-mic', 'curtain'))?.actorId).toBeNull();
  for (const bad of [
    null,
    {},
    [],
    { ...route, actorId: 'liang-ce' },
    { ...route, source: 'bar' },
    { ...route, publicEpisodeId: '__proto__' },
    { actorId: 'zhou-yu', source: 'home' },
  ])
    expect(readEntry(bad)).toBeNull();
});
it.each(['replayId', 'userId', 'text', 'returnUrl', 'profile', 'vote', 'saveId'])(
  'rejects extra %s even for valid content',
  (field) => {
    expect(readEntry({ ...publicReading('last-shuttle', 'library'), [field]: 'private' })).toBeNull();
  },
);
