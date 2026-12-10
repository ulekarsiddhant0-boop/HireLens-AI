# API documentation

Run the backend and open `http://127.0.0.1:8000/docs` for interactive OpenAPI. The same service provides the schema at `/openapi.json`. The frontend uses a same-origin `/api` proxy. [Local setup](../README.md)

| Prefix | Operations |
| --- | --- |
| `/api/health`, `/api/config` | Service readiness and public provider availability |
| `/api/candidate` | Options, onboarding, sessions, answer submission, abandon/resume, feedback, overview, roadmap generation and progress, and data deletion |
| `/api/quality/prompts` | Catalog, version creation, activation, side-by-side comparison and run history |
| `/api/quality/benchmarks` | Case inspection, run creation, run history, result detail and CSV/JSON export |
| `/api/product` | Analytics, research, survey observations, feedback, feature proposals, specifications, experiments, reports and exports |

Send `X-HireLens-Visitor` with a random UUID for local demo requests. The browser maintains this ID automatically. Requests without the header use a shared local demo actor. Configured access uses `Authorization: Bearer <token>`. AI quality and product administration require the operator credential. A candidate credential can access the assignment and observation endpoints for a running candidate-facing experiment.

Creating a Gemini practice session requires `provider_consent: true`. A Gemini prompt comparison or benchmark run requires `allow_external: true`.

Successful creates generally return 201, action responses return 200 or 204, and errors supply a human-readable `detail`. Field validation includes safe locations and error types. The `X-Request-ID` response header correlates a request to service logs.

Recorded workspace activity uses `scope=live`. Where available, `scope=demo` returns labeled synthetic fixtures. Provider choice is separate from scope.
