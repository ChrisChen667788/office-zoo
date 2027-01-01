import { possible, queries, suspects, type Claim } from './deduction';

// No Mystery, seat vote, unopened tape, or truth is accepted here.
export function secondLook(statements: Claim[], first: Claim, which: number) {
  const query = queries[which];
  if (!Number.isInteger(which) || !query || (query.who === first.who && query.place === first.place))
    return;
  const prior = suspects(possible(statements, [first]));
  if (!prior.length) return;
  const outcomes = [true, false].map((yes) => {
    const remaining = suspects(possible(statements, [first, { ...query, yes }]));
    const ruledOut = remaining.length ? prior.filter((person) => !remaining.includes(person)) : [];
    return { yes, remaining, ruledOut };
  });
  const feasible = outcomes.filter((row) => row.remaining.length);
  const verdict =
    prior.length === 1
      ? 'already'
      : feasible.length === 1
        ? 'redundant'
        : feasible.every((row) => row.remaining.length === 1)
          ? 'decides'
          : feasible.some((row) => row.remaining.length === 1)
            ? 'sometimes'
            : 'open';
  return { prior, outcomes, verdict } as const;
}
