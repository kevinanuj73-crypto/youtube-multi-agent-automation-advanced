import { AbsoluteFill, Img, staticFile } from "remotion";
import type { ShortSpec } from "../lib/spec.ts";

type SceneBackground = ShortSpec["scenes"][number]["background"];

export const Background: React.FC<{ background: SceneBackground }> = ({ background }) => {
  if (background.type === "gradient") {
    const [from, to] = background.colors;
    return (
      <AbsoluteFill
        style={{ background: `linear-gradient(${background.angleDeg}deg, ${from} 0%, ${to} 100%)` }}
      />
    );
  }
  return (
    <AbsoluteFill>
      <Img
        src={staticFile(background.src)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      <AbsoluteFill style={{ backgroundColor: `rgba(0, 0, 0, ${background.overlayOpacity})` }} />
    </AbsoluteFill>
  );
};
