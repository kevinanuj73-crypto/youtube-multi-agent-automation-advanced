import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  buildCaptionsFromNarration,
  buildSpecCaptions,
  captionsFromSrt,
  graphemeLength,
  splitWords,
  validateCaptions,
} from "../src/lib/captions.ts";
import { createTikTokStyleCaptions } from "@remotion/captions";
import { parseShortSpec } from "../src/lib/spec.ts";
import { buildTimeline } from "../src/lib/timing.ts";
import { loadSample } from "./helpers.ts";

describe("graphemeLength / splitWords", () => {
  test("counts Devanagari conjunct syllables as single characters", () => {
    assert.equal(graphemeLength("क्षत्रिय"), 3);
    assert.equal(graphemeLength("श्रेष्ठ"), 2);
    assert.equal(graphemeLength("ज्ञान"), 2);
    assert.equal(graphemeLength("Shorts"), 6);
    assert.equal(graphemeLength(""), 0);
  });

  test("splits on any whitespace and drops empties", () => {
    assert.deepEqual(splitWords("  नमस्ते \n दुनिया\tदोस्तों  "), ["नमस्ते", "दुनिया", "दोस्तों"]);
    assert.deepEqual(splitWords("   "), []);
  });

  test("normalises to NFC", () => {
    const decomposed = "क\u093C"; // क + nukta
    const [word] = splitWords(decomposed);
    assert.equal(word, decomposed.normalize("NFC"));
  });
});

describe("buildCaptionsFromNarration (estimated timing)", () => {
  const narration = "संयुक्ताक्षर जैसे क्षत्रिय श्रेष्ठ ज्ञान और प्रश्न";

  test("covers the whole interval with no gaps or overlaps", () => {
    const captions = buildCaptionsFromNarration(narration, 3000, 7000);
    assert.equal(captions.length, 7);
    assert.equal(captions[0]!.startMs, 3000);
    assert.equal(captions.at(-1)!.endMs, 7000);
    for (let i = 1; i < captions.length; i++) {
      assert.equal(captions[i]!.startMs, captions[i - 1]!.endMs);
      assert.ok(captions[i]!.endMs >= captions[i]!.startMs);
    }
  });

  test("the first word has no leading space; later words keep one (for whitespace-preserving display)", () => {
    const captions = buildCaptionsFromNarration(narration, 0, 1000);
    assert.ok(!captions[0]!.text.startsWith(" "));
    for (const c of captions.slice(1)) assert.ok(c.text.startsWith(" "), JSON.stringify(c.text));
  });

  test("joining the captions reproduces the narration, so no word is cut inside a conjunct", () => {
    const captions = buildCaptionsFromNarration(narration, 0, 5000);
    assert.equal(captions.map((c) => c.text).join(""), splitWords(narration).join(" "));
  });

  test("longer words get more time", () => {
    const [short, long] = buildCaptionsFromNarration("का संयुक्ताक्षरों", 0, 3000);
    assert.ok(long!.endMs - long!.startMs > short!.endMs - short!.startMs);
  });

  test("returns [] for empty narration or an empty/negative interval", () => {
    assert.deepEqual(buildCaptionsFromNarration("   ", 0, 1000), []);
    assert.deepEqual(buildCaptionsFromNarration("नमस्ते", 1000, 1000), []);
    assert.deepEqual(buildCaptionsFromNarration("नमस्ते", 2000, 1000), []);
  });
});

