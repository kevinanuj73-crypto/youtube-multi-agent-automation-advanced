import type { ShortSpec } from "./spec.ts";

export type SceneTiming = {
  id: string;
  fromFrame: number;
  durationInFrames: number;
  startMs: number;
  endMs: number;
};

export function secondsToFrames(seconds: number, fps: number): number {
  return Math.max(1, Math.round(seconds * fps));
}

/** Contiguous, non-overlapping scene timings. Frame counts are what Remotion renders. */
export function buildTimeline(spec: Pick<ShortSpec, "scenes" | "fps">): SceneTiming[] {
  let cursor = 0;
  return spec.scenes.map((scene) => {
    const durationInFrames = secondsToFrames(scene.durationSeconds, spec.fps);
    const timing: SceneTiming = {
      id: scene.id,
      fromFrame: cursor,
      durationInFrames,
      startMs: Math.round((cursor / spec.fps) * 1000),
      endMs: Math.round(((cursor + durationInFrames) / spec.fps) * 1000),
    };
    cursor += durationInFrames;
    return timing;
  });
}

export function totalDurationInFrames(spec: Pick<ShortSpec, "scenes" | "fps">): number {
  const timeline = buildTimeline(spec);
  const last = timeline[timeline.length - 1];
  return last ? last.fromFrame + last.durationInFrames : 1;
}
