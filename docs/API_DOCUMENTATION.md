# API documentation

Run the backend and open `http://127.0.0.1:8000/docs` for interactive OpenAPI. JSON is at `/openapi.json`. The frontend uses a same-origin `/api` proxy.

| Prefix | Operations |
| --- | --- |
| `/api/health`, `/api/config` | Service readiness and public provider availability |
| `/api/candidate` | Options, onboarding, session create/list/detail, answer submission, abandon/resume, feedback, overview, task updates and data deletion |
| `/api/quality/prompts` | Catalog, version creation, activation, side-by-side comparison and run history |
| `/api/quality/benchmarks` | Case inspection, run creation, run history, result detail and CSV/JSON export |
| `/api/product` | Analytics, research, survey observations, feedback, feature proposals, specifications, experiments and report exports |

Send `X-HireLens-Visitor` with a random UUID for local demo requests. The browser maintains this ID automatically. Hosted mode uses `Authorization: Bearer <token>`. Product operations require the operator credential. Live AI use additionally requires an explicit consent field on calls that can send data to Gemini.

Successful creates generally return 201, action responses return 200 or 204, and errors supply a human-readable `detail`. Field validation includes safe locations and error types. The `X-Request-ID` response header correlates a request to service logs.

Recorded workspace activity uses `scope=live`. Where available, `scope=demo` returns labeled synthetic fixtures. Provider choice is separate from scope.
