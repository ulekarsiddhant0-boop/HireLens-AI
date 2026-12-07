# Recruiter interview preparation

1. **What problem does HireLens solve?** It turns written practice into rubric feedback that points to specific evidence, gaps and next steps.
2. **Who was it designed for?** Students and early-career candidates preparing for interviews, plus operators responsible for evaluator and product quality.
3. **What is the smallest useful workflow?** Start a session, answer a question, inspect the evaluation, and create a task tied to that question.
4. **Why a rubric?** Explicit dimensions and anchors give the candidate and operator a consistent way to interpret the score and diagnose disagreement.
5. **How is the score calculated?** The service validates six anchored dimension judgments and applies role-specific weighting on the server.
6. **How is feedback grounded?** Candidate quotations must occur in the answer, and supported concept and mistake claims are checked against reference criteria and quoted text.
7. **Can grounded feedback still be wrong?** Yes. An exact quote can be misinterpreted. The tests detect specific structural failures, and semantic judgment still needs review.
8. **What happens to a malformed provider response?** The service reports a safe retryable error and leaves the question unanswered. Quality runs count failed attempts explicitly.
9. **How do you handle instructions in candidate answers?** The prompt marks answer text as data, a preprocessor detects known instruction-like markers, and the output is validated before use.
10. **How does the mock provider work?** It uses deterministic lexical matching and rubric rules. That makes development repeatable and lets the application run without credentials.
11. **How would you add another provider?** Implement the existing evaluation interface, map structured output and usage data, and pass the same provider contract tests.
12. **Why compare on identical inputs?** Changes in question difficulty, role or answer quality can otherwise create apparent prompt differences.
13. **How are prompt changes tracked?** Versions are immutable, edits create a new version with a parent, and activation records the selected version.
14. **How is the holdout defined?** The dataset splits by question topic, so a question's variations stay on one side and prompt examples stay outside the holdout.
15. **Who labeled the dataset?** The labels were created for development. The dataset card identifies their provisional provenance and review requirements.
16. **What does MAE tell you?** It averages absolute differences from the midpoint of each eligible reference range. RMSE weights larger differences more heavily.
17. **How do you measure stability?** Repeat the same case under a versioned configuration and calculate variance for cases with multiple usable attempts.
18. **Why do V1 and V3 match offline?** The mock provider scores deterministically and does not interpret prompt wording. A live comparison is needed to measure prompt behavior.
19. **Why doesn't the latest prompt automatically become active?** The operator needs to inspect trade-offs, specific failure cases, and the quality of reference labels before activating a change.
20. **How is a learning task personalized?** It comes from a completed evaluation's learning topics and references the source question and session.
21. **How does the app protect session state under concurrent requests?** It uses optimistic session revisions and a unique answer per question. A repeated identical answer returns the saved result.
22. **What is the North Star metric?** Weekly unique candidates completing practice and reporting that the same session's feedback was actionable.
23. **What data supports the metric?** Timestamped completion and rating events joined by actor and session. Statements about learning require separate evidence.
24. **How do you prevent synthetic activity from affecting recorded metrics?** Sample data uses an explicit scope and separate fixtures. Recorded metrics query persisted application events.
25. **How are experiment variants assigned?** A stable hash of the experiment and actor selects a bucket, with assignments persisted for repeat visits.
26. **How does RICE work?** It multiplies reach, impact and confidence expressed as a fraction, then divides by effort. Incomplete inputs yield no score.
27. **How do you connect discovery to delivery?** A feature proposal stores evidence IDs, prioritization inputs, decisions and a linked specification with success and release criteria.
28. **How is user privacy handled?** The app uses pseudonymous identifiers, requires consent before sending answers to Gemini and supports local practice data deletion.
29. **What was verified?** The README records the actual migration, tests, browser workflows and offline benchmark run, with pending checks labeled explicitly.
30. **What would you do next?** Review labels independently and observe candidates using the practice-to-revision flow, then use that evidence to prioritize one improvement.

## Resume bullets

- Built a React and FastAPI interview practice platform with six-dimension evaluations, exact-quote evidence validation, and learning tasks tied to completed interview answers.
- Implemented versioned prompt comparisons and a reproducible benchmark runner covering 72 provisional cases across development and held-out splits, with per-case failure analysis and CSV/JSON exports.
- Built a Product Intelligence workspace that derives metrics from application events and connects consent-aware research, RICE-prioritized proposals, feature specifications, and product reports.
