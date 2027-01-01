import { describe, expect, it } from 'vitest';
import {
  deck,
  inspect,
  deal,
  decide,
  review,
  solve,
  placeAt,
  reconstruction,
  complex,
  queries,
  auditLayout,
  possible,
  type Claim,
} from '../deduction';
import { story, cueAt, timecode, boarding, rideNext, reply, receipt, rideFrame } from '../story';
import show from '../show';
import actor from '../actor';
import { performanceAt, captions, turns } from '../performance';
const records = [0, 1, 2, 3, 4, 5];

// Independent oracle: assign the print room first, then enumerate the two arrangements.
const people = [0, 1, 2];
const truth = (room: number[], c: Claim) => (c.yes ? room[c.who] === c.place : room[c.who] !== c.place);
const tables = people.flatMap((liar) =>
  [1, 2].map((first) => {
    const w = [0, 0, 0];
    w[(liar + 1) % 3] = first;
    w[(liar + 2) % 3] = 3 - first;
    return { liar, w };
  }),
);
describe('蓝页疑案', () => {
  it('does not leak a single solution at the opening and supports two winning routes per deal', () => {
    let wrong = 0;
    for (const m of deck) {
      const base = tables.filter(({ liar, w }) =>
        m.statements.every((c, i) => truth(w, c) === (i !== liar)),
      );
      const routes = records.flatMap((i) =>
        records.filter(
          (j) =>
            j > i &&
            base.filter(({ w }) => truth(w, m.traces[i]) && truth(w, m.traces[j])).length === 1,
        ),
      );
      if (
        new Set(base.map((t) => t.liar)).size < 2 ||
        routes.length < 2 ||
        !base.some(({ w }) => w.join() === m.actual.join()) ||
        !m.traces.every(
          (c, i) => c.who === i % 3 && c.place === 1 + Math.floor(i / 3) && truth([...m.actual], c),
        )
      )
        wrong++;
    }
    expect(wrong).toBe(0);
    expect(deck).toHaveLength(792);
    expect(new Set(deck.map((m) => JSON.stringify(m.statements))).size).toBe(388);
  });
  it('checks every order of one or two clues and all four verdicts, without using unobserved facts', () => {
    let cases = 0,
      mismatches = 0,
      lucky = 0;
    for (const [id, m] of deck.entries())
      for (const first of records)
        for (const next of records) {
          const f = inspect(inspect({ id, clues: [] }, first), next);
          const ok = tables.filter(
            ({ liar, w }) =>
              m.statements.every((c, i) => truth(w, c) === (i !== liar)) &&
              f.clues.every((i) => truth(w, m.traces[i])),
          );
          const verdict = ok.length === 1 ? ok[0].liar : 3;
          const { steps, swap } = reconstruction(m, f.clues);
          if (steps.at(-1)?.remaining.length !== ok.length) mismatches++;
          if (
            verdict === 3 &&
            (swap === undefined || solve({ id, clues: [first, swap] }).justified === 3)
          )
            mismatches++;
          for (const p of people) {
            const reasons = review(m, f.clues, p);
            if (
              reasons.length !== 2 ||
              reasons.filter((x) => x.valid).length !== ok.filter((t) => t.liar === p).length
            )
              mismatches++;
          }
          for (const v of [...people, 3]) {
            const locked = decide(f, v);
            const result = solve(locked);
            if (
              result.ok !== (v === verdict) ||
              result.justified !== verdict ||
              inspect(locked, 2) !== locked ||
              decide(locked, 3) !== locked
            )
              mismatches++;
            if (v === result.answer && verdict === 3 && !result.ok) lucky++;
            cases++;
          }
        }
    expect(cases).toBe(114048);
    expect(mismatches).toBe(0);
    expect(lucky).toBeGreaterThan(0);
  });
  it('rejects malformed actions and repeat taps', () => {
    const start = { id: 1, clues: [] };
    expect(decide(start, 1)).toBe(start);
    const one = inspect(start, 1);
    for (const n of [-1, 6, NaN, 0.5]) {
      expect(inspect(one, n)).toBe(one);
      expect(decide(one, n)).toBe(one);
    }
    expect(decide(one, 4)).toBe(one);
    expect(inspect(one, 1)).toBe(one);
    const full = inspect(one, 2);
    expect(inspect(full, 0)).toBe(full);
  });
  it('keeps one person per place on the scratchpad, including after reversals', () => {
    for (const { w } of tables)
      for (const i of people)
        for (const j of people) {
          const next = placeAt(w, i, j);
          expect(next[i]).toEqual(j);
          expect([...next].sort()).toEqual(people);
          expect(placeAt(next, i, w[i])).toEqual(w);
        }
  });
  it('does not repeat a script within eight deals, even on the same random draw', () => {
    for (const r of [0, 0.999]) {
      const seen: number[] = [];
      for (let n = 0; n < 30; n++) {
        const f = deal(seen, n === 0, () => r);
        expect(complex(deck[f.id])).toBe(n === 1 || (n > 1 && r === 0));
        expect(seen.slice(-8).map((id) => deck[id].statements)).not.toContainEqual(
          deck[f.id].statements,
        );
        seen.push(f.id);
      }
    }
  });
});
describe('晚班车和会议室的灯', () => {
  it('reaches all scenes, leaves silence alone and never invents a count', () => {
    const reached = new Set<string>();
    function walk(key: string, path: string[]) {
      expect(path).not.toContain(key);
      reached.add(key);
      const item = story[key];
      expect(actor[item.line]).toBeTruthy();
      if (key === 'keep') expect(path).toContain('count');
      if (key === 'signed') expect(path).not.toContain('count');
      for (const [, k] of item.choices) walk(k, [...path, key]);
    }
    walk('seat', []);
    expect(reached.size).toBe(Object.keys(story).length);
    expect(story.quiet.choices).toHaveLength(0);
  });
  it('separates actor takes and preserves 51 complete cues at every transition', () => {
    expect(show).toHaveLength(51);
    expect(actor).toHaveLength(17);
    for (const sheet of [actor, show])
      sheet.forEach(({ at, end }, i) => {
        expect(end).toBeGreaterThan(at);
        expect(at).toBeGreaterThan(i ? sheet[i - 1].end : 0);
        expect(cueAt(sheet, at)).toBe(i);
        expect(cueAt(sheet, at - 0.001)).toBe(Math.max(0, i - 1));
      });
    expect(show.at(-1)!.end).toBeLessThan(180);
    expect(cueAt(show, 180)).toBe(50);
    expect(timecode(180)).toBe('03:00');
  });
});

