Build a simple to-do list web app with user accounts.
The product is deliberately simple. Should be focused and well-built, not on how many features it has.

### Functional requirements:

All items below are required. A feature that exists in code but does not work on the live URL counts as missing:

# Authentication
A new user can sign up with an email (or username) and password.
A registered user can log in and log out.
The session persists across page refreshes until the user logs out or it expires.
Signed-out visitors cannot see or reach any list data; they are sent to the login page.
Login and sign-up show clear errors for wrong credentials, duplicate accounts and empty fields.

### Superadmin bootstrap

- Before accepting requests, read `SUPERADMIN_USERNAME` and `SUPERADMIN_PASSWORD` from the server environment loaded from the root `.env`.
- If both are empty, skip setup. Reject incomplete credentials and collisions with regular accounts.
- Create the configured account once per normalized username using the standard password hash. Preserve its stored password on subsequent starts, even when the environment password changes.
- Public registration always creates regular accounts. Superadmins sign in through the normal login flow and retain the same list ownership restrictions.

### Password hashing

- Pin `argon2` to exactly `0.45.2`. Hash and verify passwords exclusively on the Fastify server using Argon2id.
- Use 64 MiB of memory (`memoryCost: 65536` KiB), 3 iterations (`timeCost: 3`), parallelism of 1 and a 32-byte hash.
- Let the library generate a fresh random salt for each hash. Store the full encoded hash, including the salt and parameters, in a single PostgreSQL `passwordHash` field. Do not add a separate salt column.
- Remove the prototype's browser-side PBKDF2 implementation. Benchmark hashing and verification on the deployment server before release.

# Lists:
A logged-in user can create a new list with a name.
The user can rename a list.
The user can delete a list, with a confirmation step.
The user sees all of their own lists, and only their own.

# Items:
The user can add an item to a list.
The user can edit an item's text.
The user can mark an item as done, and mark it as not done again.
Done items are visibly different from open items (for example, struck through or moved to the bottom).
The user can delete an item.
Each list shows how many items are open.
# Data:
All lists and items are stored on the server, not only in the browser.
A user who logs in from a different browser or device sees the same lists and items.
One user can never read or change another user's data, including by editing URLs or API requests.

# Deployment and technical requirements:
Stack: React 19.3.1, TypeScript 7.0.2, TailWind 4.3.5, Sonner toasts, Fastify 5, PostgreSQL 18+, Prisma v7.10.0, pnpm 12.20.0, plus other current, stable dependencies. Keep it simple.

- Local development uses port `3003` for the Fastify API and port `4003` for the Vite frontend. Vite proxies `/api` to Fastify.
- Responsive: the app is usable on a phone screen, tablet, and a desktop browser.
- Usability: a first-time user can sign up, create a list and tick off an item without instructions.
- Reproducible: another developer can run the app locally by following the README.

## Implementation guardrails

**G1 — Clean target only.** Build directly for the target app. No shims, compatibility wrappers, legacy fallbacks or prototype data imports. Nothing from the prototype needs backward compatibility.

**G2 — Schema ownership.** All database schema changes go through `schema.prisma` only. Include Prisma scripts in the root `package.json`, including `db:generate` and `db:migrate`. The assistant may run `db:generate`. The assistant must never handwrite migrations, run `db push` or run `db:migrate`. The developer owns migration generation and application.

**Immediately after any schema edit, the assistant must stop and hand control to the developer for migration.** Wait for the developer to confirm completion before continuing, including before running `db:generate`.

**G3 — Dead-code removal.** As part of each change, remove dead, stale, redundant and duplicate code introduced or exposed by that change.

**G5 — Product-code hygiene.** Keep phase names, guardrail IDs, design-document paths, requirement labels, bug numbers and similar process wording out of source, tests and product comments. Do not add essays, explanatory text or explanatory comments to code.
