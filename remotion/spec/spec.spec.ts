import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parseShortSpec, safeParseShortSpec } from "../src/lib/spec.ts";
import { loadSample } from "./helpers.ts";

// Fixtures are mutated freely to build invalid specs, so a loose type is intentional here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = Record<string, any>;
const sample = () => structuredClone(loadSample()) as Obj;

describe("ShortSpec schema", () => {
  test("the sample spec parses and gets defaults", () => {
    const spec = parseShortSpec(sample());
    assert.equal(spec.width, 1080);
    assert.equal(spec.height, 1920);
    assert.equal(spec.fps, 30);
    assert.equal(spec.safeZone.top, 220);
    assert.equal(spec.safeZone.bottom, 420);
    assert.equal(spec.captions.mode, "auto-from-narration");
    assert.equal(spec.scenes.length, 3);
  });

  test("accepts Devanagari headlines and narration", () => {
    const spec = parseShortSpec(sample());
    assert.match(spec.scenes[1]!.headline, /क्षत्रिय/u);
  });

  test("rejects a non-9:16 canvas", () => {
    for (const patch of [{ width: 1920 }, { height: 1080 }, { width: 720 }]) {
      assert.equal(safeParseShortSpec({ ...sample(), ...patch }).success, false);
    }
  });

  test("rejects unknown keys at every level (strict)", () => {
    assert.equal(safeParseShortSpec({ ...sample(), extra: 1 }).success, false);
    const s = sample();
    s.scenes[0].extra = true;
    assert.equal(safeParseShortSpec(s).success, false);
  });

  test("rejects an empty scene list and a wrong version", () => {
    assert.equal(safeParseShortSpec({ ...sample(), scenes: [] }).success, false);
    assert.equal(safeParseShortSpec({ ...sample(), version: 2 }).success, false);
  });

  test("rejects total duration above 180 seconds", () => {
    const s = sample();
    s.scenes = Array.from({ length: 4 }, (_, i) => ({
      ...s.scenes[0],
      id: `scene-${i}`,
      durationSeconds: 50,
    }));
    const result = safeParseShortSpec(s);
    assert.equal(result.success, false);
    assert.match(JSON.stringify(result.error?.issues), /exceeds 180s/);
  });

  test("accepts a total of exactly 180 seconds", () => {
    const s = sample();
    s.scenes = Array.from({ length: 3 }, (_, i) => ({ ...s.scenes[0], id: `scene-${i}`, durationSeconds: 60 }));
    assert.equal(safeParseShortSpec(s).success, true);
  });

  test("rejects duplicate scene ids", () => {
    const s = sample();
    s.scenes[1].id = s.scenes[0].id;
    const result = safeParseShortSpec(s);
    assert.equal(result.success, false);
    assert.match(JSON.stringify(result.error?.issues), /duplicate scene id/);
  });

  test("rejects bad scene ids, durations and colours", () => {
    const badId = sample();
    badId.scenes[0].id = "Scene One";
    assert.equal(safeParseShortSpec(badId).success, false);

    const tooShort = sample();
    tooShort.scenes[0].durationSeconds = 0.1;
    assert.equal(safeParseShortSpec(tooShort).success, false);

    const badColor = sample();
    badColor.scenes[0].background.colors = ["red", "#693668"];
    assert.equal(safeParseShortSpec(badColor).success, false);
  });

  test("rejects unsafe or wrong-type asset paths", () => {
    const bad = ["../secret.png", "/etc/passwd.png", "https://example.com/a.png", "C:/a.png", "a\\b.png", "photo.gif", ".hidden.png"];
    for (const src of bad) {
      const s = sample();
      s.scenes[0].background = { type: "image", src };
      assert.equal(safeParseShortSpec(s).success, false, `should reject image src ${src}`);
    }
    for (const src of ["../voice.wav", "voice.exe", "https://x.test/v.mp3"]) {
      const s = sample();
      s.voiceover = { src };
      assert.equal(safeParseShortSpec(s).success, false, `should reject audio src ${src}`);
    }
  });

  test("accepts safe asset paths and applies volume defaults", () => {
    const s = sample();
    s.scenes[0].background = { type: "image", src: "assets/scene-01.jpg" };
    s.voiceover = { src: "assets/voice.wav" };
    s.music = { src: "assets/music.mp3" };
    const spec = parseShortSpec(s);
    assert.equal(spec.voiceover?.volume, 1);
    assert.equal(spec.music?.volume, 0.15);
    const first = spec.scenes[0]!.background;
    assert.equal(first.type === "image" ? first.overlayOpacity : null, 0.35);
  });

  test('captions mode "provided" requires items', () => {
    const s = sample();
    s.captions = { mode: "provided" };
    assert.equal(safeParseShortSpec(s).success, false);
    s.captions = {
      mode: "provided",
      items: [{ text: "नमस्ते", startMs: 0, endMs: 500, timestampMs: 250, confidence: null }],
    };
    assert.equal(safeParseShortSpec(s).success, true);
  });

  test("rejects captions that end before they start", () => {
    const s = sample();
    s.captions = {
      mode: "provided",
      items: [{ text: "x", startMs: 900, endMs: 100, timestampMs: null, confidence: null }],
    };
    assert.equal(safeParseShortSpec(s).success, false);
  });
});
