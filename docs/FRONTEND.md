# Frontend

The React application has a public product page and two workspaces. Candidate Workspace emphasizes the next practice action and keeps prior answers, rubric evidence and learning tasks within reach. Product Intelligence Studio groups evaluator quality tools and product records around their supporting evidence. Both use the same API contracts and event definitions. [Architecture](ARCHITECTURE.md) · [API reference](API_DOCUMENTATION.md)

| Surface | Routes |
| --- | --- |
| Public product page | `/`, including an illustrative, browser-only scoring sample and links to workspace pages |
| Candidate Workspace | `/overview`, `/practice`, `/practice/:sessionId`, `/evaluations`, `/skills`, `/learning`, `/progress` |
| Product Intelligence Studio | `/prompts`, `/benchmarks`, `/experiments`, `/analytics`, `/research`, `/roadmap`, `/feedback`, `/reports` |
| Shared settings | `/settings` |

The shell switches workspace navigation by route and offers a keyboard command palette and a compact menu on narrow screens. The original logo and production crops are in the brand directory. Shared semantic color tokens support light and dark appearances. The browser persists an explicit theme preference and follows the system appearance by default. Reduced-motion CSS applies to transitions and animations. [Routes](../frontend/src/app.tsx) · [Brand assets](../frontend/public/brand/) · [Shared styles](../frontend/src/styles.css)

## Historical verification

The baseline implementation (`ade99b2`) recorded 8 Vitest, 19 pytest and 4 Chromium tests passing. Ruff, Prettier, ESLint, TypeScript and the Vite build passed. Vite emitted a chunk-size warning. The initial verification applied and checked the SQLite migration, rendered PostgreSQL migration SQL and parsed the Compose configuration. Docker container execution and a live PostgreSQL connection remained pending.

The frontend redesign (`11e0175`) recorded 9 Vitest, 19 pytest and 6 Chromium tests passing. Ruff, Prettier, ESLint, TypeScript, the production build and the Alembic schema comparison passed. Vite reported approximately 129 kB gzip for the entry and landing JavaScript chunks combined. The browser tests used the production preview, a local FastAPI service and a separate SQLite database. The workflows covered browser-only scoring, written practice and learning tasks, mobile navigation, theme persistence, keyboard workspace switching, prompt comparisons, benchmark exports and research-linked product records.

The redesign also recorded zero axe violations for WCAG 2 and 2.1 A/AA rules in seven sampled Chromium views. The sampled views fit 320, 390 and 1440 CSS pixel viewports without horizontal overflow. These results describe the views and automated rules sampled at that revision. [Latest verification and application preview](../README.md)
