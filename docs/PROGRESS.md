# Implementation checkpoint

## Current phase
Phase 8 local deployment and acceptance verified on 2026-11-19. The original workspace contained a separate SQLite edition. The PostgreSQL application lives in apps/api, apps/web and packages.

## Completed implementation
1. pnpm workspace, pinned package manager, lockfile, strict TypeScript, Turbo, ESLint, Prettier, shared schemas and CI.
2. PostgreSQL domain schema, two migrations, idempotent seeds, scrypt password hashes, JWT bearer access, rotating HttpOnly refresh sessions, role and resource-level guards.
3. Survey drafts, ordering, target groups, immutable published configuration, atomic submission and anonymity constraints. BullMQ scheduling, SMTP and a notification outbox.
4. Strict structured OpenAI output, reference validation, distinct response counts, separate demo mode and explicit human review.
5. Sample thresholds, canonical questions, weighted scores, date filters, group/lecturer comparisons and follow-up.
6. Issue ownership, priority, deadlines, transitions, comments, links and version-checked history.
7. Next.js pages, accessible controls, filters, CSV export, printable reports, light/dark modes and responsive layout.
8. Docker images, full-stack Compose profile, local SMTP inbox, health checks and a PostgreSQL backup command that preserves existing archives.

## Executed checks

| Command or check | Observed result |
| --- | --- |
| pnpm build | All three workspace builds succeeded. The final host run reused Turbo artifacts. |
| pnpm lint and pnpm typecheck | Both exited successfully. |
| pnpm test | Eight passed. Four exercise the PostgreSQL edition's shared rules and AI adapter, and four cover the earlier SQLite edition. |
| docker compose --profile app up --build -d --wait | Both application images built. Web, API, PostgreSQL, Redis and Mailpit reported healthy. |
| PostgreSQL migration ledger | Both initial schema and domain constraint migrations finished. Startup seed completed. |
| HTTP requests | Login, the API documentation and the health endpoint through the Next.js proxy returned 200. |
| pnpm e2e with Edge | Five passed in 24.1 seconds against the Compose deployment. |
| pnpm db:backup | Produced a custom-format archive. A separate disposable PostgreSQL 17 instance restored it with pg_restore --exit-on-error and returned two completed migrations. |

The browser journey created a course and a group, published a survey, recorded student submissions, reviewed and published a demo theme, created its issue and recorded a lecturer's status update. The director's report showed three responses from four invitations, one open issue, CSV download and printable PDF output. Routing from a published theme now carries its survey and theme into the issue form during client-side navigation.

The job and API checks covered scheduled delivery to Mailpit, reminder exclusion for completed students, deadline and duplicate rejection, identity separation in PostgreSQL, closed-survey publication, optional rating suppression below the minimum, historical decline and subsequent-survey follow-up. Access checks covered refresh rotation, logout, role-change revocation, restricted lecturer access and cross-domain issue owner permissions. Runs created uniquely named acceptance fixtures in the local demo database.

## Operational boundaries

The current checkout has no configured OpenAI key. The provider contract was exercised against a local HTTP server and the browser workflow uses the labeled demo provider. For a pilot, run the synthetic live-provider check documented in DEVELOPMENT.md, evaluate model quality, verify actual SMTP delivery and measure latency under the academy's expected load. External deployment and hosted CI for these workspace changes are unverified.

## Subsequent implementation

- Email invitation links retain the requested survey through sign-in.
- Authorized managers can inspect participation and latest email delivery for identified surveys. Anonymous surveys keep aggregate participation.
- Large surveys use bounded OpenAI requests and merge validated evidence references. The contract test covers 130 input comments, three initial requests and one merge request.
- The acceptance runner provisions an isolated Compose project, with separate credentials, volumes, mail and ports, then removes its test resources. The CI workflow invokes the same command.

## Subsequent verification

- Workspace build, lint, typecheck and all eight Node tests passed. The OpenAI HTTP contract test validated a 130-comment batch merge with complete evidence coverage. A live OpenAI call remains pending credentials and explicit provider enablement.
- The application, API, Redis, PostgreSQL and Mailpit ran together locally. The web health proxy and the OpenAPI document returned HTTP 200.
- A local authenticated check made 20 report requests, two concurrently, with 99 ms p95 latency. A new Edge browser context displayed dashboard metrics in 1,729 ms. This small local run does not establish production capacity.
- The first disposable stack failed its PostgreSQL readiness check. A fresh run migrated and seeded successfully and verified named email recipients, reminders and privacy restrictions. Its browser invitation deep link exposed a session-cache subscription issue at sign-in. Login now retains the active session query while clearing role-scoped records.
- Final `pnpm test:acceptance` with Edge exited 0. All five scenarios passed in 24.2 seconds on fresh containers. This covered the emailed survey route after login, the invite roster and its access limits, four delivered invitations and three reminders, theme review, issue resolution and closure, stale-update rejection, updated report counts, CSV and PDF. The runner removed its temporary resources. The main localhost deployment was updated separately.

