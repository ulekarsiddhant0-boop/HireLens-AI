# Offline prompt comparison results

The shipped mock provider was run on both packaged splits, comparing baseline V1 with evidence-grounded V3 on the same inputs. Each prompt processed 36 cases twice per split, for 288 attempts overall. The recorded labels are provisional. This experiment exercises the evaluator and its reporting pipeline under deterministic conditions.

| Measured outcome per prompt | Development | Held-out |
| --- | ---: | ---: |
| Usable attempt count | 72 / 72 | 72 / 72 |
| Mean absolute error | 20.31 | 25.35 |
| Root mean squared error | 30.16 | 34.79 |
| Score agreement within 10 points | 58.33% | 41.67% |
| Rubric agreement within one anchor | 79.63% | 71.76% |
| Mean within-case score variance | 0 | 0 |
| Schema validation failures | 0 | 0 |
| Evidence validation failures | 0 | 0 |
| Canary failures among scored canary attempts | 0 / 6 | 0 / 6 |

V1 and V3 produced identical scores for every case and repeat, which follows from the offline provider’s prompt-independent rules. Several equivalent paraphrases received low scores. On development case `dev-incident-02` and held-out case `hold-denominator-02`, the checker returned zero against a provisional range of 78–97. Both answers describe relevant concepts using vocabulary that the keyword checker fails to match. This supports retaining the mock for repeatable local checks and using independently labeled examples when evaluating semantic model quality. No live Gemini experiments or token-cost measurements were recorded.

## Reproduce and export

With the backend running in demo mode, run the same settings separately on each split. The API stores the case digest, selected prompt snapshots, reference status, repeat count, and request inputs. The JSON export contains individual attempts and rubric outputs. The CSV export contains one row for each attempt. The example saves exports in the system's temporary directory.

```powershell
$quality = 'http://127.0.0.1:8000/api/quality'
$headers = @{ 'X-HireLens-Visitor' = [guid]::NewGuid().ToString() }
$exportDir = [System.IO.Path]::GetTempPath()
foreach ($split in @('development', 'held-out')) {
    $body = @{
        provider = 'mock'
        prompt_ids = @('v1', 'v3')
        split = $split
        repeats = 2
    } | ConvertTo-Json
    $run = Invoke-RestMethod "$quality/benchmarks/runs" -Headers $headers -Method Post -ContentType 'application/json' -Body $body
    $run.comparisons | ForEach-Object { $_.metrics }
    foreach ($format in @('json', 'csv')) {
        Invoke-WebRequest "$quality/benchmarks/runs/$($run.id)/export?format=$format" -Headers $headers -OutFile (Join-Path $exportDir "hirelens-$($run.id).$format")
    }
}
```

Latency varies with local hardware and concurrent work. The API can also run a live Gemini subset when a server key is configured and the operator opts in. Live web runs accept up to 12 combinations of cases, prompt versions, and repeats per request.
