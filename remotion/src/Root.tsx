import { Composition } from "remotion";
import type { CalculateMetadataFunction } from "remotion";
import { HindiShort } from "./compositions/HindiShort.tsx";
import sampleSpec from "../examples/sample-spec.json";
import { HEIGHT, ShortSpecSchema, WIDTH } from "./lib/spec.ts";
import type { ShortSpec } from "./lib/spec.ts";
import { totalDurationInFrames } from "./lib/timing.ts";

const defaultProps = ShortSpecSchema.parse(sampleSpec);

// Specs arrive as raw JSON (--props or inputProps). Validate and apply defaults
// here, so invalid specs fail before any frame is rendered.
const calculateMetadata: CalculateMetadataFunction<ShortSpec> = ({ props }) => {
  const spec = ShortSpecSchema.parse(props);
  return {
    durationInFrames: totalDurationInFrames(spec),
    fps: spec.fps,
    width: spec.width,
    height: spec.height,
    props: spec,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="HindiShort"
      component={HindiShort}
      schema={ShortSpecSchema}
      defaultProps={defaultProps}
      durationInFrames={totalDurationInFrames(defaultProps)}
      fps={defaultProps.fps}
      width={WIDTH}
      height={HEIGHT}
      calculateMetadata={calculateMetadata}
    />
  );
};
