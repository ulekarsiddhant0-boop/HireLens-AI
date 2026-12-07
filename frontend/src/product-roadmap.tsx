import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useApi, useWrite, type Scope } from './api'
import {
  Badge,
  Button,
  DownloadButton,
  Empty,
  ErrorState,
  Field,
  Loading,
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
  numberOrNull,
  product,
  productGroup,
  productKey,
  text,
  useEvidenceAnchor,
  useScope,
  type Evidence,
} from './product-common'

const horizons = ['now', 'next', 'later']
const statuses = ['proposed', 'planned', 'in_progress', 'shipped', 'parked']
const moscow = ['must', 'should', 'could', 'wont']
const rice = [
  { key: 'reach', label: 'Reach', min: 0, max: 10_000_000, step: 1 },
  { key: 'impact', label: 'Impact', min: 0, max: 3, step: 0.1 },
  { key: 'confidence', label: 'Confidence', min: 0, max: 100, step: 1 },
  { key: 'effort', label: 'Effort', min: 0.01, max: 100_000, step: 0.01 },
] as const
const specificationFields = [
  ['audience', 'Target audience', false],
  ['objective', 'Product objective', false],
  ['solution', 'Proposed solution', false],
  ['evidence', 'Supporting evidence', true],
  ['user_stories', 'User stories', true],
  ['requirements', 'Functional requirements', true],
  ['acceptance_criteria', 'Acceptance criteria', true],
  ['success_metrics', 'Success metrics', true],
  ['guardrails', 'Guardrail metrics', true],
  ['non_goals', 'Non-goals', true],
  ['dependencies', 'Dependencies', true],
  ['risks', 'Risks', true],
  ['release_criteria', 'Release criteria', true],
] as const

type Specification = { title: string; user_problem: string } & Record<
  (typeof specificationFields)[number][0],
  string | string[]
>
type FeatureInput = {
  title: string
  user_problem: string
  reach: number | null
  impact: number | null
  confidence: number | null
  effort: number | null
  horizon: string
  status: string
  moscow: string
  evidence: Evidence[]
  dependencies: string[]
  feasibility: string
  success_metric: string
  acceptance_criteria: string[]
  decision: string
}
type Feature = FeatureInput & {
  id: string
  rice_score: number | null
  specification: Specification | null
  history: { action: string; at?: string; changes: Record<string, unknown> }[]
}
type RoadmapData = { items: Feature[]; rice_definitions: Record<string, string> }
type EvidenceOption = Evidence & { label: string }

