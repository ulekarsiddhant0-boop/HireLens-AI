import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, useApi, useWrite, type Scope } from './api'
import {
  Badge,
  Button,
  Empty,
  ErrorState,
  Field,
  Loading,
  Notice,
  PageHeader,
  Panel,
  Select,
  Status,
  Submit,
  TextList,
  dateTime,
  humanize,
} from './components/ui'
import {
  Options,
  ProductEvidence,
  Synthetic,
  bullets,
  product,
  productGroup,
  productKey,
  text,
  useEvidenceAnchor,
  useScope,
} from './product-common'

const statuses = ['planned', 'running', 'completed', 'stopped']
type ExperimentKind = 'offline_prompt' | 'live_ab'
type ExperimentInput = {
  name: string
  kind: ExperimentKind
  user_problem: string
  hypothesis: string
  control: string
  treatment: string
  primary_metric: string
  guardrails: string[]
  target_population: string
  status: string
  notes: string
  observations: string
  limitations: string
  decision: string
  benchmark_run_ids: string[]
}
type Experiment = ExperimentInput & {
  id: string
  sample_size: number
  created_at: string
  history: { action: string; at: string; changes: Record<string, unknown> }[]
}
type Assignment = { experiment_id: string; variant: 'control' | 'treatment'; label: string }
type Variant = {
  variant: 'control' | 'treatment'
  assigned: number
  observed: number
  positives: number
  rate: number | null
  interval_95: [number, number] | null
}
type Outcome = {
  metric: string
  variants: Variant[]
  difference_percentage_points: number | null
  interpretation: string
}
type Benchmark = {
  id: string
  provider: 'mock' | 'gemini'
  created_at: string
  model: string
  config: { split?: string; repeats?: number }
}
type BenchmarkResult = Benchmark & {
  prompts: { prompt_id: string; metrics: Record<string, number | null> }[]
}
type Results = { experiment: Experiment; metrics: Outcome[]; benchmark_runs: BenchmarkResult[] }
type Decisions = Pick<
  ExperimentInput,
  'status' | 'notes' | 'observations' | 'limitations' | 'decision' | 'benchmark_run_ids'
>

const listKey = [...productKey, 'experiments']
const qualityKey = ['quality', 'runs']

function BenchmarkPicker({ selected = [] }: { selected?: string[] }) {
  const query = useApi<{ runs: Benchmark[] }>(
    [...qualityKey, 'experiments'],
    '/quality/benchmarks/runs',
  )
  if (query.isPending) return <Loading label="Loading benchmark runs" />
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  const runs = query.data?.runs || []
  if (!runs.length)
    return (
      <Notice title="Run evidence">
        <Link to="/benchmarks" className="inline-link">
          Run a benchmark
        </Link>{' '}
        to attach its results to this experiment.
      </Notice>
    )
  return (
    <Field
      label="Benchmark evidence"
      hint="Select one or more runs. Keep provider and dataset split in view when comparing results."
    >
      <select
        name="benchmark_run_ids"
        multiple
        defaultValue={selected}
        size={Math.min(4, runs.length)}
      >
        {runs.map((run) => (
          <option key={run.id} value={run.id}>
            {run.provider === 'mock' ? 'Mock' : 'Gemini'} · {run.config.split || run.model} ·{' '}
            {dateTime(run.created_at)}
          </option>
        ))}
      </select>
    </Field>
  )
}

