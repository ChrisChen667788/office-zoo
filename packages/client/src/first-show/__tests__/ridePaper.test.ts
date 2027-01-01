import { expect, it } from 'vitest';
import { boarding, rideNext, story } from '../story';
import { paperAt, moveHalf } from '../RidePaper';

it('reserves a ticket and its tally for players who did the count on all routes', () => {
  let leaves = 0,
    withdrawals = 0;
  function visit(page: string, ride: typeof boarding, counted: boolean) {
    const back = paperAt(page, ride.counted, true),
      front = paperAt(page, ride.counted, false);
    if (!counted) {
      expect([back, front]).not.toContain('joined');
      expect([back, front]).not.toContain('apart');
    }
    if (page === 'count') expect(front).toBe('apart');
    if (page === 'choice') expect(front).toBe('joined');
    if (page === 'blank') expect(front).toBe('form');
    if (page === 'wait') {
      expect(back).toBe(counted ? 'joined' : 'form');
      expect(front).toBeUndefined();
      withdrawals++;
    }
    if (!story[page].choices.length) leaves++;
    for (const [, to] of story[page].choices)
      visit(to, rideNext(ride, to), counted || to === 'count');
  }
  visit('seat', boarding, false);
  visit('seat', rideNext(boarding, 'badge'), false);
  expect(leaves).toBe(50);
  expect(withdrawals).toBe(24);
});
it('hides props even on stale state during an exit, new ride or quiet scene', () => {
  for (const page of [
    'quiet',
    'exit',
    'seat',
    'split',
    'doubt',
    'unknown',
    'bag',
    'list',
    'signed',
    'keep',
  ]) {
    for (const counted of [true, false])
      for (const back of [true, false]) expect(paperAt(page, counted, back)).toBeUndefined();
  }
  expect(paperAt('choice', false, true)).toBeUndefined();
  expect(paperAt('count', false, false)).toBeUndefined();
  expect(paperAt('blank', true, false)).toBeUndefined();
});
const grip = { x: 44, y: 57, id: 2, gap: 25, movable: true };
it('snaps only within the final fifth of a rightward drag', () => {
  for (const gap of [16, 22, 25, 32, 45]) {
    const g = { ...grip, gap };
    expect(moveHalf(g, 44 + gap * 0.79, 57).ready).toBe(false);
    expect(moveHalf(g, 44 + gap * 0.81, 57).ready).toBe(true);
    expect(moveHalf(g, 1000, 57)).toMatchObject({ ready: true, slid: gap });
    expect(moveHalf(g, 0, 57)).toMatchObject({ ready: false, slid: 0 });
  }
});
it('does not move the right stub or hijack page scrolling', () => {
  expect(moveHalf({ ...grip, movable: false }, 102, 57)).toMatchObject({
    dragged: true,
    ready: false,
    slid: 0,
  });
  expect(moveHalf(grip, 80, 119)).toMatchObject({
    dragged: true,
    sideways: true,
    ready: false,
    slid: 0,
  });
  expect(moveHalf(grip, 46, 57)).toMatchObject({ dragged: false, ready: false });
});
