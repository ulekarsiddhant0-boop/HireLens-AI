# Product prioritization framework

Use a feature proposal to record the user problem, supporting evidence, feasibility, dependencies, proposed acceptance criteria and a measure of success. Record when a choice was made and why. Proposals can cite research insights, feedback, benchmark runs or cases, analytics measures and experiment records.

## RICE inputs

| Input | Meaning |
| --- | --- |
| Reach | Estimated people affected in one declared planning period. Use the same period across proposals. |
| Impact | Expected effect per affected person. The supported scale runs from 0 for none to 3 for massive. Use 0.5 for small, 1 for medium and 2 for large impact when rough ordinal estimates are appropriate. |
| Confidence | Confidence in the reach and impact inputs on a 0–100 percent scale. Justify the estimate with evidence. |
| Effort | Estimated person-weeks, greater than zero. Include design, implementation, evaluation and rollout effort where relevant. |

The API computes `Reach × Impact × (Confidence ÷ 100) ÷ Effort` when it has all four valid inputs. For example, reach 120, impact 2, confidence 70 and effort 4 yield a score of 42. A missing input leaves the proposal unscored. The API rejects invalid values.

## Roadmap views

- RICE orders scored proposals for comparison.
- MoSCoW records delivery commitments as must, should, could and won't in the current planning horizon.
- Impact versus effort highlights the cost of the expected change. Review dependencies and confidence before allocating work.
- Status and Now / Next / Later show progress and planning horizons. Update the proposal when a decision changes to preserve the history.

## Evidence lifecycle

Start with an observed problem. Write a proposal and its one-page product requirement document. Estimate the effects, choose a horizon and record the release criteria. Use a corresponding benchmark, experiment, candidate feedback measure or research follow-up after implementation. Attach the outcome and write the next decision. Keep illustrative demo proposals distinct from recorded evidence, and treat provisional benchmark labels as an input to calibration.
