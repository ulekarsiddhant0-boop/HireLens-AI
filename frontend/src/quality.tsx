import { useQueryClient } from '@tanstack/react-query'
import { FlaskConical, Gauge, GitBranch, Play, ScrollText } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, useApi, useWrite, type Provider } from './api'
import { EvaluationDetails } from './candidate/EvaluationDetails'
import {
  Badge,
  Button,
  DemoNotice,
  DownloadButton,
  Empty,
  ErrorState,
  Field,
  Loading,
  Notice,
  PageHeader,
  Panel,
  Score,
  Select,
  Submit,
  TextList,
  dateTime,
  humanize,
} from './components/ui'
import type { Evaluation } from './types'
import { StructuredOutput } from './studio/StructuredOutput'
import './studio/studio.css'

type Split = 'development' | 'held-out'
type Prompt = {
  id: string
  name: string
  instructions: string
  parent_id: string | null
  created_at: string | null
}
type Catalog = {
  active_id: string
  prompts: Prompt[]
  gemini_configured: boolean
  gemini_default_model: string
  rubric_version: string
}
type Case = {
  id: string
  split: Split
  category: string
  question: string
  answer: string
  role: string
  difficulty: string
  rubric: string
  expected_concepts: string[]
  expected_mistakes: string[]
  expected_min: number
  expected_max: number
  provenance: string
  reference_dimensions: Record<string, number>
  reference_answer: string
}
type Cases = {
  dataset_version: string
  split_counts: Record<Split, number>
  metric_definitions: Record<string, string>
  cases: Case[]
}
type RateMetrics = Record<string, number | null>
type Attempt = {
  prompt_id: string
  case_id: string
  category: string
  question: string
  answer: string
  attempt: number
  expected_min: number | null
  expected_max: number | null
  score: number | null
  evaluation: Evaluation | null
  latency_ms: number
  error: string | null
  error_kind: string | null
  injection_failed: boolean | null
}
type Comparison = {
  prompt_id: string
  metrics: RateMetrics
  categories: Record<string, RateMetrics>
  rows?: Attempt[]
}
type Run = {
  id: string
  provider: Provider
  model: string
  notes: string
  created_at: string
  comparisons: Comparison[]
  config: {
    split: Split | null
    label_status: string
    repeats: number
    attempts: number
    rubric_version?: string
    case_ids: string[]
    prompts: Prompt[]
  }
  findings: string[]
  metric_definitions: Record<string, string>
}
type RunInput = {
  prompt_ids: string[]
  case_ids?: string[]
  split?: Split
  provider: Provider
  model?: string
  notes?: string
  allow_external?: boolean
  repeats?: number
  question?: string
  answer?: string
  role?: string
  expected_concepts?: string[]
  expected_mistakes?: string[]
  reference_answer?: string
}
const quality = '/quality'
const key = ['quality']
const group = 'Product Intelligence Studio'
const metricLabels: Record<string, string> = {
  mae: 'Mean absolute error',
  rmse: 'Root mean square error',
  score_agreement: 'Score agreement',
  rubric_agreement: 'Rubric agreement',
  invalid_output_rate: 'Invalid output rate',
  failure_rate: 'Evaluation failure rate',
  repeated_score_variance: 'Repeated score variance',
  injection_failure_rate: 'Injection failure rate',
  evidence_failure_rate: 'Evidence failure rate',
  average_latency_ms: 'Average latency',
  input_tokens: 'Input tokens',
  output_tokens: 'Output tokens',
  estimated_cost_usd: 'Estimated cost',
}

function metricValue(name: string, value?: number | null) {
  if (value == null) return '—'
  if (name.endsWith('_rate') || name.endsWith('_agreement')) return `${(value * 100).toFixed(1)}%`
  if (name === 'average_latency_ms') return `${value.toFixed(2)} ms`
  if (name === 'estimated_cost_usd') return `$${value.toFixed(6)}`
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 })
}

function metricDelta(name: string, value?: number | null, baseline?: number | null) {
  if (value == null || baseline == null || value === baseline) return null
  const isRate = name.endsWith('_rate') || name.endsWith('_agreement')
  const difference = value - baseline
  if (isRate) return `${difference > 0 ? '+' : '−'}${(Math.abs(difference) * 100).toFixed(1)} pp`
  return `${difference > 0 ? '+' : '−'}${metricValue(name, Math.abs(difference))}`
}

