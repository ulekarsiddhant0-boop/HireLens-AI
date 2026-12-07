import { ArrowRight, BookOpen, CheckCircle2, Quote } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, Button, Notice, Score, TextList, humanize } from '../components/ui'
import type { Evaluation } from '../types'
import './candidate.css'

function HighlightedAnswer({ answer, quotes }: { answer: string; quotes: string[] }) {
  const matches = [...new Set(quotes)]
    .filter((quote) => quote.length && answer.includes(quote))
    .map((quote) => ({ quote, start: answer.indexOf(quote) }))
    .sort((a, b) => a.start - b.start || b.quote.length - a.quote.length)
  const parts = []
  let position = 0
  for (const { quote, start } of matches) {
    if (start < position) continue
    parts.push(answer.slice(position, start), <mark key={start}>{quote}</mark>)
    position = start + quote.length
  }
  return (
    <div className="candidate-source">
      <h3>Your answer</h3>
      {parts.length > 0 && (
        <p className="muted">Highlighted phrases are quoted in the assessment.</p>
      )}
      <blockquote className="candidate-answer-source">
        {parts}
        {answer.slice(position)}
      </blockquote>
    </div>
  )
}

export function EvaluationDetails({
  evaluation,
  answer,
}: {
  evaluation: Evaluation
  answer?: string
}) {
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
  const conceptGroups = [
    { label: 'Correct concepts', values: correct_concepts, tone: 'good' },
    { label: 'Missing concepts', values: missing_concepts, tone: 'warn' },
    { label: 'Factual mistakes', values: factual_mistakes, tone: 'bad' },
  ]
  return (
    <div className="candidate-evaluation">
      <div className="candidate-score-band">
        <div>
          <h3>Practice score</h3>
          <p>Weighted across {Object.keys(dimensions).length} rubric dimensions</p>
        </div>
        <div className="candidate-score-number">
          <Score score={evaluation.overall_score} />
        </div>
      </div>
      {evaluation.injection_detected && (
        <Notice>
          Instruction-like content was identified and evaluated as part of your answer.
        </Notice>
      )}
      {answer && <HighlightedAnswer answer={answer} quotes={evidence} />}
      {!!evidence.length && (
        <div className="candidate-quote-stack">
          <h3>
            <Quote size={16} aria-hidden="true" /> Quoted evidence
          </h3>
          {evidence.map((quote, index) => (
            <blockquote key={`${index}-${quote}`}>{quote}</blockquote>
          ))}
        </div>
      )}
      <div className="candidate-rubric">
        <h3>Rubric breakdown</h3>
        <div className="candidate-rubric-rows">
          {Object.entries(dimensions).map(([name, dimension]) => (
            <details className="disclosure" key={name}>
              <summary>
                <span className="dimension-heading">
                  <span>{humanize(name)}</span>
                  <span className="candidate-rubric-score">
                    <span className="candidate-rubric-scale" aria-hidden="true">
                      {[1, 2, 3, 4].map((point) => (
                        <i key={point} data-filled={dimension.score >= point} />
                      ))}
                    </span>
                    <Score score={dimension.score} denominator={4} />
                  </span>
                </span>
              </summary>
              <p className="description">{dimension.explanation}</p>
              {dimension.evidence.map((quote, index) => (
                <blockquote key={`${index}-${quote}`}>{quote}</blockquote>
              ))}
            </details>
          ))}
        </div>
      </div>
      <div className="candidate-concepts">
        {conceptGroups.map(({ label, values, tone }) => (
          <div className="candidate-concept" data-tone={tone} key={label}>
            <h3>{label}</h3>
            <TextList values={values} />
          </div>
        ))}
      </div>
      <div className="candidate-report-next">
        <section className="compact-stack">
          <h3>
            <CheckCircle2 size={16} aria-hidden="true" /> Actionable improvements
          </h3>
          <TextList values={improvements} />
        </section>
        <section className="compact-stack">
          <h3>
            <BookOpen size={16} aria-hidden="true" /> Learning topics
          </h3>
          <TextList values={learning_topics} />
          {answer && !!learning_topics.length && (
            <Button asChild variant="secondary" size="small">
              <Link to="/learning">
                Open learning roadmap <ArrowRight size={14} />
              </Link>
            </Button>
          )}
        </section>
      </div>
      <details className="disclosure">
        <summary>Suggested reference answer</summary>
        <div className="candidate-answer-comparison">
          {answer && (
            <div>
              <h3>Your answer</h3>
              <p className="description long-text">{answer}</p>
            </div>
          )}
          <div>
            <h3>Reference answer</h3>
            <p className="description long-text">{evaluation.reference_answer}</p>
          </div>
        </div>
      </details>
      <div className="candidate-uncertainty compact-stack">
        <h3>Uncertainty</h3>
        <TextList values={uncertainties} />
        <div className="row">
          <Badge>{evaluation.provider === 'mock' ? 'Offline mock' : 'Live Gemini'}</Badge>
          <Badge>Prompt {evaluation.prompt_version}</Badge>
          <Badge>Rubric {evaluation.rubric_version}</Badge>
          <Badge>{evaluation.model_version}</Badge>
        </div>
      </div>
    </div>
  )
}
