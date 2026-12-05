# Production hardening roadmap

This v2 starter is an operational backend foundation, not a fully autonomous creator.
Before high-volume production:
- Replace JSON store with PostgreSQL/Redis queue for concurrent instances.
- Add per-user OAuth token encryption and token refresh persistence.
- Add upload resumable progress tracking and retry policy.
- Add media upload API with MIME sniffing, size limits and path sandbox.
- Add caption alignment, transitions, loudness normalization and audio ducking.
- Add web/news research connector and source archive for fact-checking.
- Add provider-specific image/video/TTS adapters with explicit cost controls.
- Add rate limits, job cancellation, observability, backups and retention policy.
- Implement channel-owner authorization for each action and audit every write.