function EvidencePicker({
  value,
  onChange,
}: {
  value: Evidence[]
  onChange: (evidence: Evidence[]) => void
}) {
  const [source, setSource] = useState<Evidence['kind']>('research')
  const [chosen, setChosen] = useState('')
  const research = useApi<{ insights: { id: string; title: string }[] }>(
    [...productKey, 'research', 'live'],
    `${product}/research?scope=live`,
    source === 'research',
  )
  const feedback = useApi<{ items: { id: string; text: string }[] }>(
    [...productKey, 'feedback', 'live'],
    `${product}/feedback?scope=live`,
    source === 'feedback',
  )
  const quality = useApi<{ runs: { id: string; created_at: string; provider: string }[] }>(
    ['quality', 'benchmarks', 'history'],
    '/quality/benchmarks/runs',
    source === 'benchmark',
  )
  const analytics = useApi<{ metrics: { key: string; label: string }[] }>(
    [...productKey, 'analytics', 'default-metrics'],
    `${product}/analytics?scope=live`,
    source === 'analytics',
  )
  const experiments = useApi<{ items: { id: string; name: string }[] }>(
    [...productKey, 'experiments', 'live'],
    `${product}/experiments?scope=live`,
    source === 'experiment',
  )
  const query = { research, feedback, benchmark: quality, analytics, experiment: experiments }[
    source
  ]
  const records = {
    research: research.data?.insights.map((entry) => ({ id: entry.id, label: entry.title })),
    feedback: feedback.data?.items.map((entry) => ({
      id: entry.id,
      label: entry.text.slice(0, 90),
    })),
    benchmark: quality.data?.runs.map((entry) => ({
      id: entry.id,
      label: `${entry.provider} benchmark · ${dateTime(entry.created_at)}`,
    })),
    analytics: analytics.data?.metrics.map((entry) => ({ id: entry.key, label: entry.label })),
    experiment: experiments.data?.items.map((entry) => ({ id: entry.id, label: entry.name })),
  }[source]
  const choices: EvidenceOption[] = (records || [])
    .map((entry) => ({ ...entry, kind: source }))
    .filter(
      (entry) =>
        !value.some((evidence) => evidence.kind === entry.kind && evidence.id === entry.id),
    )
  return (
    <fieldset className="compact-stack">
      <legend>Link supporting evidence</legend>
      <div className="filter-row">
        <Field label="Evidence type">
          <Select
            value={source}
            onChange={(event) => {
              setSource(event.target.value as Evidence['kind'])
              setChosen('')
            }}
          >
            <Options items={['research', 'feedback', 'benchmark', 'analytics', 'experiment']} />
          </Select>
        </Field>
        <Field label="Evidence record">
          <Select
            value={chosen}
            disabled={!choices.length}
            onChange={(event) => setChosen(event.target.value)}
          >
            <option value="">
              {query.isLoading
                ? 'Loading evidence'
                : choices.length
                  ? 'Choose evidence'
                  : 'No available records'}
            </option>
            {choices.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          size="small"
          variant="secondary"
          disabled={!chosen || value.length >= 25}
          onClick={() => {
            onChange([...value, { kind: source, id: chosen }])
            setChosen('')
          }}
        >
          Add evidence
        </Button>
      </div>
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {value.map((entry) => (
        <div className="split" key={`${entry.kind}-${entry.id}`}>
          <ProductEvidence
            type={entry.kind}
            id={entry.id}
            scope="live"
            label={`${humanize(entry.kind)} · ${entry.id}`}
          />
          <Button
            variant="ghost"
            size="small"
            onClick={() => onChange(value.filter((item) => item !== entry))}
          >
            Remove
          </Button>
        </div>
      ))}
    </fieldset>
  )
}

function FeatureForm({
  feature,
  features,
  definitions,
  onSaved,
}: {
  feature?: Feature
  features: Feature[]
  definitions: Record<string, string>
  onSaved?: () => void
}) {
  const [evidence, setEvidence] = useState(feature?.evidence || [])
  const save = useWrite<Feature, FeatureInput>(
    `${product}/roadmap${feature ? '/' + feature.id : ''}`,
    feature ? 'PATCH' : 'POST',
    [productKey],
  )
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    save.mutate(
      {
        title: text(values, 'title'),
        user_problem: text(values, 'problem'),
        reach: numberOrNull(values, 'reach'),
        impact: numberOrNull(values, 'impact'),
        confidence: numberOrNull(values, 'confidence'),
        effort: numberOrNull(values, 'effort'),
        horizon: text(values, 'horizon'),
        status: text(values, 'status'),
        moscow: text(values, 'moscow'),
        feasibility: text(values, 'feasibility'),
        success_metric: text(values, 'metric'),
        acceptance_criteria: bullets(values, 'criteria'),
        decision: text(values, 'decision'),
        dependencies: values.getAll('dependencies').map(String),
        evidence,
      },
      { onSuccess: onSaved },
    )
  }
  return (
    <form className="form-grid" onSubmit={submit}>
      <Field label="Feature title">
        <input name="title" defaultValue={feature?.title} required maxLength={160} />
      </Field>
      <Field label="User problem">
        <textarea name="problem" rows={3} defaultValue={feature?.user_problem} required />
      </Field>
      <div className="card-grid three">
        <Field label="Horizon">
          <Select name="horizon" defaultValue={feature?.horizon || 'later'}>
            <Options items={horizons} />
          </Select>
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={feature?.status || 'proposed'}>
            <Options items={statuses} />
          </Select>
        </Field>
        <Field label="MoSCoW">
          <Select name="moscow" defaultValue={feature?.moscow || 'could'}>
            {moscow.map((value) => (
              <option key={value} value={value}>
                {value === 'wont' ? 'Won’t have' : `${humanize(value)} have`}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <fieldset className="compact-stack">
        <legend>RICE inputs</legend>
        <p className="muted">{definitions.formula}</p>
        <div className="card-grid four">
          {rice.map(({ key, label, min, max, step }) => (
            <Field key={key} label={label} hint={definitions[key]}>
              <input
                name={key}
                type="number"
                min={min}
                max={max}
                step={step}
                defaultValue={feature?.[key] ?? ''}
              />
            </Field>
          ))}
        </div>
      </fieldset>
      <EvidencePicker value={evidence} onChange={setEvidence} />
      <details className="disclosure">
        <summary>Feasibility, dependencies, and release criteria</summary>
        <div className="form-grid">
          <Field label="Technical feasibility">
            <textarea name="feasibility" rows={3} defaultValue={feature?.feasibility} />
          </Field>
          <Field label="Success metric">
            <input name="metric" defaultValue={feature?.success_metric} />
          </Field>
          <Field label="Acceptance criteria" hint="One criterion per line.">
            <textarea
              name="criteria"
              rows={3}
              defaultValue={feature?.acceptance_criteria?.join('\n')}
            />
          </Field>
          <fieldset className="compact-stack">
            <legend>Dependencies</legend>
            {features
              .filter(({ id }) => id !== feature?.id)
              .map((item) => (
                <label key={item.id} className="checkbox-line">
                  <input
                    type="checkbox"
                    name="dependencies"
                    value={item.id}
                    defaultChecked={feature?.dependencies?.includes(item.id)}
                  />
                  {item.title}
                </label>
              ))}
            {!features.some(({ id }) => id !== feature?.id) && (
              <p className="muted">No other proposals available.</p>
            )}
          </fieldset>
          <Field label="Prioritization decision">
            <textarea name="decision" rows={3} defaultValue={feature?.decision} />
          </Field>
        </div>
      </details>
      {save.error && <ErrorState error={save.error} />}
      <div className="row">
        <Submit pending={save.isPending}>
          {feature ? 'Save proposal changes' : 'Create proposal'}
        </Submit>
        {save.isSuccess && (
          <span role="status" className="success-text">
            Proposal saved
          </span>
        )}
      </div>
    </form>
  )
}

function SpecificationForm({ feature }: { feature: Feature }) {
  const save = useWrite<Specification, Specification>(
    `${product}/roadmap/${feature.id}/specification`,
    'PUT',
    [productKey],
  )
  const existing = feature.specification
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        const content = Object.fromEntries(
          specificationFields.map(([key, , list]) => [
            key,
            list ? bullets(values, key) : text(values, key),
          ]),
        )
        save.mutate({
          ...content,
          title: text(values, 'title'),
          user_problem: text(values, 'problem'),
        } as Specification)
      }}
    >
      <Field label="Specification title">
        <input
          required
          name="title"
          defaultValue={existing?.title || feature.title}
          maxLength={160}
        />
      </Field>
      <Field label="Specification problem">
        <textarea
          required
          name="problem"
          defaultValue={existing?.user_problem || feature.user_problem}
          rows={3}
        />
      </Field>
      <div className="card-grid two">
        {specificationFields.map(([key, label, list]) => {
          const value =
            existing?.[key] ??
            (key === 'evidence'
              ? feature.evidence.map((entry) => `${entry.kind}:${entry.id}`)
              : key === 'acceptance_criteria'
                ? feature.acceptance_criteria
                : key === 'success_metrics' && feature.success_metric
                  ? [feature.success_metric]
                  : '')
          return (
            <Field label={label} hint={list ? 'One entry per line.' : undefined} key={key}>
              <textarea
                name={key}
                rows={2}
                defaultValue={Array.isArray(value) ? value.join('\n') : value}
              />
            </Field>
          )
        })}
      </div>
      {save.error && <ErrorState error={save.error} />}
      <div className="row">
        <Submit pending={save.isPending}>Save specification</Submit>
        {save.isSuccess && (
          <span role="status" className="success-text">
            Specification saved
          </span>
        )}
      </div>
    </form>
  )
}

