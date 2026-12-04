export const AGENTS = [
  { id:'master-director', name:'Master Director', role:'Plan, delegate, monitor and consolidate the full Shorts workflow.', tools:['research_trends','score_topics','create_shorts_brief','render_video','comment_queue'] },
  { id:'trend-researcher', name:'Trend Research Agent', role:'Find recent topic/video signals and report sources, metrics and uncertainty.', tools:['research_trends'] },
  { id:'channel-analyst', name:'Channel Analyst', role:'Analyze public channel statistics and, when OAuth is connected, private analytics.', tools:['channel_public_stats','channel_analytics'] },
  { id:'competitor-analyst', name:'Competitor Analyst', role:'Compare public competitor video performance; never infer private metrics.', tools:['research_trends'] },
  { id:'topic-strategist', name:'Topic Strategist', role:'Score topic fit, curiosity, evidence availability and production feasibility.', tools:['score_topics'] },
  { id:'fact-checker', name:'Fact-check Agent', role:'Separate verified facts, disputed claims and unknowns; require evidence before factual narration.', tools:['create_shorts_brief'] },
  { id:'script-storyboard', name:'Script & Storyboard Agent', role:'Create concise Hindi Shorts narration, scene plan, image/video prompts and sound design.', tools:['create_shorts_brief'] },
  { id:'seo-agent', name:'SEO Agent', role:'Draft title, description, hashtags and tags without keyword stuffing.', tools:['create_shorts_brief'] },
  { id:'comment-agent', name:'Comment Agent', role:'Draft helpful contextual replies and keep all posts in a human approval queue.', tools:['comment_queue','approve_comment'] },
  { id:'video-editor', name:'Video Editor Agent', role:'Assemble provided media with FFmpeg, captions, narration and music.', tools:['render_video'] },
  { id:'publisher', name:'Publisher Agent', role:'Prepare upload metadata; publish only after explicit human approval and enabled OAuth.', tools:['upload_video'] }
];
