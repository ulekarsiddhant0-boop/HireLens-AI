# Security and privacy

- Local demo mode is for loopback use. Hosted mode requires separate candidate and operator bearer credentials, a trusted-host allowlist and HTTPS at the reverse proxy.
- The application validates input, caps request size, rate-limits API requests per client address and restricts CORS. The process-local limiter is appropriate for a single local service.
- The browser holds an access token in session storage. The provider key remains server-side in environment configuration. Use `.env.example` to see variable names.
- Candidate responses stay in the application database in mock mode. Gemini mode requires consent and sends the question, evaluation context and answer to Google. Provider-side handling depends on the terms for the configured account.
- Evaluator prompts frame the answer as data. The service removes recognized directive-like lines, detects canaries in benchmark output, validates the output schema and checks direct quotations before presenting evidence.
- Request logs include request ID, method, status, timing and safe failure class. Analytics payloads omit answer and feedback text.
- Candidate deletion removes practice sessions, answers, tasks, ratings and the actor's event records. Product research uses participant codes and offers participant deletion.

Use synthetic or de-identified data for demonstrations. Keep personally identifying interview or research material out of the repository and benchmark data.
