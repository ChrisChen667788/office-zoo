import { Hono } from 'hono';
import { stageTrack } from './stageTrack';

export const mediaRoutes = new Hono();
mediaRoutes.route('/meeting-light', stageTrack());

mediaRoutes.all('*', (c) => c.json({ error: 'media route not implemented' }, 501));
