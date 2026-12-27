import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect, vi, afterAll } from 'vitest';
import { __resetSampleCacheForTest, listSampleReplays } from '../sampleReplays';
import { replayRoutes } from '../../routes/replay';

const root = mkdtempSync(join(tmpdir(), 'office-zoo-sample-'));
vi.mock('../../utils/assetDirs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/assetDirs')>()),
  packAssetDir: () => join(root, 'icons'),
}));
afterAll(() => {
  __resetSampleCacheForTest();
  rmSync(root, { recursive: true, force: true });
});

describe('公开示例包', () => {
  it('老包只保留可确认的 AI 原文，旧记录不能经示例直链返回', async () => {
    const dir = join(root, 'sample-replays');
    mkdirSync(dir);
    const row = { playerId: 'p', playerName: 'Tony', round: 1 };
    const legacy = { ...row, text: '未标记测试原文' };
    const human = { ...row, byHuman: true, text: '已标记测试原文' };
    const ai = { ...row, byHuman: false, text: '已确认 AI' };
    const write = (id: string, speeches: unknown[]) =>
      writeFileSync(
        join(dir, id + '.json'),
        JSON.stringify({
          gameId: id,
          sample: true,
          players: [],
          timeline: [{ round: 1, type: 'human_speech', description: '场边测试原文' }],
          speeches,
        }),
      );
    write('sample-1', [legacy, human]);
    write('sample-2', [legacy, human, ai]);
    __resetSampleCacheForTest();
    expect(listSampleReplays().map((r) => r.gameId)).toEqual(['sample-2']);
    const res = await replayRoutes.request('/sample-2');
    expect(res.status).toBe(200);
    const data = (await res.json()) as { speeches: unknown[]; timeline: unknown[] };
    expect(data.speeches).toEqual([ai]);
    expect(data.timeline).toEqual([]);
    expect(JSON.stringify(data)).not.toContain('测试原文');
    const summary = await (await replayRoutes.request('/samples')).json();
    expect(summary).toMatchObject({ samples: [{ gameId: 'sample-2', speechCount: 1 }] });
  });
});
