import fs from 'node:fs';
import { config } from '../config.js';
import { getAuthedYoutube } from '../integrations/youtube.js';
import { audit } from '../core/audit.js';

export async function uploadVideo({ filePath, title, description, tags = [], privacyStatus = 'private', madeForKids = false }) {
  if (!config.allowVideoUpload) throw new Error('Video upload is disabled. Set ALLOW_VIDEO_UPLOAD=true after OAuth and manual review.');
  if (!filePath || !fs.existsSync(filePath)) throw new Error('Video file does not exist');
  if (!title?.trim()) throw new Error('title is required');
  const yt = await getAuthedYoutube();
  const result = await yt.videos.insert({
    part:['snippet','status'],
    requestBody:{ snippet:{ title, description, tags, categoryId:'27' }, status:{ privacyStatus, selfDeclaredMadeForKids:madeForKids } },
    media:{ body:fs.createReadStream(filePath) }
  }, { onUploadProgress: e => {} });
  await audit('video.uploaded',{videoId:result.data.id,privacyStatus});
  return { videoId:result.data.id, url:`https://www.youtube.com/watch?v=${result.data.id}`, privacyStatus };
}
