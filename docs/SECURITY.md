# CRM-Gym — security boundaries and verification

This is a working security checklist, not a certification of a deployment. Follow the README's requirement to validate production role policies before onboarding real data. Only test with disposable local fixtures and synthetic accounts.

| Boundary | Expected verification |
|---|---|
| Login / session / invite-only access | Confirm an actual validated session, expired or missing session rejection, private route protection and disabled public registration in the intended environment. A redirect or cookie presence alone is not authorization. |
| Database / Data API | Verify RLS and appropriate grants on every exposed table; test authorized and unauthorized SELECT, INSERT, UPDATE and DELETE using distinct fixture identities. Establish an owner-approved role and record-access matrix before tightening policies, including profile changes and financial data. |
| Commercial and technical records | Ensure users see only data needed for their role; protect pricing, customer contacts, technical notes and billing review. Hidden navigation is not a data-access control. |
| SQL functions and automation | Review privileges, foreign-key integrity, validated inputs, idempotency and expected side effects of triggers and functions. Use least privilege; verify only in disposable databases. |
| Documents / Storage | Do not assume storage_path implies secure uploads. Define and test storage/bucket authorization before enabling attachments. |
| Configuration / deployment | Use the public client key only where intended; never commit, log or expose privileged keys. Keep production credentials and customer records out of tests, PRs and logs. Verify backups and rollback before any future approved migration. |

If a security concern is discovered, record the evidence and impact privately, avoid public disclosure of sensitive details, and propose a scoped change with regression tests. No production authorization or data changes without explicit approval.
