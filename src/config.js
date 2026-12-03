import 'dotenv/config';
import path from 'node:path';

const dataDir = path.resolve(process.env.DATA_DIR || './data');
export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  baseUrl: process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  apiKey: process.env.API_KEY || '',
  dataDir,
  uploadDir: path.resolve(process.env.UPLOAD_DIR || './uploads'),
  outputDir: path.resolve(process.env.OUTPUT_DIR || './output'),
  ai: {
    baseUrl: process.env.AI_BASE_URL || '',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || '',
    providerName: process.env.AI_PROVIDER_NAME || 'custom-openai-compatible'
  },
  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY || '',
    region: process.env.YOUTUBE_REGION || 'IN',
    language: process.env.YOUTUBE_RELEVANCE_LANGUAGE || 'hi'
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || ''
  },
  ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
  ffprobePath: process.env.FFPROBE_PATH || 'ffprobe',
  allowCommentPosting: process.env.ALLOW_COMMENT_POSTING === 'true',
  allowVideoUpload: process.env.ALLOW_VIDEO_UPLOAD === 'true'
};
