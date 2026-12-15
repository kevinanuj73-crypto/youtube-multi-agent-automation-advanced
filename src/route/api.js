import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs/promises';
import path from 'node:path';
import { researchTrends, scoreTopic, createShortsBrief, runDirector } from '../agents/orchestrator.js';
import { draftComment, listComments, approveAndPostComment } from '../agents/comments.js';
import { uploadVideo } from '../agents/publisher.js';
import { renderVideo } from '../media/ffmpeg.js';
import { getChannelPublicStats, fetchOwnChannelAnalytics } from '../integrations/youtube.js';
import { AGENTS } from '../agents/definitions.js';

const router = Router();
const wrap = fn => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);

router.get('/agents', (req, res) =>
  res.json({ agents: AGENTS })
);

router.post('/research/trends', wrap(async (req, res) =>
  res.json(await researchTrends(req.body))
));

router.post('/topics/score', (req, res) =>
  res.json(scoreTopic(req.body.topic, req.body.signals))
);

router.post('/briefs/shorts', wrap(async (req, res) =>
  res.json(await createShortsBrief(req.body))
));

router.post('/director/run', wrap(async (req, res) =>
  res.json(await runDirector(req.body))
));

router.get('/channel/:id/public', wrap(async (req, res) =>
  res.json(await getChannelPublicStats(req.params.id))
));

router.get('/channel/analytics', wrap(async (req, res) =>
  res.json(await fetchOwnChannelAnalytics({
    startDate: req.query.startDate,
    endDate: req.query.endDate
  }))
));

router.post('/comments/draft', wrap(async (req, res) =>
  res.status(201).json(await draftComment(req.body))
));

router.get('/comments', wrap(async (req, res) =>
  res.json({ items: await listComments() })
));

router.post('/comments/:id/approve-and-post', wrap(async (req, res) =>
  res.json(await approveAndPostComment(req.params.id))
));

router.post('/video/render', wrap(async (req, res) =>
  res.json(await renderVideo(req.body))
));

// Secure download route for Remotion MP4 videos.
// Protected by the existing API key middleware in src/server.js.
router.get('/video/download/:filename', wrap(async (req, res) => {
  const { filename } = req.params;

  if (!/^remotion-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/i.test(filename)) {
    return res.status(404).json({ error: 'Video not found' });
  }

  const outputDir = path.resolve(process.env.OUTPUT_DIR || './output');
  const filePath = path.resolve(outputDir, filename);

  if (path.dirname(filePath) !== outputDir) {
    return res.status(404).json({ error: 'Video not found' });
  }

  let stat;

  try {
    stat = await fs.stat(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'Video not found' });
    }
    throw error;
  }

  if (!stat.isFile()) {
    return res.status(404).json({ error: 'Video not found' });
  }

  res.setHeader('Cache-Control', 'private, no-store');
  res.type('mp4');

  return res.download(filePath, filename);
}));

router.post('/video/upload', wrap(async (req, res) =>
  res.json(await uploadVideo(req.body))
));

export default router;

