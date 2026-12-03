# YouTube Multi-Agent Automation — Advanced v2

A modular, provider-independent orchestration backend for a Hindi YouTube Shorts workflow. It is an application + MCP server, not a prompt-only Skill.

## Included agents
- **Master Director** — coordinates the pipeline and tracks run state. Claude Code subagent profiles are included under `.claude/agents/` (11 specialist profiles).
- **Trend Research** — queries YouTube Data API, retrieves video statistics and computes transparent velocity/engagement indicators.
- **Channel Analyst** — public channel/video analysis; private YouTube Analytics requires Google OAuth.
- **Competitor Analyst** — compares public video performance signals.
- **Topic Strategist** — scores candidate ideas against channel niche and evidence.
- **Fact-check Agent** — produces claim/source verification tasks; never invents citations.
- **Script & Storyboard Agent** — drafts Hindi Shorts package through configured LLM.
- **SEO Agent** — title/description/hashtags/tags drafts.
- **Comment Agent** — drafts contextual replies and stores an approval queue. Posting is disabled by default and requires explicit approval.
- **Video Editor Agent** — FFmpeg rendering of provided media; not generative video.
- **Publisher Agent** — upload endpoint is gated and disabled by default.

## Current implementation status
Implemented in this package: REST API, MCP tools, YouTube public search/statistics, optional OpenAI-compatible LLM adapter, persisted JSON job/comment store, OAuth connection flow, approval-gated comment posting, FFmpeg vertical/landscape renderer, tests and deployment templates.

Needs user configuration before live use: Google Cloud project/API key, OAuth consent + redirect URI for private channel actions, an LLM provider (optional), FFmpeg installed, Render environment variables and persistent disk. Image/video generation is provider-adapter territory and is not falsely represented as included.

## Quick start
1. Install Node.js 20.11+ (Node 22 recommended) and FFmpeg.
2. Copy `.env.example` to `.env`; fill values you actually have.
3. Run `npm install` (this project intentionally includes no lockfile yet; after the first install, commit the generated `package-lock.json` for reproducible deploys).
4. Run `npm test`.
5. Run `npm start`.
6. Open `/health` and `/docs`.

## Security
- All `/api/*` routes require `Authorization: Bearer <API_KEY>` except health and OAuth callback.
- Never commit `.env`, OAuth tokens, API keys or generated user media.
- Comments and uploads are disabled unless explicitly enabled in environment variables.
- A comment must be approved by its owner before the system posts it. Do not mass-comment or spam.
- Restrict upload folders and never accept arbitrary filesystem paths from untrusted clients.

## YouTube API limitations
The Data API search endpoint is not a complete “viral videos feed”. The research agent uses multiple recent/relevance/view-count searches and reports observed views, age, views/hour and engagement ratio. These are ranking signals, not a promise of future views. YouTube API quota applies. Private analytics/comments/uploads require OAuth and the corresponding scopes.

## MCP
Remote Streamable HTTP endpoint: `/mcp` (configure your MCP client with this URL and bearer API key if supported).
Local stdio mode: `npm run mcp`.
Tools are listed in `docs/MCP-TOOLS.md`.

## Render deployment
Push this folder to a new GitHub repository, connect that repository to Render, use the included `render.yaml`, then add secrets in Render Environment. Set `APP_BASE_URL` and `GOOGLE_REDIRECT_URI` to the deployed URL. Persistent disk is configured for `data/`; set `UPLOAD_DIR` and `OUTPUT_DIR` to persistent paths if you intend to retain media (Render disk size/cost applies).

## API guide
See `docs/API.md`, `docs/AGENTS.md`, `docs/SETUP-HINDI.md`.
