import { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { createTikTokStyleCaptions } from "@remotion/captions";
import type { Caption } from "@remotion/captions";
import { HINDI_FONT_FAMILY } from "../lib/fonts.ts";

type Props = {
  captions: Caption[];
  combineWithinMs: number;
  fontSize: number;
  /** Distance from the bottom edge, kept clear of the Shorts UI. */
  bottomOffset: number;
};

/**
 * Word-highlight captions using @remotion/captions' TikTok-style pages.
 * Written here instead of installing the "Basic Captions" element, because the
 * element installer downloads from remotion.dev, which is blocked in this sandbox.
 * Each caption's text keeps its leading space, so whiteSpace must preserve it.
 */
export const HindiCaptions: React.FC<Props> = ({ captions, combineWithinMs, fontSize, bottomOffset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { pages } = useMemo(
    () => createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: combineWithinMs }),
    [captions, combineWithinMs],
  );

  const nowMs = (frame / fps) * 1000;
  const page = pages.find((p) => nowMs >= p.startMs && nowMs < p.startMs + p.durationMs);
  if (!page) return null;

  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: bottomOffset }}>
      <div
        style={{
          fontFamily: HINDI_FONT_FAMILY,
          fontWeight: 700,
          fontSize,
          lineHeight: 1.45,
          textAlign: "center",
          whiteSpace: "pre-wrap",
          maxWidth: 960,
          padding: "10px 28px",
          borderRadius: 24,
          backgroundColor: "rgba(0, 0, 0, 0.45)",
        }}
      >
        {page.tokens.map((token) => {
          const active = nowMs >= token.fromMs && nowMs < token.toMs;
          return (
            <span key={`${token.fromMs}-${token.text}`} style={{ color: active ? "#ffd166" : "#ffffff" }}>
              {token.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
