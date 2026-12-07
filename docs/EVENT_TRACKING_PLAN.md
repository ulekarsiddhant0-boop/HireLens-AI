# Product event tracking plan

Candidate events are recorded by the backend alongside the actions they represent. The event record contains an opaque actor identifier, workspace, UTC timestamp, event name, optional session ID and a small structured payload. Product analytics use these records for conversion, adoption, reporting and experimental observations. Candidate answers and feedback comments are stored in their corresponding domain tables and kept out of the analytics payload.

| Event | Trigger | Payload in addition to event envelope |
| --- | --- | --- |
| `onboarding_completed` | The candidate completes onboarding. | None. |
| `interview_started` | A practice session is created. | Category and provider. |
| `repeat_session_started` | A candidate with prior practice creates another session. | None. |
| `question_answered` | A written answer and valid evaluation are saved. | Question position. |
| `interview_abandoned` | The candidate leaves a running session using the abandon action. | None. |
| `interview_resumed` | The candidate resumes an abandoned session. | None. |
| `interview_completed` | The final required answer and evaluation are saved. | None. |
| `evaluation_requested` | The backend begins processing an answer. | Provider. |
| `evaluation_succeeded` | The answer evaluation passed validation and was saved. | Provider, latency and estimated cost when available. |
| `evaluation_failed` | The provider or evaluation validation fails. | General failure category and provider. |
| `feedback_viewed` | A saved evaluation is opened for the first time. | Question position. |
| `feedback_rated` | The candidate records or updates feedback for a completed session. | Rating and whether feedback was actionable. |
| `roadmap_generated` | The candidate requests a learning roadmap. | Total task count and newly created task count. |
| `roadmap_task_completed` | A candidate checks off a learning task. | Task ID. |
| `roadmap_task_reopened` | A candidate reopens a completed task. | Task ID. |
| `experiment_variant_assigned` | An eligible actor joins a running live experiment. | Experiment ID and assigned variant. |
| `experiment_observed` | A binary primary or guardrail outcome is recorded. | Experiment ID, variant key, metric and outcome. |

Read metrics over inclusive UTC calendar dates. Inspect event counts when diagnosing observed changes. Test repeat submissions and feedback corrections against session- or actor-level denominators. Recorded demo activity is scoped to its visitor. Sample analytics are generated separately and explicitly labeled synthetic in views and CSV exports.
