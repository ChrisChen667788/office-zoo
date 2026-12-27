import { Hono } from 'hono';
import { z } from 'zod';
import { generateCaptions, type CaptionInput } from '../services/highlightCaption';
import { transcodeToMp4, isFfmpegAvailable, MAX_INPUT_BYTES } from '../services/transcodeVideo';
import { validateBody } from '../utils/validate';

export const shareRoutes = new Hono();

// Cap at 10 highlights per request — defends against payload bombs while
// leaving headroom for future templates that pack more slides.
const HighlightSchema = z.object({
  kind: z.enum(['kill', 'vote_eject', 'roast', 'reversal', 'finale']),
  playerName: z.string().max(64).optional(),
  role: z.string().max(64).optional(),
  team: z.enum(['cat', 'dog', 'neutral']).optional(),
  headline: z.string().min(1).max(160),
  body: z.string().max(400).optional(),
  round: z.number().int().nonnegative().optional(),
});

const CaptionsRequestSchema = z.object({
  highlights: z.array(HighlightSchema).min(1).max(10),
});

shareRoutes.post('/captions', async (c) => {
  const v = await validateBody(c, CaptionsRequestSchema);
  if (!v.ok) return v.response;
  const items: CaptionInput[] = v.data.highlights;
  const captions = await generateCaptions(items);
  return c.json({ captions });
});

// Export is optional. Clients keep the local file when the encoder is unavailable.
shareRoutes.get('/capabilities', async (c) => {
  return c.json({
    transcode: await isFfmpegAvailable(),
    maxBytes: MAX_INPUT_BYTES,
  });
});

shareRoutes.post('/transcode', async (c) => {
  const ct = c.req.header('content-type') ?? '';
  if (!/^video\//i.test(ct) && !/^application\/octet-stream/i.test(ct)) {
    return c.json({ error: 'Unsupported video type' }, 415);
  }
  // Hono exposes raw body via c.req.arrayBuffer().
  const raw = await c.req.arrayBuffer();
  if (raw.byteLength === 0) return c.json({ error: 'empty body' }, 400);

  const result = await transcodeToMp4(
    Buffer.from(raw),
    c.req.raw.signal,
    c.req.header('x-office-zoo-capture') === 'stage',
  );
  if (!result.ok) {
    const status =
      result.reason === 'no-ffmpeg'
        ? 503
        : result.reason === 'too-large'
          ? 413
          : result.reason === 'busy'
            ? 429
            : result.reason === 'unsupported'
              ? 415
              : result.reason === 'cancelled'
                ? 408
                : result.reason === 'timeout'
                  ? 504
                  : 500;
    return c.json({ error: result.message, reason: result.reason }, status);
  }

  return new Response(new Uint8Array(result.buffer), {
    headers: {
      'Content-Type': result.mimeType,
      'Content-Length': result.buffer.length.toString(),
      'Cache-Control': 'no-store',
    },
  });
});