function CreateExperiment({ onCreated }: { onCreated: () => void }) {
  const [kind, setKind] = useState<ExperimentKind>('live_ab')
  const submit = useWrite<Experiment, ExperimentInput>(`${product}/experiments`, 'POST', [listKey])
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    submit.mutate(
      {
        name: text(form, 'name'),
        kind,
        user_problem: text(form, 'user_problem'),
        hypothesis: text(form, 'hypothesis'),
        control: text(form, 'control'),
        treatment: text(form, 'treatment'),
        primary_metric: text(form, 'primary_metric'),
        guardrails: bullets(form, 'guardrails'),
        target_population: text(form, 'target_population'),
        status: text(form, 'status'),
        notes: text(form, 'notes'),
        limitations: text(form, 'limitations'),
        observations: '',
        decision: '',
        benchmark_run_ids: form.getAll('benchmark_run_ids').map(String),
      },
      { onSuccess: onCreated },
    )
  }
  return (
    <Panel
      title="Create experiment"
      subtitle="Record the problem, comparison, and success criteria before collecting outcomes."
    >
      <form className="compact-stack" onSubmit={save}>
        <div className="form-grid">
          <Field label="Experiment name">
            <input name="name" maxLength={160} required />
          </Field>
          <Field label="Experiment type">
            <Select
              value={kind}
              onChange={(event) => setKind(event.target.value as ExperimentKind)}
            >
              <option value="live_ab">Live candidate A/B test</option>
              <option value="offline_prompt">Offline prompt comparison</option>
            </Select>
          </Field>
          <Field label="User problem">
            <textarea name="user_problem" maxLength={4000} rows={2} required />
          </Field>
          <Field label="Hypothesis">
            <textarea name="hypothesis" maxLength={4000} rows={2} required />
          </Field>
          <Field label="Control">
            <input name="control" maxLength={160} placeholder="Standard feedback" required />
          </Field>
          <Field label="Treatment">
            <input name="treatment" maxLength={160} placeholder="Concise feedback" required />
          </Field>
          <Field label="Primary metric">
            <input
              name="primary_metric"
              maxLength={160}
              placeholder="Feedback rated actionable"
              required
            />
          </Field>
          <Field label="Guardrails" hint="One measure per line">
            <textarea name="guardrails" maxLength={4000} rows={2} />
          </Field>
          <Field label="Target population">
            <input
              name="target_population"
              maxLength={4000}
              placeholder={
                kind === 'offline_prompt' ? 'Development benchmark cases' : 'First-time candidates'
              }
            />
          </Field>
          <Field label="Status">
            <Select name="status" defaultValue="planned">
              <Options items={statuses} />
            </Select>
          </Field>
          <Field label="Experiment notes">
            <textarea name="notes" maxLength={4000} rows={2} />
          </Field>
          <Field label="Limitations">
            <textarea name="limitations" maxLength={4000} rows={2} />
          </Field>
        </div>
        {kind === 'offline_prompt' && <BenchmarkPicker />}
        {submit.error && <ErrorState error={submit.error} />}
        <div className="row">
          <Submit pending={submit.isPending}>Save experiment</Submit>
        </div>
      </form>
    </Panel>
  )
}

function percent(value: number | null) {
  return value === null ? '—' : `${value}%`
}

