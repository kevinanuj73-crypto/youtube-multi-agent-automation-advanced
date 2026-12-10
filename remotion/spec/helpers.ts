import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

export function hasBinary(bin: string): boolean {
  return spawnSync(bin, ["-version"], { stdio: "ignore" }).status === 0;
}

export const hasFfmpeg = hasBinary(FFMPEG) && hasBinary(FFPROBE);
export const FFMPEG_SKIP = hasFfmpeg ? false : "ffmpeg/ffprobe not available";

/** Writes a mono sine-wave WAV of the given length. */
export function makeTone(file: string, seconds: number): void {
  execFileSync(
    FFMPEG,
    ["-y", "-v", "error", "-f", "lavfi", "-i", `sine=frequency=440:duration=${seconds}`, "-ac", "1", file],
    { stdio: "ignore" },
  );
}

export function loadSample(): unknown {
  return JSON.parse(readFileSync(new URL("../examples/sample-spec.json", import.meta.url), "utf8"));
}
