import { useState, type FormEvent } from 'react'
import type { Scope } from './api'
import { useApi, useWrite } from './api'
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
  humanize,
} from './components/ui'
import {
  Options,
  Synthetic,
  ThemeList,
  bullets,
  categories,
  feedbackStatuses,
  product,
  productGroup,
  productKey,
  severities,
  text,
  useEvidenceAnchor,
  useScope,
  type Theme,
} from './product-common'

type Study = { id: string; title: string; objective: string; method: string; questions: string[] }
type Participant = { id: string; study_id: string; code: string; consent: boolean; notes: string }
type Insight = {
  id: string
  study_id: string
  title: string
  observation: string
  category: string
  severity: string
  evidence_url: string | null
}
type Survey = { id: string; study_id: string; participant_id: string; responses: string[] }
type ResearchData = {
  studies: Study[]
  participants: Participant[]
  insights: Insight[]
  survey_responses: Survey[]
  templates: { label: string; questions: string[] }[]
  survey_questions: { key: string; label: string; type: string }[]
  synthesis: Theme[]
}
type FeedbackRecord = {
  id: string
  text: string
  category: string
  severity: string
  status: string
  feature_request: string
  rating?: number
  actionable?: boolean
}
type FeedbackData = { items: FeedbackRecord[]; themes: Theme[] }
type Suggestion = { summary: string; category: string; themes: string[]; source: string }

function StudyOptions({ studies }: { studies: Study[] }) {
  return (
    <>
      {studies.map((study) => (
        <option key={study.id} value={study.id}>
          {study.title}
        </option>
      ))}
    </>
  )
}

function StudyForm({ templates }: { templates: ResearchData['templates'] }) {
  const [questions, setQuestions] = useState('')
  const create = useWrite<Study, Omit<Study, 'id'>>(`${product}/research/studies`, 'POST', [
    productKey,
  ])
  return (
    <Panel
      title="Create study"
      subtitle="Start with an objective and choose interviews or a survey."
    >
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const values = new FormData(form)
          create.mutate(
            {
              title: text(values, 'title'),
              objective: text(values, 'objective'),
              method: text(values, 'method'),
              questions: bullets(values, 'questions'),
            },
            {
              onSuccess: () => {
                form.reset()
                setQuestions('')
              },
            },
          )
        }}
      >
        <Field label="Study title">
          <input name="title" maxLength={160} required />
        </Field>
        <Field label="Study objective">
          <textarea name="objective" maxLength={4000} required rows={3} />
        </Field>
        <Field label="Research method">
          <Select name="method" defaultValue="interview">
            <option value="interview">Interview</option>
            <option value="survey">Survey</option>
          </Select>
        </Field>
        <Field label="Interview template">
          <Select
            defaultValue=""
            onChange={(event) =>
              setQuestions(
                templates
                  .find((template) => template.label === event.target.value)
                  ?.questions.join('\n') || '',
              )
            }
          >
            <option value="">Use default questions</option>
            {templates.map((template) => (
              <option key={template.label}>{template.label}</option>
            ))}
          </Select>
        </Field>
        <Field
          label="Study questions"
          hint="One question per line. Leave blank to use defaults for the selected method."
        >
          <textarea
            name="questions"
            value={questions}
            onChange={(event) => setQuestions(event.target.value)}
            rows={4}
          />
        </Field>
        {create.error && <ErrorState error={create.error} />}
        <div className="row">
          <Submit pending={create.isPending}>Create study</Submit>
          {create.isSuccess && (
            <span role="status" className="success-text">
              Study created
            </span>
          )}
        </div>
      </form>
    </Panel>
  )
}