function VariantResults({ metric, experiment }: { metric: Outcome; experiment: Experiment }) {
  return (
    <div className="evidence-card compact-stack">
      <h4>{metric.metric}</h4>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Variant</th>
              <th scope="col">Assigned</th>
              <th scope="col">Observed</th>
              <th scope="col">Positive</th>
              <th scope="col">Rate</th>
              <th scope="col">95% interval</th>
            </tr>
          </thead>
          <tbody>
            {metric.variants.map((variant) => (
              <tr key={variant.variant}>
                <th scope="row">{experiment[variant.variant]}</th>
                <td>{variant.assigned}</td>
                <td>{variant.observed}</td>
                <td>{variant.positives}</td>
                <td>{percent(variant.rate)}</td>
                <td>
                  {variant.interval_95
                    ? `${variant.interval_95[0]}–${variant.interval_95[1]}%`
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {metric.difference_percentage_points !== null && (
        <p className="muted">
          Observed difference {metric.difference_percentage_points} percentage points.
        </p>
      )}
      <p className="muted">{metric.interpretation}</p>
    </div>
  )
}

function BenchmarkResults({ runs }: { runs: BenchmarkResult[] }) {
  if (!runs.length)
    return <p className="muted">Attach a recorded benchmark run to compare prompt outcomes.</p>
  return (
    <div className="compact-stack">
      {runs.map((run) => (
        <div className="evidence-card compact-stack" key={run.id}>
          <div className="row">
            <Badge tone={run.provider === 'mock' ? 'orange' : 'green'}>
              {run.provider === 'mock' ? 'Deterministic mock' : 'Gemini'}
            </Badge>
            <span>
              {run.config.split} · {dateTime(run.created_at)}
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Prompt</th>
                  <th scope="col">MAE</th>
                  <th scope="col">Evidence failures</th>
                  <th scope="col">Invalid outputs</th>
                </tr>
              </thead>
              <tbody>
                {run.prompts.map((prompt) => (
                  <tr key={prompt.prompt_id}>
                    <th scope="row">{prompt.prompt_id}</th>
                    <td>{prompt.metrics.mae ?? '—'}</td>
                    <td>
                      {percent(
                        prompt.metrics.evidence_failure_rate == null
                          ? null
                          : Math.round(prompt.metrics.evidence_failure_rate * 1000) / 10,
                      )}
                    </td>
                    <td>
                      {percent(
                        prompt.metrics.invalid_output_rate == null
                          ? null
                          : Math.round(prompt.metrics.invalid_output_rate * 1000) / 10,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ProductEvidence
            type="benchmark"
            id={run.id}
            scope="live"
            label="Inspect benchmark output"
          />
        </div>
      ))}
    </div>
  )
}

function Observe({ experiment }: { experiment: Experiment }) {
  const path = `${product}/experiments/${experiment.id}`
  const join = useWrite<Assignment, undefined>(`${path}/assignment`, 'POST', [listKey])
  const observe = useWrite<{ observed: boolean }, { metric: string; observed: boolean }>(
    `${path}/observations`,
    'PUT',
    [listKey],
  )
  const available = [...new Set([experiment.primary_metric, ...experiment.guardrails])]
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    observe.mutate({ metric: text(form, 'metric'), observed: text(form, 'observed') === 'true' })
  }
  return (
    <div className="evidence-card compact-stack">
      <h4>Record a candidate observation</h4>
      {join.data ? (
        <form onSubmit={submit} className="compact-stack">
          <p>
            Assigned variant <strong>{join.data.label}</strong>
          </p>
          <div className="form-grid">
            <Field label="Outcome metric">
              <Select name="metric">
                {available.map((metric) => (
                  <option key={metric}>{metric}</option>
                ))}
              </Select>
            </Field>
            <Field label="Outcome observed">
              <Select name="observed">
                <option value="true">Yes</option>
                <option value="false">No</option>
              </Select>
            </Field>
          </div>
          <div className="row">
            <Submit pending={observe.isPending}>Record outcome</Submit>
          </div>
          {observe.isSuccess && (
            <p role="status" className="muted">
              Outcome recorded for this assignment.
            </p>
          )}
        </form>
      ) : (
        <div className="row">
          <Button
            variant="secondary"
            disabled={join.isPending}
            onClick={() => join.mutate(undefined)}
          >
            {join.isPending ? 'Assigning…' : 'Get my variant'}
          </Button>
        </div>
      )}
      {(join.error || observe.error) && <ErrorState error={join.error || observe.error} />}
    </div>
  )
}

function EditDecision({ experiment, onSaved }: { experiment: Experiment; onSaved: () => void }) {
  const update = useWrite<Experiment, Partial<Decisions>>(
    `${product}/experiments/${experiment.id}`,
    'PATCH',
    [listKey],
  )
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const benchmarkIds = form.has('benchmark_run_ids')
      ? form.getAll('benchmark_run_ids').map(String)
      : undefined
    update.mutate(
      {
        status: text(form, 'status'),
        notes: text(form, 'notes'),
        observations: text(form, 'observations'),
        limitations: text(form, 'limitations'),
        decision: text(form, 'decision'),
        benchmark_run_ids: benchmarkIds,
      },
      { onSuccess: onSaved },
    )
  }
  const allowed = ['completed', 'stopped'].includes(experiment.status)
    ? [experiment.status]
    : statuses
  return (
    <form className="compact-stack evidence-card" onSubmit={save}>
      <h4>Document decision</h4>
      <div className="form-grid">
        <Field label="Status">
          <Select name="status" defaultValue={experiment.status}>
            <Options items={allowed} />
          </Select>
        </Field>
        <Field label="Observations">
          <textarea
            name="observations"
            maxLength={4000}
            rows={2}
            defaultValue={experiment.observations}
          />
        </Field>
        <Field label="Experiment notes">
          <textarea name="notes" maxLength={4000} rows={2} defaultValue={experiment.notes} />
        </Field>
        <Field label="Limitations">
          <textarea
            name="limitations"
            maxLength={4000}
            rows={2}
            defaultValue={experiment.limitations}
          />
        </Field>
        <Field label="Decision">
          <textarea name="decision" maxLength={4000} rows={2} defaultValue={experiment.decision} />
        </Field>
      </div>
      {experiment.kind === 'offline_prompt' && (
        <BenchmarkPicker selected={experiment.benchmark_run_ids} />
      )}
      {update.error && <ErrorState error={update.error} />}
      <div className="row">
        <Submit pending={update.isPending}>Save decision</Submit>
        <Button variant="ghost" onClick={onSaved}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function ExperimentCard({ experiment, scope }: { experiment: Experiment; scope: Scope }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const query = useApi<Results>(
    [...listKey, experiment.id, 'results'],
    `${product}/experiments/${experiment.id}/results`,
    open && scope === 'live',
  )
  return (
    <details
      className="disclosure evidence-card anchor-target"
      id={experiment.id}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <span className="dimension-heading">
          <span>{experiment.name}</span>
          <Status value={experiment.status} />
        </span>
      </summary>
      <div className="compact-stack">
        <div className="row">
          <Badge>
            {experiment.kind === 'offline_prompt' ? 'Offline evaluation' : 'Live A/B test'}
          </Badge>
          <small className="muted">
            {experiment.sample_size}{' '}
            {experiment.kind === 'offline_prompt' ? 'benchmark cases' : 'assigned candidates'}
          </small>
        </div>
        {experiment.user_problem && <p className="description">{experiment.user_problem}</p>}
        <div className="detail-list">
          <div>
            <span>Hypothesis</span>
            <strong>{experiment.hypothesis || 'Pending'}</strong>
          </div>
          <div>
            <span>Control</span>
            <strong>{experiment.control}</strong>
          </div>
          <div>
            <span>Treatment</span>
            <strong>{experiment.treatment}</strong>
          </div>
          <div>
            <span>Primary metric</span>
            <strong>{experiment.primary_metric}</strong>
          </div>
          {experiment.target_population && (
            <div>
              <span>Target population</span>
              <strong>{experiment.target_population}</strong>
            </div>
          )}
        </div>
        {experiment.guardrails.length > 0 && (
          <div>
            <h4>Guardrails</h4>
            <TextList values={experiment.guardrails} />
          </div>
        )}
        {[
          ['Notes', experiment.notes],
          ['Observations', experiment.observations],
          ['Limitations', experiment.limitations],
          ['Decision', experiment.decision],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <h4>{label}</h4>
              <p className="description">{value}</p>
            </div>
          ))}
        {scope === 'live' && open && (
          <>
            {query.isPending && <Loading label="Loading experiment results" />}
            {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
            {query.data &&
              (experiment.kind === 'offline_prompt' ? (
                <BenchmarkResults runs={query.data.benchmark_runs} />
              ) : (
                query.data.metrics.map((metric) => (
                  <VariantResults key={metric.metric} metric={metric} experiment={experiment} />
                ))
              ))}
            {experiment.kind === 'live_ab' && experiment.status === 'running' && (
              <Observe experiment={experiment} />
            )}
            {experiment.history.length > 0 && (
              <details className="disclosure">
                <summary>Decision history</summary>
                <ol className="studio-timeline">
                  {experiment.history.map(({ action, at, changes }, index) => (
                    <li className="evidence-card compact-stack" key={`${at}-${index}`}>
                      <div className="row">
                        <strong>{humanize(action)}</strong>
                        <time className="muted" dateTime={at}>
                          {dateTime(at)}
                        </time>
                        {typeof changes.status === 'string' && <Status value={changes.status} />}
                      </div>
                      {typeof changes.decision === 'string' && changes.decision && (
                        <p className="description">{changes.decision}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {editing ? (
              <EditDecision experiment={experiment} onSaved={() => setEditing(false)} />
            ) : (
              <div className="row">
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  Document decision
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  )
}

function OfflinePreset({ onSaved }: { onSaved: () => void }) {
  const [run, setRun] = useState<Benchmark | null>(null)
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<unknown>(null)
  async function execute() {
    setPending(true)
    setError(null)
    try {
      const benchmark =
        run ??
        (await api<Benchmark>('/quality/benchmarks/runs', 'POST', {
          prompt_ids: ['v1', 'v3'],
          split: 'development',
          repeats: 2,
          provider: 'mock',
          notes: 'Reproducible Product Intelligence comparison.',
        }))
      setRun(benchmark)
      await api(`${product}/experiments`, 'POST', {
        name: 'Evidence-grounded prompt comparison',
        kind: 'offline_prompt',
        status: 'completed',
        user_problem: 'Candidates need feedback backed by their written answers.',
        hypothesis:
          'Evidence constraints may reduce grounding failures while maintaining score agreement.',
        control: 'V1 baseline',
        treatment: 'V3 evidence-grounded',
        primary_metric: 'Evidence-grounding failure rate',
        guardrails: ['Invalid output rate', 'Mean absolute error', 'Mean latency'],
        target_population: 'Development benchmark cases with provisional references',
        benchmark_run_ids: [benchmark.id],
        limitations:
          'Mock output tests end-to-end measurement. Gemini evaluation and human label review are pending.',
      })
      setSaved(true)
      onSaved()
    } catch (failure) {
      setError(failure)
    } finally {
      setPending(false)
    }
  }
  return (
    <Panel
      title="Reproducible offline comparison"
      subtitle="Run the V1 and V3 prompts twice on identical development cases using the deterministic mock provider."
    >
      <div className="compact-stack">
        <div className="row">
          <Button variant="secondary" disabled={pending || saved} onClick={() => void execute()}>
            {pending
              ? 'Running comparison…'
              : saved
                ? 'Comparison saved'
                : run
                  ? 'Save experiment'
                  : 'Run offline comparison'}
          </Button>
        </div>
        {error !== null && <ErrorState error={error} />}
        {saved && run && (
          <p role="status">
            Recorded experiment saved.{' '}
            <ProductEvidence type="benchmark" id={run.id} scope="live" label="Inspect benchmark" />
          </p>
        )}
      </div>
    </Panel>
  )
}

export function Experiments() {
  const { scope, switcher } = useScope()
  const [creating, setCreating] = useState(false)
  const query = useApi<{ items: Experiment[] }>(
    [...listKey, scope],
    `${product}/experiments?scope=${scope}`,
  )
  useEvidenceAnchor(!!query.data)
  return (
    <div className="studio-page stack">
      <PageHeader
        group={productGroup}
        title="Experiments"
        description="Compare candidate experiences and evaluator prompts with a recorded hypothesis, guardrails, and decision."
        actions={
          <>
            {switcher}
            {scope === 'live' && (
              <Button
                variant={creating ? 'ghost' : 'primary'}
                onClick={() => setCreating(!creating)}
                aria-expanded={creating}
              >
                {creating ? 'Cancel creation' : 'Create experiment'}
              </Button>
            )}
          </>
        }
      />
      <Synthetic scope={scope} />
      {scope === 'live' && creating && <CreateExperiment onCreated={() => setCreating(false)} />}
      <div className={scope === 'live' ? 'studio-reading-shelf' : 'stack'}>
        <Panel title="Experiment history">
          {query.isPending && <Loading label="Loading experiments" />}
          {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
          {query.data &&
            (query.data.items.length ? (
              <div className="studio-inbox">
                {query.data.items.map((experiment) => (
                  <ExperimentCard key={experiment.id} experiment={experiment} scope={scope} />
                ))}
              </div>
            ) : (
              <Empty
                title="No recorded experiments"
                description="Create a comparison plan or run the reproducible offline benchmark."
              />
            ))}
        </Panel>
        {scope === 'live' && <OfflinePreset onSaved={() => void query.refetch()} />}
      </div>
    </div>
  )
}