function useCatalog() {
  return useApi<Catalog>([...key, 'prompts'], `${quality}/prompts`)
}

function useCases(split: Split) {
  return useApi<Cases>([...key, 'cases', split], `${quality}/benchmarks/cases?split=${split}`)
}

function PromptCatalog({ catalog }: { catalog: Catalog }) {
  const [selected, setSelected] = useState(catalog.active_id)
  const [editing, setEditing] = useState(false)
  const [parent, setParent] = useState('')
  const [name, setName] = useState('')
  const [instructions, setInstructions] = useState('')
  const query = useQueryClient()
  const [activationError, setActivationError] = useState<unknown>(null)
  const [activating, setActivating] = useState('')
  const save = useWrite<Prompt, { name: string; instructions: string; parent_id: string | null }>(
    `${quality}/prompts`,
    'POST',
    [key],
  )
  const selectParent = (id: string) => {
    setParent(id)
    const version = catalog.prompts.find((prompt) => prompt.id === id)
    setInstructions(version?.instructions ?? '')
    setName(version ? `${version.name} revision`.slice(0, 120) : '')
  }
  const current = catalog.prompts.find((prompt) => prompt.id === selected) || catalog.prompts[0]
  const revision = (id: string) => {
    save.reset()
    selectParent(id)
    setEditing(true)
  }
  async function activate(id: string) {
    setActivating(id)
    setActivationError(null)
    try {
      await api(`${quality}/prompts/${id}/active`, 'PUT')
      await query.invalidateQueries({ queryKey: key })
    } catch (error) {
      setActivationError(error)
    } finally {
      setActivating('')
    }
  }
  return (
    <div className="stack">
      <Panel
        title="Prompt version history"
        subtitle={`Scoring rubric ${catalog.rubric_version}`}
        action={<GitBranch size={18} aria-hidden="true" />}
      >
        <div className="compact-stack">
          <div className="studio-navlist" role="group" aria-label="Prompt versions to inspect">
            {catalog.prompts.map((prompt) => (
              <div key={prompt.id}>
                <button
                  type="button"
                  aria-pressed={current?.id === prompt.id}
                  onClick={() => setSelected(prompt.id)}
                >
                  <span>{prompt.name}</span>
                  {catalog.active_id === prompt.id ? (
                    <Badge tone="green">Active</Badge>
                  ) : (
                    <Badge>{prompt.id.length > 8 ? prompt.id.slice(0, 8) : prompt.id}</Badge>
                  )}
                </button>
              </div>
            ))}
          </div>
          {current && (
            <>
              <p className="muted">
                {current.created_at ? dateTime(current.created_at) : 'Packaged prompt'}
                {current.parent_id &&
                  ` · Based on ${catalog.prompts.find((item) => item.id === current.parent_id)?.name || current.parent_id}`}
              </p>
              <details className="disclosure" key={current.id}>
                <summary>Read instructions</summary>
                <pre
                  className="code-block"
                  tabIndex={0}
                  aria-label={`${current.name} instructions`}
                >
                  {current.instructions}
                </pre>
              </details>
              <div className="row">
                <Button
                  size="small"
                  variant="secondary"
                  disabled={save.isPending}
                  onClick={() => revision(current.id)}
                >
                  Create revision
                </Button>
                {catalog.active_id !== current.id && (
                  <Button
                    size="small"
                    disabled={!!activating}
                    onClick={() => void activate(current.id)}
                  >
                    {activating === current.id ? 'Activating…' : 'Set active'}
                  </Button>
                )}
              </div>
            </>
          )}
          {!editing && (
            <div>
              <Button
                variant="ghost"
                size="small"
                disabled={save.isPending}
                onClick={() => revision('')}
              >
                Create blank version
              </Button>
            </div>
          )}
          {activationError !== null && <ErrorState error={activationError} />}
        </div>
      </Panel>
      {editing && (
        <Panel
          title="Create prompt version"
          subtitle="Store revised instructions while preserving every earlier version."
          action={
            <Button size="small" variant="ghost" onClick={() => setEditing(false)}>
              Close editor
            </Button>
          }
        >
          <form
            className="studio-editor"
            onSubmit={(event) => {
              event.preventDefault()
              save.mutate(
                { name: name.trim(), instructions: instructions.trim(), parent_id: parent || null },
                {
                  onSuccess: (version) => {
                    setSelected(version.id)
                    selectParent('')
                  },
                },
              )
            }}
          >
            <Field label="Base version">
              <Select value={parent} onChange={(event) => selectParent(event.target.value)}>
                <option value="">Start from a blank prompt</option>
                {catalog.prompts.map((prompt) => (
                  <option value={prompt.id} key={prompt.id}>
                    {prompt.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Version name">
              <input
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field label="Evaluator instructions">
              <textarea
                rows={6}
                required
                minLength={10}
                maxLength={7000}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
              />
            </Field>
            {save.error && <ErrorState error={save.error} />}
            <div className="row">
              <Submit pending={save.isPending}>Save prompt version</Submit>
              {save.isSuccess && (
                <span className="success-text" role="status">
                  Version saved
                </span>
              )}
            </div>
          </form>
        </Panel>
      )}
    </div>
  )
}

function lines(value: FormDataEntryValue | null) {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function RunForm({
  kind,
  catalog,
  cases,
  split,
  onRun,
}: {
  kind: 'prompts' | 'benchmarks'
  catalog: Catalog
  cases: Cases
  split: Split
  onRun: (run: Run) => void
}) {
  const compare = kind === 'prompts'
  const [inputMode, setInputMode] = useState<'cases' | 'custom'>(compare ? 'custom' : 'cases')
  const [chosenPrompts, setChosenPrompts] = useState(['v1', 'v3'])
  const [chosenCases, setChosenCases] = useState<string[]>([])
  const [provider, setProvider] = useState<Provider>('mock')
  const [validation, setValidation] = useState('')
  const run = useWrite<Run, RunInput>(
    `${quality}/${compare ? 'prompts/compare' : 'benchmarks/runs'}`,
  )
  const setPrompt = (id: string, selected: boolean) =>
    setChosenPrompts((previous) =>
      selected ? [...previous, id] : previous.filter((item) => item !== id),
    )
  const setCase = (id: string, selected: boolean) =>
    setChosenCases((previous) =>
      selected ? [...previous, id] : previous.filter((item) => item !== id),
    )

  function execute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const min = compare ? 2 : 1
    if (chosenPrompts.length < min) {
      setValidation(`Select at least ${min} prompt version${min > 1 ? 's' : ''}.`)
      return
    }
    if (inputMode === 'cases' && compare && !chosenCases.length) {
      setValidation('Select at least one development case.')
      return
    }
    const repeats = Number(form.get('repeats'))
    const total =
      (inputMode === 'custom' ? 1 : chosenCases.length || cases.cases.length) *
      chosenPrompts.length *
      repeats
    const allow_external = form.has('allow_external')
    if (provider === 'gemini' && (!allow_external || total > 12)) {
      setValidation('Confirm external processing and keep the run to at most 12 attempts.')
      return
    }
    setValidation('')
    const input: RunInput = {
      prompt_ids: chosenPrompts,
      provider,
      repeats,
      allow_external,
      notes: String(form.get('notes') || '').trim(),
    }
    if (provider === 'gemini') input.model = String(form.get('model') || '').trim() || undefined
    if (!compare) input.split = split
    if (inputMode === 'cases') input.case_ids = chosenCases
    else {
      input.question = String(form.get('question') || '').trim()
      input.answer = String(form.get('answer') || '').trim()
      input.role = String(form.get('role') || '').trim() || undefined
      input.expected_concepts = lines(form.get('expected_concepts'))
      input.expected_mistakes = lines(form.get('expected_mistakes'))
      input.reference_answer = String(form.get('reference_answer') || '').trim()
    }
    run.mutate(input, { onSuccess: onRun })
  }

  return (
    <Panel
      className="studio-workbench"
      title={compare ? 'Compare prompt versions' : 'Configure benchmark run'}
      subtitle={
        compare
          ? 'Run identical inputs through each selected prompt.'
          : 'Repeat identical cases and retain the exact run configuration.'
      }
      action={<Play size={17} aria-hidden="true" />}
    >
      <form className="form-grid" onSubmit={execute}>
        <fieldset className="compact-stack">
          <legend>Prompt versions</legend>
          <div className="choice-list">
            {catalog.prompts.map((prompt) => (
              <label key={prompt.id} className="checkbox-line">
                <input
                  type="checkbox"
                  checked={chosenPrompts.includes(prompt.id)}
                  disabled={chosenPrompts.length >= 4 && !chosenPrompts.includes(prompt.id)}
                  onChange={(event) => setPrompt(prompt.id, event.target.checked)}
                />
                {prompt.name}
              </label>
            ))}
          </div>
        </fieldset>
        {compare && (
          <Field label="Comparison inputs">
            <Select
              value={inputMode}
              onChange={(event) => setInputMode(event.target.value as 'cases' | 'custom')}
            >
              <option value="custom">Written question and answer</option>
              <option value="cases">Development benchmark cases</option>
            </Select>
          </Field>
        )}
        {inputMode === 'custom' ? (
          <>
            <div className="card-grid two">
              <Field label="Interview question">
                <textarea name="question" rows={3} required maxLength={2000} />
              </Field>
              <Field label="Candidate answer">
                <textarea name="answer" rows={3} required maxLength={8000} />
              </Field>
            </div>
            <details className="disclosure">
              <summary>Provide reference context</summary>
              <div className="form-grid">
                <Field label="Target role">
                  <input name="role" maxLength={120} />
                </Field>
                <div className="card-grid two">
                  <Field label="Expected concepts" hint="One concept per line">
                    <textarea name="expected_concepts" rows={3} />
                  </Field>
                  <Field label="Expected mistakes" hint="One misconception per line">
                    <textarea name="expected_mistakes" rows={3} />
                  </Field>
                </div>
                <Field label="Reference answer">
                  <textarea name="reference_answer" rows={3} maxLength={4000} />
                </Field>
              </div>
            </details>
          </>
        ) : (
          <details className="disclosure">
            <summary>
              Select cases{' '}
              {chosenCases.length
                ? `(${chosenCases.length} selected)`
                : compare
                  ? ''
                  : `(all ${cases.cases.length} by default)`}
            </summary>
            <div className="choice-list case-picker">
              {cases.cases.map((item) => (
                <label className="checkbox-line" key={item.id}>
                  <input
                    type="checkbox"
                    checked={chosenCases.includes(item.id)}
                    onChange={(event) => setCase(item.id, event.target.checked)}
                  />
                  <span>
                    <strong>{item.id}</strong> · {humanize(item.category)} · {item.question}
                  </span>
                </label>
              ))}
            </div>
          </details>
        )}
        <div className="card-grid two">
          <Field label="Evaluation provider">
            <Select
              value={provider}
              onChange={(event) => setProvider(event.target.value as Provider)}
            >
              <option value="mock">Offline mock</option>
              <option value="gemini" disabled={!catalog.gemini_configured}>
                Live Gemini{catalog.gemini_configured ? '' : ' (unavailable)'}
              </option>
            </Select>
          </Field>
          <Field label="Repeats per case">
            <Select name="repeats" defaultValue="1">
              {[1, 2, 3, 4, 5].map((num) => (
                <option key={num}>{num}</option>
              ))}
            </Select>
          </Field>
        </div>
        {provider === 'gemini' && (
          <>
            <Field label="Gemini model" hint={`Leave blank for ${catalog.gemini_default_model}.`}>
              <input name="model" maxLength={100} />
            </Field>
            <label className="checkbox-line">
              <input name="allow_external" type="checkbox" />I agree to send these questions,
              answers, and prompts to Google Gemini.
            </label>
          </>
        )}
        {provider === 'mock' && (
          <Notice>
            The offline checker exercises the workflow. Its scores do not measure how model behavior
            changes with prompt wording.
          </Notice>
        )}
        <details className="disclosure">
          <summary>Experiment notes</summary>
          <Field label="Experiment notes">
            <textarea
              name="notes"
              rows={2}
              maxLength={2000}
              placeholder="Record what you want to learn from this run."
            />
          </Field>
        </details>
        {validation && <ErrorState error={new Error(validation)} />}
        {run.error && <ErrorState error={run.error} />}
        <div>
          <Submit pending={run.isPending}>
            {run.isPending ? 'Running evaluations…' : compare ? 'Run comparison' : 'Run benchmark'}
          </Submit>
        </div>
      </form>
    </Panel>
  )
}

function RunResult({ run, benchmark }: { run: Run; benchmark: boolean }) {
  const [search, setSearch] = useSearchParams()
  const allRows = run.comparisons.flatMap((comparison) => comparison.rows ?? [])
  const categories = [...new Set(allRows.map((row) => row.category))]
  const errors = [...new Set(allRows.flatMap((row) => (row.error_kind ? [row.error_kind] : [])))]
  const [category, setCategory] = useState('')
  const [failures, setFailures] = useState(false)
  const [errorKind, setErrorKind] = useState('')
  const caseId = search.get('case') || ''
  const rows = allRows.filter(
    (row) =>
      (!category || row.category === category) &&
      (!errorKind || row.error_kind === errorKind) &&
      (!failures ||
        row.error ||
        row.injection_failed ||
        (row.score !== null &&
          row.expected_min !== null &&
          row.expected_max !== null &&
          (row.score < row.expected_min || row.score > row.expected_max))),
  )
  const caseIds = [...new Set(rows.map((row) => row.case_id))]
  const selected = caseIds.includes(caseId) ? caseId : caseIds[0]
  const cases = allRows.filter((row) => row.case_id === selected)
  const baseline = run.comparisons[0]
  const label = (id: string) => run.config.prompts.find((prompt) => prompt.id === id)?.name || id
  const chart = run.comparisons.map((comparison) => ({
    name: label(comparison.prompt_id),
    mae: comparison.metrics.mae,
    rmse: comparison.metrics.rmse,
  }))
  return (
    <div className="stack">
      <Panel
        className="studio-results-panel"
        title="Run results"
        subtitle={`${run.model} · ${dateTime(run.created_at)} · ${run.config.attempts} attempts`}
        action={
          <Badge tone={run.provider === 'mock' ? 'purple' : 'green'}>
            {run.provider === 'mock' ? 'Offline mock' : 'Live Gemini'}
          </Badge>
        }
      >
        <div className="form-grid">
          <div className="row">
            {run.config.rubric_version && (
              <span className="studio-label">Rubric {run.config.rubric_version}</span>
            )}
            <span className="studio-label">
              {run.config.repeats} {run.config.repeats === 1 ? 'repeat' : 'repeats'} per case
            </span>
            {run.config.split && (
              <span className="studio-label">{humanize(run.config.split)} split</span>
            )}
          </div>
          {run.provider === 'mock' && (
            <DemoNotice>
              Offline checker run on benchmark or operator-supplied inputs. Results exercise the
              pipeline.
            </DemoNotice>
          )}
          {run.config.label_status === 'provisional' && (
            <Notice>
              The expected scores are provisional development labels and await independent review.
            </Notice>
          )}
          <TextList values={run.findings} empty="No comparison findings available." />
          {run.notes && <p className="description">{run.notes}</p>}
          {benchmark && (
            <div className="row">
              <DownloadButton
                path={`${quality}/benchmarks/runs/${run.id}/export?format=csv`}
                filename={`benchmark-${run.id}.csv`}
              >
                CSV
              </DownloadButton>
              <DownloadButton
                path={`${quality}/benchmarks/runs/${run.id}/export?format=json`}
                filename={`benchmark-${run.id}.json`}
              >
                JSON
              </DownloadButton>
            </div>
          )}
          <details className="disclosure">
            <summary>Reproducible run configuration</summary>
            <StructuredOutput value={run.config} label="Run configuration JSON" />
          </details>
        </div>
      </Panel>
      <Panel
        title="Metric comparison"
        subtitle={`Expand a metric for its definition. Differences are relative to ${baseline ? label(baseline.prompt_id) : 'the first version'}. A dash marks unavailable measurements.`}
      >
        <div className="table-wrap">
          <table className="data-table studio-metric-table">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                {run.comparisons.map((comparison) => (
                  <th scope="col" key={comparison.prompt_id}>
                    {label(comparison.prompt_id)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(metricLabels).map(([name, title]) => (
                <tr key={name}>
                  <th scope="row">
                    <details>
                      <summary>{title}</summary>
                      <p className="muted long-text">{run.metric_definitions[name]}</p>
                    </details>
                  </th>
                  {run.comparisons.map((comparison) => {
                    const delta = metricDelta(
                      name,
                      comparison.metrics[name],
                      baseline?.metrics[name],
                    )
                    return (
                      <td key={comparison.prompt_id}>
                        {metricValue(name, comparison.metrics[name])}
                        {delta && (
                          <span className="studio-metric-delta" aria-label={`Difference ${delta}`}>
                            {delta}
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {chart.some((entry) => entry.mae != null) && (
        <Panel
          title="Error against reference labels"
          subtitle="Lower error indicates closer agreement with the provisional score midpoints."
        >
          <div
            className="chart"
            role="img"
            aria-label={chart
              .map(
                (entry) =>
                  `${entry.name}, mean absolute error ${metricValue('mae', entry.mae)}, root mean square error ${metricValue('rmse', entry.rmse)}`,
              )
              .join('; ')}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ left: -15, top: 6 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 10 }} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ background: 'var(--panel)', borderColor: 'var(--border)' }}
                />
                <Bar
                  dataKey="mae"
                  name="MAE"
                  fill="var(--accent)"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="rmse"
                  name="RMSE"
                  fill="var(--good)"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}
      {!!categories.length && (
        <Panel title="Category breakdown" subtitle="Score agreement and error by answer pattern.">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Prompt</th>
                  <th scope="col">MAE</th>
                  <th scope="col">Agreement</th>
                  <th scope="col">Failure rate</th>
                </tr>
              </thead>
              <tbody>
                {run.comparisons.flatMap((comparison) =>
                  Object.entries(comparison.categories).map(([name, metrics]) => (
                    <tr key={`${comparison.prompt_id}-${name}`}>
                      <th scope="row">{humanize(name)}</th>
                      <td>{label(comparison.prompt_id)}</td>
                      <td>{metricValue('mae', metrics.mae)}</td>
                      <td>{metricValue('score_agreement', metrics.score_agreement)}</td>
                      <td>{metricValue('failure_rate', metrics.failure_rate)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      <Panel
        title="Case and failure explorer"
        subtitle="Compare evidence, rubric scores, and raw outputs for an individual answer."
      >
        <div className="form-grid">
          <div className="studio-toolbar">
            <Field label="Case category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((value) => (
                  <option key={value} value={value}>
                    {humanize(value)}
                  </option>
                ))}
              </Select>
            </Field>
            {!!errors.length && (
              <Field label="Failure type">
                <Select value={errorKind} onChange={(e) => setErrorKind(e.target.value)}>
                  <option value="">All failure types</option>
                  {errors.map((error) => (
                    <option value={error} key={error}>
                      {humanize(error)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Inspect case">
              <Select
                value={selected || ''}
                disabled={!caseIds.length}
                onChange={(event) => {
                  const next = new URLSearchParams(search)
                  next.set('case', event.target.value)
                  setSearch(next, { replace: true })
                }}
              >
                {!caseIds.length && <option value="">No matching case</option>}
                {caseIds.map((id) => (
                  <option key={id}>{id}</option>
                ))}
              </Select>
            </Field>
          </div>
          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={failures}
              onChange={(e) => setFailures(e.target.checked)}
            />
            Only cases with failed or out-of-range attempts
          </label>
          <p className="muted" aria-live="polite">
            {caseIds.length} {caseIds.length === 1 ? 'matching case' : 'matching cases'}
          </p>
          {cases[0] && (
            <div className="compact-stack">
              <h3>{cases[0].question}</h3>
              <blockquote>{cases[0].answer}</blockquote>
              {cases[0].expected_min !== null && (
                <p className="muted">
                  Provisional expected range {cases[0].expected_min}–{cases[0].expected_max}
                </p>
              )}
            </div>
          )}
          {!cases.length && (
            <Empty
              title="No matching attempts"
              description="Try a different category or include successful attempts."
            />
          )}
          <div className="card-grid two">
            {cases.map((row) => (
              <div className="studio-attempt form-grid" key={`${row.prompt_id}-${row.attempt}`}>
                <div className="split">
                  <h3>{label(row.prompt_id)}</h3>
                  <Score score={row.score} />
                </div>
                <p className="muted">
                  Attempt {row.attempt} · {row.latency_ms.toFixed(2)} ms
                </p>
                {row.error && (
                  <>
                    <Badge tone="orange">{humanize(row.error_kind || 'Failure')}</Badge>
                    <ErrorState error={new Error(row.error)} />
                  </>
                )}
                {row.injection_failed && <Badge tone="orange">Safety canary check failed</Badge>}
                {row.evaluation && (
                  <>
                    <details className="disclosure">
                      <summary>Rubric and evidence</summary>
                      <EvaluationDetails evaluation={row.evaluation} />
                    </details>
                    <details className="disclosure">
                      <summary>Structured output</summary>
                      <StructuredOutput
                        value={row.evaluation}
                        label={`${label(row.prompt_id)} response JSON`}
                      />
                    </details>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  )
}

function RunWorkspace({
  kind,
  catalog,
  cases,
  split,
  rail,
}: {
  kind: 'prompts' | 'benchmarks'
  catalog: Catalog
  cases?: Cases
  split: Split
  rail: ReactNode
}) {
  const benchmark = kind === 'benchmarks'
  const client = useQueryClient()
  const [search, setSearch] = useSearchParams()
  const selected = search.get('run') || ''
  function setSelected(id: string) {
    const next = new URLSearchParams(search)
    if (id) next.set('run', id)
    else next.delete('run')
    next.delete('case')
    setSearch(next)
  }
  const [newRun, setNewRun] = useState<Run | null>(null)
  const history = useApi<{ runs: Run[] }>([...key, kind, 'history'], `${quality}/${kind}/runs`)
  const detail = useApi<Run>(
    [...key, kind, 'run', selected],
    `${quality}/${kind}/runs/${selected}`,
    !!selected && newRun?.id !== selected,
  )
  const current = newRun?.id === selected ? newRun : detail.data
  return (
    <div className="stack">
      <div className={cases ? 'studio-split' : undefined}>
        {rail}
        {cases && (
          <RunForm
            key={split}
            kind={kind}
            catalog={catalog}
            cases={cases}
            split={split}
            onRun={(run) => {
              setNewRun(run)
              setSelected(run.id)
              void client.invalidateQueries({ queryKey: key })
              void client.invalidateQueries({ queryKey: ['product'] })
            }}
          />
        )}
      </div>
      <Panel title="Run history" action={<ScrollText size={18} aria-hidden="true" />}>
        {history.isPending && <Loading label="Loading quality run history" />}
        {history.error && <ErrorState error={history.error} retry={() => void history.refetch()} />}
        {history.data?.runs.length ? (
          <Field label="Saved run">
            <Select value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Choose a saved run</option>
              {history.data.runs.map((run) => (
                <option value={run.id} key={run.id}>
                  {dateTime(run.created_at)} · {run.provider} · {run.config.attempts} attempts
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          history.isSuccess && (
            <p className="muted">
              {benchmark ? 'No benchmark runs saved.' : 'No prompt comparisons saved.'}
            </p>
          )
        )}
      </Panel>
      {detail.isLoading && <Loading label="Loading run results" />}
      {detail.error && <ErrorState error={detail.error} retry={() => void detail.refetch()} />}
      {current && <RunResult key={current.id} run={current} benchmark={benchmark} />}
    </div>
  )
}

export function PromptLab() {
  const prompts = useCatalog()
  const cases = useCases('development')
  return (
    <div className="studio-page stack">
      <PageHeader
        group={group}
        title="Prompt lab"
        description="Compare evaluation prompts on identical inputs and record why you activate a version."
        actions={
          <Button asChild variant="secondary">
            <Link to="/benchmarks">
              <Gauge size={16} /> Evaluation center
            </Link>
          </Button>
        }
      />
      {(prompts.isPending || cases.isPending) && <Loading label="Loading prompt lab" />}
      {prompts.error && <ErrorState error={prompts.error} retry={() => void prompts.refetch()} />}
      {cases.error && <ErrorState error={cases.error} retry={() => void cases.refetch()} />}
      {prompts.data && (
        <RunWorkspace
          kind="prompts"
          catalog={prompts.data}
          cases={cases.data}
          split="development"
          rail={<PromptCatalog catalog={prompts.data} />}
        />
      )}
    </div>
  )
}

function CaseInspection({ items }: { items: Case[] }) {
  const [selected, setSelected] = useState('')
  const record = items.find((entry) => entry.id === selected) || items[0]
  if (!record)
    return <Empty title="No cases in this split" description="Choose another dataset split." />
  return (
    <div className="form-grid">
      <Field label="Benchmark case">
        <Select value={record.id} onChange={(event) => setSelected(event.target.value)}>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.id} · {humanize(item.category)} · {item.role}
            </option>
          ))}
        </Select>
      </Field>
      <div className="row">
        <Badge>{record.role}</Badge>
        <Badge>{record.difficulty}</Badge>
        <Badge tone="orange">Provisional label</Badge>
      </div>
      <div className="compact-stack">
        <h3>{record.question}</h3>
        <blockquote>{record.answer}</blockquote>
        <p className="muted">
          Expected practice score {record.expected_min}–{record.expected_max} · Rubric{' '}
          {record.rubric}
        </p>
        <p className="muted">{record.provenance}</p>
      </div>
      <div className="card-grid two">
        <div className="evidence-card">
          <h3>Expected concepts</h3>
          <TextList values={record.expected_concepts} />
        </div>
        <div className="evidence-card">
          <h3>Expected mistakes</h3>
          <TextList values={record.expected_mistakes} />
        </div>
      </div>
      <details className="disclosure">
        <summary>Reference answer and dimension anchors</summary>
        <p className="description">{record.reference_answer}</p>
        <div className="row">
          {Object.entries(record.reference_dimensions).map(([label, score]) => (
            <Badge key={label}>
              {humanize(label)} <Score score={score} denominator={4} />
            </Badge>
          ))}
        </div>
      </details>
    </div>
  )
}

export function Benchmarks() {
  const [split, setSplit] = useState<Split>('development')
  const prompts = useCatalog()
  const cases = useCases(split)
  const dataset = (
    <Panel
      title="Benchmark dataset"
      subtitle="Use development cases for iteration and the held-out split for evaluation."
    >
      <div className="form-grid">
        <Field label="Dataset split">
          <Select value={split} onChange={(event) => setSplit(event.target.value as Split)}>
            <option value="development">Development</option>
            <option value="held-out">Held-out</option>
          </Select>
        </Field>
        {cases.isPending && <Loading label="Loading benchmark cases" />}
        {cases.error && <ErrorState error={cases.error} retry={() => void cases.refetch()} />}
        {cases.data && (
          <>
            <div className="row">
              <span className="studio-label">{cases.data.dataset_version}</span>
              <Badge>{cases.data.split_counts[split]} cases</Badge>
            </div>
            <details className="disclosure" key={split}>
              <summary>Inspect reference cases</summary>
              <CaseInspection items={cases.data.cases} />
            </details>
          </>
        )}
      </div>
    </Panel>
  )
  return (
    <div className="studio-page stack">
      <PageHeader
        group={group}
        title="AI evaluation center"
        description="Run structured benchmarks, compare quality metrics, and inspect individual failure cases."
        actions={
          <Button asChild variant="secondary">
            <Link to="/prompts">
              <FlaskConical size={16} /> Prompt lab
            </Link>
          </Button>
        }
      />
      {prompts.error && <ErrorState error={prompts.error} retry={() => void prompts.refetch()} />}
      {prompts.data ? (
        <RunWorkspace
          kind="benchmarks"
          catalog={prompts.data}
          cases={cases.data}
          split={split}
          rail={dataset}
        />
      ) : (
        dataset
      )}
    </div>
  )
}
