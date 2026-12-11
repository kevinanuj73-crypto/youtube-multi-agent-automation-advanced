import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { HINDI_FONT_FAMILY } from "../lib/fonts.ts";
import { headlineFontSize } from "../lib/layout.ts";

export const Headline: React.FC<{ text: string; safeTop: number; safeBottom: number }> = ({
  text,
  safeTop,
  safeBottom,
}) => {
  const frame = useCurrentFrame(); // relative to the scene's <Sequence>
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.16, 1, 0.3, 1);
  const progress = interpolate(frame, [0, 0.7 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        paddingTop: safeTop,
        paddingBottom: safeBottom,
        paddingLeft: 70,
        paddingRight: 70,
      }}
    >
      <div
        style={{
          fontFamily: HINDI_FONT_FAMILY,
          fontWeight: 700,
          fontSize: headlineFontSize(text),
          lineHeight: 1.4,
          color: "#ffffff",
          textAlign: "center",
          textShadow: "0 4px 24px rgba(0,0,0,0.55)",
          opacity: progress,
          translate: `0px ${(1 - progress) * 70}px`,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
