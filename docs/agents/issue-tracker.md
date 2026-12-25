# Issue tracker: the backlog, `docs/backlog.md`

This repo keeps a small file-based backlog in `docs/backlog.md` (no GitHub Issues, no `.scratch/` files).

- **Backlog items** (`B-<number>`): real problems or small improvements found in reviews or while building that are not fixed in the current task. Each has the problem, how likely it is, the proposed fix and a status (`open`, `in progress`, `fixed`, `accepted`).
- **Feature items** (`F<number>`, first section of `docs/backlog.md`): planned feature work and follow-ups left for later (moved from the implementation plan on 25 Dec 2026). Each has what to build, where it was found, when to do it and a status (`open`, `🔄 in progress`, `done`, `moved (B-<number>)`).
- **Tasks** and their status stay in `docs/implementationplan.md`. Requirements stay in `docs/requirements.md`.
- Each task is a branch plus a pull request (CLAUDE.md §17). A task that fixes an item names it in the PR text and updates its status in `docs/backlog.md`.
- Add an item only after the owner agrees not to fix the finding now (CLAUDE.md §14.8).

Skills that would create or read issues or tickets (`to-tickets`, `triage`, `to-spec`) write to `docs/backlog.md` in this format, and only when the owner asks.
