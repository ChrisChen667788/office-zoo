import { Hono } from 'hono';
import { join } from 'node:path';
import { isHosted } from '../utils/deployProfile';
import { DATA_DIR } from '../utils/dataDir';
import { inspectStage, stageManifest, readAsset } from '../review/stageApproval';
import { read } from '../review/recutRead';
import { english } from '../../../client/src/first-show/translation';
import { createHash } from 'node:crypto';

// An opt-in self-hosted rehearsal. Only compiled reference cues are eligible.
// Never serve a review, user-specified file, arbitrary text, private note or recording URL.
export function stageTrack(
  review = () => JSON.parse(read(join(DATA_DIR, 'meeting-light.review.json'), 180000).toString()),
  manifest = () => stageManifest(readAsset),
  clock = Date.now,
) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    if (isHosted() || process.env.OZ_STAGE_REVIEW !== '1') return c.body(null, 404);
    await next();
  });
  app.get('/:part', (c) => {
    const part = c.req.param('part');
    if (!['availability', 'voice'].includes(part)) return c.body(null, 404);
    try {
      const data = manifest(),
        raw = review(),
        now = clock();
      const state = inspectStage(data, raw, now);
      if (state.invalid) return c.body(null, 403);
      const voiceId = createHash('sha256').update(data.audio).digest('hex');
      if (part === 'voice') {
        if (!state.voice || c.req.query('revision') !== voiceId) return c.body(null, 403);
        c.header('Content-Type', 'audio/mpeg');
        c.header('X-Stage-Revision', voiceId);
        return c.body(new Uint8Array(data.audio));
      }
      return c.json({
        format: 'oz-tracks-1',
        source: data.source,
        duration: state.expires > now ? Math.min(5000, state.expires - now) : 0,
        voice: state.voice ? voiceId : null,
        en: english.map((v, i) => (state.hasText[i] ? v : null)),
      });
    } catch {
      return c.body(null, 503);
    }
  });
  return app;
}
