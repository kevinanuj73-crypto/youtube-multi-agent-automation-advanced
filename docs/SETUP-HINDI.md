# Android से सेटअप — हिन्दी निर्देश

1. ZIP डाउनलोड करके Extract करें।
2. Extract हुए `youtube-multi-agent-automation-advanced` folder की सभी अंदरूनी फाइलें GitHub के नए repository में upload करें। ZIP को सीधे upload न करें।
3. Render में repository connect करें और `render.yaml` से deploy करें।
4. Render → Environment में `.env.example` के जरूरी variables भरें। `.env` GitHub पर कभी upload न करें।
5. `API_KEY` के लिए लंबा random secret बनाएं। `YOUTUBE_API_KEY` Google Cloud Console में YouTube Data API v3 enable करके लें।
6. LLM के लिए किसी OpenAI-compatible provider का Base URL, key और model भरें। Claude API को सीधे OpenAI-compatible मानकर न भरें; उसके लिए compatible gateway/adapter चाहिए।
7. अपने channel की analytics/comments/upload के लिए Google OAuth consent screen बनाएं और deployed callback URL को authorized redirect URI में जोड़ें।
8. पहले `/health` जाँचें, फिर MCP connector में deployed `/mcp` endpoint और supported bearer auth लगाएँ।
9. Comments और uploads को शुरू में disabled रखें। पहले drafts/test renders जाँचें।
10. FFmpeg Render service में Dockerfile का उपयोग करें; included Dockerfile FFmpeg install करता है। यदि Render native Node runtime use हो तो FFmpeg अलग install करना होगा।
