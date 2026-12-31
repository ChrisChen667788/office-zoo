// README example. Aliases stand for persistent archetype IDs. No I/O, model or game state.
import assert from 'node:assert/strict';
import {
  applyEvents,
  emptyGraph,
  feelingOf,
  resolveVoteWithGrudge,
} from '../packages/shared/src/memory/relationships.ts';

const scenarios = [
  { history: ['voted_out'], score: -32, final: 'Lisa' },
  { history: ['voted_out', 'voted_out'], score: -64, final: 'Tony' },
  { history: ['voted_out', 'voted_out', 'saved'], score: -26, final: 'Lisa' },
];

for (const { history, score, final } of scenarios) {
  const events = history.map((kind, i) => ({
    kind,
    actorId: 'Tony',
    subjectId: 'Ruby',
    round: 1,
    gameId: 'example-' + i,
    ts: i + 1,
  }));
  const graph = applyEvents(emptyGraph(), events);
  const actual = feelingOf(graph, 'Ruby', 'Tony');
  const { pick, redirected } = resolveVoteWithGrudge({
    basePick: 'Lisa',
    holderId: 'Ruby',
    candidateIds: ['Lisa', 'Tony'],
    graph,
  });
  assert.equal(actual, score);
  assert.equal(pick, final);
  assert.equal(redirected, pick !== 'Lisa');
  console.log(history.join(' + '), '→', actual, '→', pick);
}
