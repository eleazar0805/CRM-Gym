---
name: verify
description: Verify CRM-Gym changes with reproducible builds, isolated synthetic commercial and support workflows, and authorization checks. Use before declaring a change complete.
---
# Verify CRM-Gym

Read README.md, docs/PRODUCT.md, docs/DESIGN.md, docs/SECURITY.md and relevant source files. Record the base commit and scope of changes. Work in a clean checkout/worktree; do not use production account secrets or customer data.

## Baseline checks
- Use the existing lockfile and compatible Node runtime. Run `npm ci`, `npm run lint`, `npm run build` and report each exit status.
- Run TypeScript checks with `npx --no-install tsc --noEmit` after dependencies are installed. package.json has no test script at present: do not claim a unit or integration suite exists.
- Use only a disposable local Supabase test project with synthetic fixtures, or mock the data/auth layer. Configure the two public variables described in .env.example to point to that local instance; never reuse production URLs or keys. Inspect the schema before initializing a fresh fixture database. Do not execute SQL against live services.
- Start `npm run dev` for local browser inspection (or `npm start` after a build). Check root redirect to dashboard, authentication and private pages, desktop/mobile layout, keyboard focus, loading/empty/error states.
- If local dependencies, browser or database are unavailable, record the missing checks rather than substitute production.

## Commercial and support regression checks
- Create a synthetic company/contact and a lead; confirm the first-contact task is generated correctly.
- Move a synthetic opportunity through the Kanban stages; check that a transition to won creates a correctly related project. Test repeat saves and stage changes for accidental duplicate projects.
- Create a synthetic quote and transition its status; verify follow-up task, date and duplicate handling.
- On the support ticket detail route /support/[id], check linked time entries, materials, delivery notes and communications. Reject invalid durations, quantities or missing required relationships where the schema/business rule requires it. Confirm persisted totals, status and billing review reconcile to fixture data; do not invent pricing.
- Check dashboard prioritization for critical tickets, overdue tasks, upcoming maintenance and pending billing from fixture data. Verify technologies and documents routes where affected.
- For authorization changes, verify unauthenticated, signed-in, authorized and unauthorized users; separately test role and company/record restrictions with distinct test accounts. Assert denied reads AND writes at the database/API, not merely hidden UI. Include session expiry, direct private-route navigation, invite-only account checks and unauthorized access to financial fields. Verify Storage policies if attachments are implemented; do not claim they are configured merely from storage_path.
- Check schema triggers and constraints from supabase/schema.sql in disposable fixtures only. Avoid reset/reseeding shared data. Where local Supabase tests exist, run the documented test command.
- For performance, capture repeated like-for-like baseline and candidate measurements; do not weaken authorization/tests to improve speed.

## Evidence
Report exact commands, successes/failures, relevant acceptance criteria, screenshots or measurements where available, and limitations/unrun scenarios. Do not call a check passed if not executed. Keep changes in a dedicated branch and draft PR; no deployment, production mutation or automatic merge.
