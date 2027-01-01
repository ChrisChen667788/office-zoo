import { describe, it, expect } from 'vitest';
import { parseEdges, replayPath, verifiableEvent, roomText, signed, type Entry } from '../relationshipModel';
const edge: Entry = {
  holderId: 'introvert',
  aboutId: 'contrarian',
  score: -32,
  count: 1,
  lastKind: 'voted_out',
  lastGameId: 'game_public',
  lastTs: 7,
};
describe('classic relationship cards', () => {
  it('preserves both directions, highest intensity first and does not mutate the payload', () => {
    const edges = [{ ...edge, holderId: edge.aboutId, aboutId: edge.holderId, score: 3 }, edge];
    expect(parseEdges({ edges })).toEqual([edge, edges[0]]);
    expect(edges[0].score).toBe(3);
    expect([-3, 0, 1].map(signed)).toEqual(['−3', '0', '+1']);
  });
  it.each([
    null,
    {},
    { edges: [edge, edge] },
    { edges: [{ ...edge, lastKind: 'constructor' }] },
    { edges: [{ ...edge, score: 101 }] },
    { edges: [{ ...edge, aboutId: edge.holderId }] },
  ])('rejects broken snapshots', (payload) => {
    expect(() => parseEdges(payload)).toThrow();
  });
  it('links exclusively to available public games', () => {
    expect(replayPath(edge)).toBeNull();
    expect(replayPath({ ...edge, replayAvailable: true })).toBe('/result/game_public');
    for (const lastGameId of ['game_../private', 'game_a#token', 'https://example.org', 'room_test'])
      expect(replayPath({ ...edge, lastGameId, replayAvailable: true })).toBeNull();
  });
  it('retells the same event in four languages from the correct perspective', () => {
    const labels = (['zh-CN', 'en-US', 'ja-JP', 'ko-KR'] as const).map((l) => {
      const { name, reason } = roomText(l);
      expect(reason(edge)).toContain(name(edge.holderId));
      expect(reason(edge)).toContain(name(edge.aboutId));
      return reason(edge);
    });
    expect(new Set(labels).size).toBe(4);
    expect(labels[1]).toBe('Introvert was voted out. Their bond with Contrarian changed.');
    for (const lang of ['zh-CN', 'en-US', 'ja-JP', 'ko-KR'] as const) {
      const { reason } = roomText(lang);
      expect(reason({ ...edge, lastKind: 'backstab' })).toBe(reason(edge));
      expect(reason(edge)).not.toMatch(/投票淘汰了|Contrarian voted out|退場させた|퇴장시킴/);
    }
  });
});

it('requires an unambiguous public event type and matching round before offering verification', () => {
  const candidate = { ...edge, replayAvailable: true };
  expect(verifiableEvent({ ...candidate, lastRound: 2 })).toBe(true);
  expect(verifiableEvent({ ...candidate, lastKind: 'allied_win', lastRound: 0 })).toBe(true);
  expect(verifiableEvent({ ...candidate, lastKind: 'saved', lastRound: 2 })).toBe(false);
  expect(verifiableEvent({ ...candidate, lastKind: 'allied_win', lastRound: 2 })).toBe(false);
  expect(verifiableEvent({ ...candidate, lastRound: 2, replayAvailable: false })).toBe(false);
  expect(verifiableEvent(candidate)).toBe(false);
});
