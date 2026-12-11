import { parseSrt } from "@remotion/captions";
import type { Caption } from "@remotion/captions";
import { CaptionSchema } from "./spec.ts";
import type { ShortSpec } from "./spec.ts";
import { buildTimeline } from "./timing.ts";

const segmenter = new Intl.Segmenter("hi", { granularity: "grapheme" });

/** User-perceived character count. Devanagari conjuncts like क्ष or श्र count as one. */
export function graphemeLength(text: string): number {
  return [...segmenter.segment(text)].length;
}

/** Split on whitespace only, so a Hindi word is never cut inside a conjunct. */
export function splitWords(text: string): string[] {
  return text
    .normalize("NFC")
    .split(/\s+/u)
    .filter((word) => word.length > 0);
}

/**
 * APPROXIMATE word timing: each word gets time proportional to its length.
 * This is only a fallback for when no real alignment or transcription exists.
 * Replace it with `provided` captions (from forced alignment, Whisper or TTS word
 * timings) before relying on caption sync.
 */
export function buildCaptionsFromNarration(
  narration: string,
  startMs: number,
  endMs: number,
): Caption[] {
  const words = splitWords(narration);
  if (words.length === 0 || endMs <= startMs) return [];
  const weights = words.map((word) => graphemeLength(word) + 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const span = endMs - startMs;
  let cumulative = 0;
  return words.map((word, index) => {
    const from = startMs + Math.round((cumulative / totalWeight) * span);
    cumulative += weights[index] as number;
    const to = index === words.length - 1 ? endMs : startMs + Math.round((cumulative / totalWeight) * span);
    return {
      text: index === 0 ? word : ` ${word}`,
      startMs: from,
      endMs: to,
      timestampMs: Math.round((from + to) / 2),
      confidence: null,
    };
  });
}

/** Captions for the whole Short, one narration block per scene. */
export function buildSpecCaptions(spec: ShortSpec): Caption[] {
  if (spec.captions.mode === "off") return [];
  if (spec.captions.mode === "provided") return spec.captions.items ?? [];
  const timeline = buildTimeline(spec);
  return spec.scenes.flatMap((scene, index) => {
    const timing = timeline[index];
    if (!scene.narration || !timing) return [];
    const sceneCaptions = buildCaptionsFromNarration(scene.narration, timing.startMs, timing.endMs);
    // End the caption page at the scene boundary, so words from two scenes are never
    // shown together (and never run together without a space).
    const last = sceneCaptions[sceneCaptions.length - 1];
    if (last) last.pageBreakAfter = true;
    return sceneCaptions;
  });
}

export function captionsFromSrt(srt: string): Caption[] {
  return parseSrt({ input: srt }).captions;
}

export function validateCaptions(input: unknown): Caption[] {
  if (!Array.isArray(input)) throw new Error("captions must be an array");
  return input.map((item) => CaptionSchema.parse(item));
}
