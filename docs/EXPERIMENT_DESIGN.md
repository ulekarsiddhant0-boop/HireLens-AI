# Experiment design

## Offline prompt comparison

**Question.** Does a new prompt change measured behavior against the same reference cases?

Compare V1 and V3 on the development split and preserve repeat count, provider, model and prompt snapshots. Run on held-out topics after choosing the evaluation procedure. Inspect evidence validation, failure rates, error against provisional labels and representative failures before an operator activates a version. With the mock provider the experiment verifies the harness.

## Candidate-facing controlled test

Record a hypothesis and the target population, then define control, treatment, primary metric, guardrails and planned sample size. A reasonable example is whether concise feedback increases the share of candidates rating feedback actionable while preserving evaluation success and repeat practice.

Assignment uses a stable pseudonymous identity and experiment ID. The API records an assignment and accepts a binary outcome from an assigned actor when the experiment is running. Compare sample sizes, outcome denominators and descriptive rates. Treat small-sample results as exploratory, document limitations and decide whether to continue, stop, or iterate.

The workspace supplies assignment and observation endpoints. Connecting a particular variant to a production candidate experience requires a feature integration and a deliberate measurement plan.
