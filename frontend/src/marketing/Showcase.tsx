import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  Braces,
  Check,
  FileSearch,
  FlaskConical,
  Gauge,
  GitCompare,
  GitPullRequest,
  Layers3,
  ListChecks,
  UsersRound,
} from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'

const prompts = [
  {
    version: 'V1',
    name: 'Baseline',
    instruction:
      'Assess whether the answer addresses the interview question. Summarize strengths and explain what could improve.',
    output: {
      feedback:
        'The answer describes relevant trade-offs. Explain how you would measure the decision.',
    },
    evidence: 'Optional supporting context',
    structure: 'General assessment and recommendations',
    specificity: 'One high-level improvement',
    consistency: 'No dimension-specific anchors',
  },
  {
    version: 'V2',
    name: 'Structured rubric',
    instruction:
      'Apply the defined dimensions and scoring anchors. Record an explanation for each dimension and identify missing concepts.',
    output: {
      relevance: { reasoning: 'The answer compares reach, impact and effort.' },
      practical_understanding: { missing: ['success measure'] },
    },
    evidence: 'Reasons attached to individual dimensions',
    structure: 'Defined dimensions and missing concepts',
    specificity: 'Feedback tied to a rubric dimension',
    consistency: 'Fixed anchors guide dimension scores',
  },
  {
    version: 'V3',
    name: 'Evidence-grounded',
    instruction:
      'Tie each assessable claim to the submitted answer. Quote it exactly, apply rubric anchors and state uncertainty where evidence is incomplete.',
    output: {
      supporting_quote: 'reach, impact, and engineering effort',
      missing_concept: 'success measure',
      next_step: 'Name one outcome and one guardrail.',
    },
    evidence: 'Exact quote linked to the finding',
    structure: 'Evidence, missing concept and next action',
    specificity: 'An outcome and guardrail to practice',
    consistency: 'Shared anchors plus evidence checks',
  },
] as const

