import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const serveUrl = await bundle({
  entryPoint: path.join(root, "src/index.ts"),
  publicDir: path.join(root, "public"),
  outDir: path.join(root, "build"),
});

console.log("Remotion bundle created:", serveUrl);
