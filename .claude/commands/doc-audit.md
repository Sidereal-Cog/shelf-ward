---
description: Evaluate if anything needs to be added to documentation or the .claude directory
---

Audit the project for documentation gaps. Compare the current state of the codebase against what's documented in `README.md`, `.claude/CLAUDE.md`, `.claude/BRAND_GUIDELINES.md`, and any files in `.claude/commands/`.

Steps:

1. Read `README.md`, `.claude/CLAUDE.md`, and `.claude/BRAND_GUIDELINES.md` in full.
2. List all files in `.claude/commands/`.
3. Run `git log --oneline main..HEAD` to see commits on this branch, and `git diff main --stat` for a file-level summary of what changed.
4. Read the changed source files that are most likely to affect documented patterns (architecture, key files table, coding rules, build commands, brand).
5. Identify gaps — things that exist in the code but are missing or outdated in the docs. Focus on:
   - New source files or entry points not listed in the architecture diagram or key files table
   - New `npm run` scripts not listed under Build & Dev Commands
   - New DOM selectors, storage keys, or author ID formats not described in the overview
   - New coding conventions introduced in recent code that aren't captured in Coding Rules
   - New `.claude/commands/` slots that would be useful (e.g., a command exists as a skill but not as a command file)
   - Brand color usage or new CSS tokens not reflected in the brand guidelines
   - README sections that are stale, missing features, or inconsistent with the current codebase
6. For each gap found, quote the relevant existing doc section and describe exactly what to add or change.
7. If nothing is missing, say so explicitly.
8. Apply all changes — update `README.md`, `.claude/CLAUDE.md`, `.claude/BRAND_GUIDELINES.md`, and create/edit command files as needed. Do not wait for a second confirmation before editing.
