# Architecture

```mermaid
flowchart LR
    Browser["React workspace"] --> API["FastAPI routes"]
    API --> Candidate["Practice and learning"]
    API --> Quality["Prompt Lab and benchmarks"]
    API --> Product["Product Intelligence"]
    Candidate --> Eval["Versioned rubric and evidence checks"]
    Quality --> Eval
    Eval --> Mock["Deterministic mock"]
    Eval --> Gemini["Gemini · explicit consent"]
    Candidate --> Events["Event log"]
    Product --> Events
    Candidate --> Database[("SQLAlchemy · SQLite / PostgreSQL")]
    Events --> Database
    Quality --> Database
    Product --> Database
    Alembic["Alembic migrations"] --> Database
```

The browser uses TanStack Query for server-state fetching and React Router for navigation. Vite proxies API calls during development. Nginx serves the static build and proxies the same API paths in Compose.

## Services and data boundaries

- Candidate Workspace starts role-specific sessions using curated questions, stores answers and projects skill history and tasks from completed practice. The packaged mock evaluator and SQLite support this workflow without a provider key.
- AI quality tools compare the same inputs across pinned prompt versions, persist run inputs and attempts, and export results. Packaged labels are provisional development references.
- Product Intelligence Studio derives metrics from event records and connects research, feedback and quality findings to feature proposals and their Markdown specifications.

FastAPI applies validation, authorization, body limits and rate limits. Candidate answer evaluation performs the provider call outside the answer write, then uses a session revision and question uniqueness to keep saved data consistent when multiple requests overlap. Product writes and corresponding events commit in the same database transaction where applicable.

The provider returns structured dimension judgments. The application validates the response, checks exact evidence against the submitted answer, recomputes the score and stores the versions with the result.

Recorded candidate and product activity is separate from synthetic examples. Local demo requests are scoped to the browser visitor ID. Configured deployments use a role-scoped actor and require operator access for AI quality tools and product administration. Gemini calls require configured server credentials and workflow consent. [Security and privacy](SECURITY_AND_PRIVACY.md)

Alembic manages the SQLAlchemy schema. Column types support SQLite and PostgreSQL. The Compose configuration uses SQLite in a persistent volume. [Database design](DATABASE_DESIGN.md)