function ParticipantForm({ studies }: { studies: Study[] }) {
  const [consent, setConsent] = useState(false)
  const create = useWrite<Participant, Omit<Participant, 'id'>>(
    `${product}/research/participants`,
    'POST',
    [productKey],
  )
  return (
    <Panel
      title="Add participant"
      subtitle="Use a participant code and collect consent before storing notes."
    >
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const values = new FormData(form)
          create.mutate(
            {
              study_id: text(values, 'study'),
              code: text(values, 'code'),
              consent,
              notes: consent ? text(values, 'notes') : '',
            },
            {
              onSuccess: () => {
                form.reset()
                setConsent(false)
              },
            },
          )
        }}
      >
        <Field label="Participant study">
          <Select name="study" required>
            <StudyOptions studies={studies} />
          </Select>
        </Field>
        <Field label="Participant code" hint="Use a short code such as P-01.">
          <input name="code" pattern="[A-Za-z0-9_\-]+" minLength={2} maxLength={32} required />
        </Field>
        <label className="checkbox-line">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          Participant consent recorded
        </label>
        <Field label="Interview notes">
          <textarea name="notes" disabled={!consent} rows={3} />
        </Field>
        {create.error && <ErrorState error={create.error} />}
        <div className="row">
          <Submit pending={create.isPending}>Add participant</Submit>
          {create.isSuccess && (
            <span role="status" className="success-text">
              Participant added
            </span>
          )}
        </div>
      </form>
    </Panel>
  )
}

function InsightForm({ data }: { data: ResearchData }) {
  const [study, setStudy] = useState('')
  const selected = data.studies.find((entry) => entry.id === study) || data.studies[0]
  const create = useWrite<Insight, Omit<Insight, 'id'> & { participant_id: string | null }>(
    `${product}/research/insights`,
    'POST',
    [productKey],
  )
  return (
    <Panel
      title="Record insight"
      subtitle="Summarize a research observation and keep its evidence close."
    >
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const values = new FormData(form)
          create.mutate(
            {
              study_id: selected.id,
              title: text(values, 'title'),
              observation: text(values, 'observation'),
              category: text(values, 'category'),
              severity: text(values, 'severity'),
              evidence_url: text(values, 'evidence_url') || null,
              participant_id: text(values, 'participant') || null,
            },
            { onSuccess: () => form.reset() },
          )
        }}
      >
        <Field label="Insight study">
          <Select value={selected.id} onChange={(event) => setStudy(event.target.value)}>
            <StudyOptions studies={data.studies} />
          </Select>
        </Field>
        <Field label="Insight title">
          <input name="title" maxLength={160} required />
        </Field>
        <Field label="Observation">
          <textarea name="observation" rows={3} required />
        </Field>
        <div className="card-grid two">
          <Field label="Pain-point category">
            <Select name="category" defaultValue="other">
              <Options items={categories} />
            </Select>
          </Field>
          <Field label="Severity">
            <Select name="severity" defaultValue="medium">
              <Options items={severities} />
            </Select>
          </Field>
        </div>
        <Field label="Optional participant">
          <Select name="participant" key={selected.id} defaultValue="">
            <option value="">No individual attribution</option>
            {data.participants
              .filter((item) => item.study_id === selected.id && item.consent)
              .map((item) => (
                <option value={item.id} key={item.id}>
                  {item.code}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Optional evidence URL">
          <input name="evidence_url" type="url" placeholder="https://…" />
        </Field>
        {create.error && <ErrorState error={create.error} />}
        <div className="row">
          <Submit pending={create.isPending}>Save insight</Submit>
          {create.isSuccess && (
            <span role="status" className="success-text">
              Insight saved
            </span>
          )}
        </div>
      </form>
    </Panel>
  )
}

function RemoveParticipant({ participant }: { participant: Participant }) {
  const [confirm, setConfirm] = useState(false)
  const remove = useWrite<undefined, undefined>(
    `${product}/research/participants/${participant.id}`,
    'DELETE',
    [productKey],
  )
  return (
    <div className="compact-stack">
      {confirm ? (
        <>
          <p className="muted">Delete the participant, their responses, and linked observations?</p>
          <div className="row">
            <Button
              variant="danger"
              size="small"
              disabled={remove.isPending}
              onClick={() => remove.mutate(undefined)}
            >
              Confirm deletion
            </Button>
            <Button variant="ghost" size="small" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <div>
          <Button size="small" variant="ghost" onClick={() => setConfirm(true)}>
            Remove participant
          </Button>
        </div>
      )}
      {remove.error && <ErrorState error={remove.error} />}
    </div>
  )
}

function SurveyForm({
  study,
  eligible,
  defaults,
}: {
  study: Study
  eligible: Participant[]
  defaults: ResearchData['survey_questions']
}) {
  const create = useWrite<Survey, { participant_id: string; responses: string[] }>(
    `${product}/research/studies/${study.id}/responses`,
    'POST',
    [productKey],
  )
  if (!eligible.length)
    return <p className="muted">Record a consented participant to add a survey response.</p>
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const values = new FormData(form)
        create.mutate(
          {
            participant_id: text(values, 'participant'),
            responses: study.questions.map((_, index) => text(values, `response-${index}`)),
          },
          { onSuccess: () => form.reset() },
        )
      }}
    >
      <Field label="Survey participant">
        <Select name="participant">
          <>
            {eligible.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code}
              </option>
            ))}
          </>
        </Select>
      </Field>
      {study.questions.map((question, index) => (
        <Field label={question} key={index}>
          {defaults.some((item) => item.label === question && item.type === 'rating_1_to_5') ? (
            <Select name={`response-${index}`}>
              <Options items={['1', '2', '3', '4', '5']} />
            </Select>
          ) : (
            <textarea name={`response-${index}`} rows={2} required />
          )}
        </Field>
      ))}
      {create.error && <ErrorState error={create.error} />}
      <div className="row">
        <Submit pending={create.isPending}>Save survey response</Submit>
        {create.isSuccess && (
          <span role="status" className="success-text">
            Survey response saved
          </span>
        )}
      </div>
    </form>
  )
}

