# Known limitations

- The offline evaluator uses deterministic text matching and rubric heuristics. Equivalent phrasing can score differently, and exact-quote validation cannot prove a semantic claim.
- Benchmark labels are provisional and human review is pending. Reported offline statistics describe the harness. Live Gemini performance has no verified result here.
- The curated bank is finite. Difficulty changes scenario framing, and question reuse can occur after the deduplication window.
- Qualitative feedback categorization proposes themes for operator review. Operators should inspect the source before treating a theme as evidence.
- Feedback categorization runs locally using keyword matching. Feature specifications are authored manually. Gemini-assisted research summarization and PRD drafting are future options.
- Learning tasks and skill trends reflect completed written practice. A validated pre/post assessment is needed to measure learning gains.
- Configured access uses separate role tokens and shared role accounts. Individual hosted accounts, organization membership, and a distributed limiter require additional infrastructure.
- The reference database is SQLite. PostgreSQL is supported by the SQLAlchemy dialect and schema types, with a live PostgreSQL integration run pending in this environment.
- The application ships a Compose configuration. It parsed successfully, but the local Docker daemon was unavailable for a container run.
- The production build succeeds with a JavaScript chunk-size warning. Route-level code splitting is a future performance improvement.
