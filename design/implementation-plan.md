# Clearlist implementation plan

The release target is the [product spec](plan.md) running at a public HTTPS URL. Use the mockup as a design reference. The [implementation guardrails](plan.md#implementation-guardrails) apply throughout.

## Starting point

| Area | Keep | Change |
| --- | --- | --- |
| Account screens | AuthScreen tabs, password visibility, inline errors | Remove demo credentials and prototype copy. Connect the forms to server sessions. |
| Workspace | Sidebar, mobile drawer, first-list form, inline editing, completed section, counts, confirmation dialogs and Sonner feedback | Make writes asynchronous and distinguish an empty workspace from loading or failure. |
| Navigation | Selected list in `?list=` and fallback to the first available list | Resolve selection against the signed-in user's server results. Handle deleted and inaccessible lists identically. |
| Data | The behavior described by the auth and todoStore tests | Replace App.tsx's in-memory AppDatabase, localStorage snapshot, browser password hashing and client ownership checks. |
| Delivery | Vite build and TypeScript checks | Add the API, database migrations, repeatable setup, integration tests and live deployment. |

## Architecture and scope

Use one repository and one deployable Fastify service. Serve JSON under `/api` and the built React app from the same origin. During development, proxy `/api` from Vite at `http://localhost:4003` to Fastify at `http://localhost:3003`. Keep the current frontend in `src/`, server logic in `server/` and schema and migrations in `prisma/`. Share only public request and response types and validation rules.

PostgreSQL is the source of truth. Load list summaries and counts together, then fetch items for the selected list. Refresh affected data after writes, on window focus and on a fresh login. A change on one device should appear on another after refresh. Live collaboration, offline sync and extra task features are outside this release.

Start with an empty database and no public demo login. Build directly against the new API without shims, compatibility wrappers, local fallbacks or prototype imports. Remove obsolete and duplicate code as each change exposes it. Keep process wording and explanatory commentary out of source and tests.

## Implementation sequence

### 1. Establish a reproducible foundation

- Verify availability and compatibility of the specified versions before installing. Pin React and React DOM 19.3.1, TypeScript 7.0.2, Tailwind and its Vite plugin 4.3.5, Prisma CLI and client 7.10.0, and pnpm 12.20.0. Use Fastify 5, PostgreSQL 18+ and Sonner. Record a compatible Node version and commit the lockfile. Flag any unavailable pin before substituting it.
- Add environment validation, a placeholder-only environment example, a local PostgreSQL setup and scripts for development, type checking, tests, build and production startup. Define Prisma scripts in the root `package.json`, including `db:generate` and developer-only `db:migrate`.
- Define users, sessions, lists and items together in `prisma/schema.prisma`, using the relationships and constraints below. This file is the only place to change the schema.
- **Stop immediately after editing the schema.** Hand control to the developer to generate and apply the migration. Wait for confirmation before any further work. Repeat this handoff for every later schema edit. The assistant must never handwrite migrations, run `db push` or run `db:migrate`.
- After confirmation, the assistant may run `db:generate`. Add a database connectivity health check and ensure API errors never fall through to the frontend HTML.

**Exit check** — After the developer migrates an empty database, a clean checkout can start both development processes and serve the production build.

### 2. Make account access work end to end

- Store a user ID, display identifier, unique normalized identifier, password hash and creation time. Retain the mockup's single email-or-username field and case-insensitive matching. Handle duplicate submissions using the database uniqueness constraint.
- Pin `argon2@0.45.2` and follow the [password hashing requirements](plan.md#password-hashing). Remove browser-side PBKDF2 and store the encoded Argon2id hash in `passwordHash` only.
- Store a digest of each random session token with its user and expiry. Allow independent sessions on multiple devices. Retain the prototype's seven-day lifetime unless changed.
- Implement sign-up, login, session lookup and logout. Issue an HttpOnly, SameSite cookie with Secure enabled in production. Check request origin on writes, rate-limit authentication attempts and exclude credentials and tokens from logs.
- Connect AuthScreen and the application startup guard. Show field errors for missing input, a duplicate-account message and a neutral incorrect-credentials message. Distinguish a failed network request from a signed-out session.
- On logout revoke the current session. On logout or expiry, clear private UI state, dialogs and selected URL, discard stale requests and return to login. Never render a previous account's data during startup or account changes.

**Exit check** — Sign-up opens an empty workspace. Refresh preserves access. Logout and expiry block private requests. A second browser can log into the same account independently.

### 3. Deliver persistent lists

- Model lists with an owner foreign key, name and timestamps. Model items with a list foreign key, text, done flag and timestamps. Derive item ownership through the parent list. Index lists by owner and items by list. Cascade list deletion to its items.
- Return only the session user's summaries, including zero counts. Keep creation order stable. Support create, rename and confirmed delete. Trim names and reject blank values on the server.
- Connect both creation forms, select newly created lists, and close the mobile drawer after success. After deleting the active list, select the next available list or restore the first-list form.
- Scope every read and write by the authenticated user in the database operation. Reject client-supplied ownership fields. Return the same missing-resource response for absent and foreign records.

**Exit check** — Two accounts can use identical list names independently. Editing a URL or submitting another user's list ID cannot disclose, rename or delete that list. Canceling deletion leaves it intact.

### 4. Deliver persistent items and reliable feedback

- Implement item reads, creation, text edits, completion changes and deletion. Validate the parent owner on every operation, including item requests made directly by ID. Reject blank text. Send the intended done value so retrying a completion update cannot reverse it.
- Keep open items first and completed items struck through below, with stable creation order within each group. Refresh sidebar counts, workspace totals and deletion confirmation details after changes.
- Replace synchronous form callbacks with awaited operations. Prevent duplicate submissions, preserve drafts on failure, show success only after confirmation and offer retry for failed reads. Ignore late responses after list switches.
- Verify that no prototype storage, crypto, demo seed or client database types remain. Cover relevant behavior in tests of the new implementation.

**Exit check** — Adding, editing, completing, reopening and deleting items survives reload and agrees across browsers. Restarting the server preserves the data. Failed writes leave the interface recoverable.

### 5. Verify and release

- Benchmark Argon2id hashing and verification on the deployment server. Check latency and memory use under concurrent sign-ins.
- Run API integration tests against an isolated PostgreSQL database. Cover anonymous access, duplicate sign-up, invalid credentials, expired and revoked sessions, counts, cascade deletion and ownership for every endpoint.
- Run browser tests at phone, tablet and desktop sizes. Cover fresh sign-up through first completion, mobile drawer navigation, long names, keyboard editing, dialog focus and cancellation, failed saves and slow list switches.
- Replace the npm prototype README with tested pnpm instructions covering prerequisites, environment, database setup, migration, development, tests, production build and startup. Verify from a fresh checkout.
- Deploy Fastify and managed PostgreSQL 18+ with HTTPS, environment secrets, backups and health checks. The developer applies release migrations before the application rollout. Record the live URL and how to roll back the application safely.

## Live acceptance checklist

Run these checks on the deployed URL using disposable test accounts. Record the URL, build revision and outcomes. A failing check blocks release.

- [ ] Signed-out page loads and deep links show login without private content. Private API calls require a session.
- [ ] Missing fields, duplicate registration and wrong credentials produce clear errors. Sign-up, refresh, logout, login and session expiry work.
- [ ] A first-time user can create a list and check off an item without instructions on phone, tablet and desktop.
- [ ] Create and rename multiple lists. Cancel deletion, then confirm it. Verify the last deletion restores the empty state.
- [ ] Add, edit, complete, reopen and delete items. Verify completed styling and every list's open count, including zero.
- [ ] Sign into the same account in a second browser. Verify saved changes in both directions after refresh.
- [ ] With a second account, try foreign list and item IDs in URLs and API reads and writes, including adding to a foreign list. Confirm no data is exposed and the original account's records remain unchanged.
