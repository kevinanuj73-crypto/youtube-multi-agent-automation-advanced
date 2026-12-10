import { Config } from "@remotion/cli/config";

// CLI-only settings. The Node APIs (scripts/render-smoke.mjs) pass options directly.
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