describe("buildSpecCaptions", () => {
  test("auto mode places each scene's captions inside that scene's time window", () => {
    const spec = parseShortSpec(loadSample());
    const timeline = buildTimeline(spec);
    const captions = buildSpecCaptions(spec);
    assert.ok(captions.length > 0);
    assert.equal(captions[0]!.startMs, timeline[0]!.startMs);
    assert.equal(captions.at(-1)!.endMs, timeline.at(-1)!.endMs);
    const inScene2 = captions.filter((c) => c.startMs >= timeline[1]!.startMs && c.endMs <= timeline[1]!.endMs);
    assert.ok(inScene2.length > 0);
  });

  test("scenes without narration produce no captions", () => {
    const sample = structuredClone(loadSample()) as { scenes: Array<{ narration?: string }> };
    delete sample.scenes[1].narration;
    const spec = parseShortSpec(sample);
    const timeline = buildTimeline(spec);
    const captions = buildSpecCaptions(spec);
    assert.equal(captions.filter((c) => c.startMs >= timeline[1]!.startMs && c.endMs <= timeline[1]!.endMs && c.startMs < timeline[2]!.startMs).length, 0);
  });

  test('"off" returns nothing and "provided" returns the supplied items unchanged', () => {
    const off = parseShortSpec({ ...(loadSample() as object), captions: { mode: "off" } });
    assert.deepEqual(buildSpecCaptions(off), []);
    const items = [{ text: "नमस्ते", startMs: 0, endMs: 400, timestampMs: 200, confidence: 0.9 }];
    const provided = parseShortSpec({ ...(loadSample() as object), captions: { mode: "provided", items } });
    assert.deepEqual(buildSpecCaptions(provided), items);
  });
});

describe("SRT import and validation", () => {
  const srt = ["1", "00:00:00,000 --> 00:00:01,500", "नमस्ते दोस्तों", "", "2", "00:00:01,500 --> 00:00:03,000", "यह टेस्ट है", ""].join("\n");

  test("captionsFromSrt parses Hindi SRT with correct millisecond timing", () => {
    const captions = captionsFromSrt(srt);
    assert.ok(captions.length >= 2);
    assert.equal(captions[0]!.startMs, 0);
    assert.equal(captions.at(-1)!.endMs, 3000);
    assert.match(captions.map((c) => c.text).join(" "), /नमस्ते/u);
  });

  test("validateCaptions accepts parsed SRT output and rejects malformed items", () => {
    assert.ok(validateCaptions(captionsFromSrt(srt)).length >= 2);
    assert.throws(() => validateCaptions("nope"));
    assert.throws(() => validateCaptions([{ text: "", startMs: 0, endMs: 1, timestampMs: null, confidence: null }]));
    assert.throws(() => validateCaptions([{ text: "x", startMs: 5, endMs: 1, timestampMs: null, confidence: null }]));
  });
});

describe("caption pages and scene boundaries", () => {
  test("the last caption of each narrated scene ends its page", () => {
    const spec = parseShortSpec(loadSample());
    const timeline = buildTimeline(spec);
    const captions = buildSpecCaptions(spec);
    for (const timing of timeline) {
      const inScene = captions.filter((c) => c.startMs >= timing.startMs && c.endMs <= timing.endMs);
      assert.ok(inScene.length > 0);
      assert.equal(inScene.at(-1)!.pageBreakAfter, true, timing.id);
      for (const c of inScene.slice(0, -1)) assert.notEqual(c.pageBreakAfter, true);
    }
  });

  test("TikTok-style pages never span two scenes, even with a very wide grouping window", () => {
    const spec = parseShortSpec(loadSample());
    const timeline = buildTimeline(spec);
    const { pages } = createTikTokStyleCaptions({
      captions: buildSpecCaptions(spec),
      combineTokensWithinMilliseconds: 5000,
    });
    assert.ok(pages.length >= timeline.length);
    for (const page of pages) {
      const scenes = timeline.filter((t) => page.startMs < t.endMs && page.startMs + page.durationMs > t.startMs);
      assert.equal(scenes.length, 1, `page "${page.text}" spans ${scenes.map((s) => s.id).join(", ")}`);
    }
  });

  test("provided captions may carry pageBreakAfter", () => {
    const item = { text: "नमस्ते", startMs: 0, endMs: 400, timestampMs: 200, confidence: null, pageBreakAfter: true };
    assert.equal(validateCaptions([item])[0]!.pageBreakAfter, true);
  });
});
