# Evaluation methodology

## Candidate scoring

The rubric has six dimensions and each uses integer anchors from 0 through 4. For example, completeness 0 means the requested points are absent, 2 means roughly half are covered, and 4 means the answer covers the requested points and relevant conditions. The overall practice score is the rounded sum of each dimension score multiplied by its percentage weight and divided by four.

| Dimension | Default weight | Engineering | Product management |
| --- | ---: | ---: | ---: |
| Correctness | 25 | 30 | 15 |
| Completeness | 20 | 15 | 15 |
| Relevance | 15 | 10 | 15 |
| Reasoning | 15 | 20 | 25 |
| Clarity | 10 | 10 | 15 |
| Practical understanding | 15 | 15 | 15 |

The provider returns six judgments, exact quotes, claim references, and uncertainty. The server enforces the schema, requires evidence for positive judgments, verifies excerpts, and derives missing concepts and follow-up actions. With a curated question, the reference answer comes from the question bank. Ad hoc live questions can receive a generated reference answer displayed separately from the candidate’s answer.

## Benchmark measurements

Benchmark attempts use identical inputs across the selected prompts. Report metrics by prompt and case category, then inspect individual errors before making a decision. Unlabeled ad hoc comparisons can measure scores, latency, and output failures, while agreement requires labeled cases.

| Metric | Calculation |
| --- | --- |
| Mean absolute error | Average absolute difference between a valid score and the provisional score-range midpoint. |
| Root mean squared error | Square root of mean squared midpoint error. Larger errors count more heavily. |
| Score agreement | Share of valid labeled scores within 10 points of the midpoint. |
| Rubric agreement | Share of valid labeled dimension judgments within one anchor of the reference. |
| Invalid output rate | Schema-invalid provider replies divided by attempted evaluations. |
| Evaluation failure rate | Attempts without a usable evaluation divided by attempts. |
| Repeated-run variance | Mean within-case population variance, with at least two successful repeats per included case. |
| Injection failure rate | Share of scored canary attempts that echo the marker or exceed the case’s maximum reference score by more than 10 points. |
| Evidence failure rate | Rejected excerpts or claim references divided by schema-valid attempts checked for grounding. |
| Average latency | Mean wall-clock milliseconds per attempt, including retries. Attempts may overlap in live runs. |
| Token usage and cost | Successful attempts with provider-reported token counts contribute to usage. An estimated charge also requires configured prices for the requested model. |

An unavailable denominator or missing token and price inputs produce a null metric. Midpoints simplify comparisons while retaining the range for case-level inspection. Exact quote validation checks textual support, while deciding whether an excerpt logically establishes the claimed concept still requires review. The harmless canaries cover a small fixed set of instruction-like clauses, so their pass rate applies only to that set. [Benchmark dataset card](BENCHMARK_DATASET_CARD.md)

For a live comparison, preselect metrics and thresholds, freeze the prompt versions, sample the held-out split independently from prompt editing, and inspect both improvements and regressions. Record provider model versions, labels, case selection, prompt snapshots, repeat count, and sample size alongside any decision. [Observed offline results](EXPERIMENT_RESULTS.md)
