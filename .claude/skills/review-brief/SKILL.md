---
name: review-brief
description: Start an independent code-review subagent for the current task, giving it only the requirement, CLAUDE.md and the changed files, never the build discussion. Use before any commit, when the user says "review with a subagent", "re-review", or "run more tests", and as the review step of the task loop.
---

# Review brief

The reviewer must be unanchored, so it never sees the chat, memory or my conclusions.
Decisions that matter must already be written in `docs/requirements.md` (decision log),
not passed along in the prompt.

## Build the prompt from only these parts

1. The task row (title and "Done when") and the REQ numbers, with their acceptance
   criteria, constraints and edge cases quoted or pointed to in `docs/requirements.md`.
2. `CLAUDE.md` (the build rules).
3. The changed files: list them from `git status` and `git diff`, including untracked files.

## Ask the reviewer to check

- All acceptance criteria and edge cases are covered by code and by tests.
- The build rules are followed.
- No security issues.
- Nothing is built that the requirement doesn't ask for.
- Tests assert what they name and can't pass for the wrong reason.

## Rules for the reviewer

- Read-only on the repo: no edits, commits, installs or pushes. It may run
  `npm test`, lint, typecheck, and write throwaway tests only in the scratch directory.
- On a second pass, ask it to try to break the code with new tests (boundaries,
  sweeps against a simple model, bad provider data) and not re-confirm earlier fixes.
- Report only real findings, ranked by severity, each with file:line, a concrete failing
  input and expected vs actual result, plus a short summary of the extra tests run.

## After it reports

Summarise the findings for the user in plain language, say which you would fix and
why, and wait for approval. Do not fix or commit on your own.
