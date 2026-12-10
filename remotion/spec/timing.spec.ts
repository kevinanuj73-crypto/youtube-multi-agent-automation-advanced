import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parseShortSpec } from "../src/lib/spec.ts";
import { buildTimeline, secondsToFrames, totalDurationInFrames } from "../src/lib/timing.ts";
import { loadSample } from "./helpers.ts";

describe("timing", () => {
  test("secondsToFrames rounds and never returns less than 1 frame", () => {
    assert.equal(secondsToFrames(1, 30), 30);
    assert.equal(secondsToFrames(0.5, 30), 15);
    assert.equal(secondsToFrames(0.01, 30), 1);
    assert.equal(secondsToFrames(1.016, 30), 30);
  });

  test("timeline is contiguous and starts at frame 0", () => {
    const spec = parseShortSpec(loadSample());
    const timeline = buildTimeline(spec);
    assert.equal(timeline[0]!.fromFrame, 0);
    for (let i = 1; i < timeline.length; i++) {
      assert.equal(timeline[i]!.fromFrame, timeline[i - 1]!.fromFrame + timeline[i - 1]!.durationInFrames);
    }
    assert.deepEqual(
      timeline.map((t) => t.durationInFrames),
      [90, 120, 90],
    );
  });

  test("total duration equals the sum of scenes (3 + 4 + 3 s at 30 fps = 300 frames)", () => {
    const spec = parseShortSpec(loadSample());
    assert.equal(totalDurationInFrames(spec), 300);
  });

  test("millisecond bounds match frame positions", () => {
    const spec = parseShortSpec(loadSample());
    const timeline = buildTimeline(spec);
    assert.equal(timeline[1]!.startMs, 3000);
    assert.equal(timeline[1]!.endMs, 7000);
    assert.equal(timeline[2]!.endMs, 10000);
  });

  test("other frame rates change frame counts, not seconds", () => {
    const spec = parseShortSpec({ ...(loadSample() as object), fps: 60 });
    assert.equal(totalDurationInFrames(spec), 600);
  });
});
