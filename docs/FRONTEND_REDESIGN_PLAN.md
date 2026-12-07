# Frontend redesign plan

The baseline is commit `ade99b2` on the original HireLens AI repository. The V1 interface uses a single navigation rail for two different jobs, equal visual weight for dashboard widgets, and a static landing preview. Those are design observations to validate through tasks and usability sessions.

| Phase | Work and acceptance |
| --- | --- |
| A · Identity | Preserve the supplied JPEG, derive crops, apply navy and blue semantic tokens, and persist system-aware theme choices. |
| B · Public product | Show how an answer becomes evidence and an action. Provide a labeled browser-local demo, chapter-based walkthrough, and useful deep links. |
| C · Candidate | Make the next practice action prominent. Preserve interview configuration, saved sessions, evidence details, skill history and roadmap progress. |
| D · Studio | Provide workspace switching and keyboard navigation. Organize prompt work, benchmarks and product records around the relevant evidence. |
| E · Refinement | Inspect the composed interface on desktop and mobile, then check keyboard flow, contrast, reduced motion and narrow layouts. |
| F · Verification | Execute the existing and new checks, capture real screenshots, document measured results and publish to the original GitHub repository. |

Git work takes place on `feat/premium-ui-v2`. The baseline archive and local test data stay outside the committed source. Merge only after successful checks and verification that remote `main` has not diverged.

The V2 scope is the React frontend. Existing API paths, FastAPI, persistence, authorization, provider settings, and analytics events remain the source of truth.

## Local verification

- The production build, TypeScript, ESLint, and Prettier checks passed. Vite reported approximately 129 kB gzip for the entry and landing JavaScript chunks combined.
- All 9 Vitest tests and 19 backend tests passed. Ruff passed and Alembic found no schema differences after migration.
- All six Chromium workflows passed, including the browser-local demo, interview and learning flows, mobile navigation, theme persistence, keyboard workspace switching, prompt comparisons, benchmark exports, and research-linked product records.
- Across seven sampled Chromium views, axe found zero WCAG 2 and 2.1 A/AA violations. The pages fit their 320, 390, and 1440 CSS pixel viewports without horizontal overflow.
- Playwright used the production preview with the local FastAPI server and a separate SQLite database. This bypassed a Windows filesystem restriction in Vite's development dependency optimizer.
- Seven screenshots show the current landing page and the tested workflows. [Portfolio walkthrough](../README.md#portfolio-walkthrough)
