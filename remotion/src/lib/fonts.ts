import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

export const HINDI_FONT_FAMILY = "Noto Sans Devanagari Local";

const DEVANAGARI_RANGE =
  "U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+20F0,U+25CC,U+A830-A839,U+A8E0-A8FF";
const LATIN_RANGE =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

let started = false;

/**
 * Loads the bundled Noto Sans Devanagari (SIL OFL) from public/fonts, so no
 * network access is needed at render time. Latin glyphs come from the same
 * family so mixed Hindi/English text keeps one typeface.
 */
export function loadHindiFonts(): void {
  if (started) return;
  started = true;
  void loadFont({
    family: HINDI_FONT_FAMILY,
    url: staticFile("fonts/NotoSansDevanagari-Bold.woff2"),
    weight: "700",
    unicodeRange: DEVANAGARI_RANGE,
  });
  void loadFont({
    family: HINDI_FONT_FAMILY,
    url: staticFile("fonts/NotoSansDevanagari-Bold-latin.woff2"),
    weight: "700",
    unicodeRange: LATIN_RANGE,
  });
}
