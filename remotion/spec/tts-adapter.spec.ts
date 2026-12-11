import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import {
  TtsRegistry,
  createRecordingProvider,
  probeAudioDuration,
  synthesizeNarration,
} from "../src/audio/tts-adapter.ts";
import type { TtsProvider, TtsRequest } from "../src/audio/tts-adapter.ts";
import { FFMPEG_SKIP, FFPROBE, makeTone } from "./helpers.ts";

let root: string;
let uploads: string;
let outputs: string;

before(() => {
  root = mkdtempSync(path.join(tmpdir(), "tts-spec-"));
  uploads = path.join(root, "uploads");
  outputs = path.join(root, "outputs");
  mkdirSync(uploads);
  mkdirSync(outputs);
});
after(() => rmSync(root, { recursive: true, force: true }));

const mockProvider = (overrides: Partial<{ durationSeconds: number; audioPath: string }> = {}): TtsProvider => ({
  id: "mock-tts",
  async synthesize(request: TtsRequest) {
    return {
      audioPath: overrides.audioPath ?? request.outputPath,
      durationSeconds: overrides.durationSeconds ?? 2,
      provider: "mock-tts",
    };
  },
});

const hindi = (extra: Partial<TtsRequest> = {}): TtsRequest => ({
  text: "नमस्ते दोस्तों",
  language: "hi-IN",
  outputPath: path.join(outputs, "voice.wav"),
  ...extra,
});

describe("TtsRegistry", () => {
  test("registers, lists (sorted) and fetches providers", () => {
    const registry = new TtsRegistry();
    registry.register({ ...mockProvider(), id: "b-provider" });
    registry.register({ ...mockProvider(), id: "a-provider" });
    assert.deepEqual(registry.list(), ["a-provider", "b-provider"]);
    assert.equal(registry.has("a-provider"), true);
    assert.equal(registry.get("b-provider").id, "b-provider");
  });

  test("rejects duplicate and badly formed ids", () => {
    const registry = new TtsRegistry();
    registry.register(mockProvider());
    assert.throws(() => registry.register(mockProvider()), /already registered/);
    for (const id of ["", "Upper", "has space", "-lead", "x".repeat(41), "../x"]) {
      assert.throws(() => registry.register({ ...mockProvider(), id }), /invalid provider id/, id);
    }
  });

  test("unknown provider error lists what is registered", () => {
    const registry = new TtsRegistry();
    registry.register(mockProvider());
    assert.throws(() => registry.get("nope"), /unknown TTS provider "nope".*mock-tts/);
    assert.throws(() => new TtsRegistry().get("nope"), /Registered: none/);
  });
});

describe("synthesizeNarration with a generic provider", () => {
  const registry = new TtsRegistry();
  registry.register(mockProvider());
  const options = () => ({ outputDir: outputs });

  test("returns the provider result for a valid Hindi request", async () => {
    const result = await synthesizeNarration(registry, "mock-tts", hindi(), options());
    assert.equal(result.provider, "mock-tts");
    assert.equal(result.durationSeconds, 2);
  });

  test("accepts hi and hi-IN, rejects other languages", async () => {
    await synthesizeNarration(registry, "mock-tts", hindi({ language: "hi" }), options());
    for (const language of ["en-US", "hin", "hi_IN", "", "hi-IN-x"]) {
      await assert.rejects(synthesizeNarration(registry, "mock-tts", hindi({ language }), options()), /only Hindi/, language);
    }
  });

  test("rejects empty, whitespace-only and over-long text", async () => {
    await assert.rejects(synthesizeNarration(registry, "mock-tts", hindi({ text: "  \n" }), options()), /text is empty/);
    await assert.rejects(synthesizeNarration(registry, "mock-tts", hindi({ text: "क".repeat(2001) }), options()), /longer than 2000/);
    await synthesizeNarration(registry, "mock-tts", hindi({ text: "क".repeat(2000) }), options());
    await assert.rejects(
      synthesizeNarration(registry, "mock-tts", hindi({ text: "कख" }), { ...options(), maxCharacters: 1 }),
      /longer than 1/,
    );
  });

  test("enforces the speed range", async () => {
    await synthesizeNarration(registry, "mock-tts", hindi({ speed: 0.5 }), options());
    await synthesizeNarration(registry, "mock-tts", hindi({ speed: 2 }), options());
    for (const speed of [0.49, 2.01, -1]) {
      await assert.rejects(synthesizeNarration(registry, "mock-tts", hindi({ speed }), options()), /speed must be/);
    }
  });

  test("keeps generated audio inside the output directory", async () => {
    for (const outputPath of [path.join(root, "elsewhere.wav"), path.join(outputs, "..", "x.wav"), outputs, "/tmp/x.wav"]) {
      await assert.rejects(
        synthesizeNarration(registry, "mock-tts", hindi({ outputPath }), options()),
        /outside the output directory/,
        outputPath,
      );
    }
  });

  test("rejects a provider that returns an invalid result", async () => {
    const bad = new TtsRegistry();
    bad.register({ ...mockProvider({ durationSeconds: 0 }), id: "zero" });
    bad.register({ ...mockProvider({ audioPath: "" }), id: "no-path" });
    await assert.rejects(synthesizeNarration(bad, "zero", hindi(), options()), /non-positive duration/);
    await assert.rejects(synthesizeNarration(bad, "no-path", hindi(), options()), /no audio path/);
  });

  test("propagates provider errors", async () => {
    const failing = new TtsRegistry();
    failing.register({
      id: "failing",
      async synthesize() {
        throw new Error("quota exceeded");
      },
    });
    await assert.rejects(synthesizeNarration(failing, "failing", hindi(), options()), /quota exceeded/);
  });
});

