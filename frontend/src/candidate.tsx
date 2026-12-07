import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  Crosshair,
  Lightbulb,
  Play,
  Plus,
  Route,
  Target,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, useApi, useConfig, useWrite, type Provider, type Scope } from './api'
import {
  Badge,
  Button,
  DemoNotice,
  Empty,
  ErrorState,
  EvidenceLink,
  Field,
  Loading,
  Notice,
  PageHeader,
  Panel,
  ScopeSwitch,
  Score,
  Select,
  Status,
  Submit,
  TextList,
  dateLabel,
  dateTime,
  humanize,
} from './components/ui'
import type { Evaluation, Options, Overview, Question, Session, Skill, Task } from './types'

const candidate = '/candidate'
const candidateKey = ['candidate']
const invalidate = [candidateKey, ['product']]
const group = 'Candidate workspace'
const tooltipStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
}
const tick = { fill: 'var(--muted)', fontSize: 11 }

function practiceLink(recommendation?: Overview['recommendation']) {
  if (!recommendation) return '/practice'
  const { role, category, difficulty } = recommendation
  return '/practice?' + new URLSearchParams({ role, category, difficulty: humanize(difficulty) })
}

function StartLink({ recommendation }: { recommendation?: Overview['recommendation'] }) {
  return (
    <Button asChild>
      <Link to={practiceLink(recommendation)}>
        <Play size={15} /> Start practice
      </Link>
    </Button>
  )
}

function useOverview(scope: Scope = 'live', role = '') {
  const params = new URLSearchParams({ scope })
  if (role) params.set('role', role)
  return useApi<Overview>(
    [...candidateKey, 'overview', scope, role],
    `${candidate}/overview?${params}`,
  )
}

function Metric({
  icon: Icon,
  name,
  value,
  description,
  tone = '',
}: {
  icon: typeof CalendarDays
  name: string
  value: string | number
  description: string
  tone?: string
}) {
  return (
    <div className="panel metric">
      <div className="metric-top">
        <span className={`icon-tile ${tone}`}>
          <Icon size={16} />
        </span>
        {name}
      </div>
      <div className="metric-value">{value}</div>
      <p className="metric-caption">{description}</p>
    </div>
  )
}

