import { randomUUID } from 'node:crypto';
import { AGENTS } from './definitions.js';
import { searchVideos } from '../integrations/youtube.js';
import { generateJson } from '../integrations/llm.js';
import { store } from '../core/store.js';
import { audit } from '../core/audit.js';

export function scoreTopic(topic, signals = {}) {
  const fit = Number(signals.channelFit ?? 7);
  const curiosity = Number(signals.curiosity ?? 7);
  const evidence = Number(signals.evidenceAvailability ?? 6);
  const novelty = Number(signals.novelty ?? 6);
  const feasibility = Number(signals.productionFeasibility ?? 7);
  const values = [fit, curiosity, evidence, novelty, feasibility];
  if (values.some(x => !Number.isFinite(x) || x < 0 || x > 10)) throw new Error('Scores must be between 0 and 10');
  const score = Number((fit*.25 + curiosity*.25 + evidence*.2 + novelty*.15 + feasibility*.15).toFixed(1));
  return { topic, score, breakdown:{channelFit:fit, curiosity, evidenceAvailability:evidence, novelty, productionFeasibility:feasibility}, decision: score >= 7.5 ? 'prioritize' : score >= 6 ? 'research-more' : 'hold' };
}
export async function researchTrends({ queries, days = 14, maxResults = 20 }) {
  if (!Array.isArray(queries) || !queries.length) throw new Error('queries must be a non-empty array');
  const results = [];
  for (const query of queries.slice(0, 8)) {
    const rows = await searchVideos({ query, days, order:'date', maxResults });
    results.push(...rows.map(x => ({ ...x, query })));
  }
  const unique = [...new Map(results.map(x => [x.videoId, x])).values()]
    .sort((a,b) => b.viewsPerHour - a.viewsPerHour);
  return { generatedAt:new Date().toISOString(), region:'IN', windowDays:days, results:unique.slice(0, 50), method:'Recent YouTube Data API search + public view velocity and engagement signals. This is not an official trending feed.' };
}
export async function createShortsBrief({ topic, durationSeconds = 60, tone = 'evidence-based documentary', sources = [] }) {
  if (!topic?.trim()) throw new Error('topic is required');
  const system = `You are a careful Hindi YouTube Shorts documentary production team. Return ONLY valid JSON with keys: research_questions (array), claim_ledger (array of {claim,status,what_to_verify,source_needed}), narration_hindi, scenes (array of {scene,duration_seconds,visual_prompt,video_prompt,sound}), title_options (array), description, hashtags (array), thumbnail_prompt, safety_notes. Never invent citations, dates, statistics or sources. Mark unsupported statements as unverified. Use simple natural Hindi. Duration target ${durationSeconds} seconds.`;
  const user = `Topic: ${topic}\nTone: ${tone}\nKnown source URLs supplied by user: ${JSON.stringify(sources)}\nCreate a production brief.`;
  const generated = await generateJson({ system, user, temperature:0.35 });
  const fallback = {
    configured:false,
    topic, durationSeconds,
    research_questions:[`इस विषय के प्राथमिक/विश्वसनीय स्रोत कौन से हैं?`,`कौन से दावे विवादित या अपुष्ट हैं?`],
    claim_ledger:[{claim:'Narration claims not generated because no LLM provider is configured.',status:'needs-research',what_to_verify:'Collect primary sources before writing factual narration.',source_needed:'Official records, academic publications or reputable reporting.'}],
    narration_hindi:'',
    scenes:[],
    title_options:[],
    description:'',
    hashtags:['#HindiShorts','#Documentary','#InterestingFacts'],
    thumbnail_prompt:'',
    safety_notes:['No factual claim is approved until a source is checked. Configure AI_BASE_URL, AI_API_KEY and AI_MODEL to enable draft generation.']
  };
  const brief = generated.configured === false ? fallback : { ...generated, topic, durationSeconds, generatedAt:new Date().toISOString() };
  const job = { id:randomUUID(), type:'shorts-brief', status:'draft', createdAt:new Date().toISOString(), brief };
  await store.add('jobs', job); await audit('brief.created',{jobId:job.id,topic});
  return job;
}
export async function runDirector({ topic, queries = [], durationSeconds = 60 }) {
  const runId = randomUUID();
  const steps = [];
  if (queries.length) {
    const trends = await researchTrends({ queries });
    steps.push({ agent:'trend-researcher', status:'completed', output:trends });
  } else steps.push({ agent:'trend-researcher', status:'skipped', reason:'No search queries supplied' });
  const score = scoreTopic(topic);
  steps.push({ agent:'topic-strategist', status:'completed', output:score });
  const brief = await createShortsBrief({ topic, durationSeconds });
  steps.push({ agent:'script-storyboard', status:brief.brief.narration_hindi ? 'drafted' : 'needs-provider', output:brief });
  const run = { id:runId, status:'completed-with-pending-work', topic, steps, createdAt:new Date().toISOString(), agents:AGENTS.map(a=>a.id) };
  await store.add('jobs', run); await audit('director.run',{runId,topic});
  return run;
}
