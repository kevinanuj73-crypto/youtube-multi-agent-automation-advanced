import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { parseShortSpec } from "../src/lib/spec.ts";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const port = Number(process.env.PORT || 3001);
const token = process.env.REMOTION_WORKER_TOKEN;
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE;

if (!token) {
  throw new Error("REMOTION_WORKER_TOKEN is required");
}

let serveUrl;
let rendering = false;

function isAuthorized(req) {
  const supplied = Buffer.from(req.headers.authorization || "");
  const expected = Buffer.from(`Bearer ${token}`);

  return supplied.length === expected.length &&
    crypto.timingSafeEqual(supplied, expected);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > 1024 * 1024) {
      throw new Error("Request body exceeds 1 MB");
    }

    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, renderer: "remotion" }));
    return;
  }

  if (req.method !== "POST" || req.url !== "/render") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  if (!isAuthorized(req)) {
    res.writeHead(401);
    res.end("Unauthorized");
    return;
  }

  if (rendering) {
    res.writeHead(409);
    res.end("A render is already in progress");
    return;
  }

  rendering = true;
  let outputPath;
  let streaming = false;

  try {
    const body = await readBody(req);
    const spec = parseShortSpec(body);

    outputPath = path.join(
      os.tmpdir(),
      `short-${crypto.randomUUID()}.mp4`
    );

    const browserOptions = browserExecutable
      ? { browserExecutable }
      : {};

    const composition = await selectComposition({
      serveUrl,
      id: "HindiShort",
      inputProps: spec,
      ...browserOptions,
    });

    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation: outputPath,
      inputProps: spec,
      ...browserOptions,
    });

    const stat = fs.statSync(outputPath);

    res.writeHead(200, {
      "content-type": "video/mp4",
      "content-length": stat.size,
      "content-disposition": 'attachment; filename="short.mp4"',
    });

    const stream = fs.createReadStream(outputPath);

    stream.on("error", () => {
      res.destroy();
    });

    stream.on("close", () => {
      fs.promises.unlink(outputPath).catch(() => {});
      rendering = false;
    });

    streaming = true;
    stream.pipe(res);
  } catch (error) {
    if (outputPath) {
      fs.promises.unlink(outputPath).catch(() => {});
    }

    if (!res.headersSent) {
      res.writeHead(400, {
        "content-type": "application/json",
      });

      res.end(JSON.stringify({
        success: false,
        error: error.message,
      }));
    }
  } finally {
    if (!streaming) {
      rendering = false;
    }
  }
});

async function start() {
  serveUrl = await bundle({
    entryPoint: path.join(root, "src/index.ts"),
    publicDir: path.join(root, "public"),
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`Remotion Worker listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