export function Research() {
  const { scope, switcher } = useScope()
  const query = useApi<ResearchData>(
    [...productKey, 'research', scope],
    `${product}/research?scope=${scope}`,
  )
  const data = query.data
  useEvidenceAnchor(!!data)
  return (
    <div className="studio-page stack">
      <PageHeader
        group={productGroup}
        title="User research"
        description="Plan research, record consent-aware evidence, and turn observations into product insights."
        actions={switcher}
      />
      <Synthetic scope={scope} />
      {query.isPending && <Loading label="Loading research workspace" />}
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {data && (
        <>
          <div className="card-grid two">
            {scope === 'live' && <StudyForm templates={data.templates} />}
            <Panel title="Studies" subtitle="Objectives and interview or survey instruments.">
              {!data.studies.length && (
                <Empty
                  title="No research recorded"
                  description="Create a study to collect research evidence."
                />
              )}
              <div className="compact-stack">
                {data.studies.map((study) => (
                  <details className="disclosure" key={study.id}>
                    <summary>
                      <span className="dimension-heading">
                        <span>{study.title}</span>
                        <Badge>{humanize(study.method)}</Badge>
                      </span>
                    </summary>
                    <div className="form-grid">
                      <p className="description">{study.objective}</p>
                      <TextList values={study.questions} />
                      {scope === 'live' && study.method === 'survey' && (
                        <SurveyForm
                          study={study}
                          defaults={data.survey_questions}
                          eligible={data.participants.filter(
                            (item) =>
                              item.study_id === study.id &&
                              item.consent &&
                              !data.survey_responses.some(
                                (response) => response.participant_id === item.id,
                              ),
                          )}
                        />
                      )}
                      {data.survey_responses
                        .filter((response) => response.study_id === study.id)
                        .map((response) => (
                          <div className="evidence-card" key={response.id}>
                            <h3>
                              Survey response ·{' '}
                              {
                                data.participants.find(
                                  (item) => item.id === response.participant_id,
                                )?.code
                              }
                            </h3>
                            <TextList values={response.responses} />
                          </div>
                        ))}
                    </div>
                  </details>
                ))}
              </div>
            </Panel>
          </div>
          {scope === 'live' && !!data.studies.length && (
            <div className="card-grid two">
              <InsightForm data={data} />
              <ParticipantForm studies={data.studies} />
            </div>
          )}
          <div className="studio-reading-shelf">
            <Panel
              title="Insight repository"
              subtitle="Link an insight to a roadmap proposal to document its origin."
            >
              {!data.insights.length && (
                <Empty
                  title="No insights recorded"
                  description="Add an observation after collecting research evidence."
                />
              )}
              <div className="studio-inbox">
                {data.insights.map((insight) => (
                  <details className="disclosure anchor-target" key={insight.id} id={insight.id}>
                    <summary>
                      <span className="dimension-heading">
                        <span>{insight.title}</span>
                        <Badge>{humanize(insight.category)}</Badge>
                      </span>
                    </summary>
                    <div className="compact-stack">
                      <p className="description">{insight.observation}</p>
                      <div className="row">
                        <Badge>{humanize(insight.severity)} severity</Badge>
                      </div>
                      {insight.evidence_url?.startsWith('http') && (
                        <a href={insight.evidence_url} target="_blank" rel="noreferrer">
                          Open evidence
                        </a>
                      )}
                      <p className="muted">Evidence ID {insight.id}</p>
                    </div>
                  </details>
                ))}
              </div>
            </Panel>
            <Panel
              title="Research synthesis"
              subtitle="Themes are grouped by the recorded pain-point category."
            >
              <ThemeList themes={data.synthesis} type="research" scope={scope} />
            </Panel>
          </div>
          {scope === 'live' && (
            <Panel
              title="Participant records"
              subtitle="Only consented participants can have notes and linked observations."
            >
              {!data.participants.length && <p className="muted">No participant records.</p>}
              <div className="compact-stack">
                {data.participants.map((participant) => (
                  <details className="disclosure" key={participant.id}>
                    <summary>
                      <span className="dimension-heading">
                        <span>{participant.code}</span>
                        <Badge tone={participant.consent ? 'green' : 'orange'}>
                          {participant.consent ? 'Consented' : 'Consent absent'}
                        </Badge>
                      </span>
                    </summary>
                    <div className="compact-stack">
                      <p className="description">{participant.notes || 'No notes.'}</p>
                      <RemoveParticipant participant={participant} />
                    </div>
                  </details>
                ))}
              </div>
            </Panel>
          )}
          <Panel title="Research templates" subtitle="Adapt these prompts to your study objective.">
            <div className="compact-stack">
              {data.templates.map((template) => (
                <details className="disclosure" key={template.label}>
                  <summary>{template.label}</summary>
                  <TextList values={template.questions} />
                </details>
              ))}
              <details className="disclosure">
                <summary>Survey template</summary>
                <TextList values={data.survey_questions.map((question) => question.label)} />
              </details>
            </div>
          </Panel>
        </>
      )}
    </div>
  )
}

