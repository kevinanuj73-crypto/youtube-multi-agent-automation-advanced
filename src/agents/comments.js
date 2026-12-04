import { randomUUID } from 'node:crypto';
import { store } from '../core/store.js';
import { audit } from '../core/audit.js';
import { config } from '../config.js';
import { getAuthedYoutube } from '../integrations/youtube.js';

export async function draftComment({ videoId, parentId = null, text, context = '' }) {
  if (!videoId || !text?.trim()) throw new Error('videoId and text are required');
  const item = { id:randomUUID(), videoId, parentId, text:text.trim(), context, status:'pending-approval', createdAt:new Date().toISOString() };
  await store.add('comments', item); await audit('comment.drafted',{id:item.id,videoId});
  return item;
}
export async function listComments() { return store.get('comments'); }
export async function approveAndPostComment(id) {
  if (!config.allowCommentPosting) throw new Error('Posting disabled. Set ALLOW_COMMENT_POSTING=true only after reviewing permissions.');
  const rows = await store.get('comments'); const item = rows.find(x=>x.id===id);
  if (!item) throw new Error('Comment draft not found');
  if (item.status !== 'pending-approval') throw new Error(`Cannot post comment in status ${item.status}`);
  const yt = await getAuthedYoutube();
  const response = await yt.comments.insert({ part:['snippet'], requestBody:{ snippet:{ videoId:item.videoId, ...(item.parentId?{parentId:item.parentId}:{}), textOriginal:item.text } } });
  await store.update('comments',id,{status:'posted',postedAt:new Date().toISOString(),youtubeCommentId:response.data.id});
  await audit('comment.posted',{id,youtubeCommentId:response.data.id});
  return { id, youtubeCommentId:response.data.id, status:'posted' };
}