function TrendChart({ trend }: { trend: Overview['trend'] }) {
  if (!trend.length)
    return (
      <Empty
        title="No scores yet"
        description="Complete a practice interview to add your first score."
      />
    )
  return (
    <div
      className="chart"
      role="img"
      aria-label={`Practice scores in order: ${trend.map((point) => point.score).join(', ')}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={trend}
          margin={{ left: -14, right: 12, top: 9, bottom: 6 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id="practice-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.31} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            tickFormatter={dateLabel}
            tickLine={false}
            axisLine={false}
            tick={tick}
            minTickGap={20}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickLine={false}
            axisLine={false}
            tick={tick}
          />
          <Tooltip
            labelFormatter={(value) => dateLabel(String(value))}
            contentStyle={tooltipStyle}
          />
          <Area
            type="monotone"
            name="Practice score"
            dataKey="score"
            stroke="var(--accent)"
            strokeWidth={2.5}
            fill="url(#practice-fill)"
            dot={{ r: 3, fill: 'var(--accent)', strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function SkillRadar({ skills }: { skills: Skill[] }) {
  const observed = skills.filter((item) => item.score !== null).slice(0, 8)
  if (observed.length < 3)
    return (
      <Empty
        title="More evidence needed"
        description="Practice at least three skills to see their scores in a radar chart."
      />
    )
  return (
    <div
      className="chart"
      role="img"
      aria-label={observed.map((skill) => `${skill.name} ${skill.score}`).join(', ')}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={observed} outerRadius="59%" accessibilityLayer={false}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="name"
            tick={{ fill: 'var(--muted)', fontSize: 9 }}
            tickFormatter={(name) =>
              String(name).length > 19 ? String(name).slice(0, 17) + '…' : String(name)
            }
          />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Radar
            name="Practice score"
            dataKey="score"
            fill="var(--accent)"
            fillOpacity={0.23}
            stroke="var(--accent)"
            strokeWidth={2}
            isAnimationActive={false}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

function ActivityList({
  sessions,
  synthetic = false,
}: {
  sessions: Session[]
  synthetic?: boolean
}) {
  if (!sessions.length)
    return (
      <Empty
        title="No interview activity yet"
        description="Start a session to record your practice here."
      />
    )
  return (
    <div className="timeline">
      {sessions.map((session) => (
        <div key={session.id} className="timeline-item">
          <span className={`icon-tile ${session.status === 'completed' ? 'green' : ''}`}>
            {session.status === 'completed' ? <Check size={15} /> : <Clock3 size={15} />}
          </span>
          <div className="timeline-text">
            <strong>
              {synthetic ? (
                session.category
              ) : (
                <Link
                  className="inline-link"
                  to={
                    session.status === 'completed'
                      ? `/evaluations?session=${session.id}`
                      : `/practice/${session.id}`
                  }
                >
                  {session.category}
                </Link>
              )}
            </strong>
            <small>
              {session.role} · {dateLabel(session.created_at)}
            </small>
          </div>
          <Status value={session.status} />
          {session.score !== null && <Score score={session.score} />}
        </div>
      ))}
    </div>
  )
}

function CoverageBars({ skills }: { skills: Skill[] }) {
  if (!skills.length)
    return (
      <Empty
        title="No skills assessed"
        description="Practice for a target role to start measuring skill coverage."
      />
    )
  const counts = [
    {
      label: 'Strong evidence (80–100)',
      count: skills.filter((s) => s.score !== null && s.score >= 80).length,
      tone: 'green',
    },
    {
      label: 'Developing (60–79)',
      count: skills.filter((s) => s.score !== null && s.score >= 60 && s.score < 80).length,
      tone: '',
    },
    {
      label: 'Practice priority (0–59)',
      count: skills.filter((s) => s.score !== null && s.score < 60).length,
      tone: 'orange',
    },
    { label: 'Awaiting evidence', count: skills.filter((s) => s.score === null).length, tone: '' },
  ]
  return (
    <div className="bar-list">
      {counts.map(({ label, count, tone }) => (
        <div className="bar-row" key={label}>
          <div>
            <span>{label}</span>
            <strong>{count}</strong>
          </div>
          <div className={`progress-track ${tone}`}>
            <span style={{ width: `${(count / skills.length) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function OverviewPage() {
  const [search, setSearch] = useSearchParams()
  const scope = search.get('scope') === 'demo' ? 'demo' : 'live'
  const overview = useOverview(scope)
  const data = overview.data
  const roadmapRatio = data?.roadmap.total ? data.roadmap.completed / data.roadmap.total : 0
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title="Overview"
        description="Review your practice, see the skills you’ve demonstrated, and choose what to work on next."
        actions={
          <>
            <ScopeSwitch
              scope={scope}
              onChange={(value) => setSearch(value === 'demo' ? { scope: value } : {})}
            />
            <StartLink />
          </>
        }
      />
      {scope === 'demo' && (
        <DemoNotice>
          Illustrative practice sessions and scores. Start a session to build your own record.
        </DemoNotice>
      )}
      {overview.isPending && <Loading label="Loading candidate dashboard" />}
      {overview.error && (
        <ErrorState error={overview.error} retry={() => void overview.refetch()} />
      )}
      {data && (
        <>
          <div className="card-grid four">
            <Metric
              icon={ClipboardCheck}
              name="Sessions completed"
              value={data.sessions_completed}
              description="Finished interview sessions"
            />
            <Metric
              icon={TrendingUp}
              name="Average practice score"
              value={data.average_score == null ? '—' : `${Math.round(data.average_score)} / 100`}
              description="Across completed sessions"
              tone="green"
            />
            <Metric
              icon={Target}
              name="Skill coverage"
              value={`${data.skill_coverage}%`}
              description="Target-role skills with evidence"
              tone="orange"
            />
            <Metric
              icon={Route}
              name="Roadmap complete"
              value={data.roadmap.total ? `${Math.round(roadmapRatio * 100)}%` : '—'}
              description={
                data.roadmap.total
                  ? `${data.roadmap.completed} of ${data.roadmap.total} tasks`
                  : 'Generate tasks after a session'
              }
            />
          </div>
          <div className="card-grid wide-left">
            <Panel
              title="Performance trend"
              subtitle="Overall rubric score by completed practice session"
              action={
                <Badge tone="purple">
                  <span className="status-dot" /> Practice score
                </Badge>
              }
            >
              <TrendChart trend={data.trend} />
              {!!data.trend.length && (
                <p className="chart-note">
                  Scores can vary with role, question difficulty, and evaluator version.
                </p>
              )}
            </Panel>
            <Panel title="Skill profile" subtitle="Scores with recorded answer evidence">
              <SkillRadar skills={data.skills} />
            </Panel>
          </div>
          <div className="card-grid two">
            <Panel
              title="Recent activity"
              subtitle={
                scope === 'demo' ? 'Sample practice timeline' : 'Your latest interview sessions'
              }
              action={
                scope === 'live' && (
                  <Link className="inline-link" to="/evaluations">
                    View evaluations
                  </Link>
                )
              }
            >
              <ActivityList sessions={data.recent_sessions} synthetic={scope === 'demo'} />
            </Panel>
            <div className="stack">
              <Panel className="callout-panel">
                <div className="callout-content">
                  <span className="icon-tile">
                    <Lightbulb size={17} />
                  </span>
                  <div>
                    <h2>Recommended practice</h2>
                    <p className="muted">
                      {data.recommendation
                        ? `Revisit ${data.recommendation.skill} with an interview in ${data.recommendation.category.toLowerCase()}.`
                        : 'Complete a session to get a recommendation based on your answers.'}
                    </p>
                  </div>
                </div>
                <Button asChild variant="secondary" size="small">
                  <Link to={practiceLink(data.recommendation)}>
                    Configure session <ArrowRight size={14} />
                  </Link>
                </Button>
              </Panel>
              <Panel
                title="Learning roadmap"
                subtitle="Completion across your current learning tasks"
                action={
                  scope === 'live' && (
                    <Link className="inline-link" to="/learning">
                      Open roadmap
                    </Link>
                  )
                }
              >
                <div className="bar-row">
                  <div>
                    <span>Tasks completed</span>
                    <strong>
                      {data.roadmap.completed} / {data.roadmap.total}
                    </strong>
                  </div>
                  <div className="progress-track green">
                    <span style={{ width: `${roadmapRatio * 100}%` }} />
                  </div>
                </div>
              </Panel>
            </div>
          </div>
          <div className="card-grid two">
            <Panel
              title="Skill gap distribution"
              subtitle="Practice signals from the current target role"
            >
              <CoverageBars skills={data.skills} />
            </Panel>
            <Panel title="Demonstrated strengths" subtitle="Highest observed skill scores">
              <SkillBars
                skills={data.skills
                  .filter((skill) => skill.score !== null)
                  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                  .slice(0, 4)}
              />
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}

function ScoreProgress({ value, total, label }: { value: number; total: number; label: string }) {
  return (
    <div className="bar-row">
      <div>
        <span>{label}</span>
        <strong>
          {value} / {total}
        </strong>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <span style={{ width: total ? `${(value / total) * 100}%` : 0 }} />
      </div>
    </div>
  )
}

function Setup({ options }: { options: Options }) {
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const config = useConfig()
  const [role, setRole] = useState(
    options.roles.includes(search.get('role') || '') ? search.get('role')! : options.roles[0] || '',
  )
  const [customRole, setCustomRole] = useState('')
  const [category, setCategory] = useState(
    options.categories.includes(search.get('category') || '')
      ? search.get('category')!
      : options.categories[0] || '',
  )
  const [difficulty, setDifficulty] = useState(
    options.difficulties.includes(search.get('difficulty') || '')
      ? search.get('difficulty')!
      : options.difficulties[1] || options.difficulties[0] || '',
  )
  const [length, setLength] = useState(3)
  const [provider, setProvider] = useState<Provider>('mock')
  const [consent, setConsent] = useState(false)
  const [validation, setValidation] = useState('')
  const create = useWrite<
    Session,
    {
      role: string
      category: string
      difficulty: string
      length: number
      provider: Provider
      provider_consent: boolean
    }
  >(`${candidate}/sessions`, 'POST', invalidate)

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const targetRole = role === 'Custom Role' ? customRole.trim() : role
    if (targetRole.length < 2) {
      setValidation('Enter a custom role with at least two characters.')
      return
    }
    if (provider === 'gemini' && !consent) {
      setValidation('Confirm that your answers can be sent to Gemini.')
      return
    }
    setValidation('')
    create.mutate(
      { role: targetRole, category, difficulty, length, provider, provider_consent: consent },
      { onSuccess: (session) => navigate(`/practice/${session.id}`) },
    )
  }

  return (
    <Panel
      title="Configure session"
      subtitle="Choose the focus and length of a written practice interview."
    >
      <form className="form-grid" onSubmit={start}>
        <div className="card-grid two">
          <Field label="Target role">
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              {options.roles.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
          </Field>
          {role === 'Custom Role' && (
            <Field label="Custom role">
              <input
                maxLength={80}
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g. Design engineer"
              />
            </Field>
          )}
          <Field label="Interview category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {options.categories.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
          </Field>
          <Field label="Difficulty">
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              {options.difficulties.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
          </Field>
          <Field label="Question count">
            <Select value={length} onChange={(e) => setLength(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? 'question' : 'questions'}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Evaluation provider">
          <Select value={provider} onChange={(e) => setProvider(e.target.value as Provider)}>
            <option value="mock">Offline mock</option>
            <option value="gemini" disabled={!config.data?.gemini_available}>
              Live Gemini{!config.data?.gemini_available ? ' (unavailable)' : ''}
            </option>
          </Select>
        </Field>
        {provider === 'gemini' ? (
          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            I agree to send my written answers and question context to Google Gemini.
          </label>
        ) : (
          <Notice>Offline mock scores are deterministic practice feedback.</Notice>
        )}
        {validation && <ErrorState error={new Error(validation)} />}
        {create.error && <ErrorState error={create.error} />}
        <div>
          <Submit pending={create.isPending}>Start interview</Submit>
        </div>
      </form>
    </Panel>
  )
}

function AnswerForm({ session, question }: { session: Session; question: Question }) {
  const key = `hirelens-draft-${question.id}`
  const [answer, setAnswer] = useState(() => sessionStorage.getItem(key) || '')
  const [validation, setValidation] = useState('')
  const submit = useWrite<Session, { question_id: string; answer: string }>(
    `${candidate}/sessions/${session.id}/answers`,
    'POST',
    invalidate,
  )
  function evaluate(event: FormEvent) {
    event.preventDefault()
    if (!answer.trim()) {
      setValidation('Write an answer before requesting feedback.')
      return
    }
    setValidation('')
    void submit
      .mutateAsync({ question_id: question.id, answer: answer.trim() })
      .then(() => sessionStorage.removeItem(key))
      .catch(() => {})
  }
  return (
    <form className="form-grid" onSubmit={evaluate}>
      <Field
        label="Your answer"
        hint="Use concrete terms and state your assumptions. Your draft is saved in this tab."
      >
        <textarea
          rows={7}
          maxLength={8000}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value)
            sessionStorage.setItem(key, e.target.value)
          }}
          placeholder="Write your response here…"
        />
      </Field>
      {validation && <ErrorState error={new Error(validation)} />}
      {submit.error && <ErrorState error={submit.error} />}
      <div className="split">
        <Submit pending={submit.isPending}>
          {submit.isPending ? 'Evaluating answer…' : 'Evaluate answer'}
        </Submit>
        <span className="muted">{answer.length.toLocaleString()} / 8,000</span>
      </div>
    </form>
  )
}

function SessionActions({ session }: { session: Session }) {
  const action = session.status === 'abandoned' ? 'resume' : 'abandon'
  const move = useWrite<Session, undefined>(
    `${candidate}/sessions/${session.id}/${action}`,
    'POST',
    invalidate,
  )
  return (
    <div className="compact-stack">
      <Button
        variant={action === 'resume' ? 'primary' : 'secondary'}
        disabled={move.isPending}
        onClick={() => move.mutate(undefined)}
      >
        {action === 'resume' ? 'Resume session' : 'Pause session'}
      </Button>
      {move.error && <ErrorState error={move.error} />}
    </div>
  )
}

function FeedbackForm({ id }: { id: string }) {
  const rating = useWrite<
    { rating: number; actionable: boolean },
    { rating: number; actionable: boolean; comment: string }
  >(`${candidate}/sessions/${id}/feedback`, 'POST', invalidate)
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        rating.mutate({
          rating: Number(values.get('rating')),
          actionable: values.get('actionable') === 'yes',
          comment: String(values.get('comment') || '').trim(),
        })
      }}
    >
      <div className="card-grid two">
        <Field label="Feedback rating">
          <Select name="rating" required defaultValue="">
            <option value="" disabled>
              Select a rating
            </option>
            <option value="1">1 · Poor</option>
            <option value="2">2 · Fair</option>
            <option value="3">3 · Okay</option>
            <option value="4">4 · Good</option>
            <option value="5">5 · Excellent</option>
          </Select>
        </Field>
        <Field label="Was the feedback actionable?">
          <Select name="actionable" required defaultValue="">
            <option value="" disabled>
              Select an option
            </option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </Select>
        </Field>
      </div>
      <Field label="Optional comment">
        <textarea
          name="comment"
          rows={2}
          maxLength={1200}
          placeholder="Which part helped, or what would you change?"
        />
      </Field>
      {rating.error && <ErrorState error={rating.error} />}
      <div className="row">
        <Submit pending={rating.isPending}>Save feedback</Submit>
        {rating.isSuccess && (
          <span className="success-text" role="status">
            Feedback saved
          </span>
        )}
      </div>
    </form>
  )
}

function ActiveSession({ session }: { session: Session }) {
  const answered = session.questions.filter((question) => !!question.answer)
  const next = session.questions.find((question) => !question.answer)
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title={session.status === 'completed' ? 'Session complete' : 'Practice interview'}
        description={`${session.role} · ${session.category} · ${humanize(session.difficulty)}`}
        actions={
          <>
            <Status value={session.status} />
            <Button asChild variant="secondary">
              <Link to="/practice">
                <Plus size={15} /> New session
              </Link>
            </Button>
          </>
        }
      />
      <div className="card-grid wide-left">
        <Panel
          title={
            session.status === 'completed'
              ? 'Session summary'
              : session.status === 'abandoned'
                ? 'Session paused'
                : `Question ${next?.position} of ${session.length}`
          }
          action={
            <Badge tone={session.provider === 'mock' ? 'purple' : 'green'}>
              {session.provider === 'mock' ? 'Offline mock' : 'Live Gemini'}
            </Badge>
          }
        >
          {session.status === 'completed' ? (
            <div className="form-grid">
              <div className="split">
                <div>
                  <h3>Average practice score</h3>
                  <p className="muted">Across the answers in this session</p>
                </div>
                <span className="metric-value">
                  <Score score={session.score} />
                </span>
              </div>
              <Notice>
                Practice scores can guide learning. They do not determine employability.
              </Notice>
              <div className="row">
                <Button asChild>
                  <Link to={`/evaluations?session=${session.id}`}>
                    Review evaluations <ArrowRight size={15} />
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link to="/learning">Open learning roadmap</Link>
                </Button>
              </div>
            </div>
          ) : session.status === 'abandoned' ? (
            <Empty
              title="Ready when you are"
              description="Your submitted answers are saved. Resume practice to continue where you left off."
              action={<SessionActions session={session} />}
            />
          ) : (
            next && (
              <div className="form-grid">
                <div className="row">
                  {next.skills.map((skill) => (
                    <Badge key={skill}>{skill}</Badge>
                  ))}
                </div>
                <p className="session-question">{next.text}</p>
                <AnswerForm key={next.id} session={session} question={next} />
              </div>
            )
          )}
        </Panel>
        <Panel title="Session progress" subtitle="Submitted answers are saved as you practice.">
          <div className="form-grid">
            <ScoreProgress
              value={answered.length}
              total={session.length}
              label="Questions answered"
            />
            {!!answered.length && (
              <div className="timeline">
                {answered.map((question) => (
                  <div className="timeline-item" key={question.id}>
                    <span className="question-number">{question.position}</span>
                    <div className="timeline-text">
                      <strong>
                        <EvidenceLink session={session.id} question={question.id}>
                          Review answer
                        </EvidenceLink>
                      </strong>
                      <small>{question.skills.join(' · ')}</small>
                    </div>
                    <Score score={question.answer?.evaluation?.overall_score} />
                  </div>
                ))}
              </div>
            )}
            {session.status === 'in_progress' && <SessionActions session={session} />}
          </div>
        </Panel>
      </div>
      {session.status === 'completed' && (
        <Panel
          title="Rate this feedback"
          subtitle="Your rating helps measure whether the next steps were useful."
        >
          <FeedbackForm id={session.id} />
        </Panel>
      )}
    </div>
  )
}

export function Practice() {
  const { sessionId } = useParams()
  const [search] = useSearchParams()
  const options = useApi<Options>([...candidateKey, 'options'], `${candidate}/options`, !sessionId)
  const sessions = useApi<Session[]>(
    [...candidateKey, 'sessions'],
    `${candidate}/sessions`,
    !sessionId,
  )
  const current = useApi<Session>(
    [...candidateKey, 'session', sessionId],
    `${candidate}/sessions/${sessionId}`,
    !!sessionId,
  )
  if (sessionId) {
    if (current.isPending) return <Loading label="Loading interview session" />
    if (current.error || !current.data)
      return <ErrorState error={current.error} retry={() => void current.refetch()} />
    return <ActiveSession key={sessionId} session={current.data} />
  }
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title="Practice interview"
        description="Set the context, answer written questions, and get rubric-based feedback."
      />
      {options.isPending && <Loading label="Loading interview options" />}
      {options.error && <ErrorState error={options.error} retry={() => void options.refetch()} />}
      <div className="card-grid wide-left">
        {options.data && <Setup key={search.toString()} options={options.data} />}
        <Panel
          title="Saved sessions"
          subtitle="Resume unfinished practice or review past feedback."
        >
          {sessions.isPending && <Loading label="Loading saved sessions" />}
          {sessions.error && (
            <ErrorState error={sessions.error} retry={() => void sessions.refetch()} />
          )}
          {sessions.data && <ActivityList sessions={sessions.data.slice(0, 8)} />}
        </Panel>
      </div>
    </div>
  )
}

