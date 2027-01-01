'use strict';
const assert = require('node:assert/strict');
const play = require('./desk.cjs');
let completed = 0,
  open = 0,
  rejected = 0;
for (const lang of ['en', 'zh'])
  for (const caseId of [1, 2, 3])
    for (const checks of [[], [1], [2], [3], [1, 2], [2, 3], [1, 3], [2, 1], [3, 2], [3, 1]]) {
      const x = play({ caseId, lang, checks });
      assert(!x.verdict);
      assert.equal(x.opened.length, checks.length);
      assert.equal(x.remaining, 2 - checks.length);
      open++;
      for (const vote of ['Tony', 'Lisa', 'Ruby'])
        for (const undo of [true, false]) {
          const result = play({ caseId, checks, lang, vote, undo }),
            v = result.verdict;
          assert(result.closed && !result.options && result.remaining === 0);
          assert.equal(v.correct, vote === ['Ruby', 'Tony', 'Lisa'][caseId - 1]);
          assert.equal(v.redirected, !undo);
          assert.equal(v.score, undo ? -32 : -64);
          assert.equal(v.finalPick, undo ? v.priorPick : v.rival);
          assert.equal(v.fullyProved, [...checks].sort().join() == ['1,2', '2,3', '1,3'][caseId - 1]);
          completed++;
        }
    }
for (const arg of [
  { caseId: 4 },
  { checks: [1, 1] },
  { checks: [1, 2, 3] },
  { vote: 'Guest' },
  { undo: 1 },
  { checks: [4] },
  { checks: '1' },
]) {
  assert.throws(() => play(arg));
  rejected++;
}
console.log(JSON.stringify({ open, completed, rejected }));
