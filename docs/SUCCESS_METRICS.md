# Product success metrics

The north star is weekly distinct candidates who completed an interview practice session and subsequently marked feedback for that same session actionable. The seven days end on the selected report end date. Session completion and the latest applicable feedback rating both need to fall inside that week. Count each candidate at most once.

## Supporting metrics

| Metric | Calculation |
| --- | --- |
| Activation | Candidates who started practice after onboarding, divided by candidates that completed onboarding in the selected window. |
| Interview completion | Sessions started and subsequently completed within the window, divided by sessions started in the window. |
| Helpfulness | Sessions whose latest actionable feedback rating is positive, divided by sessions with an actionable feedback rating in the window. |
| Repeat use | Candidates with a repeat practice start divided by candidates with any practice start in the window. |
| Feature adoption | Distinct candidates performing each tracked feature action in the selected window. |
| Roadmap completion | Tasks checked off at the end date divided by the recorded task inventory for candidates with roadmap activity during the window. Reopened tasks are outstanding. |
| Evaluation success | Recorded successes divided by evaluation attempts with a success or failure outcome. A pending attempt has no outcome yet. |
| Mean response latency | Mean of measured successful evaluations in milliseconds. |
| Satisfaction | Mean of the latest valid 1–5 feedback rating for each rated session in the window. The distribution shows the observed counts for each rating. |
| Measured evaluation cost per completed session | Sum of recorded successful evaluation costs for completed sessions with a cost for each recorded success, divided by the number of those sessions. Estimates require configured pricing and token counts. |

The conversion funnel pairs events by session. The cohort view groups candidates by their first recorded UTC calendar week of practice and measures whether they began practice again in the next calendar week. It shows a cohort only when at least five candidates and a complete follow-up week are available. Percentage and average metrics use an unavailable value when the denominator is empty. The analytics CSV includes denominators and definitions for interpretation.

Recorded practice events can show activity and user-reported actionability. Demonstrating learning requires a separate study with a meaningful baseline and follow-up. Synthetic activity is identified throughout the interface and export. Mock-provider measurements describe execution paths and offline output, while external-provider measurements require an actual provider run.
