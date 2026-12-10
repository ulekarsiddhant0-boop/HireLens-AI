<img src="frontend/public/brand/hirelens-symbol.webp" width="64" height="64" alt="HireLens AI logo">

# HireLens AI

**Practice. Evaluate. Improve. Prove.**

HireLens AI is a written interview practice application with a workspace for evaluating and improving its feedback. Candidates get rubric scores, quotations checked against their answers, and learning tasks tied to observed gaps. Product operators can compare evaluator behavior, analyze practice activity, and trace product decisions to research and experiments.

| Workspace | Capabilities |
| --- | --- |
| **Candidate Workspace** | Configure role-based interviews, pause and resume practice, inspect evidence and reference answers, track skill coverage, and complete learning tasks. |
| **Product Intelligence Studio** | Version and compare prompts, run and export benchmarks, analyze activity, document research and experiments, and link findings to RICE-prioritized proposals and specifications. |

Local demo mode runs with SQLite and a deterministic evaluator, without an AI service key. Sample dashboards and activity recorded by the app are labeled separately.

## Application Preview

Screenshots show the running application using synthetic sample records or invented practice answers. Evaluation and benchmark views use the mock provider.

| Candidate overview | Answer evaluation |
| --- | --- |
| ![Candidate overview with labeled sample data](docs/screenshots/candidate-overview.png) | ![Rubric results and quoted evidence from an invented answer](docs/screenshots/evaluation.png) |

- [Landing page](docs/screenshots/landing.png)
- Candidate Workspace · [Desktop practice](docs/screenshots/practice.png) · [Mobile practice](docs/screenshots/mobile-practice.png)
- Product Intelligence Studio · [Prompt Lab](docs/screenshots/prompt-lab.png) · [Benchmarks](docs/screenshots/benchmark.png) · [Product Analytics](docs/screenshots/analytics.png) · [Roadmap](docs/screenshots/product-roadmap.png)

## Architecture

```mermaid
flowchart LR
  Browser["React and TypeScript"] --> API["FastAPI"]
  API --> Candidate["Candidate practice and learning"]
  API --> Quality["Prompt Lab and benchmarks"]
  API --> Product["Analytics, research and planning"]
  Candidate --> Evaluation["Rubric and evidence validation"]
  Quality --> Evaluation
  Evaluation --> Mock["Deterministic mock provider"]
  Evaluation --> Gemini["Gemini with consent"]
  Candidate --> Store[("SQLAlchemy database")]
  Quality --> Store
  Product --> Store
  Candidate --> Events["Analytics events"]
  Events --> Store
```

The frontend uses Vite, React Router, TanStack Query, Tailwind CSS, and Recharts. The backend uses Python, FastAPI, Pydantic, SQLAlchemy, and Alembic. SQLite is the local default, and the schema targets PostgreSQL as well. CI runs on GitHub Actions. The optional Docker Compose setup serves the frontend through Nginx. [Architecture and data flow](docs/ARCHITECTURE.md)

## AI evaluation and benchmarks

The service evaluates a written answer against anchored rubric dimensions, validates structured output, checks that supporting quotes appear in the submitted answer, and stores the prompt, model, and rubric version with the result.

Prompt comparisons run on identical inputs. The packaged dataset has 72 authored cases across two topic-disjoint splits of 36. Use development cases to iterate and held-out cases to assess the selected versions. Reports include score error, rubric agreement, repeat variance, output and evidence failures, and latency. The dataset's reference ranges are provisional and await independent human review. [Evaluation methodology](docs/EVALUATION_METHODOLOGY.md) · [Dataset card](docs/BENCHMARK_DATASET_CARD.md)

In the recorded offline comparison, V1 and V3 produced identical scores across 288 mock attempts. Mean absolute error per prompt was 20.31 on development and 25.35 on held-out cases. The scores reflect the deterministic mock rules and provisional references. [Offline experiment results](docs/EXPERIMENT_RESULTS.md)

## Run locally

Install Python 3.11 or later and Node.js 22. Clone the repository, then start the API from its root in a PowerShell terminal.

```powershell
git clone https://github.com/ulekarsiddhant0-boop/HireLens-AI.git
Set-Location HireLens-AI
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn hirelens.main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log
```

Keep the API running and start the frontend from a second terminal.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open the [application](http://127.0.0.1:5173) or [interactive API reference](http://127.0.0.1:8000/docs). On macOS and Linux, use `cp`, `.venv/bin/python`, `cd`, and `npm` in the corresponding commands.

For Docker, run `docker compose up --build` from the repository root and open the [Compose application](http://127.0.0.1:8080). Compose applies the database migration and persists SQLite in a named volume.

Configuration lives in the server-side `.env`. The [example configuration](.env.example) lists the provider, database, host, and access settings. To enable Gemini, set `HIRELENS_GEMINI_API_KEY`, restart the backend, select Gemini and give consent in the workflow. Keep `.env` out of Git.

## Testing

Run the backend checks from the repository root with the project virtual environment active. Use a local development database for the migration commands.

```sh
python -m ruff check backend
python -m ruff format --check backend
python -m pytest
python -m alembic upgrade head
python -m alembic check
```

Run the frontend checks from `frontend/`. Keep the backend virtual environment active so Playwright can start its own API and use the e2e database under `devdata/`.

```sh
npm ci
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Use `npm.cmd` and `npx.cmd` if PowerShell script execution is restricted. If needed, set `HIRELENS_TEST_PYTHON` to the full path of the backend Python interpreter. [CI workflow](.github/workflows/ci.yml)

Local verification on December 10, 2026 used Python 3.13 and Node.js 22.

| Check | Result |
| --- | --- |
| Frontend install, format, lint, type check, and build | Passed |
| Vitest | 9 passed on rerun after one Prompt Lab timeout during the initial run |
| Playwright | 6 passed in Chromium against the local app and an isolated SQLite database |
| Backend Ruff lint and format | Passed |
| Pytest | 19 passed with one upstream TestClient deprecation warning |
| Alembic and Compose | SQLite migrated to revision `0001` with no schema drift. PostgreSQL migration SQL rendered offline, and Compose configuration passed validation. |

Live Gemini calls, a running PostgreSQL instance, and Docker container startup remain outside this verification. [Historical verification](docs/FRONTEND.md)

## Documentation

- [Documentation index](docs/README.md)
- [Architecture](docs/ARCHITECTURE.md), [API](docs/API_DOCUMENTATION.md), and [database](docs/DATABASE_DESIGN.md)
- [Prompt engineering](docs/PROMPT_ENGINEERING.md), [benchmark dataset](docs/BENCHMARK_DATASET_CARD.md), and [experiment results](docs/EXPERIMENT_RESULTS.md)
- [Product specification](docs/PRODUCT_SPEC.md), [case study](docs/CASE_STUDY.md), and [roadmap](docs/PRODUCT_ROADMAP.md)

## Security, privacy, and roadmap

Run demo mode on loopback. Hosted configuration requires separate candidate and operator credentials, a trusted-host allowlist, and HTTPS at the reverse proxy. Practice answers stay in the application database when using the mock evaluator. The live Gemini workflow sends the question, evaluation context, and answer to the provider after consent. The candidate workspace provides deletion controls for practice data. [Security and privacy](docs/SECURITY_AND_PRIVACY.md)

The mock evaluator can miss paraphrases, and practice scores are intended for learning. Roadmap priorities include independent label review, a live-provider benchmark, consented usability research, and an assessment of learning outcomes. [Known limitations](docs/KNOWN_LIMITATIONS.md) · [Product roadmap](docs/PRODUCT_ROADMAP.md)