describe("own-recording provider", { skip: FFMPEG_SKIP }, () => {
  test("probeAudioDuration reads the real length", async () => {
    const file = path.join(uploads, "probe.wav");
    makeTone(file, 1.5);
    const seconds = await probeAudioDuration(file, FFPROBE);
    assert.ok(Math.abs(seconds - 1.5) < 0.05, String(seconds));
  });

  test("uses the user's recording, ignores the text and reports its duration", async () => {
    const file = path.join(uploads, "voice.wav");
    makeTone(file, 2);
    const registry = new TtsRegistry();
    registry.register(createRecordingProvider({ recordingPath: file, allowedDir: uploads, ffprobePath: FFPROBE }));
    const result = await synthesizeNarration(registry, "own-recording", hindi({ text: "" }), { outputDir: outputs });
    assert.equal(result.provider, "own-recording");
    assert.ok(Math.abs(result.durationSeconds - 2) < 0.05);
    assert.ok(result.audioPath.endsWith("voice.wav"));
  });

  test("rejects recordings outside the allowed directory", async () => {
    const outside = path.join(root, "outside.wav");
    makeTone(outside, 1);
    const provider = createRecordingProvider({ recordingPath: outside, allowedDir: uploads, ffprobePath: FFPROBE });
    await assert.rejects(provider.synthesize(hindi()), /outside the allowed directory/);
  });

  test("rejects a symlink that points outside the allowed directory", async () => {
    const target = path.join(root, "secret.wav");
    makeTone(target, 1);
    const link = path.join(uploads, "link.wav");
    symlinkSync(target, link);
    const provider = createRecordingProvider({ recordingPath: link, allowedDir: uploads, ffprobePath: FFPROBE });
    await assert.rejects(provider.synthesize(hindi()), /outside the allowed directory/);
  });

  test("rejects '..' traversal, wrong extensions, missing and empty files", async () => {
    const inside = path.join(uploads, "ok.wav");
    makeTone(inside, 1);
    const traversal = path.join(uploads, "..", "outside.wav");
    await assert.rejects(
      createRecordingProvider({ recordingPath: traversal, allowedDir: uploads, ffprobePath: FFPROBE }).synthesize(hindi()),
      /outside the allowed directory/,
    );
    const exe = path.join(uploads, "voice.exe");
    writeFileSync(exe, "x");
    await assert.rejects(
      createRecordingProvider({ recordingPath: exe, allowedDir: uploads }).synthesize(hindi()),
      /unsupported recording type/,
    );
    await assert.rejects(
      createRecordingProvider({ recordingPath: path.join(uploads, "missing.wav"), allowedDir: uploads }).synthesize(hindi()),
      /file not found/,
    );
    const empty = path.join(uploads, "empty.wav");
    writeFileSync(empty, "");
    await assert.rejects(
      createRecordingProvider({ recordingPath: empty, allowedDir: uploads }).synthesize(hindi()),
      /empty or not a file/,
    );
  });

  test("rejects a file that is not valid audio", async () => {
    const fake = path.join(uploads, "fake.wav");
    writeFileSync(fake, "this is not audio");
    await assert.rejects(createRecordingProvider({ recordingPath: fake, allowedDir: uploads, ffprobePath: FFPROBE }).synthesize(hindi()));
  });
});