## Workspace design

The sign-in page and workspace now share a new visual style. The overview groups seven measures into four cards and adds a satisfaction area chart, category score bars and collapsible filters. Mobile navigation supports dismissal with the backdrop or Escape.

### Verification

Web TypeScript, workspace lint and the production web image build passed. All five isolated Playwright acceptance scenarios passed in 28 seconds. Browser checks covered sign-in, the dashboard, dark mode, the survey builder and mobile navigation at a 390px viewport with no horizontal overflow.

## Mobile navigation scrolling

Opening the mobile sidebar locks the page scroll position. Long menus scroll independently, and closing the menu releases the page.

### Verification

Web typecheck and workspace lint passed. The production build and all six isolated Playwright acceptance scenarios passed. The regression test uses touch input in a 390 x 540 Edge viewport to check swipes on the backdrop, in the sidebar and on the page after closing.

## Local production startup

The workspace start command runs the builds for the web and API applications before launching them. The mobile navigation regression suite also exercises the overview at 503 x 873 with wheel and keyboard input.

### Verification

The previous local Next.js server on port 3100 served the older green stylesheet without the scroll lock. A wheel gesture with the drawer open moved the overview from 0 to 750 pixels. The overview regression failed against that server. After restarting through the new workspace start command, both mobile navigation tests passed against the same local address (2 passed in 5.7 seconds). Workspace lint passed.

## Browser tab icon

The Next.js app provides a scalable pulse mark matching the sidebar logo.

### Verification

The local production build started successfully. Edge loaded the login page, found its generated icon link, and fetched a 200 image/svg+xml response containing the expected logo stroke.

## PostgreSQL application architecture

NestJS feature modules own their controllers and services. The database and authentication modules provide shared dependencies through Nest DI. Controllers handle HTTP inputs and responses while services own database access and business rules. Survey and issue access scopes are shared with reporting, and the analysis worker uses the analysis module. The API retains its routes and OpenAPI operation IDs.

The React workspace composes the login form and navigation and uses focused hooks for session cache handling and theme persistence. Existing routes, page layouts, and styles are preserved.

### Verification

| Command or check | Observed result |
| --- | --- |
| `pnpm build --env-mode=loose` | All three workspace builds passed. Next.js reported that its ESLint plugin was absent from the existing configuration. |
| `pnpm typecheck --env-mode=loose` | All four Turbo tasks passed, including the shared build dependency. |
| `pnpm lint` and `git diff --check` | Both exited 0. |
| `pnpm test` | Nine tests passed with local HTTP sockets enabled. The new Nest HTTP regression checks session enforcement across five feature modules, lecturer survey scoping, and denial of invitation roster access. |
| Service method comparison | All 31 moved domain method bodies matched the original TypeScript tokens, including the survey submission transaction and report aggregation. |
| Full-stack acceptance | The Docker CLI was unavailable. Compose and browser acceptance were not run. |

## Unified Overview

Overview combines summary metrics, charts, and collapsible sections for rating changes, group and lecturer comparisons, participation, and themes. The CSV export uses the active report filters. Printing expands the report sections and restores their previous state afterward. The old Trends and Reports URLs redirect to Overview with their query string, and survey report links now point directly to Overview.

### Verification

- `pnpm build --env-mode=loose`, `pnpm typecheck --env-mode=loose`, `pnpm lint`, and `git diff --check` exited 0.
- Chromium passed a 390px browser check against the production Next.js build with synthetic API responses. Both legacy redirects preserved the survey parameter, the menu omitted Trends and Reports, CSV included both active filters, and PDF generation expanded the details and restored their on-screen state. The viewport had no horizontal page overflow.
- The full-stack journey was updated to cover the Overview redirect, collapsed details, and filtered CSV download. Docker CLI was unavailable for the Compose acceptance run.

### Local preview verification

Both PostgreSQL migrations and the demo seed completed in a temporary local database. Next.js and NestJS listened on loopback ports 3100 and 4100, and the health endpoint and Overview returned HTTP 200. An authenticated Chromium check against this stack confirmed that Overview rendered the comparison section and enabled CSV export. The Overview URL was opened in the system browser.
