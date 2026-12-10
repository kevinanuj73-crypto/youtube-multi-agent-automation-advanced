import { useMemo } from "react";
import { AbsoluteFill, Sequence, staticFile } from "remotion";
import { Audio } from "@remotion/media";
import { Background } from "../components/Background.tsx";
import { Headline } from "../components/Headline.tsx";
import { HindiCaptions } from "../components/HindiCaptions.tsx";
import { buildSpecCaptions } from "../lib/captions.ts";
import { loadHindiFonts } from "../lib/fonts.ts";
import type { ShortSpec } from "../lib/spec.ts";
import { buildTimeline } from "../lib/timing.ts";

loadHindiFonts();

export const HindiShort: React.FC<ShortSpec> = (spec) => {
  const timeline = useMemo(() => buildTimeline(spec), [spec]);
  const captions = useMemo(() => buildSpecCaptions(spec), [spec]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {spec.scenes.map((scene, index) => {
        const timing = timeline[index];
        if (!timing) return null;
        return (
          <Sequence
            key={scene.id}
            name={scene.id}
            from={timing.fromFrame}
            durationInFrames={timing.durationInFrames}
          >
            <Background background={scene.background} />
            <Headline text={scene.headline} safeTop={spec.safeZone.top} safeBottom={spec.safeZone.bottom} />
          </Sequence>
        );
      })}
      {spec.captions.mode !== "off" && captions.length > 0 ? (
        <HindiCaptions
          captions={captions}
          combineWithinMs={spec.captions.combineWithinMs}
          fontSize={spec.captions.fontSize}
          bottomOffset={spec.safeZone.bottom}
        />
      ) : null}
      {spec.voiceover ? <Audio src={staticFile(spec.voiceover.src)} volume={spec.voiceover.volume} /> : null}
      {spec.music ? <Audio src={staticFile(spec.music.src)} volume={spec.music.volume} loop /> : null}
    </AbsoluteFill>
  );
};