function FeedbackForm({ item }: { item?: FeedbackRecord }) {
  const [source, setSource] = useState(item?.text || '')
  const [category, setCategory] = useState(item?.category || 'other')
  const suggest = useWrite<Suggestion, { text: string }>(`${product}/feedback/categorize`)
  type Input = {
    text?: string
    category: string
    severity: string
    status: string
    feature_request: string
  }
  const save = useWrite<FeedbackRecord, Input>(
    `${product}/feedback${item ? '/' + encodeURIComponent(item.id) : ''}`,
    item ? 'PATCH' : 'POST',
    [productKey],
  )
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    save.mutate(
      {
        text: item ? undefined : source.trim(),
        category,
        severity: text(values, 'severity'),
        status: text(values, 'status'),
        feature_request: text(values, 'feature_request'),
      },
      {
        onSuccess: () => {
          if (!item) {
            form.reset()
            setSource('')
            setCategory('other')
            suggest.reset()
          }
        },
      },
    )
  }
  return (
    <form className="form-grid" onSubmit={submit}>
      {!item && (
        <Field label="Source feedback">
          <textarea
            rows={4}
            required
            value={source}
            maxLength={4000}
            onChange={(event) => {
              setSource(event.target.value)
              suggest.reset()
            }}
          />
        </Field>
      )}
      <div className="row">
        <Button
          variant="secondary"
          size="small"
          disabled={!source.trim() || suggest.isPending}
          onClick={() => suggest.mutate({ text: source.trim() })}
        >
          Suggest category
        </Button>
      </div>
      {suggest.error && <ErrorState error={suggest.error} />}
      {suggest.data && (
        <div className="evidence-card compact-stack">
          <p className="description">{suggest.data.summary}</p>
          <p className="muted">
            Keyword match ·{' '}
            {suggest.data.themes.length
              ? suggest.data.themes.map(humanize).join(', ')
              : 'No matching theme'}
          </p>
          <div>
            <Button
              size="small"
              variant="secondary"
              onClick={() => setCategory(suggest.data.category)}
            >
              Use {humanize(suggest.data.category)} category
            </Button>
          </div>
        </div>
      )}
      <div className="card-grid three">
        <Field label="Category">
          <Select value={category} onChange={(event) => setCategory(event.target.value)}>
            <Options items={categories} />
          </Select>
        </Field>
        <Field label="Severity">
          <Select name="severity" defaultValue={item?.severity || 'medium'}>
            <Options items={severities} />
          </Select>
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={item?.status || 'new'}>
            <Options items={feedbackStatuses} />
          </Select>
        </Field>
      </div>
      <Field label="Feature request">
        <textarea name="feature_request" defaultValue={item?.feature_request || ''} rows={2} />
      </Field>
      {save.error && <ErrorState error={save.error} />}
      <div className="row">
        <Submit pending={save.isPending}>
          {item ? 'Save classification' : 'Save feedback record'}
        </Submit>
        {save.isSuccess && (
          <span role="status" className="success-text">
            Feedback record saved
          </span>
        )}
      </div>
    </form>
  )
}

