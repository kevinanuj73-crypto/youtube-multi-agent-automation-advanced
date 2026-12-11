// Asset-path validation for ShortSpec.
// Specs may come from an LLM or an API client, so every asset path must be a
// plain relative path inside Remotion's public/ folder. Anything that could
// escape it (absolute paths, "..", URLs, Windows drives, backslashes) is rejected.

export const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;
export const AUDIO_EXTENSIONS = ["wav", "mp3", "m4a", "aac", "ogg"] as const;

export type PathCheck = { ok: true } | { ok: false; reason: string };

const MAX_PATH_LENGTH = 200;
const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const SAFE_CHARS = /^[A-Za-z0-9._\-/]+$/;

export function checkAssetPath(
  value: string,
  allowedExtensions: readonly string[],
): PathCheck {
  if (value.length === 0) return { ok: false, reason: "path is empty" };
  if (value.length > MAX_PATH_LENGTH) {
    return { ok: false, reason: `path is longer than ${MAX_PATH_LENGTH} characters` };
  }
  if (value.includes("\\")) return { ok: false, reason: "backslashes are not allowed" };
  if (value.startsWith("/")) return { ok: false, reason: "absolute paths are not allowed" };
  if (SCHEME.test(value)) return { ok: false, reason: "URLs and drive letters are not allowed" };
  if (!SAFE_CHARS.test(value)) {
    return { ok: false, reason: "only ASCII letters, digits, '.', '_', '-' and '/' are allowed" };
  }
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "") return { ok: false, reason: "empty path segment" };
    if (segment === "." || segment === "..") {
      return { ok: false, reason: "'.' and '..' segments are not allowed" };
    }
    if (segment.startsWith(".")) return { ok: false, reason: "hidden files are not allowed" };
  }
  const last = segments[segments.length - 1] as string;
  const dot = last.lastIndexOf(".");
  const extension = dot > 0 ? last.slice(dot + 1).toLowerCase() : "";
  if (!allowedExtensions.includes(extension)) {
    return { ok: false, reason: `extension must be one of: ${allowedExtensions.join(", ")}` };
  }
  return { ok: true };
}
