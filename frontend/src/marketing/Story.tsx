import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  BarChart3,
  Braces,
  Check,
  ChevronRight,
  CircleDot,
  ClipboardCheck,
  FileSearch,
  FileText,
  FlaskConical,
  Gauge,
  Lightbulb,
  Quote,
  Route,
  ScanLine,
  Target,
  UsersRound,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

const chapters = [
  {
    title: 'Practice with purpose.',
    label: 'Practice',
    Icon: AudioLines,
    text: 'Choose a target role and difficulty, then focus on one interview question at a time. Pause when you need to and resume with your draft.',
    route: '/practice',
    action: 'Configure a practice session',
    detail: 'How would you prioritize two competing features?',
  },
  {
    title: 'Understand every evaluation.',
    label: 'Evaluation',
    Icon: Quote,
    text: 'Open the rubric and trace a finding directly to a phrase in your response. Compare what you wrote with the concepts the answer could explain more clearly.',
    route: '/evaluations',
    action: 'Open evaluations',
    detail: '“Compare reach, impact, and engineering effort.”',
  },
  {
    title: 'Discover what to improve.',
    label: 'Skill gaps',
    Icon: Target,
    text: 'See which skills have supporting practice evidence, which need work, and which have yet to be observed. Revisit the session behind each finding.',
    route: '/skills',
    action: 'Explore skill intelligence',
    detail: 'Prioritization is covered. Success measurement needs an example.',
  },
  {
    title: 'Build your learning roadmap.',
    label: 'Roadmap',
    Icon: Route,
    text: 'Generate tasks tied to your evaluated answers. Each activity includes a next step you can try and a checkpoint you can revisit.',
    route: '/learning',
    action: 'Open the learning roadmap',
    detail: 'Choose a success metric and explain how you would interpret it.',
  },
] as const

function ChapterPreview({ index }: { index: number }) {
  const { Icon, label, detail } = chapters[index]
  return (
    <div className="marketing-chapter-frame" key={label}>
      <div className="marketing-chapter-frame-header">
        <div>
          <Icon size={17} aria-hidden="true" />
          <strong>{label}</strong>
        </div>
        <span>Sample walkthrough</span>
      </div>
      <div className="marketing-chapter-frame-content">
        {index === 0 && (
          <>
            <div className="marketing-preview-meta">
              <span>Product manager</span>
              <span>Intermediate</span>
            </div>
            <p className="marketing-preview-question">{detail}</p>
            <div className="marketing-preview-answer">
              I’d start by comparing reach, impact, and engineering effort.
            </div>
          </>
        )}
        {index === 1 && (
          <>
            <p className="marketing-preview-question">Evidence for prioritization</p>
            <blockquote>{detail}</blockquote>
            <div className="marketing-preview-line">
              <span>Relevance</span>
              <strong>Supported by the quote</strong>
            </div>
            <div className="marketing-preview-line">
              <span>Practical detail</span>
              <strong>Needs a success measure</strong>
            </div>
          </>
        )}
        {index === 2 && (
          <>
            <p className="marketing-preview-question">{detail}</p>
            <div className="marketing-preview-skill">
              <Check size={17} aria-hidden="true" />
              <span>Prioritization</span>
              <strong>Evidence found</strong>
            </div>
            <div className="marketing-preview-skill">
              <CircleDot size={17} aria-hidden="true" />
              <span>Success measures</span>
              <strong>Practice next</strong>
            </div>
            <div className="marketing-preview-skill marketing-preview-skill-muted">
              <CircleDot size={17} aria-hidden="true" />
              <span>Experiment design</span>
              <strong>Unassessed</strong>
            </div>
          </>
        )}
        {index === 3 && (
          <>
            <p className="marketing-preview-question">Your next practice task</p>
            <ol className="marketing-preview-roadmap">
              <li>
                <Check size={15} aria-hidden="true" /> Review the evaluation evidence
              </li>
              <li>
                <Target size={15} aria-hidden="true" /> {detail}
              </li>
              <li>
                <CircleDot size={15} aria-hidden="true" /> Apply the metric in a new answer
              </li>
            </ol>
          </>
        )}
      </div>
    </div>
  )
}

