# CRM-Gym engineering guidance

Read README.md and relevant source. Follow [product](docs/PRODUCT.md), [design](docs/DESIGN.md) and [security](docs/SECURITY.md) principles for changes. Use [.claude/skills/verify/SKILL.md](.claude/skills/verify/SKILL.md) as the reproducible verification procedure.

Prefer small coherent fixes against acceptance criteria; protect relationships, private records, access boundaries and billing integrity. Never use live credentials/data to test. Record actual commands/results and checks not executed. Work in a dedicated branch/draft PR; do not modify main, merge, deploy or change production access/database settings automatically.