export function EvaluationDetails({ evaluation }: { evaluation: Evaluation }) {
  const {
    dimensions,
    evidence,
    correct_concepts,
    missing_concepts,
    factual_mistakes,
    uncertainties,
    improvements,
    learning_topics,
  } = evaluation
  return (
    <div className="form-grid">
      <div className="split">
        <div>
          <h3>Practice score</h3>
          <p className="muted">
            Weighted rubric across {Object.keys(dimensions).length} dimensions
          </p>
        </div>
        <span className="metric-value">
          <Score score={evaluation.overall_score} />
        </span>
      </div>
      {evaluation.injection_detected && (
        <Notice>
          Instruction-like content was identified in the answer and treated as answer text.
        </Notice>
      )}
      {!!evidence.length && (
        <div className="compact-stack">
          <h3>Quoted evidence</h3>
          {evidence.map((quote, index) => (
            <blockquote key={index}>{quote}</blockquote>
          ))}
        </div>
      )}
      <div className="compact-stack">
        {Object.entries(dimensions).map(([name, dimension]) => (
          <details className="disclosure" key={name}>
            <summary>
              <span className="dimension-heading">
                <span>{humanize(name)}</span>
                <Score score={dimension.score} denominator={4} />
              </span>
            </summary>
            <p className="description">{dimension.explanation}</p>
            {dimension.evidence.map((quote, index) => (
              <blockquote key={index}>{quote}</blockquote>
            ))}
          </details>
        ))}
      </div>
      <div className="card-grid two">
        {[
          { label: 'Correct concepts', values: correct_concepts },
          { label: 'Missing concepts', values: missing_concepts },
          { label: 'Factual mistakes', values: factual_mistakes },
          { label: 'Uncertainty', values: uncertainties },
          { label: 'Actionable improvements', values: improvements },
          { label: 'Learning topics', values: learning_topics },
        ].map(({ label, values }) => (
          <div className="evidence-card compact-stack" key={label}>
            <h3>{label}</h3>
            <TextList values={values} />
          </div>
        ))}
      </div>
      <details className="disclosure">
        <summary>Suggested reference answer</summary>
        <p className="description">{evaluation.reference_answer}</p>
      </details>
      <div className="row">
        <Badge>{evaluation.provider === 'mock' ? 'Offline mock' : 'Live Gemini'}</Badge>
        <Badge>Prompt {evaluation.prompt_version}</Badge>
        <Badge>Rubric {evaluation.rubric_version}</Badge>
        <Badge>{evaluation.model_version}</Badge>
      </div>
    </div>
  )
}

