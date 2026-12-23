# Issue tracker: the backlog, `docs/backlog.md`

This repo keeps a small file-based backlog in `docs/backlog.md` (no GitHub Issues, no `.scratch/` files).

- **Backlog items** (`B-<number>`): real problems or small improvements found in reviews or while building that are not fixed in the current task. Each has the problem, how likely it is, the proposed fix and a status (`open`, `in progress`, `fixed`, `accepted`).
- **Tasks and follow-ups** (planned work) stay in `docs/implementationplan.md`. Requirements stay in `docs/requirements.md`.
- Each task is a branch plus a pull request (CLAUDE.md §17). A task that fixes an item names it in the PR text and updates its status in `docs/backlog.md`.
- Add an item only after the owner agrees not to fix the finding now (CLAUDE.md §14.8).

Skills that would create or read issues or tickets (`to-tickets`, `triage`, `to-spec`) write to `docs/backlog.md` in this format, and only when the owner asks.
