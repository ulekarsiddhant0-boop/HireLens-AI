# Prompt engineering

The evaluator produces coaching for written interview practice. Its output is validated before a candidate sees it, and the overall score comes from the server-side rubric calculation. A prompt revision may change the dimension judgments or feedback evidence, while overall weighting and validation stay consistent across versions.

| Version | Experiment condition |
| --- | --- |
| V1 Baseline Prompt | Supplies dimension names and asks for a concise assessment within the shared output contract. |
| V2 Structured Rubric Prompt | Supplies five anchors per dimension and asks the model to distinguish completeness, correctness, and ambiguity. |
| V3 Evidence-Grounded Evaluator | Adds quote-first reasoning, two short examples outside the benchmark, paraphrase consistency instructions, and specific treatment of unsupported or ambiguous claims. |

All versions share a system instruction defining the practice task and its evidence policy. Gemini receives the question and answer in a separate user JSON object, with no tools available. A narrow filter removes recognizable instruction-like clauses. The server verifies exact excerpts against the submitted answer and the text passed to the provider, verifies claim labels against the reference when present, and discards invalid outputs. The displayed rubric explanation comes from the fixed anchor for each score. A valid exact excerpt can still be interpreted incorrectly, which is one reason to review low-agreement cases manually.

Prompt Lab saves edits as immutable child versions and lets an operator activate a specific version. Compare at least two versions on one written answer or on the same set of development cases. Model overrides apply to that run. When using Gemini, the operator must confirm that the inputs will be sent to the provider. Configured token pricing applies to the configured model and the interface leaves cost unavailable when the run lacks matching prices or token fields.

The offline provider ignores prompt wording and applies a fixed checker. The offline comparison verifies that both versions receive the same inputs, generate inspectable outputs, and keep each run configuration. Selecting an active prompt based on effectiveness requires live comparisons, preferably against independently reviewed labels. Inspect individual failures, score agreement, latency, and estimated cost before activation. [Evaluation methodology](EVALUATION_METHODOLOGY.md)

Gemini integration uses the documented `generateContent` endpoint, a JSON response schema, and the model and usage metadata returned by the provider. [Gemini API reference](https://aistudio.google.com/api-reference/generate-content)