function EvaluationCard({ question, session }: { question: Question; session: string }) {
  useEffect(() => {
    void api(`${candidate}/sessions/${session}/questions/${question.id}/view`, 'POST').catch(
      () => {},
    )
  }, [question.id, session])
  return (
    <div id={`question-${question.id}`} className="anchor-target">
      <Panel
        title={`Question ${question.position}`}
        action={<Badge tone="purple">Answer assessed</Badge>}
      >
        <div className="form-grid">
          <p className="session-question">{question.text}</p>
          <div>
            <h3>Your answer</h3>
            <blockquote className="long-text">{question.answer?.text}</blockquote>
          </div>
          {question.answer?.evaluation && (
            <EvaluationDetails evaluation={question.answer.evaluation} />
          )}
        </div>
      </Panel>
    </div>
  )
}

export function Evaluations() {
  const [search, setSearch] = useSearchParams()
  const sessions = useApi<Session[]>([...candidateKey, 'sessions'], `${candidate}/sessions`)
  const available =
    sessions.data?.filter((session) => session.questions.some((question) => question.answer)) ?? []
  const selected = available.find((session) => session.id === search.get('session')) || available[0]
  const { hash } = useLocation()
  useEffect(() => {
    if (selected && hash) document.getElementById(hash.slice(1))?.scrollIntoView?.()
  }, [selected, hash])
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title="Answer evaluation"
        description="Review the rubric, quoted evidence, and actionable feedback for your written answers."
        actions={<StartLink />}
      />
      <Notice>Practice scores are learning signals and do not determine employability.</Notice>
      {sessions.isPending && <Loading label="Loading evaluation history" />}
      {sessions.error && (
        <ErrorState error={sessions.error} retry={() => void sessions.refetch()} />
      )}
      {sessions.isSuccess && !available.length && (
        <Panel>
          <Empty
            title="No evaluated answers yet"
            description="Answer a practice question to see your score, evidence, and next steps."
            action={<StartLink />}
          />
        </Panel>
      )}
      {selected && (
        <>
          <Panel title="Evaluation history">
            <Field label="Practice session">
              <Select value={selected.id} onChange={(e) => setSearch({ session: e.target.value })}>
                {available.map((session) => (
                  <option value={session.id} key={session.id}>
                    {session.category} · {session.role} · {dateTime(session.created_at)}
                  </option>
                ))}
              </Select>
            </Field>
          </Panel>
          {selected.questions
            .filter((question) => question.answer)
            .map((question) => (
              <EvaluationCard key={question.id} question={question} session={selected.id} />
            ))}
        </>
      )}
    </div>
  )
}

