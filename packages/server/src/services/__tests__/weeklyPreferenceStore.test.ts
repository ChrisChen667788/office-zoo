import { beforeEach, describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import fs from 'node:fs/promises';
import { DATA_DIR } from '../../utils/dataDir';
import { clearPreferences, getPreferences, recordLike } from '../weeklyPreferenceStore';

const file = path.join(DATA_DIR, 'weekly_preferences.json');
const id = 'fictional-player';
const legacy = JSON.stringify({ byUser: { [id]: { direct: 3 } } });

beforeEach(async () => {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(file, legacy);
});

describe('weekly preferences', () => {
  it('can load v6.5.2, serialize a burst and reopen the migrated state', async () => {
    expect(await getPreferences(id)).toMatchObject({ counts: { direct: 3 }, events: [] });
    await Promise.all(Array.from({ length: 12 }, () => recordLike(id, 'direct')));
    const now = await getPreferences(id);
    expect(now.counts.direct).toBe(15);
    expect(now.events).toHaveLength(12);
    expect(JSON.parse(await fs.readFile(file, 'utf8')).byUser[id]).toEqual(now);
    await recordLike('other-player', 'posh');
    await clearPreferences(id);
    expect((await getPreferences(id)).counts.direct).toBe(0);
    expect((await getPreferences('other-player')).counts.posh).toBe(1);
  });

  it('retains the last confirmed state after a failed like or delete', async () => {
    const rename = vi.spyOn(fs, 'rename').mockRejectedValue(new Error('disk busy'));
    try {
      await expect(clearPreferences(id)).rejects.toThrow();
      await expect(recordLike(id, 'direct')).rejects.toThrow();
      expect(await fs.readFile(file, 'utf8')).toEqual(legacy);
    } finally {
      rename.mockRestore();
    }
    await recordLike(id, 'direct');
    expect((await getPreferences(id)).counts.direct).toBe(4);
  });

  it('preserves corrupt input, including malformed events, and supports restoration', async () => {
    for (const raw of [
      '{',
      '{}',
      '{"byUser":[]}',
      '{"byUser":{"abc":{"direct":-1}}}',
      '{"byUser":{"abc":{"counts":{},"events":[null]}}}',
    ]) {
      await fs.writeFile(file, raw);
      await expect(recordLike(id, 'pua')).rejects.toThrow();
      expect(await fs.readFile(file, 'utf8')).toBe(raw);
    }
    await fs.writeFile(file, legacy);
    expect((await getPreferences(id)).counts.direct).toBe(3);
  });
});
