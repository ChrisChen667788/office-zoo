import { it, expect } from 'vitest';
import { publicReading, readEntry, stageActor } from '@furball/shared';
import { ticketActor, ticketContext, ticketCopy, publicDirection } from '../ticketIdentity';
import { boarding, story, rideNext, ticketNote } from '../story';
import cast from '../actor';
it('keeps the private bus scene out of the public reading aliases', () => {
  expect(ticketActor(ticketContext)?.actorId).toBe('zhou-yu');
  expect(ticketActor(ticketContext)?.actorId).toBe(publicReading('meeting-light', 'curtain').actorId);
  expect(stageActor(ticketContext)).toBeNull();
  expect(publicReading('last-shuttle', 'library').actorId).toBe('liang-ce');
  expect(readEntry({ actorId: 'zhou-yu', source: 'library', publicEpisodeId: ticketContext })).toBeNull();
  for (const key of ['last-shuttle', 'zhou-yu', 'meeting-light', '__proto__', null, {}])
    expect(ticketActor(key)).toBeNull();
});
it('uses the existing bus line for the front and keeps the stage text-only', () => {
  const ride = ticketCopy('ride', false),
    stage = ticketCopy('stage', false);
  expect(ride.quote).toBe(cast[ride.take!].text);
  expect(ride.quote).not.toContain('周屿');
  expect(ride.credit).toBe(stage.credit);
  expect(ride.credit).toContain('周屿');
  expect(stage.quote).toContain('工牌背后');
  expect(stage.take).toBeUndefined();
});
it('keeps masked cards silent and removes all name-bearing stage directions', () => {
  for (const side of ['ride', 'stage'] as const) {
    const masked = ticketCopy(side, true);
    expect(masked.take).toBeUndefined();
    expect(JSON.stringify(masked)).not.toMatch(/周屿|工程师|一竖|你那/);
  }
  for (const node of Object.values(story))
    expect(publicDirection(node.direction, true)).not.toContain('周屿');
  expect(publicDirection('周屿', false)).toBe('周屿');
});
it('does not count a badge peek as a shared experience', () => {
  const visit = rideNext(boarding, 'badge');
  expect(ticketNote('wait', visit)?.note).not.toContain('一竖');
  expect(ticketNote('wait', rideNext(visit, 'count'))?.note).toContain('一竖');
  expect(ticketNote('quiet', visit)).toBeUndefined();
  expect(rideNext(visit, 'exit')).toEqual(boarding);
});
