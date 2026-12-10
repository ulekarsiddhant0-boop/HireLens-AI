# Security and privacy

- Local demo mode is intended for loopback use. Its browser visitor identifier scopes records but is supplied by the caller and does not authenticate an identity.
- For hosted access, set `HIRELENS_DEMO_ENABLED=false`, configure distinct candidate and operator bearer tokens of at least 24 characters, and restrict trusted hosts. Terminate HTTPS at the reverse proxy. Tokens represent shared role accounts. [Configuration variables](../.env.example)
- The API validates input, caps request size, restricts CORS and uses a per-client-address, process-local rate limit.
- The frontend holds an access token in session storage. The Gemini key remains in server-side environment configuration.
- The landing page's scoring sample processes its input in the browser tab. In the Candidate Workspace, the mock evaluator processes answers on the application server and saved answers stay in the application database. Gemini requires consent and sends the question, evaluation context and answer to Google. Provider-side handling depends on the configured account's terms.
- Evaluator prompts frame the answer as data. The service removes recognized directive-like lines, detects canaries in benchmark output, validates the output schema and checks direct quotations before presenting evidence.
- Request logs include request ID, method, status, timing and safe failure class. Analytics payloads omit answer and feedback text.
- Candidate deletion removes practice sessions, answers, tasks, ratings, experiment participation and the actor's event records. Product research uses participant codes and offers participant deletion. [Research workspace](USER_RESEARCH.md)

Use synthetic or de-identified data for demonstrations. Keep personally identifying interview or research material out of the repository and benchmark data.
