// READ-ONLY checker for the Remotion skill files stored in ../claude/skills.
// It never writes to the repository. It reports, for each loose SKILL*.md file, which
// relative Markdown links resolve (a) next to the file today and (b) inside
// skills-main.zip, where the real folder tree lives.
//
// Usage: npm run check:skills [-- --json] [-- --skills-dir <dir>] [-- --zip <zip>]
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string, fallback: string) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? (args[index + 1] as string) : fallback;
};

const skillsDir = path.resolve(option("--skills-dir", path.join(here, "..", "..", "claude", "skills")));
const zipPath = path.resolve(option("--zip", path.join(skillsDir, "skills-main.zip")));
const ZIP_PREFIX = "skills-main/skills/remotion-best-practices/";

export const EXPECTED_SKILLS = [
  "remotion-best-practices", "remotion-captions", "remotion-create", "remotion-docs", "remotion-elements",
  "remotion-interactivity", "remotion-license", "remotion-maps", "remotion-markup", "remotion-multimedia",
  "remotion-render", "remotion-saas", "remotion-studio", "remotion-upgrade",
] as const;

export type LinkStatus = "ok-next-to-file" | "ok-in-zip" | "broken";
export type LinkReport = { link: string; status: LinkStatus; zipTarget: string | null };
export type SkillReport = { file: string; name: string | null; links: LinkReport[]; zipFolder: string | null };

function frontmatterName(markdown: string): string | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  const line = match?.[1]?.split(/\r?\n/).find((l) => l.startsWith("name:"));
  return line ? line.slice(5).trim() : null;
}

/** Relative Markdown links only: no http(s), mailto, or in-page anchors. */
export function relativeLinks(markdown: string): string[] {
  const found = new Set<string>();
  for (const match of markdown.matchAll(/\]\(([^)\s]+)\)/g)) {
    const raw = match[1] as string;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) || raw.startsWith("#")) continue;
    found.add(raw.split("#")[0] as string);
  }
  return [...found].filter((l) => l.length > 0);
}

function zipEntries(zipPath: string): Set<string> | null {
  if (!existsSync(zipPath)) return null;
  try {
    return new Set(execFileSync("unzip", ["-Z1", zipPath], { maxBuffer: 64 * 1024 * 1024 }).toString().split("\n").filter(Boolean));
  } catch {
    return null;
  }
}

/** Looks at every SKILL*.md under skillsDir (flat or nested). Never writes anything. */
export function inspect(skillsDir: string, zipPath: string): { reports: SkillReport[]; zip: Set<string> | null; missing: string[] } {
  const zip = zipEntries(zipPath);
  const files = (readdirSync(skillsDir, { recursive: true }) as string[])
    .filter((f) => /^SKILL.*\.md$/.test(path.basename(f)))
    .sort();
  const reports = files.map((file): SkillReport => {
    const text = readFileSync(path.join(skillsDir, file), "utf8");
    const name = frontmatterName(text);
    // best-practices sits at the root of the zip's skill tree; every other skill is a sub-folder of it.
    const zipFolder = name ? (name === "remotion-best-practices" ? ZIP_PREFIX : `${ZIP_PREFIX}${name}/`) : null;
    const links = relativeLinks(text).map((link): LinkReport => {
      if (existsSync(path.resolve(skillsDir, path.dirname(file), link))) return { link, status: "ok-next-to-file", zipTarget: null };
      const zipTarget = zipFolder ? path.posix.normalize(path.posix.join(zipFolder, link)) : null;
      if (zipTarget && zip?.has(zipTarget)) return { link, status: "ok-in-zip", zipTarget };
      return { link, status: "broken", zipTarget };
    });
    return { file, name, links, zipFolder };
  });
  const present = new Set(reports.map((r) => r.name));
  return { reports, zip, missing: EXPECTED_SKILLS.filter((n) => !present.has(n)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { reports, zip, missing } = inspect(skillsDir, zipPath);
  const totals = { links: 0, nextToFile: 0, inZipOnly: 0, broken: 0 };
  for (const r of reports) {
    for (const l of r.links) {
      totals.links += 1;
      if (l.status === "ok-next-to-file") totals.nextToFile += 1;
      else if (l.status === "ok-in-zip") totals.inZipOnly += 1;
      else totals.broken += 1;
    }
  }
  if (flag("--json")) {
    console.log(JSON.stringify({ skillsDir, zipPath, zipReadable: Boolean(zip), missing, totals, reports }, null, 2));
  } else {
    console.log(`skills dir: ${skillsDir}\nzip: ${zipPath} (${zip ? `${zip.size} entries` : "not found; only needed to diagnose unresolved links"})\n`);
    console.log(`found ${reports.length} SKILL*.md files; expected skills missing: ${missing.length ? missing.join(", ") : "none"}\n`);
    for (const r of reports) {
      const count = (s: LinkStatus) => r.links.filter((l) => l.status === s).length;
      console.log(`${r.file.padEnd(16)} ${String(r.name).padEnd(24)} links=${r.links.length} next-to-file=${count("ok-next-to-file")} only-in-zip=${count("ok-in-zip")} broken=${count("broken")}`);
      for (const l of r.links.filter((x) => x.status === "broken")) console.log(`    BROKEN: ${l.link}`);
    }
    console.log(`\nTOTAL links=${totals.links} resolve-today=${totals.nextToFile} resolve-only-via-zip=${totals.inZipOnly} broken-everywhere=${totals.broken}`);
  }
  // Exit code: 0 = every link resolves next to its file and all 14 skills are present; 1 = some do not;
  // 2 = some do not AND the zip could not be read (so no diagnosis is possible).
  process.exit(totals.nextToFile === totals.links && missing.length === 0 ? 0 : !zip ? 2 : 1);
}
