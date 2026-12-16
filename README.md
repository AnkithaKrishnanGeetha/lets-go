# Let's Go?

A mobile-first web app for leisure travellers. When a trip plan breaks (rain, a tired child, traffic), the traveller taps a reason and gets 2–3 checked alternatives: open, reachable, suitable for the group and in time for the next planned activity. No login; trips are reached through private links.

## Requirements

- Node.js 26 and npm (npm only; no yarn, pnpm or bun)

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

Copy `.env.example` to `.env.local` when variables are added (never commit it).

## Commands

| Command                                   | What it does                      |
| ----------------------------------------- | --------------------------------- |
| `npm run dev`                             | Start the dev server              |
| `npm test`                                | Run the Vitest tests once         |
| `npm run lint`                            | ESLint                            |
| `npm run typecheck`                       | TypeScript check (`tsc --noEmit`) |
| `npm run format` / `npm run format:check` | Prettier: fix / check             |
| `npm run build`                           | Production build                  |

Git hooks (Husky): pre-commit runs lint and format on changed files; pre-push runs the type check and tests. GitHub Actions runs lint, format check, type check and tests on every push.

## Folder structure

`src/app` screens and `src/app/api/v1` API routes · `src/lib/apiClient.ts` the only place the frontend calls the API · `src/server` backend logic (one folder per feature) · `src/shared` Zod schemas and types · `drizzle` migrations · `supabase` local database config. Details: `CLAUDE.md` §3.

## Documents

- [`CLAUDE.md`](CLAUDE.md): build rules for the coding agent
- [`docs/requirements.md`](docs/requirements.md): the spec
- [`docs/user-flow.md`](docs/user-flow.md): screens and flows
- [`docs/tech-stack.md`](docs/tech-stack.md): stack decisions
- [`docs/implementationplan.md`](docs/implementationplan.md): tasks and status