export function PromptShowcase() {
  const [active, setActive] = useState(2)
  const selected = prompts[active]
  return (
    <section
      className="marketing-section marketing-prompt"
      id="prompt-showcase"
      aria-labelledby="marketing-prompt-heading"
    >
      <div className="marketing-width">
        <div className="marketing-section-heading marketing-editorial-heading">
          <div>
            <p className="marketing-section-label">
              <GitCompare size={16} aria-hidden="true" /> Prompt engineering
            </p>
            <h2 id="marketing-prompt-heading">Compare the instructions. Inspect the output.</h2>
          </div>
          <p>
            Explore how rubric anchors and evidence requirements change what an evaluator is asked
            to return.
          </p>
        </div>
        <div className="marketing-prompt-console">
          <div
            className="marketing-prompt-versions"
            role="group"
            aria-label="Example prompt versions"
          >
            {prompts.map(({ version, name }, index) => (
              <button
                key={version}
                type="button"
                aria-pressed={active === index}
                onClick={() => setActive(index)}
              >
                <strong>{version}</strong> {name}
              </button>
            ))}
          </div>
          <div className="marketing-prompt-panes" aria-live="polite">
            <div>
              <h3>
                <FileSearch size={17} aria-hidden="true" /> Prompt intent
              </h3>
              <p>{selected.instruction}</p>
              <dl>
                <div>
                  <dt>Evidence grounding</dt>
                  <dd>{selected.evidence}</dd>
                </div>
                <div>
                  <dt>Output structure</dt>
                  <dd>{selected.structure}</dd>
                </div>
                <div>
                  <dt>Feedback specificity</dt>
                  <dd>{selected.specificity}</dd>
                </div>
                <div>
                  <dt>Scoring consistency</dt>
                  <dd>{selected.consistency}</dd>
                </div>
              </dl>
            </div>
            <div>
              <h3>
                <Braces size={17} aria-hidden="true" /> Illustrative output excerpt
              </h3>
              <pre>
                <code>{JSON.stringify(selected.output, null, 2)}</code>
              </pre>
              <p className="marketing-prompt-caption">
                The selected excerpt is an authored example. The full response schema is shared
                across prompt versions.
              </p>
            </div>
          </div>
          <div className="marketing-prompt-measurement">
            <span>
              <strong>Measured offline:</strong> V1 and V3 returned identical scores in the
              288-attempt mock benchmark.
            </span>
            <Link className="marketing-text-link" to="/prompts">
              Open Prompt Lab <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function EvaluationMini() {
  return (
    <div className="marketing-studio-evaluation-specimen">
      <div>
        <span>Development</span>
        <strong>36 cases</strong>
      </div>
      <div>
        <span>Held-out</span>
        <strong>36 cases</strong>
      </div>
      <span>
        <Check size={15} aria-hidden="true" /> Provisional benchmark labels
      </span>
    </div>
  )
}

function PromptMini() {
  return (
    <div className="marketing-studio-prompt-specimen" aria-hidden="true">
      <div>
        <span>V1</span>
        <span>Baseline</span>
      </div>
      <div>
        <span>V2</span>
        <span>Structured rubric</span>
      </div>
      <div>
        <span>V3</span>
        <span>Evidence-grounded</span>
      </div>
    </div>
  )
}

function ResearchMini() {
  return (
    <div className="marketing-studio-research-specimen" aria-hidden="true">
      <span>
        <UsersRound size={15} /> Study
      </span>
      <ArrowRight size={13} />
      <span>
        <FileSearch size={15} /> Insight
      </span>
    </div>
  )
}

function AnalyticsMini() {
  return (
    <div className="marketing-studio-analytics-specimen" aria-hidden="true">
      <span>Started</span>
      <span>Completed</span>
      <span>Feedback</span>
    </div>
  )
}

function ExperimentMini() {
  return (
    <div className="marketing-studio-experiment-specimen" aria-hidden="true">
      <span>Control</span>
      <GitPullRequest size={16} />
      <span>Treatment</span>
    </div>
  )
}

function RoadmapMini() {
  return (
    <div className="marketing-studio-roadmap-specimen" aria-hidden="true">
      <span>
        <Layers3 size={15} /> Now
      </span>
      <span>
        <Layers3 size={15} /> Next
      </span>
      <span>
        <Layers3 size={15} /> Later
      </span>
    </div>
  )
}

const features = [
  {
    name: 'AI Evaluation Center',
    Icon: Gauge,
    description:
      'Inspect benchmark cases, run prompts against known inputs, and compare failure patterns.',
    route: '/benchmarks',
    Mini: EvaluationMini,
  },
  {
    name: 'Prompt Lab',
    Icon: FlaskConical,
    description: 'Version instructions and compare how the same test input is handled.',
    route: '/prompts',
    Mini: PromptMini,
  },
  {
    name: 'User Research',
    Icon: UsersRound,
    description: 'Record observations with consent and connect them to feature proposals.',
    route: '/research',
    Mini: ResearchMini,
  },
  {
    name: 'Product Analytics',
    Icon: BarChart3,
    description: 'Trace activity from practice start to completion and feedback.',
    route: '/analytics?scope=demo',
    Mini: AnalyticsMini,
  },
  {
    name: 'Experiments',
    Icon: GitCompare,
    description: 'Record hypotheses, compare variants and document the decision.',
    route: '/experiments',
    Mini: ExperimentMini,
  },
  {
    name: 'Product Roadmap',
    Icon: ListChecks,
    description: 'Rank proposed work with RICE and connect specs to research and decisions.',
    route: '/roadmap',
    Mini: RoadmapMini,
  },
] as const

export function StudioShowcase() {
  const featureId = useId()
  return (
    <section
      className="marketing-section marketing-studio"
      id="studio"
      aria-labelledby="marketing-studio-heading"
    >
      <div className="marketing-width">
        <div className="marketing-section-heading marketing-editorial-heading">
          <div>
            <p className="marketing-section-label">Product Intelligence Studio</p>
            <h2 id="marketing-studio-heading">Improve the system behind the feedback.</h2>
          </div>
          <p>
            Test the evaluator, connect product changes to research, and check what happened after a
            release.
          </p>
        </div>
        <div className="marketing-studio-grid">
          {features.map(({ name, Icon, description, route, Mini }, index) => (
            <article className="marketing-studio-feature" key={name}>
              <div className="marketing-studio-feature-top">
                <Icon size={20} aria-hidden="true" />
                <ArrowDownRight size={19} aria-hidden="true" />
              </div>
              <div>
                <h3>
                  <Link to={route} aria-describedby={`${featureId}-${index}-description`}>
                    {name}
                  </Link>
                </h3>
                <p id={`${featureId}-${index}-description`}>{description}</p>
              </div>
              <Mini />
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
