# Known limitations

- The offline evaluator uses deterministic text matching and rubric heuristics. Equivalent phrasing can score differently, and exact-quote validation cannot prove a semantic claim.
- Benchmark labels are provisional and human review is pending. Reported offline statistics describe the mock evaluator and benchmark harness. Live Gemini performance remains unmeasured in the documented experiments. [Offline results](EXPERIMENT_RESULTS.md)
- The curated bank is finite. Difficulty changes scenario framing, and question reuse can occur after the deduplication window.
- Feedback categorization uses keyword matching to suggest themes for operator review. Feature specifications are authored manually. [Research workspace](USER_RESEARCH.md)
- Learning tasks and skill trends reflect completed written practice. A validated pre/post assessment is needed to measure learning gains.
- Configured access uses shared role accounts. Individual accounts, organization membership and distributed rate limiting require additional infrastructure. [Security and privacy](SECURITY_AND_PRIVACY.md)
- SQLite is the verified reference database. The schema supports PostgreSQL, with live integration verification pending. [Database design](DATABASE_DESIGN.md)
