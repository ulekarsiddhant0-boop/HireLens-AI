import { ArrowRight, Check, ChevronDown, CircleMinus, Quote } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useRecordOnboarding } from '../components/brand'

const examples = [
  {
    id: 'prioritization',
    label: 'Product management',
    question: 'How would you prioritize two competing features?',
    answer:
      'I’d compare reach, impact, and engineering effort, then choose the feature with the strongest expected outcome.',
    criteria: [
      {
        name: 'Reach and impact',
        pattern: /reach.{0,32}impact|impact.{0,32}reach/i,
        next: 'Estimate who benefits and how much their outcome could change.',
      },
      {
        name: 'Delivery trade-offs',
        pattern: /engineering effort|delivery cost|implementation effort|engineering time/i,
        next: 'Compare the benefit against effort, dependencies, and opportunity cost.',
      },
      {
        name: 'Success measure',
        pattern: /success metric|completion rate|success measure|primary metric|activation rate/i,
        next: 'Name a metric you would track and explain what change you would consider meaningful.',
      },
    ],
  },
  {
    id: 'api',
    label: 'Software engineering',
    question: 'How would you make an API safe to retry?',
    answer:
      'I would assign an idempotency key and return the original response when the same request is retried.',
    criteria: [
      {
        name: 'Request identity',
        pattern: /idempotency key|stable request key/i,
        next: 'Explain how the client provides a stable key across retries.',
      },
      {
        name: 'Consistent result',
        pattern: /original response|saved response|stored result/i,
        next: 'Describe what the server returns when it recognizes a repeated request.',
      },
      {
        name: 'Concurrency control',
        pattern: /unique constraint|atomic|transaction/i,
        next: 'Describe how simultaneous requests avoid creating duplicate writes.',
      },
    ],
  },
  {
    id: 'analytics',
    label: 'Data analysis',
    question: 'How would you investigate a drop in weekly activation?',
    answer:
      'I’d verify the event counts and compare the activation rate across acquisition cohorts.',
    criteria: [
      {
        name: 'Data quality',
        pattern: /event counts|instrumentation|tracking changes/i,
        next: 'Check recent event tracking changes and validate the denominator before interpreting the drop.',
      },
      {
        name: 'Cohort analysis',
        pattern: /cohorts?|segments?/i,
        next: 'Compare groups such as acquisition source, signup week, or device type.',
      },
      {
        name: 'Verification',
        pattern: /controlled test|experiment|rollout|holdout/i,
        next: 'Propose an experiment or another way to test the main explanation.',
      },
    ],
  },
] as const

type DemoResult = { name: string; evidence: string | null; next: string }[]

export default function Demo() {
  const [selection, setSelection] = useState(0)
  const [answer, setAnswer] = useState<string>(examples[0].answer)
  const [result, setResult] = useState<DemoResult>()
  const [status, setStatus] = useState('')
  const [invalidAnswer, setInvalidAnswer] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const inputId = useId()
  const errorId = useId()
  const questionId = useId()
  const example = examples[selection]
  const recordOnboarding = useRecordOnboarding()

  function evaluate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!answer.trim()) {
      setInvalidAnswer(true)
      input.current?.focus()
      return
    }
    const results = example.criteria.map(({ name, pattern, next }) => ({
      name,
      evidence: answer.match(pattern)?.[0] ?? null,
      next,
    }))
    setResult(results)
    setStatus(
      `Example feedback ready. ${results.filter(({ evidence }) => evidence).length} of ${results.length} concepts matched.`,
    )
  }

  return (
    <section
      className="marketing-section marketing-demo"
      id="demo"
      aria-labelledby="marketing-demo-heading"
    >
      <div className="marketing-width">
        <div className="marketing-section-heading marketing-editorial-heading">
          <div>
            <p className="marketing-section-label">Interactive demo</p>
            <h2 id="marketing-demo-heading">See the evidence in an answer.</h2>
          </div>
          <p>
            Choose a question, try your own wording, and inspect which phrases the example rubric
            picks up.
          </p>
        </div>
        <div className="marketing-demo-grid">
          <form className="marketing-example-form" onSubmit={evaluate}>
            <label htmlFor={questionId}>Example interview question</label>
            <div className="marketing-example-select">
              <select
                id={questionId}
                value={example.id}
                onChange={(event) => {
                  const index = examples.findIndex(({ id }) => id === event.target.value)
                  if (index < 0) return
                  setSelection(index)
                  setAnswer(examples[index].answer)
                  setResult(undefined)
                  setStatus('')
                  setInvalidAnswer(false)
                }}
              >
                {examples.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} aria-hidden="true" />
            </div>
            <p className="marketing-demo-question">{example.question}</p>
            <label htmlFor={inputId}>Example answer</label>
            <textarea
              id={inputId}
              ref={input}
              value={answer}
              maxLength={1200}
              required
              rows={4}
              spellCheck={false}
              aria-invalid={invalidAnswer || undefined}
              aria-describedby={invalidAnswer ? errorId : undefined}
              onChange={(event) => {
                setAnswer(event.target.value)
                setInvalidAnswer(false)
                if (result) {
                  setResult(undefined)
                  setStatus('Answer updated. Evaluate the example to refresh your feedback.')
                }
              }}
            />
            {invalidAnswer && (
              <p className="marketing-form-error" id={errorId} role="alert">
                Enter a sample answer before evaluating it.
              </p>
            )}
            <div className="marketing-form-actions">
              <button className="marketing-button marketing-button-primary" type="submit">
                Evaluate example <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button
                className="marketing-inline-button"
                type="button"
                onClick={() => {
                  setAnswer(example.answer)
                  setResult(undefined)
                  setStatus('Sample answer restored.')
                  setInvalidAnswer(false)
                }}
              >
                Restore sample
              </button>
            </div>
            <p className="marketing-form-note">
              This illustrative rubric matches phrases in your browser. Your input stays in this
              tab.
            </p>
          </form>
          <div className="marketing-demo-output">
            <div className="marketing-demo-output-header">
              <h3>Example feedback</h3>
              <span>Illustrative</span>
            </div>
            <p className="sr-only" role="status">
              {status}
            </p>
            {result ? (
              <>
                <ul className="marketing-demo-criteria">
                  {result.map(({ name, evidence, next }) => (
                    <li key={name}>
                      <div className="marketing-criterion-title">
                        {evidence ? (
                          <Check size={17} aria-hidden="true" />
                        ) : (
                          <CircleMinus size={17} aria-hidden="true" />
                        )}
                        <strong>{name}</strong>
                        <span>{evidence ? 'Phrase found' : 'Topic to expand'}</span>
                      </div>
                      {evidence ? <blockquote>“{evidence}”</blockquote> : <p>{next}</p>}
                    </li>
                  ))}
                </ul>
                <Link className="marketing-text-link" to="/practice" onClick={recordOnboarding}>
                  Try a full practice evaluation <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <div className="marketing-demo-ready">
                <span className="marketing-demo-quote">
                  <Quote size={24} aria-hidden="true" />
                </span>
                <p>
                  Run the example to see matched phrases, missing concepts, and what to add next.
                </p>
                <ul>
                  {example.criteria.map(({ name }) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
