import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, checkAssetPath } from "../src/lib/paths.ts";

describe("checkAssetPath", () => {
  test("accepts plain relative paths with allowed extensions", () => {
    for (const value of ["a.png", "assets/scene-01.JPG", "dir/sub_dir/photo.webp", "x-1.jpeg"]) {
      assert.deepEqual(checkAssetPath(value, IMAGE_EXTENSIONS), { ok: true }, value);
    }
    assert.deepEqual(checkAssetPath("voice.wav", AUDIO_EXTENSIONS), { ok: true });
  });

  const rejected: Array<[string, string]> = [
    ["", "empty"],
    ["/etc/passwd.png", "absolute"],
    ["../a.png", ".."],
    ["a/../b.png", ".."],
    ["./a.png", "'.'"],
    ["a//b.png", "empty path segment"],
    ["a\\b.png", "backslash"],
    ["http://x.test/a.png", "URL"],
    ["file:///a.png", "URL"],
    ["C:a.png", "drive"],
    [".env.png", "hidden"],
    ["dir/.hidden/a.png", "hidden"],
    ["a b.png", "only ASCII"],
    ["फोटो.png", "only ASCII"],
    ["a.png%00.exe", "only ASCII"],
    ["noextension", "extension"],
    ["a.gif", "extension"],
    ["trailing.", "extension"],
  ];
  for (const [value, expectedReason] of rejected) {
    test(`rejects ${JSON.stringify(value)}`, () => {
      const result = checkAssetPath(value, IMAGE_EXTENSIONS);
      assert.equal(result.ok, false);
      if (!result.ok) assert.ok(result.reason.toLowerCase().includes(expectedReason.toLowerCase()), result.reason);
    });
  }

  test("rejects over-long paths", () => {
    assert.equal(checkAssetPath(`${"a/".repeat(120)}x.png`, IMAGE_EXTENSIONS).ok, false);
  });

  test("image extensions are not accepted as audio", () => {
    assert.equal(checkAssetPath("a.png", AUDIO_EXTENSIONS).ok, false);
  });
});