function SpecRead({ spec }: { spec: Specification }) {
  return (
    <div className="compact-stack">
      <h3>{spec.title}</h3>
      <p className="description">{spec.user_problem}</p>
      <div className="card-grid two">
        {specificationFields.map(([key, label]) => {
          const value = spec[key]
          if (!value?.length) return null
          return (
            <div className="evidence-card compact-stack" key={key}>
              <h3>{label}</h3>
              {Array.isArray(value) ? (
                <TextList values={value} />
              ) : (
                <p className="description">{value}</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function FeatureDetail({
  feature,
  all,
  scope,
  definitions,
}: {
  feature: Feature
  all: Feature[]
  scope: Scope
  definitions: Record<string, string>
}) {
  return (
    <details id={feature.id} className="disclosure anchor-target">
      <summary>
        <span className="dimension-heading">
          <span>{feature.title}</span>
          <Badge tone="purple">RICE {feature.rice_score ?? 'pending'}</Badge>
        </span>
      </summary>
      <div className="form-grid">
        <p className="description">{feature.user_problem}</p>
        <div className="row">
          <Status value={feature.status} />
          <Badge>{humanize(feature.horizon)}</Badge>
          <Badge>{feature.moscow === 'wont' ? 'Won’t' : humanize(feature.moscow)} have</Badge>
        </div>
        <div className="row">
          {rice.map(({ key, label }) => (
            <Badge key={key}>
              {label} {feature[key] ?? '—'}
              {key === 'confidence' && feature[key] !== null ? '%' : ''}
            </Badge>
          ))}
        </div>
        {!!feature.evidence.length && (
          <div className="compact-stack">
            <h3>Supporting evidence</h3>
            <ul className="studio-trace">
              {feature.evidence.map((entry) => (
                <li key={`${entry.kind}-${entry.id}`}>
                  <ProductEvidence type={entry.kind} id={entry.id} scope={scope} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {!!feature.dependencies.length && (
          <div className="compact-stack">
            <h3>Dependencies</h3>
            <div className="row">
              {feature.dependencies.map((id) => (
                <ProductEvidence
                  key={id}
                  id={id}
                  type="feature"
                  scope={scope}
                  label={all.find((item) => item.id === id)?.title || id}
                />
              ))}
            </div>
          </div>
        )}
        {feature.decision && (
          <div className="compact-stack">
            <h3>Prioritization decision</h3>
            <p className="description">{feature.decision}</p>
          </div>
        )}
        {feature.feasibility && (
          <div className="compact-stack">
            <h3>Technical feasibility</h3>
            <p className="description">{feature.feasibility}</p>
          </div>
        )}
        {feature.success_metric && (
          <div className="compact-stack">
            <h3>Success metric</h3>
            <p className="description">{feature.success_metric}</p>
          </div>
        )}
        {!!feature.acceptance_criteria.length && (
          <div className="compact-stack">
            <h3>Acceptance criteria</h3>
            <TextList values={feature.acceptance_criteria} />
          </div>
        )}
        {!!feature.history.length && (
          <details className="disclosure">
            <summary>Decision history</summary>
            <ol className="studio-timeline">
              {feature.history.map((entry, index) => (
                <li key={index} className="evidence-card">
                  <strong>{humanize(entry.action)}</strong>
                  {entry.at && (
                    <p className="muted">
                      <time dateTime={entry.at}>{dateTime(entry.at)}</time>
                    </p>
                  )}
                  <pre className="code-block">{JSON.stringify(entry.changes, null, 2)}</pre>
                </li>
              ))}
            </ol>
          </details>
        )}
        {scope === 'live' && (
          <details className="disclosure">
            <summary>Edit proposal and prioritization</summary>
            <FeatureForm feature={feature} features={all} definitions={definitions} />
          </details>
        )}
        <details className="disclosure studio-spec-drawer">
          <summary>Product specification</summary>
          <div className="form-grid">
            {feature.specification && (
              <>
                <SpecRead spec={feature.specification} />
                <DownloadButton
                  path={`${product}/roadmap/${feature.id}/specification/export?scope=${scope}`}
                  filename={`hirelens-specification-${feature.id}.md`}
                >
                  Export specification
                </DownloadButton>
              </>
            )}
            {scope === 'live' && (
              <details className="disclosure">
                <summary>
                  {feature.specification ? 'Edit specification' : 'Write specification'}
                </summary>
                <SpecificationForm feature={feature} />
              </details>
            )}
          </div>
        </details>
      </div>
    </details>
  )
}

type View = 'RICE ranking' | 'Now / Next / Later' | 'Kanban' | 'Impact / effort'
const views: View[] = ['RICE ranking', 'Now / Next / Later', 'Kanban', 'Impact / effort']

function Board({
  view,
  features,
  scope,
}: {
  view: Exclude<View, 'RICE ranking'>
  features: Feature[]
  scope: Scope
}) {
  const columns =
    view === 'Kanban'
      ? statuses.map((status) => ({
          name: humanize(status),
          entries: features.filter((feature) => feature.status === status),
        }))
      : view === 'Now / Next / Later'
        ? horizons.map((horizon) => ({
            name: humanize(horizon),
            entries: features.filter((feature) => feature.horizon === horizon),
          }))
        : [
            {
              name: 'Higher impact, lower effort',
              entries: features.filter(
                (feature) =>
                  feature.impact !== null &&
                  feature.effort !== null &&
                  feature.impact >= 1.5 &&
                  feature.effort <= 3,
              ),
            },
            {
              name: 'Higher impact, higher effort',
              entries: features.filter(
                (feature) =>
                  feature.impact !== null &&
                  feature.effort !== null &&
                  feature.impact >= 1.5 &&
                  feature.effort > 3,
              ),
            },
            {
              name: 'Lower impact, lower effort',
              entries: features.filter(
                (feature) =>
                  feature.impact !== null &&
                  feature.effort !== null &&
                  feature.impact < 1.5 &&
                  feature.effort <= 3,
              ),
            },
            {
              name: 'Lower impact, higher effort',
              entries: features.filter(
                (feature) =>
                  feature.impact !== null &&
                  feature.effort !== null &&
                  feature.impact < 1.5 &&
                  feature.effort > 3,
              ),
            },
          ]
  return (
    <div className="form-grid">
      {view === 'Impact / effort' && (
        <p className="muted">
          Higher impact starts at 1.5. Lower effort means three person-weeks or less. Proposals need
          both estimates to appear in the matrix.
        </p>
      )}
      <div className={`board ${view === 'Impact / effort' ? 'board-matrix' : ''}`}>
        {columns.map(({ name, entries }) => (
          <div className="board-column" key={name}>
            <h3>
              {name} <Badge>{entries.length}</Badge>
            </h3>
            {entries.length ? (
              entries.map((feature) => (
                <div className="evidence-card compact-stack" key={feature.id}>
                  <ProductEvidence
                    type="feature"
                    id={feature.id}
                    scope={scope}
                    label={feature.title}
                  />
                  <p className="muted">
                    {feature.rice_score == null ? 'RICE pending' : `RICE ${feature.rice_score}`}
                  </p>
                </div>
              ))
            ) : (
              <p className="muted">No proposals</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export function ProductRoadmap() {
  const { scope, switcher } = useScope()
  const [view, setView] = useState<View>('RICE ranking')
  const [form, setForm] = useState(false)
  const query = useApi<RoadmapData>(
    [...productKey, 'roadmap', scope],
    `${product}/roadmap?scope=${scope}`,
  )
  const data = query.data
  useEvidenceAnchor(!!data)
  return (
    <div className="studio-page stack">
      <PageHeader
        group={productGroup}
        title="Product roadmap"
        description="Connect evidence to feature decisions, prioritize proposals, and write implementation-ready specifications."
        actions={
          <>
            {switcher}
            {scope === 'live' && (
              <Button onClick={() => setForm(!form)}>
                {form ? 'Close proposal form' : 'New proposal'}
              </Button>
            )}
          </>
        }
      />
      <Synthetic scope={scope} />
      {query.isPending && <Loading label="Loading product roadmap" />}
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {data && (
        <>
          {scope === 'live' && form && (
            <Panel title="New feature proposal">
              <FeatureForm
                features={data.items}
                definitions={data.rice_definitions}
                onSaved={() => setForm(false)}
              />
            </Panel>
          )}
          <Panel title="Prioritization views" subtitle={data.rice_definitions.formula}>
            <div className="form-grid">
              <div className="segmented" aria-label="Roadmap view">
                {views.map((name) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={view === name}
                    onClick={() => setView(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {view !== 'RICE ranking' ? (
                <Board features={data.items} scope={scope} view={view} />
              ) : data.items.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Proposal</th>
                        <th scope="col">RICE</th>
                        <th scope="col">MoSCoW</th>
                        <th scope="col">Horizon</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((item) => (
                        <tr key={item.id}>
                          <th scope="row">
                            <ProductEvidence
                              type="feature"
                              id={item.id}
                              scope={scope}
                              label={item.title}
                            />
                          </th>
                          <td>{item.rice_score ?? 'Pending'}</td>
                          <td>{item.moscow === 'wont' ? 'Won’t' : humanize(item.moscow)} have</td>
                          <td>{humanize(item.horizon)}</td>
                          <td>
                            <Status value={item.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="No proposals yet"
                  description="Bring a validated user problem and supporting evidence into the roadmap."
                  action={
                    scope === 'live' && (
                      <Button variant="secondary" onClick={() => setForm(true)}>
                        Add a proposal
                      </Button>
                    )
                  }
                />
              )}
            </div>
          </Panel>
          <Panel
            title="Feature details"
            subtitle="Inspect evidence, decisions, and each written product specification."
          >
            <div className="studio-inbox">
              {data.items.map((item) => (
                <FeatureDetail
                  key={item.id}
                  feature={item}
                  all={data.items}
                  scope={scope}
                  definitions={data.rice_definitions}
                />
              ))}
            </div>
            {!data.items.length && (
              <p className="muted">Feature proposals will appear here after they are created.</p>
            )}
          </Panel>
          {scope === 'live' && (
            <p className="muted">
              Find source material in <Link to="/research">User research</Link>,{' '}
              <Link to="/analytics">Product analytics</Link>, or the{' '}
              <Link to="/benchmarks">AI evaluation center</Link>.
            </p>
          )}
        </>
      )}
    </div>
  )
}
