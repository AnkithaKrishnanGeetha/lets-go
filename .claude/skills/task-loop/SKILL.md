---
name: task-loop
description: Run one task from docs/implementationplan.md the way this project works, from plan to approved commit. Invoked only by the user calling the skill (`/task-loop`); never start it on your own, even when the user mentions a task or asks to build something from the plan.
---

# Task loop (one task at a time)

The rules come from `docs/implementationplan.md` section 1 and `CLAUDE.md` §14 and §17.
The owner approves each gate, so stop and wait at every "STOP".

1. **Read** the task row in section 3 of `docs/implementationplan.md`, its check in
   section 3b, and the named requirement(s) in `docs/requirements.md`.
2. **Grill the user on the task, in plan mode,** before any plan exists. Enter plan
   mode first (so nothing is edited while grilling), then use the
   `mattpocock-skills:grilling` skill, based on what you read in step 1: ask about
   unclear acceptance criteria, edge cases, scope, gaps or contradictions with
   `requirements.md`, and open decisions from memory or the plan. One question at a
   time. **STOP: wait until the user says the grilling is done.** Carry the answers
   into the plan.
3. **Plan, still in plan mode.** Explore the code first. The plan lists, in plain language:
   the tests (matched to acceptance criteria and edge cases), packages to install and
   why, new names (reuse names from `src/shared/`, invent nothing without asking),
   files to create, and what is out of scope. Ask when something is unclear.
   **STOP: wait for approval.**
4. **Build** on a branch for the task (`task-N-short-name`, never on `main`). Small files with one job each, `import "server-only"` in `src/server/`
   files. If behaviour must differ from `requirements.md`, stop and propose the
   requirement change first (§14.7).
5. **Check:** `npm run check` (test, lint, typecheck, format check in one go).
   Fix failures, never weaken a test or rule. (Format is checked again by the
   pre-commit hook and CI; running it here catches problems before the review.)
   Every `src/server/` function that talks to a provider or runs the engine is
   wrapped in `traced` and logs only allow-listed fields (`CLAUDE.md` §7.8).
   **Browser check, only for tasks with a screen:** add or update Playwright specs in `e2e/` for
   the task's acceptance criteria (phone and laptop width; offline, error and loading states
   where the task has them), then run `npm run e2e` (needs `supabase start`; stop `npm run dev`
   first). It is not part of `npm run check`. Skip it for backend-only tasks. If a browser
   check cannot be automated yet, say so in the report and keep it on the hand-check list.
6. **Independent review:** use the `review-brief` skill to start the review subagent.
7. **Security review, only when the task touches security:** tokens, database access,
   API routes and input validation, secrets, provider calls, deployment, or anything
   that sends data to an AI or other outside service (`CLAUDE.md` §5, §8). Run the
   `security-review` skill on the pending changes. Skip it for pure logic tasks.
8. **Report the findings** from the review (and security review) together, in plain
   language, with what you propose to fix and why. **STOP.** Fix only what the user
   approves, then re-run the checks (and a second review if asked).
9. **Hand over:** explain the changed files in plain language and say what was
   verified. Do not mark the task ✅ in the plan until the user approves.
10. **Commit, push and pull request only on explicit approval, each time.** Commit on
    the task branch, message format `task N: short description (REQ-x.y)`, ending with
    the attribution line from the session. Push the branch and open a pull request
    with `gh pr create` (summary, checks run, review and security-review findings,
    known limits). The owner reviews and merges; never push to `main` and never merge.
    Never use `--no-verify`. One approval does not cover the next commit, push or PR.
