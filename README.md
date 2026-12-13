# Clearlist

Clearlist uses React, Vite, Fastify and PostgreSQL. Accounts, seven-day sessions, lists and items persist in PostgreSQL. Sign in on another device to access the same lists. Refocusing the workspace refreshes saved changes.

## Local setup

Use Node.js 26, pnpm 12.20.0 and PostgreSQL 18 or later.

1. Run `pnpm install --frozen-lockfile`.
2. Create an empty development database and a role that can run Prisma development migrations, including creating a shadow database. For a local PostgreSQL installation, an administrator can run `createuser -U postgres --createdb --pwprompt clearlist` and `createdb -U postgres --owner=clearlist clearlist`.
3. If you have no `.env`, copy `.env.example` to `.env`. Set `DATABASE_URL` to your development database URL. Percent-encode special characters in the password.
4. The developer runs `pnpm db:migrate` to apply the committed migrations.
5. Run `pnpm db:generate` to generate the client.
6. Run `pnpm dev` to start both processes. Open [Clearlist](http://localhost:4003). Vite forwards `/api` to Fastify on port 3003.

Use `pnpm dev:web` and `pnpm dev:api` to start each process separately. [Health](http://127.0.0.1:3003/api/health) returns 200 when PostgreSQL answers and 503 when unavailable.

## Superadmin setup

Before starting the API, set `SUPERADMIN_USERNAME` and `SUPERADMIN_PASSWORD` in the root `.env`. Use an unused username and a strong, unique password. The server creates the account before accepting requests. Sign in using the normal login form.

After the first successful start, remove both values from `.env`. The account persists. Changing the configured password for the same username does not reset it. A different unused username creates another superadmin. Leaving both settings empty skips setup. Incomplete credentials or a conflict with a regular account stop startup.

## Checks and deployment

- `pnpm test` runs the automated tests.
- `pnpm test:auth` exercises authentication and superadmin setup using temporary accounts in the migrated development database.
- `pnpm test:lists` checks list and item persistence, ownership, completion, counts and cascading deletion using two temporary accounts in the migrated development database.
- `pnpm typecheck` checks the frontend and server.
- `pnpm db:validate` checks the schema. Use `pnpm db:status` for migration status and `pnpm db:studio` for local data inspection.
- `pnpm build` type-checks and builds the frontend. Keep the server TypeScript files and production dependencies alongside `dist/`.
- The developer applies committed migrations with `pnpm db:deploy` against the deployment database. Run `pnpm start` behind an HTTPS reverse proxy that preserves the public Host header. Production cookies require HTTPS.