function SkillBars({ skills }: { skills: Skill[] }) {
  if (!skills.length)
    return (
      <Empty
        title="Practice evidence needed"
        description="Complete a session to see which skills you demonstrated."
      />
    )
  return (
    <div className="bar-list">
      {skills.map((skill) => (
        <div className="bar-row" key={skill.name}>
          <div>
            <span>{skill.name}</span>
            <Score score={skill.score} />
          </div>
          <div className="progress-track">
            <span style={{ width: `${skill.score ?? 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SkillsPage() {
  const [role, setRole] = useState('')
  const overview = useOverview('live', role)
  const options = useApi<Options>([...candidateKey, 'options'], `${candidate}/options`)
  const skills = [...(overview.data?.skills || [])].sort(
    (a, b) => (a.score ?? 101) - (b.score ?? 101),
  )
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title="Skill intelligence"
        description="See observed practice strengths, gaps, and coverage for a target role."
        actions={<StartLink recommendation={overview.data?.recommendation} />}
      />
      <Panel title="Skill taxonomy">
        <Field label="Target role">
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Most recent role</option>
            {options.data?.roles
              .filter((name) => name !== 'Custom Role')
              .map((name) => (
                <option key={name}>{name}</option>
              ))}
          </Select>
        </Field>
      </Panel>
      {overview.isPending && <Loading label="Loading skill evidence" />}
      {overview.error && (
        <ErrorState error={overview.error} retry={() => void overview.refetch()} />
      )}
      {overview.data && (
        <>
          <div className="card-grid two">
            <Panel title="Observed skill profile">
              <SkillRadar skills={skills} />
            </Panel>
            <Panel title="Coverage and practice gaps">
              <CoverageBars skills={skills} />
            </Panel>
          </div>
          <Panel
            title="Evidence by skill"
            subtitle="Observed skills are ordered from lowest to highest score. Skills awaiting evidence follow."
          >
            {!skills.length && (
              <Empty
                title="No demonstrated skills yet"
                description="Complete a practice session to build your skill profile."
              />
            )}
            <div className="compact-stack">
              {skills.map((skill) => (
                <details className="disclosure" key={skill.name}>
                  <summary>
                    <span className="dimension-heading">
                      <span>
                        {skill.name}{' '}
                        <small className="muted">· {skill.observations} observations</small>
                      </span>
                      <Score score={skill.score} />
                    </span>
                  </summary>
                  {skill.history.length ? (
                    <>
                      <TrendChart trend={skill.history} />
                      <div className="compact-stack">
                        {skill.evidence.map((item, i) => (
                          <blockquote key={i}>
                            <p>{item.quote}</p>
                            <EvidenceLink session={item.session_id} question={item.question_id}>
                              View assessed answer
                            </EvidenceLink>
                          </blockquote>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="muted">Complete a practice question covering this skill.</p>
                  )}
                </details>
              ))}
            </div>
          </Panel>
        </>
      )}
    </div>
  )
}

function LearningCard({ task }: { task: Task }) {
  const update = useWrite<Task, { complete: boolean }>(
    `${candidate}/roadmap/${task.id}`,
    'PATCH',
    invalidate,
  )
  return (
    <Panel
      title={task.title}
      subtitle={task.topic}
      action={
        <Badge tone={task.completed ? 'green' : 'neutral'}>
          <Clock3 size={13} />
          {task.minutes} min
        </Badge>
      }
    >
      <div className="form-grid">
        <div>
          <h3>Practice activity</h3>
          <p className="description">{task.activity}</p>
        </div>
        <div>
          <h3>Revision checkpoint</h3>
          <p className="description">{task.checkpoint}</p>
        </div>
        <div>
          <h3>Follow-up assessment</h3>
          <p className="description">{task.assessment}</p>
        </div>
        <div className="row">
          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={task.completed}
              disabled={update.isPending}
              onChange={(e) => update.mutate({ complete: e.target.checked })}
            />
            Task complete
          </label>
          <EvidenceLink session={task.source_session_id} question={task.source_question_id}>
            Source evaluation
          </EvidenceLink>
        </div>
        {update.error && <ErrorState error={update.error} />}
      </div>
    </Panel>
  )
}

export function LearningRoadmap() {
  const tasks = useApi<Task[]>([...candidateKey, 'roadmap'], `${candidate}/roadmap`)
  const generate = useWrite<Task[], undefined>(`${candidate}/roadmap`, 'POST', invalidate)
  const items = tasks.data || []
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title="Learning roadmap"
        description="Build a practice plan from missing concepts and revisit the source evidence as you learn."
        actions={
          <Button disabled={generate.isPending} onClick={() => generate.mutate(undefined)}>
            <BookOpen size={16} />
            {generate.isPending ? 'Generating…' : 'Generate roadmap'}
          </Button>
        }
      />
      {generate.error && <ErrorState error={generate.error} />}
      {generate.isSuccess && (
        <span className="success-text" role="status">
          Learning roadmap updated
        </span>
      )}
      {tasks.isPending && <Loading label="Loading learning roadmap" />}
      {tasks.error && <ErrorState error={tasks.error} retry={() => void tasks.refetch()} />}
      {tasks.isSuccess &&
        (items.length ? (
          <>
            <Panel title="Roadmap progress">
              <ScoreProgress
                value={items.filter((task) => task.completed).length}
                total={items.length}
                label="Tasks completed"
              />
            </Panel>
            <div className="card-grid two">
              {items.map((task) => (
                <LearningCard key={task.id} task={task} />
              ))}
            </div>
          </>
        ) : (
          <Panel>
            <Empty
              title="No learning tasks yet"
              description="Finish a practice session, then generate a roadmap from its identified learning topics."
              action={<StartLink />}
            />
          </Panel>
        ))}
    </div>
  )
}

export function ProgressPage() {
  const overview = useOverview()
  const data = overview.data
  return (
    <div className="stack">
      <PageHeader
        group={group}
        title="Progress analytics"
        description="Track your own practice outcomes and compare recorded scores over time."
        actions={<StartLink />}
      />
      {overview.isPending && <Loading label="Loading progress analytics" />}
      {overview.error && (
        <ErrorState error={overview.error} retry={() => void overview.refetch()} />
      )}
      {data && (
        <>
          <div className="card-grid three">
            <Metric
              icon={CircleCheck}
              name="Sessions completed"
              value={data.sessions_completed}
              description="Interviews with all questions answered"
            />
            <Metric
              icon={Activity}
              name="Average practice score"
              value={data.average_score == null ? '—' : `${data.average_score} / 100`}
              description="Mean of completed session scores"
              tone="green"
            />
            <Metric
              icon={Crosshair}
              name="Skill coverage"
              value={`${data.skill_coverage}%`}
              description="Taxonomy skills with assessed answers"
              tone="orange"
            />
          </div>
          <Panel
            title="Practice scores by session"
            subtitle="Compare sessions with similar roles, difficulty, and evaluation conditions."
          >
            <TrendChart trend={data.trend} />
          </Panel>
          <div className="card-grid two">
            <Panel title="Most recent sessions">
              <ActivityList sessions={data.recent_sessions} />
            </Panel>
            <Panel title="Roadmap completion">
              <ScoreProgress
                value={data.roadmap.completed}
                total={data.roadmap.total}
                label="Tasks completed"
              />
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}
