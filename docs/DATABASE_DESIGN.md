# Database design

Alembic owns schema evolution. IDs are opaque strings and time is stored in UTC. Structured context, validated output and event properties use SQLAlchemy JSON columns.

| Area | Tables and relationships |
| --- | --- |
| Practice | Interview sessions belong to a pseudonymous actor. Questions have a unique position per session, and each question has at most one answer and evaluation payload. |
| Learning | Tasks reference their source session and question. Actor and topic key are unique. Scores and skill assessments are projected from completed sessions. |
| Analytics | Events are indexed by workspace and time and by actor and event type. Session identifiers allow funnel, completion and rating joins. |
| Quality | Prompt versions preserve parent and contents. The activation row selects the current prompt by workspace. A quality run stores configuration, findings and measured attempt rows. |
| Research | Studies contain questions. Pseudonymous participants have consent state. Responses and insights carry source context and optional participant references. |
| Features | Feature proposals carry evidence references, dependencies and status history. Each specification belongs to a proposal. |
| Experiments | Experiments have control and treatment definitions. Assignments and observations have unique actor and experiment identities. |

Demo actor IDs are local browser identifiers and hosted actor IDs are role-scoped. Evaluation rubrics and benchmark cases are versioned in source. This avoids an extra copy of the reference dataset and makes a run traceable to the fixture version used.

SQLite foreign keys are enabled explicitly. PostgreSQL uses the same ORM schema and migrations through the psycopg dialect.
