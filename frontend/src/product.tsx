import { useState, type FormEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useApi } from './api'
import {
  Button,
  DownloadButton,
  Empty,
  ErrorState,
  Field,
  Loading,
  PageHeader,
  Panel,
  Select,
  TextList,
  dateLabel,
  dateTime,
  humanize,
} from './components/ui'
import {
  ProductEvidence,
  Synthetic,
  product,
  productGroup,
  productKey,
  text,
  useEvidenceAnchor,
  useScope,
} from './product-common'
export { Research, Feedback } from './product-research'
export { ProductRoadmap } from './product-roadmap'
export { Experiments } from './product-experiments'

type Metric = {
  key: string
  label: string
  value: number | null
  unit: string
  definition: string
  numerator: number | null
  denominator: number | null
}
type Count = { label: string; count: number }
type AnalyticsData = {
  start_date: string
  end_date: string
  metrics: Metric[]
  funnel: Count[]
  time_series: { date: string; started: number; completed: number; actionable: number }[]
  adoption: Count[]
  satisfaction: Count[]
  cohorts: { week: string; candidates: number; returned: number }[]
  cohort_definition: string
  recommendations: { text: string; evidence_id: string }[]
  event_counts: Record<string, number>
  events_total: number
}

function measurement(metric: Metric) {
  if (metric.value === null) return '—'
  const value = metric.value.toLocaleString(undefined, {
    maximumFractionDigits: metric.unit === 'USD' ? 6 : 2,
  })
  return metric.unit === 'USD'
    ? `$${value}`
    : metric.unit === '%'
      ? `${value}%`
      : `${value} ${metric.unit}`
}

