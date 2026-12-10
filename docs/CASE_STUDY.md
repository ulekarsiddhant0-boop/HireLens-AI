# HireLens AI case study

**Problem.** Early-career candidates need feedback that turns an interview answer into an actionable revision. The initial hypothesis was that naming the missing concept and showing exact evidence would improve trust and make the next practice step clearer.

**Evidence and scope.** Initial evidence consists of structured examples, a provisional benchmark and observed behavior of the implemented test workflows. User interviews, a human-reviewed reference set and measured learning improvement remain planned work.

**Specification and prioritization.** The first slice connects a written answer to structured feedback, skill observations and a learning task. Product Intelligence adds the path from discovery to feature proposal and specification. RICE makes assumptions about reach, impact, confidence and effort visible for discussion.

**Evaluation.** The baseline, structured rubric and evidence-grounded prompts can be tested on the same inputs. Each run preserves model and rubric information, metrics and individual results. Synthetic benchmark fixtures intentionally include ambiguous, irrelevant and unsupported answers.

**Failure and iteration.** A provider can return a quote missing from the submitted answer or an invalid structure. The evaluation boundary rejects those responses, and the candidate can retry without overwriting interview state. Short answers stay supported and can trigger a targeted follow-up.

**Verification.** Application checks cover the written practice workflow and the operator tools. The offline benchmark recorded identical results across two prompt versions using the deterministic mock. [Project verification](../README.md) · [Experiment results](EXPERIMENT_RESULTS.md)

**Next decision.** Recruit and observe candidates completing a practice-to-revision flow. Independently review benchmark labels before using live metrics to choose an active prompt. Connect observed failures to a feature proposal and measure a single low-risk change.
