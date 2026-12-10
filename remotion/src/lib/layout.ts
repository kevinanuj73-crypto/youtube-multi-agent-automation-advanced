import { graphemeLength } from "./captions.ts";

/** Headline size by length so long Hindi lines still fit inside the 1080px width. */
export function headlineFontSize(text: string): number {
  const length = graphemeLength(text);
  if (length <= 18) return 140;
  if (length <= 40) return 112;
  if (length <= 80) return 88;
  return 72;
}
