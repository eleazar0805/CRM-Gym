# CRM-Gym — product principles

CRM-Gym is a private internal operations CRM. Its current README and schema define commercial activity, technical operations and support rather than public gym-member self-service. Do not infer new features from the repository name.

- Commercial flow: maintain reliable links from company/contact to lead, opportunity, quote and project. Automated follow-up tasks and project creation must be traceable and should avoid duplicate work.
- Technical flow: connect support tickets to time, materials, delivery notes and communication, so billing review can reconcile what work was done, for whom and what should be invoiced.
- Supervisory flow: expose critical issues, pending maintenance, overdue tasks and billing work in the dashboard so a responsible user can act promptly.
- Keep the system private and invite-only. Financial, commercial and operations visibility must match an owner-approved role/access matrix; do not assume everyone should see all data.
- Prefer correct status, relationships, timestamps and monetary data over new cosmetic features. Clearly distinguish synthetic demo data from live records.
- Treat new business policies (who can see pricing, who can approve billing, permissions by department/company) as decisions to confirm; source code and schema govern current behavior.

Verification references: README.md, supabase/schema.sql, package.json and the repository's verify skill.
