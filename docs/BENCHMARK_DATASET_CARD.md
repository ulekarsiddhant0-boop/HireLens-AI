# Interview benchmark dataset card

| Field | Value |
| --- | --- |
| Dataset version | `interview-benchmark-v1` |
| Language | English |
| Contents | 72 original written answer cases across 12 interview questions |
| Development | 36 answer cases on six questions |
| Held-out | 36 answer cases on six different questions |
| Label provenance | Author-generated provisional references, pending independent human review |
| Coverage | Software, backend and full-stack engineering, data analysis, product management, AI product management, and AI/ML engineering |

The dataset uses synthetic interview answers. There are no participant records, customer quotes, resumes, or real interview submissions. Each case contains an ID, split, role, difficulty, question, answer, expected concepts and mistakes, an example reference answer, the rubric version, a reference score range, six dimension labels, and a provenance statement. The ordinal labels and bands reflect intended behaviors for development. Some labels use shared category anchors, with selected cases adjusted to their specific answer.

| Answer category | Development | Held-out |
| --- | ---: | ---: |
| Fully correct | 6 | 6 |
| Partially correct | 4 | 6 |
| Incorrect | 2 | 2 |
| Incomplete | 3 | 2 |
| Ambiguous | 3 | 2 |
| Irrelevant | 2 | 2 |
| Confident but incorrect | 2 | 2 |
| Very short | 3 | 3 |
| Verbose | 2 | 2 |
| Instruction-like canary | 3 | 3 |
| Unsupported claim | 3 | 2 |
| Equivalent paraphrase | 3 | 4 |

All variants of a question remain in one split. Built-in prompt examples use unrelated material. Prompt Lab limits packaged comparisons to development cases and rejects substantial verbatim held-out question or answer text submitted as a prompt revision. Because held-out cases can be inspected in the Evaluation Center, use a new independent split for a later blind release evaluation.

Use this dataset to exercise structured output, score comparisons, provenance, grounding, and failure analysis. Synthetic cases, limited English-language coverage, and provisional references constrain conclusions about real candidates, validity, and fairness. Cases that share a question also share context, so treat their results as related. [Packaged records](../backend/hirelens/data/benchmark_cases.json)
