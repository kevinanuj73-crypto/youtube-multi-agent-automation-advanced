import { google } from 'googleapis';
import { config } from '../config.js';
import { store } from '../core/store.js';

function publicClient() {
  if (!config.youtube.apiKey) throw new Error('YOUTUBE_API_KEY is not configured');
  return google.youtube({ version: 'v3', auth: config.youtube.apiKey });
}
export async function searchVideos({ query, days = 14, order = 'date', maxResults = 25, regionCode = config.youtube.region }) {
  if (!query?.trim()) throw new Error('query is required');
  const youtube = publicClient();
  const publishedAfter = new Date(Date.now() - Math.max(1, Math.min(days, 90)) * 86400000).toISOString();
  const found = await youtube.search.list({
    part: ['snippet'], q: query, type: ['video'], order,
    publishedAfter, regionCode, relevanceLanguage: config.youtube.language,
    maxResults: Math.max(1, Math.min(maxResults, 50))
  });
  const ids = (found.data.items || []).map(x => x.id?.videoId).filter(Boolean);
  if (!ids.length) return [];
  const details = await youtube.videos.list({ part: ['snippet','statistics','contentDetails'], id: ids });
  return (details.data.items || []).map(v => {
    const views = Number(v.statistics?.viewCount || 0);
    const likes = Number(v.statistics?.likeCount || 0);
    const comments = Number(v.statistics?.commentCount || 0);
    const ageHours = Math.max(1, (Date.now() - new Date(v.snippet.publishedAt).getTime()) / 3600000);
    const vph = Math.round(views / ageHours);
    return {
      videoId: v.id, title: v.snippet.title, channelTitle: v.snippet.channelTitle,
      channelId: v.snippet.channelId, publishedAt: v.snippet.publishedAt,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      views, likes, comments, viewsPerHour: vph,
      engagementRate: views ? Number(((likes + comments) / views * 100).toFixed(2)) : 0,
      ageHours: Math.round(ageHours), duration: v.contentDetails?.duration || null,
      caveat: 'Observed public metrics; not a guarantee of virality or future views.'
    };
  }).sort((a,b) => b.viewsPerHour - a.viewsPerHour);
}
export async function getChannelPublicStats(channelId) {
  const youtube = publicClient();
  const r = await youtube.channels.list({ part: ['snippet','statistics','contentDetails'], id: [channelId] });
  const c = r.data.items?.[0];
  if (!c) throw new Error('Channel not found');
  return {
    channelId: c.id, title: c.snippet.title, description: c.snippet.description,
    publishedAt: c.snippet.publishedAt, subscriberCount: Number(c.statistics.subscriberCount || 0),
    videoCount: Number(c.statistics.videoCount || 0), viewCount: Number(c.statistics.viewCount || 0),
    uploadsPlaylistId: c.contentDetails?.relatedPlaylists?.uploads
  };
}
export function oauthClient() {
  if (!config.google.clientId || !config.google.clientSecret || !config.google.redirectUri) {
    throw new Error('Google OAuth client ID, secret and redirect URI are required');
  }
  return new google.auth.OAuth2(config.google.clientId, config.google.clientSecret, config.google.redirectUri);
}
export async function saveOAuthTokens(tokens) {
  await store.set('oauth', { ...tokens, savedAt: new Date().toISOString() });
}
export async function getAuthedYoutube() {
  const tokens = await store.get('oauth');
  if (!tokens.access_token && !tokens.refresh_token) throw new Error('Google account is not connected. Visit /oauth/google/start');
  const auth = oauthClient(); auth.setCredentials(tokens);
  auth.on('tokens', async newTokens => await saveOAuthTokens({ ...tokens, ...newTokens }));
  return google.youtube({ version: 'v3', auth });
}
export async function fetchOwnChannelAnalytics({ startDate, endDate }) {
  const tokens = await store.get('oauth');
  if (!tokens.access_token && !tokens.refresh_token) throw new Error('Google account is not connected');
  const auth = oauthClient(); auth.setCredentials(tokens);
  const yt = google.youtube({ version: 'v3', auth });
  const me = await yt.channels.list({ part: ['id','snippet'], mine: true });
  const channelId = me.data.items?.[0]?.id;
  if (!channelId) throw new Error('No authenticated YouTube channel found');
  const analytics = google.youtubeAnalytics({ version: 'v2', auth });
  const report = await analytics.reports.query({
    ids: `channel==${channelId}`, startDate, endDate,
    metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost',
    dimensions: 'day', sort: 'day'
  });
  return { channelId, columnHeaders: report.data.columnHeaders, rows: report.data.rows || [] };
}