function Bars({ counts, funnel = false }: { counts: Count[]; funnel?: boolean }) {
  const max = Math.max(1, ...counts.map((row) => row.count))
  const initial = counts[0]?.count || 0
  return (
    <div className="bar-list">
      {counts.map((row) => (
        <div className="bar-row" key={row.label}>
          <div>
            <span>{row.label}</span>
            <strong>
              {row.count}
              {funnel && initial > 0 && (
                <small className="muted"> · {Math.round((row.count / initial) * 100)}%</small>
              )}
            </strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

const activitySeries = [
  { key: 'started', name: 'Started', color: 'var(--accent)' },
  { key: 'completed', name: 'Completed', color: 'var(--good)' },
  { key: 'actionable', name: 'Rated actionable', color: 'var(--warn)' },
] as const

function ActivityChart({ rows }: { rows: AnalyticsData['time_series'] }) {
  const [visible, setVisible] = useState(activitySeries.map(({ key }) => key))
  return (
    <div className="compact-stack">
      <div className="row studio-series" role="group" aria-label="Visible activity series">
        {activitySeries.map(({ key, name, color }) => (
          <Button
            key={key}
            size="small"
            variant="secondary"
            aria-pressed={visible.includes(key)}
            disabled={visible.length === 1 && visible.includes(key)}
            onClick={() =>
              setVisible((values) =>
                values.includes(key) ? values.filter((value) => value !== key) : [...values, key],
              )
            }
          >
            <i style={{ backgroundColor: color }} aria-hidden="true" /> {name}
          </Button>
        ))}
      </div>
      <div className="chart" aria-label="Practice activity by day" role="group">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ left: -14, right: 10 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={dateLabel}
              minTickGap={24}
              tick={{ fill: 'var(--muted)', fontSize: 10 }}
            />
            <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} />
            <Tooltip
              labelFormatter={(value) => dateLabel(String(value))}
              contentStyle={{ background: 'var(--panel)', borderColor: 'var(--border)' }}
            />
            {activitySeries
              .filter(({ key }) => visible.includes(key))
              .map(({ key, name, color }) => (
                <Line
                  key={key}
                  type="monotone"
                  dataKey={key}
                  name={name}
                  stroke={color}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="disclosure">
        <summary>Daily activity data</summary>
        <div className="table-wrap">
          <table className="data-table" aria-label="Daily practice activity">
            <thead>
              <tr>
                <th scope="col">Date</th>
                {activitySeries.map(({ key, name }) => (
                  <th scope="col" key={key}>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.date}>
                  <th scope="row">{dateLabel(row.date)}</th>
                  {activitySeries.map(({ key }) => (
                    <td key={key}>{row[key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export function Analytics() {
  const { scope, switcher } = useScope()
  const [days, setDays] = useState('30')
  const [range, setRange] = useState<{ from: string; to: string } | null>(null)
  const [dateError, setDateError] = useState('')
  const filter = new URLSearchParams({ days, scope })
  if (range) {
    filter.set('from_date', range.from)
    filter.set('to_date', range.to)
  }
  const query = useApi<AnalyticsData>(
    [...productKey, 'analytics', filter.toString()],
    `${product}/analytics?${filter}`,
  )
  const data = query.data
  useEvidenceAnchor(!!data)
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const from = text(values, 'from')
    const to = text(values, 'to')
    if (!from || !to || from > to) {
      setDateError('Choose a start date and an end date on or after it.')
      return
    }
    setDateError('')
    setRange({ from, to })
  }
  return (
    <div className="studio-page stack">
      <PageHeader
        group={productGroup}
        title="Product analytics"
        description="Measure engagement and actionable feedback using recorded application events."
        actions={switcher}
      />
      <Synthetic scope={scope} />
      <Panel
        title="Date range"
        action={
          <DownloadButton
            path={`${product}/analytics/export?${filter}`}
            filename="hirelens-analytics.csv"
          >
            Export CSV
          </DownloadButton>
        }
      >
        <div className="studio-toolbar">
          <Field label="Preset">
            <Select
              value={range ? 'custom' : days}
              onChange={(event) => {
                if (event.target.value !== 'custom') {
                  setDays(event.target.value)
                  setRange(null)
                }
              }}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              {range && <option value="custom">Custom range</option>}
            </Select>
          </Field>
          <form className="studio-toolbar studio-date-form" onSubmit={apply}>
            <Field label="Start date">
              <input type="date" name="from" defaultValue={range?.from} required />
            </Field>
            <Field label="End date">
              <input type="date" name="to" defaultValue={range?.to} required />
            </Field>
            <Button type="submit" variant="secondary">
              Apply dates
            </Button>
          </form>
        </div>
        {dateError && <ErrorState error={new Error(dateError)} />}
      </Panel>
      {query.isPending && <Loading label="Loading product analytics" />}
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {data && (
        <>
          <section className="studio-hero-metrics" aria-label="Key product metrics">
            {['north_star', 'completion', 'helpfulness', 'repeat_usage'].flatMap((name) => {
              const metric = data.metrics.find(({ key }) => key === name)
              return metric ? (
                <article key={name}>
                  <h2>{metric.label}</h2>
                  <strong>{measurement(metric)}</strong>
                  <ProductEvidence
                    type="analytics"
                    id={name}
                    scope={scope}
                    label="Metric definition"
                    ariaLabel={`Metric definition for ${metric.label}`}
                  />
                </article>
              ) : (
                []
              )
            })}
          </section>
          {!data.events_total && (
            <Panel>
              <Empty
                title="No events in this date range"
                description="Start a practice session, evaluate an answer, or generate a learning roadmap to record activity."
              />
            </Panel>
          )}
          <div className="studio-analytics-grid">
            <Panel
              title="Practice activity"
              subtitle={`${dateLabel(data.start_date)}–${dateLabel(data.end_date)} · Unique sessions per day`}
            >
              <ActivityChart rows={data.time_series} />
            </Panel>
            <Panel
              title="Practice conversion funnel"
              subtitle="Number of sessions and share of starts at each step."
            >
              <Bars counts={data.funnel} funnel />
            </Panel>
          </div>
          <Panel title="Success metrics" subtitle="Expand a measurement to inspect its definition.">
            <div className="studio-metric-list">
              {data.metrics.map((metric) => (
                <details className="disclosure anchor-target" id={metric.key} key={metric.key}>
                  <summary>
                    <span>{metric.label}</span>
                    <strong>{measurement(metric)}</strong>
                    <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <p className="muted">{metric.definition}</p>
                  {(metric.numerator !== null || metric.denominator !== null) && (
                    <p className="muted">
                      Numerator {metric.numerator ?? '—'} · Denominator {metric.denominator ?? '—'}
                    </p>
                  )}
                </details>
              ))}
            </div>
          </Panel>
          <div className="card-grid two">
            <Panel
              title="Feature adoption"
              subtitle="Unique candidates with the corresponding feature event."
            >
              <Bars counts={data.adoption} />
            </Panel>
            <Panel title="Satisfaction ratings" subtitle="Latest 1–5 feedback rating per session.">
              <Bars counts={data.satisfaction} />
            </Panel>
          </div>
          <div className="card-grid two">
            <Panel title="Weekly return cohorts" subtitle={data.cohort_definition}>
              {data.cohorts.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Week</th>
                        <th scope="col">Candidates</th>
                        <th scope="col">Returned</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.cohorts.map((cohort) => (
                        <tr key={cohort.week}>
                          <th scope="row">{dateLabel(cohort.week)}</th>
                          <td>{cohort.candidates}</td>
                          <td>{cohort.returned}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="muted">No cohort meets the display threshold.</p>
              )}
            </Panel>
            <Panel
              title="Recommendations"
              subtitle="Follow-up actions based on measured thresholds."
            >
              {data.recommendations.length ? (
                <ul className="text-list">
                  {data.recommendations.map((entry) => (
                    <li key={entry.evidence_id}>
                      {entry.text}{' '}
                      <ProductEvidence
                        type="analytics"
                        id={entry.evidence_id}
                        scope={scope}
                        label="View metric"
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No recommendation met the evidence threshold.</p>
              )}
            </Panel>
          </div>
          <Panel
            title="Recorded events"
            subtitle={`${data.events_total} events in the selected time window`}
          >
            {Object.keys(data.event_counts).length ? (
              <div className="detail-list">
                {Object.entries(data.event_counts).map(([event, count]) => (
                  <div key={event}>
                    <span>{humanize(event)}</span>
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No events recorded for this range.</p>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}

const reportTypes = {
  weekly: 'Weekly product review',
  quality: 'AI quality report',
  research: 'User research summary',
  feature: 'Feature performance report',
  experiment: 'Experiment report',
}
type ReportKind = keyof typeof reportTypes
type Report = {
  title: string
  generated_at: string
  scope_label: string
  sections: {
    title: string
    entries: { label: string; value: string; evidence_id: string | null }[]
  }[]
  limitations: string[]
}

export function Reports() {
  const { scope, switcher } = useScope()
  const [kind, setKind] = useState<ReportKind>('weekly')
  const filter = new URLSearchParams({ scope, kind })
  const query = useApi<Report>(
    [...productKey, 'reports', scope, kind],
    `${product}/reports?${filter}`,
  )
  const report = query.data
  useEvidenceAnchor(!!report)
  return (
    <div className="studio-page stack">
      <PageHeader
        group={productGroup}
        title="Product reports"
        description="Compile product outcomes, research, and evaluator quality into an evidence-linked report."
        actions={switcher}
      />
      <Synthetic scope={scope} />
      <Panel title="Report configuration">
        <div className="studio-toolbar">
          <Field label="Report type">
            <Select value={kind} onChange={(event) => setKind(event.target.value as ReportKind)}>
              {Object.entries(reportTypes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <DownloadButton
            path={`${product}/reports/export?${filter}&format=markdown`}
            filename={`hirelens-${kind}.md`}
          >
            Export Markdown
          </DownloadButton>
          <DownloadButton
            path={`${product}/reports/export?${filter}&format=csv`}
            filename={`hirelens-${kind}.csv`}
          >
            Export CSV
          </DownloadButton>
        </div>
      </Panel>
      {query.isPending && <Loading label="Generating product report" />}
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {report && (
        <div className="studio-report-layout">
          <Panel title="In this report" className="studio-contents">
            <nav aria-label="Report contents">
              <ul>
                {report.sections.map((section, index) => (
                  <li key={section.title}>
                    <a href={`#report-section-${index}`}>{section.title}</a>
                  </li>
                ))}
                <li>
                  <a href="#report-limitations">Limitations</a>
                </li>
              </ul>
            </nav>
          </Panel>
          <Panel
            className="studio-document"
            title={report.title}
            subtitle={`${report.scope_label} · ${dateTime(report.generated_at)}`}
          >
            <div className="stack">
              {report.sections.map((section, sectionIndex) => (
                <section key={section.title} id={`report-section-${sectionIndex}`}>
                  <h3>{section.title}</h3>
                  {section.entries.map((entry, index) => {
                    const [type, ...parts] = (entry.evidence_id || '').split(':')
                    return (
                      <div className="studio-document-entry" key={`${entry.label}-${index}`}>
                        <strong>{entry.label}</strong>
                        <p className="description">{entry.value}</p>
                        {entry.evidence_id && (
                          <ProductEvidence type={type} id={parts.join(':')} scope={scope} />
                        )}
                      </div>
                    )
                  })}
                </section>
              ))}
              <section className="compact-stack" id="report-limitations">
                <h3>Limitations</h3>
                <TextList values={report.limitations} />
              </section>
            </div>
          </Panel>
        </div>
      )}
    </div>
  )
}
