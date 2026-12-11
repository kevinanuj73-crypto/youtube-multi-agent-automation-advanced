import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

async function main() {
  const input = process.argv[2];
  const output = process.argv[3] || "out/final-short.mp4";

  if (!input) {
    throw new Error(
      "Usage: node scripts/render-spec.mjs <spec.json> [output.mp4]"
    );
  }

  const inputPath = path.resolve(root, input);
  const outputPath = path.resolve(root, output);

  if (!fs.existsSync(inputPath)) {
    throw new Error(`Spec file not found: ${inputPath}`);
  }

  const spec = JSON.parse(fs.readFileSync(inputPath, "utf8"));

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const serveUrl = await bundle({
    entryPoint: path.join(root, "src/index.ts"),
    publicDir: path.join(root, "public"),
  });

  const composition = await selectComposition({
    serveUrl,
    id: "HindiShort",
    inputProps: spec,
  });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps: spec,
  });

  console.log(JSON.stringify({
    success: true,
    renderer: "remotion",
    output: outputPath,
    width: composition.width,
    height: composition.height,
    fps: composition.fps,
    durationInFrames: composition.durationInFrames,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
