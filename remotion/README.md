# youtube-shorts-remotion

Isolated Remotion package for 9:16 Hindi YouTube Shorts (1080x1920, 30 fps by default).

**Status: standalone.** Nothing in `src/`, `api/`, `claude/`, `render.yaml`, `Dockerfile` or the MCP server
imports or calls this package. It has its own `package.json` and lockfile and does not touch the root one.

## Commands (run inside `remotion/`)

| Command | What it does |
| --- | --- |
| `npm ci` | Install the pinned dependencies |
| `npm test` | 77 unit tests (spec, paths, timing, captions, TTS adapter, skill-link checker) |
| `npm run lint` | ESLint + `tsc --noEmit` |
| `npm run test:render` | Real render smoke test: bundle, still PNG, 5 s MP4, `ffprobe` checks |
| `npm run check:skills` | Read-only report on the Remotion skill links in `../claude/skills` |
| `npm run dev` | Remotion Studio (needs a machine where you can open a browser) |
| `npm run still` / `npm run render` | CLI render of `examples/sample-spec.json` |

Needs Node `^22.13 || >=24`, and `ffmpeg` + `ffprobe` on `PATH` for the audio tests and the smoke test.
Optional env: `REMOTION_BROWSER_EXECUTABLE` (use an existing Chromium/headless-shell instead of letting Remotion
download one), `FFMPEG_PATH`, `FFPROBE_PATH`.

## Layout

```
src/Root.tsx                  registers the "HindiShort" composition (schema + calculateMetadata)
src/compositions/HindiShort.tsx
src/components/               Background, Headline, HindiCaptions
src/lib/spec.ts               ShortSpec (zod, strict): scenes, captions, voiceover, music, safe zone
src/lib/paths.ts              asset-path rules (no absolute, "..", URLs, hidden files, odd characters)
src/lib/timing.ts             scene -> frame timeline
src/lib/captions.ts           word timing estimate, SRT import, per-scene page breaks
src/lib/fonts.ts              local Noto Sans Devanagari (Devanagari + Latin subsets), no network at render time
src/audio/tts-adapter.ts      provider-independent TTS interface + own-recording provider
public/fonts/                 font files + SIL OFL licence text
examples/sample-spec.json     3-scene Hindi sample
scripts/render-smoke.mjs      end-to-end render check
scripts/check-skill-links.ts  read-only skill link checker
spec/                         unit tests
docs/                         TEST-REPORT.md, SKILLS-REFERENCE-FIX-PLAN.md
```

## Voiceover (TTS) adapter

`TtsProvider` is a small interface (`id`, `synthesize(request)`). Providers are registered in a `TtsRegistry`;
`synthesizeNarration()` validates the request (Hindi only, text length, speed 0.5-2, output path inside the output
directory) and the provider's result. Two sources work today:

1. **Your own recording**: `createRecordingProvider({ recordingPath, allowedDir })` reads a `.wav/.mp3/.m4a/.aac/.ogg`
   from inside `allowedDir` (symlinks are resolved first) and measures its real duration with `ffprobe`.
2. **Any vendor**: write one class that implements `TtsProvider` and register it.

**No real vendor adapter is included.** The vendor, its cost limits and its credentials are still undecided.

## Captions

Captions come from the spec (`auto-from-narration`, `provided`, or `off`). `auto-from-narration` is only an
**estimate**: each word gets time proportional to its length. For real sync, supply `provided` captions from
forced alignment, a transcription, TTS word timings, or an SRT (`captionsFromSrt`). Pages never span two scenes.

## Not included / not verified

Vendor TTS, Hindi transcription accuracy, the render worker, MCP tools, the 12th agent, CI wiring, and deployment.
See `docs/TEST-REPORT.md` for exactly what was and was not tested.
