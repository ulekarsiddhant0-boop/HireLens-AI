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

FastAPI applies validation, authentication, body limits and rate limits before domain work. Candidate answer evaluation performs the provider call outside the answer write, then uses a session revision and question uniqueness to keep saved data consistent when multiple requests overlap. Product writes and corresponding events commit in the same database transaction where applicable.

The provider returns structured dimension judgments. The application validates the response, checks exact evidence against the submitted answer, recomputes the score and stores the versions with the result.
