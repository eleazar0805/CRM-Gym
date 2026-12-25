# CRM-Gym — design principles

The current private layout uses a sidebar/topbar, a dashboard, CRUD screens and a Kanban pipeline. Keep interaction patterns coherent; inspect existing components before adding new visual systems.

- Prioritize compact, readable business information: current status, priority, responsible person, due date and next action.
- Make editable and read-only information visibly different. Preserve context when moving from company to opportunity, ticket detail, time, materials, delivery note and billing review.
- Keep status labels, terminology, date/time and money formatting consistent with the existing Spanish interface and domain constraints. Do not display unapproved prices to unauthorized users.
- Make destructive actions explicit, show honest failure/success states, and preserve data on failed saves.
- Provide accessible keyboard interaction, focus visibility, labels, contrast and mobile navigation; Kanban interactions should not rely on color alone.
- Verify with synthetic records in an isolated preview. Do not create real leads, projects, tickets, invoices or accounts to validate visuals.