export function Walkthrough() {
  const [active, setActive] = useState(0)
  const chapterRefs = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries.find(({ isIntersecting }) => isIntersecting)
        if (current) setActive(Number((current.target as HTMLElement).dataset.chapter))
      },
      { rootMargin: '-33% 0px -38% 0px', threshold: 0 },
    )
    const sections = chapterRefs.current
    for (const section of sections) if (section) observer.observe(section)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      className="marketing-section marketing-story"
      id="how-it-works"
      aria-labelledby="marketing-story-heading"
    >
      <div className="marketing-width">
        <div className="marketing-section-heading">
          <p className="marketing-section-label">How it works</p>
          <h2 id="marketing-story-heading">From one answer to your next step.</h2>
        </div>
        <div className="marketing-story-grid">
          <div className="marketing-story-chapters">
            {chapters.map(({ title, text, route, action }, index) => (
              <article
                className={`marketing-story-chapter ${active === index ? 'is-current' : ''}`}
                id={`practice-chapter-${index + 1}`}
                data-chapter={index}
                key={title}
                ref={(element) => {
                  chapterRefs.current[index] = element
                }}
              >
                <span className="marketing-chapter-number">0{index + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <Link className="marketing-text-link" to={route}>
                    {action} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <div className="marketing-inline-chapter">
                    <ChapterPreview index={index} />
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="marketing-sticky-chapter">
            <nav className="marketing-chapter-navigation" aria-label="Walkthrough chapters">
              {chapters.map(({ label }, index) => (
                <a
                  key={label}
                  href={`#practice-chapter-${index + 1}`}
                  aria-current={active === index ? 'step' : undefined}
                  onClick={() => setActive(index)}
                >
                  {label}
                </a>
              ))}
            </nav>
            <ChapterPreview index={active} />
            <div className="marketing-chapter-progress" aria-hidden="true">
              {chapters.map(({ label }, index) => (
                <span key={label} className={index <= active ? 'is-filled' : ''} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const pipeline = [
  {
    label: 'Candidate answer',
    Icon: FileText,
    text: 'The evaluator starts with the selected question and the response you submitted. An incomplete response can still yield feedback about a concept to practice.',
  },
  {
    label: 'Prompt and rubric',
    Icon: FlaskConical,
    text: 'A versioned prompt describes what to assess. The rubric defines dimensions such as correctness, relevance, clarity and reasoning.',
  },
  {
    label: 'Structured response',
    Icon: Braces,
    text: 'The provider returns dimension scores, concepts, evidence, uncertainty, and recommended improvements in a schema-checked result.',
  },
  {
    label: 'Evidence verification',
    Icon: ScanLine,
    text: 'Verifiable evidence must quote text present in the submission. Missing or ungrounded evidence can be identified as a validation failure.',
  },
  {
    label: 'Actionable feedback',
    Icon: ClipboardCheck,
    text: 'The review brings rubric details, answer excerpts, missing concepts, and reference material together so you can decide what to practice next.',
  },
] as const

export function Pipeline() {
  const [active, setActive] = useState(0)
  const StageIcon = pipeline[active].Icon
  return (
    <section
      className="marketing-section marketing-pipeline"
      id="ai-evaluation"
      aria-labelledby="marketing-pipeline-heading"
    >
      <div className="marketing-width">
        <div className="marketing-section-heading marketing-editorial-heading">
          <div>
            <p className="marketing-section-label">AI evaluation</p>
            <h2 id="marketing-pipeline-heading">Follow the evidence.</h2>
          </div>
          <p>Inspect each step between the original answer and the recommendation it produces.</p>
        </div>
        <div className="marketing-pipeline-steps" role="group" aria-label="Evaluation stages">
          {pipeline.map(({ label, Icon }, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={active === index}
              onClick={() => setActive(index)}
            >
              <span>
                <Icon size={20} aria-hidden="true" />
              </span>
              {label}
              {index < pipeline.length - 1 && (
                <ChevronRight className="marketing-stage-arrow" size={16} aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
        <div className="marketing-pipeline-detail" aria-live="polite">
          <StageIcon size={25} aria-hidden="true" />
          <div key={active}>
            <h3>{pipeline[active].label}</h3>
            <p>{pipeline[active].text}</p>
          </div>
          <Link className="marketing-text-link" to="/benchmarks">
            Open Evaluation Center <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <dl className="marketing-provenance">
          <div>
            <dt>Provisional labels</dt>
            <dd>
              The packaged benchmarks include reference ranges and rubric targets awaiting
              independent human review.
            </dd>
          </div>
          <div>
            <dt>Human-reviewed labels</dt>
            <dd>
              A reviewed label would record a human judgment and its rubric. The bundled cases have
              provisional labels.
            </dd>
          </div>
          <div>
            <dt>AI-generated output</dt>
            <dd>
              The evaluator’s result is the prediction under test. Its provider and prompt version
              identify how it was produced.
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

const lifecycle = [
  {
    label: 'Research insight',
    Icon: UsersRound,
    text: 'Capture a consented study, record observations, and group recurring themes before proposing work.',
    route: '/research',
    action: 'Open user research',
  },
  {
    label: 'User problem',
    Icon: Lightbulb,
    text: 'Turn a recurring observation into a specific problem statement and attach research evidence to the proposal.',
    route: '/roadmap',
    action: 'Open product roadmap',
  },
  {
    label: 'Specification',
    Icon: FileText,
    text: 'Write the implementation brief, acceptance criteria and success measures alongside the feature proposal.',
    route: '/roadmap',
    action: 'Open feature specifications',
  },
  {
    label: 'Engineering',
    Icon: Braces,
    text: 'Track feature status, dependencies and effort to keep the proposed work connected to delivery.',
    route: '/roadmap',
    action: 'Open feature status',
  },
  {
    label: 'AI evaluation',
    Icon: Gauge,
    text: 'Compare prompt versions using benchmark cases and inspect failures before activating a new version.',
    route: '/benchmarks',
    action: 'Open AI evaluation',
  },
  {
    label: 'Measured results',
    Icon: BarChart3,
    text: 'Inspect event-derived completion, feedback helpfulness and adoption. Compare experiment outcomes and guardrails.',
    route: '/analytics',
    action: 'Open product analytics',
  },
  {
    label: 'Roadmap decision',
    Icon: FileSearch,
    text: 'Document the decision, link the supporting evidence and revisit priorities as new results become available.',
    route: '/reports',
    action: 'Open product reports',
  },
] as const

export function Lifecycle() {
  const [active, setActive] = useState(0)
  const { label, Icon, text, route, action } = lifecycle[active]
  return (
    <section
      className="marketing-section marketing-lifecycle"
      id="lifecycle"
      aria-labelledby="marketing-lifecycle-heading"
    >
      <div className="marketing-width">
        <div className="marketing-section-heading marketing-editorial-heading">
          <div>
            <p className="marketing-section-label">Product lifecycle</p>
            <h2 id="marketing-lifecycle-heading">Trace a decision back to its evidence.</h2>
          </div>
          <p>
            Follow one problem from the first research observation to the next roadmap decision.
          </p>
        </div>
        <ol className="marketing-lifecycle-steps">
          {lifecycle.map(({ label: title, Icon: StepIcon }, index) => (
            <li key={title}>
              <button
                type="button"
                aria-pressed={active === index}
                onClick={() => setActive(index)}
              >
                <StepIcon size={20} aria-hidden="true" />
                <span>{title}</span>
                <ArrowDown size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <div className="marketing-lifecycle-detail" aria-live="polite">
          <span className="marketing-lifecycle-icon">
            <Icon size={27} aria-hidden="true" />
          </span>
          <div key={label}>
            <h3>{label}</h3>
            <p>{text}</p>
          </div>
          <Link className="marketing-text-link" to={route}>
            {action} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
