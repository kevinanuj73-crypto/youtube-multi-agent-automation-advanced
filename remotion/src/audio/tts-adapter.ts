// Provider-independent Hindi voiceover adapter.
//
// Nothing here talks to a specific TTS vendor. A provider is anything that
// implements `TtsProvider`; the pipeline only depends on this interface.
// Two sources are supported out of the box:
//   1. your own recording (createRecordingProvider), and
//   2. any provider you register in a TtsRegistry (a mock is used in tests).
// A real vendor adapter is intentionally NOT included: the vendor, its cost
// controls and its credentials are a separate decision.

import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type WordTiming = { word: string; startMs: number; endMs: number };

export type TtsRequest = {
  text: string;
  /** BCP-47, e.g. "hi-IN". Only Hindi is accepted. */
  language: string;
  voice?: string;
  /** 0.5 - 2. Providers may ignore it. */
  speed?: number;
  /** Where a generating provider should write its audio. Must be inside the adapter's output dir. */
  outputPath: string;
};

export type TtsResult = {
  audioPath: string;
  durationSeconds: number;
  provider: string;
  /** Present only if the provider returned real word timings. */
  wordTimings?: WordTiming[];
};

export interface TtsProvider {
  readonly id: string;
  synthesize(request: TtsRequest): Promise<TtsResult>;
}

export class TtsRegistry {
  #providers = new Map<string, TtsProvider>();

  register(provider: TtsProvider): void {
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(provider.id)) {
      throw new Error(`invalid provider id "${provider.id}"`);
    }
    if (this.#providers.has(provider.id)) {
      throw new Error(`provider "${provider.id}" is already registered`);
    }
    this.#providers.set(provider.id, provider);
  }

  has(id: string): boolean {
    return this.#providers.has(id);
  }

  get(id: string): TtsProvider {
    const provider = this.#providers.get(id);
    if (!provider) {
      throw new Error(`unknown TTS provider "${id}". Registered: ${this.list().join(", ") || "none"}`);
    }
    return provider;
  }

  list(): string[] {
    return [...this.#providers.keys()].sort();
  }
}

const RECORDING_EXTENSIONS = [".wav", ".mp3", ".m4a", ".aac", ".ogg"];

function isInside(baseDir: string, target: string): boolean {
  const relative = path.relative(baseDir, target);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

/** Resolve symlinks first, so a link inside the folder cannot point outside it. */
async function resolveInside(baseDir: string, candidate: string): Promise<string> {
  const base = await fs.realpath(baseDir);
  const real = await fs.realpath(path.resolve(candidate)).catch(() => {
    throw new Error(`file not found: ${candidate}`);
  });
  if (!isInside(base, real)) throw new Error("path is outside the allowed directory");
  return real;
}

export async function probeAudioDuration(file: string, ffprobePath = "ffprobe"): Promise<number> {
  const { stdout } = await execFileAsync(ffprobePath, [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=nw=1:nk=1",
    file,
  ]);
  const seconds = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error("could not read a positive duration from the audio file");
  }
  return seconds;
}

export type RecordingProviderOptions = {
  /** The user's own recording. */
  recordingPath: string;
  /** The recording must live inside this directory (e.g. the uploads folder). */
  allowedDir: string;
  ffprobePath?: string;
};

/** Uses a recording the user supplied instead of generating speech. The text is ignored. */
export function createRecordingProvider(options: RecordingProviderOptions): TtsProvider {
  return {
    id: "own-recording",
    async synthesize(): Promise<TtsResult> {
      const extension = path.extname(options.recordingPath).toLowerCase();
      if (!RECORDING_EXTENSIONS.includes(extension)) {
        throw new Error(`unsupported recording type "${extension}". Allowed: ${RECORDING_EXTENSIONS.join(", ")}`);
      }
      const real = await resolveInside(options.allowedDir, options.recordingPath);
      const stat = await fs.stat(real);
      if (!stat.isFile() || stat.size === 0) throw new Error("recording is empty or not a file");
      const durationSeconds = await probeAudioDuration(real, options.ffprobePath);
      return { audioPath: real, durationSeconds, provider: "own-recording" };
    },
  };
}

export type SynthesizeOptions = {
  /** Directory generating providers may write into. */
  outputDir: string;
  maxCharacters?: number;
};

/** Validate the request, call the provider, and validate what it returned. */
export async function synthesizeNarration(
  registry: TtsRegistry,
  providerId: string,
  request: TtsRequest,
  options: SynthesizeOptions,
): Promise<TtsResult> {
  const provider = registry.get(providerId);
  const isRecording = provider.id === "own-recording";
  const maxCharacters = options.maxCharacters ?? 2000;

  if (!isRecording) {
    if (request.text.trim().length === 0) throw new Error("text is empty");
    if (request.text.length > maxCharacters) throw new Error(`text is longer than ${maxCharacters} characters`);
  }
  if (!/^hi(-[A-Za-z]{2})?$/.test(request.language)) {
    throw new Error(`only Hindi is supported (got "${request.language}")`);
  }
  if (request.speed !== undefined && (request.speed < 0.5 || request.speed > 2)) {
    throw new Error("speed must be between 0.5 and 2");
  }
  const outputDir = await fs.realpath(options.outputDir);
  const outputPath = path.resolve(request.outputPath);
  if (!isInside(outputDir, outputPath)) throw new Error("outputPath is outside the output directory");

  const result = await provider.synthesize({ ...request, outputPath });
  if (!(result.durationSeconds > 0)) throw new Error("provider returned a non-positive duration");
  if (!result.audioPath) throw new Error("provider returned no audio path");
  return result;
}
