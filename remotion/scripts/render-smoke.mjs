// End-to-end smoke test: bundle -> select composition -> render a still -> render a short MP4,
// then verify the output with ffprobe. Everything is written under out/ and public/_generated/
// (both git-ignored). Optional env: REMOTION_BROWSER_EXECUTABLE, FFMPEG_PATH, FFPROBE_PATH.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE || null;
const browserOptions = browserExecutable ? { browserExecutable, chromeMode: "headless-shell" } : {};

const outDir = path.join(root, "out");
const generatedDir = path.join(root, "public", "_generated");
mkdirSync(outDir, { recursive: true });
mkdirSync(generatedDir, { recursive: true });

const results = [];
let failed = false;
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail === undefined ? "" : `  -> ${detail}`}`);
}

// 1. Inputs: a 5-second tone as "voiceover", and a shortened copy of the sample spec.
const tone = path.join(generatedDir, "tone.wav");
execFileSync(ffmpeg, ["-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=5", "-ac", "1", tone]);
const spec = JSON.parse(readFileSync(path.join(root, "examples", "sample-spec.json"), "utf8"));
spec.id = "smoke-test";
[1.5, 2, 1.5].forEach((seconds, index) => (spec.scenes[index].durationSeconds = seconds));
spec.voiceover = { src: "_generated/tone.wav", volume: 0.5 };

// 2. Bundle and resolve the composition (this also runs calculateMetadata + schema validation).
const started = Date.now();
const serveUrl = await bundle({ entryPoint: path.join(root, "src", "index.ts"), publicDir: path.join(root, "public") });
check("bundle", true, `${((Date.now() - started) / 1000).toFixed(1)}s`);

const composition = await selectComposition({ serveUrl, id: "HindiShort", inputProps: spec, ...browserOptions });
check("composition size is 1080x1920", composition.width === 1080 && composition.height === 1920, `${composition.width}x${composition.height}`);
check("composition fps is 30", composition.fps === 30, composition.fps);
check("duration is 150 frames (1.5 + 2 + 1.5 s)", composition.durationInFrames === 150, composition.durationInFrames);

// 3. A still frame in the middle of scene 2 (2.5 s) (conjunct headline).
const stillPath = path.join(outDir, "smoke-frame.png");
await renderStill({ composition, serveUrl, output: stillPath, frame: 75, inputProps: spec, overwrite: true, ...browserOptions });
const png = readFileSync(stillPath);
const isPng = png.subarray(1, 4).toString("ascii") === "PNG";
const pngWidth = png.readUInt32BE(16);
const pngHeight = png.readUInt32BE(20);
check("still is a PNG", isPng);
check("still is 1080x1920", pngWidth === 1080 && pngHeight === 1920, `${pngWidth}x${pngHeight}`);
check("still is not blank (> 20 KB)", png.length > 20_000, `${png.length} bytes`);

// 4. A short MP4.
const mp4Path = path.join(outDir, "smoke.mp4");
rmSync(mp4Path, { force: true });
const renderStarted = Date.now();
await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: mp4Path, inputProps: spec, overwrite: true, ...browserOptions });
check("mp4 rendered", statSync(mp4Path).size > 10_000, `${statSync(mp4Path).size} bytes in ${((Date.now() - renderStarted) / 1000).toFixed(1)}s`);

// 5. Verify with ffprobe.
const probe = JSON.parse(
  execFileSync(ffprobe, ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames:format=duration", "-of", "json", mp4Path]).toString(),
);
const video = probe.streams.find((s) => s.codec_type === "video");
const audio = probe.streams.find((s) => s.codec_type === "audio");
const duration = Number(probe.format.duration);
check("video codec is h264", video?.codec_name === "h264", video?.codec_name);
check("video is 1080x1920", video?.width === 1080 && video?.height === 1920, `${video?.width}x${video?.height}`);
check("video is 30 fps", video?.r_frame_rate === "30/1", video?.r_frame_rate);
check("video has 150 frames", Number(video?.nb_frames) === 150, video?.nb_frames);
check("duration is 5.0 s (+-0.1)", Math.abs(duration - 5) <= 0.1, duration);
check("has an audio track", Boolean(audio), audio?.codec_name);

writeFileSync(path.join(outDir, "smoke-report.json"), JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
