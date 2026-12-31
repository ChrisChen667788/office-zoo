import { describe, it, vi, expect, beforeEach } from 'vitest';
import { bumpGameCreated, bumpSpeech, clearCountersForTest, flushCounters, loadCountersFromDisk, statsRoutes } from '../stats';

const { save, read } = vi.hoisted(() => ({ save: vi.fn(), read: vi.fn() }));
vi.mock('../../utils/atomicJson', () => ({ writeJsonAtomic: save }));
vi.mock('node:fs', () => ({ promises: { readFile: read } }));

beforeEach(() => {
  vi.resetAllMocks();
  clearCountersForTest();
});
describe('counter durability', () => {
  it('reschedules a bump made during an in-flight write', async () => {
    let finish!: () => void;
    save.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    bumpSpeech();
    const first = flushCounters();
    bumpSpeech();
    finish();
    expect(await first).toBe(true);
    expect(await flushCounters()).toBe(true);
    await flushCounters();
    expect(save.mock.calls.map(c => c[1].totalSpeeches)).toEqual([1, 2]);
  });

  it('retries the last snapshot after a failed save', async () => {
    save.mockRejectedValueOnce(new Error('read-only'));
    bumpGameCreated(['Sam']);
    expect(await flushCounters()).toBe(false);
    expect(await flushCounters()).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1][1]).toMatchObject({ totalGames: 1, ratAppearances: [['Sam', 1]] });
  });

  it('does not load half a snapshot or overwrite a damaged file before repair', async () => {
    for (const value of ['{', '[]', '{"totalGames":77,"ratAppearances":[["Sam",-1]]}', '{"totalLeaks": "0"}']) {
      read.mockResolvedValueOnce(value);
      await loadCountersFromDisk();
      bumpSpeech();
      expect(await flushCounters()).toBe(false);
      const result = await statsRoutes.request('/overview');
      expect((await result.json()).global.totalGames).toBe(0);
    }
    expect(save).not.toHaveBeenCalled();
    read.mockResolvedValueOnce('{"totalGames":3,"ratAppearances":[["Sam",3]]}');
    await loadCountersFromDisk();
    bumpGameCreated(['Sam']);
    expect(await flushCounters()).toBe(true);
    expect(save.mock.calls[0][1]).toMatchObject({ totalGames: 4, ratAppearances: [['Sam', 4]] });
  });
});