function FeedbackCard({ item, scope }: { item: FeedbackRecord; scope: Scope }) {
  return (
    <details id={item.id} className="disclosure anchor-target">
      <summary className="long-text">
        <span className="dimension-heading">
          <span>{item.text.length > 105 ? item.text.slice(0, 105) + '…' : item.text}</span>
          <Status value={item.status} />
        </span>
      </summary>
      <div className="form-grid">
        <blockquote className="long-text">{item.text}</blockquote>
        <div className="row">
          <Badge tone="purple">{humanize(item.category)}</Badge>
          <Badge>{humanize(item.severity)} severity</Badge>
          {item.rating && <Badge>{item.rating} / 5</Badge>}
          {item.actionable !== undefined && (
            <Badge>{item.actionable ? 'Rated actionable' : 'Rated unhelpful'}</Badge>
          )}
        </div>
        <p className="muted">Evidence ID {item.id}</p>
        {scope === 'live' ? (
          <FeedbackForm item={item} />
        ) : (
          item.feature_request && <p className="description">{item.feature_request}</p>
        )}
      </div>
    </details>
  )
}

export function Feedback() {
  const { scope, switcher } = useScope()
  const query = useApi<FeedbackData>(
    [...productKey, 'feedback', scope],
    `${product}/feedback?scope=${scope}`,
  )
  const data = query.data
  useEvidenceAnchor(!!data)
  return (
    <div className="studio-page stack">
      <PageHeader
        group={productGroup}
        title="Feedback intelligence"
        description="Review candidate comments, identify themes, and preserve the source behind each classification."
        actions={switcher}
      />
      <Synthetic scope={scope} />
      {scope === 'live' && (
        <Notice>
          Classifications are suggestions based on keywords. Review the candidate’s original wording
          before saving a category.
        </Notice>
      )}
      {query.isPending && <Loading label="Loading feedback intelligence" />}
      {query.error && <ErrorState error={query.error} retry={() => void query.refetch()} />}
      {data && (
        <div className="studio-reading-shelf">
          <Panel
            title="Feedback records"
            subtitle="Open a record to review its source and update its classification."
          >
            {!data.items.length && (
              <Empty
                title="No feedback comments recorded"
                description="Submit a comment after practice or record feedback here."
              />
            )}
            <div className="studio-inbox">
              {data.items.map((item) => (
                <FeedbackCard key={item.id} item={item} scope={scope} />
              ))}
            </div>
          </Panel>
          <div className="stack">
            <Panel title="Recurring themes">
              <ThemeList themes={data.themes} type="feedback" scope={scope} />
            </Panel>
            {scope === 'live' && (
              <Panel title="Record feedback">
                <FeedbackForm />
              </Panel>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
