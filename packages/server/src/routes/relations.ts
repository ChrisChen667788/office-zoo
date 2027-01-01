import { bondSource } from '../services/bondSource';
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
      lastGameId: replayIds.has(id) ? id : '',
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
// Re-read on demand. A stale card must never resolve to another game.
relationRoutes.get('/:holderId/:aboutId/source', async (c) => {
  const gone = () => c.json({ source: null }, 404);
  if (isHosted()) return gone();
  const { holderId, aboutId } = c.req.param();
  // Reject ambiguous selectors before touching the replay catalogue. Older
  // clients do not supply score/count/delta; a supplied value must match.
  for (const key of ['game', 'at', 'round', 'kind', 'score', 'count', 'delta']) {
    if ((c.req.queries(key)?.length ?? 0) > 1) return gone();
  }
  const gameId = c.req.query('game');
  if (!gameId || !/^game_[a-zA-Z0-9_-]{1,96}$/.test(gameId)) return gone();
  const lookup = async () => {
    const edges = (await getRelationEdges(0)).filter((e) => e.holderId === holderId && e.aboutId === aboutId);
    if (edges.length !== 1) return;
    const e = edges[0];
    if (holderId === aboutId || e.lastGameId !== gameId || String(e.lastTs) !== c.req.query('at')) return;
    if (c.req.query('round') !== undefined && String(e.lastRound) !== c.req.query('round')) return;
    if (c.req.query('kind') !== undefined && e.lastKind !== c.req.query('kind')) return;
    if (c.req.query('score') !== undefined && String(e.score) !== c.req.query('score')) return;
    if (c.req.query('count') !== undefined && String(e.count) !== c.req.query('count')) return;
    if (c.req.query('delta') !== undefined && String(e.lastDelta ?? 'none') !== c.req.query('delta')) return;
    return { ...e };
  };
  const edge = await lookup();
  if (!edge) return gone();
  const citation = async () => {
    const matches = (await listRecentReplays(50, gameId)).filter((r) => r?.gameId === gameId);
    if (matches.length !== 1) return;
    const record = matches[0];
    const source = bondSource(edge, record);
    if (!source) return;
    // Keep scalar values across awaits. A cached JSON replay can be updated
    // in place. Text, names and private fields are never part of the proof.
    const stamp = JSON.stringify([
      record.endedAt,
      record.winner,
      source,
      ...[holderId, aboutId].map((id) => {
        const seat = record.players.find((p) => p.personality === id)!;
        return [seat.id, seat.team, seat.isAlive];
      }),
    ]);
    return { source, stamp };
  };
  const first = await citation();
  if (!first) return gone();
  // Rotation can happen during either lookup. Recheck both sources.
  const latest = await lookup();
  if (
    !latest ||
    latest.lastRound !== edge.lastRound ||
    latest.lastKind !== edge.lastKind ||
    latest.lastDelta !== edge.lastDelta ||
    latest.score !== edge.score ||
    latest.count !== edge.count
  )
    return gone();
  const final = await citation();
  return !isHosted() && final?.stamp === first.stamp ? c.json({ source: final.source }) : gone();
});
relationRoutes.get('/:holderId', async (c) => {
  const holderId = c.req.param('holderId').slice(0, 40);
  return c.json({ holderId, edges: await publicEdges(await getEdgesFor(holderId, 12)) });
});
