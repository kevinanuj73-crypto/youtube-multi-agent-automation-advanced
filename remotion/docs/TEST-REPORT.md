# Test report: `remotion/` package (phase 1)

Environment: Linux sandbox, 1 CPU, 3.9 GB RAM, Node v22.23.5, npm 10.9.9, Remotion 4.0.549 (all `@remotion/*` pinned
to the same version), ffmpeg + ffprobe present, Chromium headless shell 158 supplied via
`REMOTION_BROWSER_EXECUTABLE` (Remotion's own browser download is blocked in this sandbox).

## Results

| Check | Command | Result |
| --- | --- | --- |
| Type check | `tsc --noEmit` | pass |
| Lint | `npm run lint` | pass (exit 0) after fixing 3 errors found on the first run |
| Unit tests | `npm test` | **77 pass, 0 fail, 0 skipped** (14 suites) |
| Mutation check | 6 deliberate bugs injected into a copy | **all 6 caught** by failing tests (path `..`, path-escape check, timeline off-by-one, 180 s limit, word splitting, scene page break) |
| Render smoke test | `npm run test:render` | **14/14 checks pass** |
| Skill-link checker | `npm run check:skills` | runs; reports 66 links in 14 files, 0 resolve today, all 66 resolve via the zip; exits 1 on the current repo, 0 on the simulated fixed tree |
| Root test suite unaffected | `node --test` at repo root | still `# tests 0` (same as before this work) |
| Repo outside `remotion/` | `git diff main` excluding `remotion/` | no changes |

Render smoke test detail (5 s spec with a generated tone as voiceover): bundle 5.2 s; composition 1080x1920 at 30 fps,
150 frames; still PNG 1080x1920 (1.2 MB); MP4 h264, 1080x1920, 30/1 fps, 150 frames, 5.013 s, with an AAC audio track,
678,599 bytes, rendered in 14.8 s on this 1-CPU sandbox.

The still frame was also inspected by eye: Devanagari conjuncts (क्षत्रिय, श्रेष्ठ, ज्ञान, प्रश्न) render correctly, the
word highlight works, and the caption box sits above the bottom safe zone.

## Problems found and fixed during testing

1. **Captions crossed scene boundaries**, and the first word of a scene ran into the last word of the previous one
   without a space. Fix: the last caption of each scene now ends its page (`pageBreakAfter`). Two new tests cover it
   and fail without the fix.
2. **Caption box overlapped the bottom 100 px of the safe zone.** Fix: it now sits at the safe-zone edge.
3. **3 lint errors** (two `any` types in tests, one unused variable). Fixed.
4. The smoke test first used 1-second scenes with long narration, which made captions flash unrealistically; it now
   uses 1.5 / 2 / 1.5 s.

## Things you should know about how this was built

- Part of the package (libraries, fonts, dependencies, lockfile) **already existed untracked** in the sandbox clone
  when this phase started. I reviewed it and completed the rest (Root, composition, components, tests, scripts, docs).
- A second branch, `feat/remotion-package`, also existed at the same commit as `main` with no changes. It was left alone.
- Captions use `@remotion/captions` directly instead of the "Basic Captions" element the skill recommends, because
  installing that element downloads from remotion.dev, which is blocked here.

## Not tested / not done

- Any real TTS vendor (none is implemented); only a mock provider and the own-recording provider are tested.
- Hindi speech transcription (Whisper) and forced alignment. `auto-from-narration` timing is an **estimate**.
- Image backgrounds and background music in an actual render (schema and path rules are tested; the smoke render uses
  gradient backgrounds and a voiceover only).
- Videos longer than 5 s; the render time for a 60 s Short on this hardware is extrapolated, not measured.
- Remotion Studio (needs a browser you can open), CI wiring, the render worker, MCP tools, the 12th agent, deployment.
- Rendering on the Render.com service itself (RAM/CPU limits and fonts there are unknown).
