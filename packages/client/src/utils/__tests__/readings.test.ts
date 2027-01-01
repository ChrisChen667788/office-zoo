import { it, expect } from 'vitest';
import { publicReading, stageActor, SEED_SCRIPTS, type ReadingId } from '@furball/shared';
import { performances, oldIds, collection } from '../../components/talkshow/readings';
it('returns to the opener only after three manually selected readings', () => {
  let id: ReadingId = 'meeting-light';
  const visited = new Set();
  for (let i = 0; i < 3; i++) {
    const entry = publicReading(id, 'curtain');
    visited.add(id);
    expect(performances[id].lines.every((l) => l.trim().length > 0)).toBe(true);
    expect(performances[id].lines.length).toBe(i ? 5 : 11);
    expect(!!stageActor(entry.actorId)).toBe(i !== 2);
    id = performances[id].next;
  }
  expect(id).toBe('meeting-light');
  expect(visited.size).toBe(3);
});
it('uses only curated bits and refuses incomplete or wrong-voice selections', () => {
  expect(new Set(oldIds).size).toBe(5);
  expect(collection(SEED_SCRIPTS)).toHaveLength(5);
  expect(collection(SEED_SCRIPTS)).toEqual(performances['open-mic'].lines);
  expect(collection(SEED_SCRIPTS.filter((s) => s.id !== oldIds[0]))).toEqual([]);
  expect(collection(SEED_SCRIPTS.map((s) => ({ ...s, persona: 'unknown' })))).toEqual([]);
});
