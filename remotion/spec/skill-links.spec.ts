import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { inspect, relativeLinks } from "../scripts/check-skill-links.ts";

describe("relativeLinks", () => {
  test("keeps relative links, drops URLs, mailto and in-page anchors, strips fragments, de-duplicates", () => {
    const md = [
      "[a](./a.md) [again](./a.md) [b](../b/REFERENCE.md#section)",
      "[web](https://example.com/x.md) [mail](mailto:a@b.c) [anchor](#top)",
    ].join("\n");
    assert.deepEqual(relativeLinks(md).sort(), ["../b/REFERENCE.md", "./a.md"]);
  });

  test("returns nothing for text without links", () => {
    assert.deepEqual(relativeLinks("no links here"), []);
  });
});

describe("inspect (read-only)", () => {
  let dir: string;
  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), "skills-"));
    // flat, broken layout
    writeFileSync(path.join(dir, "SKILL.md"), "---\nname: remotion-captions\n---\n[x](./display-captions.md)\n");
    // nested, working layout
    mkdirSync(path.join(dir, "tree", "remotion-docs"), { recursive: true });
    writeFileSync(path.join(dir, "tree", "remotion-docs", "SKILL.md"), "---\nname: remotion-docs\n---\n[ok](./REFERENCE.md)\n[bad](./missing.md)\n");
    writeFileSync(path.join(dir, "tree", "remotion-docs", "REFERENCE.md"), "x");
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  test("classifies links as ok-next-to-file or broken, and reports missing skills", () => {
    const { reports, zip, missing } = inspect(dir, path.join(dir, "no.zip"));
    assert.equal(zip, null);
    const flat = reports.find((r) => r.name === "remotion-captions")!;
    assert.equal(flat.links[0]!.status, "broken");
    const nested = reports.find((r) => r.name === "remotion-docs")!;
    assert.deepEqual(nested.links.map((l) => [l.link, l.status]).sort(), [["./REFERENCE.md", "ok-next-to-file"], ["./missing.md", "broken"]]);
    assert.ok(missing.includes("remotion-render"));
    assert.ok(!missing.includes("remotion-docs"));
  });

  test("does not modify the directory it inspects", () => {
    const before = JSON.stringify(inspect(dir, path.join(dir, "no.zip")).reports);
    const after = JSON.stringify(inspect(dir, path.join(dir, "no.zip")).reports);
    assert.equal(before, after);
  });
});
