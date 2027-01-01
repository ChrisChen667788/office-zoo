import { expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rehearseGames } from '../archiveDrill';
const record = {
  gameId: 'game_PRIVATE',
  rounds: 1,
  endedAt: 7,
  winner: 'cat_win',
  players: [{ id: 'PRIVATE' }],
  timeline: [{ round: 1, type: 'game_over', description: 'PRIVATE' }],
};
const pack = (rec: object) => JSON.stringify({ order: [record.gameId], byId: { [record.gameId]: rec } });
function withSource(test: (dir: string, file: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'oz-source-'));
  try {
    test(dir, join(dir, 'replays.json'));
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}
it('replays the source and a new write twice without touching the original DB', () =>
  withSource((dir, file) => {
    const db = join(dir, 'zoo-games-v1.sqlite');
    writeFileSync(db, 'LIVE');
    writeFileSync(file, pack(record));
    const a = rehearseGames(dir);
    expect(a).toEqual({
      replays: 1,
      relations: 0,
      bets: 0,
      duplicateInserts: 0,
      restored: true,
      postImportWrite: true,
      relationDelta: true,
      sourceWithdrawal: true,
      unchanged: true,
    });
    expect(rehearseGames(dir)).toEqual(a);
    expect(readFileSync(file, 'utf8')).toBe(pack(record));
    expect(readFileSync(db, 'utf8')).toBe('LIVE');
    expect(readdirSync(dir).sort()).toEqual(['replays.json', 'zoo-games-v1.sqlite']);
  }));
it.each([
  '{',
  JSON.stringify({ byId: {}, order: [] }),
  pack({ ...record, timeline: [] }),
  pack({ ...record, winner: 'none' }),
  pack({ ...record, timeline: [{ round: 2, type: 'game_over' }] }),
  pack({ ...record, endedAt: Number.MAX_SAFE_INTEGER }),
])('leaves source alone after failed rehearsal #%# and can recover', (text) =>
  withSource((dir, file) => {
    writeFileSync(file, text);
    expect(() => rehearseGames(dir)).toThrow();
    expect(readFileSync(file, 'utf8')).toBe(text);
    expect(readdirSync(dir)).toEqual(['replays.json']);
    writeFileSync(file, pack(record));
    expect(rehearseGames(dir).restored).toBe(true);
  }),
);
it('refuses missing or linked sources', () =>
  withSource((dir, file) => {
    expect(() => rehearseGames(dir)).toThrow();
    symlinkSync('missing', file);
    expect(() => rehearseGames(dir)).toThrow();
  }));

it('avoids collisions with existing rows, keeps the totals and emits no private context', () =>
  withSource((dir, file) => {
    const key = 'probe_a_0->probe_b_0';
    const data = JSON.stringify({
      edges: {
        [key]: {
          holderId: 'probe_a_0',
          aboutId: 'probe_b_0',
          lastGameId: 'game_probe_0',
          lastKind: 'saved',
          score: 22,
          count: 4,
          lastTs: 46,
        },
      },
    });
    writeFileSync(file, pack(record));
    writeFileSync(join(dir, 'relations.json'), data);
    writeFileSync(join(dir, 'story.json'), 'PRIVATE');
    const result = rehearseGames(dir);
    expect(result).toMatchObject({
      replays: 1,
      relations: 1,
      duplicateInserts: 0,
      relationDelta: true,
      sourceWithdrawal: true,
    });
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE|probe_/);
    expect(readFileSync(join(dir, 'relations.json'), 'utf8')).toBe(data);
    expect(readFileSync(join(dir, 'story.json'), 'utf8')).toBe('PRIVATE');
  }));