describe('玩家每一查都能验证自己的假设', () => {
  it('makes six explicit camera questions and never targets the print room', () => {
    expect(queries).toHaveLength(6);
    expect(new Set(queries.map((q) => q.who + '-' + q.place)).size).toBe(6);
    expect(queries.every((q) => q.place === 1 || q.place === 2)).toBe(true);
    const first = inspect({ id: 0, clues: [] }, 0);
    expect(inspect(first, 3).clues).toEqual([0, 3]);
  });
  it('compares a draft to the shown record, without peeking at the real seat', () => {
    let count = 0,
      bad = 0;
    for (const m of deck) {
      const passes = possible(m.statements, []);
      for (const { w } of tables) {
        const candidate = passes.some((x) => x.join() === w.join());
        for (const visible of [[], ...m.traces.map((t) => [t])]) {
          const accepted = auditLayout(w, m.statements, visible).startsWith('这种站位说得通');
          if (accepted !== (candidate && visible.every((c) => truth(w, c)))) bad++;
          count++;
        }
      }
    }
    expect(bad).toBe(0);
    expect(count).toBe(33264);
  });
  it('changes the valid seating patterns across the first three rounds', () => {
    for (const r of [0, 0.05, 0.28, 0.43, 0.55, 0.99]) {
      const past: number[] = [];
      for (let i = 0; i < 3; i++) {
        const { id } = deal(past, i === 0, () => r);
        if (i > 0)
          expect(possible(deck[id].statements, [])).not.toEqual(
            possible(deck[past[i - 1]].statements, []),
          );
        past.push(id);
      }
    }
  });
});
describe('周屿只对一起经历的事作出反应', () => {
  it('keeps every branch consistent, including the same decision after different evidence', () => {
    let ends = 0;
    const walk = (page: string, before: typeof boarding) => {
      const now = rideNext(before, page);
      if (!story[page].choices.length) {
        ends++;
        const notes = receipt(page, now).join(' ');
        if (page === 'quiet') {
          expect(notes).toBe('');
          expect(now).toEqual(boarding);
          return;
        }
        expect(notes.includes('上车 1 人')).toBe(now.counted);
        expect(notes.includes('歇够了')).toBe(now.bag);
        expect(notes.includes('还给你')).toBe(now.questioned);
        if (page === 'wait') expect(reply(page, now)).toBe(now.counted ? 16 : 11);
        if (page === 'keep') expect(reply(page, now)).toBe(now.questioned ? 15 : 10);
        expect(rideNext(now, 'exit')).toEqual(boarding);
      }
      for (const [, child] of story[page].choices) walk(child, now);
    };
    walk('seat', boarding);
    expect(ends).toBeGreaterThan(10);
    expect(rideFrame('quiet', false)).toBe(3);
    expect(receipt('signed', rideNext(boarding, 'badge')).join('')).toContain('背面');
  });
  it('reveals each punchline at the recorded break, even when rewinding', () => {
    expect(captions).toHaveLength(69);
    for (const [index, cue] of show.entries()) {
      const chunks = captions.filter((c) => c.index === index);
      expect(chunks.map((c) => c.text).join('')).toBe(cue.text);
      if (!turns[index]) continue;
      const [offset, tail] = turns[index];
      expect(chunks[1].at).toBeLessThan(cue.end);
      expect(performanceAt(cue.at + offset).text.startsWith(tail)).toBe(true);
      expect(performanceAt(cue.at + offset - 0.001).text).not.toContain(tail);
      expect(performanceAt(cue.end + 0.001).speaking).toBe(false);
    }
  });
});
