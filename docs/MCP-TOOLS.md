# MCP tools

Remote endpoint: `/mcp` (Streamable HTTP, bearer API key).
Local: `npm run mcp` (stdio).

- `list_agents`
- `research_youtube_trends`
- `score_topic`
- `create_hindi_shorts_brief`
- `render_shorts_video`
- `draft_comment_for_approval`
- `list_comment_drafts`
- `approve_and_post_comment`

Comment posting is gated by `ALLOW_COMMENT_POSTING=true` and an explicit `approve_and_post_comment` call. Video upload is currently exposed through REST `/api/video/upload`, gated by `ALLOW_VIDEO_UPLOAD=true`.
