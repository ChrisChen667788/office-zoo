// OFFICE ZOO · The Swing Vote. Local fictional case files, no I/O except JSON stdin/stdout.
'use strict';
const {
  emptyGraph,
  applyEvents,
  eventsFromVoteResult,
  feelingOf,
  resolveVoteWithGrudge,
} = require('../../packages/shared/src/memory/relationships.ts');
const names = ['Lisa', 'Tony', 'Ruby'];
const cases = [
  {
    title: ['消失的第七页', 'The missing seventh page'],
    lead: [
      '今晚投标，报价页却从终稿消失了。只有一人动过文件。',
      'The bid goes out tonight. One person removed the price page.',
    ],
    lines: [
      ['我只打开过预览。', 'I only opened the preview.'],
      ['我确实按了删除。那是我自己的草稿。', 'I did hit delete. On my draft.'],
      ['我下班前就把终稿锁了。', 'I locked the final copy before leaving.'],
    ],
    checks: [
      [
        '版本日志',
        'Version log',
        '19:42，终稿删页。操作者使用尾号 17 的硬件钥匙。',
        'At 19:42 the final file lost a page. Signing key ending in 17.',
      ],
      [
        '钥匙签领',
        'Key register',
        '本班钥匙不可转借。Lisa 领了 24，Tony 领了 50，Ruby 领了 17。',
        'Nontransferable keys this shift: Lisa 24, Tony 50, Ruby 17.',
      ],
      ['回收站', 'Trash', 'Tony 在 19:42 删的是本地草稿。', 'Tony deleted his local draft at 19:42.'],
    ],
    pair: [0, 1],
    answer: 2,
    why: [
      '两张单子一对，终稿的钥匙 17 在 Ruby 手里。Tony 承认删除，删的却是另一份。',
      'Key 17 signed the edit and belonged to Ruby. Tony deleted a different file.',
    ],
  },
  {
    title: ['谁换了样片？', 'The wrong cut'],
    lead: [
      '首映前有人把成片换成了花絮。只有一次替换。',
      'A single swap put the outtakes on the premiere screen.',
    ],
    lines: [
      ['最后走的人是我。', 'I left last.'],
      ['我只送了杯咖啡。', 'I just delivered coffee.'],
      ['我重启过放映机。', 'I restarted the projector.'],
    ],
    checks: [
      ['门禁', 'Door log', '20:10 三人都在放映室。', 'All three were in the projection room at 20:10.'],
      [
        '导播日志',
        'Switch log',
        '替换来自 3 号席的人脸确认操作。',
        'Seat 3 confirmed the swap by face verification.',
      ],
      [
        '席位记录',
        'Seat record',
        '当班认证席位为 Lisa 2、Tony 3、Ruby 1，期间未换人。',
        'Verified seats: Lisa 2, Tony 3, Ruby 1. No changes.',
      ],
    ],
    pair: [1, 2],
    answer: 1,
    why: [
      '3 号席用人脸确认了替换，坐在那里的是 Tony。最后离场和重启都不能证明换片。',
      'Tony at seat 3 confirmed the swap. Leaving last or rebooting proves nothing.',
    ],
  },
  {
    title: ['凌晨的群发', 'After midnight'],
    lead: [
      '只有一人安排了凌晨的全员邮件。谁按下了定时发送？',
      'Who scheduled the midnight email to everyone? Only one person did.',
    ],
    lines: [
      ['我十二点睡着了。', 'I was asleep at midnight.'],
      ['标题是我写的。', 'I wrote the subject.'],
      ['我看过收件人名单。', 'I checked the recipient list.'],
    ],
    checks: [
      [
        '排程回执',
        'Scheduler',
        '发信人于 18:05 用个人工牌在现场排程。',
        'At 18:05 the sender scheduled it on site with a personal badge.',
      ],
      [
        '邮件正文',
        'Email body',
        '标题作者是 Tony，正文由三人共同编辑。',
        'Tony wrote the subject. All three wrote the email.',
      ],
      [
        '工牌记录',
        'Badge log',
        '18:05 只有 Lisa 在场，另外两人的工牌已签退。',
        'Only Lisa was present at 18:05. Both other badges had signed out.',
      ],
    ],
    pair: [0, 2],
    answer: 0,
    why: [
      '邮件在 18:05 就排好了，当时只有 Lisa 在场。午夜睡着和提前安排并不冲突。',
      'Only Lisa was there at 18:05. She could schedule a message and sleep through delivery.',
    ],
  },
];
function play(input) {
  const { caseId = 1, checks = [], vote = null, undo = false } = input;
  if (
    !Number.isInteger(caseId) ||
    !cases[caseId - 1] ||
    !Array.isArray(checks) ||
    checks.length > 2 ||
    !checks.every((i) => [1, 2, 3].includes(i)) ||
    new Set(checks).size !== checks.length ||
    (vote !== null && !names.includes(vote)) ||
    typeof undo !== 'boolean'
  )
    throw Error('Choose a case 1–3, up to two different checks 1–3 and one listed name.');
  const c = cases[caseId - 1],
    lang = input.lang === 'en' ? 1 : 0;
  const result = {
    caseId,
    title: c.title[lang],
    situation: c.lead[lang],
    claims: names.map((n, i) => n + ' · ' + c.lines[i][lang]),
    options: c.checks.map((v, i) => i + 1 + ' · ' + v[lang]),
    opened: checks.map((n) => [n, c.checks[n - 1][lang + 2]]),
    remaining: 2 - checks.length,
  };
  if (!vote) return result;
  const voter = names[c.answer],
    foe = names[(c.answer + 1) % 3],
    base = names[(c.answer + 2) % 3];
  const votes = Object.fromEntries([[foe, voter]]);
  const hit = (n) =>
    eventsFromVoteResult({ gameId: 'previous-' + n, round: 1, ts: n, votes, eliminatedArch: voter });
  const graph = applyEvents(emptyGraph(), undo ? hit(1) : [...hit(1), ...hit(2)]);
  const pick = resolveVoteWithGrudge({
    graph,
    basePick: base,
    holderId: voter,
    candidateIds: [foe, base],
    round: 1,
  });
  result.verdict = {
    yourVote: vote,
    correct: vote === voter,
    answer: voter,
    fullyProved: c.pair.every((i) => checks.includes(i + 1)),
    proof: c.why[lang],
    decisiveChecks: c.pair.map((i) => i + 1),
    counterfactual: undo,
    earlierEliminations: undo ? 1 : 2,
    actor: voter,
    rival: foe,
    priorPick: base,
    finalPick: pick.pick,
    redirected: pick.redirected,
    score: feelingOf(graph, voter, foe),
  };
  const followUp = lang ? 'Try another case?' : '换一个案子吗？';
  const ballot = lang
    ? voter +
      ' originally picked ' +
      base +
      ', then voted for ' +
      pick.pick +
      ' (relationship score ' +
      result.verdict.score +
      ').'
    : voter +
      ' 原本想投 ' +
      base +
      '，最终投了 ' +
      pick.pick +
      '（关系分 ' +
      result.verdict.score +
      '）。';
  return {
    caseId,
    title: c.title[lang],
    verdict: result.verdict,
    ballot,
    closed: true,
    remaining: 0,
    followUp,
  };
}
module.exports = play;
if (require.main === module) {
  try {
    const s = require('fs').readFileSync(0, 'utf8');
    if (s.length > 512) throw Error('Request too long');
    console.log(JSON.stringify(play(JSON.parse(s))));
  } catch (e) {
    console.log(
      JSON.stringify({
        error: 'Invalid move. Use 1–3 and two distinct checks at most. No state changed.',
      }),
    );
    process.exitCode = 2;
  }
}
