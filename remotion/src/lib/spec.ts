import { z } from "zod";
import {
  AUDIO_EXTENSIONS,
  IMAGE_EXTENSIONS,
  checkAssetPath,
} from "./paths.ts";

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const MAX_DURATION_SECONDS = 180; // YouTube Shorts upper bound used by the existing brief tool

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected #RRGGBB");

const assetPath = (extensions: readonly string[]) =>
  z.string().superRefine((value, ctx) => {
    const result = checkAssetPath(value, extensions);
    if (!result.ok) ctx.addIssue({ code: "custom", message: result.reason });
  });

export const CaptionSchema = z
  .object({
    text: z.string().min(1).max(200),
    startMs: z.number().int().min(0),
    endMs: z.number().int().min(0),
    timestampMs: z.number().int().min(0).nullable(),
    confidence: z.number().min(0).max(1).nullable(),
    pageBreakAfter: z.boolean().optional(),
  })
  .strict()
  .refine((c) => c.endMs >= c.startMs, { message: "endMs must be >= startMs" });

const BackgroundSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("gradient"),
      colors: z.tuple([hexColor, hexColor]),
      angleDeg: z.number().min(0).max(360).default(160),
    })
    .strict(),
  z
    .object({
      type: z.literal("image"),
      src: assetPath(IMAGE_EXTENSIONS),
      overlayOpacity: z.number().min(0).max(1).default(0.35),
    })
    .strict(),
]);

const SceneSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "use lowercase letters, digits, '-'"),
    headline: z.string().min(1).max(120),
    narration: z.string().max(1000).optional(),
    durationSeconds: z.number().min(0.5).max(60),
    background: BackgroundSchema,
  })
  .strict();

const AudioTrackSchema = (defaultVolume: number) =>
  z
    .object({
      src: assetPath(AUDIO_EXTENSIONS),
      volume: z.number().min(0).max(1).default(defaultVolume),
    })
    .strict();

const CaptionsConfigSchema = z
  .object({
    mode: z.enum(["auto-from-narration", "provided", "off"]).default("auto-from-narration"),
    items: z.array(CaptionSchema).max(2000).optional(),
    combineWithinMs: z.number().int().min(200).max(5000).default(1200),
    fontSize: z.number().int().min(40).max(120).default(72),
  })
  .strict();

export const ShortSpecSchema = z
  .object({
    version: z.literal(1),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/, "use lowercase letters, digits, '-'"),
    title: z.string().min(1).max(100),
    fps: z.number().int().min(24).max(60).default(30),
    width: z.literal(WIDTH).default(WIDTH),
    height: z.literal(HEIGHT).default(HEIGHT),
    safeZone: z
      .object({
        top: z.number().int().min(0).max(600).default(220),
        bottom: z.number().int().min(0).max(800).default(420),
      })
      .strict()
      .default({ top: 220, bottom: 420 }),
    scenes: z.array(SceneSchema).min(1).max(30),
    voiceover: AudioTrackSchema(1).optional(),
    music: AudioTrackSchema(0.15).optional(),
    captions: CaptionsConfigSchema.default({
      mode: "auto-from-narration",
      combineWithinMs: 1200,
      fontSize: 72,
    }),
  })
  .strict()
  .superRefine((spec, ctx) => {
    const total = spec.scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0);
    if (total > MAX_DURATION_SECONDS) {
      ctx.addIssue({
        code: "custom",
        path: ["scenes"],
        message: `total duration ${total}s exceeds ${MAX_DURATION_SECONDS}s`,
      });
    }
    const seen = new Set<string>();
    spec.scenes.forEach((scene, index) => {
      if (seen.has(scene.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["scenes", index, "id"],
          message: `duplicate scene id "${scene.id}"`,
        });
      }
      seen.add(scene.id);
    });
    if (spec.captions.mode === "provided" && !spec.captions.items?.length) {
      ctx.addIssue({
        code: "custom",
        path: ["captions", "items"],
        message: 'captions.mode "provided" requires captions.items',
      });
    }
  });

export type ShortSpec = z.output<typeof ShortSpecSchema>;
export type ShortSpecInput = z.input<typeof ShortSpecSchema>;

export function parseShortSpec(input: unknown): ShortSpec {
  return ShortSpecSchema.parse(input);
}

export function safeParseShortSpec(input: unknown) {
  return ShortSpecSchema.safeParse(input);
}
