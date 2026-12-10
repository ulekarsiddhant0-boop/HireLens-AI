# Product specification

HireLens AI helps students and early-career candidates turn written interview feedback into their next practice action. Scores describe individual answers under a versioned practice rubric. Product Intelligence Studio helps operators investigate evaluator behavior and link product decisions to reviewed evidence. A proposal's acceptance criteria and evidence references make the decision traceable. [Product decision log](PRODUCT_DECISION_LOG.md)

## Evidence-Grounded Interview Feedback

| Field | Specification |
| --- | --- |
| User problem | A candidate sees a score but cannot tell what to change. |
| Audience | Students and early-career candidates practicing written answers. |
| Evidence | Product hypothesis, mock benchmark cases, and application tests. User evidence remains pending. |
| Objective and solution | Show dimension scores and practical revision steps alongside exact quotations of the submitted answer. |
| User story | As a candidate, I can open a saved evaluation and see why my response was scored that way. |
| Functional requirements | Validate all dimensions, recompute the weighted score, validate quoted evidence, and save provider, prompt and rubric versions. |
| Acceptance and release | The candidate workflow saves one validated evaluation per submitted question. An invalid response leaves the question available to retry. |
| Measures | Actionable feedback rate, evidence-validation failure and evaluation success. |
| Boundaries | Written practice only. Keep demographic identity outside scoring. |
| Dependencies and risks | Versioned rubric, provider API and reference answer. Semantic grounding can fail even when a quote is exact. |

## Personalized Skill Improvement Roadmap

| Field | Specification |
| --- | --- |
| User problem | Candidates cannot turn feedback into repeatable preparation. |
| Audience | Candidates with at least one completed interview session. |
| Evidence | Saved evaluator learning topics and source question identifiers. |
| Objective and solution | Convert observed topics into prioritized practice tasks with a checkpoint and follow-up. |
| User story | As a candidate, I can mark a task complete and revisit the question that prompted it. |
| Functional requirements | Generate from completed sessions, preserve completed tasks on regeneration, and record progress changes. |
| Acceptance and release | Every task links to a saved answer. Repeating generation does not duplicate topics. |
| Measures | Task completion, repeat practice, and a later assessment designed to measure learning. |
| Boundaries | Skill observations use completed written practice. |
| Dependencies and risks | Requires relevant learning topics. Multiple model phrasings can describe the same gap. |

## Prompt Quality Evaluation and Monitoring

| Field | Specification |
| --- | --- |
| User problem | Operators cannot see which types of answers improve or regress across prompts. |
| Audience | AI product operators maintaining the interview evaluator. |
| Evidence | Versioned provisional benchmark labels and persisted per-attempt output. |
| Objective and solution | Compare prompts on the same inputs and inspect metrics, categories and failures. |
| User story | As an operator, I can rerun a configuration, export results and inspect a failed case. |
| Functional requirements | Preserve snapshots, split cases, validate evidence and compute agreement, cost and reliability metrics where observable. |
| Acceptance and release | A deterministic run can be repeated locally and exported. Gemini runs are explicitly enabled. |
| Measures | Agreement, invalid output, evidence failure, injection canary failure and latency. |
| Boundaries | Offline reference labels are provisional. Activation is a human decision. |
| Dependencies and risks | Reviewed references are needed for external claims. Limited topic breadth can hide regressions. |
