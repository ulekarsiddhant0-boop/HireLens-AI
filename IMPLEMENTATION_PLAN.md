# HireLens AI implementation plan

## MVP and acceptance

The first vertical slice starts a role-specific written interview, saves answers, evaluates each answer against a versioned rubric, and creates a learning plan from observed gaps. A clean installation must complete that workflow using SQLite and the mock provider with no API key.

Product Intelligence must compare identical inputs across prompt versions, execute a reproducible benchmark, derive metrics from recorded events, and connect research findings to a prioritized feature and its Markdown specification. Demo data must be labeled, and test results must come from actual executions.

## Architecture decisions

- Use a React and TypeScript client and a modular FastAPI service organized around candidate practice, AI quality, and product operations.
- Manage the SQLAlchemy schema with Alembic and keep column types compatible with SQLite and PostgreSQL.
- Use curated questions and a deterministic mock evaluator for offline use. Send answers to Gemini only with explicit consent and server-side configuration.
- Store candidate and product activity separately from synthetic samples. Treat benchmark labels as provisional references created for development.
- Scope candidate records to an anonymous browser identifier in local demo mode or to the authenticated actor in a configured deployment. Require operator authorization for product routes outside local demo mode.
- Treat score and evidence validation as server-side responsibilities. Persist the identity of the prompt, model and rubric with evaluation results.

## Development checklist

- [x] Inspect the workspace, local runtime and GitHub connection.
- [x] Define the vertical slice, data architecture and validation criteria.
- [x] Implement service configuration, database migration and candidate workflows.
- [x] Implement prompt lab, benchmark cases, experiment runner and result export.
- [x] Implement analytics, research, feedback, experiments, prioritization, specifications and reporting.
- [x] Integrate the responsive candidate and product workspaces with the API.
- [x] Execute test suites, capture screens, and document actual results and limitations.

Release the verified snapshot to GitHub and confirm that the remote branch points to the local commit.
