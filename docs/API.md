# REST API

All `/api/*` routes require `Authorization: Bearer <API_KEY>`.

- `GET /health` — health.
- `GET /api/agents` — agent catalogue.
- `POST /api/research/trends` — `{ "queries":["Nalanda mystery","space facts"], "days":14, "maxResults":25 }`.
- `POST /api/topics/score` — `{ "topic":"...", "signals":{"channelFit":8,"curiosity":9} }`.
- `POST /api/briefs/shorts` — `{ "topic":"...", "durationSeconds":60 }`.
- `POST /api/director/run` — `{ "topic":"...", "queries":["..."], "durationSeconds":60 }`.
- `GET /api/channel/:id/public` — public channel stats.
- `GET /api/channel/analytics?startDate=2026-11-01&endDate=2026-12-01` — OAuth analytics.
- `POST /api/comments/draft` — save draft.
- `GET /api/comments` — review queue.
- `POST /api/comments/:id/approve-and-post` — post approved draft; gated.
- `POST /api/video/render` — FFmpeg render.
- `POST /api/video/upload` — YouTube upload; gated.
- `GET /oauth/google/start` — begin OAuth.
- `GET /oauth/google/callback` — OAuth callback.
