
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

import { researchTrends, scoreTopic, createShortsBrief } from '../agents/orchestrator.js';
import { renderVideo } from '../media/ffmpeg.js';
import { draftComment, listComments, approveAndPostComment } from '../agents/comments.js';
import { AGENTS } from '../agents/definitions.js';

async function renderWithRemotion(spec) {
  const workerUrl = process.env.REMOTION_WORKER_URL;
  const token = process.env.REMOTION_WORKER_TOKEN;

  if (!workerUrl || !token) {
    throw new Error('REMOTION_WORKER_URL and REMOTION_WORKER_TOKEN must be configured');
  }

  const response = await fetch(
    `${workerUrl.replace(/\/+$/, '')}/render`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(spec),
      signal: AbortSignal.timeout(600000),
    }
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Remotion Worker error (${response.status}): ${message.slice(0, 2000)}`);
  }

  const contentType = response.headers.get('content-type') || '';

  if (!contentType.includes('video/mp4')) {
    throw new Error(`Worker returned unexpected content type: ${contentType}`);
  }

  const contentLength = Number(response.headers.get('content-length') || 0);

  if (contentLength > 512 * 1024 * 1024) {
    throw new Error('Rendered video exceeds the 512 MB limit');
  }

  const video = Buffer.from(await response.arrayBuffer());

  if (!video.length || video.length > 512 * 1024 * 1024) {
    throw new Error('Rendered video is empty or exceeds the 512 MB limit');
  }

  const outputDir = path.resolve(process.env.OUTPUT_DIR || './output');
  await mkdir(outputDir, { recursive: true });

  const filename = `remotion-${crypto.randomUUID()}.mp4`;
  const outputPath = path.join(outputDir, filename);

  await writeFile(outputPath, video);

  return {
    success: true,
    renderer: 'remotion',
    output: outputPath,
    sizeBytes: video.length,
  };
}

export function createMcpServer() {
  const server = new McpServer({
    name: 'youtube-multi-agent-automation',
    version: '2.0.0'
  });

  server.tool(
    'list_agents',
    'List available specialist agents',
    {},
    async () => ({
      content: [{
        type: 'text',
        text: JSON.stringify(AGENTS, null, 2)
      }]
    })
  );

  server.tool(
    'research_youtube_trends',
    'Research recent YouTube videos and compute public view velocity/engagement signals. Not an official trending feed.',
    {
      queries: z.array(z.string()).min(1).max(8),
      days: z.number().int().min(1).max(90).optional(),
      maxResults: z.number().int().min(1).max(50).optional()
    },
    async args => ({
      content: [{
        type: 'text',
        text: JSON.stringify(await researchTrends(args), null, 2)
      }]
    })
  );

  server.tool(
    'score_topic',
    'Score a Shorts topic using channel fit, curiosity, evidence, novelty and feasibility.',
    {
      topic: z.string().min(2),
      signals: z.object({
        channelFit: z.number().min(0).max(10).optional(),
        curiosity: z.number().min(0).max(10).optional(),
        evidenceAvailability: z.number().min(0).max(10).optional(),
        novelty: z.number().min(0).max(10).optional(),
        productionFeasibility: z.number().min(0).max(10).optional()
      }).optional()
    },
    async args => ({
      content: [{
        type: 'text',
        text: JSON.stringify(scoreTopic(args.topic, args.signals || {}), null, 2)
      }]
    })
  );

  server.tool(
    'create_hindi_shorts_brief',
    'Create a structured Hindi Shorts production brief using the configured LLM provider, or a safe research checklist if none is configured.',
    {
      topic: z.string().min(2),
      durationSeconds: z.number().int().min(15).max(180).optional(),
      tone: z.string().optional(),
      sources: z.array(z.string().url()).optional()
    },
    async args => ({
      content: [{
        type: 'text',
        text: JSON.stringify(await createShortsBrief(args), null, 2)
      }]
    })
  );

  server.tool(
    'render_shorts_video',
    'Render supplied local images/video clips, voiceover, music and SRT subtitles into an MP4 using FFmpeg. Requires FFmpeg installed.',
    {
      scenes: z.array(z.object({
        type: z.enum(['image', 'video']),
        src: z.string(),
        duration: z.number().positive(),
        motion: z.boolean().optional()
      })).min(1),
      output: z.string().optional(),
      width: z.number().int().optional(),
      height: z.number().int().optional(),
      fps: z.number().int().optional(),
      voiceover: z.string().optional(),
      music: z.string().optional(),
      subtitles: z.string().optional()
    },
    async args => ({
      content: [{
        type: 'text',
        text: JSON.stringify(await renderVideo(args), null, 2)
      }]
    })
  );

  server.tool(
    'render_shorts_video_remotion',
    'Render a structured 9:16 Hindi Shorts specification through the separate Remotion Worker. Provide a spec object matching the Remotion ShortSpec schema.',
    {
      spec: z.record(z.unknown())
    },
    async ({ spec }) => {
      try {
        const result = await renderWithRemotion(spec);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }]
        };
      } catch (error) {
        return {
          isError: true,
          content: [{
            type: 'text',
            text: `Remotion render failed: ${error.message}`
          }]
        };
      }
    }
  );

  server.tool(
    'draft_comment_for_approval',
    'Save a comment draft for human review; does not post.',
    {
      videoId: z.string(),
      parentId: z.string().optional(),
      text: z.string().min(1),
      context: z.string().optional()
    },
    async args => ({
      content: [{
        type: 'text',
        text: JSON.stringify(await draftComment(args), null, 2)
      }]
    })
  );

  server.tool(
    'list_comment_drafts',
    'List comment drafts and their approval status.',
    {},
    async () => ({
      content: [{
        type: 'text',
        text: JSON.stringify(await listComments(), null, 2)
      }]
    })
  );

  server.tool(
    'approve_and_post_comment',
    'Post one previously saved comment draft. Requires explicit user approval and ALLOW_COMMENT_POSTING=true.',
    {
      id: z.string().uuid()
    },
    async args => ({
      content: [{
        type: 'text',
        text: JSON.stringify(await approveAndPostComment(args.id), null, 2)
      }]
    })
  );

  return server;
}

export async function handleMcp(req, res) {
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  const server = createMcpServer();

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);

  res.on('close', () => {
    transport.close();
    server.close();
  });
    }
