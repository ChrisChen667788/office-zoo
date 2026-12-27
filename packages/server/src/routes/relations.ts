import { Hono } from 'hono';
import { bondTier, type RelationEdge } from '@furball/shared';
import { getRelationEdges, getEdgesFor } from '../services/relationStore';
import { listRecentReplays } from '../services/replayStore';
import { isHosted } from '../utils/deployProfile';

export const relationRoutes = new Hono();

// The hosted replay catalogue is private. A room ID would be a working
// deep link even if we removed just the button. Whitelist every field.
export async function publicEdges(edges: RelationEdge[]) {
  const hosted = isHosted();
  const replayIds = new Set(
    hosted || !edges.length ? [] : (await listRecentReplays(50).catch(() => [])).map((r) => r.gameId),
  );
  return edges.map((e) => {
    const id = !hosted && /^game_[a-zA-Z0-9_-]{1,96}$/.test(e.lastGameId) ? e.lastGameId : '';
    return {
      holderId: e.holderId,
      aboutId: e.aboutId,
      score: e.score,
      count: e.count,
      lastKind: e.lastKind,
      lastTs: e.lastTs,
      lastRound: e.lastRound,
      lastDelta: e.lastDelta,
      lastGameId: id,
      replayAvailable: !!id && replayIds.has(id),
      tier: bondTier(e.score),
    };
  });
}

relationRoutes.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  await next();
});
relationRoutes.onError((_error, c) => c.json({ error: 'relations_unavailable' }, 503));
relationRoutes.get('/', async (c) => {
  const raw = Number(c.req.query('minAbs') ?? 1);
  const edges = await publicEdges(
    await getRelationEdges(Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.floor(raw))) : 1),
  );
  return c.json({ edges, total: edges.length });
});
relationRoutes.get('/:holderId', async (c) => {
  const holderId = c.req.param('holderId').slice(0, 40);
  return c.json({ holderId, edges: await publicEdges(await getEdgesFor(holderId, 12)) });
});
