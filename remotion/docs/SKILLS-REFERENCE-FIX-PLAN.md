# Plan: fix the broken links in the 14 Remotion skill files

**Status: plan only. Nothing in `claude/skills/` has been changed, moved or deleted.**

## What is broken (measured with `npm run check:skills`)

- `claude/skills/` holds 14 loose files: `SKILL.md` and `SKILL (1).md` ... `SKILL (13).md`, all 14 expected skills present, v4.0.549.
- They contain **66 relative links** (e.g. `./remotion-captions/REFERENCE.md`, `./display-captions.md`).
- **0 of 66 resolve next to the file today.** The linked files only exist inside `claude/skills/skills-main.zip`.
- **All 66 resolve inside the zip**, so no link target is actually missing; the files are just not unpacked.
- Biggest cases: `remotion-markup` 33 links, `remotion-best-practices` 13, `remotion-maps` 5.
- The zip (398 entries) has 129 files under `remotion-best-practices/` (a router `SKILL.md` plus 13 sub-skill folders
  with `REFERENCE.md` and topic files). The sub-skill folders contain **no** `SKILL.md`; the loose files are adapted
  versions of those `REFERENCE.md` files (only captions was compared; its text differs in the final cross-link line).
- Filenames like `SKILL (7).md` do not say which skill they are; the name is only in the frontmatter.

## Proposed fix (additive; nothing deleted or renamed)

1. Create `claude/skills/remotion-best-practices/` from the zip's `skills-main/skills/remotion-best-practices/`
   (129 files). The router's 13 links now resolve natively.
2. Copy each of the other 13 loose files into its matching folder as `SKILL.md` (e.g. `SKILL.md` ->
   `remotion-captions/SKILL.md`, `SKILL (8).md` -> `remotion-markup/SKILL.md`), picking the folder from the
   frontmatter `name`, never from the number in the filename. Their own links (53) then resolve next to the file.
   `SKILL (2).md` (remotion-best-practices) is **not** copied: it is byte-identical to the zip's own router `SKILL.md`
   (checked with `diff`).
3. Write `claude/skills/remotion-best-practices/VERSION` with `4.0.549` so a later upgrade (remotion-upgrade skill)
   knows what snapshot this is.
4. Verify: `npm run check:skills -- --skills-dir ../claude/skills/remotion-best-practices` must report
   `resolve-today=66`, `broken=0` and exit with code 0 (the checker exits 1 while any link does not resolve).
   **Already rehearsed** in a throwaway copy under `/tmp` (repo untouched): all 14 skills found, 66/66 links
   resolve next to their file, 0 broken, exit code 0.
5. Make the 14 loose files redundant only after step 4 passes. **Deleting them is a separate step that needs your
   explicit approval.**

I would script steps 1-4 (`scripts/materialize-skills.ts`, deterministic, refuses to overwrite existing files) so it
can be reviewed and re-run; it is not written yet.

## Related, NOT part of this fix (decided: later)

- `claude/` is **not** being renamed to `.claude/`.
- `claude/agents/video-editor.md` points at `Claude/skills/` (capital C), and the README says `.claude/`. Three
  spellings exist; choose one when the rename decision is made.
- `src/agents/video-editor.md` lacks the Remotion block that `claude/agents/video-editor.md` has.

## Not checked

The licence terms of the skill files inside the zip; the 135 files in the zip outside the Remotion tree;
whether Claude Code would discover nested skill folders automatically (that depends on the folder name decision above).

## Rollback

Delete the new `claude/skills/remotion-best-practices/` folder. Only new files were added.
